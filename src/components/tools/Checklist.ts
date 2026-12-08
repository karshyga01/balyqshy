// Checklist island (ChecklistPage.astro). The lists work without it; this adds: ticks remembered per list in
// localStorage (balyqshy:checklist:<list id> = JSON array of item ids; ids are shared by the ru and kk pages),
// the «Отмечено N из M» counter, clearing the memory on «Сбросить» (a native form reset) and «Распечатать»,
// which prints only its own list. Storage can be missing or throw (Safari private mode): ticks then last the visit.
const PREFIX = 'balyqshy:checklist:';

function load(id: string): Set<string> {
  try {
    const raw = window.localStorage.getItem(PREFIX + id);
    const ids: unknown = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(ids) ? ids.filter((x): x is string => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

function save(id: string, ticked: string[]) {
  try {
    if (ticked.length) window.localStorage.setItem(PREFIX + id, JSON.stringify(ticked));
    else window.localStorage.removeItem(PREFIX + id);
  } catch {
    // Not remembered; the ticks stay on the page.
  }
}

for (const form of document.querySelectorAll<HTMLFormElement>('form[data-checklist]')) {
  const id = form.dataset.checklist!;
  const boxes = [...form.querySelectorAll<HTMLInputElement>('input[data-item]')];
  const count = form.querySelector<HTMLElement>('[data-checklist-count]');
  const template = count?.dataset.template ?? '';

  const update = () => {
    const ticked = boxes.filter((b) => b.checked).map((b) => b.value);
    if (count) count.textContent = template.replace('{done}', String(ticked.length)).replace('{total}', String(boxes.length));
    return ticked;
  };

  const saved = load(id);
  for (const b of boxes) b.checked = saved.has(b.value);
  update();

  form.addEventListener('change', () => save(id, update()));
  // `reset` fires before the browser clears the boxes: read them on the next task.
  form.addEventListener('reset', () => setTimeout(() => save(id, update())));

  const print = form.querySelector<HTMLButtonElement>('[data-checklist-print]');
  const section = form.closest<HTMLElement>('[data-checklist-section]');
  if (print && section) {
    print.hidden = false;
    print.addEventListener('click', () => {
      document.body.setAttribute('data-printing', '');
      section.setAttribute('data-printing', '');
      window.print();
    });
  }
}

window.addEventListener('afterprint', () => {
  document.body.removeAttribute('data-printing');
  for (const s of document.querySelectorAll('[data-printing]')) s.removeAttribute('data-printing');
});
