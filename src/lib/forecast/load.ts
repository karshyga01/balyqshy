// Build-time forecast data for the forecast pages and the home page: one MET request per city per build.
//
// Fixture mode (BALYQSHY_MET_FIXTURE=1, e2e builds): no network. Every city gets
// tests/fixtures/met-karaganda.json (fetchedAt = the file's updated_at, stale: false), except
// `zhezkazgan`, which gets no forecast, so the fallback page is tested too. The page "now" is then
// BALYQSHY_NOW (ISO) if set, else the fixture time, so the 5 days do not depend on the build date.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { City } from '../types';
import { getForecast, parseBody, type MetResult } from '../weather/met';
import { computeDays, type ScoredDay } from './compute';

const FIXTURE_FILE = join('tests', 'fixtures', 'met-karaganda.json');
const FIXTURE_NO_FORECAST_CITY = 'zhezkazgan';

const fixtureMode = () => process.env.BALYQSHY_MET_FIXTURE === '1';

let fixture: MetResult | undefined;
function readFixture(): MetResult {
  if (!fixture) {
    const body = JSON.parse(readFileSync(join(process.cwd(), FIXTURE_FILE), 'utf8'));
    fixture = { points: parseBody(body), fetchedAt: body.properties.meta.updated_at, stale: false };
  }
  return fixture;
}

/** "Now" of the forecast pages: the real time; in fixture mode BALYQSHY_NOW or the fixture time. */
export function forecastNow(): Date {
  if (!fixtureMode()) return new Date();
  const iso = process.env.BALYQSHY_NOW;
  if (!iso) return new Date(readFixture().fetchedAt);
  const now = new Date(iso);
  if (Number.isNaN(now.getTime())) throw new Error(`BALYQSHY_NOW is not an ISO date: "${iso}"`);
  return now;
}

/** Per build: city id → MET result (the promise, so parallel pages share one request). */
const metByCity = new Map<string, Promise<MetResult | null>>();

function metFor(city: City): Promise<MetResult | null> {
  let met = metByCity.get(city.id);
  if (!met) {
    if (fixtureMode()) met = Promise.resolve(city.id === FIXTURE_NO_FORECAST_CITY ? null : readFixture());
    else met = getForecast(city.lat, city.lon);
    metByCity.set(city.id, met);
  }
  return met;
}

/** MET forecast of `city` (null when unavailable) and its scored days from `now`'s day on (at most 5). */
export async function loadCityForecast(
  city: City,
  now: Date = forecastNow(),
): Promise<{ met: MetResult | null; days: ScoredDay[] }> {
  const met = await metFor(city);
  return { met, days: computeDays(met, city, now) };
}
