import { z } from 'zod';
import { DEAL_STAGES } from '../constants/index.js';

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id');

export const idParam = z.object({ id: objectId });

const clientSchema = z
  .object({
    name: z.string().trim().min(2, 'Enter the client name').max(120),
    company: z.string().trim().max(120).default(''),
    email: z.union([z.literal(''), z.string().trim().toLowerCase().email('Enter a valid email').max(254)]).default(''),
  })
  .strict();

const dealShape = z.object({
  title: z.string().trim().min(2, 'Enter a deal title').max(120),
  client: clientSchema,
  // Minor units. 100_000_000_00 = 100 million major units.
  value: z.number().int('Value must be a whole number of minor units').min(0).max(10_000_000_000),
  owner: objectId.optional(),
});

export const createDealSchema = dealShape.strict();

export const updateDealSchema = dealShape
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, 'Provide at least one field to update');

export const stageSchema = z
  .object({
    stage: z.enum(DEAL_STAGES),
    lostReason: z.string().trim().max(300).optional(),
  })
  .strict();

export const SORT_FIELDS = ['updatedAt', 'createdAt', 'value', 'title'];

export const listQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  stage: z.enum(DEAL_STAGES).optional(),
  owner: objectId.optional(),
  sort: z.enum(SORT_FIELDS).default('updatedAt'),
  dir: z.enum(['asc', 'desc']).default('desc'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});
