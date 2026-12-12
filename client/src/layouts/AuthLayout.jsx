import { Outlet } from 'react-router-dom';
import { Logo } from '../components/ui/Logo.jsx';
import { ThemeToggle } from '../components/ui/ThemeToggle.jsx';
import { DEAL_STAGES } from '../constants/index.js';

/** Mobile: a single centred card. Desktop: the card sits beside the pipeline stage rail. */
export function AuthLayout() {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="hidden flex-col justify-between border-r border-border bg-surface-2 p-12 lg:flex">
        <Logo />
        <div>
          <h2 className="max-w-sm text-3xl font-semibold leading-tight tracking-tight">
            From first call to signed proposal, in one room.
          </h2>
          <ol className="mt-10 space-y-3">
            {DEAL_STAGES.map((stage, i) => (
              <li key={stage} className="flex items-center gap-3 text-sm text-muted">
                <span
                  aria-hidden="true"
                  className={`h-2.5 w-2.5 rounded-full ${i === DEAL_STAGES.length - 2 ? 'bg-success' : 'bg-border'}`}
                />
                {stage}
              </li>
            ))}
          </ol>
        </div>
        <p className="text-sm text-muted">Quotes, approvals and e-signatures on one deal.</p>
      </aside>

      <div className="flex min-w-0 flex-col px-4 pb-8 pt-4 sm:px-8">
        <div className="flex items-center justify-between">
          <Logo className="lg:invisible" />
          <ThemeToggle />
        </div>
        <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
