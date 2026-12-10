// Keystatic rewrites a whole file from its own schema when the owner saves, so a field the admin
// does not know would be silently dropped. These tests keep every admin collection in lock-step
// with the Zod schema that validates the same files at build time: same keys at every level
// (objects, arrays, objects inside arrays), same enum values, and optional keys omitted when empty.
import { readFileSync } from 'node:fs';
import { parse as parseYaml } from 'yaml';
import { describe, expect, it } from 'vitest';
import keystaticConfig from '../../keystatic.config';
import { readdirSync } from 'node:fs';
import { BAIT_IDS, FISH_GROUPS } from '../../src/lib/fish/vocab';
import { PLACE_FEATURES, PLACE_KINDS, PLACE_VERIFICATION } from '../../src/lib/places/vocab';
import { SHOP_SELLS } from '../../src/lib/shops/vocab';
import { TACKLE_LEVELS, TACKLE_VERIFICATION } from '../../src/lib/tackle/vocab';
import {
  articleDataSchema,
  banRecordSchema,
  BASIN_IDS,
  cityDataSchema,
  fishDataSchema,
  placesFileSchema,
  regionDataSchema,
  shopsFileSchema,
  tackleSetSchema,
  waterbodyDataSchema,
} from '../../src/lib/schemas';

type Shape = 'leaf' | { object: Record<string, Shape> } | { array: Shape };
type AnyField = Record<string, any>;

/** Stored shape of a Zod schema: objects and arrays all the way down, everything else a leaf. */
function zodShape(schema: unknown): Shape {
  const def = (schema as { _zod: { def: Record<string, any> } })._zod.def;
  switch (def.type) {
    case 'optional':
    case 'nullable':
    case 'default':
      return zodShape(def.innerType);
    case 'pipe': // z.preprocess(fn, schema) is a pipe whose output side is the stored schema
      return zodShape(def.out);
    case 'object':
      return { object: Object.fromEntries(Object.entries(def.shape).map(([k, v]) => [k, zodShape(v)])) };
    case 'array':
      return { array: zodShape(def.element) };
    default:
      return 'leaf';
  }
}

/**
 * Stored shape of a Keystatic field. Form fields that store an object or a list (two-language text,
 * multiselect…) declare it in `storedShape` (see src/keystatic/fields.ts); plain form fields are leaves.
 */
function keystaticShape(field: AnyField): Shape {
  if (field.kind === 'object') {
    return { object: Object.fromEntries(Object.entries(field.fields).map(([k, v]) => [k, keystaticShape(v as AnyField)])) };
  }
  if (field.kind === 'array') return { array: keystaticShape(field.element) };
  if (field.kind === 'form') return (field.storedShape as Shape | undefined) ?? 'leaf';
  throw new Error(`unexpected Keystatic field kind ${field.kind}`);
}

const collections = (keystaticConfig.collections ?? {}) as Record<string, AnyField>;
const singletons = (keystaticConfig.singletons ?? {}) as Record<string, AnyField>;

/** Keystatic schema of a collection without the fields that do not live in the YAML / frontmatter. */
function storedFields(name: string): Record<string, AnyField> {
  const c = collections[name];
  expect(c, `collection ${name}`).toBeDefined();
  const contentField = typeof c.format === 'object' ? c.format.contentField : undefined;
  return Object.fromEntries(
    Object.entries(c.schema as Record<string, AnyField>).filter(([k]) => k !== c.slugField && k !== contentField),
  );
}

const pairs = [
  { name: 'bans', schema: banRecordSchema, path: 'src/data/bans/*', label: 'Запреты' },
  { name: 'cities', schema: cityDataSchema, path: 'src/data/cities/*', label: 'Города' },
  { name: 'regions', schema: regionDataSchema, path: 'src/data/regions/*', label: 'Области' },
  { name: 'fish', schema: fishDataSchema, path: 'src/data/fish/*', label: 'Рыбы' },
  { name: 'places', schema: placesFileSchema, path: 'src/data/places/*', label: 'Места' },
  { name: 'shops', schema: shopsFileSchema, path: 'src/data/shops/*', label: 'Магазины' },
  { name: 'tackle', schema: tackleSetSchema, path: 'src/data/tackle/*', label: 'Снасти' },
  { name: 'articlesRu', schema: articleDataSchema, path: 'src/content/articles/ru/*', label: 'Статьи RU' },
  { name: 'articlesKk', schema: articleDataSchema, path: 'src/content/articles/kk/*', label: 'Статьи KZ' },
] as const;

describe('keystatic ↔ zod parity', () => {
  it.each(pairs)('$name has the owner-facing label and the data path', ({ name, path, label }) => {
    expect(collections[name].label).toBe(label);
    expect(collections[name].path).toBe(path);
  });

  it.each(pairs)('$name stores exactly the Zod fields, nested included', ({ name, schema }) => {
    const fields = storedFields(name);
    expect(Object.keys(fields).sort()).toEqual(Object.keys(schema.shape).sort());
    expect(keystaticShape({ kind: 'object', fields })).toEqual(zodShape(schema));
  });

  it.each(pairs)('$name file-name field is not a data key', ({ name, schema }) => {
    const { slugField } = collections[name];
    expect(Object.keys(collections[name].schema)).toContain(slugField);
    expect(Object.keys(schema.shape)).not.toContain(slugField);
  });

  it('articles keep their body in the .mdoc content field', () => {
    for (const name of ['articlesRu', 'articlesKk']) {
      const c = collections[name];
      expect(c.format).toEqual({ contentField: 'content' });
      expect(c.schema.content.formKind).toBe('content');
      expect(c.schema.content.contentExtension).toBe('.mdoc');
    }
  });

  it('every water body in waterbodies.yaml is in the «Водоёмы» singleton with the Zod fields', () => {
    const wb = singletons.waterbodies;
    expect(wb.label).toBe('Водоёмы');
    expect(wb.path).toBe('src/data/waterbodies');
    const ids = Object.keys(parseYaml(readFileSync('src/data/waterbodies.yaml', 'utf8')) as object);
    expect(Object.keys(wb.schema)).toEqual(ids);
    for (const id of ids) expect(keystaticShape(wb.schema[id]), id).toEqual(zodShape(waterbodyDataSchema));
  });

  it('select options equal the Zod enum values', () => {
    const optionValues = (f: AnyField) => (f.options as { value: string }[]).map((o) => o.value).filter((v) => v !== '');
    const enumValues = (s: unknown) => {
      let def = (s as { _zod: { def: Record<string, any> } })._zod.def;
      while (def.type === 'optional') def = def.innerType._zod.def;
      return Object.values(def.entries as Record<string, string>);
    };
    const ban = collections.bans.schema;
    expect(optionValues(ban.verification)).toEqual(enumValues(banRecordSchema.shape.verification));
    const periodShape = (banRecordSchema.shape.periods as unknown as { element: { shape: Record<string, unknown> } }).element.shape;
    expect(optionValues(ban.periods.element.fields.scope)).toEqual(enumValues(periodShape.scope));
    expect(optionValues(collections.regions.schema.basins)).toEqual([...BASIN_IDS]);
    const fish = collections.fish.schema;
    expect(optionValues(fish.group)).toEqual([...FISH_GROUPS]);
    expect(optionValues(fish.basins)).toEqual([...BASIN_IDS]);
    for (const season of ['winter', 'spring', 'summer', 'autumn']) {
      expect(optionValues(fish.baits.fields[season]), season).toEqual([...BAIT_IDS]);
    }
    const waterIds = Object.keys(parseYaml(readFileSync('src/data/waterbodies.yaml', 'utf8')) as object);
    expect(optionValues(fish.waterbodies)).toEqual(waterIds);
    const place = collections.places.schema.places.element.fields;
    expect(optionValues(place.kind)).toEqual([...PLACE_KINDS]);
    expect(optionValues(place.features)).toEqual([...PLACE_FEATURES]);
    expect(optionValues(place.verification)).toEqual([...PLACE_VERIFICATION]);
    expect(optionValues(place.waterbody)).toEqual(waterIds);
    const fishIds = readdirSync('src/data/fish').filter((f) => f.endsWith('.yaml')).map((f) => f.replace(/\.yaml$/, ''));
    expect(optionValues(place.fish).sort()).toEqual(fishIds.sort());
    expect(optionValues(collections.shops.schema.shops.element.fields.sells)).toEqual([...SHOP_SELLS]);
    const tackle = collections.tackle.schema;
    const option = tackle.items.element.fields.options.element.fields;
    expect(optionValues(option.level)).toEqual([...TACKLE_LEVELS]);
    expect(optionValues(option.verification)).toEqual([...TACKLE_VERIFICATION]);
    const guideIds = readdirSync('src/content/articles/ru')
      .filter((f) => f.endsWith('.mdoc') && /^section: gaidy$/m.test(readFileSync(`src/content/articles/ru/${f}`, 'utf8')))
      .map((f) => f.replace(/\.mdoc$/, ''));
    expect(optionValues(tackle.guides).sort()).toEqual(guideIds.sort());
    expect(guideIds).toContain('spinning-dlya-novichka');
    for (const name of ['articlesRu', 'articlesKk']) {
      const a = collections[name].schema;
      expect(optionValues(a.section)).toEqual(enumValues(articleDataSchema.shape.section));
      expect(optionValues(a.status)).toEqual(enumValues(articleDataSchema.shape.status));
      expect(optionValues(a.level)).toEqual(enumValues(articleDataSchema.shape.level));
    }
  });

  it('optional Zod keys are left out of the file when empty (never written as "" or {})', () => {
    const omitted = (f: AnyField) => f.serialize(f.defaultValue()).value;
    const ban = collections.bans.schema;
    expect(omitted(ban.fines)).toBeUndefined();
    expect(omitted(ban.notes)).toBeUndefined();
    expect(omitted(ban.periods.element.fields.allowed)).toBeUndefined();
    for (const name of ['articlesRu', 'articlesKk']) {
      const a = collections[name].schema;
      expect(omitted(a.level)).toBeUndefined();
      expect(omitted(a.regions)).toBeUndefined();
      expect(omitted(a.sources.element.fields.official)).toBeUndefined();
    }
    const fish = collections.fish.schema;
    expect(omitted(fish.protectedNote)).toBeUndefined();
    expect(omitted(fish.caution)).toBeUndefined();
    expect(omitted(fish.description.fields.kk)).toBeUndefined();
    expect(omitted(collections.places.schema.intro.fields.kk)).toBeUndefined();
    const place = collections.places.schema.places.element.fields;
    for (const key of ['waterbody', 'lat', 'lon', 'caution', 'price', 'contacts']) expect(omitted(place[key]), key).toBeUndefined();
    expect(omitted(place.name.fields.kk)).toBeUndefined();
    const shop = collections.shops.schema.shops.element.fields;
    expect(omitted(shop.note)).toBeUndefined();
    expect(omitted(shop.links.fields.instagram)).toBeUndefined();
    expect(omitted(shop.links.fields.site)).toBeUndefined();
    const tackle = collections.tackle.schema;
    expect(omitted(tackle.intro.fields.kk)).toBeUndefined();
    expect(omitted(tackle.items.element.fields.mistakes)).toBeUndefined();
    expect(omitted(tackle.items.element.fields.options.element.fields.price)).toBeUndefined();
    // Contacts keep only the filled keys.
    expect(place.contacts.serialize({ phone: '+7 701 234 56 78', whatsapp: '', instagram: ' ', website: '' }).value).toEqual({
      phone: '+7 701 234 56 78',
    });
  });
});
