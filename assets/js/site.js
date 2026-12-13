// Site-wide behaviour: accessible mobile menu, language menu, footer year and analytics.

// Google Analytics 4 Measurement ID ('G-…') or a Google Tag Manager container ('GTM-…'). Loaded on
// every page view, without a consent banner (assets/js/analytics.js). Empty = no analytics.
// Google's hosts are allowed in the Content-Security-Policy in partials/head.html.
// GA4 is loaded directly; the Tag Manager container GTM-PZMXH7X6 is not loaded (using both, with a
// GA4 tag in the container, would count every visit twice). See docs/INDEXING-AND-ANALYTICS.md.
const ANALYTICS_ID = 'G-2FFHK3VT14';

// GitHub Pages also answers plain http until "Enforce HTTPS" is ticked in the repository's Pages
// settings. Until then, send visitors on http to the same page over https (the canonical tags
// already name the https address). Only on the live domain, so local previews are not affected.
const HTTPS_HOSTS = ['godiscovermorocco.com', 'www.godiscovermorocco.com'];
const leavingForHttps = location.protocol === 'http:' && HTTPS_HOSTS.includes(location.hostname);
if (leavingForHttps) {
  location.replace(`https://godiscovermorocco.com${location.pathname}${location.search}${location.hash}`);
}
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

if (ANALYTICS_ID && !leavingForHttps) import('./analytics.js').then((m) => m.init(ANALYTICS_ID));

// Language menu (<details class="langs">): close it on a click elsewhere or with Escape.
document.addEventListener('click', (e) => {
  for (const d of document.querySelectorAll('details.langs[open]')) if (!d.contains(e.target)) d.open = false;
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  for (const d of document.querySelectorAll('details.langs[open]')) { d.open = false; d.querySelector('summary').focus(); }
});
