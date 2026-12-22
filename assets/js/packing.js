// Packing list: shows the items that fit the trip and the season chosen in the form.
// An item or a group with data-show="a b+c" is shown when any of its words matches:
// a word matches when every part of it (joined by +) is among the choices.
// The choices are kept in the page address (?t=desert,trek&s=winter); nothing else is saved.
import { t } from './i18n.js';

const SEASONS = ['winter', 'spring', 'summer', 'autumn'];

function init(form) {
  const lists = document.getElementById('pack-lists');
  const count = document.getElementById('pack-count');
  const season = form.querySelector('#pack-season');
  const trips = [...form.querySelectorAll('input[name="t[]"]')];
  const q = new URLSearchParams(location.search);
  const wanted = new Set((q.get('t') || '').split(','));
  for (const c of trips) c.checked = wanted.has(c.value);
  if (SEASONS.includes(q.get('s'))) season.value = q.get('s');

  const render = () => {
    const on = new Set(trips.filter((c) => c.checked).map((c) => c.value));
    // With no season chosen, everything that depends on the season is shown.
    if (season.value) on.add(season.value); else SEASONS.forEach((s) => on.add(s));
    const fits = (el) => {
      const show = el.dataset.show;
      return !show || show.split(/\s+/).some((w) => w.split('+').every((p) => on.has(p)));
    };
    for (const g of lists.querySelectorAll('.pack-group')) {
      g.hidden = !fits(g);
      for (const li of g.querySelectorAll('li')) li.hidden = !fits(li);
    }
    const n = [...lists.querySelectorAll('.pack-group:not([hidden]) li:not([hidden])')].length;
    count.textContent = t('{n} things on your list', { n });
    const p = new URLSearchParams();
    const chosen = trips.filter((c) => c.checked).map((c) => c.value);
    if (chosen.length) p.set('t', chosen.join(','));
    if (season.value) p.set('s', season.value);
    const qs = p.toString();
    history.replaceState(null, '', qs ? `${location.pathname}?${qs}` : location.pathname);
  };
  form.addEventListener('change', render);
  form.addEventListener('submit', (e) => { e.preventDefault(); render(); });
  render();
}

// Start once every constant above is defined.
const form = document.getElementById('pack-form');
if (form) init(form);
