// Keystatic admin at /keystatic (spec §6.1, §6.6): the owner verifies ban records and publishes articles.
//
// Every collection covers every key of its Zod schema in src/lib/schemas.ts, because a save rewrites
// the whole file from this schema and an unknown key would be lost (tests/unit/keystatic-parity.test.ts).
// Fields the owner edits come first; technical ones are marked with TECH.
//
// Storage: local files in `astro dev`; in the production build the GitHub repo named by
// PUBLIC_KEYSTATIC_REPO ("owner/balyqshy"; unset → placeholder, malformed → build error), see docs/OPERATIONS.md.
import './src/keystatic/zod-jitless';
import { collection, config, fields, singleton } from '@keystatic/core';
import { parse as parseYaml } from 'yaml';
import waterbodiesYaml from './src/data/waterbodies.yaml?raw';
import { ru } from './src/i18n/ru';
import { parseKeystaticRepo } from './src/lib/build-env';
import { BAIT_IDS, FISH_GROUPS } from './src/lib/fish/vocab';
import { CONTACT_KEYS, DESCRIPTION_WORDS, INTRO_WORDS, PLACE_FEATURES, PLACE_KINDS } from './src/lib/places/vocab';
import { BASIN_IDS, MIN_FISH_DESCRIPTION } from './src/lib/schemas';
import { SHOP_NOTE_WORDS, SHOP_SELLS } from './src/lib/shops/vocab';
import {
  LOOK_FOR_WORDS,
  MISTAKES_WORDS,
  OPTIONS_PER_ITEM,
  PRICE_TENGE,
  SET_DESCRIPTION_CHARS,
  SET_INTRO_WORDS,
  TACKLE_LEVELS,
} from './src/lib/tackle/vocab';
import {
  fileName,
  httpsUrl,
  idList,
  isoDate,
  l10n,
  monthActivity,
  multiList,
  optionalFlag,
  optionalL10n,
  optionalRelationList,
  optionalSelect,
  optionalText,
  optionalTextGroup,
  slugPattern,
  TECH,
} from './src/keystatic/fields';
import { ARTICLE_COMPONENTS, ARTICLE_EDITOR_OPTIONS } from './src/keystatic/components';

// ---------------------------------------------------------------------------------------------
// Storage

const storage = import.meta.env.DEV
  ? ({ kind: 'local' } as const)
  : ({ kind: 'github', repo: parseKeystaticRepo(import.meta.env.PUBLIC_KEYSTATIC_REPO) } as const);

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

/** Fish of the reference, sorted by Russian name: file name (id) → names. A fish added in the admin appears here after the next deploy. */
const fishFiles = import.meta.glob<string>('./src/data/fish/*.yaml', { query: '?raw', import: 'default', eager: true });
const fishList = Object.entries(fishFiles)
  .map(([path, raw]) => ({
    id: path.split('/').pop()!.replace(/\.yaml$/, ''),
    name: (parseYaml(raw) as { name: { ru: string } }).name.ru,
  }))
  .sort((a, b) => a.name.localeCompare(b.name, 'ru'));

/**
 * RU guides (section gaidy), sorted by title: file name (slug) → title. A tackle set names the guides it belongs
 * to. A guide added in the admin appears here after the next deploy.
 */
const articleFiles = import.meta.glob<string>('./src/content/articles/ru/*.mdoc', { query: '?raw', import: 'default', eager: true });
const guideList = Object.entries(articleFiles)
  .map(([path, raw]) => {
    const front = (parseYaml(/^---\r?\n([^]*?)\r?\n---/.exec(raw)?.[1] ?? '') ?? {}) as { title?: string; section?: string };
    return { id: path.split('/').pop()!.replace(/\.mdoc$/, ''), title: front.title ?? '', section: front.section };
  })
  .filter((a) => a.section === 'gaidy')
  .sort((a, b) => a.title.localeCompare(b.title, 'ru'));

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
      topic: optionalSelect({
        label: 'Группа в списке гайдов',
        description: 'Под каким заголовком гайд стоит на странице «Гайды». Без группы — в конце, в «Другие гайды».',
        emptyLabel: '— без группы —',
        options: [
          { label: 'Зима', value: 'zima' },
          { label: 'Весна, лето и осень', value: 'leto-osen' },
          { label: 'Снасти и узлы', value: 'snasti' },
          { label: 'Наживки, прикормка и улов', value: 'nazhivki-ulov' },
          { label: 'Полезное', value: 'poleznoe' },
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
      fish: optionalRelationList({
        label: 'Рыбы гайда (необязательно)',
        description: 'Страницы этих рыб в справочнике покажут ссылку на гайд.',
        collection: 'fish',
      }),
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
        options: ARTICLE_EDITOR_OPTIONS,
        // Tags of markdoc.config.mjs ({% figure %}), so a save keeps them.
        components: ARTICLE_COMPONENTS,
      }),
    },
  });
}

const BAIT_OPTIONS = BAIT_IDS.map((id) => ({ label: ru[`bait.${id}`], value: id }));
const GROUP_LABELS: Record<(typeof FISH_GROUPS)[number], string> = { predator: 'Хищная', peaceful: 'Мирная' };
const baitsOf = (season: string) =>
  multiList({ label: season, description: 'Пусто — в этом сезоне не ловят.', options: BAIT_OPTIONS });

// Fish reference /ryby/ (spec 2026-12-08 wave 2): published without owner review, but editable here.
const fish = collection({
  label: 'Рыбы',
  path: 'src/data/fish/*',
  format: 'yaml',
  slugField: 'file',
  columns: ['latin'],
  // Field order follows the files.
  schema: {
    name: l10n({ label: 'Название' }),
    latin: fields.text({ label: 'Латинское название', validation: { isRequired: true } }),
    group: fields.select({
      label: 'Группа',
      description: 'Охраняемые рыбы на сайте показываются отдельно, какая бы ни была группа.',
      options: FISH_GROUPS.map((g) => ({ label: GROUP_LABELS[g], value: g })),
      defaultValue: 'peaceful',
    }),
    aliases: fields.array(fields.text({ label: 'Название', validation: { isRequired: true } }), {
      label: 'Местные названия (необязательно)',
      description: 'Например «чебак» у плотвы.',
      itemLabel: (props) => props.value || 'Название',
    }),
    protected: fields.checkbox({
      label: 'Охраняемая — ловить запрещено',
      description: 'Страница крупно пишет «Ловить запрещено» и не показывает наживки. Нужно пояснение ниже, а наживки — пустые.',
    }),
    protectedNote: optionalL10n({
      label: 'Почему ловить нельзя',
      description: 'Только для охраняемых: Красная книга, приказ о запрете. Для остальных оставьте пустым.',
      multiline: true,
    }),
    caution: optionalL10n({
      label: 'Важно (необязательно)',
      description: 'Предупреждение на странице: похожий охраняемый вид, ядовитая икра и т. п.',
      multiline: true,
    }),
    size: l10n({ label: 'Размер', description: 'Короткая фраза. Если не уверены — без цифр.' }),
    habitat: fields.text({
      label: 'Где водится (по-русски)',
      description: 'Коротко, один абзац. Казахская страница показывает только бассейны и водоёмы.',
      multiline: true,
      validation: { isRequired: true },
    }),
    basins: idList({
      label: 'Рыбохозяйственные бассейны',
      options: BASIN_IDS.map((id) => ({ label: BASIN_LABELS[id], value: id })),
    }),
    waterbodies: multiList({
      label: 'Водоёмы',
      description: 'Ссылки на прогноз клёва появятся у городов, рядом с которыми этот водоём.',
      options: waterbodies.map(([id, w]) => ({ label: `${w.name.ru} (${id})`, value: id })),
    }),
    activity: monthActivity({
      label: 'Клёв по месяцам',
      description: '0 — не ловят, 1 — слабо, 2 — средне, 3 — активно. Для охраняемых — нули.',
    }),
    baits: fields.object(
      { winter: baitsOf('Зима'), spring: baitsOf('Весна'), summer: baitsOf('Лето'), autumn: baitsOf('Осень') },
      { label: 'На что ловить', description: 'Если в сезоне есть клёв, нужна хотя бы одна наживка. У охраняемых — пусто.' },
    ),
    description: fields.object(
      {
        ru: fields.text({
          label: 'Русский',
          multiline: true,
          validation: { isRequired: true, length: { min: MIN_FISH_DESCRIPTION } },
        }),
        kk: optionalText({ label: 'Қазақша (необязательно)', multiline: true }),
      },
      {
        label: 'Описание',
        description: `Русский — не короче ${MIN_FISH_DESCRIPTION} знаков, абзацы через пустую строку. Без казахского текста KZ-страница покажет короткий шаблон и ссылку на русский.`,
      },
    ),
    sources: fields.array(
      fields.object({
        title: fields.text({ label: 'Название источника', multiline: true, validation: { isRequired: true } }),
        url: httpsUrl({ label: 'Ссылка' }),
      }),
      { label: 'Источники', description: 'Хотя бы один.', itemLabel: (props) => props.fields.title.value || 'Источник' },
    ),
    file: fileName({ label: 'Имя файла', description: 'Адрес страницы /ryby/<имя>/; на него ссылаются гайды. ' + TECH }),
  },
});

const PLACE_KIND_LABELS: Record<(typeof PLACE_KINDS)[number], string> = {
  free: 'Бесплатное место (водоём, где ловят все)',
  paid: 'Платный пруд (платник)',
  base: 'База отдыха с рыбалкой',
};
const CONTACT_LABELS: Record<(typeof CONTACT_KEYS)[number], { label: string; description: string }> = {
  phone: { label: 'Телефон', description: 'В виде +7 701 234 56 78' },
  whatsapp: { label: 'WhatsApp', description: 'Номер в виде +7 701 234 56 78' },
  instagram: { label: 'Instagram', description: 'Только имя аккаунта, без @ и без ссылки' },
  website: { label: 'Сайт', description: 'Ссылка, начинается с https://' },
};

// Places /mesta/ (spec 2026-12-08 wave 2): one file per city. Descriptions of free places are published at once;
// price and contacts of paid ponds and bases appear on the site only after «Проверено владельцем: Да».
const places = collection({
  label: 'Места',
  path: 'src/data/places/*',
  format: 'yaml',
  slugField: 'file',
  // Field order follows the files.
  schema: {
    cityId: fields.relationship({
      label: 'Город',
      description: 'Совпадает с именем файла. ' + TECH,
      collection: 'cities',
      validation: { isRequired: true },
    }),
    intro: fields.object(
      {
        ru: fields.text({ label: 'Русский', multiline: true, validation: { isRequired: true } }),
        kk: optionalText({ label: 'Қазақша (необязательно)', multiline: true }),
      },
      {
        label: 'Вступление: рыбалка у города',
        description: `Русский — от ${INTRO_WORDS.min} до ${INTRO_WORDS.max} слов, абзацы через пустую строку. Без цен и телефонов. Без казахского текста KZ-страница даст ссылку на русский.`,
      },
    ),
    places: fields.array(
      fields.object({
        id: fields.text({
          label: 'Код места',
          description: 'Латиницей через дефис, например nura-ilinka. Ссылка на место: …#place-<код>. ' + TECH,
          validation: { isRequired: true, pattern: slugPattern },
        }),
        name: fields.object(
          {
            ru: fields.text({ label: 'Русский', validation: { isRequired: true } }),
            kk: optionalText({ label: 'Қазақша (необязательно)' }),
          },
          { label: 'Название' },
        ),
        kind: fields.select({
          label: 'Тип места',
          options: PLACE_KINDS.map((k) => ({ label: PLACE_KIND_LABELS[k], value: k })),
          defaultValue: 'free',
        }),
        waterbody: optionalSelect({
          label: 'Водоём (необязательно)',
          description: 'Новый водоём добавляет разработчик.',
          emptyLabel: '— не указан —',
          options: waterbodies.map(([id, w]) => ({ label: `${w.name.ru} (${id})`, value: id })),
        }),
        area: fields.text({
          label: 'Где и как добраться',
          description: 'Например «45 км к югу от города, трасса на Караганду». Без цен и телефонов.',
          multiline: true,
          validation: { isRequired: true },
        }),
        lat: fields.number({
          label: 'Широта (необязательно)',
          description: 'Для ссылок «Открыть в 2ГИС / Google Maps». Например 51.1283. Нужны обе координаты или ни одной.',
          validation: { min: 40.5, max: 55.5 },
        }),
        lon: fields.number({ label: 'Долгота (необязательно)', description: 'Например 71.4305.', validation: { min: 46.5, max: 87.5 } }),
        fish: multiList({
          label: 'Рыба',
          description: 'Хотя бы одна.',
          options: fishList.map((f) => ({ label: f.name, value: f.id })),
        }),
        features: multiList({
          label: 'Что есть',
          description: 'Только то, что подтверждает источник. «Бесплатно» — это тип места, а не отметка.',
          options: PLACE_FEATURES.map((f) => ({ label: ru[`places.feature.${f}`], value: f })),
        }),
        description: fields.text({
          label: 'Описание',
          description: `От ${DESCRIPTION_WORDS.min} до ${DESCRIPTION_WORDS.max} слов, по-русски. Без цен и контактов: описание видно сразу, до проверки.`,
          multiline: true,
          validation: { isRequired: true },
        }),
        caution: optionalText({
          label: 'Важно (необязательно)',
          description: 'Предупреждение: заповедная зона рядом, нестабильный лёд, участок по путёвке.',
          multiline: true,
        }),
        price: optionalText({
          label: 'Цена (только платник или база)',
          description: 'Например «Путёвка на день — 5000 тг с человека». Видна на сайте только после проверки.',
          multiline: true,
        }),
        contacts: optionalTextGroup({
          label: 'Контакты (только платник или база)',
          description: 'Видны на сайте только после проверки. Пустые поля не сохраняются.',
          keys: CONTACT_KEYS.map((key) => ({ key, ...CONTACT_LABELS[key] })),
        }),
        verification: fields.select({
          label: 'Проверено владельцем',
          description:
            '«Да» — когда вы сами позвонили или проверили Instagram и сверили цену и контакты. Пока «Нет», сайт пишет «Цены и контакты уточняются».',
          options: [
            { label: 'Нет — черновик', value: 'draft' },
            { label: 'Да — проверено', value: 'verified' },
          ],
          defaultValue: 'draft',
        }),
        checkedAt: isoDate({ label: 'Дата проверки', description: 'Когда сведения сверяли. При отметке «Да» поставьте сегодняшнюю.', defaultToday: true }),
        sources: fields.array(
          fields.object({
            title: fields.text({ label: 'Название источника', multiline: true, validation: { isRequired: true } }),
            url: httpsUrl({ label: 'Ссылка' }),
          }),
          { label: 'Источники', description: 'Хотя бы один.', itemLabel: (props) => props.fields.title.value || 'Источник' },
        ),
      }),
      {
        label: 'Места',
        description: 'Пустой список — страницы города не будет. В общий список /mesta/ город попадает с трёх мест.',
        itemLabel: (props) =>
          `${props.fields.name.fields.ru.value || 'Без названия'} — ${props.fields.verification.value === 'verified' ? 'проверено' : 'черновик'}`,
      },
    ),
    file: fileName({ label: 'Имя файла', description: 'Код города, например astana. ' + TECH }),
  },
});

const SELLS_ADMIN_LABELS: Record<(typeof SHOP_SELLS)[number], string> = {
  snasti: 'Снасти',
  nazhivka: 'Наживка (мотыль, опарыш, червь)',
  zimnee: 'Зимнее снаряжение',
  lodki: 'Лодки и моторы',
};

// Tackle and bait shops (spec 2026-12-10): one file per city, shown on the city's places page /mesta/<город>/ in
// the block «Где купить снасти и наживку». Only for a city that has that page (3+ places). No phones or prices:
// the 2GIS card has them.
const shops = collection({
  label: 'Магазины',
  path: 'src/data/shops/*',
  format: 'yaml',
  slugField: 'file',
  // Field order follows the files.
  schema: {
    city: fields.relationship({
      label: 'Город',
      description: 'Совпадает с именем файла. Только город со страницей мест (3 места и больше). ' + TECH,
      collection: 'cities',
      validation: { isRequired: true },
    }),
    shops: fields.array(
      fields.object({
        id: fields.text({
          label: 'Код магазина',
          description: 'Латиницей через дефис, например rybolov-abaya. Ссылка на магазин: …#shop-<код>. ' + TECH,
          validation: { isRequired: true, pattern: slugPattern },
        }),
        name: fields.text({
          label: 'Название',
          description: 'Как пишет сам магазин, например «Рыболов». Без телефонов.',
          validation: { isRequired: true },
        }),
        address: fields.text({
          label: 'Адрес',
          description: 'По-русски, например «ул. Абая, 12» или «мкр. Самал-2, д. 5». Без телефонов.',
          validation: { isRequired: true },
        }),
        sells: idList({
          label: 'Что продаёт',
          description: 'Хотя бы одно. Только то, что видно на сайте или в Instagram магазина.',
          options: SHOP_SELLS.map((s) => ({ label: SELLS_ADMIN_LABELS[s], value: s })),
        }),
        links: fields.object(
          {
            twogis: httpsUrl({
              label: 'Карточка в 2ГИС',
              description:
                'Откройте магазин в 2ГИС и скопируйте ссылку, она начинается с https://2gis.kz/. Короткая ссылка go.2gis.com не подойдёт: откройте её в браузере и скопируйте полный адрес.',
            }),
            instagram: fields.url({
              label: 'Instagram (необязательно)',
              description: 'Ссылка на аккаунт, начинается с https://www.instagram.com/',
            }),
            site: fields.url({ label: 'Сайт (необязательно)', description: 'Ссылка, начинается с https://' }),
          },
          { label: 'Ссылки' },
        ),
        note: optionalText({
          label: 'Заметка (необязательно)',
          description: `Коротко, чем известен магазин, до ${SHOP_NOTE_WORDS} слов. Без цен, телефонов и слов «лучший».`,
          multiline: true,
        }),
        checkedAt: isoDate({ label: 'Дата проверки', description: 'Когда сверяли, что магазин работает.', defaultToday: true }),
        sources: fields.array(
          fields.object({
            title: fields.text({ label: 'Название источника', multiline: true, validation: { isRequired: true } }),
            url: httpsUrl({ label: 'Ссылка' }),
          }),
          {
            label: 'Источники',
            description: 'Хотя бы один: сайт или Instagram магазина, либо его карточка в 2ГИС.',
            itemLabel: (props) => props.fields.title.value || 'Источник',
          },
        ),
      }),
      {
        label: 'Магазины',
        description: 'Обычно 2–3 магазина. Пустой список — блока на странице города не будет.',
        itemLabel: (props) => props.fields.name.value || 'Без названия',
      },
    ),
    file: fileName({ label: 'Имя файла', description: 'Код города, например astana. ' + TECH }),
  },
});

const TACKLE_LEVEL_LABELS: Record<(typeof TACKLE_LEVELS)[number], string> = {
  econom: 'Эконом',
  middle: 'Средний бюджет',
  upper: 'Выше среднего',
};

// Tackle sets /snasti/ (spec 2026-12-08, «Партия В — решения»): one file per set. What to look for, mistakes and
// the models (name, budget, specs) are published at once; price, store links and sources of a model appear on the
// site only after «Проверено владельцем: Да» on that model.
const tackle = collection({
  label: 'Снасти',
  path: 'src/data/tackle/*',
  format: 'yaml',
  slugField: 'file',
  // Field order follows the files.
  schema: {
    title: l10n({ label: 'Название подборки', description: 'Заголовок страницы. Казахский — коротко.' }),
    description: fields.text({
      label: 'Описание для поиска',
      description: `Одно-два предложения, ${SET_DESCRIPTION_CHARS.min}–${SET_DESCRIPTION_CHARS.max} знаков, их показывают Google и Яндекс. Без цен.`,
      multiline: true,
      validation: { isRequired: true },
    }),
    intro: fields.object(
      {
        ru: fields.text({ label: 'Русский', multiline: true, validation: { isRequired: true } }),
        kk: optionalText({ label: 'Қазақша (необязательно)', multiline: true }),
      },
      {
        label: 'Вступление',
        description: `Русский — от ${SET_INTRO_WORDS.min} до ${SET_INTRO_WORDS.max} слов. Без цен и ссылок. Без казахского текста KZ-страница даст ссылку на русский.`,
      },
    ),
    guides: multiList({
      label: 'Гайды подборки',
      description: 'Хотя бы один. Гайд покажет блок «Что купить» со ссылкой на подборку.',
      options: guideList.map((g) => ({ label: g.title, value: g.id })),
    }),
    items: fields.array(
      fields.object({
        id: fields.text({
          label: 'Код пункта',
          description: 'Латиницей через дефис, например katushka. Ссылка на пункт: …#item-<код>. ' + TECH,
          validation: { isRequired: true, pattern: slugPattern },
        }),
        name: l10n({ label: 'Что купить', description: 'Коротко: «Удилище», «Катушка», «Леска».' }),
        lookFor: fields.text({
          label: 'Что искать',
          description: `Характеристики и почему, ${LOOK_FOR_WORDS.min}–${LOOK_FOR_WORDS.max} слов. Видно на сайте сразу, поэтому без цен, ссылок и слов «лучший».`,
          multiline: true,
          validation: { isRequired: true },
        }),
        mistakes: optionalText({
          label: 'Частые ошибки (необязательно)',
          description: `${MISTAKES_WORDS.min}–${MISTAKES_WORDS.max} слов.`,
          multiline: true,
        }),
        options: fields.array(
          fields.object({
            name: fields.text({
              label: 'Модель',
              description: 'Точное название, как в магазине, например «Shimano FX 2500 FC». Видно на сайте сразу.',
              validation: { isRequired: true },
            }),
            level: fields.select({
              label: 'Бюджет',
              options: TACKLE_LEVELS.map((l) => ({ label: TACKLE_LEVEL_LABELS[l], value: l })),
              defaultValue: 'econom',
            }),
            specs: fields.text({
              label: 'Характеристики',
              description: 'Коротко: «2,4 м, тест 5–25 г, углепластик». Видно на сайте сразу.',
              multiline: true,
              validation: { isRequired: true },
            }),
            price: fields.integer({
              label: 'Цена, ₸',
              description: `Только число, без пробелов и ₸, например 12990. Видна на сайте только после проверки. ${PRICE_TENGE.min}–${PRICE_TENGE.max}.`,
              validation: { min: PRICE_TENGE.min, max: PRICE_TENGE.max },
            }),
            stores: fields.array(
              fields.object({
                store: fields.text({ label: 'Магазин', description: 'Например «Kaspi.kz».', validation: { isRequired: true } }),
                url: httpsUrl({ label: 'Ссылка на товар', description: 'Нажмите «Открыть» и сверьте название модели и цену.' }),
              }),
              {
                label: 'Магазины',
                description: 'Хотя бы один. Видны на сайте только после проверки, с пометкой nofollow.',
                itemLabel: (props) => props.fields.store.value || 'Магазин',
              },
            ),
            sources: fields.array(
              fields.object({
                title: fields.text({ label: 'Название источника', multiline: true, validation: { isRequired: true } }),
                url: httpsUrl({ label: 'Ссылка' }),
              }),
              {
                label: 'Источники характеристик (необязательно)',
                description: 'Страница производителя или каталога. Видны после проверки.',
                itemLabel: (props) => props.fields.title.value || 'Источник',
              },
            ),
            verification: fields.select({
              label: 'Проверено владельцем',
              description:
                '«Да» — когда вы открыли ссылки на магазины, модель там продаётся и цена совпадает. Пока «Нет», сайт пишет «Цены и магазины уточняются».',
              options: [
                { label: 'Нет — черновик', value: 'draft' },
                { label: 'Да — проверено', value: 'verified' },
              ],
              defaultValue: 'draft',
            }),
            checkedAt: isoDate({ label: 'Дата проверки', description: 'Когда сверяли цену. При отметке «Да» поставьте сегодняшнюю.', defaultToday: true }),
          }),
          {
            label: 'Примеры моделей',
            description: `${OPTIONS_PER_ITEM.min}–${OPTIONS_PER_ITEM.max} модели, у каждой свой бюджет, по порядку: эконом, средний, выше среднего.`,
            itemLabel: (props) =>
              `${props.fields.name.value || 'Без названия'} — ${props.fields.verification.value === 'verified' ? 'проверено' : 'черновик'}`,
          },
        ),
      }),
      {
        label: 'Пункты подборки',
        description: 'Пустой список — страницы подборки не будет.',
        itemLabel: (props) => props.fields.name.fields.ru.value || 'Пункт',
      },
    ),
    file: fileName({ label: 'Имя файла', description: 'Адрес страницы /snasti/<имя>/, например spinning. ' + TECH }),
  },
});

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
      'Проверка данных': ['bans', 'places', 'shops', 'tackle'],
      Статьи: ['articlesRu', 'articlesKk'],
      Справочники: ['fish', 'cities', 'waterbodies', 'regions'],
    },
  },
  collections: { bans, places, shops, tackle, cities, regions, fish, articlesRu: articles('ru'), articlesKk: articles('kk') },
  singletons: { waterbodies: waterbodiesSingleton },
});
