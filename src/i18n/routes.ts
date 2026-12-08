import type { ArticleSection, Lang } from '../lib/types';

export type RouteKey =
  | 'home'
  | 'bans'
  | 'ban'
  | 'forecasts'
  | 'forecast'
  | 'rules'
  | 'guides'
  | 'article'
  | 'privacy'
  | 'contacts'
  /** Fish reference: index and one fish (slug = fish id, same in both languages). */
  | 'fishes'
  | 'fish'
  /** «Что клюёт»: current month, and one month (slug = month slug in the language, see src/lib/fish/months.ts). */
  | 'biting'
  | 'bitingMonth'
  /** Packing checklists (one page, four lists). */
  | 'checklist'
  /** Moon calendar: current month, and one month (slug = 'yyyy-mm', same in both languages). */
  | 'moonCalendar'
  | 'moonMonth'
  /** Places: index of cities, and one city (slug = city slug in the language). */
  | 'places'
  | 'placesCity'
  /** Tackle sets: index, and one set (slug = set id, same in both languages). */
  | 'tackle'
  | 'tackleSet';

/** Article sections, named by their ru segment. */
export type { ArticleSection };

/** URL prefix per language: ru has none, kk lives under /kk/. */
const PREFIX: Record<Lang, string> = { ru: '', kk: '/kk' };

/** First path segment of every non-home route. */
const SEGMENT: Record<Lang, Record<Exclude<RouteKey, 'home' | 'article'>, string>> = {
  ru: {
    bans: 'zaprety',
    ban: 'zaprety',
    forecasts: 'klev',
    forecast: 'klev',
    rules: 'pravila',
    guides: 'gaidy',
    privacy: 'konfidentsialnost',
    contacts: 'kontakty',
    fishes: 'ryby',
    fish: 'ryby',
    biting: 'chto-klyuet',
    bitingMonth: 'chto-klyuet',
    checklist: 'chek-list',
    moonCalendar: 'lunnyj-kalendar',
    moonMonth: 'lunnyj-kalendar',
    places: 'mesta',
    placesCity: 'mesta',
    tackle: 'snasti',
    tackleSet: 'snasti',
  },
  kk: {
    bans: 'tyiym',
    ban: 'tyiym',
    forecasts: 'qabu',
    forecast: 'qabu',
    rules: 'erezheler',
    guides: 'nusqaulyqtar',
    privacy: 'qupialylyq',
    contacts: 'baylanys',
    fishes: 'balyqtar',
    fish: 'balyqtar',
    biting: 'ne-qabady',
    bitingMonth: 'ne-qabady',
    checklist: 'tizim',
    moonCalendar: 'ay-kuntizbesi',
    moonMonth: 'ay-kuntizbesi',
    places: 'orindar',
    placesCity: 'orindar',
    tackle: 'quraldar',
    tackleSet: 'quraldar',
  },
};

const SECTION_ROUTE: Record<ArticleSection, 'rules' | 'guides'> = { pravila: 'rules', gaidy: 'guides' };

/** Route key of a section's index page: pravila → rules, gaidy → guides. */
export function sectionRoute(section: ArticleSection): 'rules' | 'guides' {
  return SECTION_ROUTE[section];
}

const NEEDS_SLUG: ReadonlySet<RouteKey> = new Set<RouteKey>(['ban', 'forecast', 'article', 'fish', 'bitingMonth', 'moonMonth', 'placesCity', 'tackleSet']);
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Site-relative path with trailing slash.
 * - `ban`, `forecast`, `fish`, `bitingMonth`, `moonMonth`, `placesCity`, `tackleSet`: need `slug` (the slug in `lang`).
 * - `article`: needs `slug` and `section` ('pravila' | 'gaidy'); the kk section
 *   segment is translated (erezheler / nusqaulyqtar).
 * Throws on a missing or malformed slug so broken links fail the build.
 */
export function localizedPath(key: RouteKey, lang: Lang, slug?: string, section?: ArticleSection): string {
  const prefix = PREFIX[lang];
  if (key === 'home') return `${prefix}/`;

  if (NEEDS_SLUG.has(key)) {
    if (!slug) throw new Error(`localizedPath: route "${key}" needs a slug`);
    if (!SLUG_RE.test(slug)) throw new Error(`localizedPath: malformed slug "${slug}"`);
  }

  if (key === 'article') {
    if (!section) throw new Error('localizedPath: route "article" needs a section');
    return `${prefix}/${SEGMENT[lang][SECTION_ROUTE[section]]}/${slug}/`;
  }

  const base = `${prefix}/${SEGMENT[lang][key]}/`;
  return NEEDS_SLUG.has(key) ? `${base}${slug}/` : base;
}
