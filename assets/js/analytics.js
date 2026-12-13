// Google Analytics 4, with consent for visitors in Europe.
//
// Visitors whose device is set to a European time zone (where EU, EEA, UK or Swiss data rules
// apply) are asked first: nothing is loaded and no cookie is set until they click "Accept".
// Elsewhere Google Analytics loads on the first visit (the owner's choice). Everyone can change
// their answer with "Cookie settings" in the footer; the answer is kept in localStorage.
// The time zone is a best guess of where a visitor is, not a legal test: when it cannot be read,
// the visitor is asked. Advertising storage, ad user data and ad personalisation always stay
// denied through Google's consent mode, because the site does no advertising.
// Works with a GA4 Measurement ID (G-…) or a Google Tag Manager container (GTM-…).
// Loaded by site.js only when an ID is configured there.
import { t } from './i18n.js';

const KEY = 'dm-analytics-consent';

// IANA time zones where EU, EEA, UK or Swiss rules apply, including the EU's outermost regions.
// Every Europe/* zone is included: asking a few visitors too many is the safe side.
const ASK = /^(Europe\/|Arctic\/Longyearbyen$|Atlantic\/(Azores|Madeira|Canary|Reykjavik|Faroe)$|Asia\/(Nicosia|Famagusta)$|Africa\/Ceuta$|America\/(Guadeloupe|Martinique|Cayenne|Marigot|St_Barthelemy)$|Indian\/(Reunion|Mayotte)$)/;

export function mustAsk(timeZone) {
  return !timeZone || ASK.test(timeZone);
}

function timeZone() {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { return ''; }
}

// Not loaded for automated browsers (tests, crawlers that identify themselves as such), so that
// they never add fake visits to the statistics. The consent choice itself still works for them.
const automated = () => navigator.webdriver === true;

function stored() {
  try { return localStorage.getItem(KEY); } catch { return null; }
}
function store(value) {
  try { localStorage.setItem(KEY, value); } catch { /* private mode: ask again next time */ }
}

let loaded = false;
function load(id) {
  if (loaded || automated()) return;
  loaded = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() { window.dataLayer.push(arguments); };
  window.gtag('consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
  const s = document.createElement('script');
  s.async = true;
  if (id.startsWith('GTM-')) {
    window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    s.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(id)}`;
  } else {
    window.gtag('js', new Date());
    window.gtag('config', id);
    s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  }
  document.head.append(s);
}

// Remove Google Analytics cookies after a visitor declines.
function clearCookies() {
  const host = location.hostname.replace(/^www\./, '');
  for (const c of document.cookie.split(';')) {
    const name = c.split('=')[0].trim();
    if (!/^_ga/.test(name)) continue;
    for (const domain of ['', `; domain=${host}`, `; domain=.${host}`]) document.cookie = `${name}=; Max-Age=0; path=/${domain}`;
  }
}

function banner(id, privacyHref) {
  const box = document.createElement('section');
  box.className = 'consent';
  box.setAttribute('aria-label', t('Cookie choice'));
  const p = document.createElement('p');
  p.append(t('May we use Google Analytics cookies to count visits and see which pages help travellers? Nothing is loaded unless you accept. '));
  const a = document.createElement('a');
  a.href = privacyHref;
  a.textContent = t('Privacy notice');
  p.append(a);
  const actions = document.createElement('div');
  actions.className = 'consent-actions';
  const yes = document.createElement('button');
  yes.type = 'button'; yes.className = 'btn'; yes.textContent = t('Accept analytics');
  const no = document.createElement('button');
  no.type = 'button'; no.className = 'btn ghost'; no.textContent = t('Decline');
  actions.append(yes, no);
  box.append(p, actions);
  const close = (choice) => {
    store(choice);
    box.remove();
    if (choice === 'granted') load(id);
    else if (loaded) { clearCookies(); location.reload(); } // stop a tracker that is already running
    else clearCookies();
  };
  yes.addEventListener('click', () => close('granted'));
  no.addEventListener('click', () => close('denied'));
  document.body.append(box);
  return box;
}

export function init(id, { privacyHref = 'privacy.html' } = {}) {
  if (!/^(G|GTM)-[A-Z0-9]+$/.test(id)) return;
  const choice = stored();
  if (choice === 'granted') load(id);
  else if (choice === 'denied') clearCookies();
  else if (mustAsk(timeZone())) banner(id, privacyHref);
  else load(id);
  for (const btn of document.querySelectorAll('[data-consent-open]')) {
    btn.hidden = false;
    btn.addEventListener('click', () => {
      document.querySelector('.consent')?.remove();
      banner(id, privacyHref).querySelector('button')?.focus();
    });
  }
}
