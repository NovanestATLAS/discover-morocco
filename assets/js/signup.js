// Free route guide sign-up (form.signup-form, on the 7-day Marrakech, Sahara and Essaouira route).
// The address and the consent go to Web3Forms (https://web3forms.com, free plan), which emails
// them to the inbox registered with the access key below. The key is public by design: it can
// only deliver messages to that one inbox. Leave KEY empty to switch the form off (the page then
// says the guide is not available yet and keeps the route text, which is the same content).
// The address also goes to Brevo (https://www.brevo.com, free plan): one Brevo sign-up form per
// language adds it to the "GoDiscoverMorocco - 7-day route guide" list and sends the welcome email
// (with the PDF and guide links) in that language, from support@godiscovermorocco.com. Brevo does
// not allow reading its answer from another site, so the request is sent "no-cors" and counted as
// sent when the browser delivers it. Empty BREVO to switch this part off.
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
const BREVO = {
  en: 'https://7112c958.sibforms.com/serve/MUIFAFF_Hikm_Qi6EgO4_-B4TelsQogBLI08TqG8BKa_siFzAaL8v5mpepcnkIbcylkjNaMajtKiOjo3cHBP6PlRoNdAJnUGmIEDDV-4Y6g5zZARRBscMuvUo7Okoi1GE9CtsQXCwQJwQfhI3QhLcoE9RVn9sygSCeGN_VFbdK0PCcZY_JPpkiJTz4ChmFLti_cFQn1LxMOJ4tBTzQ==',
  fr: 'https://7112c958.sibforms.com/serve/MUIFAApleORJmr7hFd9R0oae1eBozpOPEYrwFyDnT_vfPAXgX7O24jTCmViS_N72rvTFd0UgdTKFGhAmVCi3G9ajQfCUBAyPwviK3SJ1dycBY6nL7WFjeBZpN_xKvuWSZihNviLBb2xl2XRCmCe1qHVu83yK0CwCzwTfdnm3TYkpACZ83LS6CJND15DhPQ1yERPfKgypCirv9RzDNg==',
  es: 'https://7112c958.sibforms.com/serve/MUIFAF0SdV08ohhnTPTcDLW7dw9OyWF3SSEYtne12LMThpl4rwegS0kYjecYqtTRMvfQ1LZ0BEosqEWk5SbQ-TKhclgSvccDgzAoG5ZAl-Nv3U9XGXJoHfXEykCLVen5ToJqVaaK775viXEy-qQUvDEuPOSY5ed4qMfXMULkakLa7Hyf7CG8GOJvWXUuyx8wnx9Gw9G9kfserakbhw==',
};
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function pdfUrl(guide) {
  const files = PDFS[guide];
  if (!files) return '';
  return new URL(`../pdf/${files[LANG] || files.en}`, import.meta.url).href;
}

// Adds the address to the Brevo list for the page's language; Brevo then sends the welcome email.
function toBrevo(email) {
  const lang = BREVO[LANG] ? LANG : 'en';
  if (!BREVO[lang]) return Promise.resolve(false);
  const body = new FormData();
  body.append('EMAIL', email);
  body.append('email_address_check', ''); // Brevo's own robot trap: must stay empty
  body.append('locale', lang);
  body.append('html_type', 'simple');
  return fetch(BREVO[lang], { method: 'POST', mode: 'no-cors', body }).then(() => true, () => false);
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
    const web3 = fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(data),
    })
      .then((r) => r.json().catch(() => ({ success: r.ok })))
      .then((j) => Boolean(j && j.success), () => false);
    Promise.all([web3, toBrevo(email)])
      .then(([notified, welcomed]) => {
        const ok = notified || welcomed;
        track('route_pdf_signup', { guide, signup_saved: ok ? 'yes' : 'no', welcome_email: welcomed ? 'yes' : 'no' });
        say('');
        finish(ok);
      })
      .finally(() => { btn.disabled = false; });
  });
}

export function initSignup() {
  for (const form of document.querySelectorAll('form.signup-form[data-signup]')) setup(form);
}
