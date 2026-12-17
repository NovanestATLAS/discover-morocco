// Shared budget assumptions and maths for the homepage estimator and the trip planner.
import { t, LOCALE } from './i18n.js';
//
// IMPORTANT: these per-person, per-day ranges (MAD) were set by the original site and have
// no documented source. They are illustrative planning assumptions, not quotes or averages.
// Update them here only with figures you have verified; every tool on the site reads this file.
// budget.html also lists them as static rows: update those (and the FR/ES catalogues) too.
export const STYLES = {
  budget: { label: 'Budget', min: 250, max: 400 },
  mid: { label: 'Mid-range', min: 500, max: 850 },
  comfort: { label: 'Boutique / upscale', min: 950, max: 1600 },
};

export const LIMITS = { days: { min: 1, max: 60 }, people: { min: 1, max: 12 }, daily: { min: 0, max: 100000 } };

export const fmt = (n) => new Intl.NumberFormat(LOCALE).format(Math.round(n));

const clampInt = (value, { min, max }) => {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return null;
  return Math.min(max, Math.max(min, n));
};

/** Resolve the per-person daily range for a style, or a custom range. Returns null if invalid. */
export function dailyRange(style, customMin, customMax) {
  if (style !== 'custom') return STYLES[style] ? { min: STYLES[style].min, max: STYLES[style].max } : null;
  const lo = clampInt(customMin, LIMITS.daily);
  const hi = clampInt(customMax === '' || customMax == null ? customMin : customMax, LIMITS.daily);
  if (lo === null || hi === null || String(customMin).trim() === '') return null;
  return { min: Math.min(lo, hi), max: Math.max(lo, hi) };
}

/** Total trip estimate. Returns null when inputs are invalid. */
export function estimate({ days, people, style, customMin, customMax }) {
  const d = clampInt(days, LIMITS.days);
  const p = clampInt(people, LIMITS.people);
  const r = dailyRange(style, customMin, customMax);
  if (d === null || p === null || !r) return null;
  return { days: d, people: p, perDay: r, low: r.min * d * p, high: r.max * d * p };
}

/** Plain-text sentence for a result (also used for the shareable summary). */
export function describe(est, unit = 'day') {
  if (!est) return t('Enter valid numbers to see an estimate.');
  const range = est.low === est.high ? `${fmt(est.low)} MAD` : `${fmt(est.low)}–${fmt(est.high)} MAD`;
  const who = t(est.people > 1 ? '{n} travellers' : '{n} traveller', { n: est.people });
  const span = t(`{n} ${unit}${est.days > 1 ? 's' : ''}`, { n: est.days });
  return t('Indicative total: {range} for {who} over {span}', { range, who, span });
}
