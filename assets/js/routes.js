// Route finder: shows the answer for a pair of places. Every answer is written in the page
// itself (so it is translated, indexed and readable without JavaScript); this script only picks
// the right cards, keeps ?from=…&to=… in the address and builds a Google Maps directions link.
// It adds no travel times or fares: Google Maps computes the road distance and time live.

const $ = (s, el = document) => el.querySelector(s);

export function findRouteCard(cards, a, b) {
  return cards.find((c) => (c.dataset.pairs || '').split(' ').some((p) => p === `${a}|${b}` || p === `${b}|${a}`)) || null;
}

export function mapsDirections(origin, destination) {
  const q = new URLSearchParams({ api: '1', origin, destination, travelmode: 'driving' });
  return `https://www.google.com/maps/dir/?${q}`;
}

function cloneCard(card) {
  const c = card.cloneNode(true);
  c.removeAttribute('id');
  c.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
  return c;
}

function init() {
  const finder = $('#finder');
  if (!finder) return;
  const form = $('#route-form');
  const from = $('#route-from');
  const to = $('#route-to');
  const out = $('#route-result');
  const rail = new Set((finder.dataset.rail || '').split(' '));
  const routeCards = [...document.querySelectorAll('.route-card')];
  const cityCard = (id) => document.querySelector(`.city-card[data-place="${CSS.escape(id)}"]`);
  const tpl = (id) => $(`#${id}`).content.cloneNode(true);
  const valid = (v) => [...from.options].some((o) => o.value && o.value === v);

  function render() {
    const a = from.value;
    const b = to.value;
    out.replaceChildren();
    if (!a || !b) return;
    if (a === b) { out.append(tpl('route-same')); return; }
    const card = findRouteCard(routeCards, a, b);
    if (card) { out.append(cloneCard(card)); return; }
    out.append(tpl(rail.has(a) && rail.has(b) ? 'route-rail' : 'route-mixed'));
    const wrap = document.createElement('div');
    wrap.className = 'grid route-grid';
    for (const id of [a, b]) { const c = cityCard(id); if (c) wrap.append(cloneCard(c)); }
    out.append(wrap);
    const map = tpl('route-map');
    const link = map.querySelector('a');
    link.href = mapsDirections(cityCard(a)?.dataset.map || a, cityCard(b)?.dataset.map || b);
    out.append(map);
  }

  function update() {
    const q = new URLSearchParams(location.search);
    from.value && q.set('from', from.value); from.value || q.delete('from');
    to.value && q.set('to', to.value); to.value || q.delete('to');
    const s = q.toString();
    history.replaceState(null, '', s ? `?${s}${location.hash}` : location.pathname + location.hash);
    render();
    // Consent-aware GA4 event (sends nothing unless analytics is allowed); place ids only.
    if (from.value && to.value) import('./track.js').then((m) => m.track('route_finder_search', { route_from: from.value, route_to: to.value })).catch(() => {});
  }

  form.addEventListener('submit', (e) => { e.preventDefault(); update(); out.firstElementChild?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' }); });
  from.addEventListener('change', update);
  to.addEventListener('change', update);
  $('#route-swap').addEventListener('click', () => { [from.value, to.value] = [to.value, from.value]; update(); });

  const q = new URLSearchParams(location.search);
  if (valid(q.get('from'))) from.value = q.get('from');
  if (valid(q.get('to'))) to.value = q.get('to');
  render();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
