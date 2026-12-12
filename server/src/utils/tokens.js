import crypto from 'node:crypto';

/** 32 random bytes, URL-safe (43 characters). Only its hash is ever stored. */
export const generateToken = () => crypto.randomBytes(32).toString('base64url');

export const sha256 = (data) => crypto.createHash('sha256').update(data).digest('hex');

export const hashToken = (token) => sha256(token);