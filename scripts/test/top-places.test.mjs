// Unit tests for scripts/top-places.mjs. All places below are made up; no request leaves the machine.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bayes, priorMean, recentCheck, evaluate, basicCheck, minReviewsFor, discover, recheck, client, markdown, readJson } from '../top-places.mjs';

const NOW = Date.parse('2026-12-01T12:00:00Z');
const daysAgo = (d) => new Date(NOW - d * 86_400_000).toISOString();
const review = (rating, d) => ({ rating, publishTime: daysAgo(d) });
const config = readJson('data/top-places.config.json');

test('weighted score prefers many good reviews over a few perfect ones', () => {
  const C = 4.2, m = 300;
  assert.ok(bayes(500, 4.5, C, m) > bayes(5, 5, C, m));
  assert.ok(bayes(2000, 4.6, C, m) > bayes(150, 4.8, C, m));
  assert.equal(bayes(0, 0, C, m), C);
});

test('prior is the review-weighted average, with a fallback', () => {
  assert.equal(priorMean([]), 4.2);
  assert.equal(priorMean([{ rating: 4, userRatingCount: 100 }, { rating: 5, userRatingCount: 300 }]), 4.75);
});

test('recent check: majority of low ratings in the last 60 days rejects', () => {
  const r = recentCheck([review(2, 5), review(3, 20), review(5, 30), review(5, 400)], config.recent, NOW);
  assert.equal(r.verdict, 'bad');
  assert.equal(r.recent, 3);
  assert.equal(r.low, 2);
});

test('recent check: half low is enough to reject (strict reading of "majority")', () => {
  assert.equal(recentCheck([review(1, 3), review(5, 4)], config.recent, NOW).verdict, 'bad');
});

test('recent check: a low recent average rejects even with few low ratings', () => {
  const r = recentCheck([review(5, 2), review(5, 3), review(4, 4), review(1, 5), review(4, 6)], { ...config.recent, minAverage: 4.0 }, NOW);
  assert.equal(r.low, 1);
  assert.equal(r.verdict, 'bad'); // 19/5 = 3.8
});

test('recent check: old bad reviews do not count; no recent reviews means unknown', () => {
  assert.equal(recentCheck([review(1, 61), review(5, 10)], config.recent, NOW).verdict, 'ok');
  assert.equal(recentCheck([review(5, 90), review(5, 200)], config.recent, NOW).verdict, 'unknown');
  assert.equal(recentCheck([], config.recent, NOW).verdict, 'unknown');
});

test('minimum review counts scale for small places', () => {
  assert.equal(minReviewsFor(config, 'marrakech', 'restaurant'), 300);
  assert.equal(minReviewsFor(config, 'meknes', 'restaurant'), 150);
  assert.ok(minReviewsFor(config, 'high-atlas', 'cafe') >= 20);
});

test('basic check: too few reviews, low rating or closed', () => {
  assert.deepEqual(basicCheck({ rating: 5, userRatingCount: 5, businessStatus: 'OPERATIONAL' }, config, 'rabat', 'restaurant'), ['5 reviews (minimum 300)']);
  assert.equal(basicCheck({ rating: 4.3, userRatingCount: 900 }, config, 'rabat', 'restaurant').length, 1);
  assert.equal(basicCheck({ rating: 4.7, userRatingCount: 900, businessStatus: 'CLOSED_TEMPORARILY' }, config, 'rabat', 'restaurant').length, 1);
  assert.deepEqual(basicCheck({ rating: 4.5, userRatingCount: 500, businessStatus: 'OPERATIONAL' }, config, 'rabat', 'restaurant'), []);
});

test('evaluate: pass, hold and reject', () => {
  const good = { rating: 4.6, userRatingCount: 800, businessStatus: 'OPERATIONAL' };
  assert.equal(evaluate({ ...good, reviews: [review(5, 3), review(4, 9)] }, config, 'rabat', 'restaurant', NOW).status, 'pass');
  assert.equal(evaluate({ ...good, reviews: [review(5, 100)] }, config, 'rabat', 'restaurant', NOW).status, 'hold');
  assert.equal(evaluate({ ...good, reviews: [review(2, 3), review(3, 9), review(5, 12)] }, config, 'rabat', 'restaurant', NOW).status, 'reject');
});

// A fake Places API: answers searchText and place details from fixtures, and records requests.
function fakeFetch(places) {
  const calls = [];
  const fn = async (url, init) => {
    calls.push({ url, init });
    const ok = (body) => ({ ok: true, status: 200, json: async () => body, text: async () => JSON.stringify(body) });
    if (url.endsWith('/places:searchText')) {
      const body = JSON.parse(init.body);
      if (!body.pageToken) return ok({ places: places.slice(0, 3).map(({ reviews, ...p }) => p), nextPageToken: 'page2' });
      return ok({ places: places.slice(3).map(({ reviews, ...p }) => p) });
    }
    const id = decodeURIComponent(url.split('/places/')[1].split('?')[0]);
    return ok(places.find((p) => p.id === id));
  };
  fn.calls = calls;
  return fn;
}

const FIXTURE = [
  { id: 'test-a', displayName: { text: 'Example Café A' }, rating: 4.6, userRatingCount: 1200, businessStatus: 'OPERATIONAL', reviews: [review(5, 2), review(5, 10), review(4, 40)] },
  { id: 'test-b', displayName: { text: 'Example Café B' }, rating: 5.0, userRatingCount: 6, businessStatus: 'OPERATIONAL', reviews: [review(5, 2)] },
  { id: 'test-c', displayName: { text: 'Example Café C' }, rating: 4.7, userRatingCount: 400, businessStatus: 'OPERATIONAL', reviews: [review(2, 5), review(1, 8), review(5, 300)] },
  { id: 'test-d', displayName: { text: 'Example Café D' }, rating: 4.5, userRatingCount: 650, businessStatus: 'OPERATIONAL', reviews: [review(5, 120)] },
  { id: 'test-e', displayName: { text: 'Example Café E' }, rating: 4.8, userRatingCount: 3000, businessStatus: 'OPERATIONAL', reviews: [review(5, 1), review(5, 6)] },
];

test('discover: two pages, shortlist, recent check and ranking', async () => {
  const f = fakeFetch(FIXTURE);
  const api = client('test-key', f, { pause: 0 });
  const report = await discover(config, api, { city: 'rabat', category: 'cafe', now: NOW });
  const [list] = report.lists;
  assert.equal(list.searched, 5);
  assert.deepEqual(list.passed.map((p) => p.id), ['test-e', 'test-a']);
  assert.deepEqual(list.held.map((p) => p.id), ['test-d']);
  assert.deepEqual(list.rejected.map((p) => p.id), ['test-c']);
  // test-b (5.0 from 6 reviews) never reaches the details step.
  assert.ok(!f.calls.some((c) => c.url.includes('/places/test-b')));
  const search = f.calls.find((c) => c.url.endsWith('/places:searchText'));
  assert.equal(search.init.headers['X-Goog-Api-Key'], 'test-key');
  assert.match(search.init.headers['X-Goog-FieldMask'], /places\.userRatingCount/);
  assert.equal(JSON.parse(search.init.body).includedType, 'cafe');
  assert.equal(JSON.parse(search.init.body).textQuery, 'café in Rabat, Morocco');
  const md = markdown(report);
  assert.match(md, /Example Café E/);
  assert.match(md, /query_place_id=test-e/);
  assert.match(md, /"placeId": "test-a"/);
  assert.doesNotMatch(md, /"placeId": "test-c"/);
});

test('recheck flags a published place whose recent reviews turned bad', async () => {
  const api = client('test-key', fakeFetch(FIXTURE), { pause: 0 });
  const report = await recheck(config, api, [
    { placeId: 'test-a', name: 'Café A', city: 'rabat', category: 'cafe' },
    { placeId: 'test-c', name: 'Café C', city: 'rabat', category: 'cafe' },
  ], { now: NOW });
  assert.deepEqual(report.results.map((r) => r.status), ['pass', 'reject']);
  assert.match(markdown(report), /1 of 2 places need attention/);
});

test('client retries on 429 and reports other errors without the key', async () => {
  let n = 0;
  const flaky = async () => (++n < 2 ? { ok: false, status: 429, text: async () => 'slow down' } : { ok: true, status: 200, json: async () => ({ id: 'x' }) });
  assert.deepEqual(await client('k', flaky, { pause: 0 }).details('x'), { id: 'x' });
  const denied = async () => ({ ok: false, status: 403, text: async () => 'API key not valid' });
  await assert.rejects(client('secret-key', denied, { pause: 0 }).details('x'), (e) => /403/.test(e.message) && !e.message.includes('secret-key'));
});

test('the published list stores no Google ratings or review text', () => {
  const data = readJson('data/top-places.json');
  for (const p of data.places) {
    assert.deepEqual(Object.keys(p).sort().filter((k) => !['placeId', 'name', 'city', 'category', 'note'].includes(k)), [], JSON.stringify(p));
    assert.ok(config.cities[p.city] && config.categories[p.category], JSON.stringify(p));
  }
});
