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

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHECK = process.argv.includes('--check');
const SKIP_DIRS = new Set(['node_modules', 'partials', 'docs', 'tests', 'scripts', 'test-results', 'playwright-report', '.git', '.github']);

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
  const map = { 'history.html': 'history', 'itineraries.html': 'itineraries', 'planner.html': 'planner', 'essentials.html': 'essentials', 'getting-around.html': 'essentials', 'in-morocco.html': 'essentials', 'travel-tips.html': 'essentials', 'moroccan-food.html': 'food', 'gallery.html': 'gallery' };
  return map[page] ? [map[page], 'page'] : [null, null];
}

export function render(name, page) {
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

export function sync({ check = CHECK } = {}) {
  let stale = 0;
  for (const page of listPages()) {
    const file = path.join(ROOT, page);
    const before = fs.readFileSync(file, 'utf8');
    let after = before;
    for (const name of ['head', 'header', 'footer']) {
      const re = new RegExp(`(<!-- layout:${name} -->)[\\s\\S]*?(<!-- /layout:${name} -->)`);
      if (!re.test(after)) { console.error(`✖ ${page}: missing <!-- layout:${name} --> markers`); process.exitCode = 1; continue; }
      after = after.replace(re, (_, open, close) => `${open}\n${render(name, page)}\n${close}`);
    }
    if (after !== before) {
      stale++;
      if (check) console.error(`✖ ${page}: layout out of date (run: npm run sync)`);
      else { fs.writeFileSync(file, after); console.log(`✔ updated ${page}`); }
    }
  }
  if (check && stale) process.exitCode = 1;
  else if (!stale && !process.exitCode) console.log('✔ all pages use the current layout');
  return stale;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) sync();
