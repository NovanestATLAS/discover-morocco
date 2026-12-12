# Discover Morocco — Technical Audit (pre-change baseline)

**Audit date:** 2026-12-12
**Audited commit:** `65a663e` (`main`)
**Live URL:** https://novanest-atlas.net/discover-morocco/ (GitHub Pages; custom domain configured on the account's user site)
**Method:** full read of all 12 files; live-site HTTP checks; local browser testing with Playwright (Chromium) at 1440×900 and 390×844; axe-core WCAG 2.1 A/AA scan; html-validate; Lighthouse 13 (lab, simulated throttling); manual visual review of every image.

Every finding below was observed directly. Nothing is marked as broken or working without a test.

---

## 1. Architecture summary

| Aspect | Finding |
|---|---|
| Stack | Hand-written static HTML. No build step, no package manager, no tests, no CI. |
| Pages | `index.html`, 5 destination guides, `itineraries.html`, `moroccan-food.html`, `travel-tips.html`, `about.html`, `robots.txt`. |
| Styling | All CSS is inline in each page. The homepage has its own design (Playfair Display + DM Sans, sticky white header). The other 9 pages share a *different*, copy-pasted stylesheet (Georgia headings, green bar nav). |
| JavaScript | One inline script on the homepage: mobile menu toggle, footer year, budget estimator. |
| Hosting | GitHub Pages from `main` / root. Live files are byte-identical to `main` (verified by checksum). |
| Third parties | Google Fonts (CSS + font files), Unsplash image CDN (9 hot-linked photos), Google Maps search links. |
| History | 14 commits, all made on 2026-12-11; each page added as a single commit. |

---

## 2. Confirmed defects (P0 — broken on the live site)

### 2.1 Navigation is completely broken on 4 of 10 pages
`itineraries.html`, `moroccan-food.html`, `travel-tips.html`, `about.html` use the destination-page nav (paths written for a sub-folder) while living at the root.

| Link | Resolves to (live) | Result |
|---|---|---|
| Logo / Home (`../index.html`) | `https://novanest-atlas.net/index.html` | **Loads a different website** (Novanest ATLAS Android apps) |
| Cities (`marrakech.html`) | `/discover-morocco/marrakech.html` | 404 |
| Itineraries (`../itineraries.html`) | `/itineraries.html` | 404 |
| Food (`../moroccan-food.html`) | `/moroccan-food.html` | 404 |
| Travel tips (`../travel-tips.html`) | `/travel-tips.html` | 404 |

Visitors landing on these pages (e.g. from search) cannot navigate anywhere within the site.

### 2.2 Images: one broken, five show the wrong subject
Each photo was downloaded and inspected. Embedded IPTC metadata was read where available.

| Used for | Alt text claims | What the photo actually shows | Verdict |
|---|---|---|---|
| Hero + Marrakech card | "Marrakech medina rooftops" | A zellij-tiled wall fountain. Only metadata: keyword "MSC Orchestra 2014" (a cruise ship). Location unverifiable. | Mislabelled, location unknown |
| Chefchaouen card | "Blue streets of Chefchaouen" | Earthen kasbah above a palm oasis. IPTC: *Morocco, Tamnougalt, oasis* (photographer Sergey Pesterev). | Real Morocco, **wrong city** |
| Merzouga card | "Sahara sand dunes" | Acacia tree on a grass savanna at sunset (East-African style). | **Wrong subject** |
| Fes card | "Historic Fes architecture" | — | **HTTP 404, broken image on live homepage** |
| Essaouira card | "Morocco Atlantic coast" | **Tanah Lot temple, Bali, Indonesia** | **Wrong country** |
| "Atlas to Sahara" band | (CSS background) | Alpine conifer forest and snowy peaks (Rockies/Alps style) | **Wrong subject** |
| Culture: "At the table" | "Traditional Moroccan tagine" | Vegetable couscous with caramelised onions | Mislabelled dish |
| Culture: Darija/crafts | "Moroccan traditional crafts" | A crowded conference hall with a projector screen | **Wrong subject** |
| Marrakech section | "Marrakech Koutoubia" | Koutoubia minaret with the snow-capped High Atlas | Correct |

For a travel guide, showing Bali as Essaouira is a credibility and consumer-trust problem, not a cosmetic one.

### 2.3 Contradictory itinerary content
The homepage route cards and `itineraries.html` describe different routes for the same trip lengths:

| Length | Homepage card | itineraries.html |
|---|---|---|
| 7 days | "Imperial cities & coast: Marrakech, Casablanca, Rabat and Fes" | Marrakech, Atlas foothills and Essaouira |
| 10 days | "Atlas to Sahara" | Imperial cities and the north |
| 14 days | "Blue towns, medinas, mountains and ocean" | Cities and the Sahara |

The homepage cards are also not links. The "POPULAR" label on the 7-day card has no supporting data.

---

## 3. SEO

| Item | Status |
|---|---|
| `<title>` / meta description | Present on all pages. `travel-tips.html` title is 79 chars (truncated in results). |
| Canonical URLs | **Missing on all pages.** |
| Open Graph / Twitter cards | Only the homepage has partial OG (no `og:url`, `og:type`, `og:site_name`); its `og:image` is the unverified fountain photo. Subpages have none. |
| Structured data | **None.** |
| Sitemap | **None.** `/discover-morocco/sitemap.xml` → 404. The host-root sitemap (owned by the separate user-site repo) lists only the apps pages, no Discover Morocco URLs. |
| robots.txt | The repo's `robots.txt` is served at `/discover-morocco/robots.txt`, which **crawlers ignore** (robots.txt is only read at the host root). The root robots.txt allows everything, so crawling is not blocked. |
| Favicon | **Missing** → 404 on every page view. |
| 404 page | Generic GitHub Pages 404 with no way back into the site. |
| Internal linking | Destination guides are only reachable from homepage cards; no hub page; "Cities" nav item goes to Marrakech only; no breadcrumbs. |
| Lighthouse SEO score | 100 — misleading, as it does not test for the issues above. |

---

## 4. Performance (Lighthouse lab data, homepage, before changes)

| Metric | Mobile (simulated 4G) | Desktop |
|---|---|---|
| Performance score | **75** | 93 |
| Largest Contentful Paint | **9.8 s** | 1.8 s |
| CLS | 0.001 | 0.005 |
| Total page weight | **2,284 KiB** | 2,285 KiB |

Causes found:
- Hero is a CSS background at `w=2200&q=90` → **916 KB** (AVIF). Being a CSS background, it is discovered late and cannot use `srcset`.
- The same photo is downloaded a second time for the Marrakech card (`w=1100`, 343 KB).
- The band background is 432 KB.
- No `loading="lazy"`, no `width`/`height`, no `srcset` on any of the 8 `<img>` elements.
- Render-blocking Google Fonts stylesheet (two families, 8 weights requested).
- CSS duplicated inline in every page (no caching across pages).

---

## 5. Accessibility (axe-core WCAG 2.1 AA + manual)

- **47 serious colour-contrast failures** on the homepage (rust `#c56d4c` text on white/sand, light-grey copy on sand, eyebrow labels).
- **71 text elements under 12 px** on the homepage (nav 11 px, tagline 8 px, copyright 9 px, card copy 11 px).
- Mobile menu button has no `aria-expanded`/`aria-controls`; Escape does not close it (tested).
- No skip link (first Tab stop is the logo, tested).
- Subpages have no `<nav>`/`<footer>` landmarks (nav and footer are `<div>`s).
- Arabic Darija text lacks `lang="ar"` / `dir="rtl"`.
- Stray U+3000 (ideographic space) characters in homepage nav and footer create an odd visible gap.
- No `prefers-reduced-motion` handling (smooth scroll, image zoom on hover).
- Homepage destination cards: only a small 11 px link is clickable, not the card.

---

## 6. Security & external integrations

- No Content-Security-Policy (GitHub Pages cannot set headers; a `<meta>` CSP is possible).
- 4 Google Maps links use `target="_blank"` without `rel="noopener"`.
- Third-party requests on every page view: Google Fonts (shares visitor IP with Google — a known GDPR concern in the EU) and Unsplash.
- No forms, no user data, no cookies, no analytics — attack surface is minimal.
- Budget estimator writes to `innerHTML` (values are numeric constants, so not exploitable, but `textContent` is safer).
- HTTPS works (valid certificate). Plain-HTTP behaviour could not be tested from this environment; "Enforce HTTPS" should be confirmed in the user-site repository's Pages settings.

---

## 7. Functional testing (baseline)

| Feature | Test | Result |
|---|---|---|
| Budget estimator | All 60 input combinations vs. expected arithmetic | **Pass** (0 mismatches) |
| Budget estimator | Updates when inputs change | No — only on button click |
| Budget estimator | Source of daily ranges (250–400 / 500–850 / 950–1,600 MAD pp/day) | **No source documented.** Treat as unverified assumptions. |
| Mobile menu | Opens on tap, closes on link tap | Pass |
| Mobile menu | `aria-expanded`, Escape to close | Fail |
| Itinerary planning | — | No interactive tool exists; static text only, contradicted by homepage (2.3) |
| Maps | Google Maps search links | Open correctly formed `maps/search/?api=1` URLs (link format verified; Google not loaded from this environment) |
| Internal links | Crawl of every internal link + anchor | **10 broken** (section 2.1) |
| Console errors | All pages, desktop + mobile | None |
| Horizontal overflow | All pages at 390 px | None |
| HTML validation | html-validate recommended | 17 issues (raw `&` in text, `<button>` without `type`, lowercase doctype, long title) |

---

## 8. Content integrity

- No contact method exists although the site is publicly live (About page says one "will be added before the public launch").
- No privacy notice, although third-party requests occur on every page view.
- Destination text reviewed for factual claims: no prices, opening hours or business details are stated; venue advice defers to official sources. The only numbers are the unsourced budget ranges and suggested stay lengths.
- "ALSO EXPLORE: Rabat · Casablanca …" lists places with no pages or links.

---

## 9. Prioritized implementation plan

Principles: keep the site static and deployable from `main` with no build step; preserve all working features and the homepage's design language; add **no** new prices, opening hours, schedules or business details.

**Stage 1 — Correctness (P0)**
1. Fix navigation on all pages; one consistent header/footer everywhere; add a destinations hub page.
2. Remove wrong/broken photos; use only verified images with accurate alt text; use designed (non-photo) panels where no verified photo exists.
3. Align homepage route cards with `itineraries.html` and link them; remove unsupported "POPULAR".
4. Favicon; project 404 page with working links.

**Stage 2 — Accessibility, performance, SEO, security (P1)**
5. One shared stylesheet; minimum 12 px text (body ≥15 px); contrast-safe colour tokens; skip link; landmarks; menu ARIA + Escape; focus styles; reduced motion; `lang="ar"`.
6. Self-host fonts (OFL licensed); responsive `srcset` images, preloaded hero, lazy-loading, explicit dimensions.
7. Canonical URLs, Open Graph/Twitter tags, JSON-LD (WebSite, TouristDestination, BreadcrumbList), `sitemap.xml`, breadcrumbs.
8. Meta CSP, `rel="noopener"`, no inline scripts/styles, `.nojekyll`.

**Stage 3 — Functionality (P2)**
9. Budget estimator: live updates, accessible output, clearly labelled assumptions, and a "custom daily budget" option so travellers can use their own figures.
10. Route builder for itinerary planning, using only the stay lengths already published in the guides; Google Maps directions link; shareable URL; print view.
11. Short privacy notice describing exactly what the code does.

**Stage 4 — Quality gates**
12. Automated tests (Playwright functional + axe + link crawl + HTML validation) runnable with `npm test`; GitHub Actions CI.
13. Final verification, report of remaining limitations, deployment checklist.

Items requiring the owner (cannot be done without inventing information): verified destination photos, a contact address, sourcing or confirming the budget ranges, the privacy controller's identity, and Search Console verification.
