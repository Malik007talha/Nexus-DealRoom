import { formatMoney } from '../../utils/format.js';

export function QuoteTotals({ totals }) {
  const row = 'flex items-baseline justify-between gap-4 text-sm';
  return (
    <dl className="space-y-2">
      <div className={row}><dt className="text-muted">Subtotal</dt><dd className="num">{formatMoney(totals.subtotal)}</dd></div>
      <div className={row}><dt className="text-muted">Discount</dt><dd className="num">{totals.discount ? `− ${formatMoney(totals.discount)}` : formatMoney(0)}</dd></div>
      <div className={row}><dt className="text-muted">Tax</dt><dd className="num">{formatMoney(totals.tax)}</dd></div>
      <div className="flex items-baseline justify-between gap-4 border-t border-border pt-3">
        <dt className="font-semibold">Total</dt>
        <dd className="num break-all text-lg font-semibold">{formatMoney(totals.total)}</dd>
      </div>
    </dl>
  );
}
