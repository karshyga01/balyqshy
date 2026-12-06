import { todayInKz } from '../dates';
import { scoreDay, type BiteResult } from '../bite/score';
import { sunMoon } from '../bite/astro';
import type { City, ISODate } from '../types';
import { toDays, type DayWeather } from '../weather/days';
import type { MetResult } from '../weather/met';

export type ScoredDay = DayWeather & { bite: BiteResult; sunrise: Date; sunset: Date; moonPhase: number };

const MAX_DAYS = 5;

/**
 * Days from today (Almaty) on, scored. The previous day of the series (possibly already past) feeds the
 * 24 h trend; the first day of the series has none (MET data starts at the current hour), so it uses the next day.
 */
export function computeDays(met: MetResult | null, city: City, now: Date): ScoredDay[] {
  if (!met) return [];
  const all = toDays(met.points);
  const today = todayInKz(now);
  const out: ScoredDay[] = [];
  all.forEach((day, i) => {
    if (day.date < today || out.length >= MAX_DAYS) return;
    const astro = sunMoon(day.date, city.lat, city.lon);
    const prevDay = i > 0 ? all[i - 1] : undefined;
    const nextDay = i + 1 < all.length ? all[i + 1] : undefined;
    out.push({ ...day, ...astro, bite: scoreDay({ day, prevDay, nextDay, ...astro }) });
  });
  return out;
}

const DAY_MS = 86_400_000;

/**
 * The day a page headlines: today if it has a forecast, else the first forecast day (after about 21:00
 * Almaty today has too few MET points and is dropped by toDays). `when` tells the page how to label it.
 */
export function headlineDay<T extends { date: ISODate }>(
  days: readonly T[],
  today: ISODate,
): { day: T; when: 'today' | 'tomorrow' | 'later' } | undefined {
  const day = days.find((d) => d.date === today) ?? days[0];
  if (!day) return undefined;
  if (day.date === today) return { day, when: 'today' };
  const tomorrow = new Date(Date.parse(`${today}T00:00:00Z`) + DAY_MS).toISOString().slice(0, 10);
  return { day, when: day.date === tomorrow ? 'tomorrow' : 'later' };
}
