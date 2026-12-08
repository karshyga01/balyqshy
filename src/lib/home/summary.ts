// City summaries of the home page: built at build time, rendered for the default city and embedded as
// JSON so the city picker (src/components/home/CityPicker.ts) only swaps finished texts, in the page language.
import { t, type DictKey } from '../../i18n';
import { localizedPath } from '../../i18n/routes';
import { getBanStatus } from '../bans/status';
import { buildBanView, type BanView } from '../bans/view';
import { headlineDay, type ScoredDay } from '../forecast/compute';
import { headlineWhen } from '../forecast/view';
import type { BanRecord, City, ISODate, Lang, Region } from '../types';

/** City shown before (or without) a saved choice. */
export const DEFAULT_CITY = 'astana';

export interface CitySummary {
  id: string;
  name: string;
  /** Forecast page of the city. */
  forecast: string;
  /** «Где ловить в Астане» → the city's places page; null when the city has no places page. */
  places: { href: string; label: string } | null;
  /** Headline bite score (headlineDay), or null without a forecast. */
  score: {
    stars: number;
    /** «Сегодня: 3 из 5» */
    text: string;
  } | null;
  /** «Средний клёв» or «Прогноз временно недоступен». */
  verdict: string;
  /** «Сегодня» / «Завтра» / «08.12»; empty without a forecast. */
  when: string;
  /** Main reason of the score, or what to do without a forecast. */
  lead: string;
  /** «Лучшее время: 07:40–09:30, 14:50–16:10»; empty without a forecast. */
  best: string;
  /** Ban status of the city's region on the build day. */
  ban: {
    tone: BanView['tone'];
    /** «Данные уточняются», «Рыбалка запрещена», … */
    label: string;
    /** «Действует до 30.05.2027», …; empty when there is none. */
    sub: string;
    region: string;
    href: string;
  };
}

/** Contents of <script type="application/json" id="home-data">. */
export interface HomeData {
  default: string;
  cities: CitySummary[];
}

/**
 * Summary of `city`: the headline day of `days` relative to `forecastToday`, and the ban status of `region`
 * on `banDay` from verified `records` (never green without a verified current-year record: getBanStatus).
 * `hasPlaces`: the city has a places page (/mesta/<city>/).
 */
export function citySummary(
  lang: Lang,
  city: City,
  region: Region,
  records: BanRecord[],
  days: ScoredDay[],
  forecastToday: ISODate,
  banDay: ISODate,
  hasPlaces = false,
): CitySummary {
  const head = headlineDay(days, forecastToday);
  const view = buildBanView(getBanStatus(records, region.id, banDay), lang, region, banDay, records);
  const ban = {
    tone: view.tone,
    label: view.headline,
    sub: view.subline ?? '',
    region: region.name[lang],
    href: localizedPath('ban', lang, region.slug[lang]),
  };
  const places = hasPlaces
    ? { href: localizedPath('placesCity', lang, city.slug[lang]), label: t(lang, 'home.places', { where: city.nameIn[lang] }) }
    : null;
  const base = { id: city.id, name: city.name[lang], forecast: localizedPath('forecast', lang, city.slug[lang]), places, ban };
  if (!head) {
    return {
      ...base,
      score: null,
      verdict: t(lang, 'forecast.unavailable'),
      when: '',
      lead: t(lang, 'home.noForecast'),
      best: '',
    };
  }
  const { bite } = head.day;
  const when = headlineWhen(lang, head.day.date, head.when);
  return {
    ...base,
    score: { stars: bite.stars, text: t(lang, 'forecast.score', { day: when, stars: bite.stars }) },
    verdict: t(lang, `bite.${bite.stars}` as DictKey),
    when,
    lead: t(lang, bite.reasonKey as DictKey),
    best: `${t(lang, 'forecast.best')}: ${bite.bestWindows.map((w) => `${w.from}–${w.to}`).join(', ')}`,
  };
}
