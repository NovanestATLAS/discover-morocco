import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { AxeBuilder } from '@axe-core/playwright';

// Analytics loads only after consent. These tests start from an empty browser (a first visit) and
// keep the site's real Content-Security-Policy, so a blocked Google script would fail them. Google's
// script URLs are answered locally with a stub, so no request leaves the machine.
const GA_ID = 'G-2FFHK3VT14';
const GOOGLE = /googletagmanager\.com|google-analytics\.com|analytics\.google\.com/;

test.use({ storageState: { cookies: [], origins: [] } });

function trackGoogle(page) {
  const hits = [];
  page.on('request', (r) => { if (GOOGLE.test(r.url())) hits.push(r.url()); });
  return hits;
}

test.beforeEach(async ({ page }) => {
  // The stub counts how often it runs: a script blocked by the CSP is requested but never runs.
  await page.route(GOOGLE, (route) => route.fulfill({ contentType: 'text/javascript', body: 'window.__googleStubRuns = (window.__googleStubRuns || 0) + 1;' }));
});

test('site.js uses the GA4 Measurement ID', () => {
  expect(fs.readFileSync('assets/js/site.js', 'utf8')).toContain(`const ANALYTICS_ID = '${GA_ID}';`);
});

test('first visit: asks first and sends nothing to Google before an answer', async ({ page, context }) => {
  const hits = trackGoogle(page);
  await page.goto('index.html');
  const banner = page.locator('.consent');
  await expect(banner).toBeVisible();
  await expect(banner.getByRole('link', { name: 'Privacy notice' })).toHaveAttribute('href', 'privacy.html');
  await page.waitForLoadState('networkidle');
  expect(hits).toEqual([]);
  expect((await context.cookies()).filter((c) => c.name.startsWith('_ga'))).toEqual([]);
  expect(await page.evaluate(() => window.dataLayer)).toBeUndefined();
});

test('Decline loads nothing and is remembered across pages', async ({ page }) => {
  const hits = trackGoogle(page);
  await page.goto('index.html');
  await page.locator('.consent').getByRole('button', { name: 'Decline' }).click();
  await expect(page.locator('.consent')).toHaveCount(0);
  await page.goto('destinations/rabat.html');
  await page.waitForLoadState('networkidle');
  await expect(page.locator('.consent')).toHaveCount(0);
  expect(hits).toEqual([]);
});

test('Accept loads Google Analytics 4 (allowed by the CSP) with advertising denied', async ({ page }) => {
  const hits = trackGoogle(page);
  const cspErrors = [];
  page.on('console', (m) => { if (/Content Security Policy/i.test(m.text())) cspErrors.push(m.text()); });
  await page.goto('destinations/fes.html');
  await page.locator('.consent').getByRole('button', { name: 'Accept analytics' }).click();
  await expect.poll(() => hits.length).toBeGreaterThan(0);
  expect(hits[0]).toBe(`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`);
  await expect.poll(() => page.evaluate(() => window.__googleStubRuns)).toBe(1);
  const layer = await page.evaluate(() => window.dataLayer.map((e) => (e && typeof e.length === 'number' ? Array.from(e) : e)));
  expect(layer[0]).toEqual(['consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' }]);
  expect(layer.some((e) => Array.isArray(e) && e[0] === 'config' && e[1] === GA_ID)).toBe(true);
  expect(layer.some((e) => e && e.event === 'gtm.js')).toBe(false); // the Tag Manager container is not loaded
  expect(cspErrors).toEqual([]);

  // Next page: loads straight away, no banner.
  hits.length = 0;
  await page.goto('index.html');
  await expect.poll(() => hits.length).toBeGreaterThan(0);
  await expect(page.locator('.consent')).toHaveCount(0);
});

test('Cookie settings in the footer reopens the choice; withdrawing deletes _ga cookies', async ({ page, context, baseURL }) => {
  await page.goto('index.html');
  await page.locator('.consent').getByRole('button', { name: 'Accept analytics' }).click();
  const host = new URL(baseURL).hostname;
  await context.addCookies([{ name: '_ga', value: 'GA1.1.test', domain: host, path: '/' }]);
  const settings = page.locator('[data-consent-open]');
  await settings.scrollIntoViewIfNeeded();
  await expect(settings).toBeVisible();
  await settings.click();
  await expect(page.locator('.consent')).toBeVisible();
  await expect(page.locator('.consent button').first()).toBeFocused();
  await Promise.all([page.waitForEvent('load'), page.locator('.consent').getByRole('button', { name: 'Decline' }).click()]);
  expect((await context.cookies()).filter((c) => c.name.startsWith('_ga'))).toEqual([]);
  expect(await page.evaluate(() => localStorage.getItem('dm-analytics-consent'))).toBe('denied');
});

test('a Tag Manager container ID also works (gtm.js), for switching back', async ({ page }) => {
  const src = fs.readFileSync('assets/js/site.js', 'utf8').replace(`const ANALYTICS_ID = '${GA_ID}';`, "const ANALYTICS_ID = 'GTM-TEST000';");
  expect(src).toContain("const ANALYTICS_ID = 'GTM-TEST000';");
  await page.route('**/assets/js/site.js', (route) => route.fulfill({ contentType: 'text/javascript', body: src }));
  const hits = trackGoogle(page);
  await page.goto('index.html');
  await page.locator('.consent').getByRole('button', { name: 'Accept analytics' }).click();
  await expect.poll(() => hits.length).toBeGreaterThan(0);
  expect(hits[0]).toBe('https://www.googletagmanager.com/gtm.js?id=GTM-TEST000');
  await expect.poll(() => page.evaluate(() => window.__googleStubRuns)).toBe(1);
});

test('the banner is accessible and fits the screen', async ({ page }) => {
  await page.goto('index.html');
  await expect(page.locator('.consent')).toBeVisible();
  const axe = await new AxeBuilder({ page }).include('.consent').analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const box = await page.locator('.consent').boundingBox();
  const vp = page.viewportSize();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(vp.width);
});
