import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { City } from '../../src/lib/types';

const getForecast = vi.fn();
vi.mock('../../src/lib/weather/met', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/lib/weather/met')>()),
  getForecast,
}));

const city = (id: string, lat = 49.8047, lon = 73.1094): City => ({
  id,
  slug: { ru: id, kk: id },
  name: { ru: id, kk: id },
  nameIn: { ru: `в ${id}`, kk: `${id}да` },
  regionId: 'karaganda',
  lat,
  lon,
  description: { ru: 'x', kk: 'x' },
  nearbyWaters: ['nura'],
});

const FIXTURE_FETCHED_AT = JSON.parse(readFileSync('tests/fixtures/met-karaganda.json', 'utf8')).properties.meta
  .updated_at as string;

/** Fresh module per test: the per-build cache lives at module level. */
const load = () => import('../../src/lib/forecast/load');

beforeEach(() => {
  vi.resetModules();
  getForecast.mockReset();
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => {
      throw new Error('network is not allowed in tests');
    }),
  );
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('loadCityForecast in fixture mode (BALYQSHY_MET_FIXTURE=1)', () => {
  beforeEach(() => vi.stubEnv('BALYQSHY_MET_FIXTURE', '1'));

  test('every city gets the Karaganda fixture: fetchedAt from the file, not stale, 5 scored days', async () => {
    const { loadCityForecast } = await load();
    const now = new Date('2026-12-06T06:00:00Z');
    for (const c of [city('karaganda'), city('pavlodar', 52.28, 76.97)]) {
      const r = await loadCityForecast(c, now);
      expect(r.met).not.toBeNull();
      expect(r.met!.stale).toBe(false);
      expect(r.met!.fetchedAt).toBe(FIXTURE_FETCHED_AT);
      expect(r.met!.points.length).toBeGreaterThan(48);
      expect(r.days).toHaveLength(5);
      expect(r.days[0].date).toBe('2026-12-06');
    }
    expect(getForecast).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  test('zhezkazgan gets no forecast', async () => {
    const { loadCityForecast } = await load();
    expect(await loadCityForecast(city('zhezkazgan'), new Date('2026-12-06T06:00:00Z'))).toEqual({ met: null, days: [] });
    expect(fetch).not.toHaveBeenCalled();
  });

  test('page "now" is BALYQSHY_NOW, else the fixture time', async () => {
    const { forecastNow } = await load();
    expect(forecastNow().toISOString()).toBe(new Date(FIXTURE_FETCHED_AT).toISOString());
    vi.stubEnv('BALYQSHY_NOW', '2026-12-08T03:00:00Z');
    expect(forecastNow().toISOString()).toBe('2026-12-08T03:00:00.000Z');
    vi.stubEnv('BALYQSHY_NOW', 'not a date');
    expect(() => forecastNow()).toThrow(/BALYQSHY_NOW/);
  });

  test('default now: days start on the fixture day', async () => {
    const { loadCityForecast } = await load();
    expect((await loadCityForecast(city('karaganda'))).days[0].date).toBe('2026-12-06');
  });
});

describe('loadCityForecast against MET', () => {
  test('one MET request per city per build', async () => {
    getForecast.mockResolvedValue(null);
    const { loadCityForecast } = await load();
    const c = city('karaganda');
    await Promise.all([loadCityForecast(c), loadCityForecast(c)]);
    await loadCityForecast(c);
    await loadCityForecast(city('pavlodar', 52.28, 76.97));
    expect(getForecast).toHaveBeenCalledTimes(2);
    expect(getForecast).toHaveBeenCalledWith(49.8047, 73.1094);
  });

  test('MET unavailable → null and no days; stale data is passed through', async () => {
    const { loadCityForecast } = await load();
    getForecast.mockResolvedValueOnce(null);
    expect(await loadCityForecast(city('karaganda'))).toEqual({ met: null, days: [] });

    const body = JSON.parse(readFileSync('tests/fixtures/met-karaganda.json', 'utf8'));
    const { parseBody } = await import('../../src/lib/weather/met');
    getForecast.mockResolvedValueOnce({ points: parseBody(body), fetchedAt: '2026-12-05T20:00:00Z', stale: true });
    const r = await loadCityForecast(city('pavlodar', 52.28, 76.97), new Date('2026-12-06T06:00:00Z'));
    expect(r.met!.stale).toBe(true);
    expect(r.days.length).toBe(5);
  });

  test('BALYQSHY_NOW is ignored outside fixture mode', async () => {
    vi.stubEnv('BALYQSHY_NOW', '2020-01-01T00:00:00Z');
    const { forecastNow } = await load();
    expect(Math.abs(forecastNow().getTime() - Date.now())).toBeLessThan(60_000);
  });
});
