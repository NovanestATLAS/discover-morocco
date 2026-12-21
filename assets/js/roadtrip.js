// Road-trip planner (road-trip-planner.html): stops in order, the driving distance and time of each
// leg from travel-data.js (OpenStreetMap routing, no stops), and a place to break any leg longer than
// five hours of driving. No costs. The plan lives in the page address (?r=marrakech,ouarzazate) only.
import { t, localHref } from './i18n.js';
import { PLACES, ROAD_IDS, road, hours, km } from './travel-data.js';
import { routeMapSvg } from './route-map.js';

const LONG = 300; // minutes of driving that make a long day
const FINDER = new Set(['casablanca', 'rabat', 'tangier', 'fes', 'meknes', 'marrakech', 'chefchaouen', 'essaouira', 'agadir', 'ouarzazate', 'imlil', 'merzouga', 'al-hoceima', 'dakhla', 'ifrane']);
const MAX = 10;


function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function link(href, text, ext) {
  const a = el('a', ext ? 'ext' : null, text); a.href = ext ? href : localHref(href);
  if (ext) { a.target = '_blank'; a.rel = 'noopener'; a.append(el('span', 'visually-hidden', ` ${t('(opens in a new tab)')}`)); }
  return a;
}
const name = (id) => t(PLACES[id].name);

/** A place to break a long leg: on the way (at most 12% longer), each part 1 h 30 to 6 hours. */
export function breakFor(a, b) {
  const whole = road(a, b);
  if (!whole || whole.min <= LONG) return null;
  let best = null;
  for (const x of ROAD_IDS) {
    if (x === a || x === b || x === 'dakhla') continue;
    const p = road(a, x); const q = road(x, b);
    if (!p || !q || p.min < 90 || q.min < 90 || Math.max(p.min, q.min) > LONG + 60 || p.min + q.min > whole.min * 1.12) continue;
    const worst = Math.max(p.min, q.min);
    if (!best || worst < best.worst) best = { id: x, first: p, second: q, worst };
  }
  return best;
}

export function legs(stops) {
  return stops.slice(1).map((b, i) => ({ a: stops[i], b, ...road(stops[i], b), stop: breakFor(stops[i], b) }));
}

function init(root) {
  const list = root.querySelector('#rt-stops'); const add = root.querySelector('#rt-add'); const out = root.querySelector('#rt-result');
  const options = [...root.querySelector('#rt-template').content.querySelectorAll('option')].map((o) => [o.value, o.textContent]);
  const q = (new URLSearchParams(location.search).get('r') || '').split(',').filter((x) => PLACES[x]).slice(0, MAX);
  let stops = q.length >= 2 ? q : ['marrakech', 'ouarzazate', 'merzouga'];

  const select = (value, i) => {
    const s = el('select'); s.id = `rt-stop-${i}`;
    for (const [v, label] of options) { const o = el('option', null, label); o.value = v; s.append(o); }
    s.value = value;
    s.addEventListener('change', () => { stops[i] = s.value; render(`#rt-stop-${i}`); });
    return s;
  };
  const render = (focus) => {
    list.replaceChildren();
    stops.forEach((id, i) => {
      const li = el('li', 'rt-stop');
      const label = el('label', null, i === 0 ? t('Start') : t('Stop {n}', { n: i + 1 }));
      label.htmlFor = `rt-stop-${i}`;
      const rm = el('button', 'icon-btn', '✕'); rm.type = 'button';
      rm.setAttribute('aria-label', t('Remove {place}', { place: name(id) }));
      rm.disabled = stops.length <= 2;
      rm.addEventListener('click', () => { stops.splice(i, 1); render('#rt-add'); });
      li.append(label, select(id, i), rm);
      list.append(li);
    });
    add.disabled = stops.length >= MAX;
    history.replaceState(null, '', `${location.pathname}?r=${stops.join(',')}`);
    out.replaceChildren(result());
    if (focus) root.querySelector(focus)?.focus();
  };
  add.addEventListener('click', () => {
    const last = stops[stops.length - 1];
    stops.push(ROAD_IDS.find((x) => x !== last && !stops.includes(x)) || 'marrakech');
    render(`#rt-stop-${stops.length - 1}`);
  });

  function result() {
    const frag = document.createDocumentFragment();
    const fig = el('figure', 'route-map-fig');
    const box = el('div');
    box.innerHTML = routeMapSvg(stops.map((id) => ({ lat: PLACES[id].at[0], lon: PLACES[id].at[1], name: name(id) })), { title: t('Map of your road trip'), id: 'rt-map' });
    fig.append(box.firstElementChild || box, el('figcaption', null, t('Stops are shown at their real position. The dashed lines join them in order and do not follow the roads.')));
    frag.append(fig);
    const ls = legs(stops);
    const wrap = el('section', 'table-scroll'); wrap.tabIndex = 0; wrap.setAttribute('aria-label', t('Driving, leg by leg (scrolls sideways on small screens)'));
    const table = el('table', 'data rt-table');
    const head = el('tr'); for (const h of [t('Leg'), t('Distance'), t('Driving time'), t('Good to know')]) { const th = el('th', null, h); th.scope = 'col'; head.append(th); }
    const thead = el('thead'); thead.append(head);
    const body = el('tbody');
    let totalKm = 0; let totalMin = 0; let longDays = 0;
    for (const l of ls) {
      const tr = el('tr');
      const th = el('th', null, t('{a} to {b}', { a: name(l.a), b: name(l.b) })); th.scope = 'row';
      if (l.a === l.b) { tr.append(th, el('td', null, '—'), el('td', null, '—'), el('td', null, t('Same place twice in a row.'))); body.append(tr); continue; }
      totalKm += l.km; totalMin += l.min;
      const note = el('td');
      if (l.min > LONG) {
        longDays++;
        note.append(el('strong', null, t('Long day. ')));
        if (l.stop) note.append(t('Break it at {place}: {first} then {second}.', { place: name(l.stop.id), first: hours(l.stop.first.min, t), second: hours(l.stop.second.min, t) }));
        else if (l.min > 600) note.append(t('Too long for one day: split it over two days or more.'));
        else note.append(t('Start early and drive in daylight.'));
      } else note.append(t('Fits in a day, with time for stops.'));
      if (FINDER.has(l.a) && FINDER.has(l.b)) { note.append(' '); note.append(link(`routes.html?from=${l.a}&to=${l.b}`, t('Other ways to go'))); }
      tr.append(th, el('td', null, t('{km} km', { km: km(l.km) })), el('td', null, hours(l.min, t)), note);
      body.append(tr);
    }
    const tf = el('tfoot'); const tr = el('tr');
    const th = el('th', null, t('Total')); th.scope = 'row';
    tr.append(th, el('td', null, t('{km} km', { km: km(totalKm) })), el('td', null, hours(totalMin, t)), el('td', null, longDays ? t(longDays > 1 ? '{n} long days' : '{n} long day', { n: longDays }) : t('No leg over five hours')));
    tf.append(tr);
    table.append(thead, body, tf); wrap.append(table); frag.append(wrap);
    const places = stops.map((id) => `${name(id)}, Morocco`);
    const mq = new URLSearchParams({ api: '1', origin: places[0], destination: places[places.length - 1], travelmode: 'driving' });
    if (places.length > 2) mq.set('waypoints', places.slice(1, -1).slice(0, 9).join('|'));
    const p = el('p', 'rt-actions');
    p.append(link(`https://www.google.com/maps/dir/?${mq}`, t('Open the road route in Google Maps'), true));
    frag.append(p);
    return frag;
  }
  render();
}

// Start once every constant above is defined.
const root = document.getElementById('rt-tool');
if (root) init(root);
