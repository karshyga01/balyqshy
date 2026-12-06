import { mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { FETCH_TIMEOUT_MS, getForecast, MIN_POINTS, parseBody } from '../../src/lib/weather/met';

const fixture = readFileSync(join(__dirname, '../fixtures/met-karaganda.json'), 'utf8');
const NOW = new Date('2026-12-06T12:00:00Z');
const H = 3600_000;

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'met-'));
});

const ok = (headers: Record<string, string> = {}) =>
  vi.fn(async () => new Response(fixture, { status: 200, headers }));

function seedCache(fetchedAt: Date, expires: Date, lastModified: string | null = 'Sun, 06 Dec 2026 06:00:00 GMT') {
  writeFileSync(
    join(dir, '49.8019,73.1021.json'),
    JSON.stringify({
      fetchedAt: fetchedAt.toISOString(),
      expires: expires.toISOString(),
      lastModified,
      body: JSON.parse(fixture),
    }),
  );
}

describe('getForecast', () => {
  test('sends identifying UA and 4-decimal coords', async () => {
    const fetchImpl = ok();
    await getForecast(49.80194, 73.10206, { fetchImpl, cacheDir: dir, now: NOW });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=49.8019&lon=73.1021');
    expect((init.headers as Record<string, string>)['User-Agent']).toBe(
      'balyqshy.com/1.0 (+https://balyqshy.com/kontakty)',
    );
  });

  test('parses fixture: points.length > 48, first point has finite pressureHpa', async () => {
    const r = await getForecast(49.8019, 73.1021, { fetchImpl: ok(), cacheDir: dir, now: NOW });
    expect(r).not.toBeNull();
    expect(r!.stale).toBe(false);
    expect(r!.fetchedAt).toBe(NOW.toISOString());
    expect(r!.points.length).toBeGreaterThan(48);
    const p = r!.points[0];
    for (const v of [p.pressureHpa, p.windMs, p.tempC, p.precipMm]) expect(Number.isFinite(v)).toBe(true);
    expect(typeof p.time).toBe('string');
  });

  test('writes cache file named with 4-decimal coords', async () => {
    await getForecast(49.8019, 73.1021, { fetchImpl: ok({ Expires: 'Sun, 06 Dec 2026 20:00:00 GMT' }), cacheDir: dir, now: NOW });
    expect(existsSync(join(dir, '49.8019,73.1021.json'))).toBe(true);
  });

  test('fresh cache → no network call', async () => {
    seedCache(new Date(NOW.getTime() - H), new Date(NOW.getTime() + H));
    const fetchImpl = ok();
    const r = await getForecast(49.8019, 73.1021, { fetchImpl, cacheDir: dir, now: NOW });
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(r).toMatchObject({ stale: false });
    expect(r!.points.length).toBeGreaterThan(48);
  });

  test('minimum 3h cache even if Expires is earlier', async () => {
    seedCache(new Date(NOW.getTime() - 2 * H), new Date(NOW.getTime() - H));
    const fetchImpl = ok();
    await getForecast(49.8019, 73.1021, { fetchImpl, cacheDir: dir, now: NOW });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  test('stale cache → conditional request with If-Modified-Since; 304 refreshes', async () => {
    seedCache(new Date(NOW.getTime() - 5 * H), new Date(NOW.getTime() - 4 * H));
    const fetchImpl = vi.fn(async () => new Response(null, { status: 304, headers: { Expires: 'Sun, 06 Dec 2026 18:00:00 GMT' } }));
    const r = await getForecast(49.8019, 73.1021, { fetchImpl, cacheDir: dir, now: NOW });
    const init = (fetchImpl.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect((init.headers as Record<string, string>)['If-Modified-Since']).toBe('Sun, 06 Dec 2026 06:00:00 GMT');
    expect(r).toMatchObject({ stale: false, fetchedAt: NOW.toISOString() });
    const saved = JSON.parse(readFileSync(join(dir, '49.8019,73.1021.json'), 'utf8'));
    expect(saved.fetchedAt).toBe(NOW.toISOString());
    expect(saved.expires).toBe('2026-12-06T18:00:00.000Z');
  });

  test('network error + cache → stale result', async () => {
    seedCache(new Date(NOW.getTime() - 5 * H), new Date(NOW.getTime() - 4 * H));
    const fetchImpl = vi.fn(async () => {
      throw new Error('offline');
    });
    const r = await getForecast(49.8019, 73.1021, { fetchImpl, cacheDir: dir, now: NOW });
    expect(r).toMatchObject({ stale: true });
    expect(r!.points.length).toBeGreaterThan(48);
  });

  test('network error + no cache → null', async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error('offline');
    });
    expect(await getForecast(49.8019, 73.1021, { fetchImpl, cacheDir: dir, now: NOW })).toBeNull();
  });

  test.each([429, 500, 503, 404])('HTTP %i treated as error, not thrown', async (status) => {
    const fetchImpl = vi.fn(async () => new Response('x', { status }));
    expect(await getForecast(49.8019, 73.1021, { fetchImpl, cacheDir: dir, now: NOW })).toBeNull();
    seedCache(new Date(NOW.getTime() - 5 * H), new Date(NOW.getTime() - 4 * H));
    expect(await getForecast(49.8019, 73.1021, { fetchImpl, cacheDir: dir, now: NOW })).toMatchObject({ stale: true });
  });

  test('invalid JSON is an error and does not overwrite cache', async () => {
    const fetchImpl = vi.fn(async () => new Response('<html>', { status: 200 }));
    expect(await getForecast(49.8019, 73.1021, { fetchImpl, cacheDir: dir, now: NOW })).toBeNull();
    expect(existsSync(join(dir, '49.8019,73.1021.json'))).toBe(false);
  });

  test('corrupt cache file is ignored', async () => {
    writeFileSync(join(dir, '49.8019,73.1021.json'), 'not json');
    const r = await getForecast(49.8019, 73.1021, { fetchImpl: ok(), cacheDir: dir, now: NOW });
    expect(r).toMatchObject({ stale: false });
  });

  test('precipitation per point step: next_1_hours, else next_6_hours share up to the next point, else 0', async () => {
    const mk = (time: string, next: object) => ({
      time,
      data: { instant: { details: { air_pressure_at_sea_level: 1000, wind_speed: 3, air_temperature: 5 } }, ...next },
    });
    const p1 = (v: number) => ({ next_1_hours: { details: { precipitation_amount: v } }, next_6_hours: { details: { precipitation_amount: 99 } } });
    const p6 = (v: number) => ({ next_6_hours: { details: { precipitation_amount: v } } });
    const body = {
      properties: {
        timeseries: [
          mk('2026-12-06T10:00:00Z', p1(0.2)), // hourly: own hour only, never next_6_hours
          mk('2026-12-06T11:00:00Z', p1(0.3)),
          mk('2026-12-06T12:00:00Z', p6(1.8)), // 6-hourly from here: the whole 6 h amount
          mk('2026-12-06T18:00:00Z', p6(2.4)), // last point: the whole 6 h amount
        ],
      },
    };
    expect(parseBody(body).map((p) => p.precipMm)).toEqual([0.2, 0.3, 1.8, 2.4]);
  });

  test('precipitation: next_6_hours on a point followed 1 h later counts 1/6; skips incomplete points', async () => {
    const mk = (time: string, details: object | null, next: object) => ({
      time,
      data: { instant: { details: details ?? {} }, ...next },
    });
    const full = { air_pressure_at_sea_level: 1000, wind_speed: 3, air_temperature: 5 };
    const body = {
      properties: {
        timeseries: [
          mk('2026-12-06T12:00:00Z', full, { next_1_hours: { details: { precipitation_amount: 1.2 } } }),
          mk('2026-12-06T13:00:00Z', full, { next_6_hours: { details: { precipitation_amount: 3 } } }),
          mk('2026-12-06T14:00:00Z', full, {}),
          mk('2026-12-06T15:00:00Z', { wind_speed: 3 }, {}),
        ],
      },
    };
    expect(parseBody(body).map((p) => p.precipMm)).toEqual([1.2, 0.5, 0]);
  });

  test('points whose time does not parse are skipped (kzDateOf would throw during the build)', () => {
    const at = (time: unknown) => ({
      time,
      data: { instant: { details: { air_pressure_at_sea_level: 1000, wind_speed: 3, air_temperature: 5 } } },
    });
    const body = { properties: { timeseries: [at('2026-12-06T10:00:00Z'), at('not a date'), at('2026-13-45T99:00:00Z'), at(42), at('2026-12-06T11:00:00Z')] } };
    expect(parseBody(body).map((p) => p.time)).toEqual(['2026-12-06T10:00:00Z', '2026-12-06T11:00:00Z']);
  });
});

/** MET body with `n` complete hourly points from NOW. */
function hours(n: number) {
  return {
    properties: {
      timeseries: Array.from({ length: n }, (_, i) => ({
        time: new Date(NOW.getTime() + i * H).toISOString(),
        data: { instant: { details: { air_pressure_at_sea_level: 1000, wind_speed: 3, air_temperature: 5 } } },
      })),
    },
  };
}
const cacheFile = () => join(dir, '49.8019,73.1021.json');

describe('getForecast: timeout', () => {
  /** A fetch that never answers; like the real fetch, it rejects when its signal aborts. */
  const hanging = () =>
    vi.fn(
      (_url: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_, reject) => init?.signal?.addEventListener('abort', () => reject(init.signal!.reason))),
    );

  test('every request carries an abort signal; the default limit is 10 s', async () => {
    expect(FETCH_TIMEOUT_MS).toBe(10_000);
    const fetchImpl = ok();
    await getForecast(49.8019, 73.1021, { fetchImpl, cacheDir: dir, now: NOW });
    const init = (fetchImpl.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(init.signal!.aborted).toBe(false);
  });

  test('a request that never answers falls back within the limit: stale cache, else null', async () => {
    const started = Date.now();
    expect(await getForecast(49.8019, 73.1021, { fetchImpl: hanging(), cacheDir: dir, now: NOW, timeoutMs: 50 })).toBeNull();
    seedCache(new Date(NOW.getTime() - 5 * H), new Date(NOW.getTime() - 4 * H));
    const r = await getForecast(49.8019, 73.1021, { fetchImpl: hanging(), cacheDir: dir, now: NOW, timeoutMs: 50 });
    expect(r).toMatchObject({ stale: true });
    expect(r!.points.length).toBeGreaterThan(48);
    expect(Date.now() - started).toBeLessThan(5_000);
  });
});

describe('getForecast: a 200 without a usable forecast', () => {
  test.each([
    ['empty timeseries', { properties: { timeseries: [] } }],
    [`${MIN_POINTS - 1} points`, hours(MIN_POINTS - 1)],
  ])('%s → old cache served as stale and kept unchanged', async (_name, body) => {
    seedCache(new Date(NOW.getTime() - 5 * H), new Date(NOW.getTime() - 4 * H));
    const before = readFileSync(cacheFile(), 'utf8');
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify(body), { status: 200 }));
    const r = await getForecast(49.8019, 73.1021, { fetchImpl, cacheDir: dir, now: NOW });
    expect(r).toMatchObject({ stale: true });
    expect(r!.points.length).toBeGreaterThan(48);
    expect(readFileSync(cacheFile(), 'utf8')).toBe(before);
  });

  test('without a cache → null, and nothing is written', async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify(hours(3)), { status: 200 }));
    expect(await getForecast(49.8019, 73.1021, { fetchImpl, cacheDir: dir, now: NOW })).toBeNull();
    expect(existsSync(cacheFile())).toBe(false);
  });

  test(`${MIN_POINTS} points are enough`, async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify(hours(MIN_POINTS)), { status: 200 }));
    const r = await getForecast(49.8019, 73.1021, { fetchImpl, cacheDir: dir, now: NOW });
    expect(r).toMatchObject({ stale: false });
    expect(r!.points).toHaveLength(MIN_POINTS);
  });

  test('a cache file without a usable forecast is ignored (a fresh request is made)', async () => {
    writeFileSync(
      cacheFile(),
      JSON.stringify({ fetchedAt: NOW.toISOString(), expires: new Date(NOW.getTime() + H).toISOString(), lastModified: null, body: hours(2) }),
    );
    const fetchImpl = ok();
    const r = await getForecast(49.8019, 73.1021, { fetchImpl, cacheDir: dir, now: NOW });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(r!.points.length).toBeGreaterThan(48);
  });
});
