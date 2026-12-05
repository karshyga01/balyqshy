import { describe, expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildBanView } from '../../src/lib/bans/view';
import { getBanStatus } from '../../src/lib/bans/status';
import { computeDays } from '../../src/lib/forecast/compute';
import { buildForecastView } from '../../src/lib/forecast/view';
import type { BanRecord, City, Region } from '../../src/lib/types';
import { period, record, rec2026, recs, source } from '../fixtures/bans';

const karaganda: Region = {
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
  regionId: 'karaganda',
  lat: 49.8,
  lon: 73.1,
  description: { ru: '', kk: '' },
  nearbyWaters: [],
};

const view = (today: string, lang: 'ru' | 'kk' = 'ru', records: BanRecord[] = recs) =>
  buildBanView(getBanStatus(records, 'karaganda', today), lang, karaganda, today, records);

describe('buildBanView', () => {
  test('banned is red, headline from dictionary, active listed', () => {
    const v = view('2026-04-15');
    expect(v.tone).toBe('red');
    expect(v.headline).toBe('Рыбалка запрещена');
    expect(v.active).toHaveLength(1);
    expect(v.active[0].from).toBe('01.04.2026');
    expect(v.active[0].to).toBe('31.05.2026');
    expect(v.periods).toHaveLength(2);
    expect(v.checkedAt).toBe('2026-01-20');
  });

  test('partial is amber', () => expect(view('2026-06-10').tone).toBe('amber'));
  test('allowed is green', () => expect(view('2026-08-01').tone).toBe('green'));

  test('reference is neutral and has banner', () => {
    const v = view('2027-03-01');
    expect(v.tone).toBe('neutral');
    expect(v.banner).toContain('2027');
    expect(v.banner).toContain('не опубликован');
    expect(v.headline).not.toMatch(/можно/i);
    expect(v.periods[0].from).toBe('01.04.2026');
  });

  test('reference active shows original last-year dates', () => {
    const v = view('2027-04-15');
    expect(v.active[0].from).toBe('01.04.2026');
    expect(v.active[0].to).toBe('31.05.2026');
  });

  test('kk reference: banner has year, no permission wording', () => {
    const v = view('2027-03-01', 'kk');
    expect(v.tone).toBe('neutral');
    expect(v.banner).toContain('2027');
    expect(`${v.headline} ${v.banner}`).not.toMatch(/мүмкін|рұқсат/i);
  });

  test('reference stays neutral even when it would be free', () => {
    const v = view('2027-08-01');
    expect(v.tone).toBe('neutral');
    expect(v.headline).not.toMatch(/можно/i);
  });

  test('unknown → «Данные уточняются»', () => {
    const v = buildBanView({ kind: 'unknown' }, 'ru', karaganda, '2026-04-15', []);
    expect(v.headline).toBe('Данные уточняются');
    expect(v.tone).toBe('neutral');
    expect(v.periods).toEqual([]);
    expect(v.active).toEqual([]);
    expect(v.disclaimer).toContain('Проверяйте');
  });

  test('disclaimer names source document', () => {
    expect(view('2026-04-15').disclaimer).toContain(source.title);
  });

  test('kk strings used for lang kk', () => {
    const v = view('2026-04-15', 'kk');
    expect(v.headline).toBe('Балық аулауға тыйым салынған');
    expect(v.periods[0].where).toBe('Барлық су айдындары');
  });

  test('second simultaneous restriction is not hidden; source resolved per period', () => {
    const other = { ...source, id: 'order-2', title: 'Приказ 2' };
    const rec: BanRecord = {
      ...rec2026,
      periods: [
        period('2026-04-01', '2026-05-31', 'full'),
        period('2026-04-10', '2026-04-20', 'partial', { sourceId: 'order-2' }),
      ],
      sources: [source, other],
    };
    const v = view('2026-04-15', 'ru', [rec]);
    expect(v.active.map((a) => a.scope)).toEqual(['full', 'partial']);
    expect(v.active[1].source.title).toBe('Приказ 2');
  });

  test('cross-year ban from previous record is resolved', () => {
    const prev = record(2026, 'verified', [period('2026-12-20', '2027-01-20', 'full')]);
    const v = view('2027-01-10', 'ru', [prev]);
    expect(v.tone).toBe('red');
    expect(v.active[0].to).toBe('20.01.2027');
  });

  test('unresolvable sourceId throws', () => {
    const bad = record(2026, 'verified', [period('2026-04-01', '2026-05-31', 'full', { sourceId: 'nope' })]);
    expect(() => view('2026-04-15', 'ru', [bad])).toThrow(/nope/);
  });
});

describe('forecast views', () => {
  const raw = JSON.parse(readFileSync('tests/fixtures/met-karaganda.json', 'utf8'));
  const now = new Date('2026-12-07T06:00:00Z');
  const met = {
    points: raw.properties.timeseries.map((i: any) => ({
      time: i.time,
      pressureHpa: i.data.instant.details.air_pressure_at_sea_level,
      windMs: i.data.instant.details.wind_speed,
      tempC: i.data.instant.details.air_temperature,
      precipMm: i.data.next_1_hours?.details?.precipitation_amount ?? 0,
    })),
    fetchedAt: '2026-12-07T05:30:00Z',
    stale: false,
  };

  test('computeDays drops past days and caps at 5', () => {
    const days = computeDays(met, city, now);
    expect(days.length).toBeGreaterThan(0);
    expect(days.length).toBeLessThanOrEqual(5);
    expect(days.every((d) => d.date >= '2026-12-07')).toBe(true);
    expect(days[0].date).toBe('2026-12-07');
    expect(days[0].bite.stars).toBeGreaterThanOrEqual(1);
    expect(days[0].sunrise).toBeInstanceOf(Date);
  });

  test('computeDays with null → []', () => expect(computeDays(null, city, now)).toEqual([]));

  test('forecast null → available false, days []', () => {
    const v = buildForecastView(null, city, 'ru', now);
    expect(v.available).toBe(false);
    expect(v.days).toEqual([]);
    expect(v.attribution).toContain('MET Norway');
  });

  test('stale forecast → stale true and updatedAt set', () => {
    const v = buildForecastView({ ...met, stale: true }, city, 'ru', now);
    expect(v.stale).toBe(true);
    expect(v.updatedAt).toBe('07.12 10:30');
  });

  test('max 5 days, attribution, fields', () => {
    const v = buildForecastView(met, city, 'ru', now);
    expect(v.available).toBe(true);
    expect(v.days.length).toBeLessThanOrEqual(5);
    expect(v.attribution).toContain('MET Norway');
    expect(v.attribution).toContain('CC BY 4.0');
    const d = v.days[0];
    expect(d.sunrise).toMatch(/^\d\d:\d\d$/);
    expect(d.sunset).toMatch(/^\d\d:\d\d$/);
    expect(['up', 'down', 'flat']).toContain(d.pressureTrend);
    expect(d.label).toMatch(/клёв/);
    expect(d.bestWindows).toHaveLength(2);
    expect(d.weekday).toBe('Понедельник');
    expect(buildForecastView(met, city, 'kk', now).days[0].weekday).toBe('Дүйсенбі');
    expect(buildForecastView(met, city, 'kk', now).days[0].label).toMatch(/Қабу/);
  });
});
