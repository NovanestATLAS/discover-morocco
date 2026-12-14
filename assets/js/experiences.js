// Traveller experiences: filter the article cards by destination and theme.
// Without JavaScript the filters stay hidden and every card is shown.
const root = document.querySelector('[data-exp-filters]');
if (root) {
  const cards = [...document.querySelectorAll('[data-exp-card]')];
  const status = root.querySelector('[data-exp-status]');
  const empty = document.querySelector('[data-exp-empty]');
  const state = { destination: 'all', theme: 'all' };
  const matches = (card, key, value) => value === 'all' || card.dataset[key].split(' ').includes(value);
  root.hidden = false;
  root.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-filter]');
    if (!button) return;
    const group = button.dataset.filter;
    state[group] = button.dataset.value;
    for (const b of root.querySelectorAll(`button[data-filter="${group}"]`)) b.setAttribute('aria-pressed', String(b === button));
    let shown = 0;
    for (const card of cards) {
      const ok = matches(card, 'destinations', state.destination) && matches(card, 'themes', state.theme);
      card.hidden = !ok;
      if (ok) shown += 1;
    }
    status.textContent = shown === 1 ? '1 article' : `${shown} articles`;
    empty.hidden = shown > 0;
  });
}
