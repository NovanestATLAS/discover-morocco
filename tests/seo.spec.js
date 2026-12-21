import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { ALL_PAGES, SITE, CONFIG, langOf } from './site.js';

test.describe('SEO metadata', () => {
  test.beforeEach(({ isMobile }) => test.skip(isMobile, 'markup checks run once'));

  test('each page has unique title/description, a correct canonical and social tags', async ({ page }) => {
    // Loops over every page in all three languages, so it needs more than the default 30 s on CI.
    test.slow();
    const titles = new Set(), descriptions = new Set();
    for (const p of ALL_PAGES) {
      await page.goto(p);
      const title = await page.title();
      const desc = await page.locator('meta[name="description"]').getAttribute('content');
      // Search results show about 60 characters of a title and 150-160 of a description. Every title ends
      // with " | GoDiscoverMorocco.com" (24 characters), so the search query, which comes first, keeps 41.
      expect(title.length, `${p} title length`).toBeLessThanOrEqual(65);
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
          // Photo licences and their source pages, the official tourism source or public forum threads an article is based on, and the publisher's own site are the only external links allowed.
          if (/^https:\/\/(creativecommons\.org|commons\.wikimedia\.org|pixabay\.com|stock\.adobe\.com|www\.123rf\.com|www\.visitmorocco\.com|community\.ricksteves\.com|novanest-atlas\.net)\//.test(url)) continue;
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

test.describe('brand and trust', () => {
  test('one identity: GoDiscoverMorocco.com, an independent guide', async ({ page }) => {
    await page.goto('index.html');
    await expect(page.locator('header.top .brand small')).toHaveText('Independent guide to Morocco.');
    await expect(page.locator('footer .copy')).toContainText('not an official tourism authority');
    const site = await page.$$eval('script[type="application/ld+json"]', (els) => els.map((e) => JSON.parse(e.textContent)).find((d) => d['@type'] === 'WebSite'));
    expect(site.name).toBe('GoDiscoverMorocco.com');
    // "Go Discover Morocco" is a tour operator's name: the site never claims it.
    expect(JSON.stringify(site)).not.toMatch(/Go Discover Morocco|English-language/);
    await page.goto('fr/index.html');
    await expect(page.locator('header.top .brand small')).toHaveText('Guide indépendant du Maroc.');
    await expect(page.locator('header.top .brand')).toContainText('GoDiscoverMorocco.com');
    await page.goto('es/index.html');
    await expect(page.locator('header.top .brand small')).toHaveText('Guía independiente de Marruecos.');
  });

  test('header brand fits on small phones in every language', async ({ page }) => {
    const problems = [];
    for (const width of [320, 360, 390]) {
      await page.setViewportSize({ width, height: 740 });
      for (const p of ['index.html', 'fr/index.html', 'es/index.html', 'destinations/marrakech.html']) {
        await page.goto(p);
        const r = await page.evaluate(() => {
          const brand = document.querySelector('header.top .brand').getBoundingClientRect();
          const next = Math.min(...[...document.querySelectorAll('header.top > .top-actions, header.top > .menu')].map((e) => e.getBoundingClientRect()).filter((b) => b.width > 0).map((b) => b.left));
          const W = document.documentElement.clientWidth;
          const wide = [...document.querySelectorAll('header.top, header.top *')].filter((e) => e.getBoundingClientRect().right > W + 1 && !e.closest('.table-scroll,.visually-hidden,[hidden]') && getComputedStyle(e).display !== 'none')
            .slice(0, 3).map((e) => `${e.tagName.toLowerCase()}.${[...e.classList].join('.')} right=${Math.round(e.getBoundingClientRect().right)}`);
          const clipped = [...document.querySelectorAll('header.top .brand, header.top .brand small')].some((e) => e.scrollWidth > e.clientWidth + 1);
          return { gap: Math.round(next - brand.right), clipped, wide };
        });
        if (r.gap < 0) problems.push(`${p} at ${width}px: brand overlaps the buttons by ${-r.gap}px`);
        if (r.clipped) problems.push(`${p} at ${width}px: brand text clipped`);
        if (r.wide.length) problems.push(`${p} at ${width}px: header wider than the screen: ${r.wide.join(', ')}`);
      }
    }
    expect(problems).toEqual([]);
  });

  test('About lists only the evidence label in use, and the Marrakech guide uses it', async ({ page }) => {
    await page.goto('about.html');
    await expect(page.locator('#labels ~ .table-scroll tbody tr')).toHaveCount(1);
    await expect(page.locator('main')).not.toContainText('If you remember only two tips');
    await page.goto('destinations/marrakech.html');
    await expect(page.locator('main p.fineprint', { hasText: 'Officially verified.' })).toHaveCount(3);
    await expect(page.locator('main')).not.toContainText('3.5 km');
  });

  test('About explains how facts are checked and no longer says English-only', async ({ page }) => {
    await page.goto('about.html');
    await expect(page.getByRole('heading', { name: 'How we check facts' })).toBeVisible();
    await expect(page.locator('main')).toContainText('in English, French and Spanish');
    await expect(page.locator('main')).not.toContainText('English-language');
  });

  test('Marrakech sights give a map link, practical details and dated sources', async ({ page }) => {
    await page.goto('destinations/marrakech.html');
    const sights = page.locator('#sights ~ .grid .sight');
    await expect(sights).toHaveCount(7);
    for (const s of await sights.all()) {
      await expect(s.locator('a[href^="https://www.google.com/maps/search/"]')).toHaveCount(1);
      await expect(s.locator('dt', { hasText: 'Time to allow' })).toHaveCount(1);
    }
    const majorelle = page.locator('#sight-majorelle');
    await expect(majorelle).toContainText('170 MAD');
    await expect(majorelle.locator('a[href="https://tickets.jardinmajorelle.com/"]')).toHaveCount(1);
    await expect(page.locator('main')).toContainText('checked on 13 December 2026');
    await page.goto('fr/destinations/marrakech.html');
    await expect(page.locator('#sight-majorelle')).toContainText('Uniquement en ligne');
  });
});

test.describe('national museums: official hours and prices', () => {
  const ROWS = { marrakech: 3, fes: 2, rabat: 5, tangier: 4, meknes: 1, agadir: 2 };
  for (const [g, n] of Object.entries(ROWS)) {
    test(`${g} lists its national museums from the foundation's own pages`, async ({ page }) => {
      await page.goto(`destinations/${g}.html`);
      const section = page.locator('h2#museums');
      await expect(section).toHaveText('National museums: hours and tickets');
      await expect(page.locator('h2#museums + p')).toContainText('checked on 13 December 2026');
      const rows = page.locator('h2#museums ~ .table-scroll').first().locator('tbody tr');
      await expect(rows).toHaveCount(n);
      for (let i = 0; i < n; i++) {
        const row = rows.nth(i);
        await expect(row.locator('th a')).toHaveAttribute('href', /^https:\/\/fnm\.ma\/museums\/\d+$/);
        await expect(row.locator('td').nth(0).locator('a[href^="https://www.google.com/maps/search/"]')).toHaveCount(1);
        await expect(row.locator('td').nth(1)).toContainText(/10 a\.m\.–6 p\.m\./);
        await expect(row.locator('td').nth(2)).toContainText(/\d|not published/);
      }
    });
  }

  test('Dar Jamaï is described as the National Museum of Music, in English and French', async ({ page }) => {
    await page.goto('destinations/meknes.html');
    await expect(page.locator('[data-plan-sights]')).toContainText('National Museum of Music');
    await expect(page.locator('[data-plan-sights]')).not.toContainText('museum of objects and art');
    await page.goto('fr/destinations/meknes.html');
    await expect(page.locator('h2#museums')).toHaveText('Musées nationaux : horaires et billets');
    await expect(page.locator('[data-plan-sights]')).toContainText('Musée national de la musique');
  });

  test('Fes says plainly that the Jewish culture museum has no published prices', async ({ page }) => {
    await page.goto('destinations/fes.html');
    await expect(page.locator('h2#museums ~ .table-scroll').first()).toContainText('has not published prices yet');
  });
});

test.describe('itineraries list the sights at each stop', () => {
  for (const file of fs.readdirSync(new URL('../itineraries/', import.meta.url)).filter((f) => f.endsWith('.html'))) {
    test(`${file} links each stop to its guide's sights`, () => {
      for (const prefix of ['', 'fr/', 'es/']) {
        const html = fs.readFileSync(new URL(`../${prefix}itineraries/${file}`, import.meta.url), 'utf8');
        const section = html.split('id="at-each-stop"')[1]?.split('<aside')[0] || '';
        expect(section, `${prefix}${file}`).toMatch(/href="\.\.\/destinations\/[a-z-]+\.html#sight-[a-z-]+"/);
        expect((html.match(/<\/main>/g) || []).length, `${prefix}${file}`).toBe(1);
      }
    });
  }

  test('the French Tangier itinerary shows the American Legation with its time to allow', async ({ page }) => {
    await page.goto('fr/itineraries/morocco-from-tangier.html');
    await expect(page.locator('#at-each-stop')).toHaveText('À voir à chaque étape');
    await expect(page.locator('a[href="../destinations/tangier.html#sight-legation"]').first()).toBeVisible();
  });
});
