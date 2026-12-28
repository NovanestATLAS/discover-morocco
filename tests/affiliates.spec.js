import { test, expect } from '@playwright/test';

// Partner recommendations (data/affiliates.json + recommendations.js) and consent-aware GA4 events
// (track.js). Google's scripts are stubbed locally as in analytics.spec.js, so nothing leaves the
// machine. GA4 loads only after "Accept analytics": the tests that need it accept first.
const GOOGLE = /googletagmanager\.com|google-analytics\.com|analytics\.google\.com/;
const asOrdinaryBrowser = (page) => page.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }));
// Clicks are tracked in the capture phase; stop the navigation afterwards so tests stay on the page.
const stayOnPage = (page) => page.addInitScript(() => document.addEventListener('click', (e) => e.preventDefault()));
const events = (page) => page.evaluate(() => (window.dataLayer || []).map((a) => Array.from(a)).filter((a) => a[0] === 'event').map((a) => ({ name: a[1], ...a[2] })));

const PAGES = ['destinations/marrakech.html', 'fr/destinations/fes.html', 'es/itineraries/7-days-morocco.html', 'itineraries/3-days-marrakech.html'];

const TEST_CONFIG = { providers: [
  { id: 'booking', name: 'Booking.com', category: 'accommodation', enabled: true, baseUrl: 'https://www.booking.com/index.html?aid={trackingId}', trackingId: 'TEST123', trackingParam: '', disclosureLabel: 'Affiliate link', domains: ['booking.com'] },
  { id: 'agoda', name: 'Agoda', category: 'accommodation', enabled: true, baseUrl: 'https://evil.example/agoda', trackingId: '', trackingParam: '', disclosureLabel: 'Affiliate link', domains: ['agoda.com'] },
  { id: 'getyourguide', name: 'GetYourGuide', category: 'activity', enabled: true, baseUrl: '', trackingId: '', trackingParam: '', disclosureLabel: 'Affiliate link', domains: ['getyourguide.com'] },
  { id: 'viator', name: 'Viator', category: 'activity', enabled: true, baseUrl: 'http://www.viator.com/', trackingId: '', trackingParam: '', disclosureLabel: 'Affiliate link', domains: ['viator.com'] },
  { id: 'discovercars', name: 'DiscoverCars', category: 'transport', enabled: false, baseUrl: 'https://www.discovercars.com/', trackingId: '', trackingParam: '', disclosureLabel: 'Affiliate link', domains: ['discovercars.com'] },
  { id: 'airalo', name: 'Airalo (eSIM)', category: 'transport', enabled: true, baseUrl: 'https://www.airalo.com/morocco-esim', trackingId: 'T9', trackingParam: 'ref', disclosureLabel: 'Affiliate link', domains: ['airalo.com'] },
] };
const withTestConfig = (page) => page.route('**/data/affiliates.json', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(TEST_CONFIG) }));

test.beforeEach(async ({ page }) => {
  await page.route(GOOGLE, (route) => route.fulfill({ contentType: 'text/javascript', body: 'window.__googleStubRuns = (window.__googleStubRuns || 0) + 1;' }));
});

// Shipped config: Viator, GetYourGuide and DiscoverCars are on (approved 20 Dec 2026), Stay22 since
// 28 Dec 2026 on the five places that have their own Stay22 link, the others are off.
// Each guide links to the partners' own page for its place, with the site's tracking on it. Car hire
// shows only on guides where driving helps (null below: none on city guides). Stay22: null where the
// page's place has no Stay22 link.
const SHIPPED = [
  ['destinations/marrakech.html', 'https://www.getyourguide.com/marrakech-l208/', 'https://www.viator.com/Marrakech/d5408-ttd', null, 'https://go.stay22.com/novanestatlas/KYbXKiYrf9'],
  ['fr/destinations/fes.html', 'https://www.getyourguide.com/fes-l829/', 'https://www.viator.com/Fez/d22151-ttd', null, 'https://go.stay22.com/novanestatlas/SPW6XfRkho'],
  ['es/itineraries/7-days-morocco.html', 'https://www.getyourguide.com/morocco-l169143/', 'https://www.viator.com/Morocco/d825-ttd', 'https://www.discovercars.com/morocco', null],
  ['destinations/ouarzazate.html', 'https://www.getyourguide.com/ouarzazate-l1124/', 'https://www.viator.com/Ouarzazate/d23956-ttd', 'https://www.discovercars.com/morocco', 'https://go.stay22.com/novanestatlas/mYJm7oP5yL'],
];
const STAY_BUTTON = { en: 'Search places to stay', fr: 'Rechercher un hébergement', es: 'Buscar alojamiento' };

test.describe('shipped config (approved partners only)', () => {
  for (const [p, gyg, viator, cars, stay] of SHIPPED) {
    test(`${p}: planning tips, then the approved partners for this place`, async ({ page }) => {
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      const loaded = page.waitForResponse('**/data/affiliates.json');
      await page.goto(p);
      expect((await loaded).ok()).toBe(true);
      const reco = page.locator('aside.reco');
      await expect(reco).toHaveCount(1);
      await expect(reco.locator(':scope > ul > li')).toHaveCount(3);
      await expect(reco).toBeVisible();
      for (const href of await reco.locator(':scope > ul a').evaluateAll((as) => as.map((a) => a.getAttribute('href')))) expect(href).toMatch(/^\.\.\/[a-z-]+\.html$/);
      const lang = p.startsWith('fr/') ? 'fr' : p.startsWith('es/') ? 'es' : 'en';
      const stayLinks = page.locator('.reco-partners a[data-affiliate-provider="stay22"]');
      await expect(page.locator('.reco-partners a')).toHaveCount((cars ? 3 : 2) + (stay ? 1 : 0));
      await expect(stayLinks).toHaveCount(stay ? 1 : 0);
      if (stay) {
        await expect(stayLinks).toHaveAttribute('href', stay);
        await expect(stayLinks).toHaveAttribute('rel', 'sponsored noopener');
        await expect(stayLinks).toHaveAttribute('target', '_blank');
        expect((await stayLinks.textContent()).startsWith(STAY_BUTTON[lang])).toBe(true);
      }
      const links = page.locator('.reco-partners a:not([data-affiliate-provider="stay22"])');
      const got = await links.evaluateAll((as) => as.map((a) => [a.dataset.affiliateProvider, a.href, a.rel, a.target]));
      expect(got.map((g) => g[0])).toEqual(cars ? ['getyourguide', 'viator', 'discovercars'] : ['getyourguide', 'viator']);
      expect(got[0][1]).toBe(`${gyg}?partner_id=ZACR2KK`);
      expect(got[1][1]).toBe(`${viator}?pid=P00338134&mcid=42383&medium=link&medium_version=selector&campaign=godisvermorocco`);
      if (cars) expect(got[2][1]).toBe(`${cars}?a_aid=gomorocco`);
      const cards = page.locator('.reco-partners .pcard');
      const kinds = [...(stay ? ['accommodation'] : []), 'activity', ...(cars ? ['transport'] : [])];
      expect(await cards.evaluateAll((cs) => cs.map((c) => c.dataset.kind))).toEqual(kinds);
      await expect(cards.nth(kinds.indexOf('activity')).locator('.pcard-tag')).toHaveText(lang === 'fr' ? 'Liens affiliés' : lang === 'es' ? 'Enlaces de afiliado' : 'Affiliate links');
      if (stay) await expect(cards.nth(0).locator('.pcard-tag')).toHaveText(lang === 'fr' ? 'Lien affilié' : lang === 'es' ? 'Enlace de afiliado' : 'Affiliate link');
      if (cars && lang === 'en') await expect(cards.nth(kinds.indexOf('transport')).locator('.pcard-title')).toHaveText('Car hire');
      for (const img of await cards.locator('img').all()) expect(await img.getAttribute('src')).toMatch(/assets\/photos\/[a-z0-9-]+-480\.webp$/);
      // At most one other card on the page: tours, beside the section it helps with, never at the top.
      const inline = page.locator('.reco-inline .pcard');
      await expect(inline).toHaveCount(1);
      await expect(inline).toHaveAttribute('data-kind', 'activity');
      expect(await inline.locator('a').evaluateAll((as) => as.map((a) => a.href))).toEqual(got.slice(0, 2).map((g) => g[1]));
      expect(await page.locator('main .pcard').count()).toBe(kinds.length + 1);
      for (const g of got) expect(g.slice(2)).toEqual(['sponsored noopener', '_blank']);
      await expect(page.locator('a[data-affiliate-provider="booking"], a[data-affiliate-provider="agoda"], a[data-affiliate-provider="airalo"]')).toHaveCount(0);
      expect(errors).toEqual([]);
    });
  }
});

test('desert pages show desert trips, car hire sits beside driving, info-only pages carry no offers', async ({ page }) => {
  await page.goto('destinations/merzouga.html');
  await expect(page.locator('.reco-inline .pcard-title')).toHaveText('Desert trips and camps');
  await expect(page.locator('.reco-inline .pcard img')).toHaveAttribute('src', /erg-chebbi-camels-480\.webp$/);
  await page.goto('getting-around.html');
  await expect(page.locator('.reco-partners .pcard').first()).toHaveAttribute('data-kind', 'transport');
  const inline = page.locator('#driving .reco-inline a');
  await expect(inline).toHaveCount(1);
  expect(await inline.getAttribute('href')).toBe('https://www.discovercars.com/morocco?a_aid=gomorocco');
  await expect(page.locator('main .pcard')).toHaveCount(3);
  await page.goto('es/agafay-o-sahara.html');
  await expect(page.locator('.reco-inline .pcard-title')).toHaveText('Excursiones y campamentos en el desierto');
  await expect(page.locator('.reco-inline a').first()).toHaveAttribute('href', /merzouga-l1002/);
  await page.goto('morocco-visa.html');
  await expect(page.locator('aside.reco li').first()).toBeVisible();
  await page.waitForTimeout(300);
  await expect(page.locator('a[rel~="sponsored"]')).toHaveCount(0);
});

test.describe('with partners switched on (test config)', () => {
  test('only valid providers render, with sponsored rel, new tab and disclosure', async ({ page }) => {
    await withTestConfig(page);
    await page.goto('destinations/ouarzazate.html');
    const links = page.locator('.reco-partners a');
    await expect(links).toHaveCount(2);
    expect(await links.evaluateAll((as) => as.map((a) => [a.dataset.affiliateProvider, a.href, a.rel, a.target]))).toEqual([
      ['booking', 'https://www.booking.com/index.html?aid=TEST123', 'sponsored noopener', '_blank'],
      ['airalo', 'https://www.airalo.com/morocco-esim?ref=T9', 'sponsored noopener', '_blank'],
    ]);
    await expect(page.locator('.reco-partners')).not.toContainText('commission');
    await expect(page.locator('.reco-disclosure')).toHaveCount(0);
    await expect(page.locator('.reco-partners .pcard').first().locator('.pcard-title')).toHaveText('Places to stay');
    await expect(page.locator('.reco-partners .pcard').first().locator('.pcard-tag')).toHaveText('Affiliate link');
    await expect(links.first().locator('.visually-hidden')).toHaveText(' (opens in a new tab)');
  });

  for (const [p, heading, disclosure, label] of [
    ['fr/destinations/marrakech.html', 'Réserver avec nos partenaires', 'Liens affiliés', 'Hébergement · Lien affilié'],
    ['es/itineraries/7-days-morocco.html', 'Reserva con nuestros socios', 'Enlaces de afiliado', 'Alojamiento · Enlace de afiliado'],
  ]) {
    test(`${p}: partner block is translated`, async ({ page }) => {
      await withTestConfig(page);
      await page.goto(p);
      const box = page.locator('.reco-partners');
      await expect(box.locator('h3')).toHaveText(heading);
      await expect(box).not.toContainText('commission');
      await expect(box.locator('.pcard').first()).toContainText(label.split(' · ')[0]);
      await expect(box.locator('.pcard-tag').first()).toHaveText(label.split(' · ')[1]);
      await expect(box).not.toContainText('Affiliate link');
    });
  }

  test('a broken config file shows only the tips', async ({ page }) => {
    await page.route('**/data/affiliates.json', (r) => r.fulfill({ contentType: 'application/json', body: '{not json' }));
    await page.goto('destinations/fes.html');
    await expect(page.locator('aside.reco li')).toHaveCount(3);
    await page.waitForTimeout(200);
    await expect(page.locator('a[rel~="sponsored"]')).toHaveCount(0);
  });
});

test.describe('GA4 events when analytics is accepted (ordinary browser)', () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  test.beforeEach(async ({ page }) => {
    await asOrdinaryBrowser(page); await stayOnPage(page);
    await page.addInitScript(() => localStorage.setItem('dm-analytics-consent', 'granted'));
  });

  test('one GA4 tag, affiliate and CTA clicks', async ({ page }) => {
    await withTestConfig(page);
    await page.goto('destinations/ouarzazate.html');
    await expect.poll(() => page.evaluate(() => typeof window.gtag)).toBe('function');
    await expect(page.locator('script[src*="googletagmanager.com/gtag/js"]')).toHaveCount(1);
    expect(await page.evaluate(() => window.__googleStubRuns)).toBe(1);
    await page.locator('.reco-partners a').first().click();
    await page.locator('aside.reco a[href="../routes.html"]').click();
    const ev = await events(page);
    expect(ev).toContainEqual(expect.objectContaining({ name: 'affiliate_click', provider: 'booking', affiliate_category: 'accommodation', content_context: 'ouarzazate', page_language: 'en' }));
    expect(ev).toContainEqual(expect.objectContaining({ name: 'cta_click', link_path: '/routes.html', content_context: 'ouarzazate' }));
    expect(JSON.stringify(ev)).not.toMatch(/TEST123|aid=/);
  });

  test('planner, budget estimator and route finder events', async ({ page }) => {
    await page.goto('planner.html');
    await expect.poll(() => page.evaluate(() => typeof window.gtag)).toBe('function');
    await page.locator('#print-plan').evaluate((b) => { window.print = () => {}; b.click(); });
    await page.locator('#open-maps').evaluate((a) => a.click()); // disabled until the plan is valid: not counted
    expect(await events(page)).toEqual([expect.objectContaining({ name: 'planner_interaction', action: 'print', content_context: '/planner.html' })]);

    await page.goto('fr/budget.html');
    await expect.poll(() => page.evaluate(() => typeof window.gtag)).toBe('function');
    await page.locator('#days').selectOption('7');
    await page.locator('#days').selectOption('10');
    await expect.poll(() => events(page), { timeout: 5000 }).toEqual([expect.objectContaining({ name: 'budget_estimate', trip_days: 10, page_language: 'fr' })]);

    await page.goto('es/routes.html');
    await expect.poll(() => page.evaluate(() => typeof window.gtag)).toBe('function');
    await page.locator('#route-from').selectOption('casablanca');
    await page.locator('#route-to').selectOption('rabat');
    await expect.poll(() => events(page)).toEqual([expect.objectContaining({ name: 'route_finder_search', route_from: 'casablanca', route_to: 'rabat', page_language: 'es' })]);
  });
});

test.describe('no consent (first visit, nothing accepted)', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('no GA4, no events, everything still works', async ({ page }) => {
    const hits = [];
    page.on('request', (r) => { if (GOOGLE.test(r.url())) hits.push(r.url()); });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await asOrdinaryBrowser(page);
    await stayOnPage(page);
    await withTestConfig(page);
    await page.goto('destinations/ouarzazate.html');
    await expect(page.locator('.consent')).toBeVisible();
    await expect(page.locator('.reco-partners a')).toHaveCount(2);
    await page.locator('.reco-partners a').first().click();
    await page.goto('budget.html');
    await page.locator('#days').selectOption('10');
    await expect(page.locator('#result')).toContainText('MAD');
    await page.goto('routes.html');
    await page.locator('#route-from').selectOption('casablanca');
    await page.locator('#route-to').selectOption('rabat');
    await expect(page.locator('#route-result > *').first()).toBeVisible();
    expect(await page.evaluate(() => [typeof window.gtag, (window.dataLayer || []).length])).toEqual(['undefined', 0]);
    expect(hits).toEqual([]);
    expect(errors).toEqual([]);
  });
});
