// Shared test data: the site's pages and configuration.
import fs from 'node:fs';

export const CONFIG = JSON.parse(fs.readFileSync(new URL('../site.config.json', import.meta.url), 'utf8'));
export const SITE = CONFIG.baseUrl;

// Every public page (path relative to the base URL). 404.html is tested separately.
export const PAGES = [
  '', 'destinations/', 'destinations/marrakech.html', 'destinations/fes.html', 'destinations/chefchaouen.html',
  'destinations/essaouira.html', 'destinations/merzouga.html', 'destinations/rabat.html', 'destinations/meknes.html', 'destinations/tangier.html', 'destinations/ouarzazate.html', 'destinations/high-atlas.html',
  'destinations/agadir.html', 'destinations/al-hoceima.html', 'destinations/dakhla.html', 'destinations/ski.html',
  'itineraries.html', 'planner.html',
  'moroccan-food.html', 'travel-tips.html', 'about.html', 'privacy.html',
  'history.html', 'sahara.html', 'football.html', 'economy.html', 'arabic-words.html', 'essentials.html', 'getting-around.html', 'routes.html', 'gallery.html', 'in-morocco.html',
];

// Language versions (site.config.json "languages"): the same paths under <lang>/, except pages
// listed in "i18nExclude", which exist in English only.
export const LANGS = Object.keys(CONFIG.languages || {});
const EXCLUDED = new Set(CONFIG.i18nExclude || []);
const fileOf = (p) => (p === '' || p.endsWith('/') ? `${p}index.html` : p);
export const TRANSLATED = PAGES.filter((p) => !EXCLUDED.has(fileOf(p)));
export const LANG_PAGES = Object.fromEntries(LANGS.map((l) => [l, TRANSLATED.map((p) => `${l}/${p}`)]));
export const ALL_PAGES = [...PAGES, ...LANGS.flatMap((l) => LANG_PAGES[l])];
export const langOf = (p) => LANGS.find((l) => p.startsWith(`${l}/`)) || 'en';

// Remote photos verified by hand (subject checked visually; location from embedded IPTC metadata
// or an unmistakable landmark). Any other remote image must be verified before it is added.
// Self-hosted photos live in assets/photos/ and are credited on gallery.html#credits.
export const VERIFIED_PHOTOS = [
  'photo-1489749798305-4fea3ae63d43', // Tamnougalt kasbah and oasis (IPTC: Morocco, Tamnougalt)
  'photo-1597212618440-806262de4f6b', // Koutoubia minaret, Marrakech, with the High Atlas
  'photo-1541518763669-27fef04b14ea', // vegetable couscous (dish only, no location claimed)
];
