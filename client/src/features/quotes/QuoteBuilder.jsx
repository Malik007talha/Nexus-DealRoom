import { Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button.jsx';
import { Input } from '../../components/ui/Input.jsx';
import { Select } from '../../components/ui/Select.jsx';
import { quotesService } from '../../services/quotes.service.js';
import { formatMoney, toMajor, toMinor } from '../../utils/format.js';
import { QuoteTotals } from './QuoteTotals.jsx';

const ZERO = { subtotal: 0, discount: 0, tax: 0, total: 0 };
const qtyValid = (s) => s !== '' && Number.isInteger(Number(s)) && Number(s) >= 1 && Number(s) <= 10000;

const initialLines = (quote) =>
  (quote?.lineItems ?? []).map((l) => ({ product: l.product, name: l.name, unitPrice: l.unitPrice, qty: String(l.quantity) }));

const initialDiscount = (quote) => {
  if (!quote || quote.discount.value === 0) return '';
  return String(quote.discount.kind === 'percent' ? quote.discount.value / 100 : toMajor(quote.discount.value));
};

/**
 * Totals shown here come from the server's preview endpoint, which uses the same calculator
 * as saving. The browser never does its own money maths, so the figures cannot drift.
 */
export function QuoteBuilder({ quote, products, isManager, onSave, onCancel }) {
  const [lines, setLines] = useState(() => initialLines(quote));
  const [kind, setKind] = useState(quote?.discount.kind ?? 'percent');
  const [discountText, setDiscountText] = useState(() => initialDiscount(quote));
  const [validityDays, setValidityDays] = useState(String(quote?.validityDays ?? 30));
  const [terms, setTerms] = useState(quote?.terms ?? '');
  const [preview, setPreview] = useState(null);
  const [previewError, setPreviewError] = useState('');
  const [previewing, setPreviewing] = useState(false);
  const [busy, setBusy] = useState('');
  const [formError, setFormError] = useState('');

  const qtyOk = lines.every((l) => qtyValid(l.qty));
  const discountNumber = discountText === '' ? 0 : Number(discountText);
  const discountOk = Number.isFinite(discountNumber) && discountNumber >= 0 && (kind === 'fixed' || discountNumber <= 100);
  const discount = useMemo(
    () => ({ kind, value: kind === 'percent' ? Math.round(discountNumber * 100) : toMinor(discountNumber) }),
    [kind, discountNumber],
  );
  const payloadLines = useMemo(
    () => (qtyOk ? lines.map((l) => ({ product: l.product, quantity: Number(l.qty) })) : null),
    [lines, qtyOk],
  );

  useEffect(() => {
    if (!payloadLines || !discountOk) { setPreviewing(false); return undefined; }
    if (payloadLines.length === 0) { setPreview(null); setPreviewError(''); setPreviewing(false); return undefined; }
    let active = true;
    setPreviewing(true);
    const timer = setTimeout(() => {
      quotesService
        .preview({ lines: payloadLines, discount })
        .then((r) => active && (setPreview(r), setPreviewError('')))
        .catch((e) => active && setPreviewError(e.message))
        .finally(() => active && setPreviewing(false));
    }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [payloadLines, discountOk, discount]);

  const available = products.filter((p) => !lines.some((l) => l.product === p.id));
  const addProduct = (id) => {
    const p = products.find((x) => x.id === id);
    if (p) setLines((ls) => [...ls, { product: p.id, name: p.name, unitPrice: p.unitPrice, qty: '1' }]);
  };
  const setQty = (i, qty) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, qty } : l)));
  const removeLine = (i) => setLines((ls) => ls.filter((_, j) => j !== i));

  const save = async (submit) => {
    const days = Number(validityDays);
    if (!qtyOk) return setFormError('Quantities must be whole numbers from 1 to 10,000.');
    if (!discountOk) return setFormError(kind === 'percent' ? 'Enter a discount between 0 and 100%.' : 'Enter a valid discount amount.');
    if (!Number.isInteger(days) || days < 1 || days > 365) return setFormError('Validity must be between 1 and 365 days.');
    setFormError('');
    setBusy(submit ? 'submit' : 'draft');
    try {
      await onSave({ lines: payloadLines, discount, validityDays: days, terms }, submit);
    } catch (err) {
      setFormError(err.message);
      setBusy('');
    }
    return undefined;
  };

  const totals = lines.length === 0 ? ZERO : preview?.totals ?? ZERO;
  const lineTotal = (i) => (preview?.lines.length === lines.length ? preview.lines[i]?.total : undefined);
  const blocked = Boolean(previewError) || !qtyOk || !discountOk;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:items-start">
      <div className="space-y-4">
        <section aria-label="Products" className="rounded-xl border border-border bg-surface p-4 sm:p-6">
          <h2 className="mb-4 text-base font-semibold">Products</h2>

          {lines.length > 0 && (
            <ul className="mb-4 space-y-3">
              {lines.map((l, i) => (
                <li key={l.product} className="rounded-lg border border-border p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="break-words text-sm font-medium">{l.name}</p>
                      <p className="num text-xs text-muted">{formatMoney(l.unitPrice)} each</p>
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove ${l.name}`}
                      onClick={() => removeLine(i)}
                      className="-mr-2 -mt-2 grid h-11 w-11 shrink-0 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-danger"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="mt-2 flex items-end justify-between gap-3">
                    <div className="w-28">
                      <label htmlFor={`qty-${l.product}`} className="mb-1 block text-xs text-muted">Quantity</label>
                      <input
                        id={`qty-${l.product}`}
                        type="number"
                        inputMode="numeric"
                        min="1"
                        max="10000"
                        step="1"
                        value={l.qty}
                        aria-invalid={!qtyValid(l.qty)}
                        onChange={(e) => setQty(i, e.target.value)}
                        className={`num block min-h-11 w-full rounded-lg border bg-surface px-3 text-base text-text sm:text-sm ${qtyValid(l.qty) ? 'border-border' : 'border-danger'}`}
                      />
                    </div>
                    <p className={`num break-all text-right text-sm font-medium ${previewing ? 'opacity-50' : ''}`}>
                      {lineTotal(i) === undefined ? '' : formatMoney(lineTotal(i))}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {products.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted">
              The product catalogue is empty.{' '}
              {isManager ? (
                <Link to="/products" className="font-medium text-primary hover:underline">Add products</Link>
              ) : (
                'Ask a sales manager to add products.'
              )}
            </p>
          ) : (
            <Select
              label="Add a product"
              hideLabel
              value=""
              disabled={available.length === 0}
              onChange={(e) => e.target.value && addProduct(e.target.value)}
            >
              <option value="">{available.length ? 'Add a product…' : 'All products added'}</option>
              {available.map((p) => (
                <option key={p.id} value={p.id}>{p.name} · {formatMoney(p.unitPrice)}</option>
              ))}
            </Select>
          )}
        </section>

        <section aria-label="Terms" className="rounded-xl border border-border bg-surface p-4 sm:p-6">
          <label htmlFor="terms" className="mb-1.5 block text-base font-semibold">Terms and conditions</label>
          <textarea
            id="terms"
            rows={5}
            maxLength={2000}
            value={terms}
            onChange={(e) => setTerms(e.target.value)}
            placeholder="Payment schedule, delivery, warranty…"
            className="block w-full rounded-lg border border-border bg-surface px-3 py-2 text-base text-text placeholder:text-muted sm:text-sm"
          />
          <p className="mt-1.5 text-xs text-muted">Printed on the proposal PDF.</p>
        </section>
      </div>

      <aside className="rounded-xl border border-border bg-surface p-4 sm:p-6 lg:sticky lg:top-20">
        <h2 className="mb-4 text-base font-semibold">Summary</h2>
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-3">
          <Select label="Discount" value={kind} onChange={(e) => { setKind(e.target.value); setDiscountText(''); }}>
            <option value="percent">Percent</option>
            <option value="fixed">Fixed amount</option>
          </Select>
          <Input
            label={kind === 'percent' ? 'Percent (%)' : 'Amount'}
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            value={discountText}
            onChange={(e) => setDiscountText(e.target.value)}
            error={discountOk ? undefined : 'Invalid discount'}
          />
        </div>
        <Input
          label="Valid for (days)"
          type="number"
          inputMode="numeric"
          min="1"
          max="365"
          value={validityDays}
          onChange={(e) => setValidityDays(e.target.value)}
          className="mt-3"
        />

        <div className={`mt-5 border-t border-border pt-4 ${previewing ? 'opacity-60' : ''}`}>
          <QuoteTotals totals={totals} />
          <p className="mt-2 text-xs text-muted">Discount is applied before tax.</p>
        </div>

        {(previewError || formError) && (
          <p role="alert" className="mt-4 rounded-lg bg-danger-soft px-3 py-2.5 text-sm text-danger">
            {formError || previewError}
          </p>
        )}

        <div className="mt-5 flex flex-col gap-2">
          <Button loading={busy === 'submit'} disabled={Boolean(busy) || blocked || lines.length === 0} onClick={() => save(true)}>
            Save and submit for approval
          </Button>
          <Button variant="secondary" loading={busy === 'draft'} disabled={Boolean(busy) || blocked} onClick={() => save(false)}>
            Save as draft
          </Button>
          <Button variant="ghost" disabled={Boolean(busy)} onClick={onCancel}>Cancel</Button>
        </div>
      </aside>
    </div>
  );
}
