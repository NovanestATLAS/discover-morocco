// Affiliate links from data/affiliates.json, checked before anything is shown.
// No DOM here, so the rules are unit-tested in Node (scripts/test/affiliates.test.mjs).

export const CATEGORIES = ['accommodation', 'activity', 'transport'];

/** The usable link for a provider, or null: off, no link, not https, wrong host or missing ID. */
export function affiliateUrl(p) {
  if (!p || p.enabled !== true || !CATEGORIES.includes(p.category)) return null;
  const raw = String(p.baseUrl || '').trim();
  const id = String(p.trackingId || '').trim();
  if (!raw) return null;
  if (raw.includes('{trackingId}') && !id) return null;
  let url;
  try { url = new URL(raw.replaceAll('{trackingId}', encodeURIComponent(id))); } catch { return null; }
  if (url.protocol !== 'https:') return null;
  const host = url.hostname.toLowerCase();
  const domains = Array.isArray(p.domains) ? p.domains : [];
  if (!domains.some((d) => host === d || host.endsWith(`.${d}`))) return null;
  const param = String(p.trackingParam || '').trim();
  if (param && id && !raw.includes('{trackingId}')) url.searchParams.set(param, id);
  return url.href;
}

/** Providers of one category that can be shown, each with its checked url. */
export function activeProviders(providers, category) {
  return (Array.isArray(providers) ? providers : [])
    .filter((p) => p && p.category === category)
    .map((p) => ({ ...p, url: affiliateUrl(p) }))
    .filter((p) => p.url);
}
