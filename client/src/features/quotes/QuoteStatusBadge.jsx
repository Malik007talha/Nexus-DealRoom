import { QUOTE_STATUS_LABELS } from '../../constants/index.js';

const styles = {
  draft: 'bg-surface-2 text-muted border-border',
  pending_approval: 'bg-primary-soft text-primary border-transparent',
  approved: 'bg-success-soft text-success border-transparent',
  rejected: 'bg-danger-soft text-danger border-transparent',
  superseded: 'bg-surface-2 text-muted border-border',
  sent: 'bg-primary-soft text-primary border-transparent',
  signed: 'bg-success-soft text-success border-transparent',
};

export function QuoteStatusBadge({ status }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium ${styles[status]}`}>
      {QUOTE_STATUS_LABELS[status]}
    </span>
  );
}