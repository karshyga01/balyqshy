// Kazakh UI strings (official Cyrillic). Keys and {placeholders} mirror ru.ts.
// Common Russian fishing terms are kept where people actually use them.
// Proofreading of these strings is scheduled for Task 16.
import type { Dict } from './ru';

export const kk: Dict = {
  'site.name': 'Балықшы',

  'nav.bans': 'Тыйымдар',
  'nav.forecast': 'Қабу болжамы',
  'nav.rules': 'Ережелер',
  'nav.guides': 'Нұсқаулықтар',

  'lang.ru': 'Русский',
  'lang.kk': 'Қазақша',
  'lang.switch': 'Тіл',

  'ban.status.banned': 'Балық аулауға тыйым салынған',
  'ban.status.partial': 'Ішінара шектеулер қолданылады',
  'ban.status.allowed': 'Қазір маусымдық тыйым жоқ',
  'ban.status.reference':
    '{year} жылғы мерзімдер әлі тексерілмеген. {prevYear} жылғы мерзімдер тек бағдар ретінде көрсетілген.',
  'ban.status.unknown': 'Деректер нақтылануда',
  'ban.asOf': '{date} жағдай бойынша',
  'ban.checkedAt': 'Тексерілген күні: {date}',
  'ban.source': 'Дереккөз',

  'bite.1': 'Қабу нашар',
  'bite.2': 'Қабу әлсіз',
  'bite.3': 'Қабу орташа',
  'bite.4': 'Қабу жақсы',
  'bite.5': 'Қабу өте жақсы',
  'bite.reason.pressure': 'Қысым күрт өзгеруде',
  'bite.reason.wind': 'Қатты жел',
  'bite.reason.temp': 'Температура қолайсыз',
  'bite.reason.precip': 'Жауын-шашын көп',
  'bite.reason.moon': 'Айдың фазасы қолайсыз',
  'bite.reason.good': 'Ауа райы тұрақты',

  'forecast.unavailable': 'Болжам уақытша қолжетімсіз',
  'forecast.updatedAt': 'Жаңартылды: {time}',
  'met.attribution': 'Ауа райы деректері: MET Norway, CC BY 4.0',

  'cookie.text':
    'Қай беттердің пайдалы екенін түсіну үшін Яндекс Метриканың cookie файлдарын қолданамыз. Метрика тек сіздің келісіміңізден кейін қосылады.',
  'cookie.accept': 'Қабылдау',
  'cookie.more': 'Толығырақ',

  disclaimer: 'Ақпарат анықтамалық сипатта. Ресми дереккөз — {doc}. Жолға шығар алдында тексеріңіз.',
};
