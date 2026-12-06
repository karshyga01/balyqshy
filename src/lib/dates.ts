import type { ISODate } from './types';

const KZ_DATE = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Almaty',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Current calendar date in Kazakhstan (Asia/Almaty), independent of the machine's timezone. */
export function todayInKz(now: Date): ISODate {
  const parts = Object.fromEntries(KZ_DATE.formatToParts(now).map((p) => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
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

/** Kazakhstan calendar date of an ISO timestamp (any offset), independent of the machine's timezone. */
export function kzDateOf(iso: string): ISODate {
  return todayInKz(new Date(iso));
}

// Pure: lets bundlers drop it from client code that only needs dates (ban status island).
const KZ_TIME = /* @__PURE__ */ new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Almaty',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** 'HH:MM' wall-clock time in Kazakhstan (Asia/Almaty) of an instant. */
export function kzTimeOf(d: Date): string {
  return KZ_TIME.format(d);
}
