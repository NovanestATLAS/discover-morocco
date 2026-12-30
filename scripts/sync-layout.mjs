#!/usr/bin/env node
// Stamps the shared partials (partials/head.html, header.html, footer.html) into every page,
// between <!-- layout:NAME --> and <!-- /layout:NAME --> markers, fixing relative paths per page
// depth and marking the current navigation item.
//
//   node scripts/sync-layout.mjs          rewrite pages
//   node scripts/sync-layout.mjs --check  exit 1 if any page is out of date (used in CI)
//
// There is no build step: the output is committed and GitHub Pages serves it as-is.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { STAY_PAGE, stampStayLinks } from './stay-links.mjs';
import { LANGS, BASE, langOf, englishOf, isTranslatable, translateHtml, urlPath, catalogue, pathIn } from './i18n.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHECK = process.argv.includes('--check');
const SKIP_DIRS = new Set(['node_modules', 'partials', 'docs', 'tests', 'scripts', 'test-results', 'playwright-report', '.git', '.github', 'i18n', 'data', 'reports']);

export function listPages(dir = ROOT) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) { if (!SKIP_DIRS.has(entry.name) && !entry.name.startsWith('.')) out.push(...listPages(path.join(dir, entry.name))); }
    else if (entry.name.endsWith('.html')) out.push(path.relative(ROOT, path.join(dir, entry.name)).split(path.sep).join('/'));
  }
  return out.sort();
}

// Which main-nav item is "current" for a page, and whether it is the page itself or its section.
function currentNav(page) {
  if (page === 'destinations/index.html') return ['destinations', 'page'];
  if (page.startsWith('destinations/')) return ['destinations', 'true'];
  if (page.startsWith('itineraries/')) return ['itineraries', 'true'];
  const map = { 'history.html': 'history', 'sahara.html': 'history', 'itineraries.html': 'itineraries', 'planner.html': 'planner', 'essentials.html': 'essentials', 'getting-around.html': 'essentials', 'routes.html': 'essentials', 'in-morocco.html': 'essentials', 'travel-tips.html': 'essentials', 'best-time-to-visit.html': 'essentials', 'marrakech-in-december-christmas.html': 'essentials', 'ramadan-in-morocco.html': 'essentials', 'morocco-visa.html': 'essentials', 'morocco-airports.html': 'essentials', 'where-to-go-by-month.html': 'essentials', 'road-trip-planner.html': 'essentials', 'compare-transport.html': 'essentials', 'sahara-from-marrakech-3-days.html': 'itineraries', 'chefchaouen-day-trip.html': 'itineraries', 'what-to-pack-for-morocco.html': 'essentials', 'morocco-scams.html': 'essentials', 'marrakech-or-fes.html': 'essentials', 'agafay-or-sahara.html': 'essentials', 'what-to-wear-in-morocco.html': 'essentials', 'morocco-in-winter.html': 'essentials', 'morocco-in-autumn.html': 'essentials', 'is-morocco-safe.html': 'essentials', 'morocco-in-spring.html': 'essentials', 'easter-in-morocco.html': 'essentials', 'morocco-holidays-2027.html': 'essentials', 'morocco-in-summer.html': 'essentials', 'where-to-stay.html': 'essentials', 'travel-with-confidence.html': 'essentials', 'day-trips-from-marrakech.html': 'itineraries', 'sahara-desert-guide.html': 'itineraries', 'moroccan-food.html': 'food', 'gallery.html': 'gallery', 'discover-islam.html': 'islam' };
  return map[page] ? [map[page], 'page'] : [null, null];
}

// Languages a page exists in: English always, plus every configured language unless excluded.
export function versionsOf(page) {
  const en = englishOf(page);
  if (en === '404.html') return [];
  return ['en', ...Object.keys(LANGS).filter(() => isTranslatable(en))];
}
const hrefFor = pathIn;

function alternates(page) {
  const versions = versionsOf(page);
  if (versions.length < 2) return '';
  const en = englishOf(page);
  const links = versions.map((l) => `<link rel="alternate" hreflang="${l}" href="${BASE}${urlPath(hrefFor(l, en))}">`);
  links.push(`<link rel="alternate" hreflang="x-default" href="${BASE}${urlPath(en)}">`);
  return `\n${links.join('\n')}`;
}

const GLOBE = '<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
const ENGLISH = { name: 'English', label: 'Language:' };
// English-only pages listed in site.config.json "noLanguageMenu" get no language menu at all.
const NO_LANG_MENU = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, 'site.config.json'), 'utf8')).noLanguageMenu || []);
function switcher(page) {
  if (NO_LANG_MENU.has(englishOf(page))) return '';
  const versions = versionsOf(page);
  const lang = langOf(page);
  const en = englishOf(page);
  // A page that exists only in English (the gallery) offers the other languages' home pages instead.
  const homes = versions.length === 1 ? Object.keys(LANGS) : [];
  if (versions.length < 2 && !homes.length) return '';
  const here = lang === 'en' ? ENGLISH : LANGS[lang];
  const from = path.posix.dirname(`/${page}`);
  const link = (l, target, text) => {
    let href = path.posix.relative(from, target) || '.';
    if (target.endsWith('/')) href = href === '.' ? './' : `${href}/`;
    const current = l === lang && !homes.includes(l) ? ' aria-current="true"' : '';
    return `<li><a href="${href}" hreflang="${l}" lang="${l}"${current}>${text}</a></li>`;
  };
  const items = versions.map((l) => link(l, `/${urlPath(hrefFor(l, en))}`, (l === 'en' ? ENGLISH : LANGS[l]).name));
  for (const l of homes) items.push(link(l, `/${l}/`, `${LANGS[l].name} (${(catalogue(l).dict.get('Home') || 'Home').toLowerCase()})`));
  return `<details class="langs"><summary>${GLOBE}<span class="visually-hidden">${here.label} ${here.name}, </span>${lang.toUpperCase()}</summary><ul>${items.join('')}</ul></details>`;
}

export function render(name, page) {
  const lang = langOf(page);
  const en = englishOf(page);
  let html = renderEnglish(name, en);
  if (lang !== 'en') html = translateHtml(html, { lang, enPage: en, fragment: true }).html;
  const root = '../'.repeat(page === '404.html' ? 0 : page.split('/').length - 1);
  const manifest = `<link rel="manifest" href="${root}manifest${lang === 'en' ? '' : `-${lang}`}.webmanifest">`;
  return html.replace('{{alternates}}', alternates(page)).replace('{{langs}}', switcher(page)).replace('{{manifest}}', manifest);
}

function renderEnglish(name, page) {
  // 404.html is served at arbitrary depths; it uses <base href> so it behaves like a root page.
  const depth = page === '404.html' ? 0 : page.split('/').length - 1;
  const root = '../'.repeat(depth);
  let html = fs.readFileSync(path.join(ROOT, 'partials', `${name}.html`), 'utf8').trimEnd();
  html = html.replaceAll('{{root}}', root).replaceAll('{{home}}', root || './');
  if (name === 'header') {
    const [nav, value] = currentNav(page);
    if (nav) html = html.replace(`data-nav="${nav}" `, `data-nav="${nav}" aria-current="${value}" `);
  }
  return html;
}

// The partials' sentences that have no translation in a language yet (shared by every page).
export function layoutMissing(lang) {
  const missing = new Set();
  for (const name of ['head', 'header', 'footer']) translateHtml(renderEnglish(name, 'index.html'), { lang, enPage: 'index.html', fragment: true, missing });
  return [...missing];
}

// Replaces the content of each layout block of a page with the current partial.
export function stamp(html, page) {
  let after = html;
  for (const name of ['head', 'header', 'footer']) {
    const re = new RegExp(`(<!-- layout:${name} -->)[\\s\\S]*?(<!-- /layout:${name} -->)`);
    if (!re.test(after)) { console.error(`✖ ${page}: missing <!-- layout:${name} --> markers`); process.exitCode = 1; continue; }
    after = after.replace(re, (_, open, close) => `${open}\n${render(name, page)}\n${close}`);
  }
  if (page === STAY_PAGE) after = stampStayLinks(after);
  return after;
}

export function sync({ check = CHECK } = {}) {
  let stale = 0;
  for (const page of listPages()) {
    const file = path.join(ROOT, page);
    const before = fs.readFileSync(file, 'utf8');
    const after = stamp(before, page);
    if (after !== before) {
      stale++;
      if (check) console.error(`✖ ${page}: layout out of date (run: npm run sync)`);
      else { fs.writeFileSync(file, after); console.log(`✔ updated ${page}`); }
    }
  }
  // Scripts link to pages by their English file name; assets/js/local-paths.js maps those
  // to the French and Spanish file names in site.config.json "localizedPaths".
  const lp = JSON.parse(fs.readFileSync(path.join(ROOT, 'site.config.json'), 'utf8')).localizedPaths || {};
  const jsFile = path.join(ROOT, 'assets/js/local-paths.js');
  const js = `// Generated by scripts/sync-layout.mjs from site.config.json "localizedPaths". Do not edit.\nexport const LOCAL_PATHS = ${JSON.stringify(lp, null, 2)};\n`;
  if (!fs.existsSync(jsFile) || fs.readFileSync(jsFile, 'utf8') !== js) {
    stale++;
    if (check) console.error('✖ assets/js/local-paths.js out of date (run: npm run sync)');
    else { fs.writeFileSync(jsFile, js); console.log('✔ updated assets/js/local-paths.js'); }
  }
  if (check && stale) process.exitCode = 1;
  else if (!stale && !process.exitCode) console.log('✔ all pages use the current layout');
  return stale;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) sync();
