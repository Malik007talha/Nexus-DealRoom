import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { PROPOSAL_STATUS, QUOTE_STATUS as S } from '../constants/index.js';
import { Deal } from '../models/Deal.js';
import { Proposal } from '../models/Proposal.js';
import { Quotation } from '../models/Quotation.js';
import { Signature } from '../models/Signature.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { generateToken, hashToken, sha256 } from '../utils/tokens.js';
import { buildProposalPdf } from './pdf.service.js';
import { loadAccessibleProposal } from './proposalAccess.js';
import { assertDealOpen, loadAccessibleQuotation } from './quotationAccess.js';
import * as storage from './storage.service.js';

const DAY_MS = 24 * 60 * 60 * 1000;

function buildSnapshot({ quotation, deal, preparedBy, issuedAt, validUntil }) {
  return {
    number: quotation.number,
    version: quotation.version,
    issuedAt: issuedAt.toISOString(),
    validUntil: validUntil.toISOString(),
    currency: env.CURRENCY,
    company: {
      name: env.COMPANY_NAME,
      address: env.COMPANY_ADDRESS,
      email: env.COMPANY_EMAIL,
      phone: env.COMPANY_PHONE,
    },
    client: { name: deal.client.name, company: deal.client.company, email: deal.client.email },
    dealTitle: deal.title,
    preparedBy,
    lines: quotation.lineItems.map((l) => ({
      name: l.name,
      description: l.description,
      quantity: l.quantity,
      unitPrice: l.unitPrice,
      taxBps: l.taxBps,
      discount: l.discount,
      tax: l.tax,
      total: l.total,
    })),
    discount: { kind: quotation.discount.kind, value: quotation.discount.value },
    totals: quotation.totals.toObject(),
    terms: quotation.terms,
  };
}

/**
 * Turns an approved quotation into a PDF proposal and a secret signing link.
 * The link is returned once and cannot be recovered: only its hash is stored.
 */
export async function createProposal(user, quotationId) {
  const { quotation, deal } = await loadAccessibleQuotation(user, quotationId);
  assertDealOpen(deal);
  if (quotation.status !== S.APPROVED) {
    throw ApiError.conflict('Only an approved quotation can be sent to a client');
  }

  // Claim the quotation first so two clicks cannot create two live links.
  const claimed = await Quotation.findOneAndUpdate(
    { _id: quotation._id, status: S.APPROVED },
    { $set: { status: S.SENT } },
    { new: true },
  );
  if (!claimed) throw ApiError.conflict('This quotation was already sent');

  const proposalId = new mongoose.Types.ObjectId();
  const pdfPath = `proposals/${proposalId}/proposal.pdf`;
  try {
    const preparedBy = (await User.findById(quotation.createdBy).select('name'))?.name ?? '';
    const issuedAt = new Date();
    const validUntil = new Date(issuedAt.getTime() + quotation.validityDays * DAY_MS);
    const snapshot = buildSnapshot({ quotation, deal, preparedBy, issuedAt, validUntil });

    const pdf = await buildProposalPdf(snapshot);
    await storage.save(pdfPath, pdf);

    const token = generateToken();
    const proposal = await Proposal.create({
      _id: proposalId,
      quotation: quotation._id,
      deal: deal._id,
      tokenHash: hashToken(token),
      expiresAt: validUntil,
      snapshot,
      pdf: { path: pdfPath, sha256: sha256(pdf) },
      createdBy: user._id,
    });

    // Sending a proposal moves an early-stage deal to "Proposal". Later stages are left alone.
    await Deal.updateOne(
      { _id: deal._id, stage: { $in: ['Lead', 'Qualified'] } },
      { $set: { stage: 'Proposal' } },
    );

    return { proposal, link: `${env.CLIENT_URL}/sign/${token}` };
  } catch (err) {
    await Quotation.updateOne({ _id: quotation._id }, { $set: { status: S.APPROVED } });
    await storage.remove(pdfPath).catch(() => {});
    throw err;
  }
}

export async function listProposals(user, quotationId) {
  const { quotation } = await loadAccessibleQuotation(user, quotationId);
  return Proposal.find({ quotation: quotation._id }).sort({ createdAt: -1 }).select('-snapshot');
}

/** Kills the link. The quotation goes back to "approved" so a fresh link can be created. */
export async function revokeProposal(user, id) {
  const { proposal } = await loadAccessibleProposal(user, id);
  const revoked = await Proposal.findOneAndUpdate(
    { _id: proposal._id, status: PROPOSAL_STATUS.ACTIVE },
    { $set: { status: PROPOSAL_STATUS.REVOKED, revokedAt: new Date() } },
    { new: true },
  );
  if (!revoked) throw ApiError.conflict('Only an active link can be revoked');
  await Quotation.updateOne({ _id: proposal.quotation, status: S.SENT }, { $set: { status: S.APPROVED } });
  return revoked;
}

export async function getPdf(user, id, { signed = false } = {}) {
  const { proposal } = await loadAccessibleProposal(user, id);
  const file = signed ? proposal.signedPdf : proposal.pdf;
  if (!file?.path) throw ApiError.notFound('This proposal has not been signed yet');
  const { number, version } = proposal.snapshot;
  return {
    buffer: await storage.read(file.path),
    filename: `${number}-v${version}${signed ? '-signed' : ''}.pdf`,
  };
}

/** The signing audit record, without internal file paths. */
export async function getSignatureAudit(user, id) {
  const { proposal } = await loadAccessibleProposal(user, id);
  const record = await Signature.findOne({ proposal: proposal._id });
  if (!record) throw ApiError.notFound('This proposal has not been signed yet');
  return {
    signerName: record.signerName,
    consent: record.consent,
    signedAt: record.signedAt,
    ip: record.ip,
    userAgent: record.userAgent,
    unsignedPdfSha256: record.unsignedPdfSha256,
    signedPdfSha256: record.signedPdfSha256,
    signatureImageSha256: record.image.sha256,
  };
}