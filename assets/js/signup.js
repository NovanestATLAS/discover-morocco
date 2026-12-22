// Free route guide sign-up (form.signup-form, on the 7-day Marrakech, Sahara and Essaouira route).
// The address and the consent go to Web3Forms (https://web3forms.com, free plan), which emails
// them to the inbox registered with the access key below. The key is public by design: it can
// only deliver messages to that one inbox. Leave KEY empty to switch the form off (the page then
// says the guide is not available yet and keeps the route text, which is the same content).
// After a successful sign-up the PDF in the page's language is offered for download.
// Analytics: one GA4 event, route_pdf_signup, through track.js (consent-aware, no personal data).
import { LANG, t } from './i18n.js';
import { track } from './track.js';

const KEY = 'd5dd4775-3f49-4699-8e24-f912ad749d75';
const ENDPOINT = 'https://api.web3forms.com/submit';
const PDFS = {
  'route-7-days': {
    en: 'morocco-7-day-route-marrakech-sahara-essaouira.pdf',
    fr: 'maroc-itineraire-7-jours-marrakech-sahara-essaouira.pdf',
    es: 'marruecos-ruta-7-dias-marrakech-sahara-essaouira.pdf',
  },
};
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function pdfUrl(guide) {
  const files = PDFS[guide];
  if (!files) return '';
  return new URL(`../pdf/${files[LANG] || files.en}`, import.meta.url).href;
}

function setup(form) {
  const guide = form.dataset.signup;
  const status = form.querySelector('.signup-status');
  const btn = form.querySelector('button[type="submit"]');
  const done = form.parentElement.querySelector('.signup-done');
  const link = done?.querySelector('a');
  const say = (text, kind = '') => { status.textContent = text; status.className = `signup-status${kind ? ` ${kind}` : ''}`; };
  if (!KEY || !PDFS[guide]) { say(t('The free PDF is not available yet. Everything in it is on this page.'), 'bad'); return; }
  btn.disabled = false;

  const finish = (saved) => {
    if (link) { link.href = pdfUrl(guide); link.setAttribute('download', ''); }
    form.hidden = true;
    if (done) {
      done.hidden = false;
      const msg = done.querySelector('.signup-msg');
      if (msg) msg.textContent = saved
        ? t('Thank you! Your guide is ready to download.')
        : t('We could not save your address just now, but your guide is ready to download.');
      link?.focus();
    }
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (form.elements.botcheck?.checked) return; // a robot ticked the hidden box
    const email = form.elements.email.value.trim();
    if (!EMAIL_RE.test(email)) { say(t('Please enter a valid email address.'), 'bad'); form.elements.email.focus(); return; }
    if (!form.elements.consent.checked) { say(t('Please tick the box to agree to receive the guide and our emails.'), 'bad'); form.elements.consent.focus(); return; }
    btn.disabled = true;
    say(t('Sending…'));
    const data = {
      access_key: KEY,
      subject: `[GoDiscoverMorocco] New sign-up: ${guide} (${LANG})`,
      from_name: 'GoDiscoverMorocco.com',
      email,
      guide,
      language: LANG,
      consent: 'Ticked: agrees to receive the guide and occasional trip-planning emails; can unsubscribe at any time',
      consent_text: form.querySelector('label[for="signup-consent"]')?.textContent.trim().slice(0, 300) || '',
      page: location.href.split('#')[0],
    };
    fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(data),
    })
      .then((r) => r.json().catch(() => ({ success: r.ok })))
      .then((j) => {
        const ok = Boolean(j && j.success);
        track('route_pdf_signup', { guide, signup_saved: ok ? 'yes' : 'no' });
        say('');
        finish(ok);
      }, () => { track('route_pdf_signup', { guide, signup_saved: 'no' }); say(''); finish(false); })
      .finally(() => { btn.disabled = false; });
  });
}

export function initSignup() {
  for (const form of document.querySelectorAll('form.signup-form[data-signup]')) setup(form);
}
