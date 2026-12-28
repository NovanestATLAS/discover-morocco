// Rules for showing an affiliate link (assets/js/affiliates.js) and the shipped config.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { affiliateUrl, activeProviders, placeUrl, placeFor } from '../../assets/js/affiliates.js';

const base = { id: 'booking', name: 'Booking.com', category: 'accommodation', enabled: true, baseUrl: '', trackingId: '', trackingParam: '', disclosureLabel: 'Affiliate link', domains: ['booking.com'] };

// Viator, GetYourGuide and DiscoverCars were approved and switched on on 20 Dec 2026 with the links
// from their partner dashboards. Every other provider stays off until its programme approves the site.
const ON = ['getyourguide', 'viator', 'discovercars'];
// Stay22 (28 Dec 2026): the five Allez links from links, only on pages whose place has one.
const STAY_PLACES = { marrakech: 'stayMarrakech', fes: 'stayFes', essaouira: 'stayEssaouira', ouarzazate: 'stayOuarzazate', merzouga: 'stayMerzouga' };

test('shipped config: seven providers, only approved ones on', () => {
  const config = JSON.parse(fs.readFileSync('data/affiliates.json', 'utf8'));
  const { providers } = config;
  assert.deepEqual(providers.map((p) => p.id), ['booking', 'agoda', 'stay22', 'getyourguide', 'viator', 'discovercars', 'airalo']);
  for (const p of providers) {
    assert.ok(['accommodation', 'activity', 'transport'].includes(p.category), p.id);
    assert.ok(p.disclosureLabel && p.domains.length, p.id);
    if (p.id === 'stay22') {
      assert.equal(p.enabled, true);
      assert.equal(p.placesOnly, true);
    } else if (ON.includes(p.id)) {
      assert.equal(p.enabled, true, p.id);
      assert.ok(affiliateUrl(p), p.id);
    } else {
      assert.equal(p.enabled, false, p.id);
      assert.equal(p.baseUrl, '', p.id);
      assert.equal(p.trackingId, '', p.id);
      assert.equal(affiliateUrl(p), null, p.id);
    }
  }
  assert.equal(activeProviders(providers, 'accommodation').length, 0, 'no place: no Stay22 link');
  assert.equal(activeProviders(providers, 'accommodation', 'chefchaouen').length, 0, 'place without its own Stay22 link');
  assert.equal(activeProviders(providers, 'accommodation', 'marrakech', 'high-atlas').length, 0, 'skipped context');
  for (const [place, key] of Object.entries(STAY_PLACES)) {
    assert.deepEqual(activeProviders(providers, 'accommodation', place, place).map((p) => [p.id, p.url]), [['stay22', config.links[key]]], place);
  }
  assert.deepEqual(activeProviders(providers, 'transport').map((p) => p.id), ['discovercars']);
  assert.deepEqual(activeProviders(providers, 'activity').map((p) => p.id), ['getyourguide', 'viator']);
  assert.equal(affiliateUrl(providers.find((p) => p.id === 'discovercars')), 'https://www.discovercars.com/?a_aid=gomorocco');
  assert.equal(affiliateUrl(providers.find((p) => p.id === 'getyourguide')), 'https://www.getyourguide.com/?partner_id=ZACR2KK');
  assert.match(affiliateUrl(providers.find((p) => p.id === 'viator')), /^https:\/\/www\.viator\.com\/\?pid=P00338134&mcid=42383&medium=link/);
});

test('shipped config: every page context has a place page on both partners, with tracking', () => {
  const config = JSON.parse(fs.readFileSync('data/affiliates.json', 'utf8'));
  const contexts = new Set();
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory() && !['node_modules', '.git'].includes(e.name)) walk(`${dir}/${e.name}`);
      else if (e.name.endsWith('.html')) for (const m of fs.readFileSync(`${dir}/${e.name}`, 'utf8').matchAll(/data-reco-context="([^"]+)"/g)) contexts.add(m[1]);
    }
  };
  walk('.');
  assert.ok(contexts.size > 10);
  for (const c of contexts) {
    const place = placeFor(config, c);
    for (const id of ON) {
      const p = config.providers.find((x) => x.id === id);
      assert.ok(Object.hasOwn(p.placeUrls, place), `${id} has no page for ${c} -> ${place}`);
      const url = new URL(placeUrl(p, place));
      assert.equal(url.origin + url.pathname, new URL(p.placeUrls[place]).href, `${id} ${place}`);
      if (id === 'discovercars') assert.equal(url.searchParams.get('a_aid'), 'gomorocco');
      if (id === 'viator') for (const k of ['pid', 'mcid', 'medium']) assert.ok(url.searchParams.get(k), `${id} ${place} ${k}`);
      if (id === 'getyourguide') assert.equal(url.searchParams.get('partner_id'), 'ZACR2KK');
    }
  }
});

test('place pages: tracking copied, wrong hosts and disabled providers fall back safely', () => {
  const v = { ...base, id: 'viator', category: 'activity', domains: ['viator.com'], baseUrl: 'https://www.viator.com/?pid=P1&mcid=2', placeUrls: { fes: 'https://www.viator.com/Fez/d22151-ttd', bad: 'https://evil.example/Fez', http: 'http://www.viator.com/x' } };
  assert.equal(placeUrl(v, 'fes'), 'https://www.viator.com/Fez/d22151-ttd?pid=P1&mcid=2');
  assert.equal(placeUrl(v, 'bad'), 'https://www.viator.com/?pid=P1&mcid=2');
  assert.equal(placeUrl(v, 'http'), 'https://www.viator.com/?pid=P1&mcid=2');
  assert.equal(placeUrl(v, 'nowhere'), 'https://www.viator.com/?pid=P1&mcid=2');
  assert.equal(placeUrl(v, 'toString'), 'https://www.viator.com/?pid=P1&mcid=2');
  assert.equal(placeUrl({ ...v, enabled: false }, 'fes'), null);
  assert.deepEqual(activeProviders([v], 'activity', 'fes').map((p) => p.url), ['https://www.viator.com/Fez/d22151-ttd?pid=P1&mcid=2']);
  assert.equal(placeFor({ contextPlaces: { meknes: 'fes' } }, 'meknes'), 'fes');
  assert.equal(placeFor({ contextPlaces: {} }, 'fes'), 'fes');
  assert.equal(placeFor({}, 'constructor'), 'constructor');
});

test('disabled, empty or malformed links are never shown', () => {
  assert.equal(affiliateUrl({ ...base, enabled: false, baseUrl: 'https://www.booking.com/' }), null);
  assert.equal(affiliateUrl({ ...base, enabled: 'true', baseUrl: 'https://www.booking.com/' }), null);
  assert.equal(affiliateUrl({ ...base }), null);
  assert.equal(affiliateUrl({ ...base, baseUrl: '   ' }), null);
  assert.equal(affiliateUrl({ ...base, baseUrl: 'not a url' }), null);
  assert.equal(affiliateUrl({ ...base, baseUrl: 'http://www.booking.com/' }), null);
  assert.equal(affiliateUrl({ ...base, baseUrl: 'javascript:alert(1)' }), null);
  assert.equal(affiliateUrl({ ...base, category: 'casino', baseUrl: 'https://www.booking.com/' }), null);
  assert.equal(affiliateUrl(null), null);
});

test('the link must stay on the partner domain', () => {
  assert.equal(affiliateUrl({ ...base, baseUrl: 'https://evil.example/booking.com' }), null);
  assert.equal(affiliateUrl({ ...base, baseUrl: 'https://booking.com.evil.example/' }), null);
  assert.equal(affiliateUrl({ ...base, baseUrl: 'https://notbooking.com/' }), null);
  assert.equal(affiliateUrl({ ...base, domains: [], baseUrl: 'https://www.booking.com/' }), null);
  assert.equal(affiliateUrl({ ...base, baseUrl: 'https://www.booking.com/' }), 'https://www.booking.com/');
});

test('tracking ID: placeholder or parameter, never invented', () => {
  assert.equal(affiliateUrl({ ...base, baseUrl: 'https://www.booking.com/?aid={trackingId}' }), null);
  assert.equal(affiliateUrl({ ...base, baseUrl: 'https://www.booking.com/?aid={trackingId}', trackingId: 'A B' }), 'https://www.booking.com/?aid=A%20B');
  assert.equal(affiliateUrl({ ...base, baseUrl: 'https://www.booking.com/', trackingId: 'X1', trackingParam: 'aid' }), 'https://www.booking.com/?aid=X1');
  assert.equal(affiliateUrl({ ...base, baseUrl: 'https://www.booking.com/', trackingId: 'X1' }), 'https://www.booking.com/');
});

test('activeProviders filters by category and validity', () => {
  const list = [
    { ...base, baseUrl: 'https://www.booking.com/' },
    { ...base, id: 'agoda', domains: ['agoda.com'], baseUrl: 'https://www.booking.com/' },
    { ...base, id: 'gyg', category: 'activity', domains: ['getyourguide.com'], baseUrl: 'https://www.getyourguide.com/' },
  ];
  assert.deepEqual(activeProviders(list, 'accommodation').map((p) => p.id), ['booking']);
  assert.deepEqual(activeProviders(list, 'activity').map((p) => p.url), ['https://www.getyourguide.com/']);
  assert.deepEqual(activeProviders(undefined, 'activity'), []);
});

// Hotel search links on where-to-stay.html (scripts/stay-links.mjs, data/affiliates.json "links").
import { stampStayLinks, validStayUrl, STAY_SEARCHES } from '../stay-links.mjs';

test('stay links: empty keys leave the page as it was, without any search paragraph', () => {
  const page = fs.readFileSync('where-to-stay.html', 'utf8');
  const bare = stampStayLinks(page, {});
  assert.equal(bare.includes('stay-search'), false);
  assert.equal(bare.includes('sponsored'), false);
  assert.equal(stampStayLinks(bare, {}), bare);
  assert.equal(stampStayLinks(bare, { stayMarrakech: '', stayFes: '' }), bare);
});

test('stay links: only plain https URLs are used, never markup or embeds', () => {
  assert.equal(validStayUrl('https://go.stay22.com/novanestatlas/KYbXKiYrf9'), 'https://go.stay22.com/novanestatlas/KYbXKiYrf9');
  for (const bad of ['', 'http://go.stay22.com/x', '<script src="https://x.example/a.js"></script>', 'https://x.example/"onclick="a', '<iframe src="https://x.example"></iframe>', 'https://x.example/embed?script=1', 'javascript:alert(1)', 'go.stay22.com/x'])
    assert.equal(validStayUrl(bad), null, bad);
  const page = stampStayLinks(fs.readFileSync('where-to-stay.html', 'utf8'), { stayFes: '<script>x</script>' });
  assert.equal(page.includes('stay-search'), false);
});

test('stay links: shipped config puts one labelled search link at the end of each area section', () => {
  const { links } = JSON.parse(fs.readFileSync('data/affiliates.json', 'utf8'));
  for (const k of ['flights', 'cars', 'tours', ...STAY_SEARCHES.map((s) => s[0])]) assert.equal(typeof links[k], 'string', k);
  for (const lang of ['', 'fr/', 'es/']) {
    const page = fs.readFileSync(`${lang}where-to-stay.html`, 'utf8');
    const found = [...page.matchAll(/<p class="stay-search"><a class="ext" href="([^"]+)" target="_blank" rel="sponsored noopener noreferrer" data-affiliate-provider="stay22" data-affiliate-category="accommodation" data-stay-search="(\w+)">/g)];
    assert.deepEqual(found.map((m) => m[2]), STAY_SEARCHES.map((s) => s[0]), lang);
    for (const m of found) assert.equal(m[1], links[m[2]], `${lang} ${m[2]}`);
    assert.equal(/<script[^>]*stay22|<iframe/i.test(page), false, lang);
  }
  const en = fs.readFileSync('where-to-stay.html', 'utf8');
  for (const [key, slug, anchor] of STAY_SEARCHES) {
    const i = en.indexOf(`data-stay-search="${key}"`);
    assert.ok(en.lastIndexOf(`<a href="destinations/${slug}.html">`, i) > en.lastIndexOf('<h2', i), key);
    assert.ok(en.slice(i).startsWith(`data-stay-search="${key}">${anchor}<`), key);
  }
  assert.match(en, /to compare places to stay for your dates \(affiliate link\)\./);
  assert.match(fs.readFileSync('fr/where-to-stay.html', 'utf8'), /à vos dates \(lien affilié\)\./);
  assert.match(fs.readFileSync('es/where-to-stay.html', 'utf8'), /en tus fechas \(enlace de afiliado\)\./);
});

test('placesOnly and skipContexts: an area link never shows outside its area', () => {
  const p = { id: 'stay22', name: 'Stay22', category: 'accommodation', enabled: true, baseUrl: 'https://go.stay22.com/x/', trackingId: '', trackingParam: '', disclosureLabel: 'Affiliate link', domains: ['go.stay22.com'], placesOnly: true, skipContexts: ['ski'], placeUrls: { marrakech: 'https://go.stay22.com/x/AAA', fes: 'https://evil.example/BBB' } };
  assert.equal(placeUrl(p, 'marrakech'), 'https://go.stay22.com/x/AAA');
  assert.equal(placeUrl(p, 'tangier'), null);
  assert.equal(placeUrl(p, 'fes'), null, 'wrong host: no fallback to the base link');
  assert.deepEqual(activeProviders([p], 'accommodation'), []);
  assert.deepEqual(activeProviders([p], 'accommodation', 'marrakech', 'ski'), []);
  assert.deepEqual(activeProviders([p], 'accommodation', 'marrakech', '3-days-marrakech').map((x) => x.url), ['https://go.stay22.com/x/AAA']);
  assert.equal(placeUrl({ ...p, placesOnly: false }, 'tangier'), 'https://go.stay22.com/x/', 'without placesOnly the base link stays the fallback');
});
