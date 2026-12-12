import { PROPOSAL_STATUS as P, QUOTE_STATUS as S } from '../constants/index.js';
import { Deal } from '../models/Deal.js';
import { Proposal } from '../models/Proposal.js';
import { Quotation } from '../models/Quotation.js';
import { Signature } from '../models/Signature.js';
import { ApiError } from '../utils/ApiError.js';
import { parsePngDataUrl } from '../utils/png.js';
import { hashToken, sha256 } from '../utils/tokens.js';
import { buildProposalPdf } from './pdf.service.js';
import * as storage from './storage.service.js';

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const gone = (message) => new ApiError(410, message);

/** Malformed and unknown tokens look identical, so nothing can be learned by guessing. */
async function findByToken(token) {
  if (!TOKEN_PATTERN.test(token)) throw ApiError.notFound('This link is not valid');
  const proposal = await Proposal.findOne({ tokenHash: hashToken(token) });
  if (!proposal) throw ApiError.notFound('This link is not valid');
  return proposal;
}

/** A signed proposal stays viewable. Anything else must be live, unexpired, and on an open deal. */
async function assertAvailable(proposal) {
  if (proposal.status === P.SIGNED) return;
  if (proposal.status === P.REVOKED) {
    throw gone('This link has been withdrawn. Please ask the sender for a new one.');
  }
  if (proposal.expiresAt <= new Date()) {
    throw gone('This proposal has expired. Please ask the sender for a new one.');
  }
  const deal = await Deal.findById(proposal.deal).select('stage');
  if (!deal || deal.stage === 'Lost' || deal.stage === 'Won') {
    throw gone('This proposal is no longer available.');
  }
}

/** Only what the client needs to read. No internal ids, no emails, no margins. */
function publicView(s) {
  return {
    number: s.number,
    version: s.version,
    issuedAt: s.issuedAt,
    validUntil: s.validUntil,
    currency: s.currency,
    company: s.company,
    client: { name: s.client.name, company: s.client.company },
    dealTitle: s.dealTitle,
    preparedBy: s.preparedBy,
    lines: s.lines.map((l) => ({
      name: l.name,
      description: l.description,
      quantity: l.quantity,
      unitPrice: l.unitPrice,
      taxBps: l.taxBps,
      discount: l.discount,
      tax: l.tax,
      total: l.total,
    })),
    discount: s.discount,
    totals: s.totals,
    terms: s.terms,
  };
}

export async function getPublicProposal(token) {
  const proposal = await findByToken(token);
  await assertAvailable(proposal);

  if (!proposal.viewedAt) {
    await Proposal.updateOne({ _id: proposal._id, viewedAt: null }, { $set: { viewedAt: new Date() } });
  }

  const signature =
    proposal.status === P.SIGNED
      ? await Signature.findOne({ proposal: proposal._id }).select('signerName signedAt')
      : null;

  return {
    status: proposal.status,
    expiresAt: proposal.expiresAt,
    proposal: publicView(proposal.snapshot),
    signature: signature ? { signerName: signature.signerName, signedAt: signature.signedAt } : null,
  };
}

export async function getPublicPdf(token, { signed = false } = {}) {
  const proposal = await findByToken(token);
  await assertAvailable(proposal);
  const file = signed ? proposal.signedPdf : proposal.pdf;
  if (!file?.path) throw ApiError.notFound('This proposal has not been signed yet');
  const { number, version } = proposal.snapshot;
  return {
    buffer: await storage.read(file.path),
    filename: `${number}-v${version}${signed ? '-signed' : ''}.pdf`,
  };
}

/**
 * Signs a proposal exactly once. The atomic status change from "active" to "signed" is what
 * guarantees that two simultaneous requests cannot both succeed.
 */
export async function signProposal(token, { signerName, signature }, { ip, userAgent }) {
  const proposal = await findByToken(token);
  if (proposal.status === P.SIGNED) throw ApiError.conflict('This proposal has already been signed');
  await assertAvailable(proposal);

  const png = parsePngDataUrl(signature);
  const signedAt = new Date();

  let signedPdf;
  try {
    signedPdf = await buildProposalPdf(proposal.snapshot, {
      signature: { image: png.buffer, signerName, signedAt: signedAt.toISOString() },
      unsignedSha256: proposal.pdf.sha256,
    });
  } catch {
    throw ApiError.badRequest('The signature image could not be read. Please draw it again.');
  }

  const claimed = await Proposal.findOneAndUpdate(
    { _id: proposal._id, status: P.ACTIVE, expiresAt: { $gt: new Date() } },
    { $set: { status: P.SIGNED } },
    { new: true },
  );
  if (!claimed) throw ApiError.conflict('This proposal has already been signed or is no longer available');

  const base = `proposals/${proposal._id}`;
  const imagePath = `${base}/signature.png`;
  const signedPath = `${base}/proposal-signed.pdf`;
  const signedSha = sha256(signedPdf);

  try {
    await storage.save(imagePath, png.buffer);
    await storage.save(signedPath, signedPdf);
    await Signature.create({
      proposal: proposal._id,
      quotation: proposal.quotation,
      deal: proposal.deal,
      signerName,
      consent: true,
      signedAt,
      ip: ip ?? '',
      userAgent: (userAgent ?? '').slice(0, 300),
      image: { path: imagePath, sha256: sha256(png.buffer) },
      unsignedPdfSha256: proposal.pdf.sha256,
      signedPdfSha256: signedSha,
    });
    await Proposal.updateOne({ _id: proposal._id }, { $set: { signedPdf: { path: signedPath, sha256: signedSha } } });
    await Quotation.updateOne({ _id: proposal.quotation }, { $set: { status: S.SIGNED } });
    await Deal.updateOne({ _id: proposal.deal }, { $set: { stage: 'Won', lostReason: '' } });
  } catch (err) {
    // Undo everything so the client can try again rather than being stuck half-signed.
    await Promise.allSettled([
      Signature.deleteOne({ proposal: proposal._id }),
      storage.remove(imagePath),
      storage.remove(signedPath),
      Proposal.updateOne({ _id: proposal._id }, { $set: { status: P.ACTIVE }, $unset: { signedPdf: '' } }),
      Quotation.updateOne({ _id: proposal.quotation, status: S.SIGNED }, { $set: { status: S.SENT } }),
    ]);
    throw err;
  }

  return { status: P.SIGNED, signerName, signedAt };
}