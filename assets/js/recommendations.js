// Contextual recommendations: <aside class="reco" data-reco="accommodation activity transport"
// data-reco-context="marrakech">. The aside holds useful non-commercial planning tips in the page
// itself (translated with the page). Partner links are added only for providers that are switched
// on in data/affiliates.json and pass the checks in affiliates.js; otherwise nothing is added.
// data-reco-context picks the partner page through contextPlaces and each provider's placeUrls.
import { t } from './i18n.js';
import { activeProviders, placeFor } from './affiliates.js';

const LABEL = { accommodation: 'Places to stay', activity: 'Tours and activities', transport: 'Car hire and mobile data' };

async function loadConfig() {
  try {
    // no-cache: revalidate with the server each time, so a partner switched on or off shows at once.
    const res = await fetch(new URL('../../data/affiliates.json', import.meta.url), { cache: 'no-cache' });
    if (!res.ok) return {};
    return (await res.json()) || {};
  } catch { return {}; }
}

export async function initRecommendations(root = document) {
  const slots = root.querySelectorAll('[data-reco]');
  if (!slots.length) return;
  const config = await loadConfig();
  const providers = Array.isArray(config.providers) ? config.providers : [];
  for (const slot of slots) {
    // Each partner links to its own page for the place this guide is about (Merzouga desert trips on
    // the Merzouga guide), or to its home page when it has none.
    const place = placeFor(config, slot.dataset.recoContext || '');
    const items = (slot.dataset.reco || '').split(/\s+/).flatMap((c) => activeProviders(providers, c, place).map((p) => [c, p]));
    if (!items.length) continue;
    const box = document.createElement('div');
    box.className = 'reco-partners';
    const h = document.createElement('h3');
    h.textContent = t('Book with our partners');
    const ul = document.createElement('ul');
    for (const [category, p] of items) {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.className = 'ext';
      a.href = p.url;
      a.target = '_blank';
      a.rel = 'sponsored noopener';
      a.dataset.affiliateProvider = p.id;
      a.dataset.affiliateCategory = category;
      if (place) a.dataset.affiliatePlace = place;
      a.textContent = p.name;
      const hidden = document.createElement('span');
      hidden.className = 'visually-hidden';
      hidden.textContent = ` ${t('(opens in a new tab)')}`;
      a.append(hidden);
      const small = document.createElement('small');
      small.textContent = `${t(LABEL[category] && p.label ? p.label : LABEL[category])} · ${t(p.disclosureLabel || 'Affiliate link')}`;
      li.append(a, ' ', small);
      ul.append(li);
    }
    const note = document.createElement('p');
    note.className = 'fineprint reco-disclosure';
    note.textContent = t('Affiliate links: if you book through them, Discover Morocco may earn a commission, at no extra cost to you.');
    box.append(h, ul, note);
    slot.append(box);
  }
}
