import { test, expect } from '@playwright/test';
import fs from 'node:fs';

// Google Analytics 4 with consent for every visitor: a banner asks first, wherever the visitor is,
// and nothing loads until they accept. Everyone gets "Cookie settings" in the footer. These tests keep the site's real
// Content-Security-Policy, so a blocked Google script would fail them. Google's script URLs are
// answered locally with a stub, so no request leaves the machine and no test visit is ever counted.
// The site does not load analytics for automated browsers (navigator.webdriver), so the tests that
// need it to load pretend to be an ordinary browser. playwright.config.js starts every test with the
// question answered "no"; these tests start from an empty browser, or with "yes" where they need it.
const GA_ID = 'G-2FFHK3VT14';
const GOOGLE = /googletagmanager\.com|google-analytics\.com|analytics\.google\.com/;
const GTAG = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
const TRAVELPAYOUTS = /emrldtp\.com/;
const TP_SCRIPT = 'https://emrldtp.com/NjIyNzAz.js?t=622703';

function trackGoogle(page) {
  const hits = [];
  page.on('request', (r) => { if (GOOGLE.test(r.url())) hits.push(r.url()); });
  return hits;
}

const EMPTY = { cookies: [], origins: [] };
// "Accept cookies" already chosen on an earlier visit (unless the test changes it).
const accepted = (page) => page.addInitScript(() => { if (localStorage.getItem('dm-analytics-consent') !== 'denied') localStorage.setItem('dm-analytics-consent', 'granted'); });
const asOrdinaryBrowser = (page) => page.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }));

test.beforeEach(async ({ page }) => {
  // The stub counts how often it runs: a script blocked by the CSP is requested but never runs.
  await page.route(GOOGLE, (route) => route.fulfill({ contentType: 'text/javascript', body: 'window.__googleStubRuns = (window.__googleStubRuns || 0) + 1;' }));
  await page.route(TRAVELPAYOUTS, (route) => route.fulfill({ contentType: 'text/javascript', body: 'window.__tpStubRuns = (window.__tpStubRuns || 0) + 1;' }));
});

test.describe('Travelpayouts site script', () => {
  test.use({ storageState: EMPTY });
  test('is in every page head but loads nothing before consent', async ({ page }) => {
    await asOrdinaryBrowser(page);
    const hits = [];
    page.on('request', (r) => { if (TRAVELPAYOUTS.test(r.url())) hits.push(r.url()); });
    for (const p of ['index.html', 'fr/index.html', 'es/destinations/fes.html']) {
      await page.goto(p);
      await expect(page.locator('head script#travelpayouts-site-script[type="text/plain"]'), p).toHaveAttribute('data-src', TP_SCRIPT);
      await page.waitForLoadState('networkidle');
    }
    expect(hits).toEqual([]);
  });

  test('loads once after accepting, allowed by the CSP, and partner links stay ours', async ({ page }) => {
    await asOrdinaryBrowser(page);
    await page.addInitScript(() => localStorage.setItem('dm-analytics-consent', 'granted'));
    const hits = [];
    page.on('request', (r) => { if (TRAVELPAYOUTS.test(r.url())) hits.push(r.url()); });
    const cspErrors = [];
    page.on('console', (m) => { if (/Content Security Policy/i.test(m.text())) cspErrors.push(m.text()); });
    await page.goto('destinations/ouarzazate.html');
    await expect.poll(() => page.evaluate(() => window.__tpStubRuns)).toBe(1);
    expect(hits).toEqual([TP_SCRIPT]);
    expect(cspErrors).toEqual([]);
    const link = page.locator('a[data-affiliate-href]').first();
    await expect(link).toHaveCount(1);
    const original = await link.getAttribute('href');
    await link.evaluate((a) => a.setAttribute('href', 'https://example.com/rewritten'));
    await expect(link).toHaveAttribute('href', original);
  });
});

test('site.js uses the GA4 Measurement ID', () => {
  expect(fs.readFileSync('assets/js/site.js', 'utf8')).toContain(`const ANALYTICS_ID = '${GA_ID}';`);
});

test.describe('first visit, in any time zone', () => {
  test.use({ storageState: EMPTY });
  for (const timezoneId of ['Africa/Casablanca', 'America/New_York', 'Asia/Tokyo']) {
    test.describe(timezoneId, () => {
      test.use({ timezoneId });
      test('asks first and loads nothing', async ({ page }) => {
        await asOrdinaryBrowser(page);
        const hits = trackGoogle(page);
        await page.goto('destinations/fes.html');
        await expect(page.getByRole('region', { name: 'Cookie choice' })).toBeVisible();
        await page.waitForLoadState('networkidle');
        expect(hits).toEqual([]);
        expect(await page.evaluate(() => typeof window.gtag)).toBe('undefined');
      });
    });
  }
});

test.describe('after accepting', () => {
  test.use({ storageState: EMPTY });
  test('loads Google Analytics 4, with no banner and advertising denied', async ({ page }) => {
    await asOrdinaryBrowser(page);
    await accepted(page);
    const hits = trackGoogle(page);
    const cspErrors = [];
    page.on('console', (m) => { if (/Content Security Policy/i.test(m.text())) cspErrors.push(m.text()); });
    await page.goto('destinations/fes.html');
    await expect.poll(() => hits.length).toBeGreaterThan(0);
    expect(hits[0]).toBe(GTAG);
    await expect.poll(() => page.evaluate(() => window.__googleStubRuns)).toBe(1);
    const layer = await page.evaluate(() => window.dataLayer.map((e) => (e && typeof e.length === 'number' ? Array.from(e) : e)));
    expect(layer[0]).toEqual(['consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' }]);
    expect(layer.some((e) => Array.isArray(e) && e[0] === 'config' && e[1] === GA_ID)).toBe(true);
    expect(layer.some((e) => e && e.event === 'gtm.js')).toBe(false); // the Tag Manager container is not loaded
    expect(cspErrors).toEqual([]);
    await expect(page.locator('.consent')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Cookie settings' })).toBeVisible();
  });

  test('every page loads it once, on each visit', async ({ page }) => {
    await asOrdinaryBrowser(page);
    await accepted(page);
    const hits = trackGoogle(page);
    for (const p of ['index.html', 'fr/index.html', 'es/index.html', 'privacy.html']) {
      hits.length = 0;
      await page.goto(p);
      await expect.poll(() => hits.length, p).toBe(1);
      await page.waitForLoadState('networkidle');
      expect(hits, p).toEqual([GTAG]);
    }
  });

  test('Cookie settings lets a visitor decline: cookies are removed and nothing loads again', async ({ page, context }) => {
    await asOrdinaryBrowser(page);
    await accepted(page);
    const hits = trackGoogle(page);
    await page.goto('index.html');
    await expect.poll(() => hits.length).toBe(1);
    await context.addCookies([{ name: '_ga', value: 'GA1.1.123.456', url: new URL(page.url()).origin }]);
    await page.getByRole('button', { name: 'Cookie settings' }).click();
    const banner = page.getByRole('region', { name: 'Cookie choice' });
    await expect(banner).toBeVisible();
    await expect(banner.getByRole('button', { name: 'Accept cookies' })).toBeFocused();
    await Promise.all([page.waitForEvent('load'), banner.getByRole('button', { name: 'Decline' }).click()]); // reloads to stop the tracker
    expect(await page.evaluate(() => localStorage.getItem('dm-analytics-consent'))).toBe('denied');
    expect((await context.cookies()).filter((c) => c.name.startsWith('_ga'))).toEqual([]);
    hits.length = 0;
    await page.goto('destinations/fes.html');
    await page.waitForLoadState('networkidle');
    expect(hits).toEqual([]);
    await expect(page.locator('.consent')).toHaveCount(0);
  });
});

test.describe('the banner', () => {
  test.use({ storageState: EMPTY, timezoneId: 'Europe/Paris' });

  test('asks first and loads nothing until the visitor accepts', async ({ page }) => {
    await asOrdinaryBrowser(page);
    const hits = trackGoogle(page);
    await page.goto('index.html');
    const banner = page.getByRole('region', { name: 'Cookie choice' });
    await expect(banner).toBeVisible();
    await expect(banner.getByRole('link', { name: 'Privacy notice' })).toHaveAttribute('href', 'privacy.html');
    await page.waitForLoadState('networkidle');
    expect(hits).toEqual([]);
    expect(await page.evaluate(() => document.cookie)).not.toMatch(/_ga/);
    await banner.getByRole('button', { name: 'Accept cookies' }).click();
    await expect(banner).toHaveCount(0);
    await expect.poll(() => hits).toEqual([GTAG]);
    // Remembered on the next page, in every language.
    for (const p of ['destinations/fes.html', 'fr/index.html', 'es/index.html']) {
      hits.length = 0;
      await page.goto(p);
      await expect.poll(() => hits.length, p).toBe(1);
      await expect(page.locator('.consent'), p).toHaveCount(0);
    }
  });

  test('declining loads nothing, now or on later pages, and Cookie settings can change it', async ({ page }) => {
    await asOrdinaryBrowser(page);
    const hits = trackGoogle(page);
    await page.goto('index.html');
    await page.getByRole('button', { name: 'Decline' }).click();
    await expect(page.locator('.consent')).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('dm-analytics-consent'))).toBe('denied');
    await page.goto('destinations/fes.html');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('.consent')).toHaveCount(0);
    expect(hits).toEqual([]);
    await page.getByRole('button', { name: 'Cookie settings' }).click();
    await page.getByRole('button', { name: 'Accept cookies' }).click();
    await expect.poll(() => hits).toEqual([GTAG]);
  });

  test('the banner is translated on French and Spanish pages', async ({ page }) => {
    await page.goto('fr/index.html');
    const fr = page.getByRole('region', { name: 'Choix des cookies' });
    await expect(fr).toContainText('Rien n\'est chargé sans votre accord');
    await expect(fr.getByRole('button', { name: 'Accepter la mesure d\'audience' })).toBeVisible();
    await expect(fr.getByRole('link', { name: 'Politique de confidentialité' })).toHaveAttribute('href', 'privacy.html');
    await expect(page.getByRole('button', { name: 'Paramètres des cookies' })).toBeVisible();
    await page.goto('es/index.html');
    const es = page.getByRole('region', { name: 'Elección de cookies' });
    await expect(es.getByRole('button', { name: 'Rechazar' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Configuración de cookies' })).toBeVisible();
  });

  test('the banner fits on a small screen without hiding the page behind it', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto('destinations/marrakech.html');
    const box = await page.locator('.consent').boundingBox();
    expect(box.width).toBeLessThanOrEqual(360);
    expect(box.height).toBeLessThan(640 / 2);
  });
});

test('automated browsers send nothing to Google, so tests and bots never count as visits', async ({ page }) => {
  expect(await page.evaluate(() => navigator.webdriver)).toBe(true);
  const hits = trackGoogle(page);
  await page.goto('index.html');
  await page.waitForLoadState('networkidle');
  expect(hits).toEqual([]);
  expect(await page.evaluate(() => window.dataLayer)).toBeUndefined();
});

test.describe('Tag Manager', () => {
  test.use({ storageState: EMPTY });
  test('a Tag Manager container ID also works (gtm.js), for switching back, once accepted', async ({ page }) => {
  await asOrdinaryBrowser(page);
  await accepted(page);
  const src = fs.readFileSync('assets/js/site.js', 'utf8').replace(`const ANALYTICS_ID = '${GA_ID}';`, "const ANALYTICS_ID = 'GTM-TEST000';");
  expect(src).toContain("const ANALYTICS_ID = 'GTM-TEST000';");
  await page.route('**/assets/js/site.js', (route) => route.fulfill({ contentType: 'text/javascript', body: src }));
  const hits = trackGoogle(page);
  await page.goto('index.html');
  await expect.poll(() => hits.length).toBeGreaterThan(0);
  expect(hits[0]).toBe('https://www.googletagmanager.com/gtm.js?id=GTM-TEST000');
  await expect.poll(() => page.evaluate(() => window.__googleStubRuns)).toBe(1);
  });
});

test('the privacy notice and About page describe what the site does', async ({ page }) => {
  await page.goto('privacy.html');
  const analytics = page.locator('#analytics').locator('xpath=following-sibling::ul[1]');
  await expect(analytics).toContainText('every visitor');
  await expect(analytics).not.toContainText('time zone');
  await expect(analytics).toContainText('Cookie settings');
  await expect(analytics.getByRole('link', { name: /opt-out browser add-on/ })).toHaveAttribute('href', 'https://tools.google.com/dlpage/gaoptout');
  await expect(page.locator('main')).toContainText('dm-analytics-consent');
  await expect(page.locator('main')).not.toContainText(/no cookie banner|Unsplash/i);
  await page.goto('about.html');
  await expect(page.locator('main')).toContainText('every visitor is asked first');
});
