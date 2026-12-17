// "Was this page helpful?" at the end of each guide. A vote is sent as the GA4 event
// page_feedback (helpful: yes|no) through track.js, so it is only recorded for visitors whose
// analytics consent allows it, and it carries the page path only, never personal data.
// One vote per page per browser (kept in localStorage); nothing is shown on tools, hubs or
// legal pages.
import { t } from './i18n.js';

const KEY = 'dm-feedback';
const SKIP = new Set(['', 'index.html', 'search.html', 'privacy.html', 'about.html', 'gallery.html', '404.html', 'planner.html', 'itineraries.html']);
const EMAIL = 'support@godiscovermorocco.com';

function voted() {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; }
}
function remember(path, answer) {
  try { const v = voted(); v[path] = answer; localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* private mode */ }
}

function thanks(box, answer) {
  box.replaceChildren();
  const p = document.createElement('p');
  p.className = 'feedback-q';
  p.setAttribute('role', 'status');
  if (answer === 'yes') {
    p.textContent = t('Thank you, that helps us.');
  } else {
    p.append(t('Thank you. To tell us what was missing or out of date, write to '));
    const a = document.createElement('a');
    a.href = `mailto:${EMAIL}`;
    a.textContent = EMAIL;
    p.append(a, '.');
  }
  box.append(p);
}

export function initFeedback() {
  const main = document.querySelector('main');
  const canon = document.querySelector('link[rel="canonical"]')?.href || location.href;
  let page;
  try { page = new URL(canon).pathname.split('/').pop(); } catch { return; }
  if (!main || SKIP.has(page) || document.querySelector('meta[name="robots"][content*="noindex"]')) return;

  const box = document.createElement('aside');
  box.className = 'feedback no-print';
  box.setAttribute('aria-label', t('Page feedback'));
  const path = location.pathname;
  const previous = voted()[path];
  if (previous) {
    thanks(box, previous);
  } else {
    const q = document.createElement('p');
    q.className = 'feedback-q';
    q.textContent = t('Was this page helpful?');
    const actions = document.createElement('div');
    actions.className = 'feedback-actions';
    for (const [answer, label] of [['yes', t('Yes')], ['no', t('No')]]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn ghost';
      b.textContent = label;
      b.dataset.trackEvent = 'page_feedback';
      b.dataset.trackHelpful = answer;
      b.addEventListener('click', () => { remember(path, answer); thanks(box, answer); });
      actions.append(b);
    }
    box.append(q, actions);
  }
  const related = main.querySelector('.related');
  if (related) related.before(box); else main.append(box);
}
