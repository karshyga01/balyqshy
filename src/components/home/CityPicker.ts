// City picker island of the home page. The page is built for the default city and works without JS:
// the picker is a <details> list of links to the forecast pages. With JS, choosing a city swaps the texts
// of the summary in place (the boxes keep their sizes, so nothing shifts) and remembers the choice.
// Storage can be missing or throw (Safari private mode, blocked cookies): then the choice lasts the visit.
// Ban statuses are build-day snapshots: every status shown, the default one and each one swapped in, goes
// through the stale-green guard (green turns neutral once the build day is over, ../bans/staleGreen.ts).
import { todayInKz } from '../../lib/dates';
import type { CitySummary, HomeData } from '../../lib/home/summary';
import { guardGreen } from '../bans/staleGreen';

const KEY = 'balyqshy:city';

function load(): string | null {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function save(id: string) {
  try {
    window.localStorage.setItem(KEY, id);
  } catch {
    // Not remembered; the page still shows the chosen city.
  }
}

const el = (name: string) => document.querySelector<HTMLElement>(`[data-home="${name}"]`);
const today = todayInKz(new Date());

/**
 * Set the text of [data-home=name]. Empty: `keep` fields stay in place, invisible ([data-empty]), so their
 * box keeps its size; other fields are hidden (only inside boxes with a reserved height, e.g. the h1 chip).
 */
function put(name: string, text: string, keep = false) {
  const node = el(name);
  if (!node) return;
  node.textContent = text;
  if (keep) node.toggleAttribute('data-empty', !text);
  else node.hidden = !text;
}

function apply(c: CitySummary, picker: HTMLElement) {
  put('city', c.name);
  put('when', c.when);
  put('verdict', c.verdict);
  put('score', c.score ? c.score.text : '', true);
  put('lead', c.lead);
  put('best', c.best, true);
  put('region', c.ban.region);
  put('ban-label', c.ban.label);
  put('ban-sub', c.ban.sub, true);
  el('forecast')?.setAttribute('href', c.forecast);
  const places = el('places');
  if (places) {
    // Without a places page the line keeps its box but is invisible (and its link unreachable).
    el('places-line')?.toggleAttribute('data-empty', !c.places);
    if (c.places) {
      places.textContent = c.places.label;
      places.setAttribute('href', c.places.href);
    }
  }
  el('ban-link')?.setAttribute('href', c.ban.href);
  const ban = el('ban');
  if (ban) {
    ban.dataset.tone = c.ban.tone;
    guardGreen(ban, today);
  }
  const stars = c.score ? c.score.stars : 0;
  document.querySelectorAll('[data-glints] li').forEach((li, i) => li.classList.toggle('on', i < stars));
  picker.querySelectorAll<HTMLElement>('a[data-city]').forEach((a) => {
    if (a.dataset.city === c.id) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  });
}

// The server-rendered default city first: it stays if there is no saved choice or the data is broken.
const homeBan = el('ban');
if (homeBan) guardGreen(homeBan, today);

const source = document.getElementById('home-data');
const picker = el('picker') as HTMLDetailsElement | null;
let data: HomeData | undefined;
try {
  data = JSON.parse(source?.textContent ?? '') as HomeData;
} catch {
  // Broken data: keep the server-rendered default city and the plain links.
}
if (data && picker) {
  const byId = new Map(data.cities.map((c) => [c.id, c]));
  const saved = byId.get(load() ?? '');
  if (saved && saved.id !== data.default) apply(saved, picker);

  const close = () => {
    picker.open = false;
    picker.querySelector('summary')?.focus();
  };
  picker.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('a[data-city]');
    const c = a && byId.get(a.dataset.city ?? '');
    // Modified clicks keep the link behaviour: open the city's forecast page.
    if (!c || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    apply(c, picker);
    save(c.id);
    close();
  });
  picker.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && picker.open) close();
  });
  document.addEventListener('click', (e) => {
    if (picker.open && !picker.contains(e.target as Node)) picker.open = false;
  });
}
