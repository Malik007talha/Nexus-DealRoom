import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { ROLES } from '../constants/index.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { canAuthenticate } from '../utils/accountStatus.js';
import { sendPasswordResetEmail } from './email.service.js';

const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', env.BCRYPT_ROUNDS);
const RESET_TOKEN_EXPIRY_MS = 15 * 60 * 1000;

export function signToken(user) {
  return jwt.sign({ role: user.role }, env.JWT_SECRET, {
    subject: user.id,
    algorithm: 'HS256',
    expiresIn: `${env.JWT_EXPIRES_DAYS}d`,
  });
}

/** Public sign-up always creates a Sales Rep. Managers come from the seed script. */
export async function register({ name, email, password }) {
  const passwordHash = await bcrypt.hash(password, env.BCRYPT_ROUNDS);

  try {
    return await User.create({ name, email, passwordHash, role: ROLES.SALES_REP });
  } catch (err) {
    if (err.code === 11000) {
      throw ApiError.conflict('An account with this email already exists');
    }
    throw err;
  }
}

export async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  const valid = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);

  // One generic message for every failure, so the response never says which part was wrong.
  if (!user || !valid || !canAuthenticate(user)) {
    throw ApiError.unauthorized('Incorrect email or password');
  }

  await User.updateOne({ _id: user._id }, { $set: { lastLoginAt: new Date() } }, { timestamps: false });
  return user;
}

export async function requestPasswordReset({ email }) {
  const user = await User.findOne({ email });

  // Keep the public response identical for unknown and known email addresses.
  if (!user || !user.isActive) return;

  const resetToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(resetToken).digest('hex');

  user.passwordResetTokenHash = tokenHash;
  user.passwordResetExpiresAt = new Date(Date.now() + RESET_TOKEN_EXPIRY_MS);
  await user.save();

  const resetUrl = `${env.CLIENT_URL}/reset-password/${resetToken}`;

  try {
    await sendPasswordResetEmail(user.email, resetUrl);
  } catch (error) {
    // Do not leave a valid token behind when email delivery fails.
    user.passwordResetTokenHash = undefined;
    user.passwordResetExpiresAt = undefined;
    await user.save();
    throw error;
  }
}

export async function resetPassword({ token, password }) {
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

  const user = await User.findOne({
    passwordResetTokenHash: tokenHash,
    passwordResetExpiresAt: { $gt: new Date() },
    isActive: true,
  }).select('+passwordResetTokenHash +passwordResetExpiresAt');

  if (!user) {
    throw ApiError.badRequest('This password reset link is invalid or has expired.');
  }

  user.passwordHash = await bcrypt.hash(password, env.BCRYPT_ROUNDS);
  user.passwordResetTokenHash = undefined;
  user.passwordResetExpiresAt = undefined;

  await user.save();
}
