// Click-to-play YouTube: nothing loads from YouTube until the visitor presses play.
export function initEmbeds() {
  for (const box of document.querySelectorAll('[data-yt]')) {
    const id = box.dataset.yt;
    const button = box.querySelector('button');
    if (!/^[\w-]{11}$/.test(id) || !button) continue;
    button.addEventListener('click', () => {
      const frame = document.createElement('iframe');
      frame.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;
      frame.title = button.textContent.trim();
      frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      box.replaceChildren(frame);
      box.classList.add('is-playing');
      frame.focus();
    });
  }
}

// Home page video tour (self-hosted MP4): nothing but the poster loads until the visitor presses play.
// Phones (max-width: 640px, the same query as the CSS) get the vertical cut, everything else the 16:9 cut.
// The files sit next to the poster image, so the address works from /, /fr/ and /es/.
export function initPromo() {
  for (const box of document.querySelectorAll('[data-promo]')) {
    const button = box.querySelector('button');
    const img = box.querySelector('img');
    if (!button || !img) continue;
    button.addEventListener('click', () => {
      const tall = window.matchMedia('(max-width: 640px)').matches;
      const name = tall ? box.dataset.tall : box.dataset.wide;
      if (!/^[\w-]+\.mp4$/.test(name || '')) return;
      const video = document.createElement('video');
      video.controls = true;
      video.playsInline = true;
      video.preload = 'auto';
      video.poster = img.currentSrc || img.src;
      video.src = new URL(name, img.src).href;
      video.setAttribute('aria-label', button.textContent.trim());
      box.replaceChildren(video);
      box.classList.add('is-playing');
      video.play().catch(() => {});
      video.focus();
      import('./track.js').then((m) => m.track('promo_video_play', { video_format: tall ? '9x16' : '16x9' })).catch(() => {});
    });
  }
}
