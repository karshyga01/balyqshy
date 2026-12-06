import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { kzDateOf } from '../../src/lib/dates';
import { parseBody, type HourPoint } from '../../src/lib/weather/met';
import { toDays } from '../../src/lib/weather/days';

const pt = (time: string, over: Partial<HourPoint> = {}): HourPoint => ({
  time,
  pressureHpa: 1000,
  windMs: 2,
  tempC: 10,
  precipMm: 0,
  ...over,
});

const hours = (day: string, n: number, over: Partial<HourPoint> = {}) =>
  Array.from({ length: n }, (_, i) => pt(`${day}T${String(i).padStart(2, '0')}:00:00Z`, over));

describe('toDays', () => {
  test('groups by Almaty date: 2027-01-10T19:00Z goes to 2027-01-11', () => {
    const pts = [
      pt('2027-01-10T18:00:00Z'), // 23:00 Jan 10 local
      pt('2027-01-10T19:00:00Z'), // 00:00 Jan 11 local
      pt('2027-01-10T20:00:00Z'),
      pt('2027-01-10T21:00:00Z'),
      pt('2027-01-10T22:00:00Z'),
    ];
    const days = toDays(pts);
    expect(days.map((d) => d.date)).toEqual(['2027-01-11']);
    expect(days[0].hours).toHaveLength(4);
  });

  test('drops days with < 4 points', () => {
    const days = toDays([...hours('2027-01-10', 3), ...hours('2027-01-12', 4)]);
    expect(days.map((d) => d.date)).toEqual(['2027-01-12']);
  });

  test('fixture: precipSum of every day = Σ next_1_hours (hourly) or next_6_hours (6-hourly) amounts', () => {
    const raw = JSON.parse(readFileSync('tests/fixtures/met-karaganda.json', 'utf8'));
    const expected = new Map<string, number>();
    for (const i of raw.properties.timeseries) {
      const amount = i.data.next_1_hours?.details?.precipitation_amount ?? i.data.next_6_hours?.details?.precipitation_amount;
      if (amount === undefined) continue;
      const d = kzDateOf(i.time);
      expected.set(d, (expected.get(d) ?? 0) + amount);
    }
    const days = toDays(parseBody(raw));
    // 2026-12-10 (Almaty) is fully 6-hourly: 0 + 0 + 0.1 + 2 mm.
    expect(days.find((d) => d.date === '2026-12-10')?.precipSum).toBeCloseTo(2.1, 6);
    // 2026-12-08 has the hourly → 6-hourly boundary.
    expect(days.find((d) => d.date === '2026-12-08')).toBeDefined();
    for (const d of days) expect(d.precipSum, d.date).toBeCloseTo(expected.get(d.date)!, 6);
  });

  test('precipSum sums hours', () => {
    const pts = hours('2027-01-10', 4).map((p, i) => ({ ...p, precipMm: i * 0.5 }));
    expect(toDays(pts)[0].precipSum).toBeCloseTo(3);
  });

  test('aggregates', () => {
    const pts = hours('2027-01-10', 4).map((p, i) => ({
      ...p,
      tempC: i,
      pressureHpa: 1000 + i,
      windMs: i === 2 ? 9 : 1,
    }));
    const d = toDays(pts)[0];
    expect(d.tempMean).toBeCloseTo(1.5);
    expect(d.pressureMean).toBeCloseTo(1001.5);
    expect(d.pressureFirst).toBe(1000);
    expect(d.pressureLast).toBe(1003);
    expect(d.windMax).toBe(9);
  });

  test('sorts unordered input and returns days ascending', () => {
    const days = toDays([...hours('2027-01-12', 4), ...hours('2027-01-10', 4)]);
    expect(days.map((d) => d.date)).toEqual(['2027-01-10', '2027-01-12']);
  });
});
