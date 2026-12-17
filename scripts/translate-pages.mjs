#!/usr/bin/env node
// Builds the language versions (fr/…, es/…) from the English pages and the catalogues in
// i18n/<lang>/. See scripts/i18n.mjs for how segments are matched.
//
//   node scripts/translate-pages.mjs                 write every language version
//   node scripts/translate-pages.mjs --check         exit 1 if a version is out of date (CI)
//   node scripts/translate-pages.mjs --strict        also exit 1 if any sentence is untranslated
//   node scripts/translate-pages.mjs --missing [fr] [page.html …]
//       print the untranslated segments of those pages (default: all pages, all languages) in catalogue format
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, LANGS, langOf, isTranslatable, translateHtml, pathIn } from './i18n.mjs';
import { listPages, stamp, layoutMissing } from './sync-layout.mjs';

export const englishPages = () => listPages().filter((p) => langOf(p) === 'en' && isTranslatable(p));

export function build(lang, { write = true } = {}) {
  const missing = new Map();
  let stale = 0;
  const expected = new Set();
  for (const en of englishPages()) {
    const out = pathIn(lang, en);
    expected.add(out);
    const m = new Set();
    const { html } = translateHtml(fs.readFileSync(path.join(ROOT, en), 'utf8'), { lang, enPage: en, missing: m });
    const final = stamp(html, out);
    if (m.size) missing.set(en, [...m]);
    const file = path.join(ROOT, out);
    const before = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
    if (before !== final) {
      stale++;
      if (write) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, final); }
      else console.error(`✖ ${out}: out of date (run: npm run sync)`);
    }
  }
  // Pages whose English source was removed or excluded.
  for (const page of listPages().filter((p) => langOf(p) === lang && !expected.has(p))) {
    stale++;
    if (write) fs.rmSync(path.join(ROOT, page));
    else console.error(`✖ ${page}: has no English source any more`);
  }
  return { stale, missing };
}

function main(argv) {
  if (argv[0] === '--missing') {
    // --missing [lang] [page.html …]: no language means every configured language.
    const rest = argv.slice(1);
    const langs = rest[0] && !rest[0].endsWith('.html') ? [rest.shift()] : Object.keys(LANGS);
    const pages = rest;
    for (const lang of langs) {
      if (!LANGS[lang]) { console.error(`Unknown language "${lang}". Configured: ${Object.keys(LANGS).join(', ') || 'none'}`); return 1; }
      if (langs.length > 1) console.log(`# ===== ${lang} =====\n`);
      const seen = new Set();
      if (!pages.length) {
        const layout = layoutMissing(lang);
        layout.forEach((s) => seen.add(s));
        if (layout.length) console.log(`# layout (partials/)\n${layout.map((s) => `<<< ${s}\n>>> `).join('\n')}\n`);
      }
      for (const en of pages.length ? pages : englishPages()) {
        const m = new Set();
        translateHtml(fs.readFileSync(path.join(ROOT, en), 'utf8'), { lang, enPage: en, missing: m });
        const fresh = [...m].filter((s) => !seen.has(s));
        fresh.forEach((s) => seen.add(s));
        if (fresh.length) console.log(`# ${en}\n${fresh.map((s) => `<<< ${s}\n>>> `).join('\n')}\n`);
      }
      if (!seen.size) console.log(`✔ ${lang}: nothing to translate`);
    }
    return 0;
  }
  const check = argv.includes('--check');
  const strict = argv.includes('--strict');
  let code = 0;
  for (const lang of Object.keys(LANGS)) {
    const { stale, missing } = build(lang, { write: !check });
    const count = [...missing.values()].reduce((n, m) => n + m.length, 0) + layoutMissing(lang).length;
    const msg = `${lang}: ${englishPages().length} pages, ${stale} ${check ? 'out of date' : 'updated'}, ${count} untranslated segment${count === 1 ? '' : 's'}`;
    console.log(`${stale && check ? '✖' : '✔'} ${msg}${count ? ` (see: node scripts/translate-pages.mjs --missing ${lang})` : ''}`);
    if ((check && stale) || (strict && count)) code = 1;
  }
  return code;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main(process.argv.slice(2));
