import { Link } from 'react-router-dom';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { Skeleton } from '../components/ui/Skeleton.jsx';
import { ErrorState } from '../components/ui/States.jsx';
import { ROLES } from '../constants/index.js';
import { StageBadge } from '../features/deals/StageBadge.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useFetch } from '../hooks/useFetch.js';
import { dealsService } from '../services/deals.service.js';
import { quotesService } from '../services/quotes.service.js';
import { formatMoney } from '../utils/format.js';

const OPEN_STAGES = ['Lead', 'Qualified', 'Proposal', 'Negotiation'];

function Stat({ label, value }) {
  return (
    <div className="min-w-0 rounded-xl border border-border bg-surface p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="num mt-1 break-words text-xl font-semibold sm:text-2xl">{value}</p>
    </div>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const isManager = user.role === ROLES.SALES_MANAGER;
  const { data: stages, error, reload } = useFetch(() => dealsService.summary(), []);
  const pending = useFetch(() => (isManager ? quotesService.list({ status: 'pending_approval', limit: 1 }) : Promise.resolve(null)), [isManager]);
  const pendingCount = pending.data?.total ?? 0;

  let body;
  if (error && !stages) {
    body = <ErrorState error={error} onRetry={reload} />;
  } else if (!stages) {
    body = (
      <div role="status" aria-label="Loading dashboard" className="space-y-4">
        <div className="grid gap-3 min-[375px]:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24" />)}
        </div>
        <Skeleton className="h-64" />
      </div>
    );
  } else {
    const open = stages.filter((s) => OPEN_STAGES.includes(s.stage));
    const get = (name) => stages.find((s) => s.stage === name);
    const maxValue = Math.max(1, ...stages.map((s) => s.value));
    body = (
      <>
        <div className="grid gap-3 min-[375px]:grid-cols-2 lg:grid-cols-4">
          <Stat label="Open pipeline" value={formatMoney(open.reduce((n, s) => n + s.value, 0))} />
          <Stat label="Open deals" value={open.reduce((n, s) => n + s.count, 0)} />
          <Stat label="Won" value={formatMoney(get('Won').value)} />
          <Stat label="Lost deals" value={get('Lost').count} />
        </div>

        <section aria-label="Value by stage" className="mt-6 rounded-xl border border-border bg-surface p-4 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold">By stage</h2>
            <Link to="/pipeline" className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline">
              Open pipeline
            </Link>
          </div>
          <ul className="space-y-4">
            {stages.map((s) => (
              <li key={s.stage}>
                <div className="flex items-center justify-between gap-3 text-sm">
                  <StageBadge stage={s.stage} />
                  <span className="num min-w-0 text-right">
                    <span className="text-muted">{s.count} {s.count === 1 ? 'deal' : 'deals'} · </span>
                    {formatMoney(s.value)}
                  </span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${(s.value / maxValue) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title={`Welcome, ${user.name.split(' ')[0]}`}
        description={isManager ? 'Overview of every deal on the team' : 'Overview of your deals'}
      />
      {pendingCount > 0 && (
        <Link
          to="/approvals"
          className="mb-4 flex min-h-11 items-center justify-between gap-3 rounded-xl border border-border bg-primary-soft px-4 py-3 text-sm font-medium text-primary"
        >
          <span>{pendingCount} {pendingCount === 1 ? 'quotation is' : 'quotations are'} waiting for your review</span>
          <span aria-hidden="true">Review</span>
        </Link>
      )}
      {body}
    </>
  );
}
