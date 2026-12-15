// Rules for showing an affiliate link (assets/js/affiliates.js) and the shipped config.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { affiliateUrl, activeProviders } from '../../assets/js/affiliates.js';

const base = { id: 'booking', name: 'Booking.com', category: 'accommodation', enabled: true, baseUrl: '', trackingId: '', trackingParam: '', disclosureLabel: 'Affiliate link', domains: ['booking.com'] };

test('shipped config: six providers, all off, no URLs or IDs', () => {
  const { providers } = JSON.parse(fs.readFileSync('data/affiliates.json', 'utf8'));
  assert.deepEqual(providers.map((p) => p.id), ['booking', 'agoda', 'getyourguide', 'viator', 'discovercars', 'airalo']);
  for (const p of providers) {
    assert.equal(p.enabled, false, p.id);
    assert.equal(p.baseUrl, '', p.id);
    assert.equal(p.trackingId, '', p.id);
    assert.ok(['accommodation', 'activity', 'transport'].includes(p.category), p.id);
    assert.ok(p.disclosureLabel && p.domains.length, p.id);
    assert.equal(affiliateUrl(p), null, p.id);
  }
  assert.equal(activeProviders(providers, 'accommodation').length, 0);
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
