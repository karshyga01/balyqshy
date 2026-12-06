// Kazakh UI strings (official Cyrillic). Keys and {placeholders} mirror ru.ts.
// Common Russian fishing terms are kept where people actually use them.
// Proofread in Task 16 (natural modern Kazakh, official Cyrillic).
import type { Dict } from './ru';

export const kk: Dict = {
  'site.name': 'Балықшы',
  'site.tagline': 'Қазақстанда балық аулау',
  'site.description': 'Қазақстан өңірлері бойынша балық аулауға тыйым мерзімдері, қабу болжамы және әуесқой балық аулау ережелері.',
  'site.home': 'Балықшы — басты бет',
  'a11y.skip': 'Негізгі мазмұнға өту',

  'nav.bans': 'Тыйымдар',
  'nav.forecast': 'Қабу болжамы',
  'nav.rules': 'Ережелер',
  'nav.guides': 'Нұсқаулықтар',
  'nav.bite': 'Қабу',
  'nav.label': 'Бөлімдер',
  'footer.privacy': 'Құпиялылық',
  'footer.contacts': 'Байланыс',

  'lang.ru': 'Русский',
  'lang.kk': 'Қазақша',
  'lang.switch': 'Тіл',
  'lang.switch.label': 'Сайт тілі',

  'ban.status.banned': 'Балық аулауға тыйым салынған',
  'ban.status.partial': 'Ішінара шектеулер қолданылады',
  'ban.status.allowed': 'Қазір маусымдық тыйым жоқ',
  'ban.status.reference':
    '{year} жылғы мерзімдер әлі тексерілмеген. {prevYear} жылғы мерзімдер тек бағдар ретінде көрсетілген.',
  'ban.status.unknown': 'Деректер нақтылануда',
  'ban.asOf': '{date} жағдай бойынша',
  'ban.checkedAt': 'Тексерілген күні: {date}',
  'ban.source': 'Дереккөз',
  'ban.until': '{date} дейін қолданылады',
  'ban.next': 'Келесі тыйым басталатын күн: {date}',
  'ban.reference.notPublished': '{year} жылға арналған бұйрық әлі жарияланбаған.',
  'ban.reference.banned': 'Өткен жылы осы күндері тыйым қолданылған',
  'ban.reference.partial': 'Өткен жылы осы күндері шектеулер қолданылған',
  'ban.reference.free': 'Өткен жылы осы күндері тыйым болмаған',
  'ban.doc.unknown': 'өңіріңіз бойынша уәкілетті органның бұйрығы',
  'ban.scope.full': 'Толық тыйым',
  'ban.scope.partial': 'Ішінара тыйым',

  'bite.1': 'Қабу нашар',
  'bite.2': 'Қабу әлсіз',
  'bite.3': 'Қабу орташа',
  'bite.4': 'Қабу жақсы',
  'bite.5': 'Қабу өте жақсы',
  'bite.reason.pressure': 'Атмосфералық қысым күрт өзгеруде',
  'bite.reason.wind': 'Қатты жел',
  'bite.reason.temp': 'Температура қолайсыз',
  'bite.reason.precip': 'Қатты жауын-шашын',
  'bite.reason.moon': 'Ай фазасы қолайсыз',
  'bite.reason.good': 'Ауа райы тұрақты',

  'weekday.0': 'Жексенбі',
  'weekday.1': 'Дүйсенбі',
  'weekday.2': 'Сейсенбі',
  'weekday.3': 'Сәрсенбі',
  'weekday.4': 'Бейсенбі',
  'weekday.5': 'Жұма',
  'weekday.6': 'Сенбі',
  'moon.0': 'Жаңа ай',
  'moon.1': 'Өсіп келе жатқан орақ ай',
  'moon.2': 'Бірінші ширек',
  'moon.3': 'Өсіп келе жатқан ай',
  'moon.4': 'Толған ай',
  'moon.5': 'Кеміп бара жатқан ай',
  'moon.6': 'Соңғы ширек',
  'moon.7': 'Кеміп бара жатқан орақ ай',

  'forecast.unavailable': 'Болжам уақытша қолжетімсіз',
  'forecast.updatedAt': 'Жаңартылды: {time}',
  'met.attribution': 'Ауа райы деректері: MET Norway, CC BY 4.0',

  'cookie.text':
    'Қай беттердің пайдалы екенін түсіну үшін біз Яндекс Метриканың cookie файлдарын қолданамыз. Метрика тек сіздің келісіміңізден кейін қосылады.',
  'cookie.accept': 'Қабылдау',
  'cookie.more': 'Толығырақ',

  disclaimer: 'Ақпарат анықтамалық сипатта. Ресми дереккөз — {doc}. Жолға шығар алдында тексеріңіз.',
};
