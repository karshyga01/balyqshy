// Real ban records (src/data/bans) are owner data: the owner verifies them and adds next year's files in the
// admin, and every deploy runs `npm test`. So nothing here pins a count, a year or a file name: a check
// fails only on data that is really broken. Field rules live in banRecordSchema (Russian build errors).
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { parse } from 'yaml';
import { banRecordSchema, entryIdFromPath } from '../../src/lib/schemas';
import { dataPath } from './data-root';

const regionIds = readdirSync(dataPath('src/data/regions'))
  .filter((f) => f.endsWith('.yaml'))
  .map(entryIdFromPath)
  .sort();

const banFiles = readdirSync(dataPath('src/data/bans')).filter((f) => f.endsWith('.yaml'));
const records = banFiles.map((f) => ({ file: f, rec: banRecordSchema.parse(parse(readFileSync(dataPath('src/data/bans', f), 'utf8'))) }));

describe('ban data', () => {
  test('there are regions to cover', () => {
    expect(regionIds.length).toBeGreaterThanOrEqual(20);
  });

  test.each(regionIds)('%s has at least one ban record', (id) => {
    expect(records.some(({ rec }) => rec.regionId === id), id).toBe(true);
  });

  test.each(banFiles)('%s: regionId is a known region', (file) => {
    const { rec } = records.find((r) => r.file === file)!;
    expect(regionIds, file).toContain(rec.regionId);
  });

  test.each(banFiles)('%s: every period has a sourceId pointing to an https source', (file) => {
    const { rec } = records.find((r) => r.file === file)!;
    const byId = new Map(rec.sources.map((s) => [s.id, s]));
    for (const [i, p] of rec.periods.entries()) {
      const src = byId.get(p.sourceId);
      expect(src, `${file} period ${i} source "${p.sourceId}"`).toBeDefined();
      expect(src?.url, `${file} period ${i}`).toMatch(/^https:\/\//);
    }
    for (const s of rec.sources) expect(s.url, `${file} source ${s.id}`).toMatch(/^https:\/\//);
  });
});
