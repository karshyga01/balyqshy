// View model for forecast pages; texts come from the dictionaries.
import { t, type DictKey } from '../../i18n';
import { kzDateOf, kzTimeOf } from '../dates';
import type { City, ISODate, Lang } from '../types';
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

export function buildForecastView(met: MetResult | null, city: City, lang: Lang, now: Date): ForecastView {
  const attribution = t(lang, 'met.attribution');
  const scored = computeDays(met, city, now);
  if (!met || scored.length === 0) return { available: false, stale: met?.stale ?? false, days: [], attribution };

  const days = scored.map((d): ForecastDayView => {
    // The same trend the score uses, so «падает» and the pressure score never disagree.
    const delta = d.bite.pressureDelta;
    return {
      date: d.date,
      weekday: t(lang, `weekday.${new Date(`${d.date}T12:00:00+05:00`).getUTCDay()}` as DictKey),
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

/** How a headline day is named: «Сегодня», «Завтра» or 'DD.MM' (see headlineDay in compute.ts). */
export function headlineWhen(lang: Lang, date: ISODate, when: 'today' | 'tomorrow' | 'later'): string {
  if (when === 'later') {
    const [, mm, dd] = date.split('-');
    return `${dd}.${mm}`;
  }
  return t(lang, when === 'today' ? 'forecast.when.today' : 'forecast.when.tomorrow');
}
