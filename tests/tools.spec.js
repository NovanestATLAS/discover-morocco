import { test, expect } from '@playwright/test';

const fmt = (n) => new Intl.NumberFormat('en-US').format(n);
const RANGES = { budget: [250, 400], mid: [500, 850], comfort: [950, 1600] };

test.describe('homepage budget estimator', () => {
  test('every preset combination gives the correct total', async ({ page, isMobile }) => {
    test.skip(isMobile, 'arithmetic checked once');
    await page.goto('');
    for (const [style, [lo, hi]] of Object.entries(RANGES)) {
      for (const days of [3, 5, 7, 10, 14]) {
        for (const people of [1, 2, 3, 4, 5, 6]) {
          await page.selectOption('#style', style);
          await page.selectOption('#days', String(days));
          await page.selectOption('#people', String(people));
          await expect(page.locator('#result')).toContainText(`Indicative total: ${fmt(lo * days * people)}–${fmt(hi * days * people)} MAD`);
        }
      }
    }
  });

  test('updates live, works with the button and supports a custom daily budget', async ({ page }) => {
    await page.goto('');
    const result = page.locator('#result');
    await expect(result).toHaveText('Choose your preferences to see an indicative total.');
    await page.getByRole('button', { name: /Estimate my trip/ }).click();
    await expect(result).toContainText('Indicative total: 7,000–11,900 MAD for 2 travellers over 7 days');
    await page.selectOption('#style', 'custom');
    await expect(page.locator('#custom-min')).toBeVisible();
    await expect(result).toContainText('Enter your own daily amount');
    await page.fill('#custom-min', '600');
    await expect(result).toContainText('Indicative total: 8,400 MAD for 2 travellers over 7 days');
    await page.fill('#custom-max', '400');
    await expect(result).toContainText('5,600–8,400 MAD'); // reversed bounds are normalised
    await page.selectOption('#style', 'budget');
    await expect(page.locator('#custom-min')).toBeHidden();
  });
});

test.describe('trip planner', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('planner.html');
    await page.evaluate(() => localStorage.removeItem('dm-trip-plan'));
    await page.goto('planner.html');
  });

  const addStop = async (page, value, other) => {
    await page.selectOption('#add-place', value);
    if (other) await page.fill('#other-place', other);
    await page.getByRole('button', { name: 'Add stop' }).click();
  };

  test('builds a route, checks nights against guide suggestions and estimates a budget', async ({ page }) => {
    await expect(page.locator('#plan-status')).toHaveText('Add your first stop to start building a route.');
    await expect(page.locator('#custom-range, #trip-custom')).toBeHidden();
    await expect(page.locator('#open-maps')).toHaveAttribute('aria-disabled', 'true');

    await addStop(page, 'marrakech');
    await addStop(page, 'essaouira');
    const stops = page.locator('#stop-list > li');
    await expect(stops).toHaveCount(2);
    await expect(stops.nth(0)).toContainText('Marrakech');
    await expect(stops.nth(0)).toContainText('Guide suggests 2–4 days');
    await expect(page.locator('#plan-status')).toHaveText('3 nights still to allocate.');
    await expect(page.locator('#sum-allocated')).toHaveText('4 of 7');
    await expect(page.locator('#sum-budget')).toHaveText('7,000–11,900 MAD');

    // Too short a stay is flagged.
    const nights = page.getByLabel('Nights in Essaouira');
    await nights.fill('1');
    await nights.press('Tab');
    await expect(stops.nth(1).locator('.stop-hint')).toHaveClass(/warn/);
    await expect(stops.nth(1)).toContainText('Shorter than suggested');

    await page.getByLabel('Nights in Marrakech').fill('4');
    await page.getByLabel('Nights in Marrakech').press('Tab');
    await page.getByLabel('Nights in Essaouira').fill('3');
    await page.getByLabel('Nights in Essaouira').press('Tab');
    await expect(page.locator('#plan-status')).toHaveText('All 7 nights are allocated.');
    await expect(page.locator('#plan-status')).toHaveClass(/ok/);

    await addStop(page, 'fes');
    await expect(page.locator('#plan-status')).toHaveText('2 nights over your trip length.');
  });

  test('reorders, removes, opens Google Maps directions in order', async ({ page }) => {
    await addStop(page, 'marrakech');
    await addStop(page, 'merzouga');
    await addStop(page, 'fes');
    await page.getByRole('button', { name: 'Move Fes earlier' }).click();
    await expect(page.locator('#stop-list .stop-name')).toHaveText(['Marrakech', 'Fes', 'Merzouga & the Sahara']);
    const href = await page.locator('#open-maps').getAttribute('href');
    const url = new URL(href);
    expect(url.origin + url.pathname).toBe('https://www.google.com/maps/dir/');
    expect(url.searchParams.get('api')).toBe('1');
    expect(url.searchParams.get('origin')).toBe('Marrakech, Morocco');
    expect(url.searchParams.get('waypoints')).toBe('Fes, Morocco');
    expect(url.searchParams.get('destination')).toBe('Merzouga, Morocco');
    await expect(page.locator('#open-maps')).toHaveAttribute('rel', 'noopener');
    await page.getByRole('button', { name: 'Remove Fes' }).click();
    await expect(page.locator('#stop-list .stop-name')).toHaveText(['Marrakech', 'Merzouga & the Sahara']);
    await expect(page.locator('#add-place')).toBeFocused();
  });

  test('custom places, custom budget and validation', async ({ page }) => {
    await page.selectOption('#add-place', 'other');
    await page.fill('#other-place', 'St. Louis_x-y');
    await page.getByRole('button', { name: 'Add stop' }).click();
    await page.reload(); // names with separator characters survive the URL round trip
    await expect(page.locator('#stop-list .stop-name')).toHaveText(['St. Louis_x-y']);
    await page.getByRole('button', { name: 'Remove St. Louis_x-y' }).click();
    await page.selectOption('#add-place', 'other');
    await page.getByRole('button', { name: 'Add stop' }).click();
    await expect(page.locator('#other-place')).toHaveAttribute('aria-invalid', 'true');
    await page.fill('#other-place', 'Rabat');
    await page.getByRole('button', { name: 'Add stop' }).click();
    await expect(page.locator('#stop-list')).toContainText('Rabat');
    await expect(page.locator('#stop-list')).toContainText('No GoDiscoverMorocco.com guide yet');
    await page.selectOption('#trip-style', 'custom');
    await expect(page.locator('#trip-custom-min')).toBeVisible();
    await expect(page.locator('#sum-budget')).toHaveText('—');
    await page.fill('#trip-custom-min', '300');
    await page.locator('#trip-custom-min').press('Tab');
    await expect(page.locator('#sum-budget')).toHaveText('4,200 MAD');
  });

  test('plan survives reload, is shareable by URL and can be cleared', async ({ page, context, browserName }) => {
    await addStop(page, 'chefchaouen');
    await addStop(page, 'fes');
    await page.fill('#trip-people', '3');
    await page.locator('#trip-people').press('Tab');
    expect(page.url()).toContain('r=chefchaouen.1_fes.2');
    const shared = page.url();

    await page.reload();
    await expect(page.locator('#stop-list .stop-name')).toHaveText(['Chefchaouen', 'Fes']);
    await expect(page.locator('#trip-people')).toHaveValue('3');

    // Opening the shared link in a fresh browser context reproduces the plan.
    const other = await (await page.context().browser().newContext()).newPage();
    await other.goto(shared);
    await expect(other.locator('#stop-list .stop-name')).toHaveText(['Chefchaouen', 'Fes']);
    await other.context().close();

    if (browserName === 'chromium') {
      await context.grantPermissions(['clipboard-read', 'clipboard-write']);
      await page.getByRole('button', { name: 'Copy share link' }).click();
      await expect(page.locator('#copy-status')).toHaveText(/Link copied/);
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(page.url());
    }

    await page.getByRole('button', { name: 'Clear plan' }).click();
    await expect(page.locator('#stop-list > li')).toHaveCount(0);
    await page.reload();
    await expect(page.locator('#stop-list > li')).toHaveCount(0);
  });

  test('the ready-made Sahara route has a map, linked journeys and where to stay', async ({ page }) => {
    await page.goto('planner.html?n=6&p=2&s=mid&r=marrakech.1_ouarzazate.1_merzouga.1_marrakech.1_essaouira.2');
    const stops = page.locator('#stop-list > li');
    await expect(stops).toHaveCount(5);
    // Marrakech is judged on its two nights in total; one night at Merzouga is flagged.
    await expect(stops.nth(0).locator('.stop-hint')).not.toHaveClass(/warn/);
    await expect(stops.nth(3).locator('.stop-hint')).not.toHaveClass(/warn/);
    await expect(stops.nth(2).locator('.stop-hint')).toHaveClass(/warn/);
    await expect(page.locator('#plan-status')).toHaveText('All 6 nights are allocated.');
    const glance = page.locator('#itin-glance');
    await expect(glance.locator('svg.rm')).toBeVisible();
    await expect(glance.locator('.rm-stop')).toHaveCount(4);
    await expect(glance.locator('tbody tr')).toHaveCount(5);
    await expect(glance.locator('a[href="routes.html#ouarzazate-merzouga"]')).toHaveCount(1);
    await expect(glance.locator('a[href="where-to-stay.html#merzouga-camp"]')).toHaveCount(1);
    await expect(page.locator('#itin-days a[href="routes.html#marrakech-merzouga"]')).toHaveCount(1);
    await expect(page.locator('#itinerary')).not.toContainText('Our route finder does not cover this journey yet.');
    await expect(page.locator('#itin-stops')).toContainText('Where to stay in Essaouira');
    await expect(page.locator('#itin-days > li')).toHaveCount(7);
  });

  test('the Sahara route page links to the planner and can be printed', async ({ page }) => {
    await page.goto('itineraries/7-days-marrakech-sahara-essaouira.html');
    await expect(page.locator('svg.rm')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Print this route' })).toBeVisible();
    await page.getByRole('link', { name: 'Open this route in the trip planner' }).click();
    await expect(page.locator('#stop-list > li')).toHaveCount(5);
  });

  test('"Add to your trip planner" links from guides append without wiping the plan', async ({ page, baseURL }) => {
    await addStop(page, 'marrakech');
    await page.goto('destinations/fes.html');
    await page.getByRole('link', { name: 'Add Fes to your trip planner' }).click();
    await expect(page).toHaveURL(/planner\.html\?.*r=marrakech\.2_fes\.2/);
    await expect(page.locator('#copy-status')).toHaveText('Fes was added to your plan.');
    await page.goto(baseURL + 'planner.html?add=fes'); // adding twice does not duplicate
    await expect(page.locator('#stop-list > li')).toHaveCount(2);
  });

  test('hostile or malformed URLs are rendered safely', async ({ page }) => {
    const evil = encodeURIComponent('<img src=x onerror=alert(1)>');
    let dialog = false;
    page.on('dialog', async (d) => { dialog = true; await d.dismiss(); });
    await page.goto(`planner.html?n=999&p=-4&s=nope&r=o-${evil}.3_unknown.2_fes.abc_o-%E0%A4%A.1`);
    await expect(page.locator('#trip-nights')).toHaveValue('30');
    await expect(page.locator('#trip-people')).toHaveValue('1');
    await expect(page.locator('#trip-style')).toHaveValue('mid');
    await expect(page.locator('#stop-list .stop-name')).toHaveText(['<img src=x onerror=alert(1)>', 'Fes']);
    expect(await page.locator('#stop-list img').count()).toBe(0);
    expect(dialog).toBe(false);
  });

  test('is usable at phone width', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'mobile only');
    await addStop(page, 'marrakech');
    await addStop(page, 'fes');
    const box = await page.getByRole('button', { name: 'Remove Fes' }).boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(32);
    expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize().width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
  test('shows a night-by-night schedule that matches the trip length, and can fix a mismatch', async ({ page }) => {
    await page.fill('#trip-nights', '8'); await page.press('#trip-nights', 'Tab');
    await addStop(page, 'marrakech'); // 2 nights
    await addStop(page, 'merzouga'); // 2
    await addStop(page, 'fes'); // 2
    const days = page.locator('#plan-days > li');
    await expect(days).toHaveText(['Nights 1–2: Marrakech', 'Nights 3–4: Merzouga & the Sahara', 'Nights 5–6: Fes', 'Nights 7–8: not planned yet']);
    await expect(page.locator('#sum-budget')).toHaveText('8,000–13,600 MAD'); // 500–850 MAD × 8 nights × 2 people
    await page.getByRole('button', { name: 'Set trip length to 6 nights' }).click();
    await expect(page.locator('#trip-nights')).toHaveValue('6');
    await expect(page.locator('#plan-status')).toHaveText('All 6 nights are allocated.');
    await expect(days).toHaveCount(3);
    await expect(page.locator('#fix-nights-wrap')).toBeHidden();
    await expect(page.locator('#sum-budget')).toHaveText('6,000–10,200 MAD');
    await expect(page).toHaveURL(/n=6/);
    // Too many nights: the schedule marks the nights beyond the trip.
    await page.locator('#stop-list input[type=number]').first().fill('4');
    await page.locator('#stop-list input[type=number]').first().press('Tab');
    await expect(page.locator('#plan-status')).toHaveText('2 nights over your trip length.');
    await expect(page.getByRole('button', { name: 'Set trip length to 8 nights' })).toBeVisible();
  });

  test('on a phone, the stop controls are big enough to tap and nothing scrolls sideways', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile');
    await addStop(page, 'marrakech');
    await addStop(page, 'fes');
    for (const box of await page.locator('#stop-list .icon-btn, #stop-list input').evaluateAll((els) => els.map((e) => e.getBoundingClientRect()))) {
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    await expect(page.getByText('The interactive planner needs JavaScript')).toBeHidden();
  });

  test('prints the schedule, the Google Maps route and the plan link', async ({ page }) => {
    await addStop(page, 'marrakech');
    await addStop(page, 'essaouira');
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('#print-maps')).toBeVisible();
    await expect(page.locator('#print-maps')).toContainText('https://www.google.com/maps/dir/?api=1&origin=Marrakech');
    await expect(page.locator('#print-link')).toContainText('planner.html?n=7');
    await expect(page.locator('#itin-days > li').first()).toBeVisible();
    await expect(page.locator('.add-stop')).toBeHidden();
    await expect(page.locator('.plan-form')).toBeHidden();
    await expect(page.locator('#print-head')).toHaveText('My Morocco trip · 7 nights · 2 travellers · Mid-range');
  });

  test('turns one stop into a day-by-day plan with walking routes, without a pointless trip route', async ({ page }) => {
    await page.goto('planner.html?n=3&p=2&s=budget&r=marrakech.3');
    const days = page.locator('#itin-days > li');
    await expect(days).toHaveCount(4);
    await expect(days.nth(0)).toContainText('Day 1 · Marrakech');
    await expect(days.nth(0)).toContainText('Evening: Jemaa el-Fnaa');
    await expect(days.nth(1)).toContainText('Morning on foot');
    await expect(days.nth(1)).toContainText('Bahia Palace');
    await expect(days.nth(1)).toContainText('Time to allow: About an hour.');
    await expect(days.nth(1)).toContainText('Afternoon on foot');
    await expect(days.nth(2)).toContainText('Majorelle Garden');
    await expect(days.nth(3)).toContainText('Leave Marrakech');
    const walk = new URL(await days.nth(1).locator('.itin-walk a').first().getAttribute('href'));
    expect(walk.searchParams.get('travelmode')).toBe('walking');
    expect(walk.searchParams.get('origin')).toBe('Jemaa el-Fnaa Marrakech');
    expect(walk.searchParams.get('waypoints')).toBe('Koutoubia Mosque Marrakech|Bahia Palace Marrakech|El Badi Palace Marrakech');
    expect(walk.searchParams.get('destination')).toBe('Saadian Tombs Marrakech');
    // The guide's details come with it, links included.
    const stop = page.locator('#itin-stops .itin-stop');
    await expect(stop).toContainText('What to see in Marrakech');
    await expect(stop).toContainText('tickets.jardinmajorelle.com');
    await expect(stop).not.toContainText('opens in a new tab)tickets');
    // A single place is not a route: no "open route" button, and nothing about it in print.
    await expect(page.locator('#open-maps-wrap')).toBeHidden();
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('#print-maps')).toHaveText('');
    await expect(days.nth(1)).toBeVisible();
  });

  test('adds the transfer between stops from the route finder', async ({ page }) => {
    await page.goto('planner.html?n=5&p=2&s=mid&r=marrakech.2_fes.2_o-Ifrane%20lake.1');
    const days = page.locator('#itin-days > li');
    await expect(days).toHaveCount(6);
    await expect(days.nth(2)).toContainText('Travel from Marrakech to Fes.');
    await expect(days.nth(2).locator('.itin-leg')).toContainText('ONCF train');
    await expect(days.nth(2).locator('.itin-leg a[href="https://www.oncf.ma/"]')).toHaveCount(1);
    await expect(days.nth(3)).toContainText('Morning on foot: down the main souk street');
    // Two nights in Marrakech: one full day, so the Majorelle half-day is offered as an extra.
    await expect(days.nth(1)).toContainText('If you have more time: Majorelle Garden');
    await expect(days.nth(4)).toContainText('Our route finder does not cover this journey yet.');
    await expect(page.locator('#itin-stops')).toContainText('No GoDiscoverMorocco.com guide yet');
    await expect(page.locator('#itin-stops')).toContainText('Bou Inania Madrasa');
  });
});

test.describe('day plans for Fes, Rabat, Tangier and Meknes follow their guides', () => {
  test('every guide now has a grouping, so no day falls back to a plain list', async ({ page }) => {
    await page.goto('planner.html?n=2&p=2&s=mid&r=essaouira.2');
    const day = page.locator('#itin-days > li').nth(1);
    await expect(day).toContainText('Morning on foot: the fishing port and the medina');
    await expect(day).toContainText('Afternoon: the beach, south of the port');
    await expect(day).not.toContainText('Our guide does not split them by day.');
  });

  for (const [id, title] of [
    ['chefchaouen', 'Morning on foot: the blue medina and Plaza Uta el-Hammam'],
    ['ouarzazate', 'A day by car, taxi or tour: Aït Benhaddou'],
    ['merzouga', 'Into the Erg Chebbi dunes for the sunset'],
    ['agadir', 'Morning in the centre: Souk El Had and the museums'],
    ['dakhla', 'The lagoon: a kitesurfing or windsurfing session'],
  ]) {
    test(`${id}: the planner shows the guide's detailed sights`, async ({ page }) => {
      await page.goto(`planner.html?n=3&p=2&s=mid&r=${id}.3`);
      const day = page.locator('#itin-days > li').nth(1);
      await expect(day).toContainText(title);
      await expect(day.locator('.itin-detail').first()).toBeVisible();
    });
  }

  test('Fes: the medina day on foot, then the museums, with their hours', async ({ page }) => {
    await page.goto('planner.html?n=3&p=2&s=mid&r=fes.3');
    const days = page.locator('#itin-days > li');
    await expect(days).toHaveCount(4);
    await expect(days.nth(1)).toContainText('Morning on foot: down the main souk street');
    await expect(days.nth(1)).toContainText('Bou Inania Madrasa');
    await expect(days.nth(1)).toContainText('Chouara Tannery');
    await expect(days.nth(2)).toContainText('Al Batha Museum of Islamic Arts');
    await expect(days.nth(2)).toContainText('Open: 10 a.m.–6 p.m., closed on Tuesdays');
    await expect(days.nth(2)).toContainText('Museum of Moroccan Jewish Culture');
    const walk = new URL(await days.nth(1).locator('.itin-walk a').nth(1).getAttribute('href'));
    expect(walk.searchParams.get('travelmode')).toBe('walking');
    expect(walk.searchParams.get('origin')).toBe('Al Quaraouiyine Fes');
    expect(walk.searchParams.get('waypoints')).toBe('Place Seffarine Fes');
    expect(walk.searchParams.get('destination')).toBe('Chouara Tannery Fes');
    await expect(page.locator('#itin-stops')).toContainText('Tickets (MAD): The foundation has not published prices yet');
  });

  test('Rabat: one full day as the guide suggests, the rest offered as extras; in French too', async ({ page }) => {
    await page.goto('planner.html?n=2&p=2&s=mid&r=rabat.2');
    const days = page.locator('#itin-days > li');
    await expect(days).toHaveCount(3);
    await expect(days.nth(1)).toContainText('Morning on foot: the Kasbah of the Udayas and the medina');
    await expect(days.nth(1)).toContainText('Afternoon: the Hassan Tower, the Mausoleum of Mohammed V and the Chellah');
    await expect(days.nth(1)).toContainText('If you have more time: City-centre museums');
    await page.goto('fr/planner.html?n=3&p=2&s=mid&r=rabat.3');
    await expect(page.locator('#itin-days > li').nth(2)).toContainText('Musées du centre-ville\u00a0: le MMVI');
    await expect(page.locator('#itin-days > li').nth(2)).toContainText('Salé, de l\'autre côté du Bouregreg, en tramway');
  });

  test('Tangier: medina and Kasbah on foot; Cap Spartel by road, without a walking route', async ({ page }) => {
    await page.goto('planner.html?n=3&p=2&s=mid&r=tangier.3');
    const days = page.locator('#itin-days > li');
    await expect(days).toHaveCount(4);
    await expect(days.nth(1)).toContainText('from the Grand Socco into the medina');
    await expect(days.nth(1)).toContainText('Tangier American Legation');
    await expect(days.nth(1)).toContainText('Kasbah Museum of Mediterranean Cultures');
    await expect(days.nth(2)).toContainText('Cap Spartel and the Caves of Hercules, by taxi or car');
    await expect(days.nth(2).locator('.itin-walk')).toHaveCount(0);
    const walk = new URL(await days.nth(1).locator('.itin-walk a').first().getAttribute('href'));
    expect(walk.searchParams.get('origin')).toBe('Grand Socco Tangier');
    expect(walk.searchParams.get('destination')).toBe('Tangier American Legation');
  });

  test('Meknes: the imperial city in a day, Volubilis as the half day, in French too', async ({ page }) => {
    await page.goto('planner.html?n=3&p=2&s=mid&r=meknes.3');
    const days = page.locator('#itin-days > li');
    await expect(days.nth(1)).toContainText('Morning on foot: around Place el-Hedim and Bab Mansour');
    await expect(days.nth(1)).toContainText('Dar Jamaï – National Museum of Music');
    await expect(days.nth(1)).toContainText('Heri es-Souani');
    await expect(days.nth(2)).toContainText('Volubilis and Moulay Idriss Zerhoun');
    await expect(days.nth(2).locator('.itin-walk')).toHaveCount(0);
    await page.goto('fr/planner.html?n=3&p=2&s=mid&r=meknes.3');
    await expect(page.locator('#itin-days > li').nth(1)).toContainText('Matinée à pied\u00a0: autour de la place El-Hedim et de Bab Mansour');
  });

  for (const g of ['fes', 'rabat', 'tangier', 'meknes']) {
    test(`${g} guide explains the grouping and cites the coordinates it used`, async ({ page }) => {
      await page.goto(`destinations/${g}.html`);
      await expect(page.locator('[data-plan-sights] + .note')).toContainText('How to group the sights.');
      await expect(page.locator('p.fineprint').filter({ hasText: 'Sources:' })).toContainText('calculated from the coordinates');
    });
  }
});

test.describe('guide pages feed the planner', () => {
  for (const g of ['agadir', 'al-hoceima', 'chefchaouen', 'dakhla', 'essaouira', 'fes', 'high-atlas', 'marrakech', 'meknes', 'merzouga', 'ouarzazate', 'rabat', 'ski', 'tangier']) {
    test(`${g}: sights grid is marked and its map links are valid`, async ({ request }) => {
      const html = await (await request.get(`destinations/${g}.html`)).text();
      const grid = html.match(/data-plan-sights>([\s\S]*?)<\/div>/);
      expect(grid, 'sights grid').toBeTruthy();
      expect((grid[1].match(/<article class="card/g) || []).length).toBeGreaterThanOrEqual(4);
      for (const [, href] of grid[1].matchAll(/href="(https:\/\/www\.google\.com\/maps\/[^"]+)"/g)) {
        const u = new URL(href.replaceAll('&amp;', '&'));
        expect(u.pathname).toBe('/maps/search/');
        expect(u.searchParams.get('query')).toBeTruthy();
      }
    });
  }
});

test.describe('trip planner without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('hides the interactive controls and offers the suggested stays instead', async ({ page }) => {
    await page.goto('planner.html');
    await expect(page.locator('#route-planner')).toBeHidden();
    await expect(page.locator('#stay-guide table tbody tr')).toHaveCount(15);
    await expect(page.locator('noscript')).toHaveCount(1);
  });
});

// Every pair of railway places now has its own card, so the generic rail note is checked
// on a copy of the page served without one of them.
async function serveWithoutCard(page, id) {
  await page.route(/routes\.html/, async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace(new RegExp(`<article class="card route-card" id="${id}"[\\s\\S]*?</article>`), '');
    await route.fulfill({ response, body });
  });
}

test.describe('route finder', () => {
  test('shows the written answer for a listed route, in either direction, and keeps it in the address', async ({ page }) => {
    await page.goto('routes.html');
    const result = page.locator('#route-result');
    await expect(result).toBeEmpty();
    await page.selectOption('#route-from', 'casablanca');
    await page.selectOption('#route-to', 'marrakech');
    await expect(result.locator('h3')).toHaveText('Casablanca ↔ Marrakech');
    await expect(result).toContainText('No car needed');
    await expect(result).toContainText('Al Boraq high-speed train does not reach Marrakech yet');
    await expect(page).toHaveURL(/routes\.html\?from=casablanca&to=marrakech$/);
    // Reverse direction and the swap button find the same card.
    await page.getByRole('button', { name: 'Swap from and to' }).click();
    await expect(page.locator('#route-from')).toHaveValue('marrakech');
    await expect(result.locator('h3')).toHaveText('Casablanca ↔ Marrakech');
    // A card that covers several pairs.
    await page.selectOption('#route-from', 'rabat');
    await page.selectOption('#route-to', 'tangier');
    await expect(result.locator('h3')).toHaveText('Tangier ↔ Rabat ↔ Casablanca');
    // No duplicate ids after cloning.
    expect(await result.locator('[id]').count()).toBe(0);
  });

  test('Tangier to Meknes or Fes has its own card, and the planner uses it', async ({ page }) => {
    await page.goto('routes.html?from=meknes&to=tangier');
    const result = page.locator('#route-result');
    await expect(result.locator('h3')).toHaveText('Tangier ↔ Meknes ↔ Fes');
    await expect(result).toContainText('the two lines meet at Sidi Kacem');
    await expect(result.locator('a[href="https://www.oncf.ma/"]')).toHaveCount(1);
    await page.selectOption('#route-from', 'fes');
    await expect(result.locator('h3')).toHaveText('Tangier ↔ Meknes ↔ Fes');
    await page.goto('planner.html?n=4&p=2&s=mid&r=tangier.2_meknes.2');
    const travel = page.locator('#itin-days > li').nth(2);
    await expect(travel).toContainText('Travel from Tangier & Asilah to Meknes & Volubilis.');
    await expect(travel.locator('.itin-leg')).toContainText('the two lines meet at Sidi Kacem');
    await expect(page.locator('#itinerary')).not.toContainText('Our route finder does not cover this journey yet.');
  });

  test('Casablanca airport to Meknes or Fes has its own card', async ({ page }) => {
    await page.goto('routes.html?from=cmn&to=meknes');
    const result = page.locator('#route-result');
    await expect(result.locator('h3')).toHaveText('Casablanca airport ↔ Meknes ↔ Fes');
    await expect(result).toContainText('change at Casa-Voyageurs');
    await expect(result.locator('a[href="https://www.oncf.ma/"]')).toHaveCount(1);
    await page.selectOption('#route-to', 'fes');
    await expect(result.locator('h3')).toHaveText('Casablanca airport ↔ Meknes ↔ Fes');
    await page.goto('fr/routes.html?from=meknes&to=cmn');
    await expect(result.locator('h3')).toHaveText('Aéroport de Casablanca ↔ Meknès ↔ Fès');
  });

  test('Casablanca airport to Rabat or Tangier has its own card, and every railway pair has a card', async ({ page }) => {
    await page.goto('routes.html?from=cmn&to=tangier');
    const result = page.locator('#route-result');
    await expect(result.locator('h3')).toHaveText('Casablanca airport ↔ Rabat ↔ Tangier');
    await expect(result).toContainText('then Al Boraq to Rabat-Agdal, Kenitra and Tanger-Ville');
    await page.selectOption('#route-to', 'rabat');
    await expect(result.locator('h3')).toHaveText('Casablanca airport ↔ Rabat ↔ Tangier');
    const { rail, pairs } = await page.evaluate(() => ({
      rail: document.querySelector('#finder').dataset.rail.split(' '),
      pairs: [...document.querySelectorAll('.route-card[data-pairs]')].flatMap((c) => c.dataset.pairs.split(' ')),
    }));
    const covered = new Set(pairs.flatMap((p) => [p, p.split('|').reverse().join('|')]));
    const missing = rail.flatMap((a, i) => rail.slice(i + 1).map((b) => `${a}|${b}`)).filter((p) => !covered.has(p));
    expect(missing).toEqual([]);
  });

  test('falls back to the two place cards and a Google Maps link for other pairs', async ({ page }) => {
    await serveWithoutCard(page, 'airport-rabat');
    await page.goto('routes.html?from=rabat&to=cmn');
    const result = page.locator('#route-result');
    await expect(result).toContainText('Both places are on the ONCF rail network');
    await expect(result.locator('.city-card h3')).toHaveText(['Rabat', 'Casablanca airport (Mohammed V)']);
    const href = await result.locator('.route-map a').getAttribute('href');
    const u = new URL(href);
    expect(u.origin + u.pathname).toBe('https://www.google.com/maps/dir/');
    expect(u.searchParams.get('origin')).toBe('Rabat, Morocco');
    expect(u.searchParams.get('destination')).toBe('Mohammed V International Airport, Morocco');
    await page.selectOption('#route-to', 'essaouira');
    await expect(result).toContainText('no ready-made answer for this pair');
    await expect(result.locator('.city-card h3')).toHaveText(['Rabat', 'Essaouira']);
    await page.selectOption('#route-to', 'rabat');
    await expect(result).toHaveText('Choose two different places.');
  });

  test('ignores unknown places in the address and works from the guide links', async ({ page }) => {
    await page.goto('routes.html?from=atlantis&to=fes');
    await expect(page.locator('#route-from')).toHaveValue('');
    await expect(page.locator('#route-to')).toHaveValue('fes');
    await page.goto('destinations/chefchaouen.html');
    await page.getByRole('link', { name: 'See how to get to Chefchaouen' }).click();
    await expect(page.locator('#route-to')).toHaveValue('chefchaouen');
    await page.selectOption('#route-from', 'fes');
    await expect(page.locator('#route-result h3')).toHaveText('Fes ↔ Chefchaouen');
  });

  test('Ouarzazate to Merzouga has its own card', async ({ page }) => {
    await page.goto('routes.html?from=ouarzazate&to=merzouga');
    await expect(page.locator('#route-result h3')).toHaveText('Ouarzazate ↔ Merzouga');
    await expect(page.locator('#route-result')).toContainText('Easiest with a tour or driver');
  });

  test('every listed pair and place uses known place ids', async ({ page }) => {
    await page.goto('routes.html');
    const ids = await page.locator('#route-from option').evaluateAll((os) => os.map((o) => o.value).filter(Boolean));
    const pairs = await page.locator('.route-card').evaluateAll((cs) => cs.flatMap((c) => c.dataset.pairs.split(' ')));
    for (const p of pairs) for (const id of p.split('|')) expect(ids).toContain(id);
    const places = await page.locator('.city-card').evaluateAll((cs) => cs.map((c) => c.dataset.place));
    expect(places.sort()).toEqual([...ids].sort());
    // Every pair is listed once.
    const norm = pairs.map((p) => p.split('|').sort().join('|'));
    expect(new Set(norm).size).toBe(norm.length);
  });

  test('answers routes to the beach and ski guides and links back to them', async ({ page }) => {
    await page.goto('destinations/ski.html');
    await page.getByRole('link', { name: 'See how to get to Ifrane' }).click();
    await expect(page.locator('#route-to')).toHaveValue('ifrane');
    await page.selectOption('#route-from', 'meknes');
    const result = page.locator('#route-result');
    await expect(result.locator('h3')).toHaveText('Fes or Meknes ↔ Ifrane and Michlifen');
    await expect(result).toContainText('Possible without a car');
    await page.goto('routes.html?from=dakhla&to=casablanca');
    await expect(result.locator('h3')).toHaveText('Casablanca or Marrakech ↔ Dakhla');
    await page.goto('routes.html?from=al-hoceima&to=fes');
    await expect(result.locator('.city-card h3')).toHaveText(['Al Hoceima', 'Fes']);
    await expect(result.locator('.city-card').first().getByRole('link', { name: 'Read the Al Hoceima guide' })).toHaveAttribute('href', 'destinations/al-hoceima.html');
  });

  test('works in French', async ({ page }) => {
    await page.goto('fr/routes.html?from=fes&to=chefchaouen');
    await expect(page.locator('#route-result h3')).toHaveText('Fès ↔ Chefchaouen');
    await expect(page.locator('#route-result')).toContainText('Pas besoin de voiture');
    // The rail note comes from a <template>; it is translated and links to ONCF's booking site.
    await serveWithoutCard(page, 'airport-rabat');
    await page.goto('fr/routes.html?from=rabat&to=cmn');
    await expect(page.locator('#route-result .note').first()).toContainText('prenez le train');
    await expect(page.locator('#route-result a[href="https://www.oncf-voyages.ma/"]')).toHaveCount(1);
  });
});

test('guides link to Google Maps searches for places to stay, eat and visit', async ({ page }) => {
  await page.goto('destinations/marrakech.html');
  const links = page.locator('.maps-links a');
  await expect(links).toHaveCount(6);
  for (const href of await links.evaluateAll((as) => as.map((a) => a.href))) {
    const u = new URL(href);
    expect(u.origin + u.pathname).toBe('https://www.google.com/maps/search/');
    expect(u.searchParams.get('query')).toMatch(/ Marrakech Morocco$/);
  }
  await expect(links.first()).toHaveAttribute('rel', 'noopener');
});

test('every itinerary opens a full day-by-day plan in the planner', async ({ page }) => {
  await page.goto('itineraries.html');
  const links = await page.locator('.itin-open a[href^="planner"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
  expect(links.length).toBe(12);
  for (const href of links) {
    const n = Number(new URL(href, 'https://x/').searchParams.get('n'));
    await page.goto(href);
    await expect(page.locator('#itin-days > li'), href).toHaveCount(n + 1);
    await expect(page.locator('#itinerary'), href).not.toContainText('Choose a place');
  }
  // Each heading's day count matches the nights the planner link sets.
  await page.goto('itineraries.html');
  const pairs = await page.locator('h2[id]').evaluateAll((hs) => hs.map((h) => {
    let el = h.nextElementSibling; while (el && !el.matches('.itin-open, h2')) el = el.nextElementSibling;
    return el && el.matches('.itin-open') ? [h.textContent, el.querySelector('a[href^="planner"]').getAttribute('href')] : null;
  }).filter(Boolean));
  expect(pairs.length).toBe(12);
  for (const [title, href] of pairs) {
    const days = Number(title.match(/^(\d+) days/)[1]);
    expect(Number(new URL(href, 'https://x/').searchParams.get('n')) + 1, title).toBe(days);
  }
});

test.describe('decision helpers', () => {
  test('Agafay or the Sahara: two answers show one pick', async ({ page }) => {
    await page.goto('agafay-or-sahara.html');
    const picks = page.locator('#desert-results [data-when]');
    await expect(picks).toHaveCount(5);
    for (let i = 0; i < 5; i++) await expect(picks.nth(i)).toBeVisible();
    await page.locator('input[name="days"][value="3"]').check();
    await page.locator('input[name="from"][value="fes"]').check();
    await expect(page.locator('#desert-results [data-when]:visible')).toHaveCount(1);
    await expect(page.locator('#desert-results [data-when]:visible h3')).toContainText('Fes');
    await page.locator('input[name="days"][value="1"]').check();
    await expect(page.locator('#desert-results [data-when]:visible h3')).toContainText('Agafay');
  });
  test('Marrakech or Fes works in French', async ({ page }) => {
    await page.goto('fr/marrakech-ou-fes.html');
    await page.locator('input[name="days"][value="short"]').check();
    await page.locator('input[name="like"][value="south"]').check();
    await expect(page.locator('#city-results [data-when]:visible')).toHaveCount(1);
    await expect(page.locator('#city-results [data-when]:visible h3')).toContainText('Marrakech');
  });
});

test.describe('trip decision tools', () => {
  test('transport comparison picks the train between Marrakech and Fes', async ({ page }) => {
    await page.goto('compare-transport.html?from=marrakech&to=fes');
    const result = page.locator('#cmp-result');
    await expect(result).toContainText('Our pick: the train');
    await expect(page.locator('#cmp-train')).toContainText('About 7 hours');
    await expect(page.locator('#cmp-car')).toContainText('525 km');
  });

  test('transport comparison picks a flight to Dakhla, and the form updates the address', async ({ page }) => {
    await page.goto('compare-transport.html');
    await page.selectOption('#cmp-from', 'casablanca');
    await page.selectOption('#cmp-to', 'dakhla');
    await expect(page.locator('#cmp-result')).toContainText('Our pick: fly');
    await expect(page).toHaveURL(/from=casablanca&to=dakhla/);
  });

  test('road-trip planner flags the long drive to Merzouga and suggests a break', async ({ page }) => {
    await page.goto('road-trip-planner.html?r=marrakech,merzouga');
    const result = page.locator('#rt-result');
    await expect(result).toContainText('Long day.');
    await expect(result).toContainText('Break it at Boumalne Dadès and the Dades Gorges');
    await expect(result.locator('.route-map-fig svg')).toBeVisible();
    await page.click('#rt-add');
    await expect(page.locator('.rt-stop')).toHaveCount(3);
    await expect(page).toHaveURL(/r=marrakech,merzouga,/);
  });

  test('month selector: skip the desert in July, go to Ifrane for snow in January', async ({ page }) => {
    await page.goto('where-to-go-by-month.html?m=7');
    const merzouga = page.locator('#month-result tr', { hasText: 'Merzouga' });
    await expect(merzouga.locator('.verdict')).toHaveText('Skip');
    await page.selectOption('#month-pick', '0');
    const ifrane = page.locator('#month-result tr', { hasText: 'Ifrane' });
    await expect(ifrane.locator('.verdict')).toHaveText('Go');
    await expect(page).toHaveURL(/m=1$/);
  });

  test('the tools work in French', async ({ page }) => {
    await page.goto('fr/comparer-les-transports.html?from=marrakech&to=fes');
    await expect(page.locator('#cmp-result')).toContainText('Notre choix');
    await page.goto('fr/ou-partir-selon-le-mois.html?m=7');
    await expect(page.locator('#month-result tr', { hasText: 'Merzouga' }).locator('.verdict')).toHaveText('À éviter');
  });
});

test.describe('packing list', () => {
  test('adapts to the trip and the season, and keeps the choice in the address', async ({ page }) => {
    await page.goto('what-to-pack-for-morocco.html');
    const crampons = page.locator('#pack-lists li', { hasText: 'Crampons' });
    const jacket = page.locator('#pack-lists li', { hasText: 'A warm jacket for the night' });
    await expect(crampons).toBeHidden();
    await expect(jacket).toBeHidden();
    await page.check('input[value="trek"]');
    await page.check('input[value="desert"]');
    await page.selectOption('#pack-season', 'winter');
    await expect(crampons).toBeVisible();
    await expect(jacket).toBeVisible();
    await expect(page).toHaveURL(/s=winter/);
    await page.selectOption('#pack-season', 'summer');
    await expect(crampons).toBeHidden();
    await expect(page.locator('#pack-count')).toContainText('things on your list');
  });

  test('opens with the choices in the address, in Spanish too', async ({ page }) => {
    await page.goto('es/que-llevar-a-marruecos.html?t=beach&s=summer');
    await expect(page.locator('input[value="beach"]')).toBeChecked();
    await expect(page.locator('#pack-lists li', { hasText: 'Un bañador' })).toBeVisible();
    await expect(page.locator('#pack-count')).toContainText('cosas en tu lista');
  });
});

test('transport comparison gives the coach time from Tangier to Chefchaouen', async ({ page }) => {
  await page.goto('compare-transport.html?from=tangier&to=chefchaouen');
  await expect(page.locator('#cmp-coach')).toContainText('About 2 h 30');
});

test.describe('free route guide sign-up', () => {
  const PDF = {
    '': 'morocco-7-day-route-marrakech-sahara-essaouira.pdf',
    'fr/': 'maroc-itineraire-7-jours-marrakech-sahara-essaouira.pdf',
    'es/': 'marruecos-ruta-7-dias-marrakech-sahara-essaouira.pdf',
  };
  for (const [prefix, file] of Object.entries(PDF)) {
    test(`asks for consent, sends the sign-up and offers the PDF (${prefix || 'en/'})`, async ({ page, request }) => {
      const sent = [];
      await page.route('https://api.web3forms.com/submit', async (route) => {
        sent.push(route.request().postDataJSON());
        await route.fulfill({ status: 200, contentType: 'application/json', body: '{"success":true}' });
      });
      const brevo = [];
      await page.route('https://7112c958.sibforms.com/serve/**', async (route) => {
        brevo.push({ url: route.request().url(), body: route.request().postData() || '' });
        await route.fulfill({ status: 200, body: '' });
      });
      await page.goto(`${prefix}itineraries/7-days-marrakech-sahara-essaouira.html`);
      const form = page.locator('form.signup-form');
      const btn = form.locator('button[type="submit"]');
      await expect(btn).toBeEnabled();
      await form.locator('input[name="email"]').fill('not-an-address');
      await btn.click();
      await expect(form.locator('.signup-status')).not.toBeEmpty();
      await form.locator('input[name="email"]').fill('traveller@example.com');
      await btn.click();
      expect(sent).toHaveLength(0); // consent box not ticked yet
      await form.locator('input[name="consent"]').check();
      await btn.click();
      const link = page.locator('.signup-done a');
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute('href', new RegExp(`/assets/pdf/${file}$`));
      expect(sent).toHaveLength(1);
      expect(sent[0].email).toBe('traveller@example.com');
      expect(sent[0].consent).toContain('Ticked');
      expect(brevo).toHaveLength(1); // one welcome-email sign-up, to the form for this language
      expect(brevo[0].body).toContain('traveller@example.com');
      expect(brevo[0].body).toContain(`name="locale"\r\n\r\n${prefix ? prefix.slice(0, 2) : 'en'}`);
      expect((await request.get(`assets/pdf/${file}`)).status()).toBe(200);
    });
  }

  test('related guides link to the sign-up', async ({ page }) => {
    await page.goto('sahara-desert-guide.html');
    await expect(page.locator('.pdf-promo a')).toHaveAttribute('href', 'itineraries/7-days-marrakech-sahara-essaouira.html#route-pdf');
  });
});
