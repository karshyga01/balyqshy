import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { parse } from 'yaml';
import { kzDateOf, kzTimeOf, shiftYear, todayInKz } from '../../src/lib/dates';
import { getBanStatus } from '../../src/lib/bans/status';
import { banRecordSchema, entryIdFromPath, regionDataSchema } from '../../src/lib/schemas';
import { draft2027, partialPeriod, period, rec2026, recs, record, source } from '../fixtures/bans';
import { dataPath } from './data-root';

const kind = (d: string) => getBanStatus(recs, 'karaganda', d).kind;

describe('dates', () => {
  test('todayInKz near midnight', () => expect(todayInKz(new Date('2027-05-12T20:30:00Z'))).toBe('2027-05-13'));
  test('todayInKz before kz midnight', () => expect(todayInKz(new Date('2027-05-12T18:59:00Z'))).toBe('2027-05-12'));
  // Fixed UTC+5 (single KZ zone since 2024-03-01), not the device's tzdata: old data says Almaty is UTC+6.
  test('todayInKz: 19:00Z is already the next day in KZ', () => expect(todayInKz(new Date('2026-12-06T19:00:00Z'))).toBe('2026-12-07'));
  test('todayInKz: 18:59Z is still the same day in KZ', () => expect(todayInKz(new Date('2026-12-06T18:59:59Z'))).toBe('2026-12-06'));
  test('todayInKz across New Year and with an offset in the input', () => {
    expect(todayInKz(new Date('2026-12-31T19:00:00Z'))).toBe('2027-01-01');
    expect(todayInKz(new Date('2027-01-01T00:30:00+06:00'))).toBe('2026-12-31');
  });
  test('kzTimeOf and kzDateOf use the same fixed offset', () => {
    expect(kzTimeOf(new Date('2026-12-06T18:59:00Z'))).toBe('23:59');
    expect(kzTimeOf(new Date('2026-12-06T19:00:00Z'))).toBe('00:00');
    expect(kzTimeOf(new Date('2026-06-01T02:05:00Z'))).toBe('07:05');
    expect(kzDateOf('2026-12-06T19:00:00Z')).toBe('2026-12-07');
    expect(kzDateOf('2026-12-07T00:00:00+05:00')).toBe('2026-12-07');
    expect(() => kzDateOf('not a date')).toThrow(RangeError);
  });
  test('shiftYear leap', () => expect(shiftYear('2028-02-29', -1)).toBe('2027-02-28'));
  test('shiftYear leap to leap', () => expect(shiftYear('2024-02-29', 4)).toBe('2028-02-29'));
  test('shiftYear plain', () => expect(shiftYear('2026-04-01', 1)).toBe('2027-04-01'));
});

describe('getBanStatus', () => {
  test('banned inside full period', () => expect(kind('2026-04-15')).toBe('banned'));
  test('period bounds inclusive', () => {
    expect(kind('2026-04-01')).toBe('banned');
    expect(kind('2026-05-31')).toBe('banned');
    expect(kind('2026-03-31')).toBe('allowed');
    expect(kind('2026-06-01')).toBe('partial');
    expect(kind('2026-06-20')).toBe('partial');
    expect(kind('2026-06-21')).toBe('allowed');
  });
  test('partial', () => {
    const s = getBanStatus(recs, 'karaganda', '2026-06-10');
    expect(s).toMatchObject({ kind: 'partial', year: 2026, period: partialPeriod, record: rec2026 });
  });
  test('allowed with next period', () => {
    const s = getBanStatus(recs, 'karaganda', '2026-03-01');
    expect(s.kind).toBe('allowed');
    if (s.kind === 'allowed') expect(s.next?.from).toBe('2026-04-01');
  });
  test('allowed after last period has no next', () => {
    const s = getBanStatus(recs, 'karaganda', '2026-09-01');
    expect(s).toMatchObject({ kind: 'allowed', year: 2026 });
    if (s.kind === 'allowed') expect(s.next).toBeUndefined();
  });
  test('next is the earliest later period regardless of order', () => {
    const r = record(2026, 'verified', [period('2026-10-01', '2026-10-05', 'full'), period('2026-08-01', '2026-08-05', 'full')]);
    const s = getBanStatus([r], 'karaganda', '2026-03-01');
    if (s.kind === 'allowed') expect(s.next?.from).toBe('2026-08-01');
    else expect.unreachable();
  });
  test('full beats partial on overlap', () => {
    const r = record(2026, 'verified', [period('2026-04-01', '2026-04-30', 'partial'), period('2026-04-10', '2026-04-20', 'full')]);
    expect(getBanStatus([r], 'karaganda', '2026-04-15')).toMatchObject({ kind: 'banned' });
    const r2 = record(2026, 'verified', [period('2026-04-10', '2026-04-20', 'full'), period('2026-04-01', '2026-04-30', 'partial')]);
    expect(getBanStatus([r2], 'karaganda', '2026-04-15')).toMatchObject({ kind: 'banned' });
    expect(getBanStatus([r], 'karaganda', '2026-04-05')).toMatchObject({ kind: 'partial' });
  });
  test('reference mode in 2027 without verified 2027', () => {
    const s = getBanStatus(recs, 'karaganda', '2027-04-15');
    expect(s).toMatchObject({ kind: 'reference', lastYear: 2026, wouldBe: 'banned' });
    if (s.kind === 'reference') {
      expect(s.period).toMatchObject({ from: '2027-04-01', to: '2027-05-31' });
      expect(s.record).toBe(rec2026);
    }
  });
  test('reference partial', () => {
    expect(getBanStatus(recs, 'karaganda', '2027-06-10')).toMatchObject({ kind: 'reference', wouldBe: 'partial' });
  });
  test('reference mode never allowed', () => {
    const s = getBanStatus(recs, 'karaganda', '2027-03-01');
    expect(s).toMatchObject({ kind: 'reference', lastYear: 2026, wouldBe: 'free' });
    if (s.kind === 'reference') expect(s.period).toBeUndefined();
  });
  test('reference mode shifts leap day', () => {
    const r = record(2028, 'verified', [period('2028-02-29', '2028-03-10', 'full')]);
    const s = getBanStatus([r], 'karaganda', '2029-02-28');
    expect(s).toMatchObject({ kind: 'reference', wouldBe: 'banned' });
  });
  test('draft record ignored', () => {
    expect(getBanStatus([draft2027, ...recs], 'karaganda', '2027-04-15').kind).toBe('reference');
    expect(getBanStatus([draft2027, ...recs], 'karaganda', '2027-04-15')).toMatchObject({ lastYear: 2026 });
  });
  test('verified current year beats reference', () => {
    const v2027 = { ...draft2027, verification: 'verified' as const };
    expect(getBanStatus([v2027, ...recs], 'karaganda', '2027-04-15')).toMatchObject({ kind: 'banned', year: 2027 });
    expect(getBanStatus([v2027, ...recs], 'karaganda', '2027-03-01')).toMatchObject({ kind: 'allowed', year: 2027 });
  });
  test('unknown region', () => expect(getBanStatus(recs, 'pavlodar', '2027-04-15').kind).toBe('unknown'));
  test('records of other regions are ignored', () => {
    const other = record(2026, 'verified', [period('2026-01-01', '2026-12-31', 'full')], 'pavlodar');
    expect(getBanStatus([other, ...recs], 'karaganda', '2026-03-01').kind).toBe('allowed');
  });
  test('only draft → unknown', () => expect(getBanStatus([draft2027], 'karaganda', '2027-04-15').kind).toBe('unknown'));
  test('only draft for current year, nothing earlier → unknown', () => {
    expect(getBanStatus([record(2026, 'draft', [])], 'karaganda', '2026-04-15').kind).toBe('unknown');
  });
  test('record older than last year → unknown', () => expect(getBanStatus(recs, 'karaganda', '2028-04-15').kind).toBe('unknown'));
  test('two overlapping partial periods are both reported, strictest first', () => {
    const a = period('2026-04-01', '2026-04-30', 'partial');
    const b = period('2026-03-15', '2026-04-20', 'partial');
    const c = period('2026-04-10', '2026-04-12', 'full');
    const s = getBanStatus([record(2026, 'verified', [a, b])], 'karaganda', '2026-04-15');
    if (s.kind !== 'partial') expect.unreachable();
    else {
      expect(s.active).toHaveLength(2);
      expect(s.active[0]).toBe(b);
      expect(s.period).toBe(s.active[0]);
    }
    const s2 = getBanStatus([record(2026, 'verified', [a, b, c])], 'karaganda', '2026-04-11');
    if (s2.kind !== 'banned') expect.unreachable();
    else expect(s2.active.map((p) => p.scope)).toEqual(['full', 'partial', 'partial']);
  });
  test('reference mode reports shifted active periods', () => {
    const s = getBanStatus(recs, 'karaganda', '2027-04-15');
    if (s.kind !== 'reference') expect.unreachable();
    else expect(s.active).toHaveLength(1);
    const f = getBanStatus(recs, 'karaganda', '2027-03-01');
    if (f.kind !== 'reference') expect.unreachable();
    else expect(f.active).toEqual([]);
  });
  test('reference mode: last year ban still in force in January is a real ban', () => {
    const r = record(2026, 'verified', [period('2026-11-01', '2027-03-01', 'full')]);
    const s = getBanStatus([r], 'karaganda', '2027-01-15');
    expect(s).toMatchObject({ kind: 'banned', year: 2026, record: r });
    const after = getBanStatus([r], 'karaganda', '2027-03-02');
    expect(after).toMatchObject({ kind: 'reference', wouldBe: 'free' });
  });
  test('period spilling over New Year still bans in January of verified next year', () => {
    const r26 = record(2026, 'verified', [period('2026-12-20', '2027-01-10', 'full')]);
    const r27 = record(2027, 'verified', [period('2027-04-01', '2027-05-01', 'full')]);
    expect(getBanStatus([r26, r27], 'karaganda', '2027-01-05')).toMatchObject({ kind: 'banned' });
    expect(getBanStatus([r26, r27], 'karaganda', '2027-01-11').kind).toBe('allowed');
  });
  test('two verified records for the same region and year throw', () => {
    expect(() => getBanStatus([rec2026, { ...rec2026 }], 'karaganda', '2026-04-15')).toThrow(/karaganda.*2026/);
  });
});

describe('banRecordSchema', () => {
  const valid = { ...rec2026 };
  test('accepts a valid record', () => expect(banRecordSchema.safeParse(valid).success).toBe(true));
  test('rejects from > to', () => {
    const bad = { ...valid, periods: [period('2026-05-01', '2026-04-01', 'full')] };
    expect(banRecordSchema.safeParse(bad).success).toBe(false);
  });
  test('rejects a period that starts in another year', () => {
    const bad = { ...valid, periods: [period('2025-12-20', '2026-01-10', 'full')] };
    expect(banRecordSchema.safeParse(bad).success).toBe(false);
    const late = { ...valid, periods: [period('2026-12-20', '2028-01-10', 'full')] };
    expect(banRecordSchema.safeParse(late).success).toBe(false);
    const ok = { ...valid, periods: [period('2026-12-20', '2027-01-10', 'full')] };
    expect(banRecordSchema.safeParse(ok).success).toBe(true);
  });
  test('verified record needs periods and sources; draft may be empty', () => {
    expect(banRecordSchema.safeParse({ ...valid, periods: [] }).success).toBe(false);
    expect(banRecordSchema.safeParse({ ...valid, periods: [], verification: 'draft' }).success).toBe(true);
    expect(banRecordSchema.safeParse({ ...valid, sources: [], periods: [] }).success).toBe(false);
  });
  test('rejects unknown sourceId', () => {
    const bad = { ...valid, periods: [period('2026-04-01', '2026-05-01', 'full', { sourceId: 'nope' })] };
    expect(banRecordSchema.safeParse(bad).success).toBe(false);
  });
  test('errors the owner can cause in the admin are explained in Russian (docs/OPERATIONS.md)', () => {
    const messages = (data: unknown) => {
      const r = banRecordSchema.safeParse(data);
      return r.success ? [] : r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
    };
    expect(messages({ ...valid, periods: [period('2026-04-01', '2026-05-01', 'full', { sourceId: 'nope' })] })).toEqual([
      'periods.0.sourceId: источник «nope» не найден в списке источников этой записи',
    ]);
    expect(messages({ ...valid, periods: [period('2026-05-01', '2026-04-01', 'full')] })).toEqual([
      'periods.0.to: дата начала периода («с») позже даты окончания («по»)',
    ]);
    expect(messages({ ...valid, periods: [], sources: [] })).toEqual([
      'periods: запись с отметкой «Проверено владельцем: Да» должна содержать хотя бы один период',
      'sources: запись с отметкой «Проверено владельцем: Да» должна содержать хотя бы один источник',
    ]);
  });
  test('rejects non-https source url', () => {
    const bad = { ...valid, sources: [{ ...source, url: 'http://adilet.zan.kz/x' }] };
    expect(banRecordSchema.safeParse(bad).success).toBe(false);
  });
  test('rejects impossible date and unknown keys', () => {
    expect(banRecordSchema.safeParse({ ...valid, checkedAt: '2026-02-30' }).success).toBe(false);
    expect(banRecordSchema.safeParse({ ...valid, extra: 1 }).success).toBe(false);
  });
});

describe('real ban data files', () => {
  const regionIds = readdirSync(dataPath('src/data/regions'))
    .filter((f) => f.endsWith('.yaml'))
    .map((f) => {
      regionDataSchema.parse(parse(readFileSync(dataPath('src/data/regions', f), 'utf8')));
      return entryIdFromPath(f);
    });
  const files = readdirSync(dataPath('src/data/bans')).filter((f) => f.endsWith('.yaml'));
  const read = (f: string) => banRecordSchema.parse(parse(readFileSync(dataPath('src/data/bans', f), 'utf8')));

  test('region id list is non-empty', () => expect(regionIds.length).toBeGreaterThan(0));

  for (const f of files) {
    test(`${f}: valid and regionId exists`, () => {
      expect(regionIds).toContain(read(f).regionId);
    });
  }

  test('no two verified records share region+year', () => {
    const keys = files
      .map(read)
      .filter((r) => r.verification === 'verified')
      .map((r) => `${r.regionId}:${r.year}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  test('every region gets a status today, as the build computes it', () => {
    const all = files.map(read);
    const today = todayInKz(new Date());
    for (const id of regionIds) expect(() => getBanStatus(all, id, today), id).not.toThrow();
  });
});
