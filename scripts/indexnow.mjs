#!/usr/bin/env node
// Tells IndexNow search engines (Bing, Yandex, Seznam, Naver and others) which pages changed.
// Run by .github/workflows/indexnow.yml after a deploy to main; Google does not use IndexNow.
//
//   node scripts/indexnow.mjs [--dry-run] file.html [file.html ...]   submit these pages
//   node scripts/indexnow.mjs [--dry-run] --all                       submit every page in the sitemap
//
// Only pages listed in sitemap.xml are submitted, so noindex pages (404, search) never are.
// The key is public by design: search engines check it at https://<host>/<key>.txt.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { baseUrl, indexNowKey: key } = JSON.parse(fs.readFileSync(path.join(ROOT, 'site.config.json'), 'utf8'));
const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const files = args.filter((a) => !a.startsWith('--'));

if (!key || fs.readFileSync(path.join(ROOT, `${key}.txt`), 'utf8').trim() !== key) {
  console.error(`✖ ${key}.txt must exist at the site root and contain the key from site.config.json`);
  process.exit(1);
}

const sitemap = [...fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8').matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
const toUrl = (file) => baseUrl + file.replace(/^\.?\//, '').replace(/(^|\/)index\.html$/, '$1');
const urls = args.includes('--all') ? sitemap : [...new Set(files.filter((f) => f.endsWith('.html')).map(toUrl))].filter((u) => sitemap.includes(u));

if (!urls.length) { console.log('No public pages changed; nothing to submit.'); process.exit(0); }

const body = { host: new URL(baseUrl).host, key, keyLocation: `${baseUrl}${key}.txt`, urlList: urls };
console.log(`Submitting ${urls.length} URL(s):\n${urls.join('\n')}`);
if (dryRun) { console.log(JSON.stringify(body, null, 2)); process.exit(0); }

const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify(body),
});
// 200 = received, 202 = received and key validation pending; anything else is an error.
console.log(`IndexNow answered HTTP ${res.status} ${res.statusText}`);
if (res.status !== 200 && res.status !== 202) { console.error(await res.text()); process.exit(1); }
