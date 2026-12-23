import { test, expect } from '@playwright/test';
import { ALL_PAGES, langOf } from './site.js';

test.describe('navigation and links', () => {
  test('every internal link and anchor on every page resolves', async ({ page, request, baseURL }) => {
    // Loops over every page in all three languages, so it needs more than the default 30 s on CI.
    test.slow();
    const checked = new Map();
    const problems = [];
    for (const p of ALL_PAGES) {
      await page.goto(p);
      const links = await page.$$eval('a[href]', (as) => as.map((a) => ({ href: a.href, text: a.textContent.trim().slice(0, 40) })));
      for (const { href, text } of links) {
        if (!href.startsWith(new URL(baseURL).origin)) continue;
        const [url, hash] = href.split('#');
        if (!checked.has(url)) checked.set(url, (await request.get(url)).status());
        if (checked.get(url) !== 200) problems.push(`${p}: "${text}" -> ${href} (${checked.get(url)})`);
        else if (hash) {
          const res = await request.get(url);
          if (!(await res.text()).includes(`id="${hash}"`)) problems.push(`${p}: "${text}" -> missing #${hash}`);
        }
      }
    }
    expect(problems).toEqual([]);
  });

  test('main navigation is identical on every page and marks the current section', async ({ page }) => {
    // Loops over every page in all three languages, so it needs more than the default 30 s on CI.
    test.slow();
    // Travel tips and Getting around sit under Essentials; About is linked from the footer only.
    const expected = { 'destinations/': 'destinations', 'history.html': 'history', 'sahara.html': 'history', 'itineraries.html': 'itineraries', 'planner.html': 'planner', 'essentials.html': 'essentials', 'getting-around.html': 'essentials', 'routes.html': 'essentials', 'in-morocco.html': 'essentials', 'travel-tips.html': 'essentials', 'best-time-to-visit.html': 'essentials', 'marrakech-in-december-christmas.html': 'essentials', 'noel-a-marrakech.html': 'essentials', 'ramadan-in-morocco.html': 'essentials', 'ramadan-au-maroc.html': 'essentials', 'ramadan-en-marruecos.html': 'essentials', 'morocco-visa.html': 'essentials', 'visa-maroc.html': 'essentials', 'visado-marruecos.html': 'essentials', 'morocco-airports.html': 'essentials', 'aeroports-maroc.html': 'essentials', 'aeropuertos-marruecos.html': 'essentials', 'where-to-go-by-month.html': 'essentials', 'ou-partir-selon-le-mois.html': 'essentials', 'donde-ir-segun-el-mes.html': 'essentials', 'road-trip-planner.html': 'essentials', 'road-trip-maroc.html': 'essentials', 'road-trip-marruecos.html': 'essentials', 'compare-transport.html': 'essentials', 'sahara-from-marrakech-3-days.html': 'itineraries', 'sahara-depuis-marrakech-3-jours.html': 'itineraries', 'sahara-desde-marrakech-3-dias.html': 'itineraries', 'chefchaouen-day-trip.html': 'itineraries', 'excursion-chefchaouen.html': 'itineraries', 'excursion-a-chefchaouen.html': 'itineraries', 'what-to-pack-for-morocco.html': 'essentials', 'que-mettre-dans-sa-valise-maroc.html': 'essentials', 'que-llevar-a-marruecos.html': 'essentials', 'comparer-les-transports.html': 'essentials', 'comparar-transportes.html': 'essentials', 'morocco-scams.html': 'essentials', 'arnaques-maroc.html': 'essentials', 'estafas-marruecos.html': 'essentials', 'marrakech-or-fes.html': 'essentials', 'marrakech-ou-fes.html': 'essentials', 'marrakech-o-fez.html': 'essentials', 'agafay-or-sahara.html': 'essentials', 'agafay-ou-sahara.html': 'essentials', 'agafay-o-sahara.html': 'essentials', 'what-to-wear-in-morocco.html': 'essentials', 'que-porter-au-maroc.html': 'essentials', 'que-ponerse-en-marruecos.html': 'essentials', 'morocco-in-winter.html': 'essentials', 'maroc-en-hiver.html': 'essentials', 'marruecos-en-invierno.html': 'essentials', 'morocco-in-autumn.html': 'essentials', 'maroc-en-automne.html': 'essentials', 'marruecos-en-otono.html': 'essentials', 'is-morocco-safe.html': 'essentials', 'le-maroc-est-il-sur.html': 'essentials', 'es-seguro-marruecos.html': 'essentials', 'morocco-in-spring.html': 'essentials', 'easter-in-morocco.html': 'essentials', 'morocco-holidays-2027.html': 'essentials', 'paques-au-maroc.html': 'essentials', 'semana-santa-en-marruecos.html': 'essentials', 'jours-feries-maroc-2027.html': 'essentials', 'festivos-marruecos-2027.html': 'essentials', 'maroc-au-printemps.html': 'essentials', 'marruecos-en-primavera.html': 'essentials', 'morocco-in-summer.html': 'essentials', 'maroc-en-ete.html': 'essentials', 'marruecos-en-verano.html': 'essentials', 'navidad-en-marrakech.html': 'essentials', 'where-to-stay.html': 'essentials', 'travel-with-confidence.html': 'essentials', 'day-trips-from-marrakech.html': 'itineraries', 'sahara-desert-guide.html': 'itineraries', 'desert-sahara-maroc.html': 'itineraries', 'desierto-sahara-marruecos.html': 'itineraries', 'moroccan-food.html': 'food', 'gallery.html': 'gallery', 'discover-islam.html': 'islam', 'decouvrir-l-islam.html': 'islam', 'descubrir-el-islam.html': 'islam' };
    const reference = {};
    for (const p of ALL_PAGES) {
      const lang = langOf(p);
      const en = lang === 'en' ? p : p.slice(lang.length + 1);
      await page.goto(p);
      const labels = await page.locator('#site-nav a').allTextContents();
      reference[lang] ??= labels;
      expect(labels, p).toEqual(reference[lang]);
      const current = await page.locator('#site-nav a[aria-current]').evaluateAll((as) => as.map((a) => a.dataset.nav));
      const want = en.startsWith('destinations/') ? 'destinations' : en.startsWith('itineraries/') ? 'itineraries' : expected[en];
      expect(current, p).toEqual(want ? [want] : []);
      // The logo always leads back to this site's homepage (not the host root).
      const home = await page.locator('header .brand').evaluate((a) => a.href);
      expect(new URL(home).pathname, p).toBe(new URL(page.url()).pathname.replace(/[^/]*$/, '').replace(/(destinations|traveller-experiences|itineraries)\/$/, ''));
    }
  });

  test('unknown URLs get the site 404 page with working links', async ({ page, request, baseURL }) => {
    const res = await request.get('destinations/does-not-exist/deeper.html');
    expect(res.status()).toBe(404);
    await page.goto('destinations/does-not-exist/deeper.html');
    await expect(page.locator('h1')).toHaveText('This page has wandered off.');
    await page.getByRole('link', { name: 'Trip planner' }).first().click();
    await expect(page).toHaveURL(baseURL + 'planner.html');
  });

  test('skip link moves focus to main content', async ({ page, isMobile }) => {
    test.skip(isMobile, 'keyboard test');
    await page.goto('itineraries.html');
    await page.keyboard.press('Tab');
    await expect(page.locator('.skip-link')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#main$/);
  });
});

test.describe('mobile menu', () => {
  test.beforeEach(({ isMobile }) => test.skip(!isMobile, 'mobile only'));

  test('opens, closes with Escape and returns focus, closes after choosing a link', async ({ page, baseURL }) => {
    await page.goto('about.html');
    const button = page.getByRole('button', { name: 'Menu' });
    const nav = page.locator('#site-nav');
    await expect(nav).toBeHidden();
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await button.tap();
    await expect(nav).toBeVisible();
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(nav).toBeHidden();
    await expect(button).toBeFocused();
    await button.tap();
    await nav.getByRole('link', { name: 'Itineraries' }).tap();
    await expect(page).toHaveURL(baseURL + 'itineraries.html');
  });

  test('closes when tapping outside', async ({ page }) => {
    await page.goto('');
    await page.getByRole('button', { name: 'Menu' }).tap();
    await expect(page.locator('#site-nav')).toBeVisible();
    const { width, height } = page.viewportSize();
    await page.touchscreen.tap(width / 2, height - 20); // below the open menu panel
    await expect(page.locator('#site-nav')).toBeHidden();
  });
});
