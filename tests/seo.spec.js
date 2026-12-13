import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { ALL_PAGES, SITE, CONFIG, langOf } from './site.js';

test.describe('SEO metadata', () => {
  test.beforeEach(({ isMobile }) => test.skip(isMobile, 'markup checks run once'));

  test('each page has unique title/description, a correct canonical and social tags', async ({ page }) => {
    const titles = new Set(), descriptions = new Set();
    for (const p of ALL_PAGES) {
      await page.goto(p);
      const title = await page.title();
      const desc = await page.locator('meta[name="description"]').getAttribute('content');
      // Search results show about 60 characters of a title and 150-160 of a description.
      expect(title.length, `${p} title length`).toBeLessThanOrEqual(60);
      expect(desc.length, `${p} description length`).toBeGreaterThanOrEqual(120);
      expect(desc.length, `${p} description length`).toBeLessThanOrEqual(160);
      titles.add(title); descriptions.add(desc);
      await expect(page.locator('link[rel="canonical"]'), p).toHaveAttribute('href', SITE + p);
      await expect(page.locator('meta[property="og:url"]'), p).toHaveAttribute('content', SITE + p);
      for (const prop of ['og:title', 'og:description', 'og:image', 'og:type', 'og:site_name']) {
        expect(await page.locator(`meta[property="${prop}"]`).getAttribute('content'), `${p} ${prop}`).toBeTruthy();
      }
      await expect(page.locator('h1'), p).toHaveCount(1);
      const lang = langOf(p);
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      await expect(page.locator('meta[property="og:locale"]'), p).toHaveAttribute('content', lang === 'en' ? 'en_GB' : CONFIG.languages[lang].locale);
      // Structured data must be valid JSON with a schema.org context.
      for (const raw of await page.locator('script[type="application/ld+json"]').allTextContents()) {
        const data = JSON.parse(raw);
        expect(data['@context'], p).toBe('https://schema.org');
        for (const url of JSON.stringify(data).match(/https:\/\/[^"]+/g) || []) {
          if (url.startsWith('https://schema.org')) continue;
          // Photo licences and their source pages are the only external links allowed.
          if (/^https:\/\/(creativecommons\.org|commons\.wikimedia\.org)\//.test(url)) continue;
          expect(url.startsWith(SITE), `${p} JSON-LD URL ${url}`).toBe(true);
        }
      }
    }
    expect(titles.size).toBe(ALL_PAGES.length);
    expect(descriptions.size).toBe(ALL_PAGES.length);
  });

  test('sitemap lists exactly the public pages and every entry exists', async ({ request }) => {
    const xml = fs.readFileSync(new URL('../sitemap.xml', import.meta.url), 'utf8');
    const locs = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
    expect(locs.sort()).toEqual(ALL_PAGES.map((p) => SITE + p).sort());
    for (const loc of locs) expect((await request.get(loc.replace(SITE, ''))).status(), loc).toBe(200);
  });

  test('404 page is not indexable', async ({ page }) => {
    await page.goto('404.html');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  });

  test('favicons and social image are served', async ({ request }) => {
    for (const f of ['favicon.svg', 'favicon-32.png', 'apple-touch-icon.png', 'assets/img/og-default.png', 'robots.txt', 'sitemap.xml']) {
      expect((await request.get(f)).status(), f).toBe(200);
    }
  });
});

test.describe('HTTPS', () => {
  // GitHub Pages answers plain http until "Enforce HTTPS" is ticked; site.js then moves visitors
  // to https. The live domain is served here from the local copy, so no request leaves the machine.
  test('sends http visits on the live domain to the same page over https', async ({ page, baseURL }) => {
    const hits = [];
    await page.route(/^https?:\/\/(www\.)?godiscovermorocco\.com\//, async (route) => {
      const url = new URL(route.request().url());
      if (route.request().isNavigationRequest()) hits.push(`${url.protocol}//${url.host}`);
      const response = await route.fetch({ url: new URL(url.pathname.slice(1) + url.search, baseURL).href });
      await route.fulfill({ response });
    });
    await page.route(/googletagmanager\.com|google-analytics\.com|analytics\.google\.com/, (route) => route.abort());
    for (const host of ['godiscovermorocco.com', 'www.godiscovermorocco.com']) {
      hits.length = 0;
      await page.goto(`http://${host}/destinations/agadir.html?from=test#faq-title`);
      await page.waitForURL('https://godiscovermorocco.com/destinations/agadir.html?from=test#faq-title');
      await expect(page.locator('h1')).toBeVisible();
      expect(hits).toEqual([`http://${host}`, 'https://godiscovermorocco.com']);
    }
  });

  test('leaves https and local previews where they are', async ({ page }) => {
    await page.goto('destinations/agadir.html');
    await page.waitForTimeout(300);
    expect(new URL(page.url()).protocol).toBe('http:');
    expect(page.url()).toContain('/destinations/agadir.html');
  });
});
