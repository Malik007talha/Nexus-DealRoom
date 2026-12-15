
import { env, isProd } from '../config/env.js';
import { AUTH_COOKIE } from '../constants/index.js';
import * as authService from '../services/auth.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const cookieOptions = {
  httpOnly: true,
  sameSite: isProd ? 'none' : 'lax',
  secure: isProd,
  path: '/',
};

function startSession(res, user) {
  res.cookie(AUTH_COOKIE, authService.signToken(user), {
    ...cookieOptions,
    maxAge: env.JWT_EXPIRES_DAYS * 24 * 60 * 60 * 1000,
  });
}

export const register = asyncHandler(async (req, res) => {
  const user = await authService.register(req.body);
  startSession(res, user);
  res.status(201).json({ user });
});

export const login = asyncHandler(async (req, res) => {
  const user = await authService.login(req.body);
  startSession(res, user);
  res.json({ user });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  await authService.requestPasswordReset(req.body);

  res.json({
    message: 'If an account exists with this email, a password reset link has been sent.',
  });
});

export const resetPassword = asyncHandler(async (req, res) => {
  await authService.resetPassword(req.body);

  res.json({
    message: 'Your password has been reset successfully. You can now sign in.',
  });
});

export const logout = (_req, res) => {
  res.clearCookie(AUTH_COOKIE, cookieOptions);
  res.status(204).end();
};

export const me = (req, res) => res.json({ user: req.user });
