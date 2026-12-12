import { QUOTE_STATUS as S } from '../constants/index.js';
import { Approval } from '../models/Approval.js';
import { nextSequence } from '../models/Counter.js';
import { Deal } from '../models/Deal.js';
import { Product } from '../models/Product.js';
import { Quotation } from '../models/Quotation.js';
import { ApiError } from '../utils/ApiError.js';
import { dealScope, isManager } from '../utils/access.js';
import { calculateQuote } from './quote.calculator.js';

const EDITABLE = [S.DRAFT, S.REJECTED];
const OPEN = [S.DRAFT, S.PENDING, S.REJECTED];

const present = (query) => query.populate('createdBy', 'name').populate('deal', 'title client stage');

async function accessibleDeal(user, dealId) {
  const deal = await Deal.findOne({ _id: dealId, ...dealScope(user) });
  if (!deal) throw ApiError.notFound('Deal not found');
  return deal;
}

/** A quotation is reachable only through a deal the caller can reach. */
async function loadQuotation(user, id) {
  const quotation = await Quotation.findById(id);
  if (!quotation) throw ApiError.notFound('Quotation not found');
  const deal = await Deal.findOne({ _id: quotation.deal, ...dealScope(user) });
  if (!deal) throw ApiError.notFound('Quotation not found');
  return { quotation, deal };
}

function assertDealOpen(deal) {
  if (deal.stage === 'Won') throw ApiError.conflict('This deal is won and locked');
  if (deal.stage === 'Lost') throw ApiError.conflict('Reopen this deal before changing its quotations');
}

/** Prices every line from the current product record. The client only chooses product and quantity. */
async function priceLines(lines) {
  const ids = lines.map((l) => l.product);
  if (new Set(ids).size !== ids.length) {
    throw ApiError.badRequest('Each product can be added once. Change its quantity instead.');
  }
  const products = await Product.find({ _id: { $in: ids }, active: true });
  const byId = new Map(products.map((p) => [p.id, p]));
  return lines.map((l) => {
    const p = byId.get(l.product);
    if (!p) throw ApiError.badRequest('A selected product is no longer available. Remove it and try again.');
    return {
      product: p._id,
      name: p.name,
      description: p.description,
      quantity: l.quantity,
      unitPrice: p.unitPrice,
      taxBps: p.taxBps,
    };
  });
}

export async function previewQuote({ lines, discount }) {
  return calculateQuote(await priceLines(lines), discount);
}

export async function createQuotation(user, { deal: dealId, lines, discount, validityDays, terms }) {
  const deal = await accessibleDeal(user, dealId);
  assertDealOpen(deal);
  const { lines: lineItems, totals } = await previewQuote({ lines, discount });
  const seq = await nextSequence('quotation');
  const quotation = await Quotation.create({
    number: `Q-${String(seq).padStart(4, '0')}`,
    deal: deal._id,
    lineItems,
    discount,
    totals,
    validityDays,
    terms,
    createdBy: user._id,
  });
  return present(Quotation.findById(quotation._id));
}

export async function getQuotation(user, id) {
  const { quotation } = await loadQuotation(user, id);
  const [full, approvals] = await Promise.all([
    present(Quotation.findById(quotation._id)),
    Approval.find({ quotation: quotation._id }).sort({ createdAt: 1 }).populate('reviewer', 'name'),
  ]);
  return { quotation: full, approvals };
}

export async function listQuotations(user, q) {
  const filter = {};
  if (q.deal) {
    await accessibleDeal(user, q.deal);
    filter.deal = q.deal;
  } else if (!isManager(user)) {
    filter.deal = { $in: await Deal.find(dealScope(user)).distinct('_id') };
  }
  if (q.status) filter.status = q.status;

  // The approval queue is worked oldest-first; everything else newest-first.
  const sort = q.status === S.PENDING ? { submittedAt: 1 } : { updatedAt: -1 };
  const [quotations, total] = await Promise.all([
    present(Quotation.find(filter).sort(sort).limit(q.limit)),
    Quotation.countDocuments(filter),
  ]);
  return { quotations, total };
}

export async function updateQuotation(user, id, body) {
  const { quotation, deal } = await loadQuotation(user, id);
  assertDealOpen(deal);
  if (!EDITABLE.includes(quotation.status)) {
    throw ApiError.conflict('Only draft or rejected quotations can be edited. Create a new version instead.');
  }

  const set = { status: S.DRAFT }; // editing a rejected quotation turns it back into a draft
  if (body.validityDays !== undefined) set.validityDays = body.validityDays;
  if (body.terms !== undefined) set.terms = body.terms;
  if (body.lines || body.discount) {
    const lines = body.lines ?? quotation.lineItems.map((l) => ({ product: l.product.toString(), quantity: l.quantity }));
    const discount = body.discount ?? { kind: quotation.discount.kind, value: quotation.discount.value };
    const { lines: lineItems, totals } = await previewQuote({ lines, discount });
    Object.assign(set, { lineItems, totals, discount });
  }

  const updated = await Quotation.findOneAndUpdate({ _id: id, status: { $in: EDITABLE } }, { $set: set }, { new: true });
  if (!updated) throw ApiError.conflict('This quotation changed while you were editing it. Reload and try again.');
  return present(Quotation.findById(id));
}

export async function deleteQuotation(user, id) {
  await loadQuotation(user, id);
  const removed = await Quotation.findOneAndDelete({ _id: id, status: S.DRAFT });
  if (!removed) throw ApiError.conflict('Only drafts can be deleted');
}

export async function submitQuotation(user, id) {
  const { quotation, deal } = await loadQuotation(user, id);
  assertDealOpen(deal);
  if (!EDITABLE.includes(quotation.status)) throw ApiError.conflict('This quotation has already been submitted');
  if (quotation.lineItems.length === 0) throw ApiError.badRequest('Add at least one product before submitting');

  const updated = await Quotation.findOneAndUpdate(
    { _id: id, status: { $in: EDITABLE } },
    { $set: { status: S.PENDING, submittedAt: new Date() } },
    { new: true },
  );
  if (!updated) throw ApiError.conflict('This quotation has already been submitted');
  return present(Quotation.findById(id));
}

/** Approved quotations are locked. A revision is a new draft version that needs approval again. */
export async function reviseQuotation(user, id) {
  const { quotation, deal } = await loadQuotation(user, id);
  assertDealOpen(deal);
  if (quotation.status !== S.APPROVED) throw ApiError.conflict('Only approved quotations can be revised');

  const open = await Quotation.exists({ number: quotation.number, status: { $in: OPEN } });
  if (open) throw ApiError.conflict('A newer version of this quotation is already in progress');

  const latest = await Quotation.findOne({ number: quotation.number }).sort({ version: -1 });
  const copy = await Quotation.create({
    number: quotation.number,
    version: latest.version + 1,
    deal: quotation.deal,
    lineItems: quotation.lineItems.map((l) => l.toObject()),
    discount: { kind: quotation.discount.kind, value: quotation.discount.value },
    totals: quotation.totals.toObject(),
    validityDays: quotation.validityDays,
    terms: quotation.terms,
    createdBy: user._id,
  });
  return present(Quotation.findById(copy._id));
}
