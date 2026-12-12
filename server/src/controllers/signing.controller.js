import * as signingService from '../services/signing.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const view = asyncHandler(async (req, res) => res.json(await signingService.getPublicProposal(req.params.token)));

export const pdf = asyncHandler(async (req, res) => {
  const { buffer, filename } = await signingService.getPublicPdf(req.params.token, {
    signed: req.query.signed === 'true',
  });
  res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${filename}"` });
  res.send(buffer);
});

export const sign = asyncHandler(async (req, res) => {
  const result = await signingService.signProposal(req.params.token, req.body, {
    ip: req.ip,
    userAgent: req.get('user-agent'),
  });
  res.json(result);
});