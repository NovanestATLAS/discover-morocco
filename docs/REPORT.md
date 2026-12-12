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
- **Privacy notice** describing exactly what the code does (no cookies, analytics or trackers; the planner's local storage; GitHub and Unsplash as third parties).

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
| High | **Photos** for Chefchaouen, Fes, Merzouga and Essaouira | Needs original or properly licensed photos of the actual places. Add them as `<img>` inside the existing cards (CSS supports it) and list them in `tests/site.js`. |
| High | **Contact address** for corrections and privacy questions | Not invented. Add it to `about.html` and `privacy.html`. |
| High | **Budget ranges** (250–400 / 500–850 / 950–1,600 MAD pp/day) have no source | Inherited from the first version. Verify against current sources or replace in `assets/js/budget.js`. |
| Medium | Privacy notice doesn't name a data controller | Required by GDPR/UK GDPR if you target EU/UK visitors; needs your legal identity. |
| Medium | Search Console not set up | Needs your Google account: add the `godiscovermorocco.com` property and submit the sitemap. (The earlier robots.txt problem is solved: the site now has its own domain, so its `robots.txt` is at the root.) |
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
- [ ] Add verified photos, contact address, budget sources, privacy controller.

**Domain move (done after the audit)**
- [x] Moved to `https://godiscovermorocco.com/`. GitHub Pages redirects the old `https://novanest-atlas.net/discover-morocco/` URLs to the new domain automatically.
