import { describe, expect, test } from 'vitest';
import { scoreDay, type BiteInput } from '../../src/lib/bite/score';
import { sunMoon } from '../../src/lib/bite/astro';
import type { DayWeather } from '../../src/lib/weather/days';

interface Opts {
  dp?: number;
  wind?: number;
  dT?: number;
  precip?: number;
  phase?: number;
  noPrev?: boolean;
}

function day(date: string, p: number, t: number, wind: number, precip: number): DayWeather {
  return {
    date,
    hours: [],
    tempMean: t,
    pressureMean: p,
    pressureFirst: p,
    pressureLast: p,
    windMax: wind,
    precipSum: precip,
  };
}

function mk(o: Opts = {}): BiteInput {
  const { dp = 1, wind = 3, dT = 1, precip = 0, phase = 0, noPrev = false } = o;
  return {
    day: day('2027-01-10', 1000 + dp, 10 + dT, wind, precip),
    prevDay: noPrev ? undefined : day('2027-01-09', 1000, 10, 3, 0),
    moonPhase: phase,
    sunrise: new Date('2027-01-10T03:30:00Z'),
    sunset: new Date('2027-01-10T13:00:00Z'),
  };
}

describe('scoreDay', () => {
  test('ideal day → 5 stars', () => {
    const r = scoreDay(mk({ dp: 1, wind: 3, dT: 1, precip: 0, phase: 0 }));
    expect(r.total).toBeCloseTo(1);
    expect(r.stars).toBe(5);
    expect(r.reasonKey).toBe('bite.reason.good');
  });
  test('storm → 2 stars', () => {
    const r = scoreDay(mk({ dp: -8, wind: 14, dT: 8, precip: 15, phase: 0.25 }));
    expect(r.total).toBeCloseTo(0.295, 3);
    expect(r.stars).toBe(2);
  });
  test('fast pressure fall capped', () =>
    expect(scoreDay(mk({ dp: -5 })).components.pressure).toBe(0.4));
  test('moon quarter = 0.6, full = 1', () => {
    expect(scoreDay(mk({ phase: 0.25 })).components.moon).toBeCloseTo(0.6);
    expect(scoreDay(mk({ phase: 0.5 })).components.moon).toBeCloseTo(1);
  });
  test('reasonKey points to worst component', () =>
    expect(scoreDay(mk({ wind: 14 })).reasonKey).toBe('bite.reason.wind'));
  test('ties resolve in order pressure, wind, temp, precip, moon', () => {
    // pressure 0.2 (dp 8 rise) and wind 0.1 -> wind min; make equal: precip 0.4 and temp 0.3 -> temp
    expect(scoreDay(mk({ dT: 8, precip: 15 })).reasonKey).toBe('bite.reason.temp');
  });
  test('best windows in Almaty time', () => {
    const r = scoreDay(mk());
    expect(r.bestWindows).toEqual([
      { from: '07:30', to: '10:30' },
      { from: '16:00', to: '19:00' },
    ]);
  });
  test('pressure thresholds are inclusive', () => {
    expect(scoreDay(mk({ dp: 3 })).components.pressure).toBe(1);
    expect(scoreDay(mk({ dp: 3.1 })).components.pressure).toBe(0.6);
    expect(scoreDay(mk({ dp: 6 })).components.pressure).toBe(0.6);
    expect(scoreDay(mk({ dp: 6.1 })).components.pressure).toBe(0.2);
    expect(scoreDay(mk({ dp: -4 })).components.pressure).toBe(0.4);
    expect(scoreDay(mk({ dp: -3.9 })).components.pressure).toBe(0.6);
  });
  test('without prevDay and nextDay uses pressureLast - pressureFirst and temp 0.6', () => {
    const input = mk({ noPrev: true, dT: 50 });
    input.day.pressureFirst = 1010;
    input.day.pressureLast = 1000;
    const r = scoreDay(input);
    expect(r.components.pressure).toBe(0.2);
    expect(r.components.temp).toBe(0.6);
  });
  test('without prevDay the 24 h trend comes from nextDay', () => {
    const input = mk({ noPrev: true });
    input.day = day('2027-01-10', 1000, 10, 3, 0);
    input.nextDay = day('2027-01-11', 995, 14.5, 3, 0); // Δp −5 (fast fall), ΔT 4.5
    const r = scoreDay(input);
    expect(r.components.pressure).toBe(0.4);
    expect(r.components.temp).toBe(0.6);
    expect(r.pressureDelta).toBe(-5);
  });
  test('first day with a stable day itself but a big pressure drop next day scores below 5', () => {
    const stable = { ...mk({ noPrev: true }), day: day('2027-01-10', 1020, -10, 3, 0) };
    expect(scoreDay(stable).stars).toBe(5); // the day alone looks perfect
    const r = scoreDay({ ...stable, nextDay: day('2027-01-11', 1010, -10, 3, 0) });
    expect(r.components.pressure).toBe(0.2);
    expect(r.stars).toBeLessThan(5);
    expect(r.reasonKey).toBe('bite.reason.pressure');
  });
  test('prevDay wins over nextDay', () => {
    const input = mk({ dp: 1, dT: 1 });
    const withNext = scoreDay({ ...input, nextDay: day('2027-01-11', 980, 30, 3, 0) });
    expect(withNext).toEqual(scoreDay(input));
  });
  test('wind thresholds', () => {
    const w = (v: number) => scoreDay(mk({ wind: v })).components.wind;
    expect(w(0.9)).toBe(0.8);
    expect(w(1)).toBe(1);
    expect(w(5)).toBe(1);
    expect(w(8)).toBe(0.6);
    expect(w(12)).toBe(0.3);
    expect(w(12.1)).toBe(0.1);
  });
  test('temp and precip thresholds', () => {
    const t = (v: number) => scoreDay(mk({ dT: v })).components.temp;
    expect([t(3), t(6), t(6.1)]).toEqual([1, 0.6, 0.3]);
    const p = (v: number) => scoreDay(mk({ precip: v })).components.precip;
    expect([p(2), p(10), p(10.1)]).toEqual([1, 0.7, 0.4]);
  });
});

describe('sunMoon', () => {
  test('returns sunrise before sunset and phase in 0..1', () => {
    const r = sunMoon('2027-06-21', 51.1694, 71.4491);
    expect(r.sunrise.getTime()).toBeLessThan(r.sunset.getTime());
    expect(r.moonPhase).toBeGreaterThanOrEqual(0);
    expect(r.moonPhase).toBeLessThan(1);
  });
});
