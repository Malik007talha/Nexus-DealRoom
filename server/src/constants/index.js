export const ROLES = Object.freeze({
  SALES_REP: 'sales_rep',
  SALES_MANAGER: 'sales_manager',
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