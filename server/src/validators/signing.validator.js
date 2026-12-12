import { z } from 'zod';

export const signSchema = z
  .object({
    signerName: z.string().trim().min(2, 'Enter your full name').max(120),
    consent: z.literal(true, { errorMap: () => ({ message: 'You must agree to sign electronically' }) }),
    signature: z.string().min(1, 'Draw your signature').max(400_000, 'The signature image is too large'),
  })
  .strict();

export const publicPdfQuery = z.object({ signed: z.enum(['true', 'false']).optional() });