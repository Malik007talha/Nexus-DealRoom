import { z } from 'zod';

/**
 * An amount typed into a form. An empty box is an error (never a silent 0), and more than
 * two decimal places is rejected so converting to minor units can never round unexpectedly.
 */
export const amount = ({ max, required, negative, tooLarge }) =>
  z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
    z.coerce
      .number({ required_error: required, invalid_type_error: required })
      .min(0, negative)
      .max(max, tooLarge)
      .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6, 'Use at most 2 decimal places'),
  );