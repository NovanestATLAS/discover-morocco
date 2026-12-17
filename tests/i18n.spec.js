import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { CONFIG, SITE, LANGS, TRANSLATED, LANG_PAGES, langPath } from './site.js';

// Language versions: hreflang links, the language menu, and the scripts' text and number formats
// in French (search, budget estimator, trip planner, analytics banner).

const fileOf = (p) => (p === '' || p.endsWith('/') ? `${p}index.html` : p);
const alternates = (html) => Object.fromEntries(
  [...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)].map((m) => [m[1], m[2]]),
);

test.describe('hreflang', () => {
  test('every translated page lists all its language versions, and each version lists the same set', ({ isMobile }) => {
    test.skip(isMobile, 'static check, run once');
    for (const p of TRANSLATED) {
      const expected = { en: SITE + p, ...Object.fromEntries(LANGS.map((l) => [l, SITE + langPath(l, p)])), 'x-default': SITE + p };
      for (const version of [p, ...LANGS.map((l) => langPath(l, p))]) {
        const html = fs.readFileSync(fileOf(version), 'utf8');
        expect(alternates(html), version).toEqual(expected);
      }
    }
  });

  test('pages that exist only in English carry no language alternates', ({ isMobile }) => {
    test.skip(isMobile, 'static check, run once');
    for (const f of CONFIG.i18nExclude) {
      expect(alternates(fs.readFileSync(f, 'utf8')), f).toEqual({});
      for (const l of LANGS) expect(fs.existsSync(`${l}/${f}`), `${l}/${f} should not exist`).toBe(false);
    }
  });

  test('every alternate URL is served', async ({ request, isMobile }) => {
    test.skip(isMobile, 'run once');
    for (const l of LANGS) {
      for (const p of LANG_PAGES[l]) {
        const res = await request.get(p);
        expect(res.status(), p).toBe(200);
      }
    }
  });
});

// Every text the scripts pass through t() (assets/js/i18n.js) must have a translation, or a French
// page would show it in English. Keys are read from the source: string literals in the first
// argument of t(…), plus the guide names, stay hints and budget labels the scripts translate as data.
test('every interface string the scripts use is translated', ({ isMobile }) => {
  test.skip(isMobile, 'static check, run once');
  const src = fs.readFileSync('assets/js/i18n.js', 'utf8');
  const STRINGS = new Function(`return ${src.match(/const STRINGS = (\{[\s\S]*?\n\});/)[1]}`)();
  const keys = new Set(['{n} day', '{n} days', '{n} night', '{n} nights']); // built from a template in budget.js
  const unquote = (q) => new Function(`return ${q}`)();
  for (const f of fs.readdirSync('assets/js').filter((x) => x.endsWith('.js') && x !== 'i18n.js')) {
    const js = fs.readFileSync(`assets/js/${f}`, 'utf8');
    for (const m of js.matchAll(/(?<![\w.$])t\(/g)) {
      // Scan the first argument: stop at a top-level comma or the closing parenthesis.
      let depth = 0;
      for (let i = m.index + 2; i < js.length; i++) {
        const c = js[i];
        if (c === "'" || c === '"' || c === '`') {
          let j = i + 1;
          while (js[j] !== c) j += js[j] === '\\' ? 2 : 1;
          const lit = js.slice(i, j + 1);
          const compared = /[=!]==?\s*$/.test(js.slice(Math.max(0, i - 6), i)); // style === 'custom' ? … : …
          if (depth === 0 && !compared && !lit.includes('${')) keys.add(unquote(lit));
          i = j;
        } else if ('([{'.includes(c)) depth++;
        else if (')]}'.includes(c)) { if (depth-- === 0) break; }
        else if (c === ',' && depth === 0) break;
      }
    }
    if (f === 'planner.js' || f === 'budget.js') {
      for (const m of js.matchAll(/\b(?:name|hint|label|title): ('(?:\\.|[^'\\])*')/g)) keys.add(unquote(m[1]));
    }
  }
  expect(keys.size).toBeGreaterThan(60);
  for (const lang of LANGS) {
    expect([...keys].filter((k) => !(k in STRINGS[lang])), `untranslated in ${lang}`).toEqual([]);
  }
});

test.describe('language menu', () => {
  test('switches to the same page in French and back, and closes with Escape', async ({ page }) => {
    await page.goto('destinations/fes.html');
    const menu = page.locator('details.langs');
    const summary = menu.locator('summary');
    await expect(summary).toHaveAccessibleName(/^Language: English, EN$/);
    await summary.click();
    await expect(menu).toHaveAttribute('open', '');
    await expect(menu.getByRole('link', { name: 'English' })).toHaveAttribute('aria-current', 'true');
    await page.keyboard.press('Escape');
    await expect(menu).not.toHaveAttribute('open', '');
    await expect(summary).toBeFocused();

    await summary.click();
    await menu.getByRole('link', { name: 'Français' }).click();
    await expect(page).toHaveURL(/\/fr\/destinations\/fes\.html$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
    await expect(page.locator('h1')).toContainText('Fès');
    await expect(summary).toHaveAccessibleName(/^Langue : Français, FR$/);

    await summary.click();
    await expect(menu.getByRole('link', { name: 'Français' })).toHaveAttribute('aria-current', 'true');
    await menu.getByRole('link', { name: 'English' }).click();
    await expect(page).toHaveURL(/\/destinations\/fes\.html$/);
    await expect(page).not.toHaveURL(/\/fr\//);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });

  test('a page that exists only in English offers the French home page', async ({ page }) => {
    await page.goto('gallery.html');
    const menu = page.locator('details.langs');
    await menu.locator('summary').click();
    await menu.getByRole('link', { name: 'Français (accueil)' }).click();
    await expect(page).toHaveURL(/\/fr\/$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  });

  test('a click elsewhere closes it', async ({ page }) => {
    await page.goto('fr/');
    const menu = page.locator('details.langs');
    await menu.locator('summary').click();
    await expect(menu).toHaveAttribute('open', '');
    await page.locator('main h1').click();
    await expect(menu).not.toHaveAttribute('open', '');
  });
});

test.describe('French scripts', () => {
  const results = (page) => page.locator('#search-results li');
  const hrefs = (page) => results(page).locator('a').evaluateAll((as) => as.map((a) => a.getAttribute('href')));

  test('search uses the French index and French messages', async ({ page }) => {
    await page.goto('fr/search.html?q=urgence');
    await expect(results(page).first()).toBeVisible();
    await expect(page.locator('#search-status')).toContainText('pour « urgence »');
    expect((await hrefs(page)).some((h) => h.startsWith('in-morocco.html#emergency'))).toBe(true);
    await expect(results(page).locator('.r-url').first()).toHaveText(/^L'essentiel du voyage|^Destinations|^Histoire/); // where the page sits, in French

    await page.goto('fr/search.html');
    await page.getByRole('link', { name: 'Prises et tension' }).click();
    await expect(page).toHaveURL(/fr\/search\.html\?q=prise$/);
    await expect(results(page).first()).toBeVisible();
    expect((await hrefs(page)).some((h) => h.startsWith('essentials.html#power'))).toBe(true);

    await page.fill('#q', 'xqzw');
    await page.getByRole('button', { name: 'Rechercher' }).click();
    await expect(page.locator('#search-status')).toContainText('Aucun résultat pour « xqzw »');
    await expect(page.locator('.breadcrumbs [aria-current="page"]')).toHaveText('Recherche');
  });

  test('budget estimator writes French text and French number formats', async ({ page }) => {
    await page.goto('fr/');
    const result = page.locator('#result');
    await expect(result).toHaveText('Choisissez vos préférences pour voir un total indicatif.');
    await page.getByRole('button', { name: 'Estimer mon voyage →' }).click();
    const [lo, hi] = await page.evaluate(() => [7000, 11900].map((n) => new Intl.NumberFormat('fr-FR').format(n)));
    await expect(result).toContainText(`Total indicatif : ${lo}–${hi} MAD pour 2 voyageurs sur 7 jours`);
    await page.selectOption('#style', 'custom');
    await expect(result).toContainText('Saisissez votre propre montant quotidien par personne (MAD)');
    await page.fill('#custom-min', '600');
    const total = await page.evaluate(() => new Intl.NumberFormat('fr-FR').format(8400));
    await expect(result).toContainText(`Total indicatif : ${total} MAD pour 2 voyageurs sur 7 jours`);
  });

  test('trip planner works in French and keeps the French guide links', async ({ page }) => {
    await page.goto('fr/planner.html');
    await page.evaluate(() => localStorage.removeItem('dm-trip-plan'));
    await page.goto('fr/planner.html?add=marrakech');
    await expect(page.locator('#copy-status')).toHaveText('Marrakech a été ajouté à votre plan.');
    await expect(page.locator('#stop-list > li')).toHaveCount(1);
    await expect(page).toHaveURL(/\/fr\/planner\.html\?(.+&)?r=marrakech\b/); // the shareable plan link stays in French

    await page.selectOption('#add-place', 'fes');
    await page.getByRole('button', { name: 'Ajouter l\'étape' }).click();
    await expect(page.locator('#stop-list > li')).toHaveCount(2);
    await expect(page.locator('#stop-list > li').nth(1)).toContainText('Fès');
    await expect(page.locator('#open-maps')).not.toHaveAttribute('aria-disabled', 'true');
    await expect(page.locator('#itin-days > li').nth(1)).toContainText('Jour 2 · Marrakech');
    await expect(page.locator('#itin-days > li').nth(1)).toContainText('Temps à prévoir\u00a0:');
    await expect(page.locator('#itin-days')).toContainText('Trajet de Marrakech à Fès.');
    const guide = await page.locator('#stop-list a[href*="destinations/"]').first().getAttribute('href');
    expect(guide).toMatch(/^destinations\/marrakech\.html/);

    await page.getByRole('button', { name: 'Effacer le plan' }).click();
    await expect(page.locator('#plan-status')).toHaveText('Ajoutez votre première étape pour commencer à construire un itinéraire.');
  });
});

test.describe('French privacy notice', () => {
  test('explains the cookie choice for visitors in Europe and how to opt out', async ({ page }) => {
    await page.goto('fr/privacy.html');
    const analytics = page.locator('#analytics').locator('xpath=following-sibling::ul[1]');
    await expect(analytics).toContainText('fuseau horaire européen');
    await expect(analytics).toContainText('Paramètres des cookies');
    await expect(analytics.getByRole('link', { name: /module de désactivation de Google/ })).toHaveAttribute('href', 'https://tools.google.com/dlpage/gaoptout');
    await expect(page.locator('main')).not.toContainText(/pas de bandeau|Unsplash/i);
  });
});

test.describe('Spanish version', () => {
  const results = (page) => page.locator('#search-results li');
  const hrefs = (page) => results(page).locator('a').evaluateAll((as) => as.map((a) => a.getAttribute('href')));

  test('the language menu switches to Spanish and back', async ({ page }) => {
    await page.goto('destinations/fes.html');
    const menu = page.locator('details.langs');
    const summary = menu.locator('summary');
    await summary.click();
    await menu.getByRole('link', { name: 'Español' }).click();
    await expect(page).toHaveURL(/\/es\/destinations\/fes\.html$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
    await expect(page.locator('h1')).toContainText('Fez');
    await expect(summary).toHaveAccessibleName(/^Idioma: Español, ES$/);

    await summary.click();
    await expect(menu.getByRole('link', { name: 'Español' })).toHaveAttribute('aria-current', 'true');
    await menu.getByRole('link', { name: 'Français' }).click();
    await expect(page).toHaveURL(/\/fr\/destinations\/fes\.html$/);
  });

  test('a page that exists only in English offers the Spanish home page', async ({ page }) => {
    await page.goto('gallery.html');
    const menu = page.locator('details.langs');
    await menu.locator('summary').click();
    await menu.getByRole('link', { name: 'Español (inicio)' }).click();
    await expect(page).toHaveURL(/\/es\/$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  });

  test('search uses the Spanish index and Spanish messages', async ({ page }) => {
    await page.goto('es/search.html?q=emergencia');
    await expect(results(page).first()).toBeVisible();
    await expect(page.locator('#search-status')).toContainText('para «emergencia»');
    expect((await hrefs(page)).some((h) => /^(in-morocco|essentials)\.html#emergency/.test(h))).toBe(true);
    await expect(results(page).locator('.r-url').first()).toHaveText(/^Lo esencial del viaje|^Destinos|^Historia/);

    await page.goto('es/search.html');
    await page.getByRole('link', { name: 'Enchufes y voltaje' }).click();
    await expect(page).toHaveURL(/es\/search\.html\?q=enchufe$/);
    await expect(results(page).first()).toBeVisible();
    expect((await hrefs(page)).some((h) => h.startsWith('essentials.html#power'))).toBe(true);

    await page.fill('#q', 'meknes'); // the English spelling still finds the Spanish guide to Mequinez
    await page.getByRole('button', { name: 'Buscar' }).click();
    expect((await hrefs(page)).some((h) => h.startsWith('destinations/meknes.html'))).toBe(true);

    await page.fill('#q', 'xqzw');
    await page.getByRole('button', { name: 'Buscar' }).click();
    await expect(page.locator('#search-status')).toContainText('No hay resultados para «xqzw»');
  });

  test('budget estimator writes Spanish text and Spanish number formats', async ({ page }) => {
    await page.goto('es/');
    const result = page.locator('#result');
    await expect(result).toHaveText('Elige tus preferencias para ver un total orientativo.');
    await page.getByRole('button', { name: 'Calcular mi viaje →' }).click();
    const [lo, hi] = await page.evaluate(() => [7000, 11900].map((n) => new Intl.NumberFormat('es-ES').format(n)));
    await expect(result).toContainText(`Total orientativo: ${lo}–${hi} MAD para 2 viajeros durante 7 días`);
  });

  test('trip planner works in Spanish', async ({ page }) => {
    await page.goto('es/planner.html');
    await page.evaluate(() => localStorage.removeItem('dm-trip-plan'));
    await page.goto('es/planner.html?add=marrakech');
    await expect(page.locator('#copy-status')).toHaveText('Se ha añadido Marrakech a tu plan.');
    await expect(page).toHaveURL(/\/es\/planner\.html\?(.+&)?r=marrakech\b/);
    await page.selectOption('#add-place', 'fes');
    await page.getByRole('button', { name: 'Añadir parada' }).click();
    await expect(page.locator('#stop-list > li').nth(1)).toContainText('Fez');
    await page.getByRole('button', { name: 'Borrar el plan' }).click();
    await expect(page.locator('#plan-status')).toHaveText('Añade tu primera parada para empezar a crear una ruta.');
  });

  test('the privacy notice explains the cookie choice for visitors in Europe and how to opt out', async ({ page }) => {
    await page.goto('es/privacy.html');
    const analytics = page.locator('#analytics').locator('xpath=following-sibling::ul[1]');
    await expect(analytics).toContainText('zona horaria europea');
    await expect(analytics).toContainText('Configuración de cookies');
    await expect(analytics.getByRole('link', { name: /complemento de inhabilitación de Google/ })).toHaveAttribute('href', 'https://tools.google.com/dlpage/gaoptout');
    await expect(page.locator('main')).not.toContainText(/No hay banner|Unsplash/i);
  });
});
