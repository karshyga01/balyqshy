// Russian UI strings. This file is the source of keys: kk.ts must define every key.
//
// Placeholders: `{name}` tokens are filled by `t(lang, key, { name: value })`
// (src/i18n/index.ts). Both languages must use the same set of tokens:
//   {doc}      — official source document, e.g. «приказ МСХ РК № 78 от 03.03.2026»
//   {date}     — date already formatted for display, e.g. «12.05.2027»
//   {time}     — date and time already formatted, e.g. «12.05 14:30»
//   {year}, {prevYear} — calendar years
export const ru = {
  'site.name': 'Балықшы',

  'nav.bans': 'Запреты',
  'nav.forecast': 'Прогноз клёва',
  'nav.rules': 'Правила',
  'nav.guides': 'Гайды',

  // Language names are shown in their own language in the switcher.
  'lang.ru': 'Русский',
  'lang.kk': 'Қазақша',
  'lang.switch': 'Язык',

  'ban.status.banned': 'Рыбалка запрещена',
  'ban.status.partial': 'Действуют частичные ограничения',
  'ban.status.allowed': 'Сезонного запрета сейчас нет',
  'ban.status.reference':
    'Сроки на {year} год ещё не проверены. Показаны сроки {prevYear} года — только как ориентир.',
  'ban.status.unknown': 'Данные уточняются',
  'ban.asOf': 'на {date}',
  'ban.checkedAt': 'Проверено {date}',
  'ban.source': 'Источник',

  'bite.1': 'Плохой клёв',
  'bite.2': 'Слабый клёв',
  'bite.3': 'Средний клёв',
  'bite.4': 'Хороший клёв',
  'bite.5': 'Отличный клёв',
  'bite.reason.pressure': 'Резко меняется давление',
  'bite.reason.wind': 'Сильный ветер',
  'bite.reason.temp': 'Неблагоприятная температура',
  'bite.reason.precip': 'Сильные осадки',
  'bite.reason.moon': 'Неблагоприятная фаза луны',
  'bite.reason.good': 'Погода стабильная',

  'forecast.unavailable': 'Прогноз временно недоступен',
  'forecast.updatedAt': 'Обновлено {time}',
  'met.attribution': 'Данные погоды: MET Norway, CC BY 4.0',

  'cookie.text':
    'Мы используем cookies Яндекс Метрики, чтобы понимать, какие страницы полезны. Метрика включается только после вашего согласия.',
  'cookie.accept': 'Принять',
  'cookie.more': 'Подробнее',

  disclaimer: 'Информация справочная. Официальный источник — {doc}. Проверяйте перед выездом.',
} as const;

export type DictKey = keyof typeof ru;
/** Every language must provide every key; values are free strings. */
export type Dict = Record<DictKey, string>;
