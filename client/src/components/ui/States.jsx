import { AlertTriangle } from 'lucide-react';
import { Button } from './Button.jsx';

export function EmptyState({ title, description, action }) {
  return (
    <div className="rounded-xl border border-dashed border-border px-6 py-12 text-center">
      <h2 className="text-base font-semibold">{title}</h2>
      {description && <p className="mx-auto mt-1 max-w-sm text-sm text-muted">{description}</p>}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <div role="alert" className="rounded-xl border border-border bg-danger-soft px-6 py-10 text-center">
      <AlertTriangle className="mx-auto h-6 w-6 text-danger" aria-hidden="true" />
      <p className="mt-2 text-sm font-medium text-danger">{error?.message || 'Something went wrong'}</p>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry} className="mt-4">
          Try again
        </Button>
      )}
    </div>
  );
}
