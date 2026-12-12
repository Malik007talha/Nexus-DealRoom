import { Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Skeleton } from '../../components/ui/Skeleton.jsx';
import { ErrorState } from '../../components/ui/States.jsx';
import { useFetch } from '../../hooks/useFetch.js';
import { quotesService } from '../../services/quotes.service.js';
import { QuotesList } from './QuotesList.jsx';

/** The quotations section of the deal page. New quotations are only offered while the deal is open. */
export function DealQuotes({ deal }) {
  const { data, error, reload } = useFetch(() => quotesService.list({ deal: deal.id }), [deal.id]);
  const open = deal.stage !== 'Won' && deal.stage !== 'Lost';

  return (
    <section aria-label="Quotations" className="mt-6">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Quotations</h2>
        {open && (
          <Link
            to={`/deals/${deal.id}/quotes/new`}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-fg hover:bg-primary-hover"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New quotation
          </Link>
        )}
      </div>
      {error && !data ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !data ? (
        <Skeleton className="h-24" />
      ) : data.quotations.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-6 py-8 text-center text-sm text-muted">
          {open ? 'No quotations yet. Create one to send this client a price.' : 'This deal has no quotations.'}
        </p>
      ) : (
        <QuotesList quotations={data.quotations} />
      )}
    </section>
  );
}
