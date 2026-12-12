import { Plus, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button } from '../components/ui/Button.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { Select } from '../components/ui/Select.jsx';
import { Skeleton } from '../components/ui/Skeleton.jsx';
import { EmptyState, ErrorState } from '../components/ui/States.jsx';
import { DEAL_STAGES, ROLES, SORT_OPTIONS } from '../constants/index.js';
import { DealsList } from '../features/deals/DealsList.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useFetch } from '../hooks/useFetch.js';
import { dealsService } from '../services/deals.service.js';

const PAGE_SIZE = 10;

export function DealsPage() {
  const { user } = useAuth();
  const isManager = user.role === ROLES.SALES_MANAGER;
  const [params, setParams] = useSearchParams();

  const search = params.get('q') ?? '';
  const stage = params.get('stage') ?? '';
  const owner = params.get('owner') ?? '';
  const sortValue = params.get('sort') ?? SORT_OPTIONS[0].value;
  const page = Math.max(1, Number(params.get('page')) || 1);

  // Filters live in the URL so a filtered view survives refresh and the back button.
  const update = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries({ page: '', ...changes }).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next, { replace: true });
  };

  const [searchText, setSearchText] = useState(search);
  useEffect(() => {
    if (searchText === search) return undefined;
    const t = setTimeout(() => update({ q: searchText.trim() }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchText]);

  const [sort, dir] = sortValue.split(':');
  const deals = useFetch(
    () =>
      dealsService.list({
        page,
        limit: PAGE_SIZE,
        sort,
        dir,
        ...(search && { search }),
        ...(stage && { stage }),
        ...(owner && { owner }),
      }),
    [page, sortValue, search, stage, owner],
  );
  const reps = useFetch(() => (isManager ? dealsService.reps() : Promise.resolve([])), [isManager]);

  const filtered = Boolean(search || stage || owner);
  const data = deals.data;

  return (
    <>
      <PageHeader
        title={isManager ? 'All deals' : 'My deals'}
        description={data ? `${data.total} ${data.total === 1 ? 'deal' : 'deals'}` : undefined}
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

      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))]">
        <div className="relative min-w-0 sm:col-span-2 lg:col-span-1">
          <label htmlFor="deal-search" className="sr-only">Search deals</label>
          <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-muted" aria-hidden="true" />
          <input
            id="deal-search"
            type="search"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Search title, client or company"
            maxLength={100}
            className="block min-h-11 w-full rounded-lg border border-border bg-surface pl-9 pr-3 text-base text-text placeholder:text-muted sm:text-sm"
          />
        </div>
        <Select label="Stage" hideLabel value={stage} onChange={(e) => update({ stage: e.target.value })}>
          <option value="">All stages</option>
          {DEAL_STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
        </Select>
        {isManager && (
          <Select label="Owner" hideLabel value={owner} onChange={(e) => update({ owner: e.target.value })}>
            <option value="">All representatives</option>
            {(reps.data ?? []).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </Select>
        )}
        <Select label="Sort by" hideLabel value={sortValue} onChange={(e) => update({ sort: e.target.value })}>
          {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </Select>
      </div>

      {deals.error && !data ? (
        <ErrorState error={deals.error} onRetry={deals.reload} />
      ) : !data ? (
        <div className="space-y-3" role="status" aria-label="Loading deals">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-16" />)}
        </div>
      ) : data.deals.length === 0 ? (
        filtered ? (
          <EmptyState
            title="No deals match these filters"
            description="Try a different search or clear the filters."
            action={<Button variant="secondary" onClick={() => { setSearchText(''); setParams({}, { replace: true }); }}>Clear filters</Button>}
          />
        ) : (
          <EmptyState
            title="No deals yet"
            description="Create your first deal to start tracking it through the pipeline."
            action={<Link to="/deals/new" className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-fg hover:bg-primary-hover">New deal</Link>}
          />
        )
      ) : (
        <div className={deals.loading ? 'opacity-60 transition-opacity' : ''}>
          <DealsList deals={data.deals} showOwner={isManager} />
          <div className="mt-4 flex items-center justify-between gap-3 text-sm">
            <p className="text-muted">Page {data.page} of {data.pages}</p>
            <div className="flex gap-2">
              <Button variant="secondary" disabled={page <= 1} onClick={() => update({ page: String(page - 1) })}>Previous</Button>
              <Button variant="secondary" disabled={page >= data.pages} onClick={() => update({ page: String(page + 1) })}>Next</Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
