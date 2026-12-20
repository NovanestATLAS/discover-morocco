// Affiliate links from data/affiliates.json, checked before anything is shown.
// No DOM here, so the rules are unit-tested in Node (scripts/test/affiliates.test.mjs).

export const CATEGORIES = ['accommodation', 'activity', 'transport'];

function onDomains(url, domains) {
  const host = url.hostname.toLowerCase();
  return (Array.isArray(domains) ? domains : []).some((d) => host === d || host.endsWith(`.${d}`));
}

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
  if (!onDomains(url, p.domains)) return null;
  const param = String(p.trackingParam || '').trim();
  if (param && id && !raw.includes('{trackingId}')) url.searchParams.set(param, id);
  return url.href;
}

/**
 * The provider's own page for one place (placeUrls[place], for example its Marrakech tours), with the
 * tracking parameters of its checked base link copied onto it. Falls back to the base link when the
 * provider has no valid page for that place, and is null whenever the base link itself is not usable.
 */
export function placeUrl(p, place) {
  const base = affiliateUrl(p);
  if (!base || !place || !p.placeUrls || !Object.hasOwn(p.placeUrls, place)) return base;
  let url;
  try { url = new URL(String(p.placeUrls[place] || '').trim()); } catch { return base; }
  if (url.protocol !== 'https:' || !onDomains(url, p.domains)) return base;
  for (const [k, v] of new URL(base).searchParams) url.searchParams.set(k, v);
  return url.href;
}

/** The place a page's data-reco-context points to, from the config's contextPlaces map. */
export function placeFor(config, context) {
  const map = config && config.contextPlaces;
  return map && Object.hasOwn(map, context) ? map[context] : context;
}

/** Providers of one category that can be shown, each with its checked url (for a place, if given). */
export function activeProviders(providers, category, place) {
  return (Array.isArray(providers) ? providers : [])
    .filter((p) => p && p.category === category)
    .map((p) => ({ ...p, url: place ? placeUrl(p, place) : affiliateUrl(p) }))
    .filter((p) => p.url);
}
