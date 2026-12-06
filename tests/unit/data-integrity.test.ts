// Regions, cities and water bodies (src/data) are reference data the owner can edit in the admin
// («Справочники»), and every deploy runs `npm test`. So these checks catch only data that would break the
// site (missing references, duplicate page addresses), never a wording or a count the owner may change.
// Field rules (lengths, coordinates, «в …») live in the Zod schemas and fail the build in Russian.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { parse } from 'yaml';
import { BASIN_IDS, cityDataSchema, entryIdFromPath, regionDataSchema, waterbodiesFileSchema } from '../../src/lib/schemas';
import type { City, L10n, Region } from '../../src/lib/types';
import { dataPath } from './data-root';

function readDir(dir: string): { id: string; raw: unknown }[] {
  return readdirSync(dataPath('src/data', dir))
    .filter((f) => f.endsWith('.yaml'))
    .map((f) => ({ id: entryIdFromPath(f), raw: parse(readFileSync(dataPath('src/data', dir, f), 'utf8')) as unknown }));
}

const regions: Region[] = readDir('regions').map(({ id, raw }) => ({ id, ...regionDataSchema.parse(raw) }));
const cities: City[] = readDir('cities').map(({ id, raw }) => ({ id, ...cityDataSchema.parse(raw) }));
const waterbodies = waterbodiesFileSchema.parse(parse(readFileSync(dataPath('src/data/waterbodies.yaml'), 'utf8')));

const REGION_IDS = [
  'abai', 'akmola', 'aktobe', 'almaty-obl', 'atyrau', 'vko', 'zhambyl', 'zhetisu', 'zko', 'karaganda',
  'kostanay', 'kyzylorda', 'mangystau', 'pavlodar', 'sko', 'turkistan', 'ulytau', 'astana', 'almaty', 'shymkent',
];

// city id -> region id (city = administrative centre of the region)
const CITY_REGION: Record<string, string> = {
  semey: 'abai', kokshetau: 'akmola', aktobe: 'aktobe', konaev: 'almaty-obl', atyrau: 'atyrau', oskemen: 'vko',
  taraz: 'zhambyl', taldykorgan: 'zhetisu', oral: 'zko', karaganda: 'karaganda', kostanay: 'kostanay',
  kyzylorda: 'kyzylorda', aktau: 'mangystau', pavlodar: 'pavlodar', petropavl: 'sko', turkistan: 'turkistan',
  zhezkazgan: 'ulytau', astana: 'astana', almaty: 'almaty', shymkent: 'shymkent',
};

const SLUG = /^[a-z0-9-]+$/;

describe('reference data', () => {
  test('every region and regional centre from the plan is present (more may be added)', () => {
    const regionIds = regions.map((r) => r.id);
    const cityIds = cities.map((c) => c.id);
    for (const id of REGION_IDS) expect(regionIds, id).toContain(id);
    for (const id of Object.keys(CITY_REGION)) expect(cityIds, id).toContain(id);
  });

  test('every city.regionId exists', () => {
    const ids = new Set(regions.map((r) => r.id));
    for (const c of cities) expect(ids.has(c.regionId), c.id).toBe(true);
  });

  test('each regional centre belongs to its region', () => {
    for (const c of cities) if (CITY_REGION[c.id]) expect(c.regionId, c.id).toBe(CITY_REGION[c.id]);
  });

  test('coords inside KZ bbox lat 40.5..55.5, lon 46.5..87.5', () => {
    for (const c of cities) {
      expect(c.lat, c.id).toBeGreaterThanOrEqual(40.5);
      expect(c.lat, c.id).toBeLessThanOrEqual(55.5);
      expect(c.lon, c.id).toBeGreaterThanOrEqual(46.5);
      expect(c.lon, c.id).toBeLessThanOrEqual(87.5);
    }
  });

  test('slugs unique per language and match /^[a-z0-9-]+$/ (two pages cannot share an address)', () => {
    for (const [name, items] of [['regions', regions], ['cities', cities]] as const) {
      for (const lang of ['ru', 'kk'] as const) {
        const slugs = items.map((i) => i.slug[lang]);
        for (const s of slugs) expect(s, `${name}.${lang}`).toMatch(SLUG);
        expect(new Set(slugs).size, `${name}.${lang} unique`).toBe(slugs.length);
      }
    }
  });

  test('every L10n field has non-empty ru and kk', () => {
    const fields: [string, L10n][] = [
      ...regions.flatMap((r) => [[`${r.id}.slug`, r.slug], [`${r.id}.name`, r.name], [`${r.id}.nameIn`, r.nameIn]] as [string, L10n][]),
      ...cities.flatMap((c) => [[`${c.id}.slug`, c.slug], [`${c.id}.name`, c.name], [`${c.id}.nameIn`, c.nameIn], [`${c.id}.description`, c.description]] as [string, L10n][]),
    ];
    for (const [where, v] of fields) {
      expect(v.ru.trim(), where).not.toBe('');
      expect(v.kk.trim(), where).not.toBe('');
    }
  });

  test('regions have known basins; cities have nearby waters', () => {
    for (const r of regions) {
      expect(r.basins.length, r.id).toBeGreaterThan(0);
      for (const b of r.basins) expect(BASIN_IDS as readonly string[], r.id).toContain(b);
    }
    for (const c of cities) {
      expect(c.nearbyWaters.length, c.id).toBeGreaterThan(0);
      for (const w of c.nearbyWaters) expect(w, c.id).toMatch(SLUG);
    }
  });

  test('every nearby water has a ru and kk name', () => {
    // A water body no city lists any more is fine (the owner edits the lists); a listed one must exist.
    for (const c of cities) {
      for (const w of c.nearbyWaters) expect(waterbodies[w], `${c.id}: ${w}`).toBeDefined();
    }
  });
});

describe('schemas', () => {
  test('entry id is the file name without extension', () => {
    expect(entryIdFromPath('almaty-obl.yaml')).toBe('almaty-obl');
    expect(entryIdFromPath('karaganda.yml')).toBe('karaganda');
    expect(entryIdFromPath('nested/dir/vko.yaml')).toBe('vko');
  });

  test('region schema rejects unknown basin and extra keys', () => {
    const ok = {
      slug: { ru: 'a', kk: 'a' },
      name: { ru: 'А', kk: 'А' },
      nameIn: { ru: 'в А', kk: 'А-да' },
      basins: ['esil'],
    };
    expect(regionDataSchema.safeParse(ok).success).toBe(true);
    expect(regionDataSchema.safeParse({ ...ok, basins: ['volga'] }).success).toBe(false);
    expect(regionDataSchema.safeParse({ ...ok, extra: 1 }).success).toBe(false);
    expect(regionDataSchema.safeParse({ ...ok, slug: { ru: 'Bad Slug', kk: 'a' } }).success).toBe(false);
    expect(regionDataSchema.safeParse({ ...ok, name: { ru: '', kk: 'А' } }).success).toBe(false);
  });

  test('nameIn.ru is a «в …» phrase (headings add no preposition); kk is free text', () => {
    const ok = { slug: { ru: 'a', kk: 'a' }, name: { ru: 'А', kk: 'А' }, nameIn: { ru: 'в А', kk: 'А-да' }, basins: ['esil'] };
    for (const ru of ['в Караганде', 'во Владимире', 'в области Улытау']) {
      expect(regionDataSchema.safeParse({ ...ok, nameIn: { ru, kk: 'Қарағандыда' } }).success, ru).toBe(true);
    }
    const bad = regionDataSchema.safeParse({ ...ok, nameIn: { ru: 'Караганде', kk: 'Қарағандыда' } });
    expect(bad.success).toBe(false);
    expect(bad.error?.issues[0].message).toMatch(/начинаться с «в »/);
  });

  test('city schema rejects coordinates outside Kazakhstan and short descriptions', () => {
    const text = 'x'.repeat(300);
    const ok = {
      slug: { ru: 'a', kk: 'a' },
      name: { ru: 'А', kk: 'А' },
      nameIn: { ru: 'в А', kk: 'А-да' },
      regionId: 'karaganda',
      lat: 49.8047,
      lon: 73.1094,
      description: { ru: text, kk: text },
      nearbyWaters: ['nura'],
    };
    expect(cityDataSchema.safeParse(ok).success).toBe(true);
    expect(cityDataSchema.safeParse({ ...ok, lat: 60 }).success).toBe(false);
    expect(cityDataSchema.safeParse({ ...ok, lon: 30 }).success).toBe(false);
    expect(cityDataSchema.safeParse({ ...ok, description: { ru: 'коротко', kk: text } }).success).toBe(false);
    expect(cityDataSchema.safeParse({ ...ok, nearbyWaters: [] }).success).toBe(false);
    const { nameIn: _nameIn, ...noNameIn } = ok;
    expect(cityDataSchema.safeParse(noNameIn).success).toBe(false);
    expect(cityDataSchema.safeParse({ ...ok, nameIn: { ru: 'в А' } }).success).toBe(false);
  });
});
