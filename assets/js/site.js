// Site-wide behaviour: accessible mobile menu, footer year and analytics consent.

// Google Tag Manager container ('GTM-…') or Google Analytics 4 Measurement ID ('G-…'). Loaded only
// after the visitor accepts the consent banner (assets/js/analytics.js). Empty = no analytics, no
// banner. Google's hosts are allowed in the Content-Security-Policy in partials/head.html.
const ANALYTICS_ID = 'GTM-PZMXH7X6';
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

// Language menu (<details class="langs">): close it on a click elsewhere or with Escape.
document.addEventListener('click', (e) => {
  for (const d of document.querySelectorAll('details.langs[open]')) if (!d.contains(e.target)) d.open = false;
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  for (const d of document.querySelectorAll('details.langs[open]')) { d.open = false; d.querySelector('summary').focus(); }
});
