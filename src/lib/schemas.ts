// Zod schemas for all YAML reference data.
// Imported by src/content.config.ts (build-time validation) and by unit tests
// (Vitest cannot import `astro:content`, so nothing here may depend on it).
import { z } from 'astro/zod';
import { BAIT_IDS, FISH_GROUPS, SEASONS } from './fish/vocab';
import { priceOrContactIn, wordCount } from './places/text';
import {
  DESCRIPTION_WORDS,
  INTRO_WORDS,
  KZ_BBOX,
  PLACE_FEATURES,
  PLACE_KINDS,
  PLACE_VERIFICATION,
} from './places/vocab';
import { INSTAGRAM_HOSTS, SHOP_NOTE_WORDS, SHOP_SELLS, TWOGIS_HOSTS } from './shops/vocab';
import { tackleLeakIn } from './tackle/text';
import {
  LOOK_FOR_WORDS,
  MISTAKES_WORDS,
  OPTIONS_PER_ITEM,
  PRICE_TENGE,
  SET_DESCRIPTION_CHARS,
  SET_INTRO_WORDS,
  SPECS_WORDS,
  TACKLE_LEVELS,
  TACKLE_VERIFICATION,
} from './tackle/vocab';
import { GUIDE_TOPICS } from './types';
import type { ArticleMeta, BanRecord, City, Fish, PlacesFile, Region, TackleSet, Waterbody } from './types';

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
    topic: z.enum(GUIDE_TOPICS).optional(),
    status: z.enum(['draft', 'published']),
    updatedAt: z.preprocess((v) => (v instanceof Date ? v.toISOString().slice(0, 10) : v), isoDate),
    translationKey: slug,
    regions: z.array(slug).optional(),
    fish: z.array(slug).optional(),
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

/** Minimum length of the RU fish description (anti thin content: each fish page has its own text). */
export const MIN_FISH_DESCRIPTION = 1500;

const SEASON_RU: Record<(typeof SEASONS)[number], string> = { winter: 'зима', spring: 'весна', summer: 'лето', autumn: 'осень' };
/** Months (1–12) of each season, as in src/lib/season.ts. */
const SEASON_MONTHS: Record<(typeof SEASONS)[number], number[]> = {
  winter: [12, 1, 2],
  spring: [3, 4, 5],
  summer: [6, 7, 8],
  autumn: [9, 10, 11],
};
const baitList = z.array(z.enum(BAIT_IDS));

/**
 * Fish YAML (src/data/fish/<id>.yaml, without `id`). Water body ids are a cross-file reference checked in
 * unit tests (tests/unit/fish-data.test.ts). Messages are in Russian: the owner edits fish in the admin.
 */
export const fishDataSchema = z
  .strictObject({
    name: l10n,
    latin: text,
    group: z.enum(FISH_GROUPS),
    aliases: z.array(text),
    protected: z.boolean(),
    protectedNote: l10n.optional(),
    caution: l10n.optional(),
    size: l10n,
    habitat: text,
    basins: z.array(z.enum(BASIN_IDS)).min(1),
    waterbodies: z.array(slug),
    activity: z.array(z.number().int().min(0).max(3)).length(12, 'активность клёва — ровно 12 чисел, по одному на месяц'),
    baits: z.strictObject({ winter: baitList, spring: baitList, summer: baitList, autumn: baitList }),
    description: z.strictObject({ ru: z.string().trim().min(MIN_FISH_DESCRIPTION), kk: text.optional() }),
    sources: z.array(z.strictObject({ title: text, url: httpsUrl })).min(1, 'нужен хотя бы один источник'),
  })
  .superRefine((f, ctx) => {
    if (f.protected) {
      if (!f.protectedNote) {
        ctx.addIssue({ code: 'custom', path: ['protectedNote'], message: 'у охраняемой рыбы нужно пояснение, почему её ловить нельзя' });
      }
      for (const season of SEASONS) {
        if (f.baits[season].length > 0) {
          ctx.addIssue({
            code: 'custom',
            path: ['baits', season],
            message: 'охраняемую рыбу ловить нельзя — у неё не должно быть наживок',
          });
        }
      }
      return;
    }
    if (f.protectedNote) {
      ctx.addIssue({
        code: 'custom',
        path: ['protectedNote'],
        message: 'пояснение «почему ловить нельзя» есть, а отметка «Охраняемая» снята — уберите пояснение или поставьте отметку',
      });
    }
    if (f.activity.every((a) => a === 0)) {
      ctx.addIssue({ code: 'custom', path: ['activity'], message: 'отметьте хотя бы один месяц, когда рыба клюёт' });
    }
    for (const season of SEASONS) {
      const bites = SEASON_MONTHS[season].some((m) => (f.activity[m - 1] ?? 0) > 0);
      if (bites && f.baits[season].length === 0) {
        ctx.addIssue({
          code: 'custom',
          path: ['baits', season],
          message: `в сезоне «${SEASON_RU[season]}» рыба клюёт, но наживки не указаны`,
        });
      }
    }
  });

/** Phone or WhatsApp number as the page shows it: '+7 701 234 56 78'. */
export const PHONE_RE = /^\+7 \d{3} \d{3} \d{2} \d{2}$/;
/** Instagram account without @ and without a link. */
export const INSTAGRAM_RE = /^[a-z0-9._]{1,30}$/;

const phone = z.string().regex(PHONE_RE, 'номер в виде +7 701 234 56 78 (пробелы как в примере)');
const placeContactsSchema = z.strictObject({
  phone: phone.optional(),
  whatsapp: phone.optional(),
  instagram: z
    .string()
    .regex(INSTAGRAM_RE, 'Instagram — только имя аккаунта без @ и без ссылки, например balyqshy_baza')
    .optional(),
  website: httpsUrl.optional(),
});

const placeSchema = z
  .strictObject({
    id: slug,
    name: z.strictObject({ ru: text, kk: text.optional() }),
    kind: z.enum(PLACE_KINDS),
    waterbody: slug.optional(),
    area: text,
    lat: z.number().min(KZ_BBOX.lat.min).max(KZ_BBOX.lat.max).optional(),
    lon: z.number().min(KZ_BBOX.lon.min).max(KZ_BBOX.lon.max).optional(),
    fish: z.array(slug).min(1, 'укажите хотя бы одну рыбу'),
    features: z.array(z.enum(PLACE_FEATURES)),
    description: text,
    caution: text.optional(),
    price: text.optional(),
    contacts: placeContactsSchema.optional(),
    verification: z.enum(PLACE_VERIFICATION),
    checkedAt: isoDate,
    sources: z.array(z.strictObject({ title: text, url: httpsUrl })).min(1, 'нужен хотя бы один источник'),
  })
  .superRefine((p, ctx) => {
    if ((p.lat === undefined) !== (p.lon === undefined)) {
      ctx.addIssue({ code: 'custom', path: ['lon'], message: 'координаты — либо обе (широта и долгота), либо ни одной' });
    }
    const words = wordCount(p.description);
    if (words < DESCRIPTION_WORDS.min || words > DESCRIPTION_WORDS.max) {
      ctx.addIssue({
        code: 'custom',
        path: ['description'],
        message: `описание места — от ${DESCRIPTION_WORDS.min} до ${DESCRIPTION_WORDS.max} слов (сейчас ${words})`,
      });
    }
    if (p.kind === 'free' && (p.price !== undefined || p.contacts !== undefined)) {
      ctx.addIssue({
        code: 'custom',
        path: ['kind'],
        message: 'у бесплатного места не бывает цены и контактов — уберите их или выберите «Платный пруд» / «База отдыха»',
      });
    }
    if (p.contacts && Object.keys(p.contacts).length === 0) {
      ctx.addIssue({ code: 'custom', path: ['contacts'], message: 'пустые контакты — уберите поле целиком' });
    }
    if (new Set(p.fish).size !== p.fish.length) {
      ctx.addIssue({ code: 'custom', path: ['fish'], message: 'рыба указана дважды' });
    }
    if (new Set(p.features).size !== p.features.length) {
      ctx.addIssue({ code: 'custom', path: ['features'], message: 'удобство указано дважды' });
    }
    // Published at once, so never a price or a contact (they wait for the owner's check in `price` / `contacts`).
    for (const key of ['area', 'description', 'caution'] as const) {
      const leak = p[key] === undefined ? undefined : priceOrContactIn(p[key]);
      if (leak) {
        ctx.addIssue({
          code: 'custom',
          path: [key],
          message: `в тексте есть ${leak} — цены и контакты пишите только в поля «Цена» и «Контакты»: их покажут после проверки`,
        });
      }
    }
    for (const key of ['ru', 'kk'] as const) {
      const v = p.name[key];
      const leak = v === undefined ? undefined : priceOrContactIn(v);
      if (leak) ctx.addIssue({ code: 'custom', path: ['name', key], message: `в названии есть ${leak}` });
    }
  });

/**
 * Places around one city (src/data/places/<cityId>.yaml). City, fish and water body ids are cross-file
 * references checked in unit tests (tests/unit/places-data.test.ts) and by the page loader. Messages are in
 * Russian: the owner edits places in the admin («Места») and research agents run the data test.
 */
export const placesFileSchema = z
  .strictObject({
    cityId: slug,
    intro: z.strictObject({ ru: text, kk: text.optional() }),
    places: z.array(placeSchema),
  })
  .superRefine((f, ctx) => {
    const words = wordCount(f.intro.ru);
    if (words < INTRO_WORDS.min || words > INTRO_WORDS.max) {
      ctx.addIssue({
        code: 'custom',
        path: ['intro', 'ru'],
        message: `вступление о рыбалке у города — от ${INTRO_WORDS.min} до ${INTRO_WORDS.max} слов (сейчас ${words})`,
      });
    }
    for (const key of ['ru', 'kk'] as const) {
      const v = f.intro[key];
      const leak = v === undefined ? undefined : priceOrContactIn(v);
      if (leak) {
        ctx.addIssue({
          code: 'custom',
          path: ['intro', key],
          message: `во вступлении есть ${leak} — цены и контакты пишите только у платных мест в полях «Цена» и «Контакты»`,
        });
      }
    }
    const seen = new Set<string>();
    f.places.forEach((p, i) => {
      if (seen.has(p.id)) ctx.addIssue({ code: 'custom', path: ['places', i, 'id'], message: `код места «${p.id}» повторяется` });
      seen.add(p.id);
    });
  });

const LEVEL_RU: Record<(typeof TACKLE_LEVELS)[number], string> = { econom: 'эконом', middle: 'средний', upper: 'выше среднего' };

/** Word-count issue of a text, or nothing. */
function wordsIssue(ctx: z.RefinementCtx, path: (string | number)[], what: string, text: string, limits: { min: number; max: number }) {
  const n = wordCount(text);
  if (n < limits.min || n > limits.max) {
    ctx.addIssue({ code: 'custom', path, message: `${what} — от ${limits.min} до ${limits.max} слов (сейчас ${n})` });
  }
}

/** Published-at-once text with a price, a phone, a link or a «лучший» ranking. */
function leakIssue(ctx: z.RefinementCtx, path: (string | number)[], text: string | undefined) {
  const leak = text === undefined ? undefined : tackleLeakIn(text);
  if (leak) {
    ctx.addIssue({
      code: 'custom',
      path,
      message: `в тексте есть ${leak} — цены и ссылки на магазины пишите только в поля «Цена» и «Магазины» (их покажут после проверки), без оценок «лучший»`,
    });
  }
}

const tackleOptionSchema = z.strictObject({
  name: text,
  level: z.enum(TACKLE_LEVELS),
  specs: text,
  price: z
    .number()
    .int('цена — целое число тенге, без пробелов и знака ₸')
    .min(PRICE_TENGE.min)
    .max(PRICE_TENGE.max)
    .optional(),
  stores: z.array(z.strictObject({ store: text, url: httpsUrl })).min(1, 'нужна хотя бы одна ссылка на магазин — по ней владелец проверяет цену'),
  sources: z.array(z.strictObject({ title: text, url: httpsUrl })),
  verification: z.enum(TACKLE_VERIFICATION),
  checkedAt: isoDate,
});

const tackleItemSchema = z.strictObject({
  id: slug,
  name: l10n,
  lookFor: text,
  mistakes: text.optional(),
  options: z.array(tackleOptionSchema),
});

/**
 * One tackle set for beginners (src/data/tackle/<setId>.yaml; file name = set id = page slug in both languages).
 * Spec 2026-12-08 «Партия В — решения»: what to look for, mistakes and the example models (name, level, specs) are
 * published at once; price, store links and sources only after the owner marks the option verified. Guide slugs
 * are cross-file references checked in tests/unit/tackle-data.test.ts and by the page loader. Messages are in
 * Russian: the owner edits sets in the admin («Снасти») and research agents run the data test.
 */
export const tackleSetSchema = z
  .strictObject({
    title: l10n,
    description: text,
    intro: z.strictObject({ ru: text, kk: text.optional() }),
    guides: z.array(slug).min(1, 'укажите хотя бы один гайд, к которому относится подборка'),
    items: z.array(tackleItemSchema),
  })
  .superRefine((set, ctx) => {
    const d = set.description.length;
    if (d < SET_DESCRIPTION_CHARS.min || d > SET_DESCRIPTION_CHARS.max) {
      ctx.addIssue({
        code: 'custom',
        path: ['description'],
        message: `описание для поиска — от ${SET_DESCRIPTION_CHARS.min} до ${SET_DESCRIPTION_CHARS.max} знаков (сейчас ${d})`,
      });
    }
    wordsIssue(ctx, ['intro', 'ru'], 'вступление', set.intro.ru, SET_INTRO_WORDS);
    leakIssue(ctx, ['title', 'ru'], set.title.ru);
    leakIssue(ctx, ['title', 'kk'], set.title.kk);
    leakIssue(ctx, ['description'], set.description);
    leakIssue(ctx, ['intro', 'ru'], set.intro.ru);
    leakIssue(ctx, ['intro', 'kk'], set.intro.kk);
    if (new Set(set.guides).size !== set.guides.length) {
      ctx.addIssue({ code: 'custom', path: ['guides'], message: 'гайд указан дважды' });
    }
    const ids = new Set<string>();
    set.items.forEach((item, i) => {
      const at = ['items', i];
      if (ids.has(item.id)) ctx.addIssue({ code: 'custom', path: [...at, 'id'], message: `код пункта «${item.id}» повторяется` });
      ids.add(item.id);
      leakIssue(ctx, [...at, 'name', 'ru'], item.name.ru);
      leakIssue(ctx, [...at, 'name', 'kk'], item.name.kk);
      wordsIssue(ctx, [...at, 'lookFor'], '«что искать»', item.lookFor, LOOK_FOR_WORDS);
      leakIssue(ctx, [...at, 'lookFor'], item.lookFor);
      if (item.mistakes !== undefined) {
        wordsIssue(ctx, [...at, 'mistakes'], '«частые ошибки»', item.mistakes, MISTAKES_WORDS);
        leakIssue(ctx, [...at, 'mistakes'], item.mistakes);
      }
      const n = item.options.length;
      if (n < OPTIONS_PER_ITEM.min || n > OPTIONS_PER_ITEM.max) {
        ctx.addIssue({
          code: 'custom',
          path: [...at, 'options'],
          message: `у пункта ${OPTIONS_PER_ITEM.min}–${OPTIONS_PER_ITEM.max} варианта разного бюджета (сейчас ${n})`,
        });
      }
      const levels = item.options.map((o) => o.level);
      if (new Set(levels).size !== levels.length) {
        ctx.addIssue({ code: 'custom', path: [...at, 'options'], message: 'два варианта одного бюджета — у каждого варианта свой уровень' });
      }
      const ordered = [...levels].sort((a, b) => TACKLE_LEVELS.indexOf(a) - TACKLE_LEVELS.indexOf(b));
      if (levels.join() !== ordered.join()) {
        ctx.addIssue({
          code: 'custom',
          path: [...at, 'options'],
          message: `варианты по порядку бюджета: ${TACKLE_LEVELS.map((l) => LEVEL_RU[l]).join(', ')}`,
        });
      }
      const names = new Set<string>();
      item.options.forEach((o, j) => {
        const op = [...at, 'options', j];
        if (names.has(o.name)) ctx.addIssue({ code: 'custom', path: [...op, 'name'], message: `модель «${o.name}» указана дважды` });
        names.add(o.name);
        leakIssue(ctx, [...op, 'name'], o.name);
        leakIssue(ctx, [...op, 'specs'], o.specs);
        wordsIssue(ctx, [...op, 'specs'], 'характеристики', o.specs, SPECS_WORDS);
        if (o.verification === 'verified' && o.price === undefined) {
          ctx.addIssue({
            code: 'custom',
            path: [...op, 'price'],
            message: 'вариант с отметкой «Проверено владельцем: Да» должен иметь цену',
          });
        }
      });
    });
  });

/** An https link whose host is one of `hosts` (message names the expected site). */
const linkOn = (hosts: readonly string[], message: string) =>
  httpsUrl.refine((u) => {
    try {
      return hosts.includes(new URL(u).hostname.toLowerCase());
    } catch {
      return false;
    }
  }, message);

const shopSchema = z
  .strictObject({
    id: slug,
    name: text,
    address: text,
    sells: z.array(z.enum(SHOP_SELLS)).min(1, 'отметьте хотя бы одно: снасти, наживка, зимнее или лодки'),
    links: z.strictObject({
      twogis: linkOn(TWOGIS_HOSTS, 'ссылка на карточку магазина в 2ГИС: адрес начинается с https://2gis.kz/ (или https://2gis.ru/); короткую ссылку go.2gis.com откройте в браузере и скопируйте полный адрес'),
      instagram: linkOn(INSTAGRAM_HOSTS, 'ссылка на Instagram: адрес начинается с https://www.instagram.com/').optional(),
      site: httpsUrl.optional(),
    }),
    note: text.optional(),
    checkedAt: isoDate,
    sources: z.array(z.strictObject({ title: text, url: httpsUrl })).min(1, 'нужен хотя бы один источник: сайт или Instagram магазина либо его карточка в 2ГИС'),
  })
  .superRefine((s, ctx) => {
    if (new Set(s.sells).size !== s.sells.length) {
      ctx.addIssue({ code: 'custom', path: ['sells'], message: 'отметка «что продаёт» указана дважды' });
    }
    // Published at once and never with a phone or a price (spec 2026-12-10: phones are in the 2GIS card).
    for (const key of ['name', 'address'] as const) {
      const leak = priceOrContactIn(s[key]);
      if (leak) {
        ctx.addIssue({
          code: 'custom',
          path: [key],
          message: `в тексте есть ${leak} — без телефонов, цен и ссылок: ссылки пишите в поле «Ссылки»`,
        });
      }
    }
    if (s.note !== undefined) {
      const leak = tackleLeakIn(s.note);
      if (leak) {
        ctx.addIssue({
          code: 'custom',
          path: ['note'],
          message: `в заметке есть ${leak} — без телефонов, цен, ссылок и слов «лучший»`,
        });
      }
      const words = wordCount(s.note);
      if (words > SHOP_NOTE_WORDS) {
        ctx.addIssue({ code: 'custom', path: ['note'], message: `заметка — не больше ${SHOP_NOTE_WORDS} слов (сейчас ${words})` });
      }
    }
  });

/**
 * Tackle and bait shops of one city (src/data/shops/<city>.yaml, spec 2026-12-10). The city is a cross-file
 * reference (it must exist and have a places page) checked by shopRefErrors (src/lib/shops/view.ts) in the page
 * loader and in tests/unit/shops-data.test.ts. Messages are in Russian: the owner edits shops in the admin
 * («Магазины»).
 */
export const shopsFileSchema = z
  .strictObject({
    city: slug,
    shops: z.array(shopSchema),
  })
  .superRefine((f, ctx) => {
    const seen = new Set<string>();
    f.shops.forEach((s, i) => {
      if (seen.has(s.id)) ctx.addIssue({ code: 'custom', path: ['shops', i, 'id'], message: `код магазина «${s.id}» повторяется` });
      seen.add(s.id);
    });
  });

export type RegionData = z.infer<typeof regionDataSchema>;
export type CityData = z.infer<typeof cityDataSchema>;
export type BanRecordData = z.infer<typeof banRecordSchema>;
export type WaterbodyData = z.infer<typeof waterbodyDataSchema>;
export type ArticleData = z.infer<typeof articleDataSchema>;
export type FishData = z.infer<typeof fishDataSchema>;
export type PlacesFileData = z.infer<typeof placesFileSchema>;
export type TackleSetData = z.infer<typeof tackleSetSchema>;
export type ShopsFileData = z.infer<typeof shopsFileSchema>;
export type ShopData = ShopsFileData['shops'][number];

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
// (Fish.basins is the wider string[], like Region.basins.)
const fishFits: Assignable<WithId<FishData>, Fish> = true;
const fishKeys: Exact<keyof WithId<FishData>, keyof Fish> = true;
const fishMatches: Exact<Omit<WithId<FishData>, 'basins'>, Omit<Fish, 'basins'>> = true;
const placesMatches: Exact<PlacesFileData, PlacesFile> = true;
const tackleMatches: Exact<TackleSetData, TackleSet> = true;
void [regionFits, regionKeys, cityMatches, banMatches, waterbodyMatches, articleMatches, fishFits, fishKeys, fishMatches, placesMatches, tackleMatches];
