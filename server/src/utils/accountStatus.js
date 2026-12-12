import { APPROVAL_STATUS } from '../constants/index.js';

/** Older accounts have no approval value at all and count as approved. */
export const isApproved = (user) => !user.approvalStatus || user.approvalStatus === APPROVAL_STATUS.APPROVED;

/** The single rule for "may this account hold a session?": enabled and approved. */
export const canAuthenticate = (user) => Boolean(user?.isActive) && isApproved(user);