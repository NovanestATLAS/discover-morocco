# Search engines, indexing and analytics

## What is already automatic

- **Sitemap.** `sitemap.xml` lists every public page; `robots.txt` points to it. The search page and
  404 page are `noindex` and are left out on purpose.
- **IndexNow** (Bing, Yandex, Seznam, Naver and other engines that share submissions). After each
  push to `main` that changes pages, the **IndexNow** workflow:
  1. waits until GitHub Pages serves the new version;
  2. submits the changed URLs.

  The key file is `1b2afab852eecb3d40b172904c63c32f.txt` at the site root, and the key is also in
  `site.config.json`. To resubmit every page, go to Actions → IndexNow → Run workflow, with
  `all: true`. Google does not use IndexNow; it reads the sitemap.

## One-time steps for the owner

### Google Search Console

1. Go to <https://search.google.com/search-console> → Add property → **Domain** →
   `godiscovermorocco.com`.
2. Google shows a TXT record (`google-site-verification=…`). Add it in Spaceship under Domains →
   godiscovermorocco.com → DNS. Keep the existing MX, SPF and GitHub Pages records.
3. Click Verify, then go to Sitemaps → submit `https://godiscovermorocco.com/sitemap.xml`.

### Bing Webmaster Tools

At <https://www.bing.com/webmasters>, choose **Import from Google Search Console** (quickest after
the step above), or verify with a DNS record. Then submit the same sitemap.

## Google Analytics 4 (built, switched off)

The consent banner and loader are in `assets/js/analytics.js`. Until a Measurement ID is set,
nothing changes for visitors: no banner, no Google request, no cookie. The tests check this.

When the ID is set:
- A first visit shows a banner: "May we use Google Analytics cookies…", with **Accept analytics**,
  **Decline** and a link to the privacy notice.
- Nothing loads unless the visitor accepts. The choice is remembered in the browser.
- **Cookie settings** in the footer reopens the choice. Declining after accepting deletes the
  `_ga` cookies.

### To switch it on

1. In Google Analytics, create a GA4 property and a **Web** data stream for
   `https://godiscovermorocco.com`. Copy the Measurement ID (`G-…`).
2. Recommended Analytics settings:
   - Admin → Data retention → **2 months**.
   - Leave **Google signals** off.
3. In `assets/js/site.js`, set `const GA_ID = 'G-…';`.
4. In `partials/head.html`, widen the Content-Security-Policy:
   - `script-src 'self' https://*.googletagmanager.com`
   - `img-src` … `https://*.google-analytics.com https://*.googletagmanager.com`
   - `connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com`
5. In `privacy.html`, change the "no cookies, no analytics" wording (the lead paragraph, the meta
   description and `og:description`), and add a section on Google Analytics:
   - only after consent;
   - what it measures (pages viewed, approximate location, device type);
   - Google as processor, and retention;
   - how to change the choice (Cookie settings in the footer).
6. Update the test `site.js ships with an empty ID` in `tests/analytics.spec.js`. Then run
   `npm run sync` and `npm test`.
