// Zod schemas for all YAML reference data.
// Imported by src/content.config.ts (build-time validation) and by unit tests
// (Vitest cannot import `astro:content`, so nothing here may depend on it).
import { z } from 'astro/zod';
import type { City, Region } from './types';

/** Official fisheries basins of Kazakhstan, stored as stable latin ids. */
export const BASIN_IDS = [
  'aral-syrdarya', // Арало-Сырдарьинский
  'balkash-alakol', // Балкаш-Алакольский
  'zaisan-ertis', // Зайсан-Ертисский
  'esil', // Есильский
  'nura-sarysu', // Нура-Сарысуский
  'tobyl-torgai', // Тобыл-Торгайский
  'zhaiyk-caspian', // Жайык-Каспийский
  'shu-talas', // Шу-Таласский
] as const;
export type BasinId = (typeof BASIN_IDS)[number];

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Content-collection entry id: file name without directory and extension. */
export function entryIdFromPath(entry: string): string {
  const file = entry.split(/[\\/]/).pop() ?? entry;
  return file.replace(/\.ya?ml$/i, '');
}

const text = z.string().trim().min(1);
const slug = z.string().regex(SLUG_RE, 'slug: lowercase latin letters, digits and single hyphens');
const l10n = z.strictObject({ ru: text, kk: text });
const l10nSlug = z.strictObject({ ru: slug, kk: slug });

/** Minimum length of a city description in each language (anti thin content). */
export const MIN_CITY_DESCRIPTION = 300;
const description = z.string().trim().min(MIN_CITY_DESCRIPTION);

/** Region YAML (without `id`, which comes from the file name). */
export const regionDataSchema = z.strictObject({
  slug: l10nSlug,
  name: l10n,
  nameIn: l10n,
  basins: z.array(z.enum(BASIN_IDS)).min(1),
});

/** City YAML (without `id`). Coordinates must fall inside Kazakhstan's bounding box. */
export const cityDataSchema = z.strictObject({
  slug: l10nSlug,
  name: l10n,
  regionId: slug,
  lat: z.number().min(40.5).max(55.5),
  lon: z.number().min(46.5).max(87.5),
  description: z.strictObject({ ru: description, kk: description }),
  nearbyWaters: z.array(slug).min(1),
});

export type RegionData = z.infer<typeof regionDataSchema>;
export type CityData = z.infer<typeof cityDataSchema>;

// Compile-time guarantee that the schemas and the shared interfaces stay in sync.
// (Region.basins is the wider string[]; the schema narrows it to BasinId[].)
type Assignable<A, B> = [A] extends [B] ? true : false;
type Exact<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
type WithId<T> = { id: string } & T;
const regionFits: Assignable<WithId<RegionData>, Region> = true;
const regionKeys: Exact<keyof WithId<RegionData>, keyof Region> = true;
const cityMatches: Exact<WithId<CityData>, City> = true;
void [regionFits, regionKeys, cityMatches];
