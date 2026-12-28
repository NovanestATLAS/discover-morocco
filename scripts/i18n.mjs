// Translation engine for the language versions (fr/, es/ …).
//
// English pages are the source. Each language has a catalogue in i18n/<lang>/*.txt with pairs:
//   <<< English segment (exactly as in the page, whitespace collapsed)
//   >>> Translated segment (same inline HTML, translated text)
// A "segment" is the inline content of a block (a paragraph, heading, list item, table cell, button,
// label, caption…), so a translator works with whole sentences, links included. An entry written
// "<<< [button] Search" applies only inside that element, for words whose translation depends on
// it (a "Search" button is "Rechercher", the "Search" page is "Recherche"). Alt texts, ARIA
// labels, page titles, meta descriptions and JSON-LD text are translated the same way.
//
// translatePage() turns an English page into its translation: segments are swapped in place (the
// rest of the file is kept byte for byte), links to translated pages are pointed at the language
// folder, links to files (photos, CSS, untranslated pages) get the right relative path, and lang,
// dir, canonical and og:url/og:locale are set. Missing translations fall back to English and are
// reported, so a change to an English page shows up as a list of sentences to translate.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse, parseFragment } from 'parse5';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const CONFIG = JSON.parse(fs.readFileSync(path.join(ROOT, 'site.config.json'), 'utf8'));
export const BASE = CONFIG.baseUrl;
export const LANGS = CONFIG.languages || {};
const EXCLUDE = new Set(CONFIG.i18nExclude || []);
// Pages whose language versions have their own file name (site.config.json "localizedPaths"):
// { "page.html": { "fr": "nom-de-page.html" } } makes the French version fr/nom-de-page.html.
// The localized name must sit in the same folder as the English page.
export const LOCALIZED = CONFIG.localizedPaths || {};

// Blocks: their inline content is one segment. Buttons, labels and options are segments of their own
// so that form markup is never part of a sentence.
const BLOCK = new Set(['address', 'article', 'aside', 'blockquote', 'body', 'button', 'caption', 'dd', 'details', 'dialog', 'div', 'dl', 'dt',
  'fieldset', 'figcaption', 'figure', 'footer', 'form', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'head', 'header', 'hr', 'html', 'label', 'legend',
  'li', 'main', 'nav', 'noscript', 'ol', 'optgroup', 'option', 'p', 'pre', 'section', 'select', 'summary', 'table', 'tbody', 'td', 'tfoot',
  'th', 'thead', 'title', 'tr', 'ul', 'meta', 'link', 'base']);
const SKIP = new Set(['script', 'style', 'svg', 'math', 'template', 'textarea']);
const TEXT_ATTRS = ['alt', 'title', 'aria-label', 'placeholder', 'aria-description'];
const META_TEXT = new Set(['description', 'og:title', 'og:description', 'og:image:alt', 'twitter:title', 'twitter:description', 'twitter:image:alt']);
const URL_ATTRS = ['href', 'src', 'action', 'poster'];
const LD_KEEP = new Set(['@context', '@type', '@id', 'url', 'contentUrl', 'item', 'image', 'logo', 'sameAs', 'license', 'acquireLicensePage',
  'encodingFormat', 'datePublished', 'dateModified', 'inLanguage', 'telephone', 'email', 'thumbnailUrl', 'latitude', 'longitude', 'addressCountry']);

export const norm = (s) => s.replace(/\s+/g, ' ').trim();
const strip = (s) => norm(s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>'))
  .replace(/\s+([,.;:!?)])/g, '$1').replace(/([(])\s+/g, '$1');
const escAttr = (s) => s.replace(/&(?![a-z]+;|#\d+;|#x[\da-f]+;)/gi, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const attr = (node, name) => node.attrs?.find((a) => a.name === name)?.value;

// ---------- Pages ----------

export function langOf(page) {
  const first = page.split('/')[0];
  return LANGS[first] ? first : 'en';
}
// The file of an English page's version in a language: fr/page.html, or its localized name.
export const pathIn = (lang, en) => (lang === 'en' ? en : `${lang}/${LOCALIZED[en]?.[lang] ?? en}`);
export function englishOf(page) {
  const lang = langOf(page);
  if (lang === 'en') return page;
  const rest = page.slice(page.indexOf('/') + 1);
  return Object.keys(LOCALIZED).find((en) => LOCALIZED[en][lang] === rest) ?? rest;
}
export const isTranslatable = (enPage) => !EXCLUDE.has(enPage);
// URL path for a page: index.html → '' and destinations/index.html → 'destinations/'.
export const urlPath = (page) => page.replace(/(^|\/)index\.html$/, '$1');

// ---------- Catalogues ----------

const catalogues = new Map();
export function catalogue(lang) {
  if (catalogues.has(lang)) return catalogues.get(lang);
  const dict = new Map();
  const dir = path.join(ROOT, 'i18n', lang);
  if (fs.existsSync(dir)) {
    for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.txt')).sort()) {
      let src = null;
      fs.readFileSync(path.join(dir, file), 'utf8').split('\n').forEach((line, i) => {
        if (line.startsWith('<<< ')) src = norm(line.slice(4));
        else if (line.startsWith('>>> ')) {
          if (src == null) throw new Error(`${lang}/${file}:${i + 1}: translation without source`);
          const t = norm(line.slice(4));
          if (t) dict.set(src, t);
          src = null;
        }
      });
    }
  }
  // Plain-text forms of every segment, for JSON-LD and meta texts that repeat visible text.
  const plain = new Map();
  for (const [k, v] of dict) { const pk = strip(k); if (pk && !dict.has(pk)) plain.set(pk, strip(v)); }
  const cat = { dict, plain, lang };
  catalogues.set(lang, cat);
  return cat;
}

function lookup(cat, key, missing, { proper = false } = {}) {
  const k = norm(key);
  if (!k || /^\{\{[\w-]+\}\}$/.test(k)) return null;
  if (cat.dict.has(k)) return cat.dict.get(k);
  if (cat.plain.has(k)) return cat.plain.get(k);
  // Names (one to three capitalised words, no sentence) stay as they are unless translated.
  if (proper && /^[\p{Lu}\d][^.!?]{0,40}$/u.test(k) && k.split(' ').length <= 3) return null;
  missing.add(k);
  return null;
}

// ---------- Segments ----------

function hasBlock(node) {
  if (node.__hb !== undefined) return node.__hb;
  let hb = false;
  for (const c of node.childNodes || []) {
    if (!c.tagName) continue;
    if (SKIP.has(c.tagName)) continue;
    if (BLOCK.has(c.tagName) || hasBlock(c)) { hb = true; break; }
  }
  node.__hb = hb;
  return hb;
}
const hasText = (node) => (node.nodeName === '#text' ? /\S/.test(node.value) : !SKIP.has(node.tagName) && (node.childNodes || []).some(hasText));
const isLayoutOpen = (n) => n.nodeName === '#comment' && /^\s*layout:[\w-]+\s*$/.test(n.data);
const isLayoutClose = (n) => n.nodeName === '#comment' && /^\s*\/layout:[\w-]+\s*$/.test(n.data);

// Walks the tree and calls onSegment(startOffset, endOffset) for each inline run with text, and
// onElement(node) for every element outside layout blocks.
function walk(node, onSegment, onElement) {
  const kids = node.content ? node.content.childNodes : node.childNodes || [];
  let run = [];
  const flush = () => { emitRun(run, (start, end) => onSegment(start, end, node.tagName)); run = []; };
  let inLayout = false;
  for (const c of kids) {
    if (isLayoutOpen(c)) { flush(); inLayout = true; continue; }
    if (isLayoutClose(c)) { inLayout = false; continue; }
    if (inLayout) continue;
    if (c.nodeName === '#comment') { flush(); continue; }
    // <template> content (route finder notes) is shown by script, so it is translated too.
    if (c.tagName === 'template') { flush(); onElement(c); walk(c, onSegment, onElement); continue; }
    if (c.tagName && SKIP.has(c.tagName)) { flush(); onElement(c); continue; }
    if (c.tagName && (BLOCK.has(c.tagName) || hasBlock(c))) {
      flush();
      onElement(c);
      walk(c, onSegment, onElement);
      continue;
    }
    if (c.tagName) { onElement(c); markInline(c, onElement); }
    run.push(c);
  }
  flush();
}
// White space and {{placeholders}} at either end are not part of a segment. A run made only of
// elements (a link alone in a list item, two spans side by side) gives one segment per element,
// keyed by its content, so that classes and URLs, which change with page depth, stay out of keys.
const isBlank = (n) => n.nodeName === '#comment' || (n.nodeName === '#text' && !/\S/.test(n.value.replace(/\{\{[\w-]+\}\}/g, '')));
function emitRun(nodes, onSegment) {
  let i = 0, j = nodes.length;
  while (i < j && isBlank(nodes[i])) i++;
  while (j > i && isBlank(nodes[j - 1])) j--;
  const run = nodes.slice(i, j);
  if (!run.some(hasText)) return;
  if (!run.some((n) => n.nodeName === '#text' && !isBlank(n))) {
    for (const el of run) if (el.tagName && !SKIP.has(el.tagName)) emitRun(el.childNodes || [], onSegment);
    return;
  }
  const a = run[0].sourceCodeLocation, b = run.at(-1).sourceCodeLocation;
  if (a && b) onSegment(a.startOffset, b.endOffset);
}
function markInline(node, onElement) {
  for (const c of node.childNodes || []) if (c.tagName) { onElement(c, true); markInline(c, onElement); }
}

// ---------- URLs ----------

function makeUrlRewriter(enPage, lang) {
  const fromDir = path.posix.dirname(`/${lang}/${enPage}`);
  const toLang = (p) => { // p: site path without leading slash, may end in /
    const file = p === '' || p.endsWith('/') ? `${p}index.html` : p;
    return fs.existsSync(path.join(ROOT, file)) && file.endsWith('.html') && isTranslatable(file) ? pathIn(lang, p) : p;
  };
  return (value) => {
    if (!value || /^(#|mailto:|tel:|data:|javascript:|\/\/)/i.test(value)) return value;
    if (value.startsWith(BASE)) {
      const rest = value.slice(BASE.length);
      const [p, suffix = ''] = rest.split(/(?=[?#])/);
      return BASE + toLang(p) + suffix;
    }
    if (/^[a-z][a-z0-9+.-]*:/i.test(value)) return value;
    const u = new URL(value, `https://x.invalid/${enPage}`);
    const target = toLang(decodeURIComponent(u.pathname.slice(1)));
    let rel = path.posix.relative(fromDir, `/${target}`) || '.';
    if (target === '' || target.endsWith('/')) rel = rel === '.' ? './' : `${rel}/`;
    return encodeURI(rel).replace(/%25/g, '%') + u.search + u.hash;
  };
}

// ---------- JSON-LD ----------

function translateLd(text, lang, cat, missing, rewrite) {
  let data;
  try { data = JSON.parse(text); } catch { return text; }
  const visit = (v, key) => {
    if (Array.isArray(v)) return v.map((x) => visit(x, key));
    if (v && typeof v === 'object') {
      const out = {};
      for (const [k, x] of Object.entries(v)) out[k] = k === 'inLanguage' ? lang : visit(x, k);
      return out;
    }
    if (typeof v !== 'string') return v;
    if (key && LD_KEEP.has(key)) return /^https?:/.test(v) ? rewrite(v) : v;
    const t = lookup(cat, v, missing, { proper: true });
    return t == null ? v : strip(t);
  };
  return JSON.stringify(visit(data)).replace(/<\//g, '<\\/');
}

// ---------- Main entry points ----------

function applyEdits(src, edits) {
  edits.sort((a, b) => b.start - a.start);
  let out = src;
  let last = Infinity;
  for (const e of edits) {
    if (e.end > last) throw new Error(`overlapping edits at ${e.start}`);
    out = out.slice(0, e.start) + e.text + out.slice(e.end);
    last = e.start;
  }
  return out;
}

// Pass 1: text. Pass 2: URLs and language attributes (on the translated text, so links inside
// translated sentences are rewritten too).
export function translateHtml(src, { lang, enPage, fragment = false, missing = new Set() }) {
  const cat = catalogue(lang);
  const tree = fragment ? parseFragment(src, { sourceCodeLocationInfo: true, scriptingEnabled: false })
    : parse(src, { sourceCodeLocationInfo: true, scriptingEnabled: false });
  const edits = [];
  const segRanges = [];
  const inSeg = (off) => segRanges.some(([a, b]) => off >= a && off < b);
  const elements = [];
  walk(tree, (start, end, tag) => {
    segRanges.push([start, end]);
    const t = (tag && cat.dict.get(`[${tag}] ${norm(src.slice(start, end))}`)) ?? lookup(cat, src.slice(start, end), missing);
    if (t != null) edits.push({ start, end, text: t });
  }, (el) => elements.push(el));

  const rewrite = makeUrlRewriter(enPage, lang);
  for (const el of elements) {
    const loc = el.sourceCodeLocation;
    if (!loc) continue;
    if (el.tagName === 'script' && attr(el, 'type') === 'application/ld+json') {
      const text = el.childNodes[0];
      if (text?.sourceCodeLocation) {
        const { startOffset, endOffset } = text.sourceCodeLocation;
        edits.push({ start: startOffset, end: endOffset, text: translateLd(src.slice(startOffset, endOffset), lang, cat, missing, rewrite) });
      }
      continue;
    }
    if (!loc.attrs || inSeg(loc.startOffset)) continue;
    const names = [...TEXT_ATTRS];
    if (el.tagName === 'meta' && META_TEXT.has(attr(el, 'name') || attr(el, 'property'))) names.push('content');
    if (el.tagName === 'input' && ['submit', 'button'].includes(attr(el, 'type'))) names.push('value');
    // Language-specific media (the home-page video tour): file names are looked up in the catalogue.
    if (attr(el, 'data-i18n-asset') != null) names.push('src', 'srcset', 'data-wide', 'data-tall');
    for (const name of names) {
      const value = attr(el, name);
      if (value == null || !loc.attrs[name]) continue;
      const t = lookup(cat, value, missing);
      if (t != null) edits.push({ start: loc.attrs[name].startOffset, end: loc.attrs[name].endOffset, text: `${name}="${escAttr(t)}"` });
    }
  }
  const pass1 = applyEdits(src, edits);

  // Pass 2
  // Search links (search.html?q=…) carry their query in the page's language, so that the search box
  // shows a word in that language and the query matches that language's index.
  const translateQuery = (url) => url.replace(/(search\.html\?q=)([^&#]*)/, (m, pre, q) => {
    const t = lookup(cat, decodeURIComponent(q.replace(/\+/g, ' ')), missing);
    return t == null ? m : pre + encodeURIComponent(strip(t)).replace(/%20/g, '+');
  });
  const tree2 = fragment ? parseFragment(pass1, { sourceCodeLocationInfo: true, scriptingEnabled: false })
    : parse(pass1, { sourceCodeLocationInfo: true, scriptingEnabled: false });
  const edits2 = [];
  const visit = (node) => {
    for (const c of node.content ? node.content.childNodes : node.childNodes || []) {
      if (!c.tagName) continue;
      const loc = c.sourceCodeLocation;
      const set = (name, value) => {
        if (loc?.attrs?.[name]) edits2.push({ start: loc.attrs[name].startOffset, end: loc.attrs[name].endOffset, text: `${name}="${escAttr(value)}"` });
      };
      for (const name of URL_ATTRS) {
        const v = attr(c, name);
        if (v != null) { const r = translateQuery(rewrite(v)); if (r !== v) set(name, r); }
      }
      for (const name of ['srcset', 'imagesrcset']) { // <img srcset>, <source srcset>, <link rel="preload" imagesrcset>
        const ss = attr(c, name);
        if (ss != null) set(name, ss.split(',').map((part) => { const [u, ...rest] = part.trim().split(/\s+/); return [rewrite(u), ...rest].join(' '); }).join(', '));
      }
      if (c.tagName === 'meta') {
        const prop = attr(c, 'property') || attr(c, 'name');
        if (prop === 'og:url') set('content', rewrite(attr(c, 'content')));
        if (prop === 'og:locale') set('content', LANGS[lang].locale);
      }
      if (c.tagName === 'html' && !fragment) {
        set('lang', lang);
        if (LANGS[lang].dir === 'rtl' && loc?.startTag && !attr(c, 'dir')) {
          edits2.push({ start: loc.startTag.endOffset - 1, end: loc.startTag.endOffset - 1, text: ' dir="rtl"' });
        }
      }
      if (!SKIP.has(c.tagName)) visit(c);
    }
  };
  visit(tree2);
  return { html: applyEdits(pass1, edits2), missing };
}

// Lists the segments of an English page that the catalogue does not yet translate.
export function missingFor(lang, enPage, html = fs.readFileSync(path.join(ROOT, enPage), 'utf8')) {
  const missing = new Set();
  translateHtml(html, { lang, enPage, missing });
  return [...missing];
}
