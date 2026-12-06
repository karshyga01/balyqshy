// Zod schemas for all YAML reference data.
// Imported by src/content.config.ts (build-time validation) and by unit tests
// (Vitest cannot import `astro:content`, so nothing here may depend on it).
import { z } from 'astro/zod';
import type { ArticleMeta, BanRecord, City, Region, Waterbody } from './types';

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
/** «в Караганде» / «Қарағандыда»: page headings add no preposition («Прогноз клёва {where} на 5 дней»). */
const nameIn = z.strictObject({
  ru: text.regex(/^во? \S/, 'название «в …» по-русски должно начинаться с «в » или «во », например «в Караганде»'),
  kk: text,
});

/** Minimum length of a city description in each language (anti thin content). */
export const MIN_CITY_DESCRIPTION = 300;
const description = z.string().trim().min(MIN_CITY_DESCRIPTION);

/** Region YAML (without `id`, which comes from the file name). */
export const regionDataSchema = z.strictObject({
  slug: l10nSlug,
  name: l10n,
  nameIn,
  basins: z.array(z.enum(BASIN_IDS)).min(1),
});

/** City YAML (without `id`). Coordinates must fall inside Kazakhstan's bounding box. */
export const cityDataSchema = z.strictObject({
  slug: l10nSlug,
  name: l10n,
  nameIn,
  regionId: slug,
  lat: z.number().min(40.5).max(55.5),
  lon: z.number().min(46.5).max(87.5),
  description: z.strictObject({ ru: description, kk: description }),
  nearbyWaters: z.array(slug).min(1),
});

/** One water body (entry of src/data/waterbodies.yaml, keyed by the id used in `nearbyWaters`). */
export const waterbodyDataSchema = z.strictObject({ name: l10n });
/** The whole waterbodies.yaml file: id → water body (used by unit tests). */
export const waterbodiesFileSchema = z.record(slug, waterbodyDataSchema);

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'дата должна быть в виде ГГГГ-ММ-ДД')
  .refine((d) => {
    const t = new Date(`${d}T00:00:00Z`);
    return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === d;
  }, 'такой даты нет в календаре');
const httpsUrl = z
  .url()
  .refine((u) => u.startsWith('https://'), 'ссылка должна начинаться с https://');

const banSourceSchema = z.strictObject({ id: slug, title: text, url: httpsUrl, date: isoDate });
const banPeriodSchema = z.strictObject({
  from: isoDate,
  to: isoDate,
  scope: z.enum(['full', 'partial']),
  where: l10n,
  what: l10n,
  allowed: l10n.optional(),
  sourceId: slug,
});

/** Ban record YAML (entry id = file name; regionId is a cross-file ref checked in unit tests). */
export const banRecordSchema = z
  .strictObject({
    regionId: slug,
    year: z.number().int().min(2000).max(2100),
    verification: z.enum(['draft', 'verified']),
    periods: z.array(banPeriodSchema),
    sources: z.array(banSourceSchema),
    checkedAt: isoDate,
    fines: l10n.optional(),
    notes: l10n.optional(),
  })
  // Messages are in Russian: the owner reads them in a failed Deploy run after an admin save (docs/OPERATIONS.md).
  .superRefine((rec, ctx) => {
    const ids = new Set(rec.sources.map((s) => s.id));
    if (ids.size !== rec.sources.length) {
      ctx.addIssue({ code: 'custom', path: ['sources'], message: 'у двух источников одинаковый id' });
    }
    rec.periods.forEach((p, i) => {
      if (p.from > p.to) ctx.addIssue({ code: 'custom', path: ['periods', i, 'to'], message: 'дата начала периода («с») позже даты окончания («по»)' });
      if (!ids.has(p.sourceId)) {
        ctx.addIssue({ code: 'custom', path: ['periods', i, 'sourceId'], message: `источник «${p.sourceId}» не найден в списке источников этой записи` });
      }
      if (Number(p.from.slice(0, 4)) !== rec.year) {
        ctx.addIssue({ code: 'custom', path: ['periods', i, 'from'], message: 'период должен начинаться в году этой записи' });
      }
      if (Number(p.to.slice(0, 4)) > rec.year + 1) {
        ctx.addIssue({ code: 'custom', path: ['periods', i, 'to'], message: 'период должен заканчиваться не позже следующего года' });
      }
    });
    if (rec.verification === 'verified') {
      if (rec.periods.length === 0) {
        ctx.addIssue({ code: 'custom', path: ['periods'], message: 'запись с отметкой «Проверено владельцем: Да» должна содержать хотя бы один период' });
      }
      if (rec.sources.length === 0) {
        ctx.addIssue({ code: 'custom', path: ['sources'], message: 'запись с отметкой «Проверено владельцем: Да» должна содержать хотя бы один источник' });
      }
    }
  });

/**
 * Article frontmatter (src/content/articles/<lang>/<slug>.mdoc). Language and slug come from the path.
 * A YAML date written without quotes (e.g. by the admin) parses as a Date; it is turned back into YYYY-MM-DD.
 */
export const articleDataSchema = z
  .strictObject({
    title: text,
    description: text,
    section: z.enum(['pravila', 'gaidy']),
    level: z.enum(['novichok', 'lyubitel', 'fishki']).optional(),
    status: z.enum(['draft', 'published']),
    updatedAt: z.preprocess((v) => (v instanceof Date ? v.toISOString().slice(0, 10) : v), isoDate),
    translationKey: slug,
    regions: z.array(slug).optional(),
    // `official: true` marks the legal document a rules disclaimer names («Официальный источник — …»).
    sources: z.array(z.strictObject({ title: text, url: httpsUrl, official: z.boolean().optional() })).optional(),
  })
  .superRefine((a, ctx) => {
    // Spec §6.3: every guide has a level; every rules article links to the laws it explains.
    if (a.section === 'gaidy' && !a.level) {
      ctx.addIssue({ code: 'custom', path: ['level'], message: 'у гайда должен быть указан уровень' });
    }
    if (a.section === 'pravila' && !a.sources?.length) {
      ctx.addIssue({ code: 'custom', path: ['sources'], message: 'у статьи о правилах должен быть хотя бы один источник' });
    }
    // The disclaimer names one document. None flagged is fine: it then names the first source (officialSource).
    if ((a.sources ?? []).filter((s) => s.official).length > 1) {
      ctx.addIssue({
        code: 'custom',
        path: ['sources'],
        message: 'отметка «Официальный документ для дисклеймера» стоит у нескольких источников — оставьте её только у одного',
      });
    }
  });

export type RegionData = z.infer<typeof regionDataSchema>;
export type CityData = z.infer<typeof cityDataSchema>;
export type BanRecordData = z.infer<typeof banRecordSchema>;
export type WaterbodyData = z.infer<typeof waterbodyDataSchema>;
export type ArticleData = z.infer<typeof articleDataSchema>;

// Compile-time guarantee that the schemas and the shared interfaces stay in sync.
// (Region.basins is the wider string[]; the schema narrows it to BasinId[].)
type Assignable<A, B> = [A] extends [B] ? true : false;
type Exact<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
type WithId<T> = { id: string } & T;
const regionFits: Assignable<WithId<RegionData>, Region> = true;
const regionKeys: Exact<keyof WithId<RegionData>, keyof Region> = true;
const cityMatches: Exact<WithId<CityData>, City> = true;
const banMatches: Exact<BanRecordData, BanRecord> = true;
const waterbodyMatches: Exact<WithId<WaterbodyData>, Waterbody> = true;
const articleMatches: Exact<ArticleData, ArticleMeta> = true;
void [regionFits, regionKeys, cityMatches, banMatches, waterbodyMatches, articleMatches];
