// Site-wide behaviour: accessible mobile menu, language menu, footer year and analytics.

// Google Analytics 4 Measurement ID ('G-…') or a Google Tag Manager container ('GTM-…'). Every visitor
// is asked first; see assets/js/analytics.js. Empty = no analytics, no banner.
// Google's hosts are allowed in the Content-Security-Policy in partials/head.html.
// GA4 is loaded directly; the Tag Manager container GTM-PZMXH7X6 is not loaded (using both, with a
// GA4 tag in the container, would count every visit twice). See docs/INDEXING-AND-ANALYTICS.md.
const ANALYTICS_ID = 'G-2FFHK3VT14';
const menu = document.querySelector('.menu');
const nav = document.getElementById('site-nav');

if (menu && nav) {
  const setOpen = (open, { focusButton = false } = {}) => {
    menu.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('open', open);
    if (!open && focusButton) menu.focus();
  };
  menu.addEventListener('click', () => setOpen(menu.getAttribute('aria-expanded') !== 'true'));
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') setOpen(false, { focusButton: true });
  });
  document.addEventListener('click', (e) => {
    if (menu.getAttribute('aria-expanded') === 'true' && !nav.contains(e.target) && !menu.contains(e.target)) setOpen(false);
  });
  // Reset when the viewport grows past the mobile breakpoint.
  window.matchMedia('(min-width: 981px)').addEventListener('change', (mq) => { if (mq.matches) setOpen(false); });
}

document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = String(new Date().getFullYear()); });

if (ANALYTICS_ID) {
  const privacy = document.querySelector('a[href$="privacy.html"]')?.getAttribute('href') || 'privacy.html';
  import('./analytics.js').then((m) => m.init(ANALYTICS_ID, { privacyHref: privacy }));
}

// Consent-aware GA4 events (assets/js/track.js) and partner recommendations, loaded without
// blocking the page; recommendations only where a page has a [data-reco] slot.
import('./track.js').then((m) => m.initTracking()).catch(() => {});
import('./install.js').then((m) => m.initInstall()).catch(() => {});
import('./feedback.js').then((m) => m.initFeedback()).catch(() => {});
if (document.querySelector('[data-reco], [data-reco-inline]')) import('./recommendations.js').then((m) => m.initRecommendations()).catch(() => {});
if (document.querySelector('img[data-hero-rotate]')) import('./hero-rotate.js').then((m) => m.initHeroRotation()).catch(() => {});
if (document.querySelector('form.signup-form')) import('./signup.js').then((m) => m.initSignup()).catch(() => {});
if (document.querySelector('[data-yt]')) import('./embed.js').then((m) => m.initEmbeds()).catch(() => {});
if (document.querySelector('[data-promo]')) import('./embed.js').then((m) => m.initPromo()).catch(() => {});

// Language menu (<details class="langs">): close it on a click elsewhere or with Escape.
document.addEventListener('click', (e) => {
  for (const d of document.querySelectorAll('details.langs[open]')) if (!d.contains(e.target)) d.open = false;
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  for (const d of document.querySelectorAll('details.langs[open]')) { d.open = false; d.querySelector('summary').focus(); }
});

// "Print this route" buttons: hidden without JavaScript, so there is no dead control.
for (const b of document.querySelectorAll('button[data-print]')) {
  b.hidden = false;
  b.addEventListener('click', () => window.print());
}
