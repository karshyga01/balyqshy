// Moon calendar (/lunnyj-kalendar/): month list, principal phase times (Meeus) and the day table.
// Reference phase times: timeanddate.com, «Moon Phases 2027» for Almaty (UTC+5), checked 2026-12-08.
import { describe, expect, test } from 'vitest';
import { moonEvents } from '../../src/lib/bite/astro';
import { kzDateOf, kzTimeOf } from '../../src/lib/dates';
import {
  buildMonth,
  calendarMonths,
  calendarYears,
  daysIn,
  monthKey,
  moonLitPath,
  parseMonthKey,
} from '../../src/lib/moon/calendar';

const PLACES = [
  { id: 'astana', lat: 51.1283, lon: 71.4305 },
  { id: 'almaty', lat: 43.238, lon: 76.945 },
];

describe('months', () => {
  test('the build month and the 11 after it, across the new year', () => {
    const months = calendarMonths('2026-12-08');
    expect(months).toHaveLength(12);
    expect(months.map(monthKey)).toEqual([
      '2026-12', '2027-01', '2027-02', '2027-03', '2027-04', '2027-05',
      '2027-06', '2027-07', '2027-08', '2027-09', '2027-10', '2027-11',
    ]);
    expect(calendarYears(months)).toBe('2026–2027');
    expect(calendarYears(calendarMonths('2027-01-31'))).toBe('2027');
  });

  test('month keys round-trip; anything else is rejected', () => {
    expect(parseMonthKey('2027-01')).toEqual({ year: 2027, month: 1 });
    expect(parseMonthKey(monthKey({ year: 2026, month: 12 }))).toEqual({ year: 2026, month: 12 });
    for (const bad of ['2027-13', '2027-1', '27-01', '2027-00', 'dekabr']) expect(parseMonthKey(bad), bad).toBeUndefined();
  });

  test('days in a month, leap years included', () => {
    expect(daysIn({ year: 2027, month: 2 })).toBe(28);
    expect(daysIn({ year: 2028, month: 2 })).toBe(29);
    expect(daysIn({ year: 2026, month: 12 })).toBe(31);
  });
});

describe('principal phases', () => {
  const events = moonEvents(new Date('2026-12-01T00:00:00Z'), new Date('2028-01-01T00:00:00Z'));
  const at = (quarter: number, kzDate: string) =>
    events.find((e) => e.quarter === quarter && kzDateOf(e.at.toISOString()) === kzDate);

  test('new moon of January 2027: 2027-01-07 20:24 UTC = 2027-01-08 01:24 in Kazakhstan', () => {
    const e = at(0, '2027-01-08');
    expect(e).toBeDefined();
    expect(Math.abs(e!.at.getTime() - Date.parse('2027-01-07T20:24:00Z'))).toBeLessThan(5 * 60_000);
  });

  test('more reference times (Kazakhstan time), within a few minutes', () => {
    const ref: [number, string, string][] = [
      [2, '2027-01-22', '17:17'],
      [0, '2027-06-05', '00:40'], // 40 minutes after midnight: the calendar day must still be right
      [1, '2027-07-10', '23:39'],
      [0, '2027-08-02', '15:05'], // total solar eclipse
      [3, '2027-12-20', '14:10'],
      [0, '2027-12-28', '01:12'],
    ];
    for (const [q, date, time] of ref) {
      const e = at(q, date);
      expect(e, `${q} ${date}`).toBeDefined();
      const [h, m] = kzTimeOf(e!.at).split(':').map(Number);
      const [rh, rm] = time.split(':').map(Number);
      expect(Math.abs(h * 60 + m - (rh * 60 + rm)), `${q} ${date}`).toBeLessThanOrEqual(3);
    }
  });

  test('phases come in order new → first quarter → full → last quarter, about a week apart', () => {
    for (let i = 1; i < events.length; i++) {
      expect(events[i].quarter).toBe((events[i - 1].quarter + 1) % 4);
      const days = (events[i].at.getTime() - events[i - 1].at.getTime()) / 86400_000;
      expect(days).toBeGreaterThan(5.5);
      expect(days).toBeLessThan(8.5);
    }
  });
});

describe('month table', () => {
  const jan = buildMonth({ year: 2027, month: 1 }, PLACES);

  test('one row per day with weekday, sunrise and sunset for both cities', () => {
    expect(jan).toHaveLength(31);
    expect(jan[0]).toMatchObject({ date: '2027-01-01', day: 1, weekday: 5 }); // Friday
    for (const d of jan) {
      for (const p of PLACES) {
        expect(d.sun[p.id].rise).toMatch(/^\d\d:\d\d$/);
        expect(d.sun[p.id].rise < d.sun[p.id].set).toBe(true);
      }
    }
    // Astana is further north: in January its day is shorter than Almaty's.
    const len = (s: { rise: string; set: string }) => Date.parse(`2000-01-01T${s.set}Z`) - Date.parse(`2000-01-01T${s.rise}Z`);
    expect(len(jan[14].sun.astana)).toBeLessThan(len(jan[14].sun.almaty));
  });

  test('principal phases fall on their Kazakhstan day; the days between get the in-between names', () => {
    const ev = jan.filter((d) => d.event).map((d) => [d.date, d.phaseName, d.event!.time]);
    expect(ev).toEqual([
      ['2027-01-08', 0, '01:24'],
      ['2027-01-16', 2, '01:34'],
      ['2027-01-22', 4, '17:17'],
      ['2027-01-29', 6, '15:55'],
    ]);
    expect(jan.find((d) => d.date === '2027-01-07')!.phaseName).toBe(7); // waning crescent before the new moon
    expect(jan.find((d) => d.date === '2027-01-10')!.phaseName).toBe(1); // waxing crescent
    expect(jan.find((d) => d.date === '2027-01-19')!.phaseName).toBe(3); // waxing gibbous
    expect(jan.find((d) => d.date === '2027-01-25')!.phaseName).toBe(5); // waning gibbous
  });

  test('illumination: near 0% at the new moon, near 100% at the full moon', () => {
    const day = (date: string) => jan.find((d) => d.date === date)!;
    expect(day('2027-01-08').illumination).toBeLessThanOrEqual(3);
    expect(day('2027-01-22').illumination).toBeGreaterThanOrEqual(97);
    for (const d of jan) {
      expect(d.illumination).toBeGreaterThanOrEqual(0);
      expect(d.illumination).toBeLessThanOrEqual(100);
    }
  });
});

describe('moon icon', () => {
  test('new moon: nothing lit; full moon: the whole disc', () => {
    expect(moonLitPath(0)).toBe('');
    expect(moonLitPath(0.999)).toBe('');
    expect(moonLitPath(0.5)).toMatch(/^M10 1a9 9/);
  });

  test('waxing is lit on the right (outer arc clockwise), waning on the left', () => {
    expect(moonLitPath(0.1)).toMatch(/^M10 1A9 9 0 0 1 10 19/);
    expect(moonLitPath(0.9)).toMatch(/^M10 1A9 9 0 0 0 10 19/);
  });

  test('quarters are half discs (straight terminator)', () => {
    expect(moonLitPath(0.25)).toMatch(/A0\.00 9/);
    expect(moonLitPath(0.75)).toMatch(/A0\.00 9/);
  });
});
