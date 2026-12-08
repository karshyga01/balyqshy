// Every places file (src/data/places/<cityId>.yaml) against the schema and the other data. Research agents and the
// owner can run it alone:
//
//   npx vitest run tests/unit/places-data.test.ts
//
// A failure names the file, the place and the field, in Russian. Field rules (kinds, features, word counts, no
// prices or phones in texts, price and contacts only for paid places, https sources) live in placesFileSchema;
// references (city, fish, water body, coordinates near the city) in placeRefErrors. The places are owner-editable
// in the admin («Места»), so nothing here depends on how many places or files there are.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { parse } from 'yaml';
import { placeRefErrors } from '../../src/lib/places/view';
import { cityDataSchema, entryIdFromPath, fishDataSchema, placesFileSchema, waterbodiesFileSchema } from '../../src/lib/schemas';
import type { PlacesFile } from '../../src/lib/types';
import { dataPath } from './data-root';

const dir = dataPath('src/data/places');
const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.yaml')) : [];

const yamlIn = (sub: string) =>
  readdirSync(dataPath('src/data', sub))
    .filter((f) => f.endsWith('.yaml'))
    .map((f) => ({ id: entryIdFromPath(f), raw: parse(readFileSync(dataPath('src/data', sub, f), 'utf8')) as unknown }));
const cities = new Map(yamlIn('cities').map(({ id, raw }) => [id, cityDataSchema.parse(raw)]));
const fishes = yamlIn('fish').map(({ id, raw }) => ({ id, ...fishDataSchema.parse(raw) }));
const waterbodies = waterbodiesFileSchema.parse(parse(readFileSync(dataPath('src/data/waterbodies.yaml'), 'utf8')));
const refs = {
  cityIds: new Set(cities.keys()),
  fishIds: new Set(fishes.map((f) => f.id)),
  waterbodyIds: new Set(Object.keys(waterbodies)),
  protectedFishIds: new Set(fishes.filter((f) => f.protected).map((f) => f.id)),
  cities,
};

/** «places.1.description: описание места — от 60 до 200 слов (сейчас 41)» */
function issues(raw: unknown): string[] {
  const r = placesFileSchema.safeParse(raw);
  return r.success ? [] : r.error.issues.map((i) => `${i.path.join('.') || '(файл)'}: ${i.message}`);
}

describe('places data (src/data/places)', () => {
  test('file names are city ids (/^[a-z0-9-]+$/)', () => {
    for (const f of files) expect(entryIdFromPath(f), f).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  });

  test.each(files)('%s', (name) => {
    const raw = parse(readFileSync(`${dir}/${name}`, 'utf8')) as unknown;
    const schemaIssues = issues(raw);
    expect(schemaIssues, `${name}\n${schemaIssues.join('\n')}`).toEqual([]);
    const errors = placeRefErrors(entryIdFromPath(name), raw as PlacesFile, refs);
    expect(errors, errors.join('\n')).toEqual([]);
  });
});
