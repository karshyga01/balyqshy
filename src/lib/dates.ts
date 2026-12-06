import type { ISODate } from './types';

// Kazakhstan has had one time zone, UTC+5 all year, since 2024-03-01. The offset is fixed here instead of
// asking Intl for 'Asia/Almaty': old phones with time-zone data older than 2024a still treat Almaty as UTC+6
// and would show the wrong day between 18:00 and 19:00 UTC (the ban status island runs on those phones).
// Dates before 2024-03-01 are not needed (the site starts in 2026).
const KZ_OFFSET_MS = 5 * 3600_000;

/** 'YYYY-MM-DDTHH:MM…' wall clock in Kazakhstan of an instant; throws a RangeError for an invalid date. */
function kzWallClock(d: Date): string {
  return new Date(d.getTime() + KZ_OFFSET_MS).toISOString();
}

/** Current calendar date in Kazakhstan (UTC+5), independent of the machine's time zone. */
export function todayInKz(now: Date): ISODate {
  return kzWallClock(now).slice(0, 10);
}

/** Shift a date by whole years; 02-29 becomes 02-28 when the target year is not a leap year. */
export function shiftYear(d: ISODate, years: number): ISODate {
  const year = Number(d.slice(0, 4)) + years;
  let rest = d.slice(4);
  if (rest === '-02-29') {
    const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    if (!leap) rest = '-02-28';
  }
  return `${String(year).padStart(4, '0')}${rest}`;
}

/** Kazakhstan calendar date of an ISO timestamp (any offset), independent of the machine's time zone. */
export function kzDateOf(iso: string): ISODate {
  return todayInKz(new Date(iso));
}

/** 'HH:MM' wall-clock time in Kazakhstan (UTC+5) of an instant. */
export function kzTimeOf(d: Date): string {
  return kzWallClock(d).slice(11, 16);
}
