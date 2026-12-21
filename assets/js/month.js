// "Where to go in Morocco by month" (where-to-go-by-month.html): pick a month and see, place by place,
// the average temperatures and rain and what the month is good or bad for, with the rule behind each
// verdict, plus the dates to plan around. Nothing is invented: the rules restate our guides.
//
// CLIMATE: NOAA climate normals as given in Wikipedia's climate tables for each station (average
// daily high and low in °C, monthly rain in mm), checked 20 December 2026. Merzouga uses the
// Errachidia station, the nearest one with published normals.
import { t, LANG, localHref } from './i18n.js';

export const CLIMATE = {"Marrakech": {"hi": [19.1, 20.7, 23.6, 25.7, 29.4, 33.6, 37.7, 37.4, 32.5, 28.5, 23.1, 20.1], "lo": [5.9, 7.6, 10.3, 12.4, 15.2, 17.9, 20.6, 21.1, 18.6, 15.7, 10.7, 7.3], "rain": [25.0, 25.7, 35.2, 26.3, 10.5, 3.1, 2.2, 4.7, 15.2, 19.1, 29.8, 24.2]}, "Fes": {"hi": [16.0, 17.3, 19.9, 22.0, 26.4, 31.2, 35.1, 35.1, 30.3, 26.1, 20.2, 17.2], "lo": [3.7, 4.4, 6.6, 8.3, 11.5, 14.9, 17.9, 18.3, 15.6, 12.6, 8.1, 5.2], "rain": [60.1, 54.3, 59.2, 54.7, 38.2, 11.1, 1.1, 4.9, 22.1, 53.9, 66.1, 62.0]}, "Agadir": {"hi": [21.2, 22.0, 23.4, 23.2, 24.2, 25.6, 26.7, 27.0, 26.1, 26.1, 24.1, 22.1], "lo": [8.4, 10.1, 12.3, 14.1, 15.9, 18.1, 19.2, 19.5, 18.6, 16.7, 12.9, 10.1], "rain": [32.0, 28.6, 31.3, 13.8, 5.6, 0.8, 0.2, 3.1, 3.7, 21.2, 42.3, 49.0]}, "Ouarzazate": {"hi": [17.3, 19.3, 22.7, 26.7, 30.7, 35.5, 38.8, 37.5, 33.1, 27.5, 21.7, 17.7], "lo": [1.8, 4.5, 8.2, 11.9, 15.7, 19.6, 22.7, 22.1, 18.1, 13.3, 7.2, 3.2], "rain": [5.5, 14.2, 16.5, 6.6, 4.4, 6.6, 3.8, 12.3, 13.2, 14.8, 7.8, 9.5]}, "Tangier": {"hi": [16.2, 16.8, 17.9, 19.2, 21.9, 24.9, 28.3, 28.6, 27.3, 23.7, 19.6, 17.0], "lo": [8.8, 9.4, 10.1, 11.2, 13.4, 16.2, 18.7, 19.1, 18.3, 15.6, 12.2, 9.7], "rain": [103.5, 98.7, 71.8, 62.2, 37.3, 13.9, 2.1, 2.5, 14.9, 65.1, 134.6, 129.3]}, "Essaouira": {"hi": [18.4, 18.7, 19.4, 19.5, 20.6, 21.4, 21.9, 22.4, 22.6, 22.2, 20.5, 19.4], "lo": [11.1, 12.0, 13.3, 14.1, 15.7, 17.1, 17.7, 18.1, 18.0, 17.0, 14.4, 12.6], "rain": [48.5, 37.3, 38.1, 17.3, 9.4, 0.5, 0.0, 0.8, 4.3, 33.3, 54.5, 55.7]}, "Errachidia": {"hi": [15.9, 18.2, 22.1, 26.1, 30.3, 35.4, 39.5, 38.2, 32.9, 26.8, 20.6, 16.7], "lo": [2.0, 4.6, 8.8, 13.0, 17.3, 22.0, 25.8, 24.9, 19.9, 14.2, 7.7, 3.5], "rain": [10.0, 12.6, 14.0, 9.4, 8.7, 5.6, 3.1, 6.3, 18.2, 20.8, 16.3, 8.0]}, "Al Hoceima": {"hi": [17.4, 17.7, 19.1, 20.5, 22.9, 25.7, 28.3, 28.9, 26.5, 23.7, 20.5, 18.4], "lo": [7.9, 8.6, 10.2, 11.8, 14.6, 17.7, 20.1, 20.9, 18.6, 15.5, 11.5, 9.0], "rain": [45.7, 43.6, 37.0, 33.3, 21.1, 9.4, 1.7, 5.2, 14.6, 43.7, 45.8, 34.3]}, "Ifrane": {"hi": [9.4, 10.6, 13.1, 15.4, 19.6, 25.2, 30.3, 30.3, 24.6, 19.3, 13.0, 10.6], "lo": [-1.0, -0.2, 2.2, 4.1, 7.5, 11.3, 15.2, 15.3, 11.5, 7.8, 2.7, 0.4], "rain": [125.8, 113.8, 115.5, 94.1, 52.4, 20.4, 11.7, 17.0, 40.2, 90.6, 137.0, 142.9]}};

// Places, the station each uses and the guide it links to.
export const PLACES = [
  { id: 'marrakech', name: 'Marrakech', station: 'Marrakech', url: 'destinations/marrakech.html' },
  { id: 'fes', name: 'Fes and Meknes', station: 'Fes', url: 'destinations/fes.html' },
  { id: 'tangier', name: 'Tangier', station: 'Tangier', url: 'destinations/tangier.html' },
  { id: 'essaouira', name: 'Essaouira', station: 'Essaouira', url: 'destinations/essaouira.html' },
  { id: 'agadir', name: 'Agadir and Taghazout', station: 'Agadir', url: 'destinations/agadir.html' },
  { id: 'ouarzazate', name: 'Ouarzazate and Aït Benhaddou', station: 'Ouarzazate', url: 'destinations/ouarzazate.html' },
  { id: 'merzouga', name: 'Merzouga and the Sahara', station: 'Errachidia', url: 'destinations/merzouga.html' },
  { id: 'al-hoceima', name: 'Al Hoceima', station: 'Al Hoceima', url: 'destinations/al-hoceima.html' },
  { id: 'ifrane', name: 'Ifrane and Michlifen', station: 'Ifrane', url: 'destinations/ski.html' },
  { id: 'dakhla', name: 'Dakhla', station: null, url: 'destinations/dakhla.html' },
];

const DESERT = new Set(['ouarzazate', 'merzouga']);
const inMonths = (m, list) => list.includes(m);

/** Verdict for a place in month m (0 = January): { level: 'good'|'ok'|'avoid', notes: [...] }. */
export function verdict(id, m) {
  const p = PLACES.find((x) => x.id === id);
  const notes = []; let level = 'ok';
  const good = (n) => { notes.push(n); if (level !== 'avoid') level = 'good'; };
  const warn = (n) => { notes.push(n); };
  const avoid = (n) => { notes.push(n); level = 'avoid'; };
  if (id === 'dakhla') { good('Mild all year, with very little rain.'); return { level, notes }; }
  const c = CLIMATE[p.station]; const hi = c.hi[m]; const lo = c.lo[m]; const rain = c.rain[m];
  if (DESERT.has(id)) {
    if (inMonths(m, [9, 10, 11, 0, 1, 2, 3])) good('Desert season (October to April).');
    else if (inMonths(m, [5, 6, 7])) avoid('Very hot: the desert is best avoided in summer.');
    else warn('Outside the desert season: hot days.');
  }
  if (id === 'ifrane') {
    if (inMonths(m, [11, 0, 1, 2])) good('Snow season at Michlifen (usually mid-November to the end of March).');
    else if (m === 10) warn('Snow can start at Michlifen from mid-November.');
  }
  if (id === 'al-hoceima' && inMonths(m, [6, 7, 8])) good('Swimming season (July to September).');
  if (id === 'agadir' && inMonths(m, [8, 9, 10, 11, 0, 1, 2, 3])) good('Surf season at Taghazout (September to April).');
  if (!DESERT.has(id) && hi >= 33) { warn('Very hot afternoons: sightsee in the morning and evening.'); if (level === 'good') level = 'ok'; }
  if (rain >= 60) { warn('One of the wettest months here.'); if (level === 'good' && id !== 'ifrane') level = 'ok'; }
  if (!notes.length && hi >= 18 && hi <= 30 && rain < 60) good('Pleasant for sightseeing.');
  if (!notes.length) warn(hi > 30 ? 'Warm afternoons, around 30 °C.' : 'Cool afternoons, under 18 °C on average.');
  if (lo <= 4) warn('Cold nights: bring warm layers.');
  return { level, notes };
}

// Dates to plan around, month by month, from our seasonal and Ramadan guides.
export const DATES = [
  ['1 January and 14 January (Yennayer, the Amazigh New Year) are public holidays.'],
  ['Ramadan 2027 is expected to start around 8 or 9 February, an estimate until the moon sighting.'],
  ['Ramadan 2027 is expected to end around 8 or 9 March, with Eid al-Fitr around 9 or 10 March (estimates).'],
  [],
  ['Eid al-Adha 2027 is expected around 16 or 17 May (an estimate).', 'Rose festival at Kelaat M’Gouna, east of Ouarzazate (7 to 10 May in 2026).', 'Fes Festival of World Sacred Music, late May or early June (4 to 7 June in 2026).'],
  ['Gnaoua and World Music Festival in Essaouira, 24 to 26 June 2027.', 'Fes Festival of World Sacred Music, late May or early June (4 to 7 June in 2026).'],
  [], [], [],
  ['Imilchil engagement festival in early October (1 to 3 October in 2026).', 'Erfoud date fair at the end of October (28 October to 1 November in 2026).'],
  ['Marrakech International Film Festival in late November (20 to 28 November in 2026).'],
  ['Christmas and New Year are busy: book early.'],
];
// The seasonal guide for each month.
export const SEASON = ['morocco-in-winter.html', 'morocco-in-winter.html', 'morocco-in-spring.html', 'morocco-in-spring.html', 'morocco-in-spring.html', 'morocco-in-summer.html', 'morocco-in-summer.html', 'morocco-in-summer.html', 'morocco-in-autumn.html', 'morocco-in-autumn.html', 'morocco-in-autumn.html', 'morocco-in-winter.html'];


function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
const r = (x) => Math.round(x);

function init(form) {
  const sel = form.querySelector('#month-pick'); const out = document.getElementById('month-result');
  const q = Number(new URLSearchParams(location.search).get('m'));
  sel.value = String(q >= 1 && q <= 12 ? q - 1 : new Date().getMonth());
  const LEVEL = { good: 'Go', ok: 'Possible', avoid: 'Skip' };
  const render = () => {
    const m = Number(sel.value);
    history.replaceState(null, '', `${location.pathname}?m=${m + 1}`);
    const label = sel.options[sel.selectedIndex].textContent;
    const month = LANG === 'en' ? label : label.toLocaleLowerCase(LANG); // French and Spanish write months in lower case
    const rows = PLACES.map((p) => ({ p, v: verdict(p.id, m) })).sort((a, b) => ['good', 'ok', 'avoid'].indexOf(a.v.level) - ['good', 'ok', 'avoid'].indexOf(b.v.level));
    const frag = document.createDocumentFragment();
    frag.append(el('h3', null, t('Morocco in {month}', { month })));
    const best = rows.filter((x) => x.v.level === 'good').map((x) => t(x.p.name));
    frag.append(el('p', 'cmp-pick', best.length ? t('Best this month: {places}.', { places: best.join(', ') }) : t('No place stands out this month: see the notes below.')));
    const wrap = el('section', 'table-scroll'); wrap.tabIndex = 0; wrap.setAttribute('aria-label', t('Place by place (scrolls sideways on small screens)'));
    const table = el('table', 'data month-table');
    const head = el('tr'); for (const h of [t('Place'), t('Verdict'), t('Day / night'), t('Rain'), t('Why')]) { const th = el('th', null, h); th.scope = 'col'; head.append(th); }
    const thead = el('thead'); thead.append(head);
    const body = el('tbody');
    for (const { p, v } of rows) {
      const tr = el('tr'); tr.className = `v-${v.level}`;
      const th = el('th'); th.scope = 'row'; const a = el('a', null, t(p.name)); a.href = localHref(p.url); th.append(a);
      const c = p.station ? CLIMATE[p.station] : null;
      tr.append(th, el('td', `verdict ${v.level}`, t(LEVEL[v.level])),
        el('td', null, c ? t('{hi} °C / {lo} °C', { hi: r(c.hi[m]), lo: r(c.lo[m]) }) : '—'),
        el('td', null, c ? t('{mm} mm', { mm: r(c.rain[m]) }) : '—'),
        el('td', null, v.notes.map((n) => t(n)).join(' ')));
      body.append(tr);
    }
    table.append(thead, body); wrap.append(table); frag.append(wrap);
    const dates = DATES[m];
    frag.append(el('h3', null, t('Dates to plan around')));
    if (dates.length) { const ul = el('ul'); for (const d of dates) ul.append(el('li', null, t(d))); frag.append(ul); }
    else frag.append(el('p', null, t('No public holiday or festival date we track falls this month.')));
    const p = el('p'); const a = el('a', null, t('Read the full seasonal guide')); a.href = localHref(SEASON[m]); p.append(a); frag.append(p);
    out.replaceChildren(frag);
  };
  sel.addEventListener('change', render);
  form.addEventListener('submit', (e) => { e.preventDefault(); render(); });
  render();
}

// Start once every constant above is defined.
const form = document.getElementById('month-form');
if (form) init(form);
