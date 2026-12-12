import { describe, expect, it } from 'vitest';
import { formatBps, formatMoney, toMajor, toMinor } from './format.js';

describe('toMinor', () => {
  it.each([
    [19.99, 1999],
    ['1234.5', 123450],
    [0.29, 29],
    [0.1 + 0.2, 30],
    [1.15, 115],
    ['0', 0],
    [100, 10000],
  ])('converts %s to %i minor units without floating-point drift', (input, expected) => {
    expect(toMinor(input)).toBe(expected);
  });
});

describe('toMajor', () => {
  it('converts minor units back to whole currency units', () => {
    expect(toMajor(123456)).toBe(1234.56);
    expect(toMajor(0)).toBe(0);
  });

  it('round-trips with toMinor', () => {
    [0, 1, 99, 1999, 123456789].forEach((minor) => expect(toMinor(toMajor(minor))).toBe(minor));
  });
});

describe('formatBps', () => {
  it('shows basis points as a percentage', () => {
    expect(formatBps(1600)).toBe('16%');
    expect(formatBps(1250)).toBe('12.5%');
    expect(formatBps(0)).toBe('0%');
  });
});

describe('formatMoney', () => {
  it('shows whole amounts without decimals', () => {
    expect(formatMoney(100000)).toMatch(/1\D?000$/);
    expect(formatMoney(0)).toMatch(/0$/);
  });

  it('always shows two decimals when there are any, so 1,000.5 never appears', () => {
    expect(formatMoney(100050)).toMatch(/1\D?000\D50$/);
    expect(formatMoney(100005)).toMatch(/1\D?000\D05$/);
    expect(formatMoney(99)).toMatch(/0\D99$/);
  });

  it('groups large amounts', () => {
    expect(formatMoney(123456789)).toMatch(/1\D?234\D?567\D89$/);
  });
});