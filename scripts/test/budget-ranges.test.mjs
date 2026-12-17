// budget.html lists the daily planning ranges as static HTML (so they show without JavaScript).
// This test keeps those rows in step with the single source of truth in assets/js/budget.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = new URL('../../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');

test('static budget ranges match budget.js', () => {
  const js = read('assets/js/budget.js');
  const styles = [...js.matchAll(/label: '([^']+)', min: (\d+), max: (\d+)/g)];
  assert.ok(styles.length >= 3, 'styles found in budget.js');
  const tbody = read('budget.html').match(/<tbody id="style-ranges">([\s\S]*?)<\/tbody>/)[1];
  const fmt = (n) => new Intl.NumberFormat('en-US').format(Number(n));
  for (const [, label, min, max] of styles) {
    assert.ok(tbody.includes(`<th scope="row">${label}</th><td>${fmt(min)}–${fmt(max)} MAD</td>`), `row for ${label}`);
  }
  assert.equal((tbody.match(/<tr>/g) || []).length, styles.length);
});
