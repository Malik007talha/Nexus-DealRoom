import { z } from 'zod';

const productShape = z.object({
  name: z.string().trim().min(2, 'Enter a product name').max(120),
  description: z.string().trim().max(500).default(''),
  unitPrice: z.number().int().min(0).max(1_000_000_000),
  taxBps: z.number().int().min(0).max(10000),
  active: z.boolean(),
});

export const createProductSchema = productShape.omit({ active: true }).strict();

export const updateProductSchema = productShape
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, 'Provide at least one field to update');

export const productListQuery = z.object({ all: z.enum(['true', 'false']).optional() });
