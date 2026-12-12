import { calculateQuote } from '../src/services/quote.calculator.js';

const line = (quantity, unitPrice, taxBps = 0) => ({ quantity, unitPrice, taxBps });

describe('calculateQuote', () => {
  it('applies a percentage discount before tax', () => {
    const { lines, totals } = calculateQuote([line(2, 50000, 1600), line(1, 25000, 0)], { kind: 'percent', value: 1000 });
    expect(totals).toEqual({ subtotal: 125000, discount: 12500, tax: 14400, total: 126900 });
    expect(lines.map((l) => l.discount)).toEqual([10000, 2500]);
    expect(lines.map((l) => l.tax)).toEqual([14400, 0]);
  });

  it('splits a fixed discount without losing a minor unit', () => {
    const { lines, totals } = calculateQuote([line(1, 10000), line(1, 10000), line(1, 10000)], { kind: 'fixed', value: 100 });
    expect(lines.map((l) => l.discount)).toEqual([34, 33, 33]);
    expect(totals.discount).toBe(100);
    expect(totals.total).toBe(29900);
  });

  it('rounds tax half up per line', () => {
    // 1 x 1005 at 10% = 100.5 -> 101
    expect(calculateQuote([line(1, 1005, 1000)]).totals.tax).toBe(101);
  });

  it('allows a discount equal to the subtotal', () => {
    const { totals } = calculateQuote([line(3, 999, 1600)], { kind: 'fixed', value: 2997 });
    expect(totals).toEqual({ subtotal: 2997, discount: 2997, tax: 0, total: 0 });
  });

  it('rejects a discount larger than the subtotal', () => {
    expect(() => calculateQuote([line(1, 1000)], { kind: 'fixed', value: 1001 })).toThrow(/discount/i);
  });

  it('handles an empty quotation', () => {
    expect(calculateQuote([]).totals).toEqual({ subtotal: 0, discount: 0, tax: 0, total: 0 });
  });

  it('stays exact at the largest allowed values', () => {
    const { totals } = calculateQuote([line(10000, 1_000_000_000, 10000)]);
    expect(totals.subtotal).toBe(10_000_000_000_000);
    expect(totals.tax).toBe(10_000_000_000_000);
  });
});
