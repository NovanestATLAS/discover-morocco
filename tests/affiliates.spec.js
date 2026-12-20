import { test, expect } from '@playwright/test';

// Partner recommendations (data/affiliates.json + recommendations.js) and consent-aware GA4 events
// (track.js). Google's scripts are stubbed locally as in analytics.spec.js, so nothing leaves the
// machine. The suite runs in UTC, where GA4 loads on the first visit for an ordinary browser.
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

// Shipped config: Viator, GetYourGuide and DiscoverCars are on (approved 20 Dec 2026), the others are off.
// Each guide links to the partners' own page for its place, with the site's tracking on it.
const SHIPPED = [
  ['destinations/marrakech.html', 'https://www.getyourguide.com/marrakech-l208/', 'https://www.viator.com/Marrakech/d5408-ttd', 'https://www.discovercars.com/morocco/marrakech'],
  ['fr/destinations/fes.html', 'https://www.getyourguide.com/fes-l829/', 'https://www.viator.com/Fez/d22151-ttd', 'https://www.discovercars.com/morocco/fez'],
  ['es/itineraries/7-days-morocco.html', 'https://www.getyourguide.com/morocco-l169143/', 'https://www.viator.com/Morocco/d825-ttd', 'https://www.discovercars.com/morocco'],
  ['itineraries/3-days-marrakech.html', 'https://www.getyourguide.com/marrakech-l208/', 'https://www.viator.com/Marrakech/d5408-ttd', 'https://www.discovercars.com/morocco/marrakech'],
];

test.describe('shipped config (approved partners only)', () => {
  for (const [p, gyg, viator, cars] of SHIPPED) {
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
      const links = page.locator('.reco-partners a');
      await expect(links).toHaveCount(3);
      const got = await links.evaluateAll((as) => as.map((a) => [a.dataset.affiliateProvider, a.href, a.rel, a.target]));
      expect(got.map((g) => g[0])).toEqual(['getyourguide', 'viator', 'discovercars']);
      expect(got[0][1]).toBe(`${gyg}?partner_id=ZACR2KK`);
      expect(got[1][1].startsWith(`${viator}?pid=P00338134&mcid=42383&medium=link`)).toBe(true);
      expect(got[2][1]).toBe(`${cars}?a_aid=gomorocco`);
      if (!p.startsWith('fr/') && !p.startsWith('es/')) await expect(page.locator('.reco-partners li').nth(2)).toContainText('Car hire · Affiliate link');
      if (p.startsWith('fr/')) await expect(page.locator('.reco-partners li').nth(2)).toContainText('Location de voiture · Lien affilié');
      for (const g of got) expect(g.slice(2)).toEqual(['sponsored noopener', '_blank']);
      await expect(page.locator('a[data-affiliate-provider="booking"], a[data-affiliate-provider="agoda"], a[data-affiliate-provider="airalo"]')).toHaveCount(0);
      expect(errors).toEqual([]);
    });
  }
});

test.describe('with partners switched on (test config)', () => {
  test('only valid providers render, with sponsored rel, new tab and disclosure', async ({ page }) => {
    await withTestConfig(page);
    await page.goto('destinations/marrakech.html');
    const links = page.locator('.reco-partners a');
    await expect(links).toHaveCount(2);
    expect(await links.evaluateAll((as) => as.map((a) => [a.dataset.affiliateProvider, a.href, a.rel, a.target]))).toEqual([
      ['booking', 'https://www.booking.com/index.html?aid=TEST123', 'sponsored noopener', '_blank'],
      ['airalo', 'https://www.airalo.com/morocco-esim?ref=T9', 'sponsored noopener', '_blank'],
    ]);
    await expect(page.locator('.reco-partners')).toContainText('Affiliate links: if you book through them, Discover Morocco may earn a commission');
    await expect(page.locator('.reco-partners li').first()).toContainText('Places to stay · Affiliate link');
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
      await expect(box.locator('.reco-disclosure')).toContainText(disclosure);
      await expect(box.locator('li').first()).toContainText(label);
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

test.describe('GA4 events when analytics is allowed (UTC, ordinary browser)', () => {
  test.beforeEach(async ({ page }) => { await asOrdinaryBrowser(page); await stayOnPage(page); });

  test('one GA4 tag, affiliate and CTA clicks', async ({ page }) => {
    await withTestConfig(page);
    await page.goto('destinations/marrakech.html');
    await expect.poll(() => page.evaluate(() => typeof window.gtag)).toBe('function');
    await expect(page.locator('script[src*="googletagmanager.com/gtag/js"]')).toHaveCount(1);
    expect(await page.evaluate(() => window.__googleStubRuns)).toBe(1);
    await page.locator('.reco-partners a').first().click();
    await page.locator('aside.reco a[href="../routes.html"]').click();
    const ev = await events(page);
    expect(ev).toContainEqual(expect.objectContaining({ name: 'affiliate_click', provider: 'booking', affiliate_category: 'accommodation', content_context: 'marrakech', page_language: 'en' }));
    expect(ev).toContainEqual(expect.objectContaining({ name: 'cta_click', link_path: '/routes.html', content_context: 'marrakech' }));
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

test.describe('no consent (Europe/Paris, nothing accepted)', () => {
  test.use({ timezoneId: 'Europe/Paris' });

  test('no GA4, no events, everything still works', async ({ page }) => {
    const hits = [];
    page.on('request', (r) => { if (GOOGLE.test(r.url())) hits.push(r.url()); });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await asOrdinaryBrowser(page);
    await stayOnPage(page);
    await withTestConfig(page);
    await page.goto('destinations/marrakech.html');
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
