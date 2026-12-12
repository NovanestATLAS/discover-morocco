import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { AxeBuilder } from '@axe-core/playwright';

// Google Analytics stays off until a Measurement ID is set in assets/js/site.js. These tests check
// both states. For the "configured" state they serve a copy of site.js with a made-up test ID and
// answer Google's script URL locally, so no request leaves the machine.
const TEST_ID = 'G-TEST000000';
const GOOGLE = /googletagmanager\.com|google-analytics\.com/;

function trackGoogle(page) {
  const hits = [];
  page.on('request', (r) => { if (GOOGLE.test(r.url())) hits.push(r.url()); });
  return hits;
}

test.describe('analytics, as shipped (no Measurement ID)', () => {
  test('no banner, no Google request and no cookie', async ({ page, context }) => {
    const hits = trackGoogle(page);
    await page.goto('index.html');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('.consent')).toHaveCount(0);
    await expect(page.locator('[data-consent-open]')).toBeHidden();
    expect(hits).toEqual([]);
    expect((await context.cookies()).filter((c) => c.name.startsWith('_ga'))).toEqual([]);
  });

  test('site.js ships with an empty ID', () => {
    expect(fs.readFileSync('assets/js/site.js', 'utf8')).toMatch(/const GA_ID = '';/);
  });
});

test.describe('analytics, once a Measurement ID is set', () => {
  test.use({ bypassCSP: true }); // the live CSP is widened for Google only when analytics is switched on

  test.beforeEach(async ({ page }) => {
    const src = fs.readFileSync('assets/js/site.js', 'utf8').replace("const GA_ID = '';", `const GA_ID = '${TEST_ID}';`);
    await page.route('**/assets/js/site.js', (route) => route.fulfill({ contentType: 'text/javascript', body: src }));
    await page.route(GOOGLE, (route) => route.fulfill({ contentType: 'text/javascript', body: '/* stub */' }));
  });

  test('asks first, loads nothing on Decline, and remembers the choice', async ({ page }) => {
    const hits = trackGoogle(page);
    await page.goto('index.html');
    const banner = page.locator('.consent');
    await expect(banner).toBeVisible();
    await expect(banner.getByRole('link', { name: 'Privacy notice' })).toHaveAttribute('href', 'privacy.html');
    expect(hits).toEqual([]);
    await banner.getByRole('button', { name: 'Decline' }).click();
    await expect(banner).toHaveCount(0);
    await page.reload();
    await page.waitForLoadState('networkidle');
    await expect(page.locator('.consent')).toHaveCount(0);
    expect(hits).toEqual([]);
  });

  test('Accept loads Google Analytics, and Cookie settings reopens the choice', async ({ page }) => {
    const hits = trackGoogle(page);
    await page.goto('destinations/fes.html');
    await page.locator('.consent').getByRole('button', { name: 'Accept analytics' }).click();
    await expect.poll(() => hits.length).toBeGreaterThan(0);
    expect(hits[0]).toContain(`id=${TEST_ID}`);
    expect(await page.evaluate(() => Array.isArray(window.dataLayer))).toBe(true);

    // Next page: loads straight away, no banner.
    hits.length = 0;
    await page.goto('index.html');
    await expect.poll(() => hits.length).toBeGreaterThan(0);
    await expect(page.locator('.consent')).toHaveCount(0);

    const settings = page.locator('[data-consent-open]');
    await settings.scrollIntoViewIfNeeded();
    await expect(settings).toBeVisible();
    await settings.click();
    await expect(page.locator('.consent')).toBeVisible();
    await expect(page.locator('.consent button').first()).toBeFocused();
  });

  test('the banner is accessible and fits small screens', async ({ page }) => {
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
});
