import { z } from 'zod';

const objectId = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid id')
  .transform((s) => s.toLowerCase());

export const createProposalSchema = z.object({ quotation: objectId }).strict();
export const proposalListQuery = z.object({ quotation: objectId });
export const pdfQuery = z.object({ signed: z.enum(['true', 'false']).optional() });