// Installable web app: manifest per language, icons, service worker and the hidden-by-default header button.
import { test, expect } from '@playwright/test';

for (const [path, manifest, start] of [['', 'manifest.webmanifest', '/'], ['fr/', 'manifest-fr.webmanifest', '/fr/'], ['es/', 'manifest-es.webmanifest', '/es/']]) {
  test(`${path || 'en '}home links its manifest and its icons load`, async ({ page, request }) => {
    await page.goto(path);
    const href = await page.locator('link[rel="manifest"]').getAttribute('href');
    expect(href.endsWith(manifest)).toBe(true);
    const res = await request.get(manifest);
    expect(res.ok()).toBe(true);
    const m = await res.json();
    expect(m.start_url.startsWith(start)).toBe(true);
    expect(m.display).toBe('standalone');
    for (const icon of m.icons) expect((await request.get(icon.src.slice(1))).ok()).toBe(true);
    // No install prompt in a test browser, so the button stays hidden (no dead control).
    await expect(page.locator('[data-install]')).toBeHidden();
  });
}

test.describe('service worker', () => {
  test.use({ serviceWorkers: 'allow' });
  test('registers and controls the page after a reload', async ({ page }) => {
    await page.goto('');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await expect(page.locator('h1').first()).toBeVisible();
  });
});
