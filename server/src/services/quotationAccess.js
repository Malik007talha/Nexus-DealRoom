import { Deal } from '../models/Deal.js';
import { Quotation } from '../models/Quotation.js';
import { ApiError } from '../utils/ApiError.js';
import { dealScope } from '../utils/access.js';

/** A quotation is reachable only through a deal the caller can reach. Otherwise: 404. */
export async function loadAccessibleQuotation(user, id) {
  const quotation = await Quotation.findById(id);
  if (!quotation) throw ApiError.notFound('Quotation not found');
  const deal = await Deal.findOne({ _id: quotation.deal, ...dealScope(user) });
  if (!deal) throw ApiError.notFound('Quotation not found');
  return { quotation, deal };
}

export function assertDealOpen(deal) {
  if (deal.stage === 'Won') throw ApiError.conflict('This deal is won and locked');
  if (deal.stage === 'Lost') throw ApiError.conflict('Reopen this deal before sending a proposal');
}