#!/usr/bin/env node
// Builds search-index.json, the index that search.html searches in the browser.
// Each public page is split into sections at its <h2> and <h3> headings. A section records the
// heading's id, or the id of the element the heading opens (<section id="x"><h2>); without one,
// search.html links to the heading with a text fragment (#:~:text=...).
//
//   node scripts/build-search.mjs          rewrite search-index.json
//   node scripts/build-search.mjs --check  exit 1 if search-index.json is out of date (used in CI)
//
// Pages with <meta name="robots" content="noindex..."> (404, search) are left out.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { listPages } from './sync-layout.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'search-index.json');
// Navigation, link lists, photo credits and form controls repeat other pages, so they are not indexed.
const SKIP_TAGS = new Set(['script', 'style', 'svg', 'noscript', 'template', 'figcaption', 'button', 'select', 'textarea', 'nav']);
const SKIP_CLASSES = ['photo-credit', 'pill-links', 'visually-hidden', 'no-index'];
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
// Tags that separate words: block elements, plus the inline ones the pages use for side-by-side text.
const BLOCK = /^(p|li|h[1-6]|td|th|dt|dd|div|section|article|figure|tr|ul|ol|table|blockquote|header|footer|aside|nav|summary|details|span|small|label|br)$/;

const decode = (s) => s
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
const clean = (s) => s.replace(/\s+/g, ' ').trim();
const attr = (tag, name) => { const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*"([^"]*)"`, 'i')); return m ? decode(m[1]) : null; };

export function indexPage(html, url) {
  const title = clean(decode((html.match(/<title>([\s\S]*?)<\/title>/i) || [, ''])[1])).replace(/\s*\|\s*Discover Morocco$/, '');
  const description = clean(decode(attr(html.match(/<meta\s+name="description"[^>]*>/i)?.[0] || '', 'content') || ''));
  const main = (html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i) || [, ''])[1];
  const sections = [];
  let current = { h: '', a: '', parts: [] };
  let h2 = '';
  const stack = []; // open elements: { tag, id, skip, n }
  let starts = 0; // start tags seen, to tell whether a heading is its parent's first child
  let heading = null; // { level, id, parts }
  let skipDepth = 0;
  const flush = () => {
    const text = clean(current.parts.join(''));
    sections.push([current.h, current.a, text]);
  };
  for (const m of main.matchAll(/<!--[\s\S]*?-->|<(\/?)([a-zA-Z][\w-]*)([^>]*)>|([^<]+)/g)) {
    if (m[0].startsWith('<!--')) continue;
    if (m[4] !== undefined) {
      if (skipDepth) continue;
      const text = decode(m[4]);
      (heading ? heading.parts : current.parts).push(text);
      continue;
    }
    const closing = m[1] === '/';
    const tag = m[2].toLowerCase();
    const raw = m[3] || '';
    if (!closing) {
      if (BLOCK.test(tag) && !skipDepth) (heading ? heading.parts : current.parts).push(' ');
      if (VOID.has(tag) || raw.endsWith('/')) continue;
      const cls = attr(raw, 'class') || '';
      const skip = SKIP_TAGS.has(tag) || SKIP_CLASSES.some((c) => cls.split(/\s+/).includes(c)) || attr(raw, 'hidden') !== null || /\shidden(\s|$)/.test(raw);
      const parent = stack[stack.length - 1];
      starts++;
      stack.push({ tag, id: attr(raw, 'id'), skip, n: starts });
      if (skip) skipDepth++;
      if (!skipDepth && (tag === 'h2' || tag === 'h3')) {
        const opens = parent && parent.id && parent.n === starts - 1 && parent.id !== 'main' ? parent.id : null;
        heading = { level: tag, id: attr(raw, 'id') || opens, parts: [] };
      }
    } else {
      // Pop to the matching open element (the markup is validated, so this is the element itself).
      let i = stack.length - 1;
      while (i >= 0 && stack[i].tag !== tag) i--;
      if (i < 0) continue;
      const popped = stack.splice(i);
      for (const e of popped) if (e.skip) skipDepth--;
      const el = popped[0];
      if (heading && tag === heading.level) {
        const text = clean(heading.parts.join(''));
        if (heading.level === 'h2') h2 = text;
        flush();
        current = { h: heading.level === 'h3' && h2 ? `${h2} › ${text}` : text, a: heading.id ? `#${heading.id}` : '', parts: [] };
        heading = null;
      } else if (BLOCK.test(tag) && !skipDepth) current.parts.push(' ');
    }
  }
  flush();
  // Drop headings with no text of their own (they only introduce the next heading).
  return { u: url, t: title, d: description, s: sections.filter(([, , text]) => text) };
}

export function buildIndex() {
  const pages = [];
  for (const file of listPages()) {
    const html = fs.readFileSync(path.join(ROOT, file), 'utf8');
    if (/<meta\s+name="robots"\s+content="noindex/i.test(html)) continue;
    const url = file === 'index.html' ? './' : file.replace(/(^|\/)index\.html$/, '$1');
    pages.push(indexPage(html, url));
  }
  return JSON.stringify({ v: 1, pages }) + '\n';
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const next = buildIndex();
  const prev = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (process.argv.includes('--check')) {
    if (next !== prev) { console.error('✖ search-index.json is out of date (run: npm run search)'); process.exitCode = 1; }
    else console.log('✔ search index is up to date');
  } else if (next !== prev) {
    fs.writeFileSync(OUT, next);
    console.log(`✔ wrote search-index.json (${(next.length / 1024).toFixed(0)} KB)`);
  } else console.log('✔ search index is up to date');
}
