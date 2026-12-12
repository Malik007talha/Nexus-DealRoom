export const Skeleton = ({ className = '' }) => (
  <div aria-hidden="true" className={`animate-pulse rounded-lg bg-surface-2 ${className}`} />
);
