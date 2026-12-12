import { Deal } from '../models/Deal.js';
import { Proposal } from '../models/Proposal.js';
import { ApiError } from '../utils/ApiError.js';
import { dealScope } from '../utils/access.js';

/** A proposal is reachable only through a deal the caller can reach. Otherwise: 404. */
export async function loadAccessibleProposal(user, id) {
  const proposal = await Proposal.findById(id);
  if (!proposal) throw ApiError.notFound('Proposal not found');
  const deal = await Deal.findOne({ _id: proposal.deal, ...dealScope(user) });
  if (!deal) throw ApiError.notFound('Proposal not found');
  return { proposal, deal };
}