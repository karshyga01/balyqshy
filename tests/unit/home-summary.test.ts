import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { computeDays } from '../../src/lib/forecast/compute';
import { citySummary } from '../../src/lib/home/summary';
import type { City, Region } from '../../src/lib/types';
import { parseBody } from '../../src/lib/weather/met';
import { record, period } from '../fixtures/bans';

const region: Region = {
  id: 'karaganda',
  slug: { ru: 'karagandinskaya-oblast', kk: 'qaragandy-oblysy' },
  name: { ru: 'Карагандинская область', kk: 'Қарағанды облысы' },
  nameIn: { ru: 'в Карагандинской области', kk: 'Қарағанды облысында' },
  basins: [],
};
const city: City = {
  id: 'karaganda',
  slug: { ru: 'karaganda', kk: 'qaragandy' },
  name: { ru: 'Караганда', kk: 'Қарағанды' },
  nameIn: { ru: 'в Караганде', kk: 'Қарағандыда' },
  regionId: 'karaganda',
  lat: 49.8,
  lon: 73.1,
  description: { ru: '', kk: '' },
  nearbyWaters: [],
};

const body = JSON.parse(readFileSync('tests/fixtures/met-karaganda.json', 'utf8'));
const met = { points: parseBody(body), fetchedAt: body.properties.meta.updated_at, stale: false };
// Fixture time: 2026-12-06 04:19 in Kazakhstan.
const now = new Date(body.properties.meta.updated_at);
const days = computeDays(met, city, now);

describe('citySummary', () => {
  test('headline score of today with texts in the page language', () => {
    const s = citySummary('ru', city, region, [], days, '2026-12-06', '2026-12-06');
    expect(s).toMatchObject({ id: 'karaganda', name: 'Караганда', forecast: '/klev/karaganda/', when: 'Сегодня' });
    expect(s.score!.stars).toBe(days[0].bite.stars);
    expect(s.score!.text).toBe(`Сегодня: ${days[0].bite.stars} из 5`);
    expect(s.verdict).toMatch(/клёв$/);
    expect(s.best).toMatch(/^Лучшее время: \d\d:\d\d–\d\d:\d\d, \d\d:\d\d–\d\d:\d\d$/);
    expect(s.ban).toEqual({
      tone: 'neutral',
      label: 'Данные уточняются',
      sub: '',
      region: 'Карагандинская область',
      href: '/zaprety/karagandinskaya-oblast/',
    });

    const kk = citySummary('kk', city, region, [], days, '2026-12-06', '2026-12-06');
    expect(kk).toMatchObject({ name: 'Қарағанды', forecast: '/kk/qabu/qaragandy/', when: 'Бүгін' });
    expect(kk.ban.href).toBe('/kk/tyiym/qaragandy-oblysy/');
  });

  test('«Где ловить в …» only for a city with a places page', () => {
    expect(citySummary('ru', city, region, [], days, '2026-12-06', '2026-12-06').places).toBeNull();
    expect(citySummary('ru', city, region, [], days, '2026-12-06', '2026-12-06', true).places).toEqual({
      href: '/mesta/karaganda/',
      label: 'Где ловить в Караганде',
    });
    expect(citySummary('kk', city, region, [], days, '2026-12-06', '2026-12-06', true).places).toEqual({
      href: '/kk/orindar/qaragandy/',
      label: 'Қарағандыда қайда балық аулауға болады',
    });
  });

  test('late build: first forecast day is labelled «Завтра»', () => {
    const s = citySummary('ru', city, region, [], days, '2026-12-05', '2026-12-05');
    expect(s.when).toBe('Завтра');
    expect(s.score!.text).toMatch(/^Завтра: [1-5] из 5$/);
  });

  test('no forecast → null score, «Прогноз временно недоступен»', () => {
    const s = citySummary('ru', city, region, [], [], '2026-12-06', '2026-12-06');
    expect(s.score).toBeNull();
    expect(s.verdict).toBe('Прогноз временно недоступен');
    expect(s.when).toBe('');
    expect(s.best).toBe('');
    expect(s.lead).not.toBe('');
  });

  test('ban: never green without a verified current-year record', () => {
    const draft = record(2026, 'draft', [period('2026-04-01', '2026-05-31', 'full')]);
    expect(citySummary('ru', city, region, [draft], days, '2026-12-06', '2026-12-06').ban.tone).toBe('neutral');
    const lastYear = record(2025, 'verified', [period('2025-04-01', '2025-05-31', 'full')]);
    expect(citySummary('ru', city, region, [lastYear], days, '2026-12-06', '2026-12-06').ban.tone).toBe('neutral');
    const current = record(2026, 'verified', [period('2026-04-01', '2026-05-31', 'full')]);
    const banned = citySummary('ru', city, region, [current], days, '2026-12-06', '2026-05-01').ban;
    expect(banned).toMatchObject({ tone: 'red', label: 'Рыбалка запрещена', sub: 'Действует до 31.05.2026' });
    expect(citySummary('ru', city, region, [current], days, '2026-12-06', '2026-12-06').ban.tone).toBe('green');
  });
});
