import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { AxeBuilder } from '@axe-core/playwright';
import { PAGES, LANGS, LANG_PAGES } from './site.js';

const results = (page) => page.locator('#search-results li');

test.describe('site search', () => {
  test('finds the pocket guide for "taxi meter" and opens the right section', async ({ page }) => {
    await page.goto('search.html');
    await page.fill('#q', 'taxi meter');
    await expect(page.locator('#search-status')).toContainText('for “taxi meter”');
    const first = results(page).first();
    await expect(first.locator('mark').first()).toBeVisible();
    const links = await results(page).locator('a').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
    expect(links.some((h) => h.startsWith('in-morocco.html#taxis'))).toBe(true);
    await expect(page).toHaveURL(/[?&]q=taxi\+meter|[?&]q=taxi%20meter/);
  });

  test('money-saving and airport bus questions lead to the pocket guide and transport page', async ({ page }) => {
    for (const [q, url] of [['cheap', 'in-morocco.html#save'], ['save money', 'in-morocco.html#save'], ['aerobus', 'getting-around.html#airport'], ['bus 19 marrakech airport', 'getting-around.html#airport']]) {
      await page.goto(`search.html?q=${encodeURIComponent(q)}`);
      await expect(results(page).first()).toBeVisible();
      const hrefs = await results(page).locator('a').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
      expect(hrefs.some((h) => h.startsWith(url)), `${q} → ${url}: ${hrefs.slice(0, 6).join(', ')}`).toBe(true);
    }
  });

  test('alternative spellings and accents match (Fez, Marrakesh, Fès)', async ({ page }) => {
    for (const [q, url] of [['fez', 'destinations/fes.html'], ['Marrakesh', 'destinations/marrakech.html'], ['Fès medina', 'destinations/fes.html']]) {
      await page.goto(`search.html?q=${encodeURIComponent(q)}`);
      await expect(page.locator('#q')).toHaveValue(q);
      await expect(results(page).first()).toBeVisible();
      const hrefs = await results(page).locator('a').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
      expect(hrefs.some((h) => h.startsWith(url)), `${q} → ${url}`).toBe(true);
    }
  });

  test('every result link points to an existing page', async ({ page, request }) => {
    await page.goto('search.html?q=train');
    await expect(results(page).first()).toBeVisible();
    const hrefs = await results(page).locator('a').evaluateAll((as) => as.map((a) => a.href));
    for (const h of hrefs) expect((await request.get(h.split('#')[0])).status(), h).toBe(200);
  });

  test('says so when nothing matches and offers popular searches', async ({ page }) => {
    await page.goto('search.html');
    await page.fill('#q', 'qwxzv');
    await expect(page.locator('#search-status')).toContainText('No results');
    await expect(page.locator('#search-suggest')).toBeVisible();
    await expect(results(page)).toHaveCount(0);
  });

  test('the header search link opens the search page from any page', async ({ page, isMobile }) => {
    await page.goto('destinations/fes.html');
    await page.getByRole('link', { name: 'Search the guide' }).first().click();
    await expect(page).toHaveURL(/search\.html$/);
    await expect(page.locator('h1')).toHaveText('Search the guide');
    test.info().annotations.push({ type: 'viewport', description: isMobile ? 'mobile' : 'desktop' });
  });

  test('the 404 page search form submits to the search page', async ({ page }) => {
    await page.goto('404.html');
    await page.fill('#q404', 'ramadan');
    await page.press('#q404', 'Enter');
    await expect(page).toHaveURL(/search\.html\?q=ramadan/);
    await expect(results(page).first()).toBeVisible();
  });

  test('search page passes axe WCAG 2.1 AA with results shown, and is not indexable', async ({ page }) => {
    await page.goto('search.html?q=emergency');
    await expect(results(page).first()).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex,follow');
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  });
});

test('search index covers every public page', () => {
  const index = JSON.parse(fs.readFileSync(new URL('../search-index.json', import.meta.url), 'utf8'));
  const urls = index.pages.map((p) => (p.u === './' ? '' : p.u));
  expect(urls.sort()).toEqual([...PAGES].sort());
  for (const p of index.pages) expect(p.s.length, p.u).toBeGreaterThan(0);
});

test('each language has its own search index covering its pages', () => {
  for (const lang of LANGS) {
    const index = JSON.parse(fs.readFileSync(new URL(`../search-index.${lang}.json`, import.meta.url), 'utf8'));
    // URLs are relative to the language's own root, like the English index.
    const urls = index.pages.map((p) => `${lang}/${p.u === './' ? '' : p.u}`);
    expect(urls.sort(), lang).toEqual([...LANG_PAGES[lang]].sort());
    for (const p of index.pages) expect(p.s.length, `${lang} ${p.u}`).toBeGreaterThan(0);
  }
});
