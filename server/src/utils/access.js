import { ROLES } from '../constants/index.js';

export const isManager = (user) => user.role === ROLES.SALES_MANAGER;

/** Reps only reach their own deals; managers reach every deal. Quotations inherit this scope. */
export const dealScope = (user) => (isManager(user) ? {} : { owner: user._id });
