import { DEAL_STAGES, ROLES } from '../constants/index.js';
import { dealScope as scope, isManager } from '../utils/access.js';
import { Deal } from '../models/Deal.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';

const PIPELINE_LIMIT = 500;
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const withOwner = (query) => query.populate('owner', 'name email');

/** Another rep's deal is reported as missing, so its existence isn't revealed. */
async function findScoped(user, id) {
  const deal = await Deal.findOne({ _id: id, ...scope(user) });
  if (!deal) throw ApiError.notFound('Deal not found');
  return deal;
}

function assertEditable(deal) {
  if (deal.stage === 'Won') throw ApiError.conflict('This deal is won and locked');
}

async function resolveOwner(user, requested) {
  if (!isManager(user)) {
    if (requested && requested !== user.id) {
      throw ApiError.forbidden('You can only assign deals to yourself');
    }
    return user._id;
  }
  if (!requested) throw ApiError.badRequest('Choose a sales representative for this deal');
  const rep = await User.findOne({ _id: requested, role: ROLES.SALES_REP, isActive: true });
  if (!rep) throw ApiError.badRequest('Owner must be an active sales representative');
  return rep._id;
}

export async function listDeals(user, q) {
  const filter = scope(user);
  if (q.stage) filter.stage = q.stage;
  if (q.owner && isManager(user)) filter.owner = q.owner;
  if (q.search) {
    const re = new RegExp(escapeRegex(q.search), 'i');
    filter.$or = [{ title: re }, { 'client.name': re }, { 'client.company': re }];
  }

  const direction = q.dir === 'asc' ? 1 : -1;
  const [deals, total] = await Promise.all([
    withOwner(
      Deal.find(filter)
        .sort({ [q.sort]: direction, _id: -1 })
        .skip((q.page - 1) * q.limit)
        .limit(q.limit),
    ),
    Deal.countDocuments(filter),
  ]);
  return { deals, total, page: q.page, pages: Math.max(1, Math.ceil(total / q.limit)) };
}

export async function getDeal(user, id) {
  const deal = await withOwner(Deal.findOne({ _id: id, ...scope(user) }));
  if (!deal) throw ApiError.notFound('Deal not found');
  return deal;
}

export async function createDeal(user, { owner, ...data }) {
  const ownerId = await resolveOwner(user, owner);
  const deal = await Deal.create({ ...data, owner: ownerId, stage: 'Lead' });
  return withOwner(Deal.findById(deal._id));
}

export async function updateDeal(user, id, { owner, ...data }) {
  const deal = await findScoped(user, id);
  assertEditable(deal);
  if (owner !== undefined) deal.owner = await resolveOwner(user, owner);
  Object.assign(deal, data);
  await deal.save();
  return withOwner(Deal.findById(deal._id));
}

export async function changeStage(user, id, { stage, lostReason }) {
  const deal = await findScoped(user, id);
  assertEditable(deal);
  if (stage === 'Won') {
    throw ApiError.badRequest('A deal is marked Won automatically when the client signs the proposal');
  }
  if (stage !== deal.stage) {
    deal.stage = stage;
    deal.lostReason = stage === 'Lost' ? lostReason ?? '' : '';
    await deal.save();
  }
  return withOwner(Deal.findById(deal._id));
}

export async function stageSummary(user) {
  const rows = await Deal.aggregate([
    { $match: scope(user) },
    { $group: { _id: '$stage', count: { $sum: 1 }, value: { $sum: '$value' } } },
  ]);
  const byStage = new Map(rows.map((r) => [r._id, r]));
  return DEAL_STAGES.map((stage) => ({
    stage,
    count: byStage.get(stage)?.count ?? 0,
    value: byStage.get(stage)?.value ?? 0,
  }));
}

export async function pipeline(user) {
  const filter = scope(user);
  const [deals, total] = await Promise.all([
    Deal.find(filter).sort({ updatedAt: -1 }).limit(PIPELINE_LIMIT).populate('owner', 'name'),
    Deal.countDocuments(filter),
  ]);
  return { deals, total, truncated: total > PIPELINE_LIMIT };
}
