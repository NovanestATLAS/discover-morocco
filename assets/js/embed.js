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
