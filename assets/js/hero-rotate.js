// Rotating background photo for the main pages: <img ... data-hero-rotate> in the home hero
// (.hero-media) or a page hero (.page-hero .hero-bg). The photo in the HTML is shown first and stays
// as the fallback; every 5 minutes the next photo of HERO_PHOTOS (riads, the Atlas, the desert)
// fades in. Only the next photo is downloaded, and only just before it is shown. Nothing rotates
// when the visitor prefers reduced motion or has Data Saver on, and the timer waits while the tab
// is hidden.
import { HERO_PHOTOS } from './hero-photos.js';
import { LANG } from './i18n.js';

const EVERY_MS = 5 * 60 * 1000;
const FADE_MS = 1200;

function srcFor(slug, w) { return new URL(`../photos/${slug}-${w}.webp`, import.meta.url).href; }

function slugOf(img) {
  const m = (img.currentSrc || img.src || '').match(/\/assets\/photos\/([a-z0-9-]+)-\d+\.webp/);
  return m ? m[1] : '';
}

function prepare(template, photo) {
  const img = template.cloneNode(false);
  img.removeAttribute('fetchpriority');
  img.removeAttribute('id');
  img.loading = 'eager';
  img.decoding = 'async';
  img.width = photo.w;
  img.height = photo.h;
  img.alt = photo.alt[LANG] || photo.alt.en;
  img.srcset = [480, 960, 1280].map((w) => `${srcFor(photo.slug, w)} ${w}w`).join(', ');
  img.src = srcFor(photo.slug, 960);
  img.classList.add('hero-rot', 'hero-rot-in');
  return img;
}

export function initHeroRotation(root = document) {
  const imgs = [...root.querySelectorAll('img[data-hero-rotate]')];
  if (!imgs.length || HERO_PHOTOS.length < 2) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (navigator.connection && navigator.connection.saveData) return;

  for (const first of imgs) {
    let current = first;
    let index = HERO_PHOTOS.findIndex((p) => p.slug === slugOf(first));
    let due = Date.now() + EVERY_MS;
    let busy = false;

    const swap = async () => {
      if (busy) return;
      busy = true;
      const next = HERO_PHOTOS[(index + 1) % HERO_PHOTOS.length];
      const img = prepare(current, next);
      current.after(img);
      try { await img.decode(); } catch { img.remove(); busy = false; due = Date.now() + EVERY_MS; return; }
      requestAnimationFrame(() => img.classList.remove('hero-rot-in'));
      const old = current;
      setTimeout(() => old.remove(), FADE_MS + 100);
      current = img;
      index = HERO_PHOTOS.indexOf(next);
      due = Date.now() + EVERY_MS;
      busy = false;
    };

    // One check every 15 s: cheap, and it lets a hidden tab wait instead of piling up swaps.
    setInterval(() => { if (!document.hidden && Date.now() >= due) swap(); }, 15000);
  }
}
