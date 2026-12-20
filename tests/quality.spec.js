import fs from 'node:fs';
import { test, expect } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';
import { ALL_PAGES } from './site.js';
const SOURCES = JSON.parse(fs.readFileSync(new URL('../data/photo-sources.json', import.meta.url), 'utf8')).photos;

const ALL = [...ALL_PAGES, '404.html'];

test.describe('accessibility', () => {
  for (const p of ALL) {
    test(`axe WCAG 2.1 AA: /${p}`, async ({ page }) => {
      await page.goto(p);
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    });
  }

  test('no visible text smaller than 12px and no horizontal scrolling', async ({ page }) => {
    for (const p of ALL) {
      await page.goto(p);
      const { tiny, overflow } = await page.evaluate(() => {
        const tiny = [];
        for (const el of document.querySelectorAll('body *')) {
          if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
          const cs = getComputedStyle(el);
          if (cs.display === 'none' || cs.visibility === 'hidden' || el.closest('.visually-hidden,[hidden]')) continue;
          if (parseFloat(cs.fontSize) < 12) tiny.push(`${cs.fontSize} ${el.textContent.trim().slice(0, 30)}`);
        }
        // clientWidth, not innerWidth: a phone browser widens innerWidth to fit content that overflows (it zooms out).
        return { tiny, overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth };
      });
      expect(tiny, p).toEqual([]);
      expect(overflow, `${p} horizontal overflow`).toBe(false);
    }
  });
});

test.describe('performance and security hygiene', () => {
  test('images: verified sources only, dimensions set, below-the-fold lazy, all load', async ({ page }) => {
    test.setTimeout(120_000); // walks every page of the site, which takes longer as pages gain photos
    for (const p of ALL) {
      await page.goto(p);
      const imgs = await page.$$eval('img', (els) => els.map((i) => ({ src: i.currentSrc || i.src, alt: i.getAttribute('alt'), w: i.getAttribute('width'), h: i.getAttribute('height'), loading: i.getAttribute('loading'), priority: i.getAttribute('fetchpriority') })));
      for (const img of imgs) {
        expect(img.alt, `${p} alt attribute`).not.toBeNull();
        expect(img.w && img.h, `${p} width/height on ${img.src}`).toBeTruthy();
        expect(img.loading === 'lazy' || img.priority === 'high', `${p} lazy or prioritised: ${img.src}`).toBe(true);
        // Every photo is hosted on the site: no image is loaded from another server.
        expect(img.src.startsWith(new URL(page.url()).origin), `${p} remote image ${img.src}`).toBe(true);
      }
    }
  });

  test('self-hosted photos: every size exists and every photo has a source record', async ({ page, request }) => {
    test.setTimeout(120_000); // walks every page of the site, which takes longer as pages gain photos
    const files = new Set();
    const slugs = new Set();
    for (const p of ALL) {
      await page.goto(p);
      const sets = await page.$$eval('img[srcset], link[rel="preload"][imagesrcset]', (els) => els.map((e) => e.getAttribute('srcset') || e.getAttribute('imagesrcset')));
      for (const set of sets) {
        for (const part of set.split(',')) {
          const url = new URL(part.trim().split(/\s+/)[0], page.url());
          const m = url.pathname.match(/\/assets\/photos\/([a-z0-9-]+)-\d+\.webp$/);
          if (m) { files.add(url.href); slugs.add(m[1]); }
        }
      }
    }
    expect(slugs.size).toBeGreaterThan(20);
    for (const f of files) expect((await request.get(f)).status(), f).toBe(200);
    // Where each photo comes from and its licence is kept in data/photo-sources.json (not shown on the site).
    for (const slug of slugs) expect(SOURCES[slug], `source record for ${slug}`).toBeTruthy();
  });

  test('no photo credits on the site, except where a licence requires one beside the photo', async ({ page }) => {
    for (const p of ['index.html', 'gallery.html', 'fr/gallery.html', 'es/gallery.html', 'moroccan-food.html', 'about.html']) {
      await page.goto(p);
      await expect(page.locator('#credits, .credit-table, a[href$="gallery.html#credits"]'), p).toHaveCount(0);
    }
    const attribution = Object.entries(SOURCES).filter(([, r]) => /\bCC BY\b/.test(r.licence)).map(([s]) => s);
    await page.goto('gallery.html');
    for (const s of attribution) await expect(page.locator(`figure.g-item[id="${s}"] figcaption a[rel~="license"]`), s).toHaveCount(1);
    await expect(page.locator('figure.g-item figcaption a[rel~="license"]')).toHaveCount(attribution.length);
  });

  test('remote photos actually load (needs internet access)', async ({ page }) => {
    await page.goto('');
    for (const img of await page.locator('img').all()) {
      await img.scrollIntoViewIfNeeded();
      await expect.poll(() => img.evaluate((i) => i.complete && i.naturalWidth > 0), { timeout: 20000, message: await img.getAttribute('src') }).toBe(true);
    }
  });

  test('no inline scripts or styles (CSP-safe), external links use noopener, no console errors', async ({ page }) => {
    test.setTimeout(120_000); // walks every page of the site, which takes longer as pages gain photos
    for (const p of ALL) {
      const errors = [];
      page.removeAllListeners('console');
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(p);
      await expect(page.locator('meta[http-equiv="Content-Security-Policy"]'), p).toHaveCount(1);
      expect(await page.locator('script:not([src]):not([type="application/ld+json"])').count(), `${p} inline scripts`).toBe(0);
      expect(await page.locator('[style]').count(), `${p} inline styles`).toBe(0);
      const unsafe = await page.$$eval('a[target="_blank"]', (as) => as.filter((a) => !/noopener|noreferrer/.test(a.rel)).map((a) => a.href));
      expect(unsafe, p).toEqual([]);
      expect(errors, p).toEqual([]);
    }
  });
});

test.describe('content consistency', () => {
  test('homepage route cards match the itineraries page', async ({ page, request }) => {
    await page.goto('');
    const cards = await page.$$eval('.route', (els) => els.map((e) => ({ days: e.querySelector('small').textContent.trim(), href: e.querySelector('a').getAttribute('href') })));
    expect(cards).toHaveLength(4);
    const html = await (await request.get('itineraries.html')).text();
    for (const { days, href } of cards) {
      // Cards link to a route's own page (its h1) or to its section on the itineraries page.
      const id = href.split('#')[1];
      const m = id ? html.match(new RegExp(`<h2 id="${id}">([^<]+)</h2>`)) : (await (await request.get(href)).text()).match(/<h1>([^<]+)<\/h1>/);
      expect(m, href).not.toBeNull();
      expect(m[1].toLowerCase().startsWith(days.toLowerCase()), `${days} -> ${m[1]}`).toBe(true);
    }
  });
});

test.describe('food page photos', () => {
  for (const p of ['moroccan-food.html', 'fr/moroccan-food.html', 'es/moroccan-food.html']) {
    test(`${p}: dish photos load with a description`, async ({ page }) => {
      await page.goto(p);
      const figs = page.locator('.card.dish figure.dish-photo');
      expect(await figs.count()).toBeGreaterThanOrEqual(10);
      for (const fig of await figs.all()) {
        const img = fig.locator('img');
        await img.scrollIntoViewIfNeeded();
        await expect.poll(() => img.evaluate((i) => i.complete && i.naturalWidth)).toBeGreaterThan(0);
        expect((await img.getAttribute('alt')).length).toBeGreaterThan(15);
        expect(await img.getAttribute('src')).toMatch(/assets\/photos\/[a-z0-9-]+-\d+\.webp$/);
      }
    });
  }
  test('every dish photo has a gallery figure and a source record', async ({ page }) => {
    await page.goto('moroccan-food.html');
    // Credits live on the gallery page; most dish photos carry no caption, so read the slug from the file name.
    const slugs = await page.locator('.dish-photo img').evaluateAll((imgs) => imgs.map((i) => i.getAttribute('src').match(/photos\/([a-z0-9-]+)-\d+\.webp$/)[1]));
    expect(slugs.length).toBeGreaterThanOrEqual(10);
    await page.goto('gallery.html');
    for (const s of slugs) {
      await expect(page.locator(`figure.g-item[id="${s}"]`)).toHaveCount(1);
      expect(SOURCES[s], s).toBeTruthy();
    }
  });
});

test('the About page names who makes the site, in every language', async ({ page }) => {
  for (const [p, h] of [['about.html', 'Who makes Discover Morocco'], ['fr/about.html', 'Qui fait Discover Morocco'], ['es/about.html', 'Quién hace Discover Morocco']]) {
    await page.goto(p);
    await expect(page.locator('h2#who')).toHaveText(h);
    await expect(page.locator('h2#who + p')).toContainText('Hicham');
    for (const a of await page.locator('h2#who + p + p + p a').all()) {
      const r = await page.request.get(new URL(await a.getAttribute('href'), page.url()).href);
      expect(r.ok()).toBeTruthy();
    }
  }
});

test.describe('traveller experiences', () => {
  const ARTICLES = ['night-in-the-sahara', 'mint-tea-and-hospitality', 'medina-lanes-and-rooftops', 'skoura-todra-volubilis', 'forum-trip-reports'];
  const FORUM = 'https://community.ricksteves.com/travel-forum/trip-reports/';
  const TESTIMONIES = 'https://www.visitmorocco.com/en/blog/testimonies';

  test('the landing page filters articles by destination and theme', async ({ page }) => {
    await page.goto('traveller-experiences/');
    const cards = page.locator('[data-exp-card]');
    const visible = page.locator('[data-exp-card]:visible');
    await expect(cards).toHaveCount(ARTICLES.length);
    await expect(page.locator('[data-exp-status]')).toHaveText('5 articles');
    await page.locator('button[data-filter="destination"][data-value="sahara"]').click();
    await expect(visible).toHaveCount(2);
    await expect(visible.locator('a').first()).toHaveAttribute('href', 'night-in-the-sahara.html');
    await expect(page.locator('button[data-value="sahara"]')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('button[data-filter="theme"][data-value="food"]').click();
    await expect(visible).toHaveCount(0);
    await expect(page.locator('[data-exp-empty]')).toBeVisible();
    await page.locator('button[data-filter="destination"][data-value="all"]').click();
    await expect(visible).toHaveCount(1);
    await expect(page.locator('[data-exp-status]')).toHaveText('1 article');
    await visible.locator('a').click();
    await expect(page).toHaveURL(/traveller-experiences\/mint-tea-and-hospitality\.html$/);
  });

  test('without JavaScript every article is listed and the filters stay hidden', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto(new URL('traveller-experiences/', baseURL).href);
    await expect(page.locator('[data-exp-card]:visible')).toHaveCount(ARTICLES.length);
    await expect(page.locator('[data-exp-filters]')).toBeHidden();
    await context.close();
  });

  test('every article separates opinions from facts, credits its photos and sources, and offers a correction contact', async ({ page }) => {
    // The authors are published on the source page; we do not name them.
    const NAMES = /Marina|Shem|Hooda|Camilla|Nathalie|Irina|Carstea|Nanja|Silvia|Lawrence|Boni|Andino|Helene|Sula|Cristina|Galbato|Sandstr|Carley|\bAnh\b|\bRaya\b|Rabia|Diana|Marcin|Casa Aladdin/;
    for (const slug of ARTICLES) {
      await page.goto(`traveller-experiences/${slug}.html`);
      await expect(page.locator('.page-hero .ey')).toHaveText('Editorial summary of publicly shared traveller experiences');
      for (const id of ['shared', 'confirmed', 'our-take', 'advice', 'share']) await expect(page.locator(`h2#${id}`)).toHaveCount(1);
      const opinions = page.locator('blockquote.opinion');
      expect(await opinions.count()).toBeGreaterThan(0);
      for (const o of await opinions.all()) {
        await expect(o.locator('.label-opinion')).toHaveText('Individual opinion · not independently verified');
        // Each opinion links to where it was published: the tourist office's testimonies or a public forum thread.
        await expect(o.locator(`footer a[href="${TESTIMONIES}"], footer a[href^="${FORUM}"]`)).toHaveCount(1);
        // Quotations stay short: a few words at most.
        for (const q of (await o.locator('p').innerText()).match(/“[^”]*”/g) || []) expect(q.split(/\s+/).length, q).toBeLessThanOrEqual(12);
      }
      await expect(page.locator('main')).not.toContainText(NAMES);
      const html = await page.content();
      expect(html).not.toMatch(/"@type":\s*"(Review|Rating|AggregateRating)"/);
      const types = await page.locator('script[type="application/ld+json"]').evaluateAll((s) => s.map((x) => JSON.parse(x.textContent)['@type']));
      expect(types).toEqual(['Article', 'BreadcrumbList']);
      for (const a of await page.locator('main .photo-credit a, main figcaption a').all()) await expect(a).toHaveAttribute('href', /^\.\.\/gallery\.html#[a-z0-9-]+$/);
      const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
      for (const href of await page.locator('.share-links a').evaluateAll((as) => as.map((a) => a.href))) expect(decodeURIComponent(href)).toContain(canonical);
      await expect(page.locator('.sources a[href^="mailto:support@godiscovermorocco.com"]')).toHaveCount(1);
      await expect(page.locator('.sources')).toContainText('Last reviewed: 14 December 2026');
      expect(await page.locator('main .grid [data-exp-card]').count()).toBe(ARTICLES.length - 1);
    }
  });

  test('photos linked from the articles exist in the gallery and have a source record', async ({ page }) => {
    const anchors = new Set();
    for (const slug of ['', ...ARTICLES.map((s) => `${s}.html`)]) {
      await page.goto(`traveller-experiences/${slug}`);
      for (const h of await page.locator('main a[href^="../gallery.html#"]:not([href$="#credits"])').evaluateAll((as) => as.map((a) => a.getAttribute('href').split('#')[1]))) anchors.add(h);
    }
    await page.goto('gallery.html');
    for (const id of anchors) {
      await expect(page.locator(`figure#${id}`)).toHaveCount(1);
      expect(SOURCES[id], id).toBeTruthy();
    }
  });
});

test.describe('day trips from Marrakech', () => {
  test('every trip in the table has a card with live map links, official times and sources', async ({ page }) => {
    await page.goto('day-trips-from-marrakech.html');
    const targets = await page.locator('table.data tbody th a').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
    expect(targets).toEqual(['#agafay', '#ourika', '#lalla-takerkoust', '#imlil', '#oukaimeden', '#ouzoud', '#essaouira']);
    for (const hash of targets) {
      const card = page.locator(`article.card${hash}`);
      await expect(card.locator('dt')).toHaveText(['From Marrakech', 'What it is', 'Good to know']);
      const maps = card.locator('.maps-links a.ext');
      await expect(maps.first()).toHaveAttribute('target', '_blank');
      const u = new URL(await maps.first().getAttribute('href'));
      expect(u.origin + u.pathname).toBe('https://www.google.com/maps/search/');
      expect(u.searchParams.get('query')).toMatch(/, Morocco$/);
    }
    await expect(page.locator('#agafay dd').first()).toContainText('About 45 minutes');
    await expect(page.locator('#essaouira dd').first()).toContainText('About 2 hours 30 minutes');
    await expect(page.locator('.sources')).toContainText('visitmorocco.com');
    await expect(page.locator('.sources')).toContainText('Last reviewed: 14 December 2026');
    await expect(page.locator('main')).not.toContainText(/MAD|€|\$|dirham/i);
    await page.locator('table.data a[href="#ouzoud"]').click();
    await expect(page.locator('article#ouzoud h3')).toBeInViewport();
  });

  test('is linked from the Marrakech guide and the footer, in every language', async ({ page }) => {
    for (const [prefix, h1] of [['', 'Day trips from Marrakech'], ['fr/', 'Excursions d’une journée depuis Marrakech'], ['es/', 'Excursiones de un día desde Marrakech']]) {
      await page.goto(`${prefix}destinations/marrakech.html`);
      await expect(page.locator('footer a[href="../day-trips-from-marrakech.html"]')).toHaveCount(1);
      await page.locator('main a[href="../day-trips-from-marrakech.html"]').click();
      await expect(page).toHaveURL(new RegExp(`/${prefix}day-trips-from-marrakech\\.html$`));
      await expect(page.locator('h1')).toHaveText(h1);
      await expect(page.locator('table.data tbody tr')).toHaveCount(7);
    }
  });
});

test.describe('where to stay', () => {
  test('covers the areas of both cities, links to live map searches and is linked from the city guides', async ({ page }) => {
    await page.goto('where-to-stay.html');
    for (const id of ['marrakech-medina', 'gueliz-hivernage', 'fes-el-bali', 'fes-el-jdid', 'ville-nouvelle']) {
      const card = page.locator(`article.card#${id}`);
      await expect(card.locator('dt')).toHaveText(['Where', 'What it is like', 'Who it suits']);
      for (const href of await card.locator('.maps-links a').evaluateAll((as) => as.map((a) => a.href))) {
        const u = new URL(href);
        expect(u.origin + u.pathname).toBe('https://www.google.com/maps/search/');
        expect(u.searchParams.get('query')).toMatch(/ (Marrakech|Fes) Morocco$/);
      }
    }
    await expect(page.locator('.sources')).toContainText('visitmorocco.com');
    await expect(page.locator('.sources')).toContainText('Last reviewed: 14 December 2026');
    await expect(page.locator('main')).not.toContainText(/MAD|€|\$|dirham/i);
    for (const [from, hash] of [['destinations/marrakech.html', 'marrakech'], ['destinations/fes.html', 'fes']]) {
      await page.goto(from);
      await page.locator(`main a[href="../where-to-stay.html#${hash}"]`).click();
      await expect(page.locator(`h2#${hash}`)).toBeVisible();
    }
    await page.goto('fr/where-to-stay.html');
    await expect(page.locator('h1')).toHaveText('Où dormir à Marrakech et à Fès, quartier par quartier');
    await page.goto('es/destinations/fes.html');
    await page.locator('main a[href="../where-to-stay.html#fes"]').click();
    await expect(page).toHaveURL(/\/es\/where-to-stay\.html#fes$/);
  });
});

test.describe('travel with confidence', () => {
  test('gives the practical habits, callable emergency numbers and links to the details, in every language', async ({ page }) => {
    await page.goto('travel-with-confidence.html');
    for (const id of ['before-you-go', 'taxis', 'guides', 'souks', 'money', 'belongings', 'customs', 'outdoors']) {
      await expect(page.locator(`h2#${id}`)).toHaveCount(1);
    }
    await expect(page.locator('main a[href^="tel:"]')).toHaveText(['190', '177', '150', '141']);
    await expect(page.locator('main')).toContainText('Afak, dir l-compteur');
    for (const href of await page.locator('main .content a:not(.ext):not([href^="tel:"])').evaluateAll((as) => as.map((a) => a.href))) {
      const u = new URL(href);
      const r = await page.request.get(u.origin + u.pathname);
      expect(r.ok(), href).toBeTruthy();
      if (u.hash) {
        await page.goto(href);
        await expect(page.locator(u.hash), href).toHaveCount(1);
        await page.goto('travel-with-confidence.html');
      }
    }
    for (const from of ['travel-tips.html', 'essentials.html']) {
      await page.goto(from);
      await expect(page.locator('main a[href="travel-with-confidence.html"]')).toHaveCount(1);
    }
    await page.goto('fr/travel-with-confidence.html');
    await expect(page.locator('h1')).toHaveText('Voyager en confiance au Maroc');
    await page.goto('es/travel-with-confidence.html');
    await expect(page.locator('h1')).toHaveText('Viajar con confianza a Marruecos');
  });
});

test.describe('best time to visit', () => {
  test('covers every region with a guide link, and is reachable from the itineraries and travel tips', async ({ page }) => {
    await page.goto('best-time-to-visit.html');
    const cards = page.locator('#regions ~ .grid .card');
    await expect(cards).toHaveCount(9);
    for (const card of await cards.all()) {
      await expect(card.locator('dt')).toHaveText(['Climate', 'Good time to go']);
      expect(await card.locator('a[href^="destinations/"]').count()).toBeGreaterThan(0);
    }
    await expect(page.locator('.sources')).toContainText('Climate of Morocco');
    await expect(page.locator('.sources')).toContainText('Last reviewed: 14 December 2026');
    for (const from of ['itineraries.html', 'travel-tips.html']) {
      await page.goto(from);
      await expect(page.locator('main a[href="best-time-to-visit.html"]')).toHaveCount(1);
    }
    await page.goto('fr/best-time-to-visit.html');
    await expect(page.locator('h1')).toHaveText('Quand partir au Maroc, région par région');
  });
});
