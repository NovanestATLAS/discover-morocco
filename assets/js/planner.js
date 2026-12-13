// Trip planner: build a multi-stop route, check nights against the site's own guide
// recommendations, estimate a budget, open the route in Google Maps, share or print it.
//
// Stay suggestions below are taken from the published destination guides on this site.
// Do not add travel times or distances here: the Google Maps link computes those live.
import { t, LOCALE } from './i18n.js';
import { STYLES, estimate, describe, fmt } from './budget.js';

export const GUIDES = {
  marrakech: { name: 'Marrakech', url: 'destinations/marrakech.html', map: 'Marrakech, Morocco', min: 2, max: 4, hint: 'Guide suggests 2–4 days, longer with day trips.' },
  fes: { name: 'Fes', url: 'destinations/fes.html', map: 'Fes, Morocco', min: 2, max: 3, hint: 'Guide suggests at least two nights; three for a comfortable pace.' },
  chefchaouen: { name: 'Chefchaouen', url: 'destinations/chefchaouen.html', map: 'Chefchaouen, Morocco', min: 1, max: 3, hint: 'Guide suggests one or two nights, plus one for a mountain walk.' },
  essaouira: { name: 'Essaouira', url: 'destinations/essaouira.html', map: 'Essaouira, Morocco', min: 2, max: 3, hint: 'Guide suggests two nights for a short break; three for a slower pace.' },
  rabat: { name: 'Rabat', url: 'destinations/rabat.html', map: 'Rabat, Morocco', min: 1, max: 2, hint: 'Guide suggests one or two nights.' },
  meknes: { name: 'Meknes & Volubilis', url: 'destinations/meknes.html', map: 'Meknes, Morocco', min: 1, max: 2, hint: 'Guide suggests one or two nights, with half a day for Volubilis.' },
  tangier: { name: 'Tangier & Asilah', url: 'destinations/tangier.html', map: 'Tangier, Morocco', min: 1, max: 2, hint: 'Guide suggests one or two nights, including Cap Spartel or Asilah.' },
  ouarzazate: { name: 'Ouarzazate & Aït Benhaddou', url: 'destinations/ouarzazate.html', map: 'Ouarzazate, Morocco', min: 1, max: 2, hint: 'Guide suggests one or two nights on the way to the desert.' },
  'high-atlas': { name: 'Imlil, Toubkal & Ouzoud', url: 'destinations/high-atlas.html', map: 'Imlil, Morocco', min: 2, max: null, hint: 'Guide suggests at least two days for the Toubkal climb.' },
  merzouga: { name: 'Merzouga & the Sahara', url: 'destinations/merzouga.html', map: 'Merzouga, Morocco', min: 2, max: null, hint: 'Guide suggests at least two nights in the region.' },
  agadir: { name: 'Agadir & Taghazout', url: 'destinations/agadir.html', map: 'Agadir, Morocco', min: 2, max: 5, hint: 'Guide suggests two nights for Agadir, more for surfing in Taghazout.' },
  'al-hoceima': { name: 'Al Hoceima', url: 'destinations/al-hoceima.html', map: 'Al Hoceima, Morocco', min: 2, max: 4, hint: 'Guide suggests two or three nights, longer for a summer beach break.' },
  dakhla: { name: 'Dakhla', url: 'destinations/dakhla.html', map: 'Dakhla, Morocco', min: 3, max: 7, hint: 'Guide suggests three or four nights, a week or more for kitesurfing.' },
  ski: { name: 'Ifrane & Michlifen (snow)', url: 'destinations/ski.html', map: 'Ifrane, Morocco', min: 1, max: 2, hint: 'Guide suggests one or two nights, often combined with Fes or Meknes.' },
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
  const stopNotes = s.stops.map((x) => {
    if (x.id === 'other') return { warn: false, text: t('No Discover Morocco guide yet — research this stop separately.') };
    const g = GUIDES[x.id];
    if (x.nights < g.min) return { warn: true, text: t('Shorter than suggested. {hint}', { hint: t(g.hint) }) };
    if (g.max && x.nights > g.max) return { warn: false, text: t("Longer than the guide's suggestion — fine for a slower pace or day trips. {hint}", { hint: t(g.hint) }) };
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
  };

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
    const url = mapsUrl(state.stops);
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
  els.print.addEventListener('click', () => { persist(); render(); window.print(); });
  els.reset.addEventListener('click', () => {
    state = decodeState('');
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
    history.replaceState(null, '', location.pathname);
    els.copyStatus.textContent = t('Plan cleared.');
    syncInputs(); render({ focus: '#trip-nights' });
  });

  syncInputs();
  render();
  if (params.has('add')) {
    persist();
    if (addedFromGuide) els.copyStatus.textContent = t('{place} was added to your plan.', { place: addedFromGuide });
  }
}
