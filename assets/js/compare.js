// Transport comparison (compare-transport.html): pick two places and compare the train, the coach,
// driving and a domestic flight, with the facts in travel-data.js and their sources. No fares.
import { t, localHref } from './i18n.js';
import { PLACES, RAIL, TRAINS, COACHES, NO_COACH, FLIGHTS, pairKey, road, hours, km } from './travel-data.js';


function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function link(href, text, ext) {
  const a = el('a', ext ? 'ext' : null, text); a.href = ext ? href : localHref(href);
  if (ext) { a.target = '_blank'; a.rel = 'noopener'; a.append(el('span', 'visually-hidden', ` ${t('(opens in a new tab)')}`)); }
  return a;
}
const name = (id) => t(PLACES[id].name);

/** The comparison for two places, as plain data (also used by the tests through the page). */
export function compare(a, b) {
  const key = pairKey(a, b);
  const r = road(a, b);
  const bothRail = RAIL.includes(a) && RAIL.includes(b);
  const train = bothRail ? { ok: true, ...(TRAINS[key] || {}) } : { ok: false, off: [a, b].filter((x) => !RAIL.includes(x)) };
  const coach = COACHES[key] ? { ok: true, ...COACHES[key] } : NO_COACH.includes(a) || NO_COACH.includes(b) ? { ok: false } : { ok: true };
  const flight = FLIGHTS.includes(key);
  const dakhla = a === 'dakhla' || b === 'dakhla';
  let pick;
  if (flight && r && r.min > 600) pick = 'fly';
  else if (dakhla) pick = 'fly-via';
  else if (bothRail) pick = 'train';
  else if (['merzouga', 'zagora', 'imlil'].some((x) => x === a || x === b)) pick = 'tour';
  else pick = 'coach';
  return { a, b, road: r, train, coach, flight, pick };
}

function init(form) {
  const from = form.querySelector('#cmp-from'); const to = form.querySelector('#cmp-to');
  const out = document.getElementById('cmp-result');
  const q = new URLSearchParams(location.search);
  if (PLACES[q.get('from')]) from.value = q.get('from');
  if (PLACES[q.get('to')]) to.value = q.get('to');
  const render = () => {
    out.replaceChildren();
    const a = from.value; const b = to.value;
    if (!a || !b) return;
    history.replaceState(null, '', `${location.pathname}?from=${a}&to=${b}`);
    if (a === b) { out.append(el('p', 'warn', t('Choose two different places.'))); return; }
    const c = compare(a, b);
    out.append(el('h3', null, t('{a} to {b}', { a: name(a), b: name(b) })));
    const picks = {
      fly: t('Our pick: fly. Royal Air Maroc lists direct flights on this route, and the drive is very long.'),
      'fly-via': t('Our pick: fly. Royal Air Maroc lists direct flights to Dakhla from Casablanca, Marrakech and Agadir.'),
      train: t('Our pick: the train. Both places are on the ONCF railway, the fastest way between the big cities without a car.'),
      tour: t('Our pick: a tour, a private driver or a hired car, the easiest way to reach the desert and the mountain villages.'),
      coach: t('Our pick: the coach, or a car. There is no railway on this route.'),
    };
    out.append(el('p', 'cmp-pick', picks[c.pick]));
    const wrap = el('section', 'table-scroll'); wrap.tabIndex = 0; wrap.setAttribute('aria-label', t('Comparison (scrolls sideways on small screens)'));
    const table = el('table', 'data cmp-table');
    const head = el('tr'); for (const h of [t('How'), t('On this route'), t('Good to know')]) { const th = el('th', null, h); th.scope = 'col'; head.append(th); }
    const thead = el('thead'); thead.append(head);
    const body = el('tbody');
    const row = (label, id, cells) => {
      const tr = el('tr'); tr.id = `cmp-${id}`;
      const th = el('th', null, label); th.scope = 'row'; tr.append(th);
      for (const c of cells) { const td = el('td'); td.append(...[].concat(c)); tr.append(td); }
      body.append(tr);
    };
    // Train
    if (c.train.ok) {
      row(t('Train'), 'train', [
        c.train.time ? `${t(c.train.time)}. ${t(c.train.often)}.` : t('Yes, on the ONCF network.'),
        [c.train.boraq ? `${t('Al Boraq high-speed train.')} ` : '', link('routes.html#train-times', t('Train times and stations')), ` · `, link('https://www.oncf-voyages.ma/', t('Book on oncf-voyages.ma'), true)],
      ]);
    } else row(t('Train'), 'train', [t('No railway to {place}.', { place: c.train.off.map(name).join(t(' or ')) }), t('The railway links Tangier, Rabat, Casablanca, Meknes, Fes and Marrakech.')]);
    // Coach
    if (c.coach.ok && c.coach.time) row(t('Coach'), 'coach', [`${t(c.coach.time)}. ${t(c.coach.often)}.`, t('Check where the coach leaves from when you buy the ticket.')]);
    else if (c.coach.ok) row(t('Coach'), 'coach', [t('CTM and Supratours run coaches between many towns. Check for a direct coach when you book.'), link('getting-around.html#coaches', t('Coaches in Morocco'))]);
    else row(t('Coach'), 'coach', [t('No coach line we can point to.'), t('Go by grand taxi, with a driver, on a tour or in a hired car.')]);
    // Car
    if (c.road) {
      const q2 = new URLSearchParams({ api: '1', origin: `${t(PLACES[a].name)}, Morocco`, destination: `${t(PLACES[b].name)}, Morocco`, travelmode: 'driving' });
      row(t('Car'), 'car', [t('{km} km, {time} of driving without stops.', { km: km(c.road.km), time: hours(c.road.min, t) }),
        [link(`road-trip-planner.html?r=${a},${b}`, t('Plan stops on the way')), ' · ', link(`https://www.google.com/maps/dir/?${q2}`, t('Road route in Google Maps'), true)]]);
    }
    // Flight
    row(t('Flight'), 'flight', c.flight
      ? [t('Royal Air Maroc lists direct flights on this route.'), link('morocco-airports.html', t('Which airport'))]
      : [c.pick === 'fly-via' ? t('No direct flight on this route in Royal Air Maroc’s list: fly to Dakhla from Casablanca, Marrakech or Agadir.') : t('No direct flight on this route in Royal Air Maroc’s list.'), t('The list we checked may be incomplete.')]);
    table.append(thead, body); wrap.append(table); out.append(wrap);
    const p = el('p', 'fineprint');
    p.append(t('Where to board, and other options, are in the route finder: '), link(`routes.html?from=${a}&to=${b}`, t('{a} to {b} in the route finder', { a: name(a), b: name(b) })), '.');
    out.append(p);
  };
  form.addEventListener('change', render);
  form.addEventListener('submit', (e) => { e.preventDefault(); render(); });
  document.getElementById('cmp-swap')?.addEventListener('click', () => { [from.value, to.value] = [to.value, from.value]; render(); });
  render();
}

// Start once every constant above is defined.
const form = document.getElementById('cmp-form');
if (form) init(form);
