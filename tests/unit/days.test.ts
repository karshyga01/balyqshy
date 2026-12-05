import { describe, expect, test } from 'vitest';
import type { HourPoint } from '../../src/lib/weather/met';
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
