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

On 13 December 2026, `http://godiscovermorocco.com/` still answered over plain http (status 200)
instead of redirecting to https. The certificate works for both the apex domain and `www`, so the
fix is one tick: GitHub → the repository → **Settings → Pages → Enforce HTTPS**. Until then,
`assets/js/site.js` moves visitors on http to the same page over https (tested in
`tests/seo.spec.js`), and every page's canonical tag already names the https address.

### Google Search Console

1. Go to <https://search.google.com/search-console> → Add property → **Domain** →
   `godiscovermorocco.com`.
2. Google shows a TXT record (`google-site-verification=…`). Add it in Spaceship under Domains →
   godiscovermorocco.com → DNS. Keep the existing MX, SPF and GitHub Pages records.
3. Click Verify, then go to Sitemaps → submit `https://godiscovermorocco.com/sitemap.xml`.

### Bing Webmaster Tools

At <https://www.bing.com/webmasters>, choose **Import from Google Search Console** (quickest after
the step above), or verify with a DNS record. Then submit the same sitemap.

## Google Analytics (always on, no consent banner)

The site loads **Google Analytics 4** directly, with the Measurement ID **G-2FFHK3VT14** (set in `assets/js/site.js`). The Tag Manager container GTM-PZMXH7X6 is not loaded: nothing needs to be set up in Tag Manager.

**How it behaves for visitors**
- **No banner, no choice:** Google Analytics loads on every page view, in every language. This was the owner's decision. The privacy notice (`privacy.html` and `fr/privacy.html`) and the About page say so, and explain how to opt out (Google's opt-out browser add-on, tracking protection or a content blocker, or blocking cookies).
- **Advertising stays off:** `assets/js/analytics.js` sends Google's consent mode signal first: analytics storage granted; advertising storage, ad user data and ad personalisation denied.
- **Automated browsers send nothing:** the script does not load when `navigator.webdriver` is true, so the test suite (also `npm run test:live` against the live site) and well-behaved bots never add fake visits.
- **Legal note:** in the EU and UK, analytics cookies normally need the visitor's consent before they are set (ePrivacy rules and the GDPR), and the site has French and Spanish visitors. Running without a banner is a legal risk that rests with the site owner. The previous behaviour (a banner, and nothing loaded until Accept) is in the Git history, in pull request 7, if you want it back.

**Content-Security-Policy** (`partials/head.html`) allows only Google's analytics hosts:
- `script-src https://*.googletagmanager.com`;
- `img-src` and `connect-src`: `https://*.google-analytics.com`, `https://*.analytics.google.com` and `https://*.googletagmanager.com`.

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
1. Open the site in an ordinary browser window (not a test or automation tool). Ad blockers hide the tag, so use a private window with extensions off.
2. In Google Analytics → Reports → **Realtime**, the visit should appear within a minute or so.

Tag Assistant's preview mode may not connect, because the CSP does not allow its debugging scripts. Use Realtime or DebugView instead.

### Changing the ID or turning analytics off

- **Another ID:** set `ANALYTICS_ID` in `assets/js/site.js` to a `G-…` ID (GA4 directly) or a `GTM-…` container.
- **Off:** set it to `''`. Then also revert the privacy notice and About text, and the CSP hosts. To bring a consent banner back, restore `assets/js/analytics.js`, the footer button and the privacy wording from pull request 7.

In all cases, update the `site.js uses the GA4 Measurement ID` test, then run `npm run sync` and `npm test`.
