import { z } from 'zod';
import { QUOTE_STATUS } from '../constants/index.js';

const objectId = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid id')
  .transform((s) => s.toLowerCase());

const line = z
  .object({
    product: objectId,
    quantity: z.number().int('Quantity must be a whole number').min(1).max(10000),
  })
  .strict(); // prices come from the product record, never from the client

const discount = z
  .object({
    kind: z.enum(['percent', 'fixed']),
    value: z.number().int().min(0).max(10_000_000_000),
  })
  .strict()
  .refine((d) => d.kind !== 'percent' || d.value <= 10000, {
    message: 'A percentage discount cannot exceed 100%',
    path: ['value'],
  });

const lines = z.array(line).max(50, 'A quotation can have at most 50 lines');
const defaults = { discount: { kind: 'fixed', value: 0 } };

export const previewSchema = z
  .object({ lines, discount: discount.default(defaults.discount) })
  .strict();

export const createQuotationSchema = z
  .object({
    deal: objectId,
    lines,
    discount: discount.default(defaults.discount),
    validityDays: z.number().int().min(1).max(365).default(30),
    terms: z.string().trim().max(2000).default(''),
  })
  .strict();

export const updateQuotationSchema = z
  .object({
    lines: lines.optional(),
    discount: discount.optional(),
    validityDays: z.number().int().min(1).max(365).optional(),
    terms: z.string().trim().max(2000).optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, 'Provide at least one field to update');

export const approveSchema = z.object({ comment: z.string().trim().max(1000).default('') }).strict();

export const rejectSchema = z
  .object({ comment: z.string().trim().min(3, 'Explain why you are rejecting this quotation').max(1000) })
  .strict();

export const quotationListQuery = z.object({
  deal: objectId.optional(),
  status: z.enum(Object.values(QUOTE_STATUS)).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
