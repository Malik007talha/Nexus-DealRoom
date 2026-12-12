import { formatDate } from '../../utils/format.js';
import { LineItemsView } from '../quotes/LineItemsView.jsx';
import { QuoteTotals } from '../quotes/QuoteTotals.jsx';

/** The proposal as the client reads it. Receives only the trimmed public view from the server. */
export function ProposalDocument({ proposal: p }) {
  const contact = [p.company.address, p.company.email, p.company.phone].filter(Boolean);
  return (
    <article aria-label="Proposal" className="rounded-xl border border-border bg-surface p-4 sm:p-8">
      <header className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="break-words text-xl font-semibold text-primary">{p.company.name}</p>
          {contact.map((line) => (
            <p key={line} className="break-words text-sm text-muted">{line}</p>
          ))}
        </div>
        <div className="text-sm sm:text-right">
          <p className="text-lg font-semibold">Proposal</p>
          <p className="text-muted">{p.number} · version {p.version}</p>
          <p className="text-muted">Issued {formatDate(p.issuedAt)}</p>
          <p className="text-muted">Valid until {formatDate(p.validUntil)}</p>
        </div>
      </header>

      <dl className="grid gap-4 py-5 sm:grid-cols-2">
        <div className="min-w-0">
          <dt className="text-xs font-semibold uppercase tracking-wide text-muted">Prepared for</dt>
          <dd className="mt-1 break-words text-sm">
            <span className="font-medium">{p.client.name}</span>
            {p.client.company && <><br />{p.client.company}</>}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-xs font-semibold uppercase tracking-wide text-muted">Deal</dt>
          <dd className="mt-1 break-words text-sm">
            <span className="font-medium">{p.dealTitle}</span>
            <br />Prepared by {p.preparedBy}
          </dd>
        </div>
      </dl>

      <section aria-label="Items" className="border-t border-border pt-5">
        <LineItemsView lines={p.lines} />
        <div className="ml-auto mt-5 max-w-xs">
          <QuoteTotals totals={p.totals} />
        </div>
      </section>

      <section aria-label="Terms" className="mt-6 border-t border-border pt-5 text-sm">
        <p>This proposal is valid until {formatDate(p.validUntil)}.</p>
        {p.terms && (
          <>
            <h2 className="mb-1 mt-4 font-semibold">Terms and conditions</h2>
            <p className="whitespace-pre-wrap break-words">{p.terms}</p>
          </>
        )}
      </section>
    </article>
  );
}