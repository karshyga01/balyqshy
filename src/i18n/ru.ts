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
  'site.tagline': 'рыбалка в Казахстане',
  'site.description': 'Сроки запретов на рыбалку, прогноз клёва и правила любительской рыбалки по регионам Казахстана.',
  'site.home': 'Балықшы — на главную',
  'a11y.skip': 'Перейти к содержанию',

  'nav.bans': 'Запреты',
  'nav.forecast': 'Прогноз клёва',
  'nav.rules': 'Правила',
  'nav.guides': 'Гайды',
  // Short header label for the forecast section.
  'nav.bite': 'Клёв',
  'nav.label': 'Разделы',
  'footer.privacy': 'Конфиденциальность',
  'footer.contacts': 'Контакты',

  // Language names are shown in their own language in the switcher.
  'lang.ru': 'Русский',
  'lang.kk': 'Қазақша',
  'lang.switch': 'Язык',
  'lang.switch.label': 'Язык сайта',

  'ban.status.banned': 'Рыбалка запрещена',
  'ban.status.partial': 'Действуют частичные ограничения',
  'ban.status.allowed': 'Сезонного запрета сейчас нет',
  'ban.status.reference':
    'Сроки на {year} год ещё не проверены. Показаны сроки {prevYear} года — только как ориентир.',
  'ban.status.unknown': 'Данные уточняются',
  'ban.asOf': 'на {date}',
  'ban.checkedAt': 'Проверено {date}',
  'ban.source': 'Источник',
  'ban.until': 'Действует до {date}',
  'ban.next': 'Ближайший запрет начнётся {date}',
  'ban.reference.notPublished': 'Приказ на {year} год ещё не опубликован.',
  'ban.reference.banned': 'По прошлому году в эти даты действовал запрет',
  'ban.reference.partial': 'По прошлому году в эти даты действовали ограничения',
  'ban.reference.free': 'По прошлому году в эти даты запрета не было',
  'ban.doc.unknown': 'приказ уполномоченного органа по вашему региону',
  'ban.scope.full': 'Полный запрет',
  'ban.scope.partial': 'Частичный запрет',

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

  'weekday.0': 'Воскресенье',
  'weekday.1': 'Понедельник',
  'weekday.2': 'Вторник',
  'weekday.3': 'Среда',
  'weekday.4': 'Четверг',
  'weekday.5': 'Пятница',
  'weekday.6': 'Суббота',
  'moon.0': 'Новолуние',
  'moon.1': 'Растущий серп',
  'moon.2': 'Первая четверть',
  'moon.3': 'Растущая луна',
  'moon.4': 'Полнолуние',
  'moon.5': 'Убывающая луна',
  'moon.6': 'Последняя четверть',
  'moon.7': 'Убывающий серп',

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
