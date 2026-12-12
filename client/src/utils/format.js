import { CURRENCY } from '../constants/index.js';

const currency = (digits) =>
  new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: CURRENCY,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });

const whole = currency(0);
const withCents = currency(2);
const compact = new Intl.NumberFormat(undefined, {
  style: 'currency',
  currency: CURRENCY,
  notation: 'compact',
  maximumFractionDigits: 1,
});
const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

/** The API stores money as integer minor units (paise/cents). Whole amounts show no decimals, otherwise always two. */
export const formatMoney = (minor) => (minor % 100 === 0 ? whole : withCents).format(minor / 100);
export const formatCompactMoney = (minor) => compact.format(minor / 100);
export const toMinor = (major) => Math.round(Number(major) * 100);
export const toMajor = (minor) => minor / 100;
export const formatDate = (iso) => date.format(new Date(iso));
export const formatDateTime = (iso) => dateTime.format(new Date(iso));
/** Basis points to a percentage label: 1600 -> "16%", 1250 -> "12.5%". */
export const formatBps = (bps) => `${bps / 100}%`;