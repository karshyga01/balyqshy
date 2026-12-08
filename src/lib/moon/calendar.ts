// Moon calendar of /lunnyj-kalendar/ and /kk/ay-kuntizbesi/: one table per month, days in Kazakhstan time
// (UTC+5). Principal phases (new moon, quarters, full moon) come from moonEvents (Meeus), so they land on the
// right calendar day; illumination and the in-between phase angle from suncalc at noon; sunrise and sunset
// from sunMoon (src/lib/bite/astro.ts), the same source as the bite forecast.
import { moonEvents, moonIllumination, sunMoon, type Quarter } from '../bite/astro';
import { kzTimeOf } from '../dates';
import type { ISODate } from '../types';

const KZ_OFFSET_MS = 5 * 3600_000;
const DAY_MS = 86400_000;

export interface YearMonth {
  year: number;
  /** 1–12. */
  month: number;
}

export interface SunTimes {
  /** 'HH:MM', Kazakhstan time. */
  rise: string;
  set: string;
}

export interface CalendarDay {
  date: ISODate;
  /** Day of the month. */
  day: number;
  /** 0 = Sunday … 6 = Saturday. */
  weekday: number;
  /** Phase name index for the `moon.N` i18n keys: 0 new, 2 first quarter, 4 full, 6 last quarter; odd = in between. */
  phaseName: number;
  /** Phase angle 0–1 (0 new, 0.5 full) for the icon. */
  phase: number;
  /** Illuminated part of the disc at noon, whole percent. */
  illumination: number;
  /** A principal phase happens on this day: which one and when ('HH:MM', Kazakhstan time). */
  event?: { quarter: Quarter; time: string };
  /** Sunrise and sunset per place id (as passed in `places`). */
  sun: Record<string, SunTimes>;
}

export interface Place {
  id: string;
  lat: number;
  lon: number;
}

/** URL slug of a month: '2026-12'. */
export function monthKey({ year, month }: YearMonth): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}

/** Inverse of monthKey; undefined for anything else. */
export function parseMonthKey(key: string): YearMonth | undefined {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(key);
  return m ? { year: Number(m[1]), month: Number(m[2]) } : undefined;
}

/** `count` months starting with the month of `day`: the build month and the 11 after it by default. */
export function calendarMonths(day: ISODate, count = 12): YearMonth[] {
  const year = Number(day.slice(0, 4));
  const month = Number(day.slice(5, 7));
  return Array.from({ length: count }, (_, i) => {
    const n = month - 1 + i;
    return { year: year + Math.floor(n / 12), month: (n % 12) + 1 };
  });
}

/** «2026–2027», or «2027» when every month is in one year. */
export function calendarYears(months: YearMonth[]): string {
  const first = months[0].year;
  const last = months.at(-1)!.year;
  return first === last ? String(first) : `${first}–${last}`;
}

/** Number of days in a month. */
export function daysIn({ year, month }: YearMonth): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Midnight in Kazakhstan at the start of a date, as an instant. */
function kzMidnight(date: ISODate): Date {
  return new Date(Date.parse(`${date}T00:00:00Z`) - KZ_OFFSET_MS);
}

/** Phase angle (0–1) from an illuminated fraction and the half of the cycle: waxing or waning. */
function angleOf(fraction: number, waxing: boolean): number {
  const a = Math.acos(Math.min(1, Math.max(-1, 1 - 2 * fraction))) / (2 * Math.PI);
  return waxing ? a : 1 - a;
}

export function buildMonth(ym: YearMonth, places: Place[]): CalendarDay[] {
  const first = `${monthKey(ym)}-01`;
  const start = kzMidnight(first);
  const n = daysIn(ym);
  // A month earlier, so the days before the first event of the month know which quarter they are in.
  const events = moonEvents(new Date(start.getTime() - 32 * DAY_MS), new Date(start.getTime() + (n + 1) * DAY_MS));
  const days: CalendarDay[] = [];
  for (let d = 1; d <= n; d++) {
    const date = `${monthKey(ym)}-${String(d).padStart(2, '0')}`;
    const from = kzMidnight(date);
    const to = new Date(from.getTime() + DAY_MS);
    const noon = new Date(from.getTime() + DAY_MS / 2);
    const today = events.find((e) => e.at >= from && e.at < to);
    const last = events.filter((e) => e.at < from).at(-1);
    if (!today && !last) throw new Error(`moon calendar: no phase before ${date}`);
    const fraction = moonIllumination(noon);

    let phaseName: number;
    let phase: number;
    if (today) {
      phaseName = today.quarter * 2;
      phase = today.quarter / 4;
    } else {
      const q = last!.quarter;
      phaseName = q * 2 + 1;
      // Keep the icon inside the quarter the name says (suncalc and Meeus differ by up to a few hours).
      phase = Math.min((q + 1) / 4 - 0.02, Math.max(q / 4 + 0.02, angleOf(fraction, q < 2)));
    }

    const sun: Record<string, SunTimes> = {};
    for (const p of places) {
      const s = sunMoon(date, p.lat, p.lon);
      sun[p.id] = { rise: kzTimeOf(s.sunrise), set: kzTimeOf(s.sunset) };
    }
    days.push({
      date,
      day: d,
      weekday: new Date(`${date}T00:00:00Z`).getUTCDay(),
      phaseName,
      phase,
      illumination: Math.round(fraction * 100),
      event: today ? { quarter: today.quarter, time: kzTimeOf(today.at) } : undefined,
      sun,
    });
  }
  return days;
}

/**
 * SVG path (viewBox 0 0 20 20, disc r = 9 at 10,10) of the lit part of the Moon as seen from Kazakhstan
 * (northern hemisphere: waxing lit on the right). Empty for a new moon; the whole disc for a full moon.
 */
export function moonLitPath(phase: number): string {
  const p = ((phase % 1) + 1) % 1;
  const c = Math.cos(2 * Math.PI * p);
  if (1 - c < 0.02) return ''; // new moon
  if (1 + c < 0.02) return 'M10 1a9 9 0 1 1 0 18a9 9 0 1 1 0-18z'; // full moon
  const waxing = p < 0.5;
  const rx = (9 * Math.abs(c)).toFixed(2);
  // Outer edge: top → bottom along the lit side; terminator: bottom → top, bulging toward the lit side for a
  // crescent and away from it for a gibbous moon.
  const edgeSweep = waxing ? 1 : 0;
  const termSweep = (waxing ? c > 0 : c < 0) ? 0 : 1;
  return `M10 1A9 9 0 0 ${edgeSweep} 10 19A${rx} 9 0 0 ${termSweep} 10 1z`;
}
