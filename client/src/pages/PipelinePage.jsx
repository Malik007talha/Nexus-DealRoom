import { Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { Skeleton } from '../components/ui/Skeleton.jsx';
import { EmptyState, ErrorState } from '../components/ui/States.jsx';
import { ROLES } from '../constants/index.js';
import { PipelineBoard } from '../features/deals/PipelineBoard.jsx';
import { useStageChange } from '../features/deals/useStageChange.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useFetch } from '../hooks/useFetch.js';
import { dealsService } from '../services/deals.service.js';

export function PipelinePage() {
  const { user } = useAuth();
  const { data, error, reload } = useFetch(() => dealsService.pipeline(), []);
  const { requestMove, dialog, busy } = useStageChange(reload);

  return (
    <>
      <PageHeader
        title="Pipeline"
        description={user.role === ROLES.SALES_MANAGER ? 'Every deal across the team' : 'Your deals by stage'}
        actions={
          <Link
            to="/deals/new"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-fg hover:bg-primary-hover"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New deal
          </Link>
        }
      />
      {error && !data ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !data ? (
        <div className="grid gap-3 lg:grid-cols-3" role="status" aria-label="Loading pipeline">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-40" />)}
        </div>
      ) : data.total === 0 ? (
        <EmptyState title="Your pipeline is empty" description="New deals start in Lead and move right as they progress." />
      ) : (
        <>
          {data.truncated && (
            <p className="mb-3 text-sm text-muted">Showing the 500 most recently updated of {data.total} deals. Use the deals list to see the rest.</p>
          )}
          <PipelineBoard
            deals={data.deals}
            showOwner={user.role === ROLES.SALES_MANAGER}
            onMove={requestMove}
            disabled={busy}
          />
        </>
      )}
      {dialog}
    </>
  );
}
