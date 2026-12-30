// "Install the app" button in the header ([data-install], hidden until it can work).
// Chrome, Edge and Samsung Internet (Android, Windows, macOS, ChromeOS): the browser's own install prompt.
// iPhone and iPad: a short panel with the Share > Add to Home Screen steps, since iOS has no prompt.
// The button stays hidden when the site is already opened as the installed app.
import { t } from './i18n.js';

export function initInstall() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register(new URL('../../sw.js', import.meta.url), { updateViaCache: 'none' }).catch(() => {});
  }
  const btn = document.querySelector('[data-install]');
  const installed = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if (!btn || installed) return;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let prompt = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); prompt = e; btn.hidden = false; });
  window.addEventListener('appinstalled', () => { prompt = null; btn.hidden = true; });
  if (ios) btn.hidden = false;
  btn.addEventListener('click', async () => {
    if (prompt) {
      const p = prompt; prompt = null;
      p.prompt();
      const { outcome } = await p.userChoice;
      if (outcome === 'accepted') btn.hidden = true;
      return;
    }
    if (ios) showSteps(btn);
  });
}

function showSteps(btn) {
  let dlg = document.getElementById('install-steps');
  if (!dlg) {
    dlg = document.createElement('dialog');
    dlg.id = 'install-steps';
    dlg.className = 'install-steps';
    dlg.setAttribute('aria-labelledby', 'install-steps-title');
    const h = document.createElement('h2');
    h.id = 'install-steps-title';
    h.textContent = t('Add GoDiscoverMorocco.com to your Home Screen');
    const ol = document.createElement('ol');
    for (const s of [t('Tap the Share button (the square with an arrow) in Safari’s toolbar.'), t('Scroll down and tap “Add to Home Screen”.'), t('Tap “Add”. The guide opens from its own icon, like an app.')]) {
      const li = document.createElement('li'); li.textContent = s; ol.append(li);
    }
    const close = document.createElement('button');
    close.type = 'button'; close.className = 'btn'; close.textContent = t('Close');
    close.addEventListener('click', () => dlg.close());
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener('close', () => btn.focus());
    dlg.append(h, ol, close);
    document.body.append(dlg);
  }
  dlg.showModal();
}
