// Contextual recommendations: <aside class="reco" data-reco="accommodation activity transport"
// data-reco-context="marrakech">. The aside holds useful non-commercial planning tips in the page
// itself (translated with the page). Partner offers are added only for providers that are switched
// on in data/affiliates.json and pass the checks in affiliates.js; otherwise nothing is added.
// data-reco-context picks the partner page through contextPlaces and each provider's placeUrls.
//
// Offers show as photo cards (one per kind of service, a clear button per partner, a visible
// "Affiliate link" tag), at most twice on a guide, so they never outweigh the travel information:
//  - one card beside the section it helps with: <div class="reco-inline no-print" data-reco-inline="activity"
//    data-reco-context="fes"></div> placed in the page (tours after the sights, car hire beside driving);
//  - the box at the end of the guide (.reco-partners).
// Car hire is listed in data-reco only on guides where driving genuinely helps.
// The order of the words in data-reco is the order of the cards. data-reco-theme="desert" picks the
// desert photo on a page whose place is not the desert itself (Agafay or Sahara).
// Card photos are the site's own photos (credited on gallery.html), with the terracotta and saffron
// strip of the Canva card design drawn in CSS.
import { t } from './i18n.js';
import { activeProviders, placeFor } from './affiliates.js';

const LABEL = { accommodation: 'Places to stay', activity: 'Tours and activities', transport: 'Car hire and mobile data' };

// slug: [width, height] of its 960 file
const PHOTOS = { 'erg-chebbi-camels': [960, 600], 'marrakech-souk-lanterns': [960, 642], 'dades-gorges-road': [960, 640] };
const DESERT_PLACES = new Set(['merzouga']);

async function loadConfig() {
  try {
    // no-cache: revalidate with the server each time, so a partner switched on or off shows at once.
    const res = await fetch(new URL('../../data/affiliates.json', import.meta.url), { cache: 'no-cache' });
    if (!res.ok) return {};
    return (await res.json()) || {};
  } catch { return {}; }
}

// What a card says, by kind of service. Partners of one kind share a card, each with its own button.
function cardText(category, providers, desert) {
  if (category === 'activity') {
    return desert
      ? { title: 'Desert trips and camps', text: 'Compare camel treks, desert camps and 4x4 trips, read recent reviews and book before you go.', button: 'See tours on {name}', photo: 'erg-chebbi-camels' }
      : { title: 'Tours and day trips', text: 'Compare guided tours and day trips, read recent reviews and book before you go.', button: 'See tours on {name}', photo: 'marrakech-souk-lanterns' };
  }
  if (category === 'transport') {
    return providers.every((p) => p.label === 'Car hire')
      ? { title: 'Car hire', text: 'Compare hire cars from several companies in one search, with pick-up at the airport or in town.', button: 'Compare cars on {name}', photo: 'dades-gorges-road' }
      : { title: LABEL.transport, text: 'Compare car hire and mobile data for your trip.', button: 'Go to {name}', photo: 'dades-gorges-road' };
  }
  return { title: LABEL.accommodation, text: 'Compare places to stay for your dates.', button: 'See stays on {name}', photo: 'marrakech-souk-lanterns' };
}

function photo(slug) {
  const box = document.createElement('div');
  box.className = 'pcard-photo';
  const img = document.createElement('img');
  const src = (w) => new URL(`../photos/${slug}-${w}.webp`, import.meta.url).href;
  img.src = src(480);
  img.srcset = `${src(480)} 480w, ${src(960)} 960w`;
  img.sizes = '(max-width: 560px) 130px, 320px';
  const [w, h] = PHOTOS[slug];
  img.width = w;
  img.height = h;
  img.alt = ''; // decorative: the card's title and buttons say what it offers
  img.loading = 'lazy';
  img.decoding = 'async';
  box.append(img);
  return box;
}

function card(category, providers, place, desert) {
  const c = cardText(category, providers, desert);
  const art = document.createElement('article');
  art.className = 'pcard';
  art.dataset.kind = category;
  const pic = photo(c.photo);
  const tag = document.createElement('span');
  tag.className = 'pcard-tag';
  tag.textContent = t(providers.length > 1 ? 'Affiliate links' : (providers[0].disclosureLabel || 'Affiliate link'));
  pic.append(tag);
  const body = document.createElement('div');
  body.className = 'pcard-body';
  const title = document.createElement('p');
  title.className = 'pcard-title';
  title.textContent = t(c.title);
  const text = document.createElement('p');
  text.className = 'pcard-text';
  text.textContent = t(c.text);
  const actions = document.createElement('div');
  actions.className = 'pcard-actions';
  providers.forEach((p, i) => {
    const a = document.createElement('a');
    a.className = i === 0 ? 'btn small pcard-btn' : 'btn small ghost pcard-btn';
    a.href = p.url;
    a.target = '_blank';
    a.rel = 'sponsored noopener';
    a.dataset.affiliateProvider = p.id;
    a.dataset.affiliateCategory = category;
    if (place) a.dataset.affiliatePlace = place;
    a.textContent = t(c.button, { name: p.name });
    const hidden = document.createElement('span');
    hidden.className = 'visually-hidden';
    hidden.textContent = ` ${t('(opens in a new tab)')}`;
    a.append(hidden);
    actions.append(a);
  });
  body.append(title, text, actions);
  art.append(pic, body);
  return art;
}

// One card per kind of service, in the order given.
function cards(config, providers, el, kinds) {
  const place = placeFor(config, el.dataset.recoContext || '');
  const desert = el.dataset.recoTheme === 'desert' || DESERT_PLACES.has(place);
  const list = [];
  for (const category of kinds) {
    const ps = activeProviders(providers, category, place);
    if (ps.length) list.push(card(category, ps, place, desert));
  }
  return list;
}

function disclosure() {
  const note = document.createElement('p');
  note.className = 'fineprint reco-disclosure';
  note.textContent = t('Affiliate links: if you book through them, GoDiscoverMorocco.com may earn a commission, at no extra cost to you.');
  return note;
}

function grid(list) {
  const g = document.createElement('div');
  g.className = 'pcards';
  g.append(...list);
  return g;
}

export async function initRecommendations(root = document) {
  const slots = root.querySelectorAll('[data-reco]');
  const inline = root.querySelectorAll('[data-reco-inline]');
  if (!slots.length && !inline.length) return;
  const config = await loadConfig();
  const providers = Array.isArray(config.providers) ? config.providers : [];
  for (const slot of slots) {
    const kinds = (slot.dataset.reco || '').split(/\s+/).filter(Boolean);
    const list = cards(config, providers, slot, kinds);
    if (!list.length) continue;
    const box = document.createElement('div');
    box.className = 'reco-partners';
    const h = document.createElement('h3');
    h.textContent = t('Book with our partners');
    box.append(h, grid(list), disclosure());
    slot.append(box);
  }
  for (const el of inline) {
    const list = cards(config, providers, el, (el.dataset.recoInline || '').split(/\s+/).filter(Boolean));
    if (list.length) el.append(grid(list), disclosure());
  }
}
