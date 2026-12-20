# Discover Morocco — Production Readiness Report

**Date:** 2026-12-12 · **Branch:** `claude/production-audit` · **Baseline:** `65a663e` (live) · **Pre-change audit:** [`docs/AUDIT.md`](AUDIT.md)

The live site has **not** been changed. Everything below is on the branch and goes live only when merged into `main`.

---

## 1. Summary

The original site looked polished but had serious defects hidden behind the homepage. On the live site, four of ten pages had **no working navigation** (links went to 404s or to a different website), **five photos showed the wrong subject** (including a Balinese temple captioned as the Moroccan coast), one image was broken, the homepage contradicted the itineraries page, and there were no canonical URLs, structured data, sitemap, favicon, 404 page or tests.

All confirmed defects are fixed, the site has one consistent design and navigation, a working trip planner, complete SEO metadata, WCAG 2.1 AA conformance on automated checks, a 6× lighter homepage, and an automated test suite that runs in CI. No prices, opening hours, schedules or business details were added.

---

## 2. Confirmed defects fixed

| # | Defect (verified on live site) | Fix | Verified by |
|---|---|---|---|
| 1 | Nav on `itineraries`, `moroccan-food`, `travel-tips`, `about` used `../` paths: Home opened the Novanest ATLAS apps site; 5 links returned 404 | One shared header/footer stamped into every page from `partials/`; CI fails if any page drifts | Link crawl of every page (0 broken, was 10); nav test on all 13 pages |
| 2 | Fes photo 404 (broken image on homepage) | Removed | Image test: all images load (local and in CI) |
| 3 | Essaouira card = Tanah Lot temple (Bali); Merzouga = savanna acacia; Chefchaouen = southern kasbah; "crafts" = conference hall; Atlas band = alpine forest | Removed. Destination cards without a verified photo use a designed zellij-pattern panel in a per-city colour | Visual inspection of every photo; test allows only the 3 verified photo IDs |
| 4 | Hero "Marrakech medina rooftops" was a fountain of unknown location (metadata: "MSC Orchestra 2014", a cruise ship) | Hero now uses a photo whose embedded IPTC metadata says *Morocco, Tamnougalt*, credited to the photographer | Metadata read from the image CDN |
| 5 | "Tagine" photo shows couscous | Alt text corrected | Visual inspection |
| 6 | Homepage 7/10/14-day routes contradicted `itineraries.html`; "POPULAR" label unsupported | Cards now match the itineraries page and link to each route | Automated consistency test |
| 7 | 47 serious colour-contrast failures; 71 text elements under 12 px | Contrast-safe colour tokens; 12 px minimum (body 15–17 px) | axe: 0 violations on all 14 pages; text-size test |
| 8 | Menu button lacked `aria-expanded`; Escape didn't close it; no skip link | Fixed; also closes on outside tap, returns focus | Mobile menu tests; skip-link test |
| 9 | Google Maps links opened new tabs without `rel="noopener"` | Fixed everywhere, with "opens in a new tab" text for screen readers | Test on every page |
| 10 | No favicon (404 on every page view), generic GitHub 404 page | Favicons added; branded 404 with working links at any URL depth | Tests |

---

## 3. Improvements by area

### Navigation and information architecture
- Same header on every page: Destinations · Itineraries · Trip planner · Food & culture · Travel tips · About, with the current section highlighted.
- New **destinations hub** (`/destinations/`) — previously "Cities" linked only to Marrakech.
- Breadcrumbs on all inner pages; "more guides" links on each guide; full footer sitemap.
- Whole destination and route cards are clickable (previously only small link text).

### Functionality
- **Budget estimator (homepage):** same inputs and arithmetic (all 90 combinations tested), now updates live, works with Enter, has an accessible live result, supports 5–6 travellers, and offers "My own daily budget" so travellers can use their own figures. The original unsourced ranges are kept, moved to one file (`assets/js/budget.js`) and labelled on the page as illustrative assumptions.
- **Trip planner (new, `planner.html`):** add stops (5 guide destinations or any other place), set nights, reorder/remove, and see each stop's stay checked against the suggestion **already published in that guide**. It shows allocated vs. total nights, a budget estimate, and opens the route in **Google Maps directions** (Google computes travel times; the site states none). Plans are saved in the URL (shareable) and in local storage; there's a print layout. Guides have an "Add [city] to your trip planner" link that appends to an existing plan.
- **Privacy notice** describing exactly what the code does (no cookies, analytics or trackers; the planner's local storage; GitHub and Unsplash as third parties).  (Analytics with consent was added later: see section 10.)

### SEO
- Canonical URL, Open Graph and Twitter tags on every page; branded 1200×630 share image (the Koutoubia photo for the home and Marrakech pages).
- JSON-LD: `WebSite`, `TouristDestination` (5 guides), `CollectionPage`/`ItemList` (hub), `WebApplication` (planner), `BreadcrumbList` (all inner pages). All validated as JSON in tests.
- `sitemap.xml` (13 URLs) referenced from `robots.txt`; 404 page is `noindex`; unique titles ≤ 70 characters.

### Performance (Lighthouse lab data, simulated mobile 4G, same machine before/after)

| Page | Metric | Before | After |
|---|---|---|---|
| Homepage (mobile) | Performance score | 75 | **96** |
| | Largest Contentful Paint | 9.8 s | **2.6 s** |
| | Page weight | 2,284 KiB | **361 KiB** |
| Homepage (desktop) | Performance / LCP | 93 / 1.8 s | **99 / 0.9 s** |
| Planner, Fes guide (mobile) | Performance | — | **100** |
| All tested pages | Accessibility / Best practices | 96 / 96 | **100 / 100** |

How: the hero is a real `<img>` with `srcset` (57 KB on phones vs. 916 KB before) and is preloaded; other images are lazy-loaded with explicit dimensions; the duplicate hero download is gone; fonts are self-hosted (3 files, 140 KB, two preloaded) instead of render-blocking Google Fonts; one cached stylesheet replaces CSS copied into every page.

### Security and privacy
- Content-Security-Policy (`<meta>`): scripts, styles and fonts from the site only; images from the site and `images.unsplash.com`; no inline scripts or `style` attributes (enforced by tests).
- Referrer policy; DOM output uses `textContent` (no `innerHTML`); planner URL input is clamped and sanitised (tested with an injection payload).
- No Google Fonts requests (visitor IPs are no longer sent to Google on page load).

### Maintainability
- `partials/` + `npm run sync`: edit header/footer once. `npm run check:layout` in CI.
- `scripts/set-base-url.mjs`: one command to move every absolute URL to a new domain (tested on a copy).
- `npm run serve`: local server that mirrors production paths and the 404 behaviour.
- `.nojekyll` so GitHub Pages serves files as-is.

---

## 4. Testing performed

| Check | Tool | Result |
|---|---|---|
| Layout partials in sync | `scripts/sync-layout.mjs --check` | Pass |
| HTML validity, 14 pages | html-validate (recommended rules) | 0 errors (was 17) |
| Browser tests, desktop 1440×900 + Pixel 7 emulation | Playwright 1.63 / Chromium | **67 passed**, 9 skipped by design (device-specific) |
| Same suite on GitHub Actions (fresh install, real internet) | CI workflow | **Passed** |
| Accessibility, all pages | axe-core 4.14, WCAG 2.1 A/AA | 0 violations |
| Performance/SEO/best practices | Lighthouse 13 | See table above |
| Visual review | Screenshots: desktop, mobile, menu open, planner with 5 stops, print view | Reviewed; layout bugs found were fixed (hidden attribute override, photo-credit overlap, print controls, heading spacing) |
| Content preservation | Sentence-level diff vs. original pages | Only intentional edits changed (section 5) |
| Suite against today's live site | `npm run test:live` | Fails on the audited defects, as expected — confirms the tests detect them |

**Not tested (environment limits):** real iOS/Android devices, Safari and Firefox (Chromium only; Pixel 7 is emulated); plain-HTTP → HTTPS redirect (port 80 not reachable from here); Google Maps pages themselves (link format is tested, Google's site was not loaded); the new site on production (it is not deployed yet).

---

## 5. Content changes (intentional)
- Route cards aligned with `itineraries.html`; "POPULAR" removed.
- Intro no longer promises "what things cost" (no verified prices exist).
- Estimator wording: "rough planning ranges, not live prices or quotes"; style labels renamed Budget / Mid-range / Boutique-upscale.
- Darija card: "pronunciation" → "transliteration" (that is what is shown).
- About page: "contact address will be added before the public launch" → "has not been published yet" (the site is already public); link to privacy notice.
- "Also explore" list is labelled "no guides here yet".
- All other page text is unchanged.

---

## 6. Remaining problems and limitations (need the owner)

| Priority | Item | Why it can't be done without you |
|---|---|---|
| Done | **Photos** for Chefchaouen, Fes, Merzouga and Essaouira | Solved in sections 8 and 10: licensed, credited photos, plus your own Essaouira port, ramparts and beach photos. |
| Done | **Contact address** | support@godiscovermorocco.com (Spaceship forwarding) on the About and Privacy pages and in the footer. |
| High | **Budget ranges** (250–400 / 500–850 / 950–1,600 MAD pp/day) have no source | Inherited from the first version. Verify against current sources or replace in `assets/js/budget.js`. |
| Medium | Privacy notice doesn't name a data controller | Required by GDPR/UK GDPR if you target EU/UK visitors; needs your legal identity. |
| Medium | Search Console not set up | Needs your Google account. Steps in `docs/INDEXING-AND-ANALYTICS.md`. IndexNow (Bing and others) is now automatic. |
| Medium | Guides are short | Seasonal advice, transport options and accessibility notes need researched, verifiable information. |
| Low | Darija transliterations not reviewed by a native speaker | Not independently verified. |
| Low | No `frame-ancestors` / HSTS headers | GitHub Pages can't set response headers; move to a host with header control (e.g. Cloudflare Pages, Netlify) if needed. |
| Low | Google documents fewer route waypoints on some mobile browsers | Planner caps at 10 stops; behaviour on real phones not tested. |
| Low | GitHub Pages caches pages for 10 minutes | After deploying, changes can take up to 10 minutes to appear. |

---

## 7. Deployment checklist

**Before merging**
- [ ] Review the branch `claude/production-audit` (8 commits on top of `main`, starting with the audit); open a pull request if you want a review record.
- [ ] Confirm the CI check "Site checks" is green on the latest commit.
- [ ] Optional: `npm install && npm run serve`, then click through http://127.0.0.1:4173/ on your phone and desktop.

**Deploy**
- [ ] Merge into `main`. GitHub Pages publishes automatically (watch *Actions → pages build and deployment*).
- [ ] Wait ~10 minutes for the CDN cache, then run `npm run test:live` — all tests should pass against production.
- [ ] Manually check on a real iPhone (Safari) and Android phone: menu, planner (add stops, Google Maps button), estimator.

**Domain (godiscovermorocco.com)**
- [x] DNS at Spaceship: four `A` records for `@` pointing to GitHub Pages, `www` CNAME to `novanestatlas.github.io`.
- [x] `CNAME` file and all absolute URLs switched to `https://godiscovermorocco.com/`.
- [ ] In this repository's *Settings → Pages*, once the certificate is issued, tick **Enforce HTTPS**.
- [ ] Optional, recommended by GitHub: verify the domain under your account's *Settings → Pages → Verified domains* (adds a TXT record) to prevent takeover.

**Search and sharing**
- [ ] Google Search Console: add the domain property `godiscovermorocco.com`, submit `https://godiscovermorocco.com/sitemap.xml`, request indexing of the home page.
- [ ] Check share previews with a social-card validator (e.g. the LinkedIn Post Inspector or Facebook Sharing Debugger).
- [ ] Validate structured data with Google's Rich Results Test on the home page and one guide.

**Content (section 6)**
- [x] Add verified photos (section 8).
- [ ] Add a contact address, budget sources and the privacy controller.

**Domain move (done after the audit)**
- [x] Moved to `https://godiscovermorocco.com/`. GitHub Pages redirects the old `https://novanest-atlas.net/discover-morocco/` URLs to the new domain automatically.

---

## 8. Update: photos, history, essentials and getting around (December 2026)

**Branch:** `claude/photo-guide` · goes live only when merged into `main`.

### What changed
| Area | Change |
|---|---|
| Photos | 42 photos of real, identified places, self-hosted in `assets/photos/` as responsive WebP (480–1920 px). All come from Wikimedia Commons under CC BY, CC BY-SA or CC0; each one is credited under the photo and in the credits table on `gallery.html#credits`. Two candidates were left out on purpose: one whose author asks to be contacted before any commercial use, and one with identifiable people in a crowd (Commons flags personality rights). |
| Homepage | Photo hero (Erg Chebbi), photo destination cards, "Choose your Morocco" theme tiles, photo band, history and essentials teasers (emergency numbers as tap-to-call links) and a photo strip linking to the gallery. |
| New pages | `history.html` (dynasties from the Idrisids to the Alaouites, each linked to monuments, museums and UNESCO sites), `essentials.html` (emergency numbers, health, money, plugs, SIM/eSIM, entry, time, laws, safety, packing, apps), `getting-around.html` (airports, trains, coaches, taxis with a phrase card for asking for the meter, trams, driving), `gallery.html` (photos and credits). |
| Existing pages | Destination hub: photo cards for the five guides and a new "More places" section (12 places with verified facts and map links). Each guide: photo hero and a small gallery. Food page: more dishes, "Where to eat" (kinds of places, seven checks, apps and websites), vegetarian and Ramadan notes. Travel tips and itineraries link to the new pages. |
| Navigation | Main menu: Destinations, History, Itineraries, Trip planner, Essentials, Food & culture, Photos. Travel tips and About stay in the footer. |
| SEO and AI visibility | New pages in `sitemap.xml`; Article, FAQPage, BreadcrumbList and ImageGallery structured data (with licence and credit for every image); page-specific 1200×630 social images; `llms.txt` (a plain summary for AI assistants). |
| Tests | New pages added to every test; a new test checks that every self-hosted photo size exists and that every photo has a credit row in the gallery. |

### Sources for facts
UK Foreign Office travel advice for Morocco (updated 19 August 2026): emergency numbers 190 / 177 / 150, entry rules, currency declaration, alcohol and drug laws, drones, Ramadan, pharmacies, health care, taxis and guides. Moroccan National Tourist Office (visitmorocco.com): 141, the single national toll-free medical emergency number; banknotes and coins, SIM cards, e-visa, train and airport facts, taxi colours, trams, ferry ports. UNESCO World Heritage list: inscription years of the nine Moroccan sites. Wikipedia: Al Boraq, Toubkal, Todra Gorge, Ouzoud Falls, Volubilis, Asilah, Taghazout, Bahia Palace, Kasbah of the Udayas, time in Morocco; the seven dynasties and the monuments and museums named on the history page (Idrisid, Almoravid, Almohad, Marinid, Wattasid, Saadi and Alawi articles, Al-Qarawiyyin, Koutoubia, Hassan Tower, Bab Agnaou, Chellah, Bou Inania, Al-Attarine, El Badi, Saadian Tombs, Ben Youssef, Bab Mansour, Essaouira, Hassan II Mosque, Dar Batha, Dar Si Said, Museum of Marrakech, MMVI, Museum of Moroccan Judaism, Marrakesh etymology); the dishes on the food page; Mohammed V International Airport (Al Bidaoui train to Casa-Voyageurs and Casa-Port); CTM; the IEC plug data for Morocco in "Mains electricity by country". Wikimedia Commons file descriptions and coordinates for photo locations.

### Deliberately not added
Prices of SIM plans, taxis, transfers or entry tickets; opening hours; named restaurants or businesses; bus line numbers; the poison centre phone number (its official site could not be reached to verify it, so the page links to the centre instead); which mosques non-Muslims may enter (no source found, so the pages give advice instead); Supratours (no citable source found).

### Still to verify or decide (owner)
- **Essaouira photo:** done in section 10 with your own photos.
- **Poison centre number:** capm.ma was removed in December 2026 (the site owner reported that the domain now serves advertising); the site points to 141 and hospital emergency departments instead.
- **Prices** (taxi fares, tips, SIM plans, budget ranges) are still deliberately absent. Add them only from a source you can cite or from your own recent experience, with the month you checked them.
- **Search Console and Bing Webmaster Tools:** add the site and submit the sitemap (needs your accounts).

---

## 9. Update: pocket guide and two ways in (December 2026)

**Branch:** `claude/travel-companion` (stacked on `claude/photo-guide`).

| Area | Change |
|---|---|
| New page | `in-morocco.html`: a one-page pocket guide for travellers already in Morocco. Each section opens with a question and a direct answer (emergency numbers, taxis and the meter phrase, trains and coaches without a car, cash or card, SIM and Wi-Fi, scams, Darija words, Ramadan), with FAQPage structured data. Built only from facts already sourced on the essentials and getting-around pages. |
| Homepage | Two entry paths under the hero: "I'm planning my trip" and "I'm already in Morocco". |
| Guides | Each city guide links to its matching itineraries, history era, transport section and food advice, and to the pocket guide. |
| SEO | Every title is now at most 60 characters and every description 120–160; a test enforces this. |

---

## 10. Update: search, five new guides, analytics and top places (December 2026)

**Branch:** `claude/search-and-cities`.

| Area | Change |
|---|---|
| Search | `search.html` and a magnifier in the header. A build-time index (`scripts/build-search.mjs`, about 100 KB) splits every page into its sections. The search folds accents, knows alternative spellings (Fez/Fes, Marrakesh, tajine/tagine, SIM/eSIM…), and links straight to the matching section. CI fails if the index is out of date. The 404 page has a search box. |
| New guides | Rabat, Meknes & Volubilis, Tangier & Asilah, Ouarzazate & Aït Benhaddou, and Imlil, Toubkal & Ouzoud. Each has photos, how long to stay, transport, tips, quick answers and sources. They are added to the destinations hub, trip planner, footer, sitemap and itineraries. Facts come from the sources listed on each page. |
| Essaouira | Three photos supplied by the site owner, who says they came from a free online source that allows commercial use: the port (hero, homepage card and social image), the ramparts and the beach. Credited as supplied by the owner, with no photographer named yet. |
| Without a car | `getting-around.html#car-free`: a train and coach route from Tangier to Essaouira, and when a tour or driver is simpler. Car-hire advice from GOV.UK: licence and permit, hire company conditions, damage photos, drink-driving and the accident form. No rental companies are ranked: there is no reliable, citable source for that. |
| Airport buses | Casablanca: the Aérobus (ONDA, since December 2025) from terminals 1 and 2 to Casa-Port, 50 dirhams at launch, sourced to ONDA's access page and Médias24. Marrakech: city bus line 19 to Gueliz and Jemaa el-Fna, with no fare given because no current official fare could be found. On `getting-around.html#airport` and the pocket guide. |
| Save money | `in-morocco.html#save`: airport buses, taxi meter, trains and coaches, getting and spending dirhams, the tourist office's bargaining phrases, local SIM, official guides, free sights. Each tip uses facts already sourced on the site. Search finds it for "cheap", "budget" and "save money". |
| Contact | support@godiscovermorocco.com on About and Privacy and in the footer, with a note that it is not an emergency line. |
| Indexing | IndexNow key file and workflow. After each deploy it submits the changed pages to Bing and the other IndexNow engines. Search Console and Bing steps are in `docs/INDEXING-AND-ANALYTICS.md`. |
| Analytics | Google Tag Manager container GTM-PZMXH7X6 behind a consent banner (`assets/js/analytics.js`). Nothing loads before Accept, and advertising is denied through consent mode. Cookie settings are in the footer. The CSP allows only Google's analytics hosts. The privacy notice and About page are updated. What the container may contain is in `docs/INDEXING-AND-ANALYTICS.md`. |
| Top places | `scripts/top-places.mjs` and the **Top places check** workflow. Places need enough reviews, a 4.4+ rating and a weighted score, and must pass a check of the last 60 days of reviews. They are re-checked monthly. Dormant until a `GOOGLE_MAPS_API_KEY` secret is added; nothing is published without review. See `docs/TOP-PLACES.md`. |

### Testing
- `npm test`:
  - layout and search index in sync;
  - html-validate;
  - 13 unit tests for the places filter (made-up places, fake API);
  - 115 Playwright tests on desktop and Pixel 7, with axe on every page. New: search, analytics consent, and the new guides in the page list.
- Visual checks of the new guides, the consent banner and the car-free section, at phone and desktop widths.

### Needs the owner
- **Tag Manager container:** add the GA4 Google tag (your `G-…` ID) on all pages and publish it. Set data retention to 2 months, and check Realtime after the deploy.
- **Search Console** TXT record and sitemap submission.
- **Google Maps API key** (Places API (New), restricted, with a budget) for the top places lists.
- **Essaouira photos:** send the pages you got them from, so the photographers can be credited by name and the licence checked.


## 11. Update: French version (December 2026)

**Branch:** `claude/languages`.

| Area | Change |
|---|---|
| French pages | `fr/`: every page except the photo gallery and the 404 page, 23 pages in all. The pages are **generated** from the English pages by `npm run sync`, so the layout, photos, links and tools are the same in both languages. Links to the English-only gallery say "(en anglais)". |
| Translations | `i18n/fr/*.txt`, one catalogue per page, with whole sentences, links included. A sentence with no translation stays in English instead of breaking the page, and `npm run i18n:missing` lists it. All French pages are fully translated now. French typography is used: a non-breaking space before `? ! : ;` and inside « ». An entry such as `[button] Search` is used when one English word needs two translations. |
| Language menu | A globe button in the header (EN/FR) opens a menu that leads to the same page in the other language. On the English-only gallery it offers "Français (accueil)", the French home page. It closes with Escape or a click elsewhere, and screen readers hear "Language: English". |
| SEO | Every page has `hreflang` links to both versions and `x-default`. French pages have `lang="fr"`, `og:locale` fr_FR, a French title and description, and translated JSON-LD. The 22 indexable French pages are in `sitemap.xml`, and the IndexNow workflow submits them too. |
| Scripts | The estimator, planner, search and consent banner use `assets/js/i18n.js` for their text, with French number formats (7 000 MAD). Search uses a French index (`search-index.fr.json`) and French aliases ("urgence", "prise", "tajine", "médersa"). Results show where the page sits in its own language ("L'essentiel du voyage › Se déplacer"). |
| Header | It is longer in French, so it was adjusted for both languages. The "Plan your trip" button is hidden below 1400 px, the menu becomes a burger below 1120 px, and a compact header is used up to 520 px. Every page in both languages was checked every 5 px from 320 to 1500 px: no sideways scrolling, no overlap, no wrapped menu labels. |
| Fixes found on the way | The planner showed one stay hint untranslated. The French homepage preloaded its hero photo from a wrong path. The `--missing` command crashed without a language. A duplicate search alias was removed. Two older problems: the gallery opened zoomed out on phones, because hidden "(opens in a new tab)" notes escaped the credits table's scroll box; and the test for sideways scrolling could not see this on phones, since a phone browser widens the window to fit. Both are fixed. The footer email can now wrap after the @. |

### Testing
- `npm test`:
  - layout, French pages and both search indexes are in sync;
  - html-validate on English and French pages;
  - unit tests;
  - Playwright on desktop and Pixel 7.
- Every existing check (axe WCAG 2.1 AA, links, SEO, console errors, photos) now also runs on all French pages.
- New tests (`tests/i18n.spec.js`):
  - hreflang links point both ways and every alternate page is served;
  - the language menu, both directions;
  - French search, estimator, planner and consent banner;
  - every text the scripts use has a French translation.
- Visual checks of French pages on desktop and Pixel 7:
  - homepage and estimator;
  - menus;
  - a guide;
  - essentials;
  - the pocket guide;
  - planner, search and footer.

### Needs the owner
- **Proofreading:** the French text was translated by Claude (AI) from the English pages, keeping every fact as it is. A French speaker should read it before you promote the French version.
- **Spanish:** comes next, built the same way.

## 12. Update: Google Analytics 4 (December 2026)

**Branch:** `claude/ga4`.

- The site now loads Google Analytics 4 directly, with the Measurement ID **G-2FFHK3VT14** supplied by the owner. It loads only after a visitor accepts the banner, as before, with advertising storage denied.
- The Tag Manager container GTM-PZMXH7X6 is no longer loaded, so nothing has to be set up or published in Tag Manager. This replaces the owner item in section 10.
- The privacy notice (English and French) now says "the site loads Google Analytics 4" instead of naming Tag Manager.
- Google's automatic "tag detected" check cannot see the tag, because nothing loads before consent. Check in **Realtime** instead: open the site, accept the banner, and the visit appears within a minute. See `docs/INDEXING-AND-ANALYTICS.md`.

## 13. Update: no cookie banner (December 2026)

**Branch:** `claude/no-consent-banner`.

- At the owner's request the consent banner is gone. Google Analytics 4 (G-2FFHK3VT14) now loads on every page view, in English and French, with advertising storage still denied. The footer "Cookie settings" button and its code and styles were removed.
- The privacy notice (English and French) and the About page now say that analytics is on, with no banner, and how to opt out (Google's opt-out browser add-on, tracking protection or a content blocker, or blocking cookies).
- Automated browsers (`navigator.webdriver`) do not load the tag, so tests and `npm run test:live` never add fake visits.
- **Legal risk, for the owner:** without prior consent, analytics cookies are normally not allowed for visitors in the EU and UK (ePrivacy and GDPR). The site has French and Spanish visitors. The earlier banner version is in pull request 7 if it is needed again.
- Tests: the banner tests were replaced by tests that Google Analytics loads once per page with advertising denied, that no banner or cookie link exists, that automated browsers send nothing, and that the privacy notice matches what the code does.

## 14. Update: Spanish version (December 2026)

**Branch:** `claude/spanish`.

| Area | Change |
|---|---|
| Spanish pages | `es/`: the same 23 pages as French (every page except the photo gallery and the 404 page), generated from the English pages by `npm run sync` with the catalogues in `i18n/es/`. All Spanish pages are fully translated (`npm run i18n:missing -- es` finds nothing). Informal "tú", Spanish place names where they are usual (Fez, Mequinez, Tánger, el Sáhara) and Spanish quotation marks. Links to the English-only gallery say "(en inglés)". |
| Language menu | Now lists English, Français and Español. On the English-only gallery it offers "Español (inicio)". |
| SEO | Every page's `hreflang` links now include `es`; Spanish pages have `lang="es"`, `og:locale` es_ES, Spanish titles (60 characters or fewer) and descriptions (120 to 160 characters) and translated JSON-LD. The 22 indexable Spanish pages are in `sitemap.xml`, and `llms.txt` lists the main ones. |
| Scripts | Estimator, planner and search text in Spanish (`assets/js/i18n.js`), with Spanish number formats. Search uses `search-index.es.json`, Spanish stop words and Spanish aliases ("urgencias", "enchufe", "tajín", "Mequinez" also finds "Meknes"). |
| Fixes found on the way | The English and French privacy pages' meta descriptions still said that Google Analytics ran only if you accepted it; they now match the no-banner notice. |

### Testing
- `npm test`: layout, all three search indexes, html-validate on English, French and Spanish pages, unit tests, and Playwright on desktop and Pixel 7. Every existing check (axe, links, SEO, console errors, photos) also runs on the Spanish pages.
- New tests (`tests/i18n.spec.js`): the language menu to Spanish and on to French, the gallery's "Español (inicio)", Spanish search (including a popular-search link and the English spelling "meknes"), the estimator with Spanish numbers, the planner and the privacy notice. The analytics tests also cover a Spanish page.
- Every Spanish page was checked every 5 px from 320 to 1500 px (no sideways scrolling, overlap or wrapped menu labels), plus visual checks on desktop and Pixel 7 (homepage, a guide, getting around, planner, language menu).

### Needs the owner
- **Proofreading:** the Spanish text was translated by Claude (AI) from the English pages, keeping every fact as it is. A Spanish speaker should read it before you promote the Spanish version, as for the French one.

## 15. Update: route finder and Google Maps place links (December 2026)

**Branch:** `claude/route-finder`. The goal is to let visitors decide, not only read: "Which train do I take from Casablanca to Marrakech?" and "Can I visit Chefchaouen without a car?" now have direct answers.

| Area | Change |
|---|---|
| Route finder (`routes.html`, new) | Pick "from" and "to" among 13 places (the big cities, Casablanca airport, Chefchaouen, Essaouira, Agadir, Ouarzazate, Imlil, Merzouga). You get the best option, where to board, a "car needed?" verdict (no car needed / possible without a car / easiest with a tour or driver), notes and a Google Maps road-directions link. 15 written answers cover 23 popular pairs; any other pair shows a rail-network note or the two places' "how to get there" cards. The choice is kept in the address (`?from=fes&to=chefchaouen`) so it can be shared, and the guides link to it. Without JavaScript, every answer is still on the page. FAQ and WebApplication JSON-LD. |
| No invented data | No timetables, fares or journey times except sourced ones (Al Boraq Tangier–Casablanca about 2 h 10; Aérobus fare at launch). Google Maps computes road distance and time live. Every answer points to the ONCF website for current times. |
| Guides | Each guide has a "Find places on Google Maps" list (riads, hotels, restaurants, cafés, museums, gardens; desert camps in Merzouga, guesthouses in Imlil) with a tip on filtering: rating 4.5 and up, hundreds of reviews, newest reviews first. We do not choose or rank places. Each guide also links to the route finder for that place; Chefchaouen gets a direct "without a car?" answer. |
| Links in | Getting around (top note and comparison table), trip planner, homepage, footer, sitemap (en, fr, es), `llms.txt`, search aliases (route, car, trajet, ruta). |
| Languages | French and Spanish translations of all new text. |

### Testing
- Full `npm test`: layout, search indexes, html-validate, unit tests and Playwright (259 passed, 13 skipped on purpose, 0 failed) on desktop and Pixel 7, including axe, links, SEO lengths and console errors on the new page in three languages.
- New tests (`tests/tools.spec.js`): a listed route in both directions and with the swap button, a card covering several pairs, no duplicate ids, the rail-network and mixed fallbacks with the Google Maps URL, same place, unknown ids in the address, the link from the Chefchaouen guide, data consistency (every pair uses known places, no pair listed twice), French, and the Google Maps place links.
- Width sweep every 5 px from 320 to 1500 px on the route finder (en, fr, es) and changed guides: 0 problems.

### Not done, and why
- **Ratings filter (4.5+, 500+ reviews, recent reviews):** needs a Google Maps API key and Google's terms forbid storing ratings in the page, so the free links leave filtering to Google Maps. A live, filtered list is possible later with a new, restricted key.
- **Coach company websites:** only ONCF's website could be verified, so CTM and Supratours are named without links.

## 16. Update: beach and ski guides, souks, grand taxis (December 2026)

**Branch:** `claude/coast-guides`.

| Area | Change |
|---|---|
| New guides | Agadir & Taghazout (beaches, Kasbah of Agadir Oufella, Souk El Had, Taghazout surf, beaches north of Agadir with distances, Imsouane, Souss-Massa, Paradise Valley); Dakhla (lagoon, kitesurfing, Asmaa hot spring, oysters, birds; described as the capital of the Dakhla-Oued Ed-Dahab region in Morocco's Southern Provinces); Al Hoceima (Quemado, Asfiha, Tala Youssef, Cala Iris, Torres de Alcalá, the national park); Skiing in Morocco (Oukaïmeden, Michlifen, Ifrane, cedar forests). Same template as the other guides: FAQ, Google Maps place links, route-finder link, planner link, JSON-LD. |
| Existing guides | Tangier: a souks section (Grand Socco / Souk Barra, Petit Socco / Souk Dakhel, medina crafts) and a beaches section (city beach of more than 7 km towards Cap Malabata, Sidi Kacem photo). Marrakech: a "Shopping in the souks" section (18 souks, 40,000 craft workers, Ensemble Artisanal). Fes: "The souks of Fes" (souk streets from the gates to the Qarawiyyin, Place Seffarine coppersmiths, Chouara tannery). Meknes: a Place el-Hedim card. Each links to the bargaining words in the pocket guide. |
| Getting around and pocket guide | Grand taxis: shared, more or less fixed routes, leave when full with up to six passengers, pay per seat or for the whole car, limited luggage space. Taxis waiting at hotels, airports and stations may ask more: meter or agree the fare first. Night fares about 50% higher after 9 pm where meters are used. Coach tickets: at the station, on company websites or on platforms such as Markoub (markoub.ma); check that the confirmation arrives. Supratours named as the ONCF group's coach company. |
| Route finder | Four new places (Al Hoceima, Dakhla, Ifrane and Michlifen, Oukaïmeden) and four new answers; Agadir now links to its guide. |
| Wiring | Planner (4 new stops, fr/es names and hints), destinations hub (4 cards, updated lead and description), footer, "More destination guides" in every guide, sitemap (en, fr, es), `llms.txt`, search aliases (beach, surf, kitesurf, ski, snow, souk, Alhucemas, Dajla), `data/top-places.config.json`, test page list. |
| Photos | 17 new photos from Wikimedia Commons, credited in the gallery (author, licence, file link). |
| Languages | French and Spanish translations of all new text. |

### Sources and limits
- Facts come from Wikipedia (English and French) articles on each place, checked December 2026; beach safety from UK government travel advice. Statements we could not source (for example "Africa's best-known ski area", luggage rules for grand taxis) were removed or written as advice.
- Markoub's website could not be opened from our checking environment; it is named as an example, without a link, and readers are told to check that their ticket confirmation arrives.
- No prices, timetables or opening hours were added.

## 17. Check of an outside "Digital & SEO Audit" (December 2026)

An outside audit rated the site 3.5/10. Each claim was checked on the live site:

- **Tour operator, OTA listings, Viator/TripAdvisor reviews, hotel pickups:** not this site. It is
  an independent travel guide, not a tour company, so no TravelAgency schema, reviews or discounts were
  added (they would be false).
- **Crawlability:** fine. No `noindex`, robots.txt allows everything and names the sitemap (82
  URLs, all 200), canonical and hreflang tags are on every page, and `www` redirects to the apex
  domain over https.
- **Indexing:** cannot be measured from here. IndexNow (Bing, Yandex and others) received all 82
  URLs after the last deploy (HTTP 200). For Google, the owner's Search Console verification
  record was added to DNS on 13 December 2026 and the sitemap was submitted.
- **Brand name:** the homepage WebSite data gives the domain as an alternate name, and a
  publisher Organization with the public support address. (It also gave "Go Discover Morocco"
  until section 18, which removed it: that is a tour operator's name.)
- **HTTP to HTTPS:** plain http was served without a redirect. The owner ticked "Enforce HTTPS"
  on 13 December 2026; http addresses now answer 301 to https.
- **Lighthouse** (mobile, local copy, 10 pages in en/fr/es): accessibility, best practices and
  SEO 100 on every page; performance 87–99. Re-encoding the heaviest photos saved under 5%, so they
  were left as they are.


## 18. Trust, depth and consent (December 2026)

Response to an outside review (brand collision, thin landmark details, anonymous About page,
GDPR, hotlinked photos).

- **One identity.** "Discover Morocco" with the tagline *Independent travel guide* in the header
  (fr/es too) and "We are not an official tourism authority" in the footer (updated on 19 December 2026). The homepage WebSite data no longer lists
  "Go Discover Morocco" (a tour operator's name) as an alternate name. The domain is unchanged.
- **Marrakech sights.** Seven sights with location, Google Maps link, time to allow, best time,
  nearby sights, mistakes to avoid and access. Majorelle Garden prices, hours, online-only tickets
  and wheelchair access come from jardinmajorelle.com, and the YSL Museum hours from
  museeyslmarrakech.com, checked 13 December 2026. The culture ministry (mjcs.gov.ma) publishes no
  monument prices or hours online, so none are printed for Bahia, El Badi, the Saadian Tombs or
  Ben Youssef: the page says so. History, reopening dates and visitor figures come from Wikipedia;
  distances are straight-line, from Wikipedia coordinates.
- **About page.** No longer "English-language". New "How we check facts" policy: official sources
  first, no guessing, no paid rankings, licensed photos, same facts in three languages, a Moroccan
  perspective. No personal author name (the owner's choice).
- **Consent.** Banner for visitors in European time zones, footer *Cookie settings* for everyone;
  see INDEXING-AND-ANALYTICS.md. Privacy notice updated in three languages.
- **Photos.** The two Unsplash photos are gone: the home page now uses the site's own credited
  photos (Bahia Palace ceiling, Menara Gardens, tajine pots), so no image loads from another server
  and `images.unsplash.com` is out of the CSP. The Unsplash photographers could not be identified
  (unsplash.com blocks automated lookups), so the photos were replaced rather than self-hosted
  without credit.
- **Not done:** fees and hours for the ministry-run monuments (no official source online); the same
  depth for the other city guides; ads.txt (no ads).

## 19. Planner: a real day-by-day plan (December 2026)

Feedback: a printed one-stop plan (3 nights in Marrakech) showed only the form, "Nights 1–3: Marrakech"
and a Google Maps link that merely searched for the city. That is not a plan.

- **Day-by-day itinerary.** The planner now builds "4. Your day-by-day itinerary": arrival, full days,
  travel days and departure. It reads the sights from the guide pages themselves (the grid marked
  `data-plan-sights`), in the page's language, with the guide's own "Time to allow" and "Tickets and hours"
  lines, so it never says more than the guides do.
- **Days follow the guides, or say they cannot.** Where a guide says how to group its sights (Marrakech:
  palaces south of the square one morning, souks and Ben Youssef one afternoon, Majorelle with a booked
  slot, evenings at Jemaa el-Fnaa), the days follow it, with a Google Maps **walking route** for each part
  of the day. Elsewhere the day says "choose from the sights listed below; our guide does not split them by day".
- **Transfers.** Travel days quote the matching route-finder card (best option, where you board, ONCF link)
  plus a road route link; pairs the route finder does not cover say so.
- **Google Maps.** The "Open route" button only appears with two or more stops; a single place is not a route.
- **Print.** The form, page header and status are hidden; the printout starts with "My Morocco trip · 3 nights ·
  2 travellers · Budget", then the budget, the days and what to see at each stop.
- **Guides.** Place-like sight cards in 13 guides gained an "Open in Google Maps" search link (generic cards such
  as "Beach and wind" or "Artisan quarters" did not), translated into French and Spanish.

## 20. National museums: official hours and prices (December 2026)

- New "National museums: hours and tickets" tables in the Marrakech, Fes, Rabat, Tangier, Meknes and Agadir guides
  (17 museums), from each museum's page on the National Museums Foundation site (fnm.ma), checked 13 December 2026.
  Each row links to the official page and to Google Maps, gives the opening days and the published prices in MAD.
- Where the foundation publishes no price (Museum of Moroccan Jewish Culture, Fes: "prices to come"), the table says so.
- Dates come from the same pages: Dar Si Said reopened 30 November 2026; Al Batha February 2025; Oudayas museum opened
  9 January 2023; Dar Jamaï reopened March 2022; Museum of the Reconstruction of Agadir opened 27 February 2025;
  Museum of Moroccan Football opened March 2024.
- Meknes: the Dar Jamaï card now describes the National Museum of Music (it no longer was a general museum of objects).
- Football page: a "For visitors" note on the Museum of Moroccan Football (weekends only).
- French names follow the foundation's official names; all text is in English, French and Spanish.

## 21. Day plans for Fes and Rabat (December 2026)

- The Fes and Rabat guides gain a "How to group the sights" note, like Marrakech. Distances are calculated from the
  coordinates in the Wikipedia articles listed in each Sources line (checked 13 December 2026); the Mellah's location
  (Fes el-Jdid, the Royal Palace district) is from the article on the Mellah of Fez.
- The planner follows those notes:
  - **Fes:** a medina day on foot (Bou Inania to the Al Quaraouiyine area, then Place Seffarine, the Chouara Tannery
    and the artisan quarters), then a museum day (Al Batha; the Museum of Moroccan Jewish Culture in the Mellah).
  - **Rabat:** the Kasbah of the Udayas and the medina in the morning; the Hassan Tower, the Mausoleum of Mohammed V
    and the Chellah in the afternoon; then the city-centre museums and Salé by tram.
- The planner now also reads places marked `data-plan-place` outside the sights grid: rows of the national museums
  tables (with their opening days and prices) and the places in the Fes souks section.

## 22. Day plans for Tangier and Meknes (December 2026)

- Tangier and Meknes guides gain a "How to group the sights" note; distances come from Wikipedia coordinates cited in
  each Sources line (checked 13 December 2026). The Kasbah Palace article also confirms it houses both Kasbah museums.
- **Tangier:** Grand Socco → Dar Niaba → Petit Socco → American Legation in the morning, the Kasbah and its two museums
  in the afternoon; then Cap Spartel and the Caves of Hercules by road (or Asilah), and Villa Harris.
- **Meknes:** the monuments within about 300 m of Bab Mansour in the morning, Heri es-Souani in the afternoon, then
  Volubilis and Moulay Idriss Zerhoun as the guide's half day.
- Blocks reached by road (Cap Spartel, Volubilis) get no walking route (`walk: false`).
