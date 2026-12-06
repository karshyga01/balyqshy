import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export interface HourPoint {
  /** ISO UTC timestamp. */
  time: string;
  pressureHpa: number;
  windMs: number;
  tempC: number;
  precipMm: number;
}

export interface MetResult {
  points: HourPoint[];
  /** ISO time the data was last confirmed by MET. */
  fetchedAt: string;
  /** true when MET could not be reached and an old cache is served. */
  stale: boolean;
}

interface CacheFile {
  fetchedAt: string;
  expires: string;
  lastModified: string | null;
  body: unknown;
}

const USER_AGENT = 'balyqshy.com/1.0 (+https://balyqshy.com/kontakty)';
const BASE_URL = 'https://api.met.no/weatherapi/locationforecast/2.0/compact';
const MIN_CACHE_MS = 3 * 3600_000;

/** MET Locationforecast JSON → hourly points; throws when there is no timeseries. */
export function parseBody(body: unknown): HourPoint[] {
  const series = (body as { properties?: { timeseries?: unknown } })?.properties?.timeseries;
  if (!Array.isArray(series)) throw new Error('MET: no timeseries');
  const points: HourPoint[] = [];
  for (const item of series) {
    const d = item?.data;
    const i = d?.instant?.details;
    const pressureHpa = i?.air_pressure_at_sea_level;
    const windMs = i?.wind_speed;
    const tempC = i?.air_temperature;
    if (typeof item?.time !== 'string') continue;
    if (![pressureHpa, windMs, tempC].every((v) => typeof v === 'number' && Number.isFinite(v))) continue;
    const p1 = d?.next_1_hours?.details?.precipitation_amount;
    const p6 = d?.next_6_hours?.details?.precipitation_amount;
    const precipMm =
      typeof p1 === 'number' && Number.isFinite(p1) ? p1 : typeof p6 === 'number' && Number.isFinite(p6) ? p6 / 6 : 0;
    points.push({ time: item.time, pressureHpa, windMs, tempC, precipMm });
  }
  return points;
}

function readCache(file: string): CacheFile | null {
  try {
    const c = JSON.parse(readFileSync(file, 'utf8')) as CacheFile;
    if (typeof c.fetchedAt !== 'string' || Number.isNaN(Date.parse(c.fetchedAt)) || !c.body) return null;
    parseBody(c.body);
    return c;
  } catch {
    return null;
  }
}

function writeCache(dir: string, file: string, c: CacheFile): void {
  try {
    mkdirSync(dir, { recursive: true });
    writeFileSync(file, JSON.stringify(c));
  } catch {
    // cache is best-effort
  }
}

/** Expires header as ISO, never earlier than fetchedAt + 3h (MET terms for our region). */
function expiryFrom(header: string | null, fetchedAt: Date): string {
  const min = fetchedAt.getTime() + MIN_CACHE_MS;
  const exp = header ? Date.parse(header) : NaN;
  return new Date(Number.isNaN(exp) ? min : Math.max(exp, min)).toISOString();
}

/**
 * Hourly forecast from MET Norway Locationforecast 2.0 with a file cache.
 * Never throws: on any failure returns the stale cache (stale: true) or null.
 */
export async function getForecast(
  lat: number,
  lon: number,
  opts: { fetchImpl?: typeof fetch; cacheDir?: string; now?: Date } = {},
): Promise<MetResult | null> {
  const fetchImpl = opts.fetchImpl ?? fetch;
  const cacheDir = opts.cacheDir ?? join(process.cwd(), '.cache', 'met');
  const now = opts.now ?? new Date();
  const la = lat.toFixed(4);
  const lo = lon.toFixed(4);
  const file = join(cacheDir, `${la},${lo}.json`);

  const cache = readCache(file);
  const fromCache = (stale: boolean, c: CacheFile): MetResult => ({
    points: parseBody(c.body),
    fetchedAt: c.fetchedAt,
    stale,
  });

  if (cache) {
    const until = Math.max(Date.parse(cache.expires) || 0, Date.parse(cache.fetchedAt) + MIN_CACHE_MS);
    if (now.getTime() < until) return fromCache(false, cache);
  }

  try {
    const headers: Record<string, string> = { 'User-Agent': USER_AGENT };
    if (cache?.lastModified) headers['If-Modified-Since'] = cache.lastModified;
    const res = await fetchImpl(`${BASE_URL}?lat=${la}&lon=${lo}`, { headers });

    if (res.status === 304 && cache) {
      const fresh: CacheFile = {
        ...cache,
        fetchedAt: now.toISOString(),
        expires: expiryFrom(res.headers.get('Expires'), now),
      };
      writeCache(cacheDir, file, fresh);
      return fromCache(false, fresh);
    }
    if (res.status !== 200) throw new Error(`MET HTTP ${res.status}`);

    const body: unknown = JSON.parse(await res.text());
    const points = parseBody(body);
    writeCache(cacheDir, file, {
      fetchedAt: now.toISOString(),
      expires: expiryFrom(res.headers.get('Expires'), now),
      lastModified: res.headers.get('Last-Modified'),
      body,
    });
    return { points, fetchedAt: now.toISOString(), stale: false };
  } catch {
    return cache ? fromCache(true, cache) : null;
  }
}
