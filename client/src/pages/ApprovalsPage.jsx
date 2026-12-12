import { PageHeader } from '../components/ui/PageHeader.jsx';
import { Skeleton } from '../components/ui/Skeleton.jsx';
import { EmptyState, ErrorState } from '../components/ui/States.jsx';
import { QuotesList } from '../features/quotes/QuotesList.jsx';
import { useFetch } from '../hooks/useFetch.js';
import { quotesService } from '../services/quotes.service.js';

export function ApprovalsPage() {
  const { data, error, reload } = useFetch(() => quotesService.list({ status: 'pending_approval' }), []);
  return (
    <>
      <PageHeader
        title="Approvals"
        description={data ? `${data.total} waiting for review, oldest first` : 'Quotations waiting for review'}
      />
      {error && !data ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !data ? (
        <div className="space-y-3" role="status" aria-label="Loading approvals">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-16" />)}
        </div>
      ) : data.quotations.length === 0 ? (
        <EmptyState title="Nothing to review" description="Submitted quotations will appear here." />
      ) : (
        <QuotesList quotations={data.quotations} showDeal />
      )}
    </>
  );
}
