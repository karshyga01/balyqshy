import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { parse } from 'yaml';
import { banRecordSchema, entryIdFromPath } from '../../src/lib/schemas';

const DATA = join(import.meta.dirname, '../../src/data');
const YEAR = 2026;

const regionIds = readdirSync(join(DATA, 'regions'))
  .filter((f) => f.endsWith('.yaml'))
  .map(entryIdFromPath)
  .sort();

const banFile = (regionId: string) => join(DATA, 'bans', `${regionId}-${YEAR}.yaml`);

function load(regionId: string) {
  return banRecordSchema.parse(parse(readFileSync(banFile(regionId), 'utf8')));
}

describe(`ban data ${YEAR}`, () => {
  test('there are 20 regions to cover', () => {
    expect(regionIds).toHaveLength(20);
  });

  test.each(regionIds)(`%s has a ${YEAR} ban file`, (id) => {
    expect(existsSync(banFile(id)), `${id}-${YEAR}.yaml`).toBe(true);
  });

  test.each(regionIds)('%s: record is valid, regionId and year match the file name', (id) => {
    const rec = load(id);
    expect(rec.regionId).toBe(id);
    expect(rec.year).toBe(YEAR);
  });

  test.each(regionIds)('%s: every period has a sourceId pointing to an https source', (id) => {
    const rec = load(id);
    const byId = new Map(rec.sources.map((s) => [s.id, s]));
    for (const [i, p] of rec.periods.entries()) {
      expect(p.sourceId, `${id} period ${i}`).toBeTruthy();
      const src = byId.get(p.sourceId);
      expect(src, `${id} period ${i} source "${p.sourceId}"`).toBeDefined();
      expect(src?.url, `${id} period ${i}`).toMatch(/^https:\/\//);
    }
    for (const s of rec.sources) expect(s.url, `${id} source ${s.id}`).toMatch(/^https:\/\//);
  });

  test.each(regionIds)('%s: a record without periods explains why in notes (ru + kk)', (id) => {
    const rec = load(id);
    if (rec.periods.length > 0) return;
    expect(rec.notes?.ru.trim(), id).toBeTruthy();
    expect(rec.notes?.kk.trim(), id).toBeTruthy();
  });

  test('no stray ban files for unknown regions', () => {
    const files = readdirSync(join(DATA, 'bans')).filter((f) => f.endsWith(`-${YEAR}.yaml`));
    for (const f of files) expect(regionIds, f).toContain(f.replace(`-${YEAR}.yaml`, ''));
  });
});
