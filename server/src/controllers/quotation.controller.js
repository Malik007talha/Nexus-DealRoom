import { QUOTE_STATUS } from '../constants/index.js';
import { decide } from '../services/approval.service.js';
import * as service from '../services/quotation.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const wrap = (quotation) => ({ quotation });

export const list = asyncHandler(async (req, res) => res.json(await service.listQuotations(req.user, req.query)));
export const preview = asyncHandler(async (req, res) => res.json(await service.previewQuote(req.body)));
export const get = asyncHandler(async (req, res) => res.json(await service.getQuotation(req.user, req.params.id)));
export const create = asyncHandler(async (req, res) =>
  res.status(201).json(wrap(await service.createQuotation(req.user, req.body))),
);
export const update = asyncHandler(async (req, res) =>
  res.json(wrap(await service.updateQuotation(req.user, req.params.id, req.body))),
);
export const remove = asyncHandler(async (req, res) => {
  await service.deleteQuotation(req.user, req.params.id);
  res.status(204).end();
});
export const submit = asyncHandler(async (req, res) =>
  res.json(wrap(await service.submitQuotation(req.user, req.params.id))),
);
export const revise = asyncHandler(async (req, res) =>
  res.status(201).json(wrap(await service.reviseQuotation(req.user, req.params.id))),
);
export const approve = asyncHandler(async (req, res) =>
  res.json(wrap(await decide(req.user, req.params.id, QUOTE_STATUS.APPROVED, req.body.comment))),
);
export const reject = asyncHandler(async (req, res) =>
  res.json(wrap(await decide(req.user, req.params.id, QUOTE_STATUS.REJECTED, req.body.comment))),
);
