export const ROLES = Object.freeze({
  SALES_REP: 'sales_rep',
  SALES_MANAGER: 'sales_manager',
  ADMIN: 'admin',
  CLIENT: 'client',
});

/** The roles that work inside the sales workflow today. Admin and client get their own areas later. */
export const STAFF_ROLES = Object.freeze([ROLES.SALES_REP, ROLES.SALES_MANAGER]);

export const APPROVAL_STATUS = Object.freeze({
  APPROVED: 'approved',
  PENDING: 'pending',
  REJECTED: 'rejected',
});

export const AUTH_COOKIE = 'nexus_token';

export const DEAL_STAGES = Object.freeze(['Lead', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost']);

// "Won" is only ever set by the signing flow, never by hand.
export const MANUAL_STAGES = Object.freeze(DEAL_STAGES.filter((s) => s !== 'Won'));

export const QUOTE_STATUS = Object.freeze({
  DRAFT: 'draft',
  PENDING: 'pending_approval',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  SUPERSEDED: 'superseded',
  SENT: 'sent',
  SIGNED: 'signed',
});

export const PROPOSAL_STATUS = Object.freeze({
  ACTIVE: 'active',
  REVOKED: 'revoked',
  SIGNED: 'signed',
});