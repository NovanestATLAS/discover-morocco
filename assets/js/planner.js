// Trip planner: build a multi-stop route, check nights against the site's own guide
// recommendations, estimate a budget, open the route in Google Maps, share or print it.
//
// Stay suggestions below are taken from the published destination guides on this site.
// `at` is each place's approximate position [latitude, longitude], used only to draw the route map.
// Do not add travel times or distances here: the Google Maps link computes those live.
// The day-by-day itinerary reads its sights from the guide pages themselves (the grid marked
// data-plan-sights) and its transfers from the route finder, so it never says more than they do.
import { t, LOCALE } from './i18n.js';
import { STYLES, estimate, describe, fmt } from './budget.js';
import { routeMapSvg } from './route-map.js';

export const GUIDES = {
  marrakech: { name: 'Marrakech', url: 'destinations/marrakech.html', map: 'Marrakech, Morocco', min: 2, max: 4, hint: 'Guide suggests 2–4 days, longer with day trips.', at: [31.63, -7.99] },
  fes: { name: 'Fes', url: 'destinations/fes.html', map: 'Fes, Morocco', min: 2, max: 3, hint: 'Guide suggests at least two nights; three for a comfortable pace.', at: [34.03, -5.00] },
  chefchaouen: { name: 'Chefchaouen', url: 'destinations/chefchaouen.html', map: 'Chefchaouen, Morocco', min: 1, max: 3, hint: 'Guide suggests one or two nights, plus one for a mountain walk.', at: [35.17, -5.27] },
  essaouira: { name: 'Essaouira', url: 'destinations/essaouira.html', map: 'Essaouira, Morocco', min: 2, max: 3, hint: 'Guide suggests two nights for a short break; three for a slower pace.', at: [31.51, -9.77] },
  rabat: { name: 'Rabat', url: 'destinations/rabat.html', map: 'Rabat, Morocco', min: 1, max: 2, hint: 'Guide suggests one or two nights.', at: [34.02, -6.84] },
  casablanca: { name: 'Casablanca', url: 'destinations/casablanca.html', map: 'Casablanca, Morocco', min: 1, max: 2, hint: 'Guide suggests one full day; two for a slower pace.', at: [33.57, -7.59] },
  meknes: { name: 'Meknes & Volubilis', url: 'destinations/meknes.html', map: 'Meknes, Morocco', min: 1, max: 2, hint: 'Guide suggests one or two nights, with half a day for Volubilis.', at: [33.89, -5.55] },
  tangier: { name: 'Tangier & Asilah', url: 'destinations/tangier.html', map: 'Tangier, Morocco', min: 1, max: 2, hint: 'Guide suggests one or two nights, including Cap Spartel or Asilah.', at: [35.77, -5.80] },
  ouarzazate: { name: 'Ouarzazate & Aït Benhaddou', url: 'destinations/ouarzazate.html', map: 'Ouarzazate, Morocco', min: 1, max: 2, hint: 'Guide suggests one or two nights on the way to the desert.', at: [30.92, -6.89] },
  'high-atlas': { name: 'Imlil, Toubkal & Ouzoud', url: 'destinations/high-atlas.html', map: 'Imlil, Morocco', min: 2, max: null, hint: 'Guide suggests at least two days for the Toubkal climb.', at: [31.14, -7.92] },
  merzouga: { name: 'Merzouga & the Sahara', url: 'destinations/merzouga.html', map: 'Merzouga, Morocco', min: 2, max: null, hint: 'Guide suggests at least two nights in the region.', at: [31.10, -4.01] },
  agadir: { name: 'Agadir & Taghazout', url: 'destinations/agadir.html', map: 'Agadir, Morocco', min: 2, max: 5, hint: 'Guide suggests two nights for Agadir, more for surfing in Taghazout.', at: [30.42, -9.60] },
  'al-hoceima': { name: 'Al Hoceima', url: 'destinations/al-hoceima.html', map: 'Al Hoceima, Morocco', min: 2, max: 4, hint: 'Guide suggests two or three nights, longer for a summer beach break.', at: [35.25, -3.93] },
  dakhla: { name: 'Dakhla', url: 'destinations/dakhla.html', map: 'Dakhla, Morocco', min: 3, max: 7, hint: 'Guide suggests three or four nights, a week or more for kitesurfing.', at: [23.68, -15.96] },
  ski: { name: 'Ifrane & Michlifen (snow)', url: 'destinations/ski.html', map: 'Ifrane, Morocco', min: 1, max: 2, hint: 'Guide suggests one or two nights, often combined with Fes or Meknes.', at: [33.53, -5.11] },
};

// Route finder place ids where they differ from the planner's.
const ROUTE_IDS = { 'high-atlas': 'imlil', ski: 'ifrane' };

// Day plans, only where a guide says how to group its sights (ids are the guide's card ids).
// Each guide states its grouping in a "How to group the sights" note.
// Marrakech: "Bahia Palace, El Badi Palace and the Saadian Tombs … one morning, on foot. The souks
// and the Ben Youssef Madrasa … an afternoon. Majorelle Garden … needs a booked time slot. Keep the
// evenings for Jemaa el-Fnaa." The Koutoubia is "on the way between the square and the kasbah".
export const DAY_PLANS = {
  marrakech: {
    evening: { title: 'Evening: Jemaa el-Fnaa', ids: ['sight-jemaa'] },
    blocks: [
      { title: 'Morning on foot: the Koutoubia and the palaces south of the square', ids: ['sight-koutoubia', 'sight-bahia', 'sight-badi', 'sight-saadian'], from: 'sight-jemaa' },
      { title: 'Afternoon on foot: the souks and the Ben Youssef Madrasa', ids: ['sight-souks', 'sight-ben-youssef'], from: 'sight-jemaa' },
      { title: 'Majorelle Garden, outside the walls (book a time slot online first)', ids: ['sight-majorelle'] },
    ],
  },
  // Fes: the main souk street runs from Bab Bou Jeloud past the Bou Inania Madrasa to the Al Quaraouiyine
  // area; Place Seffarine and the Chouara Tannery are beyond it ("one full day for the medina"). The
  // Al Batha Museum is near Bab Bou Jeloud; the Jewish culture museum is in the Mellah, in Fes el-Jdid.
  fes: {
    blocks: [
      { title: 'Morning on foot: down the main souk street, from the Bou Inania Madrasa to the Al Quaraouiyine area', ids: ['sight-bou-inania', 'sight-qarawiyyin'] },
      { title: 'Afternoon on foot: Place Seffarine, the Chouara Tannery and the artisan quarters', ids: ['sight-seffarine', 'sight-chouara', 'sight-artisans'], from: 'sight-qarawiyyin' },
      { title: 'The Al Batha Museum, near Bab Bou Jeloud (closed on Tuesdays)', ids: ['museum-44'] },
      { title: 'Fes el-Jdid: the Museum of Moroccan Jewish Culture in the Mellah (closed on Tuesdays)', ids: ['museum-56'] },
    ],
  },
  // Rabat: the Kasbah and the medina one morning; the Hassan Tower, the mausoleum and the Chellah one
  // afternoon ("one full day"); with a second day, the city-centre museums and Salé.
  rabat: {
    blocks: [
      { title: 'Morning on foot: the Kasbah of the Udayas and the medina', ids: ['sight-kasbah', 'museum-39'] },
      { title: 'Afternoon: the Hassan Tower, the Mausoleum of Mohammed V and the Chellah', ids: ['sight-hassan', 'sight-mausoleum', 'sight-chellah'] },
      { title: 'City-centre museums: the MMVI and the Museum of History and Civilisations (closed on Tuesdays)', ids: ['museum-31', 'museum-27'] },
      { title: 'Salé, across the Bou Regreg by tram', ids: ['sight-sale'] },
    ],
  },
  // Tangier: the Grand Socco, the medina and the Legation, then the Kasbah ("one night for the medina and the
  // American Legation"); with a second day, Cap Spartel and the Caves of Hercules (or Asilah), and Villa Harris.
  tangier: {
    blocks: [
      { title: 'Morning on foot: from the Grand Socco into the medina, to the Petit Socco and the American Legation', ids: ['sight-grand-socco', 'museum-38', 'sight-petit-socco', 'sight-legation'] },
      { title: 'Afternoon on foot: up to the Kasbah and its two museums', ids: ['museum-28', 'museum-33'], from: 'sight-legation' },
      { title: 'Cap Spartel and the Caves of Hercules, by taxi or car (or a day in Asilah instead)', ids: ['sight-spartel', 'sight-hercules'], walk: false },
      { title: 'Villa Harris – Museum of Tangier, on the bay', ids: ['museum-32'] },
    ],
  },
  // Meknes: the monuments around Bab Mansour one morning, Heri es-Souani one afternoon ("one full day"),
  // then Volubilis and Moulay Idriss Zerhoun ("half a day").
  meknes: {
    blocks: [
      { title: 'Morning on foot: around Place el-Hedim and Bab Mansour', ids: ['sight-bou-inania', 'museum-37', 'sight-hedim', 'sight-bab-mansour', 'sight-mausoleum'] },
      { title: 'Afternoon: Heri es-Souani, the granaries of the imperial kasbah', ids: ['sight-heri'], from: 'sight-mausoleum' },
      { title: 'Half a day: Volubilis and Moulay Idriss Zerhoun, by grand taxi, with a driver or on a tour', ids: ['sight-volubilis', 'sight-moulay-idriss'], walk: false },
    ],
  },
  // essaouira: follows the "How to group the sights" note in destinations/essaouira.html.
  essaouira: {
    blocks: [
      { title: 'Morning on foot: the fishing port and the medina', ids: ['sight-port', 'sight-medina'] },
      { title: 'Afternoon: the beach, south of the port', ids: ['sight-beach'], walk: false },
      { title: 'Sunset on the Skala de la Ville', ids: ['sight-skala'], walk: false },
    ],
  },
  // chefchaouen: follows the "How to group the sights" note in destinations/chefchaouen.html.
  chefchaouen: {
    blocks: [
      { title: 'Morning on foot: the blue medina and Plaza Uta el-Hammam', ids: ['sight-medina', 'sight-uta'] },
      { title: 'Late afternoon on foot: Ras el Ma and the walk up to the Spanish Mosque', ids: ['sight-ras-el-ma', 'sight-spanish-mosque'], from: 'sight-uta' },
      { title: 'A day in the Rif mountains with a local guide', ids: ['sight-rif'], walk: false },
    ],
  },
  // ouarzazate: follows the "How to group the sights" note in destinations/ouarzazate.html.
  ouarzazate: {
    blocks: [
      { title: 'A day by car, taxi or tour: Aït Benhaddou', ids: ['sight-ait-benhaddou'], walk: false },
      { title: 'Back towards town: Atlas Studios and the Taourirt Kasbah', ids: ['sight-atlas-studios', 'sight-taourirt'], walk: false },
      { title: 'East of town: the palm grove of Skoura', ids: ['sight-skoura'], walk: false },
    ],
  },
  // high-atlas: follows the "How to group the sights" note in destinations/high-atlas.html.
  'high-atlas': {
    blocks: [
      { title: 'A walk in the valleys around Imlil with a professional guide', ids: ['sight-imlil'], walk: false },
      { title: 'The Toubkal ascent: two days, with a night in the refuge', ids: ['sight-toubkal'], walk: false },
    ],
  },
  // merzouga: follows the "How to group the sights" note in destinations/merzouga.html.
  merzouga: {
    blocks: [
      { title: 'Into the Erg Chebbi dunes for the sunset, then a night in camp', ids: ['sight-erg-chebbi', 'sight-camp', 'sight-stars'], walk: false },
      { title: 'Khamlia and its Gnawa music', ids: ['sight-khamlia', 'sight-culture'], walk: false },
    ],
  },
  // agadir: follows the "How to group the sights" note in destinations/agadir.html.
  agadir: {
    blocks: [
      { title: 'Morning in the centre: Souk El Had and the museums', ids: ['sight-souk', 'sight-memory', 'sight-amazigh'], walk: false },
      { title: 'Afternoon: the beach and the promenade', ids: ['sight-beach', 'sight-birds'], walk: false },
      { title: 'Late afternoon: the cable car up to the Kasbah of Agadir Oufella', ids: ['sight-oufella'], walk: false },
    ],
  },
  // al-hoceima: follows the "How to group the sights" note in destinations/al-hoceima.html.
  'al-hoceima': {
    blocks: [
      { title: 'Quemado beach and the town', ids: ['sight-quemado'], walk: false },
      { title: 'Along the bay: Sfiha and Tala Youssef', ids: ['sight-asfiha', 'sight-tala-youssef'], walk: false },
      { title: 'A day by car to the west: the national park, Cala Iris and Torres de Alcalá', ids: ['sight-park', 'sight-cala-iris', 'sight-torres'], walk: false },
    ],
  },
  // dakhla: follows the "How to group the sights" note in destinations/dakhla.html.
  dakhla: {
    blocks: [
      { title: 'The lagoon: a kitesurfing or windsurfing session', ids: ['sight-lagoon', 'sight-kite'], walk: false },
      { title: 'Asmaa hot spring, 36 km from town', ids: ['sight-asmaa'], walk: false },
      { title: 'Birdwatching around the bay, then oysters for dinner', ids: ['sight-birds', 'sight-oysters'], walk: false },
    ],
  },
  // ski: follows the "How to group the sights" note in destinations/ski.html.
  ski: {
    blocks: [
      { title: 'A day on the slopes at Michlifen', ids: ['sight-michlifen'], walk: false },
      { title: 'Ifrane and the cedar forest, where the macaques live', ids: ['sight-ifrane', 'sight-cedars'], walk: false },
      { title: 'Dayet Iffer lake and the Ain Vital spring', ids: ['sight-dayet'], walk: false },
    ],
  },
};

const MAX_STOPS = 10;
const MAX_NIGHTS = 30;
const MAPS_WAYPOINT_LIMIT = 9; // Google Maps URLs allow at most 9 waypoints (fewer on some mobile browsers)

// ---------- State <-> URL ----------
export function encodeState(s) {
  const q = new URLSearchParams();
  q.set('n', s.nights); q.set('p', s.people); q.set('s', s.style);
  if (s.style === 'custom') { q.set('lo', s.customMin); if (s.customMax !== '') q.set('hi', s.customMax); }
  // Compact, URL-safe route format: r=marrakech.3_fes.2_o-Rabat.1 (custom names escaped so '.'/'_' cannot collide).
  const esc = (t) => encodeURIComponent(t).replace(/\./g, '%2E').replace(/_/g, '%5F');
  if (s.stops.length) q.set('r', s.stops.map((x) => `${x.id === 'other' ? 'o-' + esc(x.label) : x.id}.${x.nights}`).join('_'));
  return q.toString();
}

const int = (v, min, max, dflt) => { const n = parseInt(v, 10); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : dflt; };

export function decodeState(search) {
  const q = new URLSearchParams(search);
  const style = q.get('s');
  const s = {
    nights: int(q.get('n'), 1, MAX_NIGHTS, 7),
    people: int(q.get('p'), 1, 12, 2),
    style: style === 'custom' || STYLES[style] ? style : 'mid',
    customMin: q.get('lo') ? String(int(q.get('lo'), 0, 100000, '')) : '',
    customMax: q.get('hi') ? String(int(q.get('hi'), 0, 100000, '')) : '',
    stops: [],
  };
  for (const part of (q.get('r') || '').split('_').filter(Boolean).slice(0, MAX_STOPS)) {
    const dot = part.lastIndexOf('.');
    const key = dot === -1 ? part : part.slice(0, dot);
    const nights = int(dot === -1 ? '' : part.slice(dot + 1), 1, MAX_NIGHTS, 1);
    if (key.startsWith('o-')) {
      let label = '';
      try { label = decodeURIComponent(key.slice(2)); } catch { /* ignore malformed */ }
      label = label.replace(/[\u0000-\u001f]/g, '').trim().slice(0, 60);
      if (label) s.stops.push({ id: 'other', label, nights });
    } else if (GUIDES[key]) s.stops.push({ id: key, label: t(GUIDES[key].name), nights });
  }
  return s;
}

export function mapsUrl(stops) {
  const places = stops.map((x) => (x.id === 'other' ? `${x.label}, Morocco` : GUIDES[x.id].map));
  if (!places.length) return null;
  if (places.length === 1) return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(places[0])}`;
  const q = new URLSearchParams({ api: '1', origin: places[0], destination: places[places.length - 1] });
  const mid = places.slice(1, -1).slice(0, MAPS_WAYPOINT_LIMIT);
  if (mid.length) q.set('waypoints', mid.join('|'));
  return `https://www.google.com/maps/dir/?${q.toString()}`;
}

/** Google Maps walking route through places (search queries), in order; null for fewer than two. */
export function walkingUrl(places) {
  if (places.length < 2) return null;
  const q = new URLSearchParams({ api: '1', origin: places[0], destination: places[places.length - 1], travelmode: 'walking' });
  const mid = places.slice(1, -1).slice(0, MAPS_WAYPOINT_LIMIT);
  if (mid.length) q.set('waypoints', mid.join('|'));
  return `https://www.google.com/maps/dir/?${q.toString()}`;
}

/**
 * Day-by-day outline. Night k is spent at the stop that covers it, so a stop with nights a..b
 * arrives on day a, has full days a+1..b and leaves on day b+1 (the next stop's arrival day).
 * Returns [{ day, kind: 'arrive'|'travel'|'full'|'depart'|'unplanned', stop, prev, blocks }].
 * blocks: the guide's half-day groups for that day (two per full day, in the guide's order).
 */
export function dayPlan(s) {
  const days = [];
  let day = 1;
  s.stops.forEach((stop, i) => {
    const plan = DAY_PLANS[stop.id];
    const queue = plan ? plan.blocks.slice() : [];
    days.push({ day, kind: i === 0 ? 'arrive' : 'travel', stop, prev: s.stops[i - 1] || null, blocks: plan?.evening ? [plan.evening] : [] });
    for (let k = 1; k < stop.nights; k++) days.push({ day: day + k, kind: 'full', stop, blocks: queue.splice(0, 2) });
    if (queue.length) days[days.length - 1].leftover = queue;
    day += stop.nights;
  });
  const last = s.stops[s.stops.length - 1];
  if (last) {
    if (day <= s.nights) days.push({ day, kind: 'unplanned', stop: null, blocks: [], to: s.nights });
    days.push({ day: Math.max(day, s.nights + 1), kind: 'depart', stop: last, blocks: [] });
  }
  return days;
}

/** Night-by-night schedule: [{ from, to, label }]; label null marks nights not yet planned. */
export function schedule(s) {
  const out = [];
  let n = 1;
  for (const x of s.stops) { out.push({ from: n, to: n + x.nights - 1, label: x.label }); n += x.nights; }
  if (n <= s.nights) out.push({ from: n, to: s.nights, label: null });
  return out;
}

/** Pure analysis used by the UI and by tests. */
export function analyse(s) {
  const allocated = s.stops.reduce((t, x) => t + x.nights, 0);
  const diff = s.nights - allocated;
  let status;
  if (!s.stops.length) status = { kind: 'info', text: t('Add your first stop to start building a route.') };
  else if (diff === 0) status = { kind: 'ok', text: t('All {n} nights are allocated.', { n: s.nights }) };
  else if (diff > 0) status = { kind: 'warn', text: t(diff > 1 ? '{n} nights still to allocate.' : '{n} night still to allocate.', { n: diff }) };
  else status = { kind: 'warn', text: t(diff < -1 ? '{n} nights over your trip length.' : '{n} night over your trip length.', { n: -diff }) };
  // A place visited twice (Marrakech before and after the desert) is judged on its total nights.
  const totals = {};
  for (const x of s.stops) totals[x.id] = (totals[x.id] || 0) + x.nights;
  const stopNotes = s.stops.map((x) => {
    if (x.id === 'other') return { warn: false, text: t('No GoDiscoverMorocco.com guide yet — research this stop separately.') };
    const g = GUIDES[x.id];
    const nights = totals[x.id];
    if (nights < g.min) return { warn: true, text: t('Shorter than suggested. {hint}', { hint: t(g.hint) }) };
    if (g.max && nights > g.max) return { warn: false, text: t("Longer than the guide's suggestion — fine for a slower pace or day trips. {hint}", { hint: t(g.hint) }) };
    return { warn: false, text: t(g.hint) };
  });
  const est = estimate({ days: Math.max(s.nights, 1), people: s.people, style: s.style, customMin: s.customMin, customMax: s.customMax });
  return { allocated, diff, status, stopNotes, est };
}

// ---------- UI ----------
const root = document.getElementById('route-planner');
if (root) initUI(root);

function initUI(rootEl) {
  const $ = (id) => document.getElementById(id);
  rootEl.hidden = false; // shown only when this script runs, so there are no dead controls without JavaScript
  const STORAGE_KEY = 'dm-trip-plan';
  const loadSaved = () => {
    try { return localStorage.getItem(STORAGE_KEY) || ''; } catch { return ''; /* storage unavailable */ }
  };
  const params = new URLSearchParams(location.search);
  let state;
  let addedFromGuide = null;
  if (params.has('add')) {
    // Links from guide pages (?add=fes) append to the saved plan rather than replacing it.
    state = decodeState(loadSaved());
    const id = params.get('add');
    if (GUIDES[id] && !state.stops.some((x) => x.id === id) && state.stops.length < MAX_STOPS) {
      state.stops.push({ id, label: t(GUIDES[id].name), nights: GUIDES[id].min });
      addedFromGuide = t(GUIDES[id].name);
    }
  } else if (location.search) state = decodeState(location.search);
  else state = decodeState(loadSaved());

  const els = {
    nights: $('trip-nights'), people: $('trip-people'), style: $('trip-style'),
    customWrap: $('trip-custom'), customMin: $('trip-custom-min'), customMax: $('trip-custom-max'),
    addSelect: $('add-place'), otherWrap: $('other-place-wrap'), otherName: $('other-place'), addBtn: $('add-stop'),
    list: $('stop-list'), empty: $('stop-empty'), status: $('plan-status'),
    allocated: $('sum-allocated'), stopsCount: $('sum-stops'), budget: $('sum-budget'), budgetNote: $('sum-budget-note'),
    maps: $('open-maps'), mapsNote: $('maps-note'), copy: $('copy-link'), copyStatus: $('copy-status'), print: $('print-plan'), reset: $('reset-plan'),
    fixWrap: $('fix-nights-wrap'), fix: $('fix-nights'), days: $('plan-days'), daysTitle: $('plan-days-title'),
    share: $('share-plan'), printMaps: $('print-maps'), printLink: $('print-link'),
    itin: $('itinerary'), glance: $('itin-glance'), itinDays: $('itin-days'), itinStops: $('itin-stops'), printHead: $('print-head'), mapsWrap: $('open-maps-wrap'),
  };
  let itineraryReady = Promise.resolve();
  let itineraryRun = 0;

  const persist = () => {
    const qs = encodeState(state);
    history.replaceState(null, '', `${location.pathname}?${qs}`);
    try { localStorage.setItem(STORAGE_KEY, qs); } catch { /* ignore */ }
  };

  const syncInputs = () => {
    els.nights.value = state.nights; els.people.value = state.people; els.style.value = state.style;
    els.customMin.value = state.customMin; els.customMax.value = state.customMax;
    els.customWrap.hidden = state.style !== 'custom';
  };

  const btn = (label, text, onClick, disabled = false) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'icon-btn'; b.textContent = text; b.setAttribute('aria-label', label); b.disabled = disabled;
    b.addEventListener('click', onClick);
    return b;
  };

  const render = ({ focus } = {}) => {
    const a = analyse(state);
    els.list.replaceChildren();
    els.empty.hidden = state.stops.length > 0;
    state.stops.forEach((stop, i) => {
      const li = document.createElement('li');
      li.className = 'stop';
      const info = document.createElement('div');
      const name = document.createElement('span');
      name.className = 'stop-name';
      if (stop.id === 'other') name.textContent = stop.label;
      else {
        const link = document.createElement('a');
        link.href = GUIDES[stop.id].url; link.textContent = stop.label;
        name.append(link);
      }
      const hint = document.createElement('span');
      hint.className = 'stop-hint' + (a.stopNotes[i].warn ? ' warn' : '');
      hint.id = `stop-hint-${i}`;
      hint.textContent = a.stopNotes[i].text;
      info.append(name, hint);

      const label = document.createElement('label');
      const lt = document.createElement('span');
      lt.className = 'visually-hidden'; lt.textContent = t('Nights in {place}', { place: stop.label });
      const input = document.createElement('input');
      Object.assign(input, { type: 'number', min: 1, max: MAX_NIGHTS, step: 1, value: stop.nights, inputMode: 'numeric' });
      input.setAttribute('aria-describedby', hint.id);
      input.dataset.index = i;
      input.addEventListener('change', () => {
        stop.nights = int(input.value, 1, MAX_NIGHTS, stop.nights);
        persist(); render({ focus: `input[data-index="${i}"]` });
      });
      label.append(lt, input, document.createTextNode(` ${t('nights')}`));
      label.className = 'stop-nights';

      const actions = document.createElement('div');
      actions.className = 'stop-actions';
      actions.append(
        btn(t('Move {place} earlier', { place: stop.label }), '↑', () => { [state.stops[i - 1], state.stops[i]] = [state.stops[i], state.stops[i - 1]]; persist(); render({ focus: [`[data-move-up="${i - 1}"]`, `[data-move-down="${i - 1}"]`] }); }, i === 0),
        btn(t('Move {place} later', { place: stop.label }), '↓', () => { [state.stops[i + 1], state.stops[i]] = [state.stops[i], state.stops[i + 1]]; persist(); render({ focus: [`[data-move-down="${i + 1}"]`, `[data-move-up="${i + 1}"]`] }); }, i === state.stops.length - 1),
        btn(t('Remove {place}', { place: stop.label }), '✕', () => { state.stops.splice(i, 1); persist(); render({ focus: '#add-place' }); }),
      );
      actions.children[0].dataset.moveUp = i; actions.children[1].dataset.moveDown = i;
      li.append(info, label, actions);
      els.list.append(li);
    });

    const canFix = state.stops.length > 0 && a.diff !== 0 && a.allocated >= 1 && a.allocated <= MAX_NIGHTS;
    els.fixWrap.hidden = !canFix;
    if (canFix) els.fix.textContent = t(a.allocated > 1 ? 'Set trip length to {n} nights' : 'Set trip length to {n} night', { n: a.allocated });
    els.days.replaceChildren();
    els.daysTitle.hidden = state.stops.length === 0;
    if (state.stops.length) {
      for (const d of schedule(state)) {
        const li = document.createElement('li');
        const when = d.from === d.to ? t('Night {a}', { a: d.from }) : t('Nights {a}–{b}', { a: d.from, b: d.to });
        const strong = document.createElement('strong'); strong.textContent = `${when}: `;
        li.append(strong, d.label ?? t('not planned yet'));
        if (!d.label || d.to > state.nights) li.className = 'warn';
        els.days.append(li);
      }
    }
    els.status.textContent = a.status.text;
    els.status.className = 'summary-status ' + a.status.kind;
    els.allocated.textContent = t('{a} of {b}', { a: a.allocated, b: state.nights });
    els.stopsCount.textContent = String(state.stops.length);
    if (a.est) {
      els.budget.textContent = a.est.low === a.est.high ? `${fmt(a.est.low)} MAD` : `${fmt(a.est.low)}–${fmt(a.est.high)} MAD`;
      els.budgetNote.textContent = t('{summary}. Uses {basis} per person, per day, applied to each night. Excludes international flights.', { summary: describe(a.est, 'night'), basis: state.style === 'custom' ? t('your own daily amount') : t('the “{style}” planning range', { style: t(STYLES[state.style].label) }) });
    } else {
      els.budget.textContent = '—';
      els.budgetNote.textContent = t('Enter your own daily amount per person (MAD) to see a budget.');
    }
    const url = state.stops.length > 1 ? mapsUrl(state.stops) : null;
    els.mapsWrap.hidden = state.stops.length < 2;
    els.mapsNote.hidden = state.stops.length < 2;
    els.printMaps.textContent = url ? `${t('Route in Google Maps')}: ${url}` : '';
    els.printLink.textContent = `${t('This plan online')}: ${location.href} · ${new Date().toLocaleDateString(LOCALE, { year: 'numeric', month: 'long', day: 'numeric' })}`;
    if (url) {
      Object.assign(els.maps, { href: url, target: '_blank', rel: 'noopener' });
      els.maps.removeAttribute('aria-disabled'); els.maps.classList.remove('is-disabled');
    } else {
      ['href', 'target', 'rel'].forEach((a) => els.maps.removeAttribute(a));
      els.maps.setAttribute('aria-disabled', 'true'); els.maps.classList.add('is-disabled');
    }
    els.mapsNote.textContent = state.stops.length > MAPS_WAYPOINT_LIMIT + 2
      ? t('Google Maps links support up to {n} stops between start and finish; later middle stops are left out of the map link.', { n: MAPS_WAYPOINT_LIMIT })
      : t('Opens Google Maps with your stops in order. Check travel times and transport options there.');
    els.addBtn.disabled = state.stops.length >= MAX_STOPS;
    els.printHead.textContent = [t('My Morocco trip'), t(state.nights > 1 ? '{n} nights' : '{n} night', { n: state.nights }),
      t(state.people > 1 ? '{n} travellers' : '{n} traveller', { n: state.people }),
      state.style === 'custom' ? t('your own daily amount') : t(STYLES[state.style].label)].join(' · ');
    itineraryReady = renderItinerary();
    for (const sel of [].concat(focus || [])) {
      const el = rootEl.querySelector(sel);
      if (el && !el.disabled) { el.focus(); break; }
    }
  };

  const readSettings = () => {
    state.nights = int(els.nights.value, 1, MAX_NIGHTS, state.nights);
    state.people = int(els.people.value, 1, 12, state.people);
    state.style = els.style.value;
    state.customMin = els.customMin.value.trim() === '' ? '' : String(int(els.customMin.value, 0, 100000, ''));
    state.customMax = els.customMax.value.trim() === '' ? '' : String(int(els.customMax.value, 0, 100000, ''));
    els.customWrap.hidden = state.style !== 'custom';
    persist(); render();
  };
  [els.nights, els.people, els.style, els.customMin, els.customMax].forEach((el) => el.addEventListener('change', readSettings));
  els.style.addEventListener('input', readSettings);

  els.addSelect.addEventListener('change', () => { els.otherWrap.hidden = els.addSelect.value !== 'other'; });
  const addStop = (e) => {
    e?.preventDefault();
    const id = els.addSelect.value;
    if (!id || state.stops.length >= MAX_STOPS) return;
    if (id === 'other') {
      const label = els.otherName.value.replace(/[\u0000-\u001f]/g, '').trim().slice(0, 60);
      if (!label) { els.otherName.focus(); els.otherName.setAttribute('aria-invalid', 'true'); return; }
      els.otherName.removeAttribute('aria-invalid');
      state.stops.push({ id, label, nights: 1 });
      els.otherName.value = '';
    } else {
      state.stops.push({ id, label: t(GUIDES[id].name), nights: GUIDES[id].min });
    }
    els.addSelect.value = ''; els.otherWrap.hidden = true;
    persist(); render();
  };
  els.addBtn.addEventListener('click', addStop);
  els.otherName.addEventListener('keydown', (e) => { if (e.key === 'Enter') addStop(e); });

  els.copy.addEventListener('click', async () => {
    persist();
    try {
      await navigator.clipboard.writeText(location.href);
      els.copyStatus.textContent = t('Link copied. Anyone with the link sees this plan.');
    } catch {
      els.copyStatus.textContent = t('Copy failed — copy the address from your browser bar instead.');
    }
  });
  els.fix.addEventListener('click', () => {
    const allocated = state.stops.reduce((n, x) => n + x.nights, 0);
    state.nights = int(allocated, 1, MAX_NIGHTS, state.nights);
    syncInputs(); persist(); render({ focus: '#trip-nights' });
  });
  if (navigator.share) {
    els.share.hidden = false;
    els.share.addEventListener('click', async () => {
      persist();
      try {
        await navigator.share({ title: document.title, text: t('My Morocco trip plan'), url: location.href });
      } catch (e) {
        if (e?.name !== 'AbortError') els.copyStatus.textContent = t('Sharing failed — use “Copy share link” instead.');
      }
    });
  }
  els.print.addEventListener('click', async () => {
    persist(); render();
    els.print.disabled = true;
    try { await itineraryReady; } finally { els.print.disabled = false; }
    window.print();
  });
  els.reset.addEventListener('click', () => {
    state = decodeState('');
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
    history.replaceState(null, '', location.pathname);
    els.copyStatus.textContent = t('Plan cleared.');
    syncInputs(); render({ focus: '#trip-nights' });
  });

  // ---------- Day-by-day itinerary ----------
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const extLink = (href, label) => {
    const a = el('a', 'ext', label);
    Object.assign(a, { href, target: '_blank', rel: 'noopener' });
    a.append(el('span', 'visually-hidden', ` ${t('(opens in a new tab)')}`));
    return a;
  };
  const guideLink = (id, label) => { const a = el('a', null, label); a.href = GUIDES[id].url; return a; };
  const placeName = (x) => (x.id === 'other' ? `${x.label}, Morocco` : GUIDES[x.id].map);

  const docs = new Map();
  const fetchDoc = (url) => {
    if (!docs.has(url)) {
      docs.set(url, fetch(url, { credentials: 'same-origin' })
        .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
        .then((h) => new DOMParser().parseFromString(h, 'text/html'))
        .catch(() => { docs.delete(url); return null; }));
    }
    return docs.get(url);
  };
  const fact = (card, k) => {
    const dt = card.querySelector(`dt[data-k="${k}"]`);
    const dd = dt?.nextElementSibling?.cloneNode(true);
    dd?.querySelectorAll('.visually-hidden').forEach((s) => s.remove());
    return dd ? t('{label}: {value}', { label: dt.textContent.trim(), value: dd.textContent.replace(/\s+/g, ' ').trim() }) : '';
  };
  const clean = (n) => { const c = n.cloneNode(true); c.querySelectorAll('.visually-hidden').forEach((s) => s.remove()); return c.textContent.replace(/\s+/g, ' ').trim(); };
  const mapsQuery = (href) => { try { return href ? new URL(href).searchParams.get('query') : null; } catch { return null; } };
  // Places the planner can use: the cards of the sights grid, plus anything else the guide marks with
  // data-plan-place (rows of the national museums table, places described in the souks section).
  const readGuide = (doc) => {
    const grid = doc?.querySelector('[data-plan-sights]');
    if (!grid) return null;
    const cards = [...grid.querySelectorAll(':scope > article.card')].map((c) => {
      const href = c.querySelector('a[href^="https://www.google.com/maps/"]')?.getAttribute('href') || null;
      return {
        id: c.id, name: c.querySelector('h3')?.textContent.trim() || '',
        text: c.querySelector(':scope > p:not(.card-map):not(.our-take)')?.textContent.replace(/\s+/g, ' ').trim() || '',
        time: fact(c, 'time'), tickets: fact(c, 'tickets'), map: href, query: mapsQuery(href),
      };
    });
    const extras = [...doc.querySelectorAll('[data-plan-place][id]')].filter((e) => !grid.contains(e)).map((e) => {
      if (e.tagName === 'TR') {
        const heads = [...(e.closest('table')?.querySelectorAll('thead th') || [])].map((th) => th.textContent.trim());
        const cells = [...e.querySelectorAll('td')];
        const href = cells[0]?.querySelector('a[href^="https://www.google.com/maps/"]')?.getAttribute('href') || null;
        return {
          id: e.id, name: clean(e.querySelector('th')), text: '', map: href, query: mapsQuery(href),
          time: cells[1] ? t('{label}: {value}', { label: heads[2] || '', value: clean(cells[1]) }) : '',
          tickets: cells[2] ? t('{label}: {value}', { label: heads[3] || '', value: clean(cells[2]) }) : '',
        };
      }
      const strong = e.querySelector('strong');
      const name = (strong ? clean(strong) : '').replace(/\s*:\s*$/, '');
      const rest = e.cloneNode(true); rest.querySelector('strong')?.remove();
      const query = e.dataset.map || null;
      return {
        id: e.id, name, text: clean(rest).replace(/^:\s*/, ''), time: '', tickets: '', query,
        map: query ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}` : null,
      };
    });
    return [...cards, ...extras];
  };
  const readLeg = (doc, a, b) => {
    if (!doc || a.id === 'other' || b.id === 'other') return null;
    const ra = ROUTE_IDS[a.id] || a.id; const rb = ROUTE_IDS[b.id] || b.id;
    const card = [...doc.querySelectorAll('.route-card')].find((c) => (c.dataset.pairs || '').split(' ').some((p) => p === `${ra}|${rb}` || p === `${rb}|${ra}`));
    if (!card) return null;
    const textOf = clean;
    return {
      id: card.id,
      badge: card.querySelector('.car-badge')?.textContent.trim() || '',
      facts: [...card.querySelectorAll('.route-facts dt')].map((dt) => [dt.textContent.trim(), dt.nextElementSibling ? textOf(dt.nextElementSibling) : '']),
      notes: [...card.querySelectorAll('.route-notes li')].map((li) => ({
        text: textOf(li),
        links: [...li.querySelectorAll('a[href^="https://"]')].map((x) => ({ href: x.getAttribute('href'), text: textOf(x) })),
      })),
    };
  };

  // Areas to stay in, from the where-to-stay guide's cards marked data-stay="<place id>".
  const readStay = (doc, id) => [...(doc?.querySelectorAll(`[data-stay="${id}"][id]`) || [])].map((c) => {
    const dt = [...c.querySelectorAll('dt')];
    const dd = (i) => (dt[i]?.nextElementSibling ? clean(dt[i].nextElementSibling) : '');
    return { id: c.id, name: clean(c.querySelector('h3')), suits: dd(2) };
  });
  const stayLinks = (areas) => {
    const span = el('span');
    areas.forEach((a, i) => {
      if (i) span.append(' · ');
      const link = el('a', null, a.name); link.href = `where-to-stay.html#${a.id}`; span.append(link);
    });
    return span;
  };

  const glance = (legs, stayOf) => {
    const wrap = el('div', 'glance');
    wrap.append(el('h3', null, t('Your route at a glance')));
    const known = state.stops.filter((x) => x.id !== 'other' && GUIDES[x.id].at);
    if (known.length) {
      const fig = el('figure', 'route-map-fig');
      const box = el('div');
      box.innerHTML = routeMapSvg(known.map((x) => ({ lat: GUIDES[x.id].at[0], lon: GUIDES[x.id].at[1], name: x.label })), { title: t('Map of your route'), id: 'plan-map' });
      fig.append(box.firstElementChild || box);
      fig.append(el('figcaption', null, t('Stops are shown at their real position. The dashed lines join them in order and do not follow the roads.')));
      wrap.append(fig);
    }
    const scroll = el('section', 'table-scroll');
    scroll.tabIndex = 0; scroll.setAttribute('aria-label', t('Your route at a glance'));
    const table = el('table', 'data');
    const head = el('tr');
    for (const h of [t('Nights'), t('Stop'), t('Getting there'), t('Where to stay')]) { const th = el('th', null, h); th.scope = 'col'; head.append(th); }
    const thead = el('thead'); thead.append(head);
    const tbody = el('tbody');
    const sched = schedule(state);
    state.stops.forEach((x, i) => {
      const tr = el('tr');
      const d = sched[i];
      tr.append(el('td', null, d.from === d.to ? t('Night {a}', { a: d.from }) : t('Nights {a}–{b}', { a: d.from, b: d.to })));
      const th = el('th'); th.scope = 'row';
      th.append(x.id === 'other' ? x.label : guideLink(x.id, x.label));
      tr.append(th);
      const go = el('td');
      if (i === 0) go.textContent = t('Start of the trip');
      else if (legs[i]) {
        go.append(legs[i].badge ? `${legs[i].badge}. ` : '');
        const a = el('a', null, t('Route details')); a.href = `routes.html#${legs[i].id}`; go.append(a);
      } else go.textContent = t('Not in the route finder yet');
      tr.append(go);
      const stay = el('td');
      const areas = x.id === 'other' ? [] : stayOf(x.id);
      if (areas.length) stay.append(stayLinks(areas)); else stay.textContent = '—';
      tr.append(stay);
      tbody.append(tr);
    });
    table.append(thead, tbody); scroll.append(table); wrap.append(scroll);
    return wrap;
  };

  const sightLine = (s, withDetails) => {
    const li = el('li');
    li.append(el('strong', null, s.name));
    if (s.map) { li.append(' '); li.append(extLink(s.map, 'Google Maps')); }
    if (s.time) li.append(el('span', 'itin-detail', s.time));
    if (withDetails) {
      if (s.tickets) li.append(el('span', 'itin-detail', s.tickets));
      if (s.text) li.append(el('span', 'itin-detail', s.text));
    }
    return li;
  };

  const blockEl = (block, sights) => {
    const wrap = el('div', 'itin-block');
    wrap.append(el('p', 'itin-block-title', t(block.title)));
    const byId = new Map(sights.map((s) => [s.id, s]));
    const list = el('ul', 'itin-sights');
    const queries = [];
    if (block.from && byId.get(block.from)?.query) queries.push(byId.get(block.from).query);
    for (const id of block.ids) {
      const s = byId.get(id);
      if (!s) continue;
      list.append(sightLine(s, false));
      if (s.query) queries.push(s.query);
    }
    wrap.append(list);
    const walk = block.walk === false ? null : walkingUrl(queries);
    if (walk) { const p = el('p', 'itin-walk'); p.append(extLink(walk, t('Walking route for this part of the day in Google Maps'))); wrap.append(p); }
    return wrap;
  };

  const legEl = (leg, prev, stop) => {
    const box = el('div', 'itin-leg');
    if (!leg) {
      box.append(el('p', null, t('Our route finder does not cover this journey yet. Compare trains, coaches and driving before you book.')));
    } else {
      if (leg.badge) box.append(el('p', 'itin-badge', leg.badge));
      const dl = el('dl', 'route-facts');
      for (const [k, v] of leg.facts) dl.append(el('dt', null, k), el('dd', null, v));
      box.append(dl);
      for (const n of leg.notes) {
        const p = el('p', 'itin-note');
        if (n.links.length === 1 && n.text.includes(n.links[0].text)) {
          const [before, ...after] = n.text.split(n.links[0].text);
          p.append(before, extLink(n.links[0].href, n.links[0].text), after.join(n.links[0].text));
        } else p.textContent = n.text;
        box.append(p);
      }
    }
    if (leg?.id) {
      const d = el('p', 'itin-walk');
      const a = el('a', null, t('Route details: trains, coaches and driving')); a.href = `routes.html#${leg.id}`;
      d.append(a); box.append(d);
    }
    const q = new URLSearchParams({ api: '1', origin: placeName(prev), destination: placeName(stop), travelmode: 'driving' });
    const p = el('p', 'itin-walk');
    p.append(extLink(`https://www.google.com/maps/dir/?${q}`, t('Road route and driving time in Google Maps')));
    box.append(p);
    return box;
  };

  async function renderItinerary() {
    const run = ++itineraryRun;
    els.itin.hidden = state.stops.length === 0;
    if (!state.stops.length) { els.itinDays.replaceChildren(); els.itinStops.replaceChildren(); els.glance.replaceChildren(); return; }
    const ids = [...new Set(state.stops.filter((x) => x.id !== 'other').map((x) => x.id))];
    const [routesDoc, stayDoc, ...guideDocs] = await Promise.all([state.stops.length > 1 ? fetchDoc('routes.html') : null, ids.length ? fetchDoc('where-to-stay.html') : null, ...ids.map((id) => fetchDoc(GUIDES[id].url))]);
    if (run !== itineraryRun) return; // a newer render started meanwhile
    const sightsOf = new Map(ids.map((id, i) => [id, readGuide(guideDocs[i])]));
    const stayOf = (id) => readStay(stayDoc, id);
    const legs = state.stops.map((x, i) => (i ? readLeg(routesDoc, state.stops[i - 1], x) : null));
    els.glance.replaceChildren(glance(legs, stayOf));
    const days = dayPlan(state);
    const frag = document.createDocumentFragment();
    for (const d of days) {
      const li = el('li', 'itin-day');
      const range = d.kind === 'unplanned' && d.to > d.day ? t('Days {a}–{b}', { a: d.day, b: d.to }) : t('Day {a}', { a: d.day });
      li.append(el('h3', null, d.stop ? `${range} · ${d.stop.label}` : range));
      const name = d.stop?.label;
      const sights = d.stop && d.stop.id !== 'other' ? sightsOf.get(d.stop.id) || [] : [];
      if (d.kind === 'arrive') li.append(el('p', null, t('Arrive in {place} and settle in.', { place: name })));
      if (d.kind === 'travel') {
        li.append(el('p', null, t('Travel from {from} to {to}.', { from: d.prev.label, to: name })));
        li.append(legEl(legs[state.stops.indexOf(d.stop)], d.prev, d.stop));
      }
      if (d.kind === 'full') {
        if (d.blocks.length) d.blocks.forEach((b) => li.append(blockEl(b, sights)));
        else if (DAY_PLANS[d.stop.id]) {
          const p = el('p', null, t('Free day: rest, take a day trip or pick another idea from the guide.') + ' ');
          p.append(guideLink(d.stop.id, t('Read the {place} guide', { place: name })));
          li.append(p);
        } else if (d.stop.id === 'other') li.append(el('p', null, t('Explore {place}.', { place: name })));
        else li.append(el('p', null, t('Explore {place}: choose from the sights listed below. Our guide does not split them by day.', { place: name })));
      }
      if ((d.kind === 'arrive' || d.kind === 'travel') && d.blocks.length) d.blocks.forEach((b) => li.append(blockEl(b, sights)));
      if (d.leftover?.length) {
        const p = el('p', 'itin-more', t('{label}: {value}', { label: t('If you have more time'), value: d.leftover.map((b) => t(b.title)).join(' · ') }));
        li.append(p);
      }
      if (d.kind === 'unplanned') { li.classList.add('warn'); li.append(el('p', null, t('Not planned yet: add a stop or give more nights to one.'))); }
      if (d.kind === 'depart') li.append(el('p', null, t('Leave {place}. Check your train, coach or flight times the day before.', { place: name })));
      frag.append(li);
    }
    els.itinDays.replaceChildren(frag);

    const stops = document.createDocumentFragment();
    for (const id of [...new Set(state.stops.map((x) => (x.id === 'other' ? `other:${x.label}` : x.id)))]) {
      const sec = el('section', 'itin-stop');
      if (id.startsWith('other:')) {
        const label = id.slice(6);
        sec.append(el('h3', null, label));
        sec.append(el('p', null, t('No GoDiscoverMorocco.com guide yet — research this stop separately.')));
      } else {
        const label = t(GUIDES[id].name);
        sec.append(el('h3', null, t('What to see in {place}', { place: label })));
        const sights = sightsOf.get(id);
        if (sights?.length) {
          const ul = el('ul', 'itin-sights');
          sights.forEach((s) => ul.append(sightLine(s, true)));
          sec.append(ul);
        } else sec.append(el('p', 'warn', t('The guide could not be loaded. Check your connection, or open the guide.')));
        const areas = stayOf(id);
        if (areas.length) {
          sec.append(el('p', 'itin-block-title', t('Where to stay in {place}', { place: label })));
          const ul = el('ul', 'itin-sights');
          for (const a of areas) {
            const li = el('li');
            const link = el('a', null, a.name); link.href = `where-to-stay.html#${a.id}`;
            li.append(link);
            if (a.suits) li.append(el('span', 'itin-detail', a.suits));
            ul.append(li);
          }
          sec.append(ul);
        }
        const p = el('p', 'itin-guide');
        p.append(guideLink(id, t('Read the full {place} guide', { place: label })));
        sec.append(p);
      }
      stops.append(sec);
    }
    els.itinStops.replaceChildren(stops);
  }

  syncInputs();
  render();
  if (params.has('add')) {
    persist();
    if (addedFromGuide) els.copyStatus.textContent = t('{place} was added to your plan.', { place: addedFromGuide });
  }
}
