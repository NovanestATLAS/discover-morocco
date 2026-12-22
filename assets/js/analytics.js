// Google Analytics 4 and the Travelpayouts site script, loaded only after the visitor accepts.
//
// Every visitor, wherever they are, is asked first in a small banner: nothing is loaded from Google
// or Travelpayouts and no cookie is set until they click "Accept cookies". Declining, or ignoring the
// banner, keeps both off, and partner-link clicks are then not counted either (track.js sends events
// only through the loaded tag). The answer is kept in localStorage, and "Cookie settings" in the
// footer lets anyone change it. Advertising storage, ad user data and ad personalisation always stay
// denied through Google's consent mode, because the site does no advertising.
// Works with a GA4 Measurement ID (G-…) or a Google Tag Manager container (GTM-…).
// Loaded by site.js only when an ID is configured there.
//
// Travelpayouts: the code from the Travelpayouts dashboard sits in every page's <head> (partials/
// head.html) as an inert <script type="text/plain" id="travelpayouts-site-script">, so the site can be
// verified, and only its data-src is loaded here after consent. The site shows no banners, pop-ups
// or other display ads: the Drive tools stay switched off in the Travelpayouts dashboard, and
// guardPartnerLinks() puts back any partner card link that another script rewrites.
import { t } from './i18n.js';

const KEY = 'dm-analytics-consent';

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
  loadTravelpayouts();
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

// The Travelpayouts site script, taken from the inert copy in <head>; only its own https host.
function loadTravelpayouts() {
  const holder = document.getElementById('travelpayouts-site-script');
  const src = holder?.dataset.src || '';
  if (!/^https:\/\/emrldtp\.com\/[\w.-]+\.js(\?[\w=&-]*)?$/.test(src)) return;
  guardPartnerLinks();
  const s = document.createElement('script');
  s.async = true;
  s.setAttribute('data-cmp-ab', holder.dataset.cmpAb || '2');
  s.src = src;
  document.head.append(s);
}

// Keep our own partner links (GetYourGuide, Viator, DiscoverCars…) exactly as written by
// recommendations.js, which stores each one's address in data-affiliate-href.
function guardPartnerLinks() {
  const fix = (a) => {
    const href = a.dataset.affiliateHref;
    if (href && a.getAttribute('href') !== href) a.setAttribute('href', href);
  };
  new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === 'attributes' && r.target.matches?.('a[data-affiliate-href]')) fix(r.target);
    }
  }).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['href'] });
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
  p.append(t('May we use cookies from Google Analytics, to count visits, and from our booking partner Travelpayouts, to credit bookings made through our links? Nothing is loaded unless you accept. '));
  const a = document.createElement('a');
  a.href = privacyHref;
  a.textContent = t('Privacy notice');
  p.append(a);
  const actions = document.createElement('div');
  actions.className = 'consent-actions';
  const yes = document.createElement('button');
  yes.type = 'button'; yes.className = 'btn'; yes.textContent = t('Accept cookies');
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
  else banner(id, privacyHref);
  for (const btn of document.querySelectorAll('[data-consent-open]')) {
    btn.hidden = false;
    btn.addEventListener('click', () => {
      document.querySelector('.consent')?.remove();
      banner(id, privacyHref).querySelector('button')?.focus();
    });
  }
}
