import { kzTimeOf } from '../dates';
import type { DayWeather } from '../weather/days';
import * as W from './weights';

export type Component = 'pressure' | 'wind' | 'temp' | 'precip' | 'moon';

export interface BiteInput {
  day: DayWeather;
  prevDay?: DayWeather;
  /** Used for the 24 h trend only when there is no prevDay (MET data starts at the current hour). */
  nextDay?: DayWeather;
  moonPhase: number;
  sunrise: Date;
  sunset: Date;
}

export interface BiteResult {
  stars: 1 | 2 | 3 | 4 | 5;
  total: number;
  components: Record<Component, number>;
  bestWindows: { from: string; to: string }[];
  /** Δp (hPa) used for the pressure score: the 24 h trend, or the in-day change without neighbours. */
  pressureDelta: number;
  reasonKey: string;
}

const ORDER: Component[] = ['pressure', 'wind', 'temp', 'precip', 'moon'];
const HOUR = 3_600_000;

function tier(value: number, tiers: W.Tier[]): number {
  return (tiers.find((t) => value <= t.max) ?? tiers[tiers.length - 1]).score;
}

function window(at: Date, [from, to]: [number, number]) {
  return {
    from: kzTimeOf(new Date(at.getTime() + from * HOUR)),
    to: kzTimeOf(new Date(at.getTime() + to * HOUR)),
  };
}

export function scoreDay({ day, prevDay, nextDay, moonPhase, sunrise, sunset }: BiteInput): BiteResult {
  // 24 h trend: previous day → this day; without it, this day → next day; without both, within the day.
  const dp = prevDay
    ? day.pressureMean - prevDay.pressureMean
    : nextDay
      ? nextDay.pressureMean - day.pressureMean
      : day.pressureLast - day.pressureFirst;
  let pressure = tier(Math.abs(dp), W.PRESSURE_TIERS);
  if (dp <= W.PRESSURE_FALL_LIMIT) pressure = Math.min(pressure, W.PRESSURE_FALL_CAP);

  const wind = day.windMax < W.WIND_CALM ? W.WIND_CALM_SCORE : tier(day.windMax, W.WIND_TIERS);
  const other = prevDay ?? nextDay;
  const temp = other ? tier(Math.abs(day.tempMean - other.tempMean), W.TEMP_TIERS) : W.TEMP_UNKNOWN_SCORE;
  const precip = tier(day.precipSum, W.PRECIP_TIERS);
  const moon = W.MOON_BASE + W.MOON_AMPLITUDE * Math.abs(Math.cos(2 * Math.PI * moonPhase));

  const components: Record<Component, number> = { pressure, wind, temp, precip, moon };
  const total = ORDER.reduce((s, c) => s + W.WEIGHTS[c] * components[c], 0);
  const stars = Math.min(5, Math.max(1, Math.round(1 + 4 * total))) as BiteResult['stars'];

  let worst = ORDER[0];
  for (const c of ORDER) if (components[c] < components[worst]) worst = c;
  const reasonKey =
    components[worst] < W.REASON_THRESHOLD ? `bite.reason.${worst}` : 'bite.reason.good';

  return {
    stars,
    total,
    components,
    bestWindows: [window(sunrise, W.SUNRISE_WINDOW_H), window(sunset, W.SUNSET_WINDOW_H)],
    pressureDelta: dp,
    reasonKey,
  };
}
