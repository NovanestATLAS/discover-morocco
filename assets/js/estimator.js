// Homepage "trip starter" budget estimator.
import { STYLES, estimate, describe, fmt } from './budget.js';
import { t } from './i18n.js';
import { track } from './track.js';

const form = document.getElementById('budget-form');
if (form) {
  const $ = (id) => document.getElementById(id);
  const custom = $('custom-range');
  const result = $('result');

  // One budget_estimate event per settled estimate (not one per keystroke); only sent if GA4 is allowed.
  let timer;
  const report = (style) => {
    clearTimeout(timer);
    timer = setTimeout(() => track('budget_estimate', { travel_style: style, trip_days: Number($('days').value), travellers: Number($('people').value) }), 1500);
  };

  const render = () => {
    const style = $('style').value;
    custom.hidden = style !== 'custom';
    const est = estimate({ days: $('days').value, people: $('people').value, style, customMin: $('custom-min').value, customMax: $('custom-max').value });
    result.replaceChildren();
    if (!est) {
      result.textContent = t(style === 'custom' ? 'Enter your own daily amount per person (MAD) to see a total.' : 'Enter valid numbers to see an estimate.');
      return;
    }
    const strong = document.createElement('strong');
    strong.textContent = describe(est) + '.';
    const per = est.perDay.min === est.perDay.max ? `${fmt(est.perDay.min)} MAD` : `${fmt(est.perDay.min)}–${fmt(est.perDay.max)} MAD`;
    report(style);
    result.append(strong, document.createElement('br'), t('Based on {per} per person, per day. Excludes international flights; adjust for transport, season and activities.', { per }));
  };

  form.addEventListener('submit', (e) => { e.preventDefault(); render(); });
  form.addEventListener('input', render);
  form.addEventListener('change', render);
}

// Budget calculator page: budget.html lists the ranges as static rows (kept in step with budget.js by
// scripts/test/budget-ranges.test.mjs); fill them from budget.js only if the rows are missing.
const ranges = document.getElementById('style-ranges');
if (ranges && !ranges.children.length) {
  for (const s of Object.values(STYLES)) {
    const tr = document.createElement('tr');
    const th = document.createElement('th');
    th.scope = 'row';
    th.textContent = t(s.label);
    const td = document.createElement('td');
    td.textContent = `${fmt(s.min)}–${fmt(s.max)} MAD`;
    tr.append(th, td);
    ranges.append(tr);
  }
}
