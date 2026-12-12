import { useState } from 'react';
import { Link } from 'react-router-dom';
import { DEAL_STAGES } from '../../constants/index.js';
import { formatCompactMoney, formatMoney } from '../../utils/format.js';
import { StageMover } from './StageMover.jsx';

function BoardCard({ deal, showOwner, onMove, disabled }) {
  return (
    <li className="rounded-lg border border-border bg-surface p-3">
      <Link to={`/deals/${deal.id}`} className="block min-w-0">
        <p className="break-words text-sm font-medium">{deal.title}</p>
        <p className="mt-0.5 break-words text-xs text-muted">{deal.client.company || deal.client.name}</p>
        <p className="num mt-2 text-sm">{formatMoney(deal.value)}</p>
        {showOwner && <p className="mt-1 truncate text-xs text-muted">{deal.owner?.name}</p>}
      </Link>
      <StageMover deal={deal} onMove={onMove} disabled={disabled} className="mt-3" />
    </li>
  );
}

/**
 * From 1024px: every stage is a column (the board scrolls inside its own container).
 * Below that: a row of stage tabs and a single column, which suits narrow screens better.
 */
export function PipelineBoard({ deals, showOwner, onMove, disabled }) {
  const [active, setActive] = useState(DEAL_STAGES[0]);
  const byStage = Object.fromEntries(DEAL_STAGES.map((s) => [s, deals.filter((d) => d.stage === s)]));

  return (
    <>
      <div role="tablist" aria-label="Pipeline stages" className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 lg:hidden">
        {DEAL_STAGES.map((stage) => (
          <button
            key={stage}
            type="button"
            role="tab"
            aria-selected={active === stage}
            onClick={() => setActive(stage)}
            className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg border px-3 text-sm font-medium ${
              active === stage ? 'border-transparent bg-primary-soft text-primary' : 'border-border bg-surface text-muted'
            }`}
          >
            {stage}
            <span className="num text-xs">{byStage[stage].length}</span>
          </button>
        ))}
      </div>

      <div className="lg:flex lg:gap-4 lg:overflow-x-auto lg:pb-2">
        {DEAL_STAGES.map((stage) => {
          const items = byStage[stage];
          const total = items.reduce((sum, d) => sum + d.value, 0);
          return (
            <section
              key={stage}
              aria-label={`${stage} deals`}
              className={`${active === stage ? 'block' : 'hidden'} lg:block lg:w-72 lg:shrink-0 rounded-xl bg-surface-2 p-3`}
            >
              <header className="mb-3 flex items-baseline justify-between gap-2 px-1">
                <h2 className="text-sm font-semibold">{stage}</h2>
                <p className="num text-xs text-muted">{items.length} · {formatCompactMoney(total)}</p>
              </header>
              {items.length === 0 ? (
                <p className="px-1 py-6 text-center text-sm text-muted">No deals in this stage</p>
              ) : (
                <ul className="space-y-2">
                  {items.map((d) => (
                    <BoardCard key={d.id} deal={d} showOwner={showOwner} onMove={onMove} disabled={disabled} />
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}
