import { Link } from 'react-router-dom';
import { formatDate, formatMoney } from '../../utils/format.js';
import { QuoteStatusBadge } from './QuoteStatusBadge.jsx';

const label = (q) => `${q.number} · v${q.version}`;

/** Table from 768px, cards below. `showDeal` adds the deal and client columns (used by the approval queue). */
export function QuotesList({ quotations, showDeal = false }) {
  return (
    <>
      <div className="hidden overflow-x-auto rounded-xl border border-border bg-surface md:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-surface-2 text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">Quotation</th>
              {showDeal && <th scope="col" className="px-4 py-3 font-medium">Deal</th>}
              <th scope="col" className="px-4 py-3 font-medium">Created by</th>
              <th scope="col" className="px-4 py-3 font-medium">Status</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">Total</th>
              <th scope="col" className="px-4 py-3 font-medium">Updated</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {quotations.map((q) => (
              <tr key={q.id} className="hover:bg-surface-2">
                <td className="whitespace-nowrap px-4 py-3">
                  <Link to={`/quotes/${q.id}`} className="font-medium text-primary hover:underline">{label(q)}</Link>
                </td>
                {showDeal && (
                  <td className="max-w-[16rem] px-4 py-3">
                    <p className="truncate font-medium">{q.deal?.title}</p>
                    <p className="truncate text-xs text-muted">{q.deal?.client?.company || q.deal?.client?.name}</p>
                  </td>
                )}
                <td className="px-4 py-3">{q.createdBy?.name}</td>
                <td className="px-4 py-3"><QuoteStatusBadge status={q.status} /></td>
                <td className="num whitespace-nowrap px-4 py-3 text-right">{formatMoney(q.totals.total)}</td>
                <td className="whitespace-nowrap px-4 py-3 text-muted">{formatDate(q.updatedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="space-y-3 md:hidden">
        {quotations.map((q) => (
          <li key={q.id}>
            <Link to={`/quotes/${q.id}`} className="block rounded-xl border border-border bg-surface p-4">
              <div className="flex items-start justify-between gap-3">
                <p className="font-medium">{label(q)}</p>
                <QuoteStatusBadge status={q.status} />
              </div>
              {showDeal && <p className="mt-1 break-words text-sm">{q.deal?.title}</p>}
              <div className="mt-3 flex items-center justify-between gap-3 text-sm">
                <span className="num font-medium">{formatMoney(q.totals.total)}</span>
                <span className="min-w-0 truncate text-muted">{q.createdBy?.name}</span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
