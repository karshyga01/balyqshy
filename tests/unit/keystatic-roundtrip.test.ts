// "Open in the admin and save without changes" must give back the same data.
//
// For every data file the admin edits (plus the e2e fixtures, which cover more optional fields) this
// replays what Keystatic does on save: read the YAML / frontmatter with js-yaml (as Keystatic does),
// parse each field into editor state, validate it, serialize it back and dump it with js-yaml's
// `dump` (Keystatic's writer). The result, read the way Astro reads content files, must equal the
// original data and still pass the Zod schema.
//
// The parse/serialize walk mirrors Keystatic's internal parseProps/serializeProps (not exported):
// objects reject unknown keys and drop undefined values, arrays map their items, form fields use their
// own parse/validate/serialize, the slug field becomes the file name, the content field (article
// body) is not part of the data. The Markdoc body itself can only be parsed and serialized by the
// browser editor (the Node build of the field has no serializer), so it is checked by hand in /keystatic.
import { readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { createReader } from '@keystatic/core/reader';
import { dump, load } from 'js-yaml';
import { parseDocument } from 'yaml';
import { describe, expect, it } from 'vitest';
import keystaticConfig from '../../keystatic.config';
import { articleDataSchema, banRecordSchema, cityDataSchema, regionDataSchema, waterbodiesFileSchema } from '../../src/lib/schemas';

type AnyField = Record<string, any>;

/** Astro's YAML reader for content files (@astrojs/internal-helpers/yaml). */
function astroYaml(source: string): unknown {
  const doc = parseDocument(source, { customTags: ['timestamp'], merge: true, schema: 'core' });
  if (doc.errors.length) throw doc.errors[0];
  return doc.toJS();
}

/** Keystatic's frontmatter split (required-files chunk of @keystatic/core). */
function splitFrontmatter(source: string): { frontmatter: string; body: string } {
  const m = /^---(?:\r?\n([^]*?))?\r?\n---\r?\n?/.exec(source);
  if (!m) throw new Error('no frontmatter');
  return { frontmatter: m[1] ?? '', body: source.slice(m[0].length) };
}

function editorParse(field: AnyField, raw: unknown, path: string, slug: { key?: string; value: string }): unknown {
  const value = raw === null ? undefined : raw;
  if (field.kind === 'object') {
    const obj = (value ?? {}) as Record<string, unknown>;
    if (typeof obj !== 'object' || Array.isArray(obj)) throw new Error(`${path}: must be an object`);
    for (const k of Object.keys(obj)) if (!(k in field.fields)) throw new Error(`${path}: key "${k}" is not in the admin schema`);
    return Object.fromEntries(
      Object.entries(field.fields as Record<string, AnyField>).map(([k, f]) => [k, editorParse(f, obj[k], `${path}.${k}`, { ...slug, key: path === '' ? slug.key : undefined })]),
    );
  }
  if (field.kind === 'array') {
    const arr = (value ?? []) as unknown[];
    if (!Array.isArray(arr)) throw new Error(`${path}: must be an array`);
    return arr.map((item, i) => editorParse(field.element, item, `${path}[${i}]`, { value: slug.value }));
  }
  if (field.formKind === 'content') return undefined;
  if (field.formKind === 'slug' && slug.key !== undefined && path === `.${slug.key}`) return field.parse(value, { slug: slug.value });
  const parsed = field.parse(value, undefined);
  field.validate(parsed, undefined);
  return parsed;
}

function editorSerialize(field: AnyField, state: unknown, path: string, slugKey: string | undefined): unknown {
  if (field.kind === 'object') {
    const entries = Object.entries(field.fields as Record<string, AnyField>).map(([k, f]) => [
      k,
      editorSerialize(f, (state as Record<string, unknown>)[k], `${path}.${k}`, path === '' ? slugKey : undefined),
    ]);
    return Object.fromEntries(entries.filter(([, v]) => v !== undefined));
  }
  if (field.kind === 'array') return (state as unknown[]).map((v, i) => editorSerialize(field.element, v, `${path}[${i}]`, undefined) ?? null);
  if (field.formKind === 'content') return undefined;
  if (slugKey !== undefined && path === `.${slugKey}`) return field.serializeWithSlug(state).value;
  return field.serialize(state).value;
}

function saveWithoutChanges(schema: Record<string, AnyField>, yamlText: string, slug: { key?: string; value: string }) {
  const root = { kind: 'object', fields: schema };
  const state = editorParse(root, load(yamlText), '', slug) as Record<string, unknown>;
  const written = dump(editorSerialize(root, state, '', slug.key));
  const fileName = slug.key ? schema[slug.key].serializeWithSlug(state[slug.key]).slug : undefined;
  return { written, fileName };
}

const yamlFiles = (dir: string) =>
  readdirSync(dir)
    .filter((f) => f.endsWith('.yaml'))
    .map((f) => join(dir, f));
const mdocFiles = (dir: string) =>
  readdirSync(dir)
    .filter((f) => f.endsWith('.mdoc'))
    .map((f) => join(dir, f));

const collections = keystaticConfig.collections as Record<string, AnyField>;

const yamlCases = [
  ...yamlFiles('src/data/bans').map((file) => ({ file, collection: 'bans', schema: banRecordSchema })),
  ...yamlFiles('tests/fixtures/data/bans').map((file) => ({ file, collection: 'bans', schema: banRecordSchema })),
  ...yamlFiles('src/data/cities').map((file) => ({ file, collection: 'cities', schema: cityDataSchema })),
  ...yamlFiles('src/data/regions').map((file) => ({ file, collection: 'regions', schema: regionDataSchema })),
];
const articleCases = [
  ...mdocFiles('src/content/articles/ru').map((file) => ({ file, collection: 'articlesRu' })),
  ...mdocFiles('tests/fixtures/data/articles/ru').map((file) => ({ file, collection: 'articlesRu' })),
  ...mdocFiles('tests/fixtures/data/articles/kk').map((file) => ({ file, collection: 'articlesKk' })),
];

describe('keystatic save without changes keeps the data', () => {
  it('covers real data of every collection', () => {
    expect(yamlCases.filter((c) => c.file.startsWith('src') && c.collection === 'bans')).toHaveLength(20);
    expect(yamlCases.filter((c) => c.collection === 'cities')).toHaveLength(20);
    expect(yamlCases.filter((c) => c.collection === 'regions')).toHaveLength(20);
    expect(articleCases.filter((c) => c.file.startsWith('src')).length).toBeGreaterThan(0);
  });

  it.each(yamlCases)('$file', ({ file, collection, schema }) => {
    const text = readFileSync(file, 'utf8');
    const c = collections[collection];
    const { written, fileName } = saveWithoutChanges(c.schema, text, { key: c.slugField, value: basename(file, '.yaml') });
    expect(fileName).toBe(basename(file, '.yaml'));
    const before = astroYaml(text);
    const after = astroYaml(written);
    expect(after).toEqual(before);
    expect(schema.safeParse(after).success).toBe(true);
  });

  it.each(articleCases)('$file (frontmatter)', ({ file, collection }) => {
    const { frontmatter } = splitFrontmatter(readFileSync(file, 'utf8'));
    const c = collections[collection];
    const { written, fileName } = saveWithoutChanges(c.schema, frontmatter, { key: c.slugField, value: basename(file, '.mdoc') });
    expect(fileName).toBe(basename(file, '.mdoc'));
    const before = astroYaml(frontmatter) as Record<string, unknown>;
    const after = astroYaml(written) as Record<string, unknown>;
    // The one known difference: Keystatic writes a list field even when it is empty, so a guide saved
    // without sources gains `sources: []`. Zod accepts it and ArticleLayout treats it as "no sources".
    if (before.sources === undefined) {
      expect(after.sources).toEqual([]);
      delete after.sources;
    }
    expect(after).toEqual(before);
    expect(articleDataSchema.safeParse(after).success).toBe(true);
  });

  it('src/data/waterbodies.yaml (singleton)', () => {
    const text = readFileSync('src/data/waterbodies.yaml', 'utf8');
    const { written } = saveWithoutChanges((keystaticConfig.singletons as Record<string, AnyField>).waterbodies.schema, text, {
      value: 'waterbodies',
    });
    const after = astroYaml(written);
    expect(after).toEqual(astroYaml(text));
    expect(Object.keys(after as object)).toEqual(Object.keys(astroYaml(text) as object));
    expect(waterbodiesFileSchema.safeParse(after).success).toBe(true);
  });

  it('dates stay quoted strings, never YAML timestamps', () => {
    const c = collections.bans;
    const { written } = saveWithoutChanges(c.schema, readFileSync('src/data/bans/abai-2026.yaml', 'utf8'), {
      key: c.slugField,
      value: 'abai-2026',
    });
    expect(written).toMatch(/^checkedAt: '\d{4}-\d{2}-\d{2}'$/m);
    expect(written).not.toMatch(/: \d{4}-\d{2}-\d{2}$/m);
  });
});

describe("keystatic's own reader accepts every existing file", () => {
  const reader = createReader(process.cwd(), keystaticConfig);
  it.each([
    ['bans', 20],
    ['cities', 20],
    ['regions', 20],
  ] as const)('%s', async (name, count) => {
    const entries = await reader.collections[name].all();
    expect(entries).toHaveLength(count);
  });

  it('articles and water bodies', async () => {
    const ru = await reader.collections.articlesRu.all();
    expect(ru.length).toBe(readdirSync('src/content/articles/ru').filter((f) => f.endsWith('.mdoc')).length);
    expect(await reader.collections.articlesKk.all()).toEqual([]);
    const wb = await reader.singletons.waterbodies.read();
    expect(wb).toEqual(astroYaml(readFileSync('src/data/waterbodies.yaml', 'utf8')));
  });
});
