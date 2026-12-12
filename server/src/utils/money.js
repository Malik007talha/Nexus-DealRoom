/**
 * Integer money maths. Values are minor units (paise/cents), rates are basis points (1% = 100).
 * BigInt keeps the intermediate product exact; the result is rounded half up.
 */
export function mulDiv(a, b, d) {
  const n = BigInt(a) * BigInt(b);
  const den = BigInt(d);
  return Number((n * 2n + den) / (2n * den));
}
