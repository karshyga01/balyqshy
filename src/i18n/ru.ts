// Russian UI strings. This file is the source of keys: kk.ts must define every key.
//
// Placeholders: `{name}` tokens are filled by `t(lang, key, { name: value })`
// (src/i18n/index.ts). Both languages must use the same set of tokens:
//   {doc}      — official source document, e.g. «приказ МСХ РК № 78 от 03.03.2026»
//   {date}     — date already formatted for display, e.g. «12.05.2027»
//   {time}     — date and time already formatted, e.g. «12.05 14:30»
//   {year}, {prevYear} — calendar years
//   {where}    — region or city in the locative (Region/City.nameIn), e.g. «в Карагандинской области», «в Караганде»
//   {city}     — city as a forecast heading needs it: ru — locative «в Караганде», kk — nominative «Қарағанды»
//   {stars}    — bite score 1–5
//   {day}      — «Сегодня», «Завтра» or a date «08.12»
//   {value}    — number already formatted for display, e.g. «−4,5»
//   {weight}, {min}, {max}, {riseBefore}, {riseAfter}, {setBefore}, {setAfter} — bite heuristic settings (weights.ts)
export const ru = {
  'site.name': 'Balyqshy',
  'site.tagline': 'рыбалка в Казахстане',
  'site.description': 'Сроки запретов на рыбалку, прогноз клёва и правила любительской рыбалки по регионам Казахстана.',
  'site.home': 'Balyqshy — на главную',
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
  'crumbs.label': 'Навигационная цепочка',
  'crumbs.home': 'Главная',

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
  // A green status built on {date} (DD.MM) once that day is over (src/components/bans/staleGreen.ts).
  'ban.stale': 'Статус на {date} — откройте страницу области',
  'ban.stale.chip': 'Статус на {date}',
  'ban.source': 'Источник',
  'ban.source.date': 'Дата документа: {date}',
  'ban.until': 'Действует до {date}',
  'ban.next': 'Ближайший запрет начнётся {date}',
  'ban.reference.notPublished': 'Приказ на {year} год ещё не опубликован.',
  'ban.reference.banned': 'По прошлому году в эти даты действовал запрет',
  'ban.reference.partial': 'По прошлому году в эти даты действовали ограничения',
  'ban.reference.free': 'По прошлому году в эти даты запрета не было',
  'ban.doc.unknown': 'приказ уполномоченного органа по вашему региону',
  'ban.scope.full': 'Полный запрет',
  'ban.scope.partial': 'Частичный запрет',
  'ban.h1': 'Запрет на рыбалку {where} {year}',
  'ban.description':
    'Сроки запрета на рыбалку {where} в {year} году: что запрещено и что разрешено, штрафы, ссылки на официальные приказы.',
  'ban.index.h1': 'Запреты на рыбалку в Казахстане {year}',
  'ban.index.description':
    'Сроки запретов на рыбалку по всем областям Казахстана, Астане, Алматы и Шымкенту в {year} году — со ссылками на приказы.',
  'ban.index.lead':
    'Выберите область или город. Статус — на {date}; на странице региона он обновляется по сегодняшней дате.',
  'ban.status.title': 'Статус запрета',
  'ban.active.title': 'Сейчас действует',
  'ban.active.reference': 'В прошлом году в эти даты действовало',
  'ban.allowed': 'Разрешено',
  'ban.notes.title': 'Важно',
  'ban.periods.title': 'Сроки запрета в {year} году',
  'ban.col.dates': 'Сроки',
  'ban.col.where': 'Где',
  'ban.col.what': 'Что запрещено',
  'ban.col.allowed': 'Что разрешено',
  'ban.sources.title': 'Первоисточники',
  'ban.fines.title': 'Штрафы',
  'ban.faq.title': 'Частые вопросы',
  'ban.faq.when': 'Когда запрет?',
  'ban.faq.allowed': 'Что разрешено во время запрета?',
  'ban.faq.fines': 'Какой штраф?',
  'ban.faq.unknown':
    'Проверенных сроков запрета для этого региона пока нет. Мы добавим их после сверки с официальным приказом.',
  'ban.faq.allowed.none':
    'Исключения для любительской рыбалки, если они есть, указаны в таблице сроков. В остальном в сроки запрета ловить на указанных водоёмах нельзя.',
  'ban.faq.fines.none':
    'Штрафы за нарушение правил рыболовства установлены статьёй 383 КоАП РК. Размер считается в МРП текущего года.',
  // Short status labels for the region list.
  'ban.chip.banned': 'Запрет',
  'ban.chip.partial': 'Ограничения',
  'ban.chip.allowed': 'Без запрета',
  'ban.chip.reference': 'Ориентир {prevYear}',
  'ban.chip.unknown': 'Уточняется',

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
  'forecast.unavailable.more':
    'Сервис погоды не ответил, когда сайт обновлялся. Загляните позже, а пока ниже — описание, водоёмы и статус запрета.',
  'forecast.updatedAt': 'Обновлено {time}',
  'forecast.stale': 'Свежий прогноз получить не удалось — показаны данные от {time}.',
  'forecast.h1': 'Прогноз клёва {city} на 5 дней',
  'forecast.description':
    'Прогноз клёва {city} на 5 дней: оценка от 1 до 5, лучшее время, давление, ветер, температура и луна. Ближайшие водоёмы и сроки запрета.',
  'forecast.index.h1': 'Прогноз клёва по городам Казахстана',
  'forecast.index.description':
    'Прогноз клёва на 5 дней для 20 городов Казахстана: оценка от 1 до 5, давление, ветер и луна по данным MET Norway.',
  'forecast.index.lead': 'Выберите город. Рядом — оценка клёва на сегодня.',
  'forecast.index.noData': 'нет прогноза',
  'forecast.score': '{day}: {stars} из 5',
  'forecast.when.today': 'Сегодня',
  'forecast.when.tomorrow': 'Завтра',
  'forecast.days.title': 'Клёв на 5 дней',
  'forecast.best': 'Лучшее время',
  'forecast.temp': 'Воздух',
  'forecast.wind': 'Ветер',
  'forecast.pressure': 'Давление',
  'forecast.precip': 'Осадки',
  'forecast.moon': 'Луна',
  'forecast.sun': 'Восход и закат',
  'forecast.value.temp': '{value} °C',
  'forecast.value.wind': 'до {value} м/с',
  'forecast.value.pressure': '{value} гПа',
  'forecast.value.precip': '{value} мм',
  'forecast.trend.up': 'растёт',
  'forecast.trend.down': 'падает',
  'forecast.trend.flat': 'стабильно',
  'forecast.note': 'Оценка клёва — ориентир, а не гарантия.',
  'forecast.how.title': 'Как считается оценка',
  'forecast.how.lead': 'Оценка от 1 до 5 складывается из пяти факторов погоды. У каждого фактора свой вес:',
  'forecast.how.pressure':
    'Давление — {weight}%. Лучше всего, когда за сутки оно меняется не больше чем на {max} гПа; резкое падение снижает оценку.',
  'forecast.how.wind': 'Ветер — {weight}%. Лучше всего от {min} до {max} м/с.',
  'forecast.how.temp': 'Температура — {weight}%. Лучше всего, когда за сутки она меняется не больше чем на {max} °C.',
  'forecast.how.precip': 'Осадки — {weight}%. Лучше всего до {max} мм за день.',
  'forecast.how.moon': 'Луна — {weight}%. Выше всего в новолуние и полнолуние.',
  'forecast.how.windows':
    'Лучшее время — утром (за {riseBefore} ч до восхода и {riseAfter} ч после) и вечером (за {setBefore} ч до заката и {setAfter} ч после).',
  'forecast.about.title': 'Рыбалка {where}',
  'forecast.waters.title': 'Ближайшие водоёмы',
  'forecast.ban.title': 'Запрет {where}',
  'forecast.ban.link': 'Сроки запрета и первоисточники',
  'met.attribution': 'Данные погоды: MET Norway, CC BY 4.0',

  'home.city': 'Ваш город:',
  'home.city.list': 'Выберите город',
  'home.forecastLink': 'Прогноз на 5 дней',
  'home.noForecast': 'Сервис погоды не ответил. Загляните позже.',
  'home.ban.title': 'Можно ли ловить сегодня',
  'home.popular': 'Популярные города',
  'home.season.label': 'Сезон сейчас',
  'home.season.winter.title': 'Сейчас сезон зимней рыбалки',
  'home.season.winter.text':
    'На водоёмах ловят со льда. Перед выездом посмотрите прогноз ветра и не выходите на лёд в одиночку.',
  'home.season.winter.ice':
    'Проверяйте лёд пешнёй перед каждым шагом. Если лёд пробивается одним ударом, выходить на него нельзя.',
  'home.season.spring.title': 'Весной действуют нерестовые запреты',
  'home.season.spring.text': 'В каждой области свои сроки. Проверьте запрет в своей области перед выездом.',
  'home.season.summer.title': 'Летний сезон',
  'home.season.summer.text':
    'Лучше всего клюёт утром и вечером, в жару рыба уходит на глубину. Выберите день по прогнозу клёва.',
  'home.season.autumn.title': 'Осенний сезон',
  'home.season.autumn.text':
    'Перед зимой рыба активно кормится — хорошее время для ловли хищника. Следите за прогнозом и готовьтесь к первому льду.',
  'home.season.link.guide': 'Гайд для новичка',
  'home.season.link.gear': 'Что взять с собой',
  'home.season.link.ice': 'Правила на льду',
  'home.season.link.bans': 'Запреты по областям',
  'home.season.link.forecast': 'Прогноз клёва по городам',

  'article.rules.h1': 'Правила рыбалки в Казахстане',
  'article.rules.description':
    'Правила любительской рыбалки в Казахстане простым языком: где и чем можно ловить, лёд, разрешения, путёвки и штрафы — со ссылками на законы.',
  'article.rules.lead':
    'Законы и приказы о любительской рыбалке простым языком. У каждой статьи есть ссылки на официальные документы и дата обновления.',
  'article.guides.h1': 'Гайды по рыбалке',
  'article.guides.description':
    'Гайды по рыбалке в Казахстане для новичков и опытных рыбаков: зимняя рыбалка, снаряжение, безопасность на льду.',
  'article.guides.lead':
    'Практические советы для рыбалки в Казахстане. У каждого гайда указан уровень: новичок, любитель или фишки.',
  'article.empty': 'Статьи скоро появятся. А пока посмотрите сроки запретов и прогноз клёва.',
  // Shown on an empty section index when the section has articles in the other language; a link to them follows.
  'article.empty.other': 'Статьи этого раздела уже есть на казахском языке:',
  'article.updated': 'Обновлено {date}',
  'article.sources.title': 'Источники',
  'article.level': 'Уровень',
  'article.level.novichok': 'Новичок',
  'article.level.lyubitel': 'Любитель',
  'article.level.fishki': 'Фишки',

  'cookie.text':
    'Мы используем cookies Яндекс Метрики, чтобы понимать, какие страницы полезны. Метрика включается только после вашего согласия.',
  'cookie.accept': 'Принять',
  'cookie.more': 'Подробнее',
  'cookie.reject': 'Отказаться',
  'cookie.label': 'Согласие на cookies',
  'consent.state.none': 'Вы ещё не сделали выбор, поэтому Метрика выключена.',
  'consent.state.yes': 'Вы разрешили Яндекс Метрику на этом устройстве.',
  'consent.state.no': 'Вы отказались от Яндекс Метрики на этом устройстве.',
  'consent.allow': 'Разрешить Метрику',
  'consent.deny': 'Запретить Метрику',
  'consent.off': 'Сейчас Яндекс Метрика на сайте не подключена, поэтому никакие данные о посещениях не собираются.',

  'privacy.title': 'Политика конфиденциальности',
  'privacy.description': 'Какие данные собирает сайт Balyqshy, зачем, как отказаться от Яндекс Метрики и как с нами связаться.',
  'contacts.title': 'Контакты',
  'contacts.description': 'Как связаться с сайтом Balyqshy: ошибки в сроках запретов, вопросы о данных и сотрудничество.',
  'notFound.title': 'Страница не найдена',
  'notFound.description': 'Такой страницы на сайте Balyqshy нет.',
  'contacts.email': 'Почта:',
  'contacts.email.soon': 'Почта для связи скоро появится.',
  'contacts.note':
    'Мы не даём официальных консультаций по правилам рыболовства: действующие сроки уточняйте в приказах и в территориальной инспекции.',
  'notFound.text': 'Возможно, адрес набран с ошибкой или страница переехала. Вот основные разделы сайта:',

  disclaimer: 'Информация справочная. Официальный источник — {doc}. Проверяйте перед выездом.',
} as const;

export type DictKey = keyof typeof ru;
/** Every language must provide every key; values are free strings. */
export type Dict = Record<DictKey, string>;
