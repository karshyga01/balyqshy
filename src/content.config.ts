import { existsSync, readdirSync } from 'node:fs';
import { defineCollection } from 'astro:content';
import { file, glob } from 'astro/loaders';
import {
  articleDataSchema,
  banRecordSchema,
  cityDataSchema,
  entryIdFromPath,
  fishDataSchema,
  placesFileSchema,
  regionDataSchema,
  shopsFileSchema,
  tackleSetSchema,
  waterbodyDataSchema,
} from './lib/schemas';
import { hasShopFiles, SHOPS_DIR } from './lib/shops/dir';
import { hasTackleFiles, TACKLE_DIR } from './lib/tackle/dir';

// Entry id = file name. (The default glob id would use `data.slug`, which here is an
// object per language and would collapse every entry to "[object Object]".)
const generateId = ({ entry }: { entry: string }) => entryIdFromPath(entry);

const regions = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/data/regions', generateId }),
  schema: regionDataSchema,
});

const cities = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/data/cities', generateId }),
  schema: cityDataSchema,
});

// Water body names, keyed by the ids in City.nearbyWaters.
const waterbodies = defineCollection({
  loader: file('./src/data/waterbodies.yaml'),
  schema: waterbodyDataSchema,
});

// Ban records. E2E runs (BALYQSHY_TEST=1) read fixtures instead of real data.
const bansDir = process.env.BALYQSHY_TEST === '1' ? './tests/fixtures/data/bans' : './src/data/bans';
const hasBanFiles = existsSync(bansDir) && readdirSync(bansDir).some((f) => f.endsWith('.yaml'));
const bans = defineCollection({
  // An empty directory makes the glob loader warn on every build; use a no-op loader instead.
  loader: hasBanFiles
    ? glob({ pattern: '*.yaml', base: bansDir, generateId })
    : { name: 'empty-bans', load: async ({ store }) => store.clear() },
  schema: banRecordSchema,
});

// Articles (Markdoc): <lang>/<slug>.mdoc, entry id "<lang>/<slug>" (checked by parseArticleId in
// src/lib/articles/load.ts). E2E runs read fixtures, like bans.
const articlesDir = process.env.BALYQSHY_TEST === '1' ? './tests/fixtures/data/articles' : './src/content/articles';
const articles = defineCollection({
  loader: glob({
    pattern: '*/*.mdoc',
    base: articlesDir,
    generateId: ({ entry }) => entry.replace(/\\/g, '/').replace(/\.mdoc$/, ''),
  }),
  schema: articleDataSchema,
});

// Fish reference (/ryby/): one file per species, entry id = file name = page slug in both languages.
const fish = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/data/fish', generateId }),
  schema: fishDataSchema,
});

// Places (/mesta/): one file per city, entry id = file name = city id. E2E runs read fixtures, like bans.
const placesDir = process.env.BALYQSHY_TEST === '1' ? './tests/fixtures/data/places' : './src/data/places';
const hasPlaceFiles = existsSync(placesDir) && readdirSync(placesDir).some((f) => f.endsWith('.yaml'));
const places = defineCollection({
  loader: hasPlaceFiles
    ? glob({ pattern: '*.yaml', base: placesDir, generateId })
    : { name: 'empty-places', load: async ({ store }) => store.clear() },
  schema: placesFileSchema,
});

// Tackle sets (/snasti/): one file per set, entry id = file name = page slug. E2E runs read fixtures, like places.
const tackle = defineCollection({
  loader: hasTackleFiles()
    ? glob({ pattern: '*.yaml', base: TACKLE_DIR, generateId })
    : { name: 'empty-tackle', load: async ({ store }) => store.clear() },
  schema: tackleSetSchema,
});

// Tackle and bait shops (block on /mesta/<city>/): one file per city, entry id = file name = city id. E2E runs
// read fixtures, like places. The site builds with no shops file at all.
const shops = defineCollection({
  loader: hasShopFiles()
    ? glob({ pattern: '*.yaml', base: SHOPS_DIR, generateId })
    : { name: 'empty-shops', load: async ({ store }) => store.clear() },
  schema: shopsFileSchema,
});

export const collections = { regions, cities, waterbodies, bans, articles, fish, places, tackle, shops };
