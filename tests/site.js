// Shared test data: the site's pages and configuration.
import fs from 'node:fs';

export const CONFIG = JSON.parse(fs.readFileSync(new URL('../site.config.json', import.meta.url), 'utf8'));
export const SITE = CONFIG.baseUrl;

// Every public page (path relative to the base URL). 404.html is tested separately.
export const PAGES = [
  '', 'destinations/', 'destinations/marrakech.html', 'destinations/fes.html', 'destinations/chefchaouen.html',
  'destinations/essaouira.html', 'destinations/merzouga.html', 'destinations/rabat.html', 'destinations/casablanca.html', 'destinations/meknes.html', 'destinations/tangier.html', 'destinations/ouarzazate.html', 'destinations/high-atlas.html',
  'destinations/agadir.html', 'destinations/al-hoceima.html', 'destinations/dakhla.html', 'destinations/ski.html',
  'itineraries.html', 'itineraries/3-days-marrakech.html', 'itineraries/7-days-morocco.html', 'itineraries/7-days-marrakech-sahara-essaouira.html', 'itineraries/10-days-morocco.html', 'itineraries/14-days-morocco.html', 'itineraries/6-days-rabat-meknes-fes.html', 'itineraries/7-days-northern-morocco.html', 'itineraries/7-days-marrakech-agadir.html', 'itineraries/5-days-marrakech-ouarzazate.html', 'itineraries/morocco-from-marrakech.html', 'itineraries/morocco-from-casablanca.html', 'itineraries/5-days-morocco.html', 'itineraries/morocco-from-fes.html', 'itineraries/morocco-from-tangier.html', 'itineraries/sahara-desert-route.html', 'itineraries/imperial-cities-tour.html', 'itineraries/atlantic-coast.html', 'planner.html', 'budget.html', 'darija.html',
  'moroccan-food.html', 'travel-tips.html', 'best-time-to-visit.html', 'marrakech-in-december-christmas.html', 'ramadan-in-morocco.html', 'morocco-visa.html', 'morocco-airports.html', 'where-to-go-by-month.html', 'road-trip-planner.html', 'compare-transport.html', 'sahara-from-marrakech-3-days.html', 'chefchaouen-day-trip.html', 'what-to-pack-for-morocco.html', 'morocco-scams.html', 'marrakech-or-fes.html', 'agafay-or-sahara.html', 'what-to-wear-in-morocco.html', 'morocco-in-winter.html', 'morocco-in-autumn.html', 'is-morocco-safe.html', 'morocco-in-spring.html', 'easter-in-morocco.html', 'morocco-holidays-2027.html', 'morocco-in-summer.html', 'discover-islam.html', 'where-to-stay.html', 'travel-with-confidence.html', 'day-trips-from-marrakech.html', 'sahara-desert-guide.html', 'about.html', 'privacy.html',
  'history.html', 'sahara.html', 'football.html', 'economy.html', 'arabic-words.html', 'essentials.html', 'getting-around.html', 'routes.html', 'gallery.html', 'in-morocco.html', 'marrakech-ticket-prices.html',
  'traveller-experiences/', 'traveller-experiences/night-in-the-sahara.html', 'traveller-experiences/mint-tea-and-hospitality.html', 'traveller-experiences/medina-lanes-and-rooftops.html', 'traveller-experiences/skoura-todra-volubilis.html', 'traveller-experiences/forum-trip-reports.html',
];

// Language versions (site.config.json "languages"): the same paths under <lang>/, except pages
// listed in "i18nExclude", which exist in English only.
export const LANGS = Object.keys(CONFIG.languages || {});
const EXCLUDED = new Set(CONFIG.i18nExclude || []);
const fileOf = (p) => (p === '' || p.endsWith('/') ? `${p}index.html` : p);
export const TRANSLATED = PAGES.filter((p) => !EXCLUDED.has(fileOf(p)));
// A page can have its own file name in a language (site.config.json "localizedPaths").
const LOCALIZED = CONFIG.localizedPaths || {};
export const langPath = (l, p) => (l === 'en' ? p : `${l}/${LOCALIZED[p]?.[l] ?? p}`);
export const LANG_PAGES = Object.fromEntries(LANGS.map((l) => [l, TRANSLATED.map((p) => langPath(l, p))]));
export const ALL_PAGES = [...PAGES, ...LANGS.flatMap((l) => LANG_PAGES[l])];
export const langOf = (p) => LANGS.find((l) => p.startsWith(`${l}/`)) || 'en';

// Every photo is self-hosted in assets/photos/ and credited on gallery.html#credits.
