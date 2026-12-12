import { formatBps, formatMoney } from '../../utils/format.js';

/** Read-only lines. A table from 768px, stacked cards below. */
export function LineItemsView({ lines }) {
  if (lines.length === 0) return <p className="text-sm text-muted">This quotation has no products yet.</p>;
  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border text-muted">
            <tr>
              <th scope="col" className="py-2 pr-3 font-medium">Item</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Qty</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Unit price</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Discount</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Tax</th>
              <th scope="col" className="py-2 pl-3 text-right font-medium">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {lines.map((l, i) => (
              <tr key={`${l.name}-${i}`}>
                <td className="max-w-[16rem] py-3 pr-3">
                  <p className="font-medium">{l.name}</p>
                  {l.description && <p className="text-xs text-muted">{l.description}</p>}
                </td>
                <td className="num px-3 py-3 text-right">{l.quantity}</td>
                <td className="num whitespace-nowrap px-3 py-3 text-right">{formatMoney(l.unitPrice)}</td>
                <td className="num whitespace-nowrap px-3 py-3 text-right">{formatMoney(l.discount)}</td>
                <td className="num whitespace-nowrap px-3 py-3 text-right">{formatMoney(l.tax)} <span className="text-xs text-muted">({formatBps(l.taxBps)})</span></td>
                <td className="num whitespace-nowrap py-3 pl-3 text-right font-medium">{formatMoney(l.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="space-y-3 md:hidden">
        {lines.map((l, i) => (
          <li key={`${l.name}-${i}`} className="rounded-lg border border-border p-3">
            <p className="break-words font-medium">{l.name}</p>
            {l.description && <p className="break-words text-xs text-muted">{l.description}</p>}
            <p className="num mt-2 text-sm text-muted">{l.quantity} × {formatMoney(l.unitPrice)}</p>
            <p className="num mt-1 text-sm">
              <span className="text-muted">Tax {formatBps(l.taxBps)}: </span>{formatMoney(l.tax)}
            </p>
            <p className="num mt-1 text-right text-sm font-semibold">{formatMoney(l.total)}</p>
          </li>
        ))}
      </ul>
    </>
  );
}