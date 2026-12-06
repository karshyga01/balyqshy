import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export interface HourPoint {
  /** ISO UTC timestamp. */
  time: string;
  pressureHpa: number;
  windMs: number;
  tempC: number;
  /**
   * Precipitation from this point until the next point, mm: next_1_hours on hourly points; on 6-hourly
   * points next_6_hours, prorated if the next point comes sooner than 6 h. Summing a day's points gives
   * the day's total without double counting.
   */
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
/** A MET request (headers and body) that takes longer fails like an outage: the stale cache or null is served. */
export const FETCH_TIMEOUT_MS = 10_000;
/**
 * Fewer usable points than this is not a forecast (MET normally sends ~80: hourly for ~2.5 days, then
 * 6-hourly). Such a response is treated as an error, so a good cache is never replaced by an empty one.
 */
export const MIN_POINTS = 24;

const HOUR_MS = 3600_000;
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/**
 * MET Locationforecast JSON → points (hourly first, 6-hourly later); throws when there is no timeseries.
 * Pure function of the body, so cached bodies are simply parsed again: the cache format does not change.
 */
export function parseBody(body: unknown): HourPoint[] {
  const series = (body as { properties?: { timeseries?: unknown } })?.properties?.timeseries;
  if (!Array.isArray(series)) throw new Error('MET: no timeseries');
  const points: HourPoint[] = [];
  const sixHour: (number | undefined)[] = [];
  for (const item of series) {
    const d = item?.data;
    const i = d?.instant?.details;
    const pressureHpa = i?.air_pressure_at_sea_level;
    const windMs = i?.wind_speed;
    const tempC = i?.air_temperature;
    // A time that does not parse would make kzDateOf throw while pages render (and fail the build).
    if (typeof item?.time !== 'string' || Number.isNaN(Date.parse(item.time))) continue;
    if (![pressureHpa, windMs, tempC].every((v) => typeof v === 'number' && Number.isFinite(v))) continue;
    const p1 = d?.next_1_hours?.details?.precipitation_amount;
    const p6 = d?.next_6_hours?.details?.precipitation_amount;
    points.push({ time: item.time, pressureHpa, windMs, tempC, precipMm: finite(p1) ? p1 : 0 });
    sixHour.push(finite(p1) ? undefined : finite(p6) ? p6 : undefined);
  }
  // A point without next_1_hours covers the 6 h after it, or less if the next point comes sooner.
  points.forEach((p, k) => {
    const p6 = sixHour[k];
    if (p6 === undefined) return;
    const next = points[k + 1];
    const stepH = next ? (Date.parse(next.time) - Date.parse(p.time)) / HOUR_MS : 6;
    p.precipMm = stepH >= 6 || !(stepH > 0) ? p6 : (p6 * stepH) / 6;
  });
  return points;
}

/** Points of a body, or an error when it has fewer than MIN_POINTS usable ones. */
function usablePoints(body: unknown): HourPoint[] {
  const points = parseBody(body);
  if (points.length < MIN_POINTS) throw new Error(`MET: only ${points.length} usable points`);
  return points;
}

function readCache(file: string): CacheFile | null {
  try {
    const c = JSON.parse(readFileSync(file, 'utf8')) as CacheFile;
    if (typeof c.fetchedAt !== 'string' || Number.isNaN(Date.parse(c.fetchedAt)) || !c.body) return null;
    usablePoints(c.body);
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
 * Never throws: on any failure (network, HTTP error, timeout, a body with fewer than MIN_POINTS usable
 * points) returns the stale cache (stale: true) or null, and leaves the cache as it was.
 */
export async function getForecast(
  lat: number,
  lon: number,
  opts: { fetchImpl?: typeof fetch; cacheDir?: string; now?: Date; timeoutMs?: number } = {},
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
    // The signal also aborts reading the body (res.text()).
    const signal = AbortSignal.timeout(opts.timeoutMs ?? FETCH_TIMEOUT_MS);
    const res = await fetchImpl(`${BASE_URL}?lat=${la}&lon=${lo}`, { headers, signal });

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
    const points = usablePoints(body);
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
