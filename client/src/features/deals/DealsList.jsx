import { Link } from 'react-router-dom';
import { formatDate, formatMoney } from '../../utils/format.js';
import { StageBadge } from './StageBadge.jsx';

const clientLine = (c) => [c.name, c.company].filter(Boolean).join(' · ');

/** Table from 768px up; stacked cards below, so nothing needs sideways scrolling on phones. */
export function DealsList({ deals, showOwner }) {
  return (
    <>
      <div className="hidden overflow-x-auto rounded-xl border border-border bg-surface md:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-surface-2 text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">Deal</th>
              <th scope="col" className="px-4 py-3 font-medium">Client</th>
              {showOwner && <th scope="col" className="px-4 py-3 font-medium">Owner</th>}
              <th scope="col" className="px-4 py-3 font-medium">Stage</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">Value</th>
              <th scope="col" className="px-4 py-3 font-medium">Updated</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {deals.map((d) => (
              <tr key={d.id} className="hover:bg-surface-2">
                <td className="max-w-[18rem] px-4 py-3">
                  <Link to={`/deals/${d.id}`} className="block truncate font-medium text-primary hover:underline">
                    {d.title}
                  </Link>
                </td>
                <td className="max-w-[14rem] truncate px-4 py-3">{clientLine(d.client)}</td>
                {showOwner && <td className="px-4 py-3">{d.owner?.name}</td>}
                <td className="px-4 py-3"><StageBadge stage={d.stage} /></td>
                <td className="num whitespace-nowrap px-4 py-3 text-right">{formatMoney(d.value)}</td>
                <td className="whitespace-nowrap px-4 py-3 text-muted">{formatDate(d.updatedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="space-y-3 md:hidden">
        {deals.map((d) => (
          <li key={d.id}>
            <Link to={`/deals/${d.id}`} className="block rounded-xl border border-border bg-surface p-4">
              <div className="flex items-start justify-between gap-3">
                <p className="min-w-0 break-words font-medium">{d.title}</p>
                <StageBadge stage={d.stage} />
              </div>
              <p className="mt-1 break-words text-sm text-muted">{clientLine(d.client)}</p>
              <div className="mt-3 flex items-center justify-between gap-3 text-sm">
                <span className="num font-medium">{formatMoney(d.value)}</span>
                <span className="min-w-0 truncate text-muted">
                  {showOwner ? d.owner?.name : formatDate(d.updatedAt)}
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
