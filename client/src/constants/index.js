export const ROLE_LABELS = {
  sales_rep: 'Sales representative',
  sales_manager: 'Sales manager',
};

export const DEAL_STAGES = ['Lead', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost'];

export const ROLES = { SALES_REP: 'sales_rep', SALES_MANAGER: 'sales_manager' };
export const MANUAL_STAGES = DEAL_STAGES.filter((s) => s !== 'Won');
export const CURRENCY = import.meta.env.VITE_CURRENCY || 'PKR';

export const SORT_OPTIONS = [
  { value: 'updatedAt:desc', label: 'Recently updated' },
  { value: 'createdAt:desc', label: 'Newest' },
  { value: 'value:desc', label: 'Highest value' },
  { value: 'value:asc', label: 'Lowest value' },
  { value: 'title:asc', label: 'Title A to Z' },
];

export const QUOTE_STATUS_LABELS = {
  draft: 'Draft',
  pending_approval: 'Pending approval',
  approved: 'Approved',
  rejected: 'Rejected',
  superseded: 'Superseded',
  sent: 'Sent to client',
  signed: 'Signed',
};