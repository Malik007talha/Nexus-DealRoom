import * as dealService from '../services/deal.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const list = asyncHandler(async (req, res) => res.json(await dealService.listDeals(req.user, req.query)));
export const summary = asyncHandler(async (req, res) => res.json({ stages: await dealService.stageSummary(req.user) }));
export const pipeline = asyncHandler(async (req, res) => res.json(await dealService.pipeline(req.user)));
export const get = asyncHandler(async (req, res) => res.json({ deal: await dealService.getDeal(req.user, req.params.id) }));

export const create = asyncHandler(async (req, res) =>
  res.status(201).json({ deal: await dealService.createDeal(req.user, req.body) }),
);

export const update = asyncHandler(async (req, res) =>
  res.json({ deal: await dealService.updateDeal(req.user, req.params.id, req.body) }),
);

export const changeStage = asyncHandler(async (req, res) =>
  res.json({ deal: await dealService.changeStage(req.user, req.params.id, req.body) }),
);
