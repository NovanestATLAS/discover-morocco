// Site-wide behaviour: accessible mobile menu and footer year.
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
