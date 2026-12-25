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

### Enforce HTTPS on GitHub Pages

Keep **Settings → Pages → Enforce HTTPS** ticked. It was switched on on 13 December 2026; since
then `http://godiscovermorocco.com/` and every other http address answer 301 to the https page.

### Google Search Console

1. Go to <https://search.google.com/search-console> → Add property → **Domain** →
   `godiscovermorocco.com`.
2. Google shows a TXT record (`google-site-verification=…`). Add it in Spaceship under Domains →
   godiscovermorocco.com → DNS. Keep the existing MX, SPF and GitHub Pages records.
3. Click Verify, then go to Sitemaps → submit `https://godiscovermorocco.com/sitemap.xml`.

### Bing Webmaster Tools

At <https://www.bing.com/webmasters>, choose **Import from Google Search Console** (quickest after
the step above), or verify with a DNS record. Then submit the same sitemap.

## Google Analytics (consent banner for every visitor)

The site loads **Google Analytics 4** directly, with the Measurement ID **G-2FFHK3VT14** (set in `assets/js/site.js`). The Tag Manager container GTM-PZMXH7X6 is not loaded: nothing needs to be set up in Tag Manager.

**How it behaves for visitors** (`assets/js/analytics.js`)
- **Every visitor is asked first** (the owner's choice, 21 December 2026), wherever they are: a small banner asks *Accept analytics* or *Decline*. Nothing is loaded and no cookie is set before *Accept*; declining or ignoring the banner keeps analytics off. The time zone is no longer used: it does not show where someone lives.
- **Everyone can change their mind:** *Cookie settings* in the footer of every page reopens the banner. *Decline* removes the `_ga` cookies (and reloads the page if the tracker was already running). The answer is kept in localStorage as `dm-analytics-consent`.
- **Advertising stays off:** consent mode is sent first: analytics storage granted; advertising storage, ad user data and ad personalisation denied.
- **Automated browsers send nothing:** the tag never loads when `navigator.webdriver` is true, so the test suite (also `npm run test:live`) and well-behaved bots never add fake visits. `playwright.config.js` starts each test with the question answered "no" so the banner does not cover pages; `tests/analytics.spec.js` and `tests/affiliates.spec.js` start from an empty browser or an accepted choice where they need to.
- **Google's tag check:** "Your Google tag wasn't detected" can appear because Google's checker never clicks *Accept*. Use Realtime, below, instead.
- **Ads later:** AdSense in the EEA and UK needs a Google-certified consent platform (CMP) and an `ads.txt` file. Neither exists, because the site shows no ads.

**Content-Security-Policy** (`partials/head.html`) allows only Google's analytics hosts:
- `script-src https://*.googletagmanager.com`;
- `img-src` and `connect-src`: `https://*.google-analytics.com`, `https://*.analytics.google.com` and `https://*.googletagmanager.com`.
- `connect-src` also allows `https://api.web3forms.com` and `https://7112c958.sibforms.com` (the route guide sign-up: Web3Forms notice and Brevo welcome email).

### If you switch back to Tag Manager

Set `ANALYTICS_ID` back to `GTM-PZMXH7X6`. Then the container must hold the GA4 tag instead of the site, so never load both: every visit would count twice. The container must contain:

- **One Google tag (GA4)** with your `G-…` Measurement ID, firing on all pages (trigger: *Initialization – All Pages*). Publish the container after adding it.
- **No Custom HTML tags or Custom JavaScript variables.** The CSP blocks inline and eval'd code, so they will not run. This is deliberate: anything in the container runs on every page.
- **No advertising tags** (Google Ads, Meta pixel…). The privacy notice promises analytics only, and consent mode denies advertising storage anyway.
- **Recommended Google Analytics settings:**
  - Admin → Data retention → **2 months**.
  - Leave **Google signals** off.

### Checking that data arrives

Google's automatic check ("Your Google tag wasn't detected") may still not report the tag: it can lag by a day or more, and it may use an automated browser, which the site skips on purpose. Trust Realtime, below, rather than that check.

After the site is deployed:
1. Open the site in an ordinary browser window (not a test or automation tool) and click *Accept analytics*. Ad blockers hide the tag, so use a private window with extensions off.
2. In Google Analytics → Reports → **Realtime**, the visit should appear within a minute or so.

Tag Assistant's preview mode may not connect, because the CSP does not allow its debugging scripts. Use Realtime or DebugView instead.

### Changing the ID or turning analytics off

- **Another ID:** set `ANALYTICS_ID` in `assets/js/site.js` to a `G-…` ID (GA4 directly) or a `GTM-…` container.
- **Off:** set it to `''` (no tag, no banner). Then also revert the privacy notice and About text, and the CSP hosts.

In all cases, update the `site.js uses the GA4 Measurement ID` test, then run `npm run sync` and `npm test`.
