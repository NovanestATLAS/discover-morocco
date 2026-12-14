// Homepage "trip starter" budget estimator.
import { STYLES, estimate, describe, fmt } from './budget.js';
import { t } from './i18n.js';

const form = document.getElementById('budget-form');
if (form) {
  const $ = (id) => document.getElementById(id);
  const custom = $('custom-range');
  const result = $('result');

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
    result.append(strong, document.createElement('br'), t('Based on {per} per person, per day. Excludes international flights; adjust for transport, season and activities.', { per }));
  };

  form.addEventListener('submit', (e) => { e.preventDefault(); render(); });
  form.addEventListener('input', render);
  form.addEventListener('change', render);
}

// Budget calculator page: list the planning ranges from the single source in budget.js.
const ranges = document.getElementById('style-ranges');
if (ranges) {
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
