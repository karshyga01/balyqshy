// Tackle and bait shops (src/data/shops/<city>.yaml, spec 2026-12-10) against the schema and the other data.
// Research agents and the owner can run it alone:
//
//   npx vitest run tests/unit/shops-data.test.ts
//
// A failure names the file, the shop and the field, in Russian. Field rules (https links, 2GIS and Instagram hosts,
// no phones or prices in texts, note length, unique ids) live in shopsFileSchema; the city (exists, has a places
// page) in shopRefErrors. Shops are owner-editable in the admin («Магазины»), so nothing here depends on how many
// shops or files there are; the site builds with none.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { parse } from 'yaml';
import { hasPage } from '../../src/lib/places/view';
import { entryIdFromPath, placesFileSchema, shopsFileSchema } from '../../src/lib/schemas';
import { sellsLabels, shopLinks, shopRefErrors, type ShopRefs } from '../../src/lib/shops/view';
import { dataPath } from './data-root';

const ROOT = join(import.meta.dirname, '../..');
const yamlFiles = (dir: string) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.yaml')) : []);
const read = (dir: string, f: string) => parse(readFileSync(join(dir, f), 'utf8')) as unknown;

/** Cities and the cities with a places page, from a data root (real data or the e2e fixtures). */
function refsFrom(placesDir: string): ShopRefs {
  const cityIds = new Set(yamlFiles(dataPath('src/data/cities')).map(entryIdFromPath));
  const pageCityIds = new Set(
    yamlFiles(placesDir)
      .map((f) => placesFileSchema.parse(read(placesDir, f)))
      .filter((p) => hasPage(p))
      .map((p) => p.cityId),
  );
  return { cityIds, pageCityIds };
}

/** «shops.0.links.twogis: ссылка на карточку …» */
function issues(raw: unknown): string[] {
  const r = shopsFileSchema.safeParse(raw);
  return r.success ? [] : r.error.issues.map((i) => `${i.path.join('.') || '(файл)'}: ${i.message}`);
}

function check(dir: string, name: string, refs: ShopRefs): string[] {
  const raw = read(dir, name);
  const schemaIssues = issues(raw);
  if (schemaIssues.length) return schemaIssues;
  return shopRefErrors(entryIdFromPath(name), raw as { city: string }, refs);
}

describe('shops data (src/data/shops)', () => {
  const dir = dataPath('src/data/shops');
  const files = yamlFiles(dir);
  const refs = refsFrom(dataPath('src/data/places'));

  test('file names are city ids (/^[a-z0-9-]+$/)', () => {
    for (const f of files) expect(entryIdFromPath(f), f).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  });

  test.runIf(files.length > 0).each(files)('%s', (name) => {
    const problems = check(dir, name, refs);
    expect(problems, `${name}\n${problems.join('\n')}`).toEqual([]);
  });
});

describe('shops fixture of the e2e build (tests/fixtures/data/shops)', () => {
  const dir = join(ROOT, 'tests/fixtures/data/shops');
  const refs = refsFrom(join(ROOT, 'tests/fixtures/data/places'));
  test.each(yamlFiles(dir))('%s', (name) => {
    const problems = check(dir, name, refs);
    expect(problems, problems.join('\n')).toEqual([]);
  });
});

describe('shopsFileSchema', () => {
  const shop = (over: Record<string, unknown> = {}) => ({
    id: 'rybolov',
    name: 'Рыболов',
    address: 'ул. Абая, 12',
    sells: ['snasti', 'nazhivka'],
    links: { twogis: 'https://2gis.kz/astana/firm/70000001012345678' },
    checkedAt: '2026-12-10',
    sources: [{ title: 'Instagram магазина', url: 'https://www.instagram.com/rybolov/' }],
    ...over,
  });
  const file = (...shops: unknown[]) => ({ city: 'astana', shops });

  test('a valid file passes, with or without the optional fields', () => {
    expect(issues(file(shop()))).toEqual([]);
    expect(
      issues(
        file(
          shop({
            links: {
              twogis: 'https://2gis.ru/astana/firm/70000001012345678',
              instagram: 'https://instagram.com/rybolov/',
              site: 'https://rybolov.example.kz/',
            },
            note: 'Мотыль и опарыш круглый год, зимние удочки и палатки.',
          }),
        ),
      ),
    ).toEqual([]);
    expect(issues(file())).toEqual([]);
  });

  test.each(['ул. Абая, 12', 'мкр. Самал-2, д. 5', 'пр. Республики, 8/1, ТЦ «Арман», 2 этаж', 'ул. Жибек Жолы, 50, бутик 108'])(
    'a normal street address passes: %s',
    (address) => {
      expect(issues(file(shop({ address })))).toEqual([]);
    },
  );

  test.each([
    ['2GIS link over http', { links: { twogis: 'http://2gis.kz/astana/firm/1' } }, 'links.twogis'],
    ['2GIS short share link (go.2gis.com)', { links: { twogis: 'https://go.2gis.com/abc12' } }, 'links.twogis'],
    ['2GIS link to another site',{ links: { twogis: 'https://maps.example.com/firm/1' } }, 'links.twogis'],
    ['not a link at all', { links: { twogis: '2gis рядом с рынком' } }, 'links.twogis'],
    ['Instagram link to another site', { links: { twogis: 'https://2gis.kz/a/firm/1', instagram: 'https://example.com/rybolov' } }, 'links.instagram'],
    ['site over http', { links: { twogis: 'https://2gis.kz/a/firm/1', site: 'http://rybolov.kz' } }, 'links.site'],
    ['source over http', { sources: [{ title: 'Сайт', url: 'http://rybolov.kz' }] }, 'sources.0.url'],
  ])('bad URL: %s', (_name, over, path) => {
    expect(issues(file(shop(over))).join('\n')).toContain(`shops.0.${path}:`);
  });

  test.each([
    ['phone in the note', { note: 'Звоните +7 701 234 56 78, привезут мотыль.' }, 'note', 'телефон'],
    ['phone in the note, 8 (…) form', { note: 'Тел. 8 (7212) 41-23-45 и 8 701 234 56 78.' }, 'note', 'телефон'],
    ['price in the note', { note: 'Мотыль от 500 тг за коробок.' }, 'note', 'цена'],
    ['«лучший» in the note', { note: 'Лучший магазин в городе.' }, 'note', '«лучший»'],
    ['phone in the address', { address: 'ул. Абая, 12, +7 701 234 56 78' }, 'address', 'телефон'],
    ['phone in the name', { name: 'Рыболов 87012345678' }, 'name', 'телефон'],
    ['price in the name', { name: 'Всё по 1000 тенге' }, 'name', 'цена'],
  ])('%s is refused', (_name, over, path, what) => {
    const text = issues(file(shop(over))).join('\n');
    expect(text).toContain(`shops.0.${path}:`);
    expect(text).toContain(what);
  });

  test('a note longer than 40 words is refused', () => {
    const note = Array.from({ length: 41 }, () => 'слово').join(' ');
    expect(issues(file(shop({ note }))).join('\n')).toContain('не больше 40 слов (сейчас 41)');
  });

  test('duplicate shop id is refused', () => {
    expect(issues(file(shop(), shop({ name: 'Другой' }))).join('\n')).toContain('shops.1.id: код магазина «rybolov» повторяется');
  });

  test('what it sells: at least one, from the vocabulary, no repeats', () => {
    expect(issues(file(shop({ sells: [] }))).join('\n')).toContain('shops.0.sells:');
    expect(issues(file(shop({ sells: ['udochki'] }))).join('\n')).toContain('shops.0.sells.0:');
    expect(issues(file(shop({ sells: ['snasti', 'snasti'] }))).join('\n')).toContain('указана дважды');
  });

  test('at least one source; no unknown keys (e.g. a phone field)', () => {
    expect(issues(file(shop({ sources: [] }))).join('\n')).toContain('нужен хотя бы один источник');
    expect(issues(file(shop({ phone: '+7 701 234 56 78' }))).length).toBeGreaterThan(0);
  });
});

describe('shopRefErrors', () => {
  const refs: ShopRefs = { cityIds: new Set(['astana', 'karaganda', 'aktau']), pageCityIds: new Set(['astana', 'karaganda']) };

  test('a city with a places page passes', () => {
    expect(shopRefErrors('astana', { city: 'astana' }, refs)).toEqual([]);
  });

  test('unknown city', () => {
    expect(shopRefErrors('atlantis', { city: 'atlantis' }, refs)).toEqual(['src/data/shops/atlantis.yaml: города «atlantis» нет в src/data/cities']);
  });

  test('a city without a places page is an error', () => {
    expect(shopRefErrors('aktau', { city: 'aktau' }, refs).join('\n')).toContain('у города «aktau» нет страницы мест');
  });

  test('the file name must be the city id', () => {
    expect(shopRefErrors('karaganda', { city: 'astana' }, refs).join('\n')).toContain('не совпадает с именем файла');
  });
});

describe('shop labels and links', () => {
  const s = {
    sells: ['zimnee', 'snasti'] as ('snasti' | 'zimnee')[],
    links: { twogis: 'https://2gis.kz/a/firm/1', site: 'https://rybolov.kz/' },
  };
  test('sells labels in vocabulary order, in both languages', () => {
    expect(sellsLabels(s, 'ru')).toEqual(['снасти', 'зимнее']);
    expect(sellsLabels(s, 'kk')).toEqual(['құрал', 'қысқы']);
  });
  test('links: 2GIS first, then only the links the shop has', () => {
    expect(shopLinks(s, 'ru').map((l) => [l.key, l.text])).toEqual([
      ['twogis', '2ГИС'],
      ['site', 'Сайт'],
    ]);
  });
});
