import { ArrowLeft, Pencil } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { Skeleton } from '../components/ui/Skeleton.jsx';
import { ErrorState } from '../components/ui/States.jsx';
import { DealQuotes } from '../features/quotes/DealQuotes.jsx';
import { StageBadge } from '../features/deals/StageBadge.jsx';
import { StageMover } from '../features/deals/StageMover.jsx';
import { useStageChange } from '../features/deals/useStageChange.jsx';
import { useFetch } from '../hooks/useFetch.js';
import { dealsService } from '../services/deals.service.js';
import { formatDate, formatMoney } from '../utils/format.js';

function Field({ label, children }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-0.5 break-words text-sm font-medium">{children || '—'}</dd>
    </div>
  );
}

export function DealDetailPage() {
  const { id } = useParams();
  const { data: deal, error, reload } = useFetch(() => dealsService.get(id), [id]);
  const { requestMove, dialog, busy } = useStageChange(reload);

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!deal) {
    return (
      <div className="space-y-4" role="status" aria-label="Loading deal">
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-48" />
      </div>
    );
  }

  const won = deal.stage === 'Won';

  return (
    <>
      <Link to="/deals" className="mb-4 inline-flex min-h-11 items-center gap-1.5 text-sm text-muted hover:text-text">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to deals
      </Link>
      <PageHeader
        title={deal.title}
        description={deal.client.company ? `${deal.client.name} at ${deal.client.company}` : deal.client.name}
        actions={
          !won && (
            <Link
              to={`/deals/${deal.id}/edit`}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-surface px-4 text-sm font-medium hover:bg-surface-2"
            >
              <Pencil className="h-4 w-4" aria-hidden="true" />
              Edit
            </Link>
          )
        }
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section aria-label="Deal details" className="rounded-xl border border-border bg-surface p-4 sm:p-6">
          <dl className="grid gap-5 sm:grid-cols-2">
            <Field label="Value"><span className="num">{formatMoney(deal.value)}</span></Field>
            <Field label="Sales representative">{deal.owner?.name}</Field>
            <Field label="Client">{deal.client.name}</Field>
            <Field label="Company">{deal.client.company}</Field>
            <Field label="Client email">{deal.client.email}</Field>
            <Field label="Created">{formatDate(deal.createdAt)}</Field>
            <Field label="Last updated">{formatDate(deal.updatedAt)}</Field>
            {deal.stage === 'Lost' && <Field label="Reason lost">{deal.lostReason}</Field>}
          </dl>
        </section>

        <section aria-label="Stage" className="h-fit rounded-xl border border-border bg-surface p-4 sm:p-6">
          <p className="text-sm text-muted">Stage</p>
          <div className="mt-2"><StageBadge stage={deal.stage} /></div>
          {won ? (
            <p className="mt-4 text-sm text-muted">This deal was won through a signed proposal and is now locked.</p>
          ) : (
            <>
              <StageMover deal={deal} onMove={requestMove} disabled={busy} className="mt-4" />
              <p className="mt-3 text-xs text-muted">A deal moves to Won automatically when the client signs.</p>
            </>
          )}
        </section>
      </div>
      <DealQuotes deal={deal} />
      {dialog}
    </>
  );
}
