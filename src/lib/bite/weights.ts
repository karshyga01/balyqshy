/** All tunable rules of the bite heuristic live here (shown to users on the site). */
export const WEIGHTS = { pressure: 0.35, wind: 0.2, temp: 0.15, precip: 0.1, moon: 0.2 } as const;

/** Each tier: value applies when metric <= max (inclusive); the last tier has max = Infinity. */
export interface Tier {
  max: number;
  score: number;
}

/** |Δp|, hPa */
export const PRESSURE_TIERS: Tier[] = [
  { max: 3, score: 1.0 },
  { max: 6, score: 0.6 },
  { max: Infinity, score: 0.2 },
];
/** If Δp <= this (fast fall), pressure score is capped. */
export const PRESSURE_FALL_LIMIT = -4;
export const PRESSURE_FALL_CAP = 0.4;

/** Wind max, m/s. Below CALM → CALM_SCORE; otherwise tiers. */
export const WIND_CALM = 1;
export const WIND_CALM_SCORE = 0.8;
export const WIND_TIERS: Tier[] = [
  { max: 5, score: 1.0 },
  { max: 8, score: 0.6 },
  { max: 12, score: 0.3 },
  { max: Infinity, score: 0.1 },
];

/** |ΔT| day to day, °C */
export const TEMP_TIERS: Tier[] = [
  { max: 3, score: 1.0 },
  { max: 6, score: 0.6 },
  { max: Infinity, score: 0.3 },
];

/** Temperature score when there is neither a previous nor a next day to compare with. */
export const TEMP_UNKNOWN_SCORE = 0.6;

/** Daily precipitation, mm */
export const PRECIP_TIERS: Tier[] = [
  { max: 2, score: 1.0 },
  { max: 10, score: 0.7 },
  { max: Infinity, score: 0.4 },
];

/** moon = MOON_BASE + MOON_AMPLITUDE·|cos(2π·phase)| */
export const MOON_BASE = 0.6;
export const MOON_AMPLITUDE = 0.4;

/** A component below this threshold is named as the reason. */
export const REASON_THRESHOLD = 0.5;

/** Windows around sunrise/sunset, hours: [from offset, to offset]. */
export const SUNRISE_WINDOW_H: [number, number] = [-1, 2];
export const SUNSET_WINDOW_H: [number, number] = [-2, 1];
