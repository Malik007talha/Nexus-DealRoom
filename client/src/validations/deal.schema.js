import { z } from 'zod';
import { amount } from './fields.js';

export const dealSchema = z.object({
  title: z.string().trim().min(2, 'Enter a deal title').max(120),
  clientName: z.string().trim().min(2, 'Enter the client name').max(120),
  clientCompany: z.string().trim().max(120),
  clientEmail: z.union([z.literal(''), z.string().trim().email('Enter a valid email address')]),
  value: amount({
    max: 100_000_000,
    required: 'Enter the deal value',
    negative: 'Value cannot be negative',
    tooLarge: 'Value is too large',
  }),
  owner: z.string().optional(),
});