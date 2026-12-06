// Keystatic admin at /keystatic (spec §6.1, §6.6): the owner verifies ban records and publishes articles.
//
// Every collection covers every key of its Zod schema in src/lib/schemas.ts, because a save rewrites
// the whole file from this schema and an unknown key would be lost (tests/unit/keystatic-parity.test.ts).
// Fields the owner edits come first; technical ones are marked with TECH.
//
// Storage: local files in `astro dev`; in the production build the GitHub repo named by
// PUBLIC_KEYSTATIC_REPO ("owner/balyqshy"), see docs/OPERATIONS.md.
import { collection, config, fields, singleton } from '@keystatic/core';
import { parse as parseYaml } from 'yaml';
import waterbodiesYaml from './src/data/waterbodies.yaml?raw';
import { BASIN_IDS } from './src/lib/schemas';
import {
  fileName,
  httpsUrl,
  idList,
  isoDate,
  l10n,
  optionalFlag,
  optionalL10n,
  optionalRelationList,
  optionalSelect,
  slugPattern,
  TECH,
} from './src/keystatic/fields';

// ---------------------------------------------------------------------------------------------
// Storage

/** GitHub repo for production, "owner/name". Unset → a placeholder that cannot exist on GitHub. */
function githubRepo(value: string | undefined): { owner: string; name: string } {
  const m = /^([A-Za-z0-9-]+)\/([A-Za-z0-9._-]+)$/.exec(value?.trim() ?? '');
  // GitHub user names cannot contain "_", so this placeholder never points at somebody's real repo.
  return m ? { owner: m[1], name: m[2] } : { owner: 'PUBLIC_KEYSTATIC_REPO_not_set', name: 'balyqshy' };
}

const storage = import.meta.env.DEV
  ? ({ kind: 'local' } as const)
  : ({ kind: 'github', repo: githubRepo(import.meta.env.PUBLIC_KEYSTATIC_REPO) } as const);

// ---------------------------------------------------------------------------------------------
// Choices taken from the data itself

const BASIN_LABELS: Record<(typeof BASIN_IDS)[number], string> = {
  'aral-syrdarya': 'Арало-Сырдарьинский',
  'balkash-alakol': 'Балкаш-Алакольский',
  'zaisan-ertis': 'Зайсан-Ертисский',
  esil: 'Есильский',
  'nura-sarysu': 'Нура-Сарысуский',
  'tobyl-torgai': 'Тобыл-Торгайский',
  'zhaiyk-caspian': 'Жайык-Каспийский',
  'shu-talas': 'Шу-Таласский',
};

/** Water bodies in file order: id → names. A new water body is added to waterbodies.yaml by the developer. */
const waterbodies = Object.entries(parseYaml(waterbodiesYaml) as Record<string, { name: { ru: string; kk: string } }>);

// ---------------------------------------------------------------------------------------------
// Collections

const bans = collection({
  label: 'Запреты',
  path: 'src/data/bans/*',
  format: 'yaml',
  slugField: 'file',
  columns: ['verification', 'checkedAt'],
  // Field order follows the files, so a save does not reshuffle the keys.
  schema: {
    regionId: fields.relationship({
      label: 'Область',
      description: TECH,
      collection: 'regions',
      validation: { isRequired: true },
    }),
    year: fields.integer({
      label: 'Год',
      description: TECH,
      validation: { isRequired: true, min: 2000, max: 2100 },
    }),
    verification: fields.select({
      label: 'Проверено владельцем',
      description:
        '«Да» — только когда каждый период сверен с источником (ссылка «Открыть» у источника). Пока «Нет», сайт пишет «данные уточняются».',
      options: [
        { label: 'Нет — черновик', value: 'draft' },
        { label: 'Да — проверено', value: 'verified' },
      ],
      defaultValue: 'draft',
    }),
    checkedAt: isoDate({ label: 'Дата последней проверки', description: 'Когда записи сверяли с источниками.' }),
    periods: fields.array(
      fields.object({
        from: isoDate({ label: 'Начало запрета' }),
        to: isoDate({ label: 'Конец запрета (включительно)' }),
        scope: fields.select({
          label: 'Какой запрет',
          description: 'Полный — ловить нельзя совсем; частичный — нельзя отдельные виды рыбы, места или снасти.',
          options: [
            { label: 'Полный', value: 'full' },
            { label: 'Частичный', value: 'partial' },
          ],
          defaultValue: 'full',
        }),
        where: l10n({ label: 'Где действует', multiline: true }),
        what: l10n({ label: 'Что запрещено', multiline: true }),
        allowed: optionalL10n({
          label: 'Что разрешено (необязательно)',
          description: 'Оставьте оба поля пустыми, если нечего добавить.',
          multiline: true,
        }),
        sourceId: fields.text({
          label: 'Источник периода',
          description: 'Код источника из списка «Источники» ниже, например order-78.',
          validation: { isRequired: true, pattern: slugPattern },
        }),
      }),
      {
        label: 'Периоды запрета',
        itemLabel: (props) =>
          `${props.fields.from.value ?? '…'} — ${props.fields.to.value ?? '…'}: ${props.fields.where.fields.ru.value || 'без описания'}`,
      },
    ),
    sources: fields.array(
      fields.object({
        id: fields.text({
          label: 'Код источника',
          description: 'На него ссылаются периоды (поле «Источник периода»). ' + TECH,
          validation: { isRequired: true, pattern: slugPattern },
        }),
        title: fields.text({ label: 'Название документа', multiline: true, validation: { isRequired: true } }),
        url: httpsUrl({
          label: 'Ссылка на источник',
          description: 'Нажмите «Открыть» под полем и сверьте с документом даты и места каждого периода.',
        }),
        date: isoDate({ label: 'Дата документа' }),
      }),
      { label: 'Источники', itemLabel: (props) => props.fields.title.value || props.fields.id.value || 'Источник' },
    ),
    fines: optionalL10n({ label: 'Штрафы', multiline: true }),
    notes: optionalL10n({ label: 'Примечания', description: 'Расхождения источников, оговорки.', multiline: true }),
    file: fileName({ label: 'Имя файла', description: 'Код области и год, например karaganda-2026. ' + TECH }),
  },
});

const cities = collection({
  label: 'Города',
  path: 'src/data/cities/*',
  format: 'yaml',
  slugField: 'file',
  // Editable fields first; the rest are needed for the site and the forecast.
  schema: {
    description: fields.object(
      {
        ru: fields.text({
          label: 'Русский',
          multiline: true,
          validation: { isRequired: true, length: { min: 300 } },
        }),
        kk: fields.text({
          label: 'Қазақша',
          multiline: true,
          validation: { isRequired: true, length: { min: 300 } },
        }),
      },
      { label: 'Описание рыбалки у города', description: 'Не короче 300 знаков на каждом языке.' },
    ),
    nearbyWaters: idList({
      label: 'Водоёмы рядом',
      description: 'Названия водоёмов правятся в разделе «Водоёмы». Новый водоём добавляет разработчик.',
      options: waterbodies.map(([id, w]) => ({ label: `${w.name.ru} (${id})`, value: id })),
    }),
    name: l10n({ label: 'Название города', description: TECH }),
    nameIn: l10n({ label: 'Название «в городе»', description: 'Например «в Караганде» / «Қарағандыда». ' + TECH }),
    slug: fields.object(
      {
        ru: fields.text({ label: 'Русский', validation: { isRequired: true, pattern: slugPattern } }),
        kk: fields.text({ label: 'Қазақша', validation: { isRequired: true, pattern: slugPattern } }),
      },
      { label: 'Адрес страницы (slug)', description: 'Смена адреса ломает ссылки на страницу. ' + TECH },
    ),
    regionId: fields.relationship({
      label: 'Область',
      description: TECH,
      collection: 'regions',
      validation: { isRequired: true },
    }),
    lat: fields.number({
      label: 'Широта',
      description: 'Координаты для прогноза погоды. ' + TECH,
      validation: { isRequired: true, min: 40.5, max: 55.5 },
    }),
    lon: fields.number({
      label: 'Долгота',
      description: 'Координаты для прогноза погоды. ' + TECH,
      validation: { isRequired: true, min: 46.5, max: 87.5 },
    }),
    file: fileName({ label: 'Имя файла', description: TECH }),
  },
});

const regions = collection({
  label: 'Области',
  path: 'src/data/regions/*',
  format: 'yaml',
  slugField: 'file',
  schema: {
    name: l10n({ label: 'Название области' }),
    nameIn: l10n({ label: 'Название «в области»', description: 'Например «в Абайской области» / «Абай облысында».' }),
    basins: idList({
      label: 'Рыбохозяйственные бассейны',
      description: TECH,
      options: BASIN_IDS.map((id) => ({ label: BASIN_LABELS[id], value: id })),
    }),
    slug: fields.object(
      {
        ru: fields.text({ label: 'Русский', validation: { isRequired: true, pattern: slugPattern } }),
        kk: fields.text({ label: 'Қазақша', validation: { isRequired: true, pattern: slugPattern } }),
      },
      { label: 'Адрес страницы (slug)', description: 'Смена адреса ломает ссылки на страницу. ' + TECH },
    ),
    file: fileName({ label: 'Имя файла', description: 'Код области, на него ссылаются запреты и города. ' + TECH }),
  },
});

function articles(lang: 'ru' | 'kk') {
  return collection({
    label: lang === 'ru' ? 'Статьи RU' : 'Статьи KZ',
    path: `src/content/articles/${lang}/*`,
    format: { contentField: 'content' },
    slugField: 'slug',
    entryLayout: 'content',
    columns: ['title', 'status', 'updatedAt'],
    // Field order follows the existing frontmatter.
    schema: {
      title: fields.text({ label: 'Заголовок', validation: { isRequired: true } }),
      slug: fileName({
        label: 'Адрес статьи (имя файла)',
        description: 'Латиницей через дефис, например zimnyaya-rybalka-dlya-novichka. После публикации не менять.',
      }),
      description: fields.text({
        label: 'Описание для поиска',
        description: 'Одно-два предложения, их показывают Google и Яндекс.',
        multiline: true,
        validation: { isRequired: true },
      }),
      section: fields.select({
        label: 'Раздел',
        options: [
          { label: 'Правила', value: 'pravila' },
          { label: 'Гайды', value: 'gaidy' },
        ],
        defaultValue: 'gaidy',
      }),
      level: optionalSelect({
        label: 'Уровень (для гайдов)',
        description: 'У гайда уровень обязателен, у правил — «нет».',
        emptyLabel: '— нет —',
        options: [
          { label: 'Новичок', value: 'novichok' },
          { label: 'Любитель', value: 'lyubitel' },
          { label: 'Фишки', value: 'fishki' },
        ],
      }),
      status: fields.select({
        label: 'Статус публикации',
        description: 'Черновик на сайте не виден. «Опубликовано» — статья появится после сборки сайта.',
        options: [
          { label: 'Черновик', value: 'draft' },
          { label: 'Опубликовано', value: 'published' },
        ],
        defaultValue: 'draft',
      }),
      updatedAt: isoDate({ label: 'Дата обновления', description: 'Показывается читателю.', defaultToday: true }),
      translationKey: fields.text({
        label: 'Ключ перевода',
        description: 'Одинаковый у статьи RU и её перевода KZ, обычно адрес русской статьи. ' + TECH,
        validation: { isRequired: true, pattern: slugPattern },
      }),
      regions: optionalRelationList({ label: 'Области статьи (необязательно)', collection: 'regions' }),
      sources: fields.array(
        fields.object({
          title: fields.text({ label: 'Название источника', multiline: true, validation: { isRequired: true } }),
          url: httpsUrl({ label: 'Ссылка' }),
          official: optionalFlag({
            label: 'Официальный документ для дисклеймера',
            description: 'Отметьте один источник: его название попадёт в фразу «Официальный источник — …».',
          }),
        }),
        { label: 'Источники', description: 'У статьи раздела «Правила» нужен хотя бы один.', itemLabel: (props) => props.fields.title.value || 'Источник' },
      ),
      content: fields.markdoc({
        label: 'Текст статьи',
        extension: 'mdoc',
        options: { heading: [2, 3, 4], image: false, codeBlock: false },
      }),
    },
  });
}

// ---------------------------------------------------------------------------------------------
// Singletons

const waterbodiesSingleton = singleton({
  label: 'Водоёмы',
  path: 'src/data/waterbodies',
  format: 'yaml',
  schema: Object.fromEntries(
    waterbodies.map(([id, w]) => [
      id,
      fields.object({ name: l10n({ label: 'Название' }) }, { label: `${w.name.ru} (${id})` }),
    ]),
  ),
});

export default config({
  storage,
  locale: 'ru-RU',
  ui: {
    brand: { name: 'Балықшы' },
    navigation: {
      'Проверка данных': ['bans'],
      Статьи: ['articlesRu', 'articlesKk'],
      Справочники: ['cities', 'waterbodies', 'regions'],
    },
  },
  collections: { bans, cities, regions, articlesRu: articles('ru'), articlesKk: articles('kk') },
  singletons: { waterbodies: waterbodiesSingleton },
});
