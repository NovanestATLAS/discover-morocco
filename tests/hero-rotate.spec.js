import { test, expect } from '@playwright/test';

// The main pages' big background photo changes every 5 minutes (assets/js/hero-rotate.js).
test.describe('Rotating hero photo', () => {
  test.beforeEach(({ isMobile }) => test.skip(isMobile, 'behaviour checked once'));

  for (const [path, lang] of [['index.html', 'en'], ['fr/gallery.html', 'fr'], ['es/destinations/index.html', 'es']]) {
    test(`${path}: the next photo fades in after 5 minutes, with alt text in its language`, async ({ page }) => {
      await page.clock.install();
      await page.goto(path);
      const hero = page.locator('img[data-hero-rotate]');
      await expect(hero).toHaveCount(1);
      const first = await hero.getAttribute('src');
      await page.clock.runFor(4 * 60 * 1000);
      await expect(hero).toHaveAttribute('src', first);
      await page.clock.runFor(70 * 1000);
      await expect.poll(async () => hero.last().getAttribute('src')).not.toBe(first);
      await page.clock.runFor(2000);
      await expect(hero).toHaveCount(1);
      const alt = await hero.getAttribute('alt');
      expect(alt.length).toBeGreaterThan(10);
      if (lang === 'fr') expect(alt).toMatch(/\b(le|la|les|des|du|de|un|une)\b/i);
      if (lang === 'es') expect(alt).toMatch(/\b(el|la|los|las|del|de|un|una)\b/i);
    });
  }

  test('nothing rotates when the visitor prefers reduced motion', async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.clock.install();
    await page.goto('index.html');
    const src = await page.locator('img[data-hero-rotate]').getAttribute('src');
    await page.clock.runFor(11 * 60 * 1000);
    await expect(page.locator('img[data-hero-rotate]')).toHaveAttribute('src', src);
    await context.close();
  });
});
