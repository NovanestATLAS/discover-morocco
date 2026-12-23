# Discover Morocco

Independent travel discovery and trip-planning website for visitors to Morocco, in English, French (`/fr/`) and Spanish (`/es/`).

- **Live site:** https://godiscovermorocco.com/ (the old address https://novanest-atlas.net/discover-morocco/ redirects here)
- **Hosting:** GitHub Pages, deployed from branch `main`, folder `/(root)`. There is **no build step**: the files in the repository are exactly what is served.

## Site structure

| Path | Purpose |
|---|---|
| `index.html` | Homepage: photo destinations, themes, route ideas, budget estimator, history and essentials teasers, Darija phrases, tips |
| `destinations/` | Destination hub (`index.html`, with "More places" photo cards) and guides: Marrakech, Fes, Rabat, Meknes & Volubilis, Tangier & Asilah, Chefchaouen, Essaouira, Ouarzazate & Aït Benhaddou, Imlil, Toubkal & Ouzoud, Merzouga, Agadir & Taghazout, Al Hoceima, Dakhla, and skiing in Morocco (`ski.html`: Oukaïmeden, Michlifen, Ifrane) |
| `itineraries.html` | 3, 7, 10 and 14-day route ideas |
| `planner.html` | Trip planner: stops, nights, guide-based stay checks, budget, Google Maps route, share/print |
| `moroccan-food.html`, `travel-tips.html` | Food & culture (dishes, where to eat, apps), practical advice |
| `history.html` | History by dynasty, each linked to monuments, museums and UNESCO sites |
| `sahara-desert-guide.html` | Merzouga vs Zagora desert guide (FR `desert-sahara-maroc.html`, ES `desierto-sahara-marruecos.html`) |
| `ramadan-in-morocco.html` | Visiting Morocco during Ramadan 2027 (FR `ramadan-au-maroc.html`, ES `ramadan-en-marruecos.html`); the 2027 dates are estimates until the moon sighting, so review the page each year |
| `morocco-visa.html` | Visas and the eVisa (FR `visa-maroc.html`, ES `visado-marruecos.html`); every rule comes from consulat.ma or acces-maroc.ma with the date checked, so recheck the list and fees regularly |
| `morocco-airports.html` | Which airport to fly into (FR `aeroports-maroc.html`, ES `aeropuertos-marruecos.html`); distances and taxi fares from ONDA's airport pages, no airline route list on purpose |
| `where-to-go-by-month.html` | Month selector (FR `ou-partir-selon-le-mois.html`, ES `donde-ir-segun-el-mes.html`); assets/js/month.js: NOAA normals per station, verdict rules shown on the page, dates from the seasonal guides |
| `road-trip-planner.html` | Road-trip planner (FR `road-trip-maroc.html`, ES `road-trip-marruecos.html`); assets/js/roadtrip.js: OSRM distances and times between 22 places (computed 21 Dec 2026), long legs over 5 h flagged with a stop suggestion; no costs |
| `compare-transport.html` | Transport comparison tool (FR `comparer-les-transports.html`, ES `comparar-transportes.html`); assets/js/compare.js with travel-data.js: ONCF train times, sourced coach times, Royal Air Maroc domestic routes, OSRM driving times; no fares |
| `sahara-from-marrakech-3-days.html` | 3-day Sahara trip from Marrakech to Merzouga, day by day, with OSRM driving times and ways to shorten the last day (FR `sahara-depuis-marrakech-3-jours.html`, ES `sahara-desde-marrakech-3-dias.html`). |
| `chefchaouen-day-trip.html` | Chefchaouen as a day trip from Fes or Tangier: road and coach times, how to go, a 4-hour walk (FR `excursion-chefchaouen.html`, ES `excursion-a-chefchaouen.html`). |
| `what-to-pack-for-morocco.html` | Packing checklist that adapts to the trip (desert, trek, beach, driving) and season (FR `que-mettre-dans-sa-valise-maroc.html`, ES `que-llevar-a-marruecos.html`); assets/js/packing.js, choices kept in the address only. |
| `morocco-scams.html` | Common tourist scams (FR `arnaques-maroc.html`, ES `estafas-marruecos.html`); only scams named in UK and Canadian travel advice, with the date checked |
| `agafay-or-sahara.html`, `marrakech-or-fes.html` | Decision pages with a two-question helper (assets/js/decide.js) (FR `agafay-ou-sahara.html`, `marrakech-ou-fes.html`; ES `agafay-o-sahara.html`, `marrakech-o-fez.html`); facts only from the site's sourced guides |
| `what-to-wear-in-morocco.html` | What to wear (FR `que-porter-au-maroc.html`, ES `que-ponerse-en-marruecos.html`); by place and season, packing list, from Canadian and UK advice |
| `morocco-in-autumn.html`, `morocco-in-winter.html` | Seasonal guides (FR `maroc-en-automne.html`, `maroc-en-hiver.html`; ES `marruecos-en-otono.html`, `marruecos-en-invierno.html`); same NOAA tables, festival dates from their latest edition |
| `is-morocco-safe.html` | Safety guide (FR `le-maroc-est-il-sur.html`, ES `es-seguro-marruecos.html`); US, UK and Canadian advice with dates, common problems, laws, natural hazards |
| `morocco-in-spring.html`, `morocco-in-summer.html` | Seasonal guides (FR `maroc-au-printemps.html`, `maroc-en-ete.html`; ES `marruecos-en-primavera.html`, `marruecos-en-verano.html`); temperature tables from NOAA 1991–2020 normals, festival dates only when announced |
| `easter-in-morocco.html` | Easter and the spring holidays 2027 (FR `paques-au-maroc.html`, ES `semana-santa-en-marruecos.html`); Holy Week from the BOE, Moroccan and French school breaks, clock change; review each year |
| `morocco-holidays-2027.html` | Morocco 2027 dates (FR `jours-feries-maroc-2027.html`, ES `festivos-marruecos-2027.html`): public holidays, Ramadan and Eid estimates, school holidays and festivals, each marked confirmed, estimate or not announced yet with its source; update when Habous or organisers announce dates, and make a 2028 page each year |
| `essentials.html`, `getting-around.html` | Emergency numbers, money, plugs, SIM/eSIM, entry, laws; airports, trains, coaches, taxis |
| `routes.html` | Route finder: pick two places to see which train or coach to take, where to board and whether you need a car (answers are written in the page; `assets/js/routes.js` only picks them and builds a Google Maps directions link) |
| `in-morocco.html` | Pocket guide for travellers already in Morocco (one page, answer-first, built from the facts on the two pages above) |
| `gallery.html` | Photo gallery and the credits/licence table for every self-hosted photo |
| `about.html`, `privacy.html` | Editorial policy and privacy notice |
| `assets/pdf/`, `assets/js/signup.js` | Free PDF of the 7-day Marrakech, Sahara and Essaouira route (EN/FR/ES), offered after an email sign-up on that route page (`#route-pdf`), with small promo boxes on related guides. Sign-ups go through Web3Forms to the inbox of the access key in `signup.js` (empty key = form off); the privacy notice (`privacy.html#route-guide`) describes it. The PDFs are built from the route pages by `scripts/pdf/` (Python, reportlab): rebuild them after changing that route. |
| `search.html`, `search-index.json` | Site search (runs in the browser; the index is built by `npm run search`) |
| `fr/`, `es/` | French and Spanish versions, **generated** from the English pages and `i18n/<lang>/` by `npm run sync`. Do not edit these files by hand |
| `i18n/fr/*.txt`, `i18n/es/*.txt` | French and Spanish translations, one catalogue per page (`_layout.txt` for the header and footer) |
| `404.html` | Not-found page (uses `<base href>` so links work at any depth) |
| `assets/css/site.css` | The single shared stylesheet |
| `assets/js/` | `site.js` (menu, language menu, analytics loader), `analytics.js` (Google Analytics 4), `feedback.js` ("Was this page helpful?" at the end of guides, sent as the GA4 event `page_feedback`), `budget.js` (shared budget ranges), `estimator.js`, `planner.js`, `routes.js`, `search.js`, `i18n.js` (the scripts' interface text in each language) |
| `assets/photos/` | Self-hosted photos (WebP, 480/960/1600/1920 px wide) and `og/` social-sharing images (1200×630 JPEG) |
| `assets/fonts/` | Self-hosted DM Sans and Playfair Display (SIL OFL 1.1 licences included) |
| `partials/` | Shared `<head>` tags, header and footer — **edit these, not the copies in pages** |
| `sitemap.xml`, `robots.txt`, `llms.txt`, `.nojekyll`, favicons | SEO, AI-assistant summary and hosting files |
| `docs/AUDIT.md`, `docs/REPORT.md` | Pre-change audit and the production-readiness report |

## Working on the site

Requires Node.js 20+.

```bash
npm install                 # dev tools only (validator, Playwright, axe)
npm run serve               # http://127.0.0.1:4173/ — mirrors production paths
npm run sync                # stamp partials/ into every page, then rebuild the language versions (fr/, es/)
npm run search              # rebuild the search indexes after changing page text
npm run i18n:missing        # list English text that has no translation yet
npm test                    # layout check + HTML validation + browser tests (desktop & mobile)
```

### Editing rules
- **Header, footer, shared `<head>` tags:** edit `partials/*.html`, then run `npm run sync`. CI fails if a page is out of date.
- **New page:** copy an existing page, keep the `<!-- layout:… -->` markers, give it a unique title, description and canonical URL, add it to `sitemap.xml` and to `PAGES` in `tests/site.js`.
- **Images:** only use photos you have verified (subject and location) and are licensed to use. Add every `<img>` with `width`, `height`, `alt`, and `loading="lazy"` unless it is the hero. Self-hosted photos go in `assets/photos/` as `{name}-{width}.webp` with a `srcset`, and **must** have a row with `id="credit-{name}"` in the credits table on `gallery.html` (author, licence, source); the tests fail otherwise. Current photos come from Wikimedia Commons under CC BY, CC BY-SA or CC0. Remote photos must be added to `VERIFIED_PHOTOS` in `tests/site.js`, and the host allowed in the CSP in `partials/head.html`.
- **Budget ranges:** live in one place, `assets/js/budget.js`. They are unsourced illustrative assumptions inherited from the first version; replace them only with figures you have verified.
- **No inline scripts or `style` attributes:** the Content-Security-Policy blocks them.

### Languages
The English pages are the source; the French pages in `fr/` and the Spanish pages in `es/` are generated from them, so the versions never drift apart in layout, photos, links or scripts.

1. Edit the **English** page (or a partial), then run `npm run sync`. This rewrites `fr/` and `es/` with the translations from `i18n/fr/` and `i18n/es/`.
2. A sentence that has no translation yet appears **in English** on the French or Spanish page; nothing breaks. `npm run i18n:missing` lists those sentences (and `npm run i18n:missing -- es essentials.html` for one language and page) in catalogue format, ready to translate.
3. Add the translation to `i18n/<lang>/<page>.txt` (for example `i18n/es/essentials.txt`) as a pair: `<<< English text` on one line, `>>> traduction` on the next. Keep the inline HTML of the English line (the same links and tags), translate only the text. Use `&nbsp;` before `?`, `!`, `:` and `;` and inside « », as French typography requires (Spanish uses plain spaces, with ¿…? and «»). When one English word needs two translations, add an entry for the element: `<<< [button] Search` / `>>> Rechercher` applies to the search button only, while `<<< Search` / `>>> Recherche` covers the page title.
4. Run `npm run sync` and `npm run search` (each language has its own index, `search-index.fr.json`, `search-index.es.json`), then `npm test`.

Text written by the scripts (estimator results, planner messages, search) is in `assets/js/i18n.js`; numbers and dates use the page's locale. A page can have its own file name in each language: `localizedPaths` in `site.config.json` maps the English file to it (for example `marrakech-in-december-christmas.html` is `fr/noel-a-marrakech.html` and `es/navidad-en-marrakech.html`), and links, `hreflang` and the language menu follow it. Pages listed in `i18nExclude` in `site.config.json` (the 404 page) exist in English only. The photo gallery is translated like every other page (`i18n/<lang>/gallery.txt`); photographers' names, file titles and licence names stay as they are. Every page carries `hreflang` links to its other versions, and the language menu in the header leads to the same page in the other language. To add a language: add it to `languages` in `site.config.json`, add its strings to `assets/js/i18n.js`, create `i18n/<lang>/`, add its folder to `lint:html` in `package.json` and its pages to `sitemap.xml`, and check that the header still fits on a phone.

### Domain
The site is served at **godiscovermorocco.com** (registered at Spaceship). The `CNAME` file tells GitHub Pages to use it; its DNS has four `A` records for `@` (185.199.108.153, .109.153, .110.153, .111.153) and `www` as a `CNAME` to `novanestatlas.github.io`. `site.config.json` holds the base URL.

To move to another domain later:
```bash
node scripts/set-base-url.mjs https://www.example.com/   # updates canonicals, OG, JSON-LD, sitemap, robots, 404 base
```
Then update the `CNAME` file and DNS, and add the new domain in Search Console.

## Editorial note
Discover Morocco is an independent travel information project, not an official tourism authority. Information can change; travellers should verify time-sensitive details with official venues, transport operators and current local sources before booking. Do not add prices, opening hours, schedules or business details without a verifiable source.
