const styles = {
  Lead: 'bg-surface-2 text-muted border-border',
  Qualified: 'bg-surface-2 text-text border-border',
  Proposal: 'bg-primary-soft text-primary border-transparent',
  Negotiation: 'bg-primary-soft text-primary border-transparent',
  Won: 'bg-success-soft text-success border-transparent',
  Lost: 'bg-danger-soft text-danger border-transparent',
};

export function StageBadge({ stage }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${styles[stage]}`}>
      {stage}
    </span>
  );
}
