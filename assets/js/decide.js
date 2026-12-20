// Decision helper: <form data-decide> with radio groups, and result blocks marked
// data-when="days:1 from:marrakech,other". Without JavaScript every result stays visible as a
// list; with it, only the results that match every answered group are shown. All the text is in
// the page itself (translated with it), so this script holds no strings.
for (const form of document.querySelectorAll('form[data-decide]')) {
  const box = document.getElementById(form.dataset.decide);
  if (!box) continue;
  const results = [...box.querySelectorAll('[data-when]')];
  const intro = box.querySelector('[data-decide-intro]');
  const parse = (s) => Object.fromEntries(s.trim().split(/\s+/).map((p) => { const [k, v] = p.split(':'); return [k, v.split(',')]; }));
  const update = () => {
    const answers = Object.fromEntries(new FormData(form));
    const groups = new Set([...form.querySelectorAll('input[type=radio]')].map((i) => i.name));
    if ([...groups].some((g) => !answers[g])) return;
    for (const r of results) {
      const cond = parse(r.dataset.when);
      r.hidden = !Object.entries(cond).every(([k, vals]) => vals.includes(answers[k]));
    }
    if (intro) intro.hidden = true;
    box.classList.add('decided');
  };
  form.addEventListener('change', update);
  form.addEventListener('submit', (e) => { e.preventDefault(); update(); });
  update();
}
