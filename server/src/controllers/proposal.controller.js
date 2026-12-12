import * as proposalService from '../services/proposal.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const create = asyncHandler(async (req, res) => {
  const { proposal, link } = await proposalService.createProposal(req.user, req.body.quotation);
  res.status(201).json({ proposal, link });
});

export const list = asyncHandler(async (req, res) =>
  res.json({ proposals: await proposalService.listProposals(req.user, req.query.quotation) }),
);

export const revoke = asyncHandler(async (req, res) =>
  res.json({ proposal: await proposalService.revokeProposal(req.user, req.params.id) }),
);

export const audit = asyncHandler(async (req, res) =>
  res.json({ signature: await proposalService.getSignatureAudit(req.user, req.params.id) }),
);

export const pdf = asyncHandler(async (req, res) => {
  const { buffer, filename } = await proposalService.getPdf(req.user, req.params.id, {
    signed: req.query.signed === 'true',
  });
  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `inline; filename="${filename}"`,
    'Cache-Control': 'private, no-store',
  });
  res.send(buffer);
});