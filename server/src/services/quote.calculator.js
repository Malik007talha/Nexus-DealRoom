import { ApiError } from '../utils/ApiError.js';
import { mulDiv } from '../utils/money.js';

/** Splits `amount` across `weights` so the parts add up exactly (largest-remainder method). */
function allocate(amount, weights) {
  const total = weights.reduce((a, b) => a + b, 0);
  if (amount === 0 || total === 0) return weights.map(() => 0);

  const A = BigInt(amount);
  const T = BigInt(total);
  const parts = weights.map((w) => ({ floor: (A * BigInt(w)) / T, rem: (A * BigInt(w)) % T }));
  let left = Number(A - parts.reduce((s, p) => s + p.floor, 0n));

  const order = parts.map((p, i) => ({ i, rem: p.rem })).sort((a, b) => (a.rem === b.rem ? a.i - b.i : a.rem > b.rem ? -1 : 1));
  const result = parts.map((p) => Number(p.floor));
  for (const { i } of order) {
    if (left === 0) break;
    result[i] += 1;
    left -= 1;
  }
  return result;
}

/**
 * Pure function: the single source of truth for quotation totals.
 * Order of operations: line subtotals, then discount, then tax on the discounted amount.
 * `lines` are { quantity, unitPrice, taxBps, ...anything else }.
 */
export function calculateQuote(lines, discount = { kind: 'fixed', value: 0 }) {
  const subtotals = lines.map((l) => l.quantity * l.unitPrice);
  const subtotal = subtotals.reduce((a, b) => a + b, 0);

  const discountTotal = discount.kind === 'percent' ? mulDiv(subtotal, discount.value, 10000) : discount.value;
  if (discountTotal > subtotal) throw ApiError.badRequest('The discount cannot be larger than the subtotal');

  const lineDiscounts = allocate(discountTotal, subtotals);
  const priced = lines.map((l, i) => {
    const taxable = subtotals[i] - lineDiscounts[i];
    const tax = mulDiv(taxable, l.taxBps, 10000);
    return { ...l, subtotal: subtotals[i], discount: lineDiscounts[i], tax, total: taxable + tax };
  });

  const taxTotal = priced.reduce((s, l) => s + l.tax, 0);
  return {
    lines: priced,
    totals: { subtotal, discount: discountTotal, tax: taxTotal, total: subtotal - discountTotal + taxTotal },
  };
}
