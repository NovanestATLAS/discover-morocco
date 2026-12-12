# Discover Morocco

Independent English-language travel discovery and trip-planning website for visitors to Morocco.

- **Live site:** https://godiscovermorocco.com/ (the old address https://novanest-atlas.net/discover-morocco/ redirects here)
- **Hosting:** GitHub Pages, deployed from branch `main`, folder `/(root)`. There is **no build step**: the files in the repository are exactly what is served.

## Site structure

| Path | Purpose |
|---|---|
| `index.html` | Homepage: photo destinations, themes, route ideas, budget estimator, history and essentials teasers, Darija phrases, tips |
| `destinations/` | Destination hub (`index.html`, with "More places" photo cards) and guides: Marrakech, Fes, Rabat, Meknes & Volubilis, Tangier & Asilah, Chefchaouen, Essaouira, Ouarzazate & Aït Benhaddou, Imlil, Toubkal & Ouzoud, Merzouga |
| `itineraries.html` | 3, 7, 10 and 14-day route ideas |
| `planner.html` | Trip planner: stops, nights, guide-based stay checks, budget, Google Maps route, share/print |
| `moroccan-food.html`, `travel-tips.html` | Food & culture (dishes, where to eat, apps), practical advice |
| `history.html` | History by dynasty, each linked to monuments, museums and UNESCO sites |
| `essentials.html`, `getting-around.html` | Emergency numbers, money, plugs, SIM/eSIM, entry, laws; airports, trains, coaches, taxis |
| `in-morocco.html` | Pocket guide for travellers already in Morocco (one page, answer-first, built from the facts on the two pages above) |
| `gallery.html` | Photo gallery and the credits/licence table for every self-hosted photo |
| `about.html`, `privacy.html` | Editorial policy and privacy notice |
| `404.html` | Not-found page (uses `<base href>` so links work at any depth) |
| `assets/css/site.css` | The single shared stylesheet |
| `assets/js/` | `site.js` (menu), `budget.js` (shared budget ranges), `estimator.js`, `planner.js` |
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
npm run sync                # stamp partials/ into every page after editing header/footer/head
npm test                    # layout check + HTML validation + browser tests (desktop & mobile)
```

### Editing rules
- **Header, footer, shared `<head>` tags:** edit `partials/*.html`, then run `npm run sync`. CI fails if a page is out of date.
- **New page:** copy an existing page, keep the `<!-- layout:… -->` markers, give it a unique title, description and canonical URL, add it to `sitemap.xml` and to `PAGES` in `tests/site.js`.
- **Images:** only use photos you have verified (subject and location) and are licensed to use. Add every `<img>` with `width`, `height`, `alt`, and `loading="lazy"` unless it is the hero. Self-hosted photos go in `assets/photos/` as `{name}-{width}.webp` with a `srcset`, and **must** have a row with `id="credit-{name}"` in the credits table on `gallery.html` (author, licence, source); the tests fail otherwise. Current photos come from Wikimedia Commons under CC BY, CC BY-SA or CC0. Remote photos must be added to `VERIFIED_PHOTOS` in `tests/site.js`, and the host allowed in the CSP in `partials/head.html`.
- **Budget ranges:** live in one place, `assets/js/budget.js`. They are unsourced illustrative assumptions inherited from the first version; replace them only with figures you have verified.
- **No inline scripts or `style` attributes:** the Content-Security-Policy blocks them.

### Domain
The site is served at **godiscovermorocco.com** (registered at Spaceship). The `CNAME` file tells GitHub Pages to use it; its DNS has four `A` records for `@` (185.199.108.153, .109.153, .110.153, .111.153) and `www` as a `CNAME` to `novanestatlas.github.io`. `site.config.json` holds the base URL.

To move to another domain later:
```bash
node scripts/set-base-url.mjs https://www.example.com/   # updates canonicals, OG, JSON-LD, sitemap, robots, 404 base
```
Then update the `CNAME` file and DNS, and add the new domain in Search Console.

## Editorial note
Discover Morocco is an independent travel information project, not an official tourism authority. Information can change; travellers should verify time-sensitive details with official venues, transport operators and current local sources before booking. Do not add prices, opening hours, schedules or business details without a verifiable source.
