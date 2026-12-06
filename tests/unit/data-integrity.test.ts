import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { parse } from 'yaml';
import { BASIN_IDS, cityDataSchema, entryIdFromPath, regionDataSchema, waterbodiesFileSchema } from '../../src/lib/schemas';
import type { City, L10n, Region } from '../../src/lib/types';

const DATA = join(import.meta.dirname, '../../src/data');

function readDir(dir: string): { id: string; raw: unknown }[] {
  return readdirSync(join(DATA, dir))
    .filter((f) => f.endsWith('.yaml'))
    .map((f) => ({ id: entryIdFromPath(f), raw: parse(readFileSync(join(DATA, dir, f), 'utf8')) as unknown }));
}

const regions: Region[] = readDir('regions').map(({ id, raw }) => ({ id, ...regionDataSchema.parse(raw) }));
const cities: City[] = readDir('cities').map(({ id, raw }) => ({ id, ...cityDataSchema.parse(raw) }));
const waterbodies = waterbodiesFileSchema.parse(parse(readFileSync(join(DATA, 'waterbodies.yaml'), 'utf8')));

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
  test('20 regions, 20 cities', () => {
    expect(regions).toHaveLength(20);
    expect(cities).toHaveLength(20);
    expect(regions.map((r) => r.id).sort()).toEqual([...REGION_IDS].sort());
    expect(cities.map((c) => c.id).sort()).toEqual(Object.keys(CITY_REGION).sort());
  });

  test('every city.regionId exists', () => {
    const ids = new Set(regions.map((r) => r.id));
    for (const c of cities) expect(ids.has(c.regionId), c.id).toBe(true);
  });

  test('each city is the centre of the region from the plan', () => {
    for (const c of cities) expect(c.regionId, c.id).toBe(CITY_REGION[c.id]);
  });

  test('fixed slugs from the plan', () => {
    const byId = new Map(regions.map((r) => [r.id, r]));
    expect(byId.get('abai')?.slug.ru).toBe('abaiskaya-oblast');
    expect(byId.get('karaganda')?.slug).toEqual({ ru: 'karagandinskaya-oblast', kk: 'qaragandy-oblysy' });
    expect(byId.get('karaganda')?.nameIn).toEqual({ ru: 'в Карагандинской области', kk: 'Қарағанды облысында' });
    expect(byId.get('astana')?.nameIn).toEqual({ ru: 'в Астане', kk: 'Астанада' });
    expect(cities.find((c) => c.id === 'karaganda')?.slug.kk).toBe('qaragandy');
  });

  test('coords inside KZ bbox lat 40.5..55.5, lon 46.5..87.5', () => {
    for (const c of cities) {
      expect(c.lat, c.id).toBeGreaterThanOrEqual(40.5);
      expect(c.lat, c.id).toBeLessThanOrEqual(55.5);
      expect(c.lon, c.id).toBeGreaterThanOrEqual(46.5);
      expect(c.lon, c.id).toBeLessThanOrEqual(87.5);
    }
  });

  test('city coordinates are distinct', () => {
    const keys = cities.map((c) => `${c.lat.toFixed(2)},${c.lon.toFixed(2)}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  test('slugs unique per language and match /^[a-z0-9-]+$/', () => {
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

  test('city.description.ru length >= 300 chars (anti-thin-content)', () => {
    for (const c of cities) {
      expect(c.description.ru.length, c.id).toBeGreaterThanOrEqual(300);
      expect(c.description.kk.length, c.id).toBeGreaterThanOrEqual(300);
    }
  });

  test('city descriptions are unique', () => {
    for (const lang of ['ru', 'kk'] as const) {
      const texts = cities.map((c) => c.description[lang]);
      expect(new Set(texts).size).toBe(texts.length);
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

  test('every city has nameIn: ru locative phrase «в …», kk locative', () => {
    for (const c of cities) {
      // The heading template supplies no preposition: «Прогноз клёва {where} на 5 дней».
      expect(c.nameIn.ru, c.id).toMatch(/^во? [А-ЯЁ][А-ЯЁа-яё-]+$/);
      expect(c.nameIn.kk, c.id).toMatch(/^\p{Lu}\p{Ll}+(?:да|де|та|те)$/u);
    }
    expect(cities.find((c) => c.id === 'karaganda')?.nameIn).toEqual({ ru: 'в Караганде', kk: 'Қарағандыда' });
    // A city that is its own region reads the same in both places.
    for (const id of ['astana', 'almaty', 'shymkent']) {
      expect(cities.find((c) => c.id === id)?.nameIn, id).toEqual(regions.find((r) => r.id === id)?.nameIn);
    }
  });

  test('every nearby water has a ru and kk name', () => {
    for (const c of cities) {
      for (const w of c.nearbyWaters) expect(waterbodies[w], `${c.id}: ${w}`).toBeDefined();
    }
    const used = new Set(cities.flatMap((c) => c.nearbyWaters));
    for (const id of Object.keys(waterbodies)) expect(used.has(id), `unused waterbody ${id}`).toBe(true);
  });

  test('kk names use Kazakh-specific letters where the ru name differs', () => {
    // sanity check that kk fields are not accidental copies of ru for regions
    for (const r of regions.filter((r) => !['astana', 'almaty', 'shymkent'].includes(r.id))) {
      expect(r.name.kk, r.id).not.toBe(r.name.ru);
      expect(r.nameIn.kk, r.id).not.toBe(r.nameIn.ru);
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
