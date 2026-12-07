// The fish reference (src/data/fish) is owner-editable in the admin («Рыбы»), and every deploy runs `npm test`.
// So these checks catch only data that would break the site or mislead a reader (a missing water body, a
// protected fish with baits), never a wording or a count the owner may change. Field rules (12 months, 0–3,
// https sources, baits for active seasons) live in fishDataSchema and fail the build in Russian.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { parse } from 'yaml';
import { SEASONS } from '../../src/lib/fish/vocab';
import { entryIdFromPath, fishDataSchema, waterbodiesFileSchema } from '../../src/lib/schemas';
import type { Fish } from '../../src/lib/types';
import { dataPath } from './data-root';

const dir = dataPath('src/data/fish');
const fishes: Fish[] = readdirSync(dir)
  .filter((f) => f.endsWith('.yaml'))
  .map((f) => ({ id: entryIdFromPath(f), ...fishDataSchema.parse(parse(readFileSync(`${dir}/${f}`, 'utf8'))) }));
const waterbodies = waterbodiesFileSchema.parse(parse(readFileSync(dataPath('src/data/waterbodies.yaml'), 'utf8')));

// Guides link to /ryby/<slug>/, so these pages must exist (more fish may be added).
const REQUIRED = [
  'okun', 'shchuka', 'sudak', 'bersh', 'sazan', 'karas', 'leshch', 'plotva', 'vobla', 'yaz', 'zherekh', 'som',
  'nalim', 'tolstolobik', 'belyj-amur', 'forel', 'marinka', 'osetr',
];

describe('fish reference data', () => {
  test('every fish guides link to is present', () => {
    const ids = fishes.map((f) => f.id);
    for (const id of REQUIRED) expect(ids, id).toContain(id);
  });

  test('file names are page addresses (/^[a-z0-9-]+$/)', () => {
    for (const f of fishes) expect(f.id).toMatch(/^[a-z0-9-]+$/);
  });

  test('activity has 12 months, each 0–3', () => {
    for (const f of fishes) {
      expect(f.activity, f.id).toHaveLength(12);
      for (const v of f.activity) expect([0, 1, 2, 3], f.id).toContain(v);
    }
  });

  test('sources are https links', () => {
    for (const f of fishes) {
      expect(f.sources.length, f.id).toBeGreaterThan(0);
      for (const s of f.sources) expect(new URL(s.url).protocol, `${f.id}: ${s.url}`).toBe('https:');
    }
  });

  test('a protected fish has no baits, no activity and an explanation', () => {
    for (const f of fishes.filter((x) => x.protected)) {
      for (const s of SEASONS) expect(f.baits[s], `${f.id}.${s}`).toEqual([]);
      expect(f.activity.every((v) => v === 0), f.id).toBe(true);
      expect(f.protectedNote?.ru.trim(), f.id).toBeTruthy();
      expect(f.protectedNote?.kk.trim(), f.id).toBeTruthy();
    }
  });

  test('sturgeon is marked protected', () => {
    expect(fishes.find((f) => f.id === 'osetr')?.protected).toBe(true);
  });

  test('every water body id exists in waterbodies.yaml', () => {
    for (const f of fishes) for (const w of f.waterbodies) expect(Object.keys(waterbodies), `${f.id}: ${w}`).toContain(w);
  });

  test('names are unique per language (the index and the month lists would show duplicates)', () => {
    for (const lang of ['ru', 'kk'] as const) {
      const names = fishes.map((f) => f.name[lang].trim().toLowerCase());
      expect(new Set(names).size, lang).toBe(names.length);
    }
  });
});
