// Hotel search links on where-to-stay.html, from the "links" keys in data/affiliates.json.
//
// Each area section of the page ends with a "See the … guide" paragraph. When the area's key
// holds a URL, one paragraph with a plain affiliate text link and its disclosure follows it;
// when the key is empty (or the URL is not a plain https link), the paragraph is left out.
// No script, iframe or widget is ever added: the URL goes into an ordinary <a href>, as given.
// The French and Spanish pages are translated from this one (i18n/*/where-to-stay.txt), so they
// get the same URLs. The comment after the link splits the paragraph into two catalogue segments,
// the link text and the sentence, so that no URL is part of a translation key.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const STAY_PAGE = 'where-to-stay.html';

// Key in data/affiliates.json "links" → the guide the section already links to, and the anchor.
export const STAY_SEARCHES = [
  ['stayMarrakech', 'marrakech', 'Search riads in the Marrakech medina'],
  ['stayFes', 'fes', 'Search stays in Fes el-Bali'],
  ['stayEssaouira', 'essaouira', 'Search stays in the Essaouira medina'],
  ['stayOuarzazate', 'ouarzazate', 'Search stays in Ouarzazate'],
  ['stayMerzouga', 'merzouga', 'Search desert camps at Merzouga'],
];

export const DISCLOSURE = 'Affiliate link. If you book, the partner may pay us a commission, at no extra cost to you. We do not rank the results.';

// Only a plain https URL is used: no markup, quotes, spaces or embed code.
export function validStayUrl(value) {
  if (typeof value !== 'string' || !value || /[<>"'`\s]/.test(value) || /script|iframe/i.test(value)) return null;
  let url;
  try { url = new URL(value); } catch { return null; }
  return url.protocol === 'https:' && url.hostname ? value : null;
}

export function readStayLinks(file = path.join(ROOT, 'data/affiliates.json')) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')).links || {}; } catch { return {}; }
}

const esc = (s) => s.replace(/&/g, '&amp;');

export function stayParagraph(key, anchor, url) {
  return `<p class="stay-search"><a class="ext" href="${esc(url)}" target="_blank" rel="sponsored noopener noreferrer" data-affiliate-provider="stay22" data-affiliate-category="accommodation" data-stay-search="${key}">${anchor}<span class="visually-hidden"> (opens in a new tab)</span></a> <!-- stay-search -->to compare places to stay for your dates. ${DISCLOSURE}</p>`;
}

// Removes any earlier search paragraphs, then adds one after each section's guide paragraph.
export function stampStayLinks(html, links = readStayLinks()) {
  let out = html.replace(/\n <p class="stay-search">[\s\S]*?<\/p>/g, '');
  for (const [key, slug, anchor] of STAY_SEARCHES) {
    const url = validStayUrl(links[key]);
    if (!url) continue;
    const re = new RegExp(`( <p>See the <a href="destinations/${slug}\\.html">[^\\n]*?</p>)`);
    if (!re.test(out)) { console.error(`✖ ${STAY_PAGE}: no guide paragraph for ${slug}`); process.exitCode = 1; continue; }
    out = out.replace(re, (m) => `${m}\n ${stayParagraph(key, anchor, url)}`);
  }
  return out;
}
