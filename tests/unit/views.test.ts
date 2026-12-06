import { describe, expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { BAN_VIEW_KEYS, buildBanView, createBanView } from '../../src/lib/bans/view';
import { buildBanFaq } from '../../src/lib/bans/faq';
import { getBanStatus } from '../../src/lib/bans/status';
import { dictionaries, fill, type DictKey } from '../../src/i18n';
import { sunMoon } from '../../src/lib/bite/astro';
import { scoreDay } from '../../src/lib/bite/score';
import { todayInKz } from '../../src/lib/dates';
import { computeDays, headlineDay } from '../../src/lib/forecast/compute';
import { toDays } from '../../src/lib/weather/days';
import { parseBody } from '../../src/lib/weather/met';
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
  nameIn: { ru: 'в Караганде', kk: 'Қарағандыда' },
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

  test('notes, fines and the periods year come from the shown record, in the page language', () => {
    const rec: BanRecord = {
      ...rec2026,
      notes: { ru: 'Ночной запрет 22–06', kk: 'Түнгі тыйым 22–06' },
      fines: { ru: '10 МРП', kk: '10 АЕК' },
    };
    const ru = view('2026-04-15', 'ru', [rec]);
    expect(ru.periodsYear).toBe(2026);
    expect(ru.notes).toBe('Ночной запрет 22–06');
    expect(ru.fines).toBe('10 МРП');
    expect(view('2026-04-15', 'kk', [rec]).notes).toBe('Түнгі тыйым 22–06');
    expect(view('2026-04-15', 'ru', recs).notes).toBeUndefined();
  });

  test("last year's ban still in force: the current year's periods are shown separately", () => {
    const prev = record(2026, 'verified', [period('2026-12-20', '2027-01-20', 'full')]);
    const cur = { ...record(2027, 'verified', [period('2027-04-01', '2027-05-31', 'full')]), notes: { ru: 'Н27', kk: 'Н27' } };
    const v = view('2027-01-10', 'ru', [prev, cur]);
    expect(v.tone).toBe('red');
    expect(v.periodsYear).toBe(2026);
    expect(v.current?.year).toBe(2027);
    expect(v.current?.periods.map((p) => p.from)).toEqual(['01.04.2027']);
    expect(v.current?.notes).toBe('Н27');
    // The extra table has its own check date, not last year's.
    expect(v.checkedAt).toBe('2026-01-20');
    expect(v.current?.checkedAt).toBe('2027-01-20');
  });

  test('no separate current-year block when the shown record is the current one', () => {
    expect(view('2026-04-15').current).toBeUndefined();
    expect(view('2026-08-01').current).toBeUndefined();
    expect(view('2027-03-01').current).toBeUndefined();
  });

  test('island translator with only BAN_VIEW_KEYS builds the same view', () => {
    for (const [lang, today] of [
      ['ru', '2026-04-15'],
      ['kk', '2026-06-10'],
      ['ru', '2026-08-01'],
      ['kk', '2027-04-15'],
      ['ru', '2028-01-01'],
    ] as const) {
      const strings = Object.fromEntries(BAN_VIEW_KEYS.map((k) => [k, dictionaries[lang][k]]));
      const tr = (key: DictKey, params?: Record<string, string | number>) => fill(strings[key], params);
      const status = getBanStatus(recs, 'karaganda', today);
      expect(createBanView(tr, status, lang, { id: 'karaganda' }, today, recs)).toEqual(
        buildBanView(status, lang, karaganda, today, recs),
      );
    }
  });
});

describe('buildBanFaq', () => {
  const faq = (today: string, lang: 'ru' | 'kk' = 'ru', records: BanRecord[] = recs) => buildBanFaq(view(today, lang, records), lang);

  test('three questions, worded as in the brief', () => {
    expect(faq('2026-04-15').map((q) => q.question)).toEqual([
      'Когда запрет?',
      'Что разрешено во время запрета?',
      'Какой штраф?',
    ]);
    expect(faq('2026-04-15', 'kk').map((q) => q.question)).toHaveLength(3);
  });

  test('"when" lists every period with dates and place', () => {
    const [when] = faq('2026-04-15');
    expect(when.answer).toContain('01.04.2026 – 31.05.2026');
    expect(when.answer).toContain('01.06.2026 – 20.06.2026');
    expect(when.answer).toContain('Все водоёмы');
  });

  test('"allowed" uses the record exceptions, else a cautious default', () => {
    const rec: BanRecord = {
      ...rec2026,
      periods: [period('2026-06-01', '2026-06-20', 'partial', { allowed: { ru: 'С берега одной удочкой', kk: 'Жағадан бір қармақпен' } })],
    };
    expect(faq('2026-06-10', 'ru', [rec])[1].answer).toContain('С берега одной удочкой');
    expect(faq('2026-04-15')[1].answer).toMatch(/нельзя/);
  });

  test('"fine" uses the record fines, else a generic answer', () => {
    const rec: BanRecord = { ...rec2026, fines: { ru: '10 МРП', kk: '10 АЕК' } };
    expect(faq('2026-04-15', 'ru', [rec])[2].answer).toBe('10 МРП');
    expect(faq('2026-04-15', 'kk', [rec])[2].answer).toBe('10 АЕК');
    expect(faq('2026-04-15')[2].answer).toContain('383');
  });

  test('reference mode: "when" starts with the reference banner', () => {
    const [when] = faq('2027-03-01');
    expect(when.answer).toContain('не опубликован');
    expect(when.answer).toContain('01.04.2026 – 31.05.2026');
  });

  test('current-year periods are included next to last year\'s', () => {
    const prev = record(2026, 'verified', [period('2026-12-20', '2027-01-20', 'full')]);
    const cur = record(2027, 'verified', [period('2027-04-01', '2027-05-31', 'full')]);
    const [when] = faq('2027-01-10', 'ru', [prev, cur]);
    expect(when.answer).toContain('20.12.2026 – 20.01.2027');
    expect(when.answer).toContain('01.04.2027 – 31.05.2027');
  });

  test('no data: every answer is non-empty and never says "allowed"', () => {
    const v = buildBanView({ kind: 'unknown' }, 'ru', karaganda, '2026-04-15', []);
    const answers = buildBanFaq(v, 'ru').map((q) => q.answer);
    for (const a of answers) expect(a.trim()).not.toBe('');
    expect(answers[0]).not.toMatch(/можно/i);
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

describe('first forecast day and headline day', () => {
  const raw = JSON.parse(readFileSync('tests/fixtures/met-karaganda.json', 'utf8'));
  const points = parseBody(raw);
  const met = { points, fetchedAt: '2026-12-05T23:19:32Z', stale: false };

  test('first day without a previous day takes its 24 h trend from the next day', () => {
    const days = computeDays(met, city, new Date('2026-12-06T06:00:00Z'));
    const all = toDays(points);
    expect(days[0].date).toBe(all[0].date);
    const astro = sunMoon(all[0].date, city.lat, city.lon);
    expect(days[0].bite).toEqual(scoreDay({ day: all[0], nextDay: all[1], ...astro }));
    // Later days keep using the previous day.
    const astro1 = sunMoon(all[1].date, city.lat, city.lon);
    expect(days[1].bite).toEqual(scoreDay({ day: all[1], prevDay: all[0], ...astro1 }));
  });

  test('pressure trend shown for the first day is the trend the score used (next day)', () => {
    const all = toDays(points);
    const v = buildForecastView(met, city, 'ru', new Date('2026-12-06T06:00:00Z'));
    const delta = all[1].pressureMean - all[0].pressureMean;
    expect(v.days[0].pressureTrend).toBe(delta > 1 ? 'up' : delta < -1 ? 'down' : 'flat');
    expect(computeDays(met, city, new Date('2026-12-06T06:00:00Z'))[0].bite.pressureDelta).toBeCloseTo(delta, 9);
  });

  test('headlineDay: today when present', () => {
    const days = [{ date: '2026-12-06' }, { date: '2026-12-07' }];
    expect(headlineDay(days, '2026-12-06')).toEqual({ day: days[0], when: 'today' });
  });

  test('headlineDay: tomorrow, later, none', () => {
    const days = [{ date: '2026-12-07' }, { date: '2026-12-08' }];
    expect(headlineDay(days, '2026-12-06')).toEqual({ day: days[0], when: 'tomorrow' });
    expect(headlineDay(days, '2026-12-05')).toEqual({ day: days[0], when: 'later' });
    expect(headlineDay([{ date: '2027-01-01' }], '2026-12-31')).toMatchObject({ when: 'tomorrow' });
    expect(headlineDay([], '2026-12-06')).toBeUndefined();
  });

  test('late-evening build (23:30 Almaty, MET data from 21:00): today is dropped, tomorrow headlines', () => {
    const now = new Date('2026-12-06T18:30:00Z');
    const fromNine = { ...met, points: points.filter((p) => p.time >= '2026-12-06T16:00:00Z') };
    const days = computeDays(fromNine, city, now);
    expect(days[0].date).toBe('2026-12-07');
    expect(headlineDay(days, todayInKz(now))).toMatchObject({ day: { date: '2026-12-07' }, when: 'tomorrow' });
  });
});
