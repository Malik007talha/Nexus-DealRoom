import { ROLES } from '../constants/index.js';
import { User } from '../models/User.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/** Active sales reps, used by managers when assigning deals. */
export const listReps = asyncHandler(async (_req, res) => {
  const reps = await User.find({ role: ROLES.SALES_REP, isActive: true }).select('name email').sort({ name: 1 });
  res.json({ users: reps });
});
