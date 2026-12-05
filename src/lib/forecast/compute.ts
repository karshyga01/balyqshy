import { todayInKz } from '../dates';
import { scoreDay, type BiteResult } from '../bite/score';
import { sunMoon } from '../bite/astro';
import type { City } from '../types';
import { toDays, type DayWeather } from '../weather/days';
import type { MetResult } from '../weather/met';

export type ScoredDay = DayWeather & { bite: BiteResult; sunrise: Date; sunset: Date; moonPhase: number };

const MAX_DAYS = 5;

/** Days from today (Almaty) on, scored; the previous day of the series (possibly already past) feeds the trend. */
export function computeDays(met: MetResult | null, city: City, now: Date): ScoredDay[] {
  if (!met) return [];
  const all = toDays(met.points);
  const today = todayInKz(now);
  const out: ScoredDay[] = [];
  all.forEach((day, i) => {
    if (day.date < today || out.length >= MAX_DAYS) return;
    const astro = sunMoon(day.date, city.lat, city.lon);
    const prevDay = i > 0 ? all[i - 1] : undefined;
    out.push({ ...day, ...astro, bite: scoreDay({ day, prevDay, ...astro }) });
  });
  return out;
}
