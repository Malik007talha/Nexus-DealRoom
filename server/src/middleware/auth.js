import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AUTH_COOKIE, STAFF_ROLES } from '../constants/index.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { canAuthenticate } from '../utils/accountStatus.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const authenticate = asyncHandler(async (req, _res, next) => {
  const token = req.cookies?.[AUTH_COOKIE];
  if (!token) throw ApiError.unauthorized();

  let payload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    throw ApiError.unauthorized('Session expired. Please sign in again.');
  }

  // Checked on every request, so disabling or un-approving an account ends its access immediately,
  // even if its token has not expired.
  const user = await User.findById(payload.sub);
  if (!canAuthenticate(user)) throw ApiError.unauthorized();

  req.user = user;
  next();
});

/** Usage: authorize(ROLES.SALES_MANAGER). Must run after authenticate. */
export const authorize = (...allowed) => (req, _res, next) => {
  if (!req.user || !allowed.includes(req.user.role)) return next(ApiError.forbidden());
  return next();
};

/** Guards the sales-workflow APIs: only sales reps and managers. Clients and admins are turned away. */
export const staffOnly = authorize(...STAFF_ROLES);