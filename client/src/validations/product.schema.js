import { z } from 'zod';
import { amount } from './fields.js';

export const productSchema = z.object({
  name: z.string().trim().min(2, 'Enter a product name').max(120),
  description: z.string().trim().max(500),
  unitPrice: amount({
    max: 10_000_000,
    required: 'Enter a price',
    negative: 'Price cannot be negative',
    tooLarge: 'Price is too large',
  }),
  taxPercent: amount({
    max: 100,
    required: 'Enter a tax rate',
    negative: 'Tax cannot be negative',
    tooLarge: 'Tax cannot exceed 100%',
  }),
  active: z.boolean(),
});