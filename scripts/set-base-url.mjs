#!/usr/bin/env node
// Switch every absolute site URL (canonical, og:url, JSON-LD, sitemap, robots) to a new base,
// e.g. when moving to a dedicated domain:
//   node scripts/set-base-url.mjs https://www.example.com/
// Also updates the <base href> path used by 404.html and site.config.json.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { listPages } from './sync-layout.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const next = process.argv[2];
if (!next || !/^https:\/\/[^/]+\/(.*\/)?$/.test(next)) {
  console.error('Usage: node scripts/set-base-url.mjs https://example.com/[path/]  (https, trailing slash)');
  process.exit(1);
}
const cfgPath = path.join(ROOT, 'site.config.json');
const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
const prev = cfg.baseUrl;
const prevPath = new URL(prev).pathname, nextPath = new URL(next).pathname;
for (const file of [...listPages(), 'sitemap.xml', 'robots.txt', 'llms.txt']) {
  const p = path.join(ROOT, file);
  let s = fs.readFileSync(p, 'utf8');
  const before = s;
  s = s.replaceAll(prev, next);
  if (file === '404.html') s = s.replace(`<base href="${prevPath}">`, `<base href="${nextPath}">`);
  if (s !== before) { fs.writeFileSync(p, s); console.log('updated', file); }
}
cfg.baseUrl = next;
fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2) + '\n');
console.log(`Base URL changed: ${prev} -> ${next}`);
