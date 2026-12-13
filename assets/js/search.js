// Site search: loads search-index.json (built by scripts/build-search.mjs) and searches it in the
// browser. Nothing is sent anywhere; the query only appears in this page's address (?q=).
// Each language has its own index (search-index.json for English, search-index.fr.json …).
import { t, LANG } from './i18n.js';

const input = document.getElementById('q');
const form = input?.form;
const status = document.getElementById('search-status');
const list = document.getElementById('search-results');
const suggest = document.getElementById('search-suggest');

// Lower case, accents removed, one character per character, so positions in the normalised text
// are positions in the original text (used to highlight matches).
const fold = (s) => {
  let out = '';
  for (const ch of s) {
    const base = ch.normalize('NFD')[0].toLowerCase();
    out += base.length === ch.length ? base : ch.length === 2 ? `${base} `.slice(0, 2) : base[0];
  }
  return out.replace(/[’‘`´]/g, "'");
};
const words = (s) => fold(s).split(/[^\p{L}\p{N}']+/u).map((w) => w.replace(/^'+|'+$/g, '')).filter(Boolean);

const STOP = new Set(['a', 'an', 'the', 'and', 'or', 'of', 'in', 'on', 'to', 'for', 'is', 'are', 'it', 'at', 'by', 'with', 'from',
  'what', 'how', 'do', 'does', 'can', 'i', 'my', 'me', 'you', 'where', 'when', 'which', 'should', 'there', 'be', 'about',
  // French
  'le', 'la', 'les', 'l', 'un', 'une', 'des', 'de', 'du', 'd', 'et', 'ou', 'au', 'aux', 'en', 'pour', 'par', 'avec', 'sur', 'dans',
  'est', 'sont', 'que', 'qui', 'quoi', 'comment', 'quand', 'quel', 'quelle', 'je', 'j', 'mon', 'ma', 'mes', 'vous', 'il', 'elle',
  'ce', 'cette', 'ces', 'se', 's', 'sa', 'son', 'y', 'ne', 'faut', 'peut',
  // Spanish (accents are folded away before matching)
  'el', 'los', 'las', 'unos', 'unas', 'del', 'al', 'o', 'u', 'para', 'por', 'con', 'es', 'como', 'cuando', 'cual', 'donde',
  'mi', 'mis', 'tu', 'tus', 'hay', 'puedo', 'debo', 'lo']);
// Other spellings travellers use; each key also matches the listed words.
const ALIASES = {
  fez: ['fes'], fes: ['fez'], marrakesh: ['marrakech'], marrakech: ['marrakesh'], tangiers: ['tangier'], tanger: ['tangier'],
  chaouen: ['chefchaouen'], xauen: ['chefchaouen'], mogador: ['essaouira'], sahara: ['desert', 'merzouga'], desert: ['sahara'], beach: ['beaches'], beaches: ['beach'], surf: ['surfing', 'taghazout'], surfing: ['surf'], kitesurf: ['kitesurfing', 'dakhla'], kite: ['kitesurfing'], ski: ['skiing', 'snow'], skiing: ['ski', 'snow'], snow: ['ski', 'ifrane'], souk: ['souks', 'bargaining'], souks: ['souk'], hoceima: ['alhucemas'], alhucemas: ['hoceima'], dajla: ['dakhla'], laayoune: ['sahara'], soccer: ['football'], futbol: ['football'], aaiun: ['laayoune'], autonomy: ['sahara'], plage: ['beaches'], playa: ['beaches'], neige: ['ski'], nieve: ['ski'],
  tajine: ['tagine'], tagine: ['tajine'], couscous: ['couscous'], esim: ['sim'], sim: ['esim'], wifi: ['wi'],
  cash: ['money', 'atm'], atm: ['cash'], money: ['cash', 'dirham'], dirham: ['dirhams', 'mad'], mad: ['dirham'],
  plug: ['plugs', 'adapter', 'voltage'], adapter: ['plug', 'plugs'], voltage: ['plug', '220'],
  police: ['190'], ambulance: ['150'], hospital: ['ambulance', 'pharmacy'], doctor: ['medical', 'pharmacy'],
  bus: ['coach', 'coaches', 'buses'], coach: ['bus'], train: ['trains', 'oncf'], oncf: ['train'], airport: ['airports'],
  mosque: ['mosques'], madrasa: ['madrasas', 'medersa'], medersa: ['madrasa'], riad: ['riads'], hammam: ['hammams'],
  ramadan: ['ftour', 'iftar'], scam: ['scams'], tip: ['tips', 'tipping'], tipping: ['tip'],
  cheap: ['save', 'budget', 'free'], tangier: ['tanger'], meknes: ['meknès', 'mequinez'], mequinez: ['meknes'], argent: ['dirham', 'dirhams', 'especes'],
  distributeur: ['atm', 'distributeurs'], economiser: ['economies', 'budget'], economies: ['economiser'], urgence: ['urgences', '190', '150'], budget: ['save', 'cheap'], save: ['saving', 'cheap'], saving: ['save'], shuttle: ['aerobus', 'bus'],
  emergencia: ['emergencias', 'urgencias', '190', '150'], urgencias: ['emergencia', '190', '150'], enchufe: ['enchufes', 'adaptador', 'voltaje'],
  adaptador: ['enchufe'], voltaje: ['enchufe', '220'], tajin: ['tajines', 'tajine'], tren: ['trenes', 'oncf'], autobus: ['autocar', 'autocares', 'autobuses'],
  autocar: ['autobus', 'autocares'], aeropuerto: ['aeropuertos'], dinero: ['dirham', 'efectivo', 'cajero'], efectivo: ['dinero', 'cajero'], cajero: ['cajeros', 'efectivo'],
  ahorrar: ['ahorro', 'presupuesto', 'gratis'], barato: ['ahorrar', 'presupuesto', 'gratis'], regatear: ['precio', 'zocos'], estafa: ['estafas'], propina: ['propinas'],
  mezquita: ['mezquitas'], desierto: ['sahara', 'merzouga'], medico: ['urgencias', 'farmacia'], taximetro: ['compteur'], ouarzazate: ['uarzazate'], uarzazate: ['ouarzazate'],
  route: ['routes', 'train', 'coach'], routes: ['route'], car: ['driving', 'rental', 'routes'], trajet: ['trajets', 'train', 'autocar'], ruta: ['rutas', 'tren', 'autocar'],
  aerobus: ['aerobus'], haggle: ['price', 'souks'], bargain: ['price', 'souks'], haggling: ['price', 'souks'], bargaining: ['price', 'souks'],
};
const variants = (t) => [t, ...(ALIASES[t] || [])];

let pages = null;
let lastQuery = null;

async function load() {
  if (pages) return pages;
  const res = await fetch(new URL(LANG === 'en' ? '../../search-index.json' : `../../search-index.${LANG}.json`, import.meta.url));
  if (!res.ok) throw new Error(`search index: HTTP ${res.status}`);
  const data = await res.json();
  pages = data.pages.map((p) => ({
    ...p,
    ft: ` ${words(p.t).join(' ')} `,
    fd: ` ${words(p.d).join(' ')} `,
    sections: p.s.map(([h, a, text]) => ({ h, a, text, fh: ` ${words(h).join(' ')} `, fx: ` ${words(text).join(' ')} `, raw: fold(text) })),
  }));
  return pages;
}

// How well a field matches one query term: 2 for a whole word, 1 for the start of a word.
function hit(field, term) {
  let best = 0;
  for (const v of variants(term)) {
    if (field.includes(` ${v} `)) return 2;
    if (v.length >= 2 && field.includes(` ${v}`)) best = 1;
  }
  return best;
}

function search(query) {
  const terms = [...new Set(words(query).filter((w) => !STOP.has(w)))];
  if (!terms.length) return { terms, results: [] };
  const results = [];
  for (const p of pages) {
    for (const s of p.sections) {
      let score = 0;
      let ok = true;
      for (const t of terms) {
        const inTitle = hit(p.ft, t), inHead = hit(s.fh, t), inText = hit(s.fx, t), inDesc = hit(p.fd, t);
        if (!inTitle && !inHead && !inText && !inDesc) { ok = false; break; }
        // Terms such as "morocco" match nearly everything, so they add little.
        const weight = t.startsWith('morocc') ? 0.2 : 1;
        score += weight * (inTitle * 4 + inHead * 3 + inText * 1.5 + inDesc * 1);
      }
      if (ok && (s.text || s.h)) results.push({ p, s, score });
    }
  }
  results.sort((a, b) => b.score - a.score);
  // Keep at most three sections per page, and 25 results in all.
  const perPage = new Map();
  const kept = [];
  for (const r of results) {
    const n = perPage.get(r.p.u) || 0;
    if (n >= 3) continue;
    perPage.set(r.p.u, n + 1);
    kept.push(r);
    if (kept.length >= 25) break;
  }
  return { terms, results: kept };
}

// A short extract around the first match, with the matched words marked.
function snippet(s, terms) {
  const text = s.text;
  const raw = s.raw;
  const spans = [];
  for (const t of terms) {
    for (const v of variants(t)) {
      const re = new RegExp(`(^|[^\\p{L}\\p{N}])(${v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[\\p{L}\\p{N}]*)`, 'gu');
      for (const m of raw.matchAll(re)) spans.push([m.index + m[1].length, m.index + m[0].length]);
    }
  }
  spans.sort((a, b) => a[0] - b[0]);
  const first = spans.length ? spans[0][0] : 0;
  let start = Math.max(0, first - 70);
  if (start > 0) { const sp = text.indexOf(' ', start); if (sp > -1 && sp < first) start = sp + 1; }
  let end = Math.min(text.length, start + 220);
  if (end < text.length) { const sp = text.lastIndexOf(' ', end); if (sp > first) end = sp; }
  const frag = document.createDocumentFragment();
  if (start > 0) frag.append('… ');
  let pos = start;
  for (const [a, b] of spans) {
    if (b <= pos || a >= end) continue;
    const from = Math.max(a, pos);
    frag.append(text.slice(pos, from));
    const mark = document.createElement('mark');
    mark.textContent = text.slice(from, Math.min(b, end));
    frag.append(mark);
    pos = Math.min(b, end);
  }
  frag.append(text.slice(pos, end));
  if (end < text.length) frag.append(' …');
  return frag;
}

function href(r) {
  if (r.s.a) return r.p.u + r.s.a;
  const heading = r.s.h.split(' › ').pop();
  // Browsers that support text fragments scroll to the heading; others open the top of the page.
  return heading ? `${r.p.u}#:~:text=${encodeURIComponent(heading).replace(/-/g, '%2D')}` : r.p.u;
}

function render(query) {
  const q = query.trim();
  if (q === lastQuery) return;
  lastQuery = q;
  list.replaceChildren();
  suggest.hidden = Boolean(q);
  if (!q) { status.textContent = ''; return; }
  const { terms, results } = search(q);
  if (!terms.length) { status.textContent = t('Type a word to search, for example taxi or Chefchaouen.'); return; }
  status.textContent = results.length === 25 ? t('Top 25 results for “{q}”', { q })
    : results.length ? t(results.length === 1 ? '{n} result for “{q}”' : '{n} results for “{q}”', { n: results.length, q })
      : t('No results for “{q}”. Try another spelling or a shorter word.', { q });
  if (!results.length) suggest.hidden = false;
  for (const r of results) {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.href = href(r);
    const title = document.createElement('span');
    title.className = 'r-title';
    title.textContent = r.s.h ? `${r.p.t} › ${r.s.h}` : r.p.t;
    a.append(title);
    const url = document.createElement('span');
    url.className = 'r-url';
    url.textContent = r.p.u === './' ? t('Home') : r.p.w || r.p.u.replace(/\.html$/, '').replace(/\/$/, '').replace(/[/-]/g, (c) => (c === '/' ? ' › ' : ' '));
    a.append(url);
    li.append(a);
    const p = document.createElement('p');
    p.append(snippet(r.s.text ? r.s : { text: r.p.d, raw: fold(r.p.d) }, terms));
    li.append(p);
    list.append(li);
  }
}

if (input && form) {
  let timer;
  const run = async (q, { push = false } = {}) => {
    try {
      await load();
    } catch {
      status.textContent = t('Search could not load. Please reload the page.');
      return;
    }
    render(q);
    const url = new URL(location.href);
    if (q.trim()) url.searchParams.set('q', q.trim()); else url.searchParams.delete('q');
    history[push ? 'pushState' : 'replaceState'](null, '', url);
  };
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => run(input.value), 150); });
  form.addEventListener('submit', (e) => { e.preventDefault(); clearTimeout(timer); run(input.value, { push: true }); });
  window.addEventListener('popstate', () => { input.value = new URL(location.href).searchParams.get('q') || ''; run(input.value); });
  const initial = new URL(location.href).searchParams.get('q') || '';
  input.value = initial;
  if (initial) run(initial); else load().catch(() => {});
}
