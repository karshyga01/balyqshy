// Forecast index rendered late in the evening: MET data starts at 21:00 Almaty, so "today" has too few
// points and is dropped. Every city must still show a score, marked as tomorrow's.
import { readFileSync } from 'node:fs';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, test, vi } from 'vitest';
import ForecastIndex from '../../src/components/forecast/ForecastIndex.astro';
import { computeDays } from '../../src/lib/forecast/compute';
import type { City } from '../../src/lib/types';
import { parseBody } from '../../src/lib/weather/met';

const NOW = new Date('2026-12-06T18:30:00Z'); // 23:30 in Almaty
const points = parseBody(JSON.parse(readFileSync('tests/fixtures/met-karaganda.json', 'utf8'))).filter(
  (p) => p.time >= '2026-12-06T16:00:00Z',
);

vi.mock('../../src/lib/forecast/load', () => ({
  forecastNow: () => NOW,
  loadCityForecast: async (city: City, now: Date) => {
    const met = { points, fetchedAt: '2026-12-06T16:05:00Z', stale: false };
    return { met, days: computeDays(met, city, now) };
  },
}));

const city = (id: string, ru: string, kk: string): City => ({
  id,
  slug: { ru: id, kk: id },
  name: { ru, kk },
  nameIn: { ru: `в ${ru}`, kk: `${kk}да` },
  regionId: id,
  lat: 49.8047,
  lon: 73.1094,
  description: { ru: 'x', kk: 'x' },
  nearbyWaters: ['nura'],
});
const cities = [city('karaganda', 'Караганда', 'Қарағанды'), city('pavlodar', 'Павлодар', 'Павлодар')];

describe('ForecastIndex after 21:00 Almaty', () => {
  test('shows tomorrow\'s score instead of «нет прогноза»', async () => {
    const container = await AstroContainer.create();
    const ru = await container.renderToString(ForecastIndex, { props: { lang: 'ru', cities } });
    expect(ru).not.toContain('нет прогноза');
    expect(ru.match(/data-stars="[1-5]"/g)).toHaveLength(2);
    expect(ru.match(/data-forecast="when"[^>]*>Завтра</g)).toHaveLength(2);

    const kk = await container.renderToString(ForecastIndex, { props: { lang: 'kk', cities } });
    expect(kk).not.toContain('болжам жоқ');
    expect(kk.match(/data-forecast="when"[^>]*>Ертең</g)).toHaveLength(2);
  });
});
