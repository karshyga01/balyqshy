// View model for forecast pages; texts come from the dictionaries.
import { t, type DictKey } from '../../i18n';
import { kzDateOf, kzTimeOf } from '../dates';
import type { City, ISODate, Lang } from '../types';
import { toDays } from '../weather/days';
import type { MetResult } from '../weather/met';
import { computeDays } from './compute';

export interface ForecastDayView {
  date: ISODate;
  weekday: string;
  stars: number;
  label: string;
  reason: string;
  bestWindows: string[];
  tempMean: number;
  windMax: number;
  pressureMean: number;
  pressureTrend: 'up' | 'down' | 'flat';
  precipSum: number;
  moonPhaseName: string;
  /** 'HH:MM' Asia/Almaty */
  sunrise: string;
  sunset: string;
}

export interface ForecastView {
  available: boolean;
  /** 'DD.MM HH:MM' Asia/Almaty */
  updatedAt?: string;
  stale: boolean;
  days: ForecastDayView[];
  attribution: string;
}

const round1 = (x: number) => Math.round(x * 10) / 10;
const LOCALE = { ru: 'ru-RU', kk: 'kk-KZ' } as const;

export function buildForecastView(met: MetResult | null, city: City, lang: Lang, now: Date): ForecastView {
  const attribution = t(lang, 'met.attribution');
  const scored = computeDays(met, city, now);
  if (!met || scored.length === 0) return { available: false, stale: met?.stale ?? false, days: [], attribution };

  const series = toDays(met.points);
  const weekday = new Intl.DateTimeFormat(LOCALE[lang], { weekday: 'long', timeZone: 'UTC' });

  const days = scored.map((d): ForecastDayView => {
    const prev = series[series.findIndex((x) => x.date === d.date) - 1];
    const delta = prev ? d.pressureMean - prev.pressureMean : d.pressureLast - d.pressureFirst;
    return {
      date: d.date,
      weekday: weekday.format(new Date(`${d.date}T12:00:00Z`)),
      stars: d.bite.stars,
      label: t(lang, `bite.${d.bite.stars}` as DictKey),
      reason: t(lang, d.bite.reasonKey as DictKey),
      bestWindows: d.bite.bestWindows.map((w) => `${w.from}–${w.to}`),
      tempMean: round1(d.tempMean),
      windMax: round1(d.windMax),
      pressureMean: Math.round(d.pressureMean),
      pressureTrend: delta > 1 ? 'up' : delta < -1 ? 'down' : 'flat',
      precipSum: round1(d.precipSum),
      moonPhaseName: t(lang, `moon.${Math.floor(d.moonPhase * 8 + 0.5) % 8}` as DictKey),
      sunrise: kzTimeOf(d.sunrise),
      sunset: kzTimeOf(d.sunset),
    };
  });

  const f = new Date(met.fetchedAt);
  const [, mm, dd] = kzDateOf(met.fetchedAt).split('-');
  return {
    available: true,
    updatedAt: `${dd}.${mm} ${kzTimeOf(f)}`,
    stale: met.stale,
    days,
    attribution,
  };
}
