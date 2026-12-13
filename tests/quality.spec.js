import { test, expect } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';
import { ALL_PAGES, VERIFIED_PHOTOS } from './site.js';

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
    for (const p of ALL) {
      await page.goto(p);
      const imgs = await page.$$eval('img', (els) => els.map((i) => ({ src: i.currentSrc || i.src, alt: i.getAttribute('alt'), w: i.getAttribute('width'), h: i.getAttribute('height'), loading: i.getAttribute('loading'), priority: i.getAttribute('fetchpriority') })));
      for (const img of imgs) {
        expect(img.alt, `${p} alt attribute`).not.toBeNull();
        expect(img.w && img.h, `${p} width/height on ${img.src}`).toBeTruthy();
        expect(img.loading === 'lazy' || img.priority === 'high', `${p} lazy or prioritised: ${img.src}`).toBe(true);
        const remote = img.src.match(/images\.unsplash\.com\/(photo-[\w-]+)/);
        if (!img.src.startsWith(new URL(page.url()).origin)) expect(remote && VERIFIED_PHOTOS.includes(remote[1]), `${p} unverified image ${img.src}`).toBe(true);
      }
    }
  });

  test('self-hosted photos: every size exists and every photo is credited in the gallery', async ({ page, request }) => {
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
    await page.goto('gallery.html');
    for (const slug of slugs) await expect(page.locator(`#credits [id="credit-${slug}"]`), `credit for ${slug}`).toHaveCount(1);
  });

  test('remote photos actually load (needs internet access)', async ({ page }) => {
    await page.goto('');
    for (const img of await page.locator('img').all()) {
      await img.scrollIntoViewIfNeeded();
      await expect.poll(() => img.evaluate((i) => i.complete && i.naturalWidth > 0), { timeout: 20000, message: await img.getAttribute('src') }).toBe(true);
    }
  });

  test('no inline scripts or styles (CSP-safe), external links use noopener, no console errors', async ({ page }) => {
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
      expect(errors.filter((e) => !/images\.unsplash\.com/.test(e)), p).toEqual([]);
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
      const id = href.split('#')[1];
      const m = html.match(new RegExp(`<h2 id="${id}">([^<]+)</h2>`));
      expect(m, href).not.toBeNull();
      expect(m[1].toLowerCase().startsWith(days.toLowerCase()), `${days} -> ${m[1]}`).toBe(true);
    }
  });
});
