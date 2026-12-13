// Google Analytics 4: loaded on every page view. There is no consent banner (the owner's decision);
// the privacy notice says so and explains how to opt out. Advertising storage, ad user data and ad
// personalisation stay denied through Google's consent mode, because the site does no advertising.
// Works with a GA4 Measurement ID (G-…) or a Google Tag Manager container (GTM-…).
// Loaded by site.js only when an ID is configured there.

// Not loaded for automated browsers (tests, crawlers that identify themselves as such), so that
// they never add fake visits to the statistics.
const automated = () => navigator.webdriver === true;

export function init(id) {
  if (!/^(G|GTM)-[A-Z0-9]+$/.test(id) || automated()) return;
  try { localStorage.removeItem('dm-analytics-consent'); } catch { /* the old banner's answer, no longer used */ }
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
