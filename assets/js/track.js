// Google Analytics 4 events, only where consent allows. window.gtag exists only after
// analytics.js has loaded GA4 (after "Accept" in European time zones, on the first visit
// elsewhere, never for automated browsers), so before that nothing is sent and nothing
// breaks. No second GA4 set-up and no extra page views: events go through the existing tag.
// Parameters are page paths, place ids and tool settings only, never personal data.
import { LANG } from './i18n.js';

const clean = (params) => Object.fromEntries(Object.entries(params)
  .filter(([, v]) => v !== undefined && v !== null && v !== '')
  .map(([k, v]) => [k, typeof v === 'number' ? v : String(v).slice(0, 100)]));

export function track(name, params = {}) {
  if (typeof window.gtag !== 'function') return false;
  try { window.gtag('event', name, clean({ page_language: LANG, ...params })); return true; } catch { return false; }
}

// data-track-action="add_stop" → action: 'add_stop'
const snake = (s) => s.replace(/^[A-Z]/, (c) => c.toLowerCase()).replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
// Internal links between guides, itineraries and tools that count as contextual calls to action.
const CTA = '.itin-open a, .pill-links a, .related a, .reco a, .content a.btn';

export function initTracking() {
  document.addEventListener('click', (e) => {
    const el = e.target.closest?.('a, button');
    if (!el || el.getAttribute('aria-disabled') === 'true') return;
    const context = el.closest('[data-reco-context]')?.dataset.recoContext || location.pathname;
    if (el.dataset.affiliateProvider) {
      track('affiliate_click', { provider: el.dataset.affiliateProvider, affiliate_category: el.dataset.affiliateCategory, content_context: context });
      return;
    }
    if (el.dataset.trackEvent) {
      const params = { content_context: context };
      for (const [k, v] of Object.entries(el.dataset)) if (k.startsWith('track') && k !== 'trackEvent') params[snake(k.slice(5))] = v;
      track(el.dataset.trackEvent, params);
      return;
    }
    if (el.tagName === 'A' && el.matches(CTA)) {
      let url;
      try { url = new URL(el.href, location.href); } catch { return; }
      if (url.origin === location.origin) track('cta_click', { link_path: url.pathname, content_context: context });
    }
  }, { capture: true });
}
