import rateLimit from 'express-rate-limit';
import { isTest } from '../config/env.js';

const json = (message) => ({ message });
const base = { windowMs: 15 * 60 * 1000, standardHeaders: 'draft-7', legacyHeaders: false, skip: () => isTest };

export const apiLimiter = rateLimit({
  ...base,
  limit: 300,
  message: json('Too many requests. Please try again later.'),
});

export const authLimiter = rateLimit({
  ...base,
  limit: 10,
  message: json('Too many attempts. Please try again in a few minutes.'),
});

/** Public proposal pages and downloads. */
export const publicLimiter = rateLimit({
  ...base,
  limit: 120,
  message: json('Too many requests. Please try again in a few minutes.'),
});

/** Signing is rare, so the limit is tight. */
export const signLimiter = rateLimit({
  ...base,
  limit: 10,
  message: json('Too many signing attempts. Please try again in a few minutes.'),
});