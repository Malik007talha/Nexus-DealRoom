import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AUTH_COOKIE, STAFF_ROLES } from '../constants/index.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { canAuthenticate } from '../utils/accountStatus.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const authenticate = asyncHandler(async (req, _res, next) => {
  const token = req.cookies?.[AUTH_COOKIE];
  if (!token) {
    console.error('Authentication failed: No token provided');
    throw ApiError.unauthorized('No token provided. Please sign in.');
  }

  let payload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch (err) {
    console.error('Authentication failed: Invalid or expired token');
    throw ApiError.unauthorized('Session expired. Please sign in again.');
  }

  // Fetch user from database
  const user = await User.findById(payload.sub);
  if (!user) {
    console.error('Authentication failed: User not found');
    throw ApiError.unauthorized('User not found');
  }

  // Check if user is allowed to authenticate
  if (!canAuthenticate(user)) {
    console.error('Authentication failed: User cannot authenticate');
    throw ApiError.unauthorized('User cannot authenticate');
  }

  req.user = user;
  next();
});

/** Usage: authorize(ROLES.SALES_MANAGER). Must run after authenticate. */
export const authorize = (...allowed) => (req, _res, next) => {
  if (!req.user) {
    console.error('Authorization failed: User not authenticated');
    return next(ApiError.forbidden('User not authenticated'));
  }

  if (!allowed.includes(req.user.role)) {
    console.error(`Authorization failed: Role "${req.user.role}" not allowed`);
    return next(ApiError.forbidden('Access denied for this role'));
  }

  return next();
};

/** Guards the sales-workflow APIs: only sales reps and managers. Clients and admins are turned away. */
export const staffOnly = authorize(...STAFF_ROLES);