// Packing checklists of /chek-list/ and /kk/tizim/. Item ids are stored in the visitor's browser
// (localStorage, see src/components/tools/Checklist.ts), so never rename an id: a renamed item loses its tick.
// Winter safety items follow the published guides «Зимняя рыбалка для новичка» and «Что взять на зимнюю
// рыбалку» (Правила безопасности на водоёмах, п. 46–48): spasalki, vest, rope 12 m, pole 2 m, whistle, phone.
import type { L10n } from '../types';

export const CHECKLIST_IDS = ['winter', 'summer', 'overnight', 'kids'] as const;
export type ChecklistId = (typeof CHECKLIST_IDS)[number];

export const GROUP_IDS = ['safety', 'tackle', 'clothes', 'food', 'other'] as const;
export type GroupId = (typeof GROUP_IDS)[number];

export interface ChecklistItem {
  /** Latin slug, unique within its list. */
  id: string;
  label: L10n;
}

export interface Checklist {
  id: ChecklistId;
  /** URL fragment of the list: /chek-list/#zima. */
  anchor: string;
  groups: { id: GroupId; items: ChecklistItem[] }[];
}

const i = (id: string, ru: string, kk: string): ChecklistItem => ({ id, label: { ru, kk } });

// Items shared by several lists (same id everywhere, so a tick means the same thing).
const ID_CARD = i('udostoverenie', 'Удостоверение личности', 'Жеке куәлік');
const PERMIT = i('putevka', 'Путёвка, если водоём платный', 'Ақылы су айдыны болса — жолдама');
const BANS = i('proverit-zapret', 'Проверить, нет ли запрета на водоёме', 'Су айдынында тыйым жоқ екенін тексеру');
const TELL = i(
  'skazat-blizkim',
  'Сказать близким, куда едете и когда вернётесь',
  'Жақындарыңызға қайда баратыныңызды және қашан оралатыныңызды айту',
);
const PHONE = i('telefon', 'Заряженный телефон и пауэрбанк', 'Зарядталған телефон және пауэрбанк');
const FIRST_AID = i('aptechka', 'Аптечка и личные лекарства', 'Дәрі қобдишасы және жеке дәрілер');
const REPELLENT = i('repellent', 'Средство от комаров и клещей', 'Маса мен кенеге қарсы құрал');
const SUNSCREEN = i('krem-ot-solntsa', 'Солнцезащитный крем', 'Күннен қорғайтын крем');
const VEST_BOAT = i('zhilet-lodka', 'Спасательный жилет, если ловите с лодки', 'Қайықтан ауласаңыз — құтқару жилеті');
const GARBAGE = i('meshki-musor', 'Мешки для мусора', 'Қоқыс қаптары');
const WIPES = i('salfetki', 'Влажные салфетки', 'Ылғал майлықтар');
const KNIFE = i('nozh', 'Нож', 'Пышақ');
const CHAIR = i('stul', 'Складной стул', 'Жиналмалы орындық');
const SPARE_TACKLE = i(
  'zapas-snastey',
  'Запасные крючки, леска, грузила, поплавки',
  'Қосалқы ілмектер, леска, салмақтар, қалтқылар',
);
const LANDING_NET = i('podsak', 'Подсак', 'Подсак');
const KEEPNET = i('sadok', 'Садок или кукан для улова', 'Олжаға арналған садок не кукан');
const EXTRACTOR = i('ekstraktor', 'Экстрактор, ножницы или кусачки', 'Экстрактор, қайшы не кескіш');
const CAP = i('kepka', 'Кепка или панама', 'Кепка не панама');
const GLASSES = i('ochki', 'Солнцезащитные очки', 'Күннен қорғайтын көзілдірік');
const RAINCOAT = i('dozhdevik', 'Ветровка или дождевик', 'Желқағар не жаңбырлық');
const WATER = i('voda', 'Питьевая вода с запасом', 'Артығымен ауыз су');
const SNACKS = i('perekusy', 'Перекусы: орехи, сухофрукты, курт, печенье', 'Жеңіл тағам: жаңғақ, кептірілген жеміс, құрт, печенье');

export const CHECKLISTS: Checklist[] = [
  {
    id: 'winter',
    anchor: 'zima',
    groups: [
      {
        id: 'safety',
        items: [
          ID_CARD,
          PERMIT,
          BANS,
          i('naparnik', 'Напарник: на лёд не ходят в одиночку', 'Серік: мұзға жалғыз шықпайды'),
          TELL,
          i('spasalki', 'Спасалки — на шее или на груди, не в ящике', 'Спасалка — жәшікте емес, мойында не кеудеде'),
          i('zhilet', 'Спасательный жилет', 'Құтқару жилеті'),
          i('verevka', 'Верёвка от 11 мм, длиной от 12 м', 'Арқан: жуандығы 11 мм-ден, ұзындығы 12 м-ден кем емес'),
          i('palka', 'Палка длиной от 2 м', 'Ұзындығы 2 м-ден кем емес таяқ'),
          i('svistok', 'Свисток', 'Ысқырық'),
          i(
            'telefon-paket',
            'Телефон в водонепроницаемом пакете и пауэрбанк',
            'Су өткізбейтін пакеттегі телефон және пауэрбанк',
          ),
          i('peshnya', 'Пешня — проверять лёд перед каждым шагом', 'Пешня — әр қадам алдында мұзды тексеру үшін'),
          i('fonar', 'Налобный фонарь', 'Маңдай шамы'),
          FIRST_AID,
        ],
      },
      {
        id: 'tackle',
        items: [
          i('ledobur', 'Ледобур и запасные ножи к нему', 'Мұз бұрғысы және оның қосалқы пышақтары'),
          i('cherpak', 'Черпак', 'Шөміш'),
          i('yashchik', 'Ящик или складной стул', 'Жәшік не жиналмалы орындық'),
          i('udochki', '2–3 зимние удочки с кивками', 'Кивокты 2–3 қысқы қармақ'),
          i('primanki', 'Мормышки, балансиры, блёсны, запасная леска', 'Мормышкалар, балансирлер, блесналар, қосалқы леска'),
          i('motyl', 'Мотыль — во внутреннем кармане, чтобы не замёрз', 'Мотыль — қатып қалмас үшін ішкі қалтада'),
          i('zherlitsy', 'Жерлицы, если ловите щуку на живца', 'Шортанды тірі жеммен ауласаңыз — жерлицалар'),
          EXTRACTOR,
        ],
      },
      {
        id: 'clothes',
        items: [
          i('termobelyo', 'Термобельё (не хлопок)', 'Термоіш киім (мақта емес)'),
          i('flis', 'Флисовая кофта или тонкий пуховик', 'Флис кофта не жұқа пуховик'),
          i('kostyum', 'Зимний костюм от ветра', 'Желден қорғайтын қысқы костюм'),
          i('obuv-zima', 'Зимняя обувь со съёмным вкладышем', 'Ішпегі алынатын қысқы аяқ киім'),
          i('noski', 'Запасные носки', 'Қосалқы шұлық'),
          i('perchatki', 'Тонкие перчатки и тёплые варежки, запасная пара', 'Жұқа қолғап пен жылы биялай, қосалқы жұбы'),
          i('shapka', 'Шапка и бафф или балаклава', 'Бөрік және бафф не балаклава'),
          GLASSES,
          i('suhaya-odezhda', 'Сухая одежда в непромокаемом мешке', 'Су өткізбейтін қаптағы құрғақ киім'),
          i('grelki', 'Химические грелки для рук и ног', 'Қол мен аяққа арналған химиялық жылытқыштар'),
        ],
      },
      {
        id: 'food',
        items: [
          i('termos', 'Термос с горячим чаем', 'Ыстық шай құйылған термос'),
          i('pishchevoy-termos', 'Пищевой термос с супом или кашей', 'Сорпа не ботқа салынған тамақ термосы'),
          i('buterbrody', 'Бутерброды, баурсаки, лепёшка', 'Бутерброд, бауырсақ, нан'),
          SNACKS,
        ],
      },
      {
        id: 'other',
        items: [
          i('sanki', 'Санки или волокуша', 'Шана'),
          i('kovrik', 'Коврик-пенка под ноги', 'Аяқ астына көбік төсеніш'),
          GARBAGE,
          i('krem-veter', 'Крем для лица, рук и губ от ветра', 'Бет, қол және ерінге желден қорғайтын крем'),
        ],
      },
    ],
  },
  {
    id: 'summer',
    anchor: 'leto',
    groups: [
      {
        id: 'safety',
        items: [ID_CARD, PERMIT, BANS, TELL, PHONE, FIRST_AID, REPELLENT, SUNSCREEN, VEST_BOAT],
      },
      {
        id: 'tackle',
        items: [
          i(
            'udochki-leto',
            'Удочки: поплавочная, фидер или спиннинг',
            'Қармақтар: қалтқылы, фидер не спиннинг',
          ),
          SPARE_TACKLE,
          i('primanki-spinning', 'Приманки для спиннинга', 'Спиннингке арналған жасанды жемдер'),
          i('nazhivka', 'Наживка: червь, опарыш, кукуруза', 'Жем: құрт, опарыш, жүгері'),
          i('prikormka', 'Прикормка', 'Прикормка'),
          LANDING_NET,
          KEEPNET,
          EXTRACTOR,
          i('podstavki', 'Подставки для удочек', 'Қармақ тіреуіштері'),
          CHAIR,
        ],
      },
      {
        id: 'clothes',
        items: [
          CAP,
          GLASSES,
          i(
            'dlinnyy-rukav',
            'Лёгкая одежда с длинным рукавом от солнца и комаров',
            'Күн мен масадан қорғайтын жеңі ұзын жеңіл киім',
          ),
          RAINCOAT,
          i('obuv-leto', 'Удобная обувь, которая не боится воды', 'Судан қорықпайтын ыңғайлы аяқ киім'),
          i('smena', 'Сменная одежда и носки', 'Ауыстыратын киім мен шұлық'),
        ],
      },
      {
        id: 'food',
        items: [
          WATER,
          i('eda-den', 'Еда на день', 'Бір күнге тамақ'),
          SNACKS,
          i('holodilnik', 'Сумка-холодильник', 'Салқындатқыш сөмке'),
        ],
      },
      {
        id: 'other',
        items: [GARBAGE, WIPES, KNIFE, i('fonarik', 'Фонарик, если задержитесь до темноты', 'Кешке дейін қалсаңыз — қалта шамы')],
      },
    ],
  },
  {
    id: 'overnight',
    anchor: 'nochevka',
    groups: [
      {
        id: 'safety',
        items: [
          ID_CARD,
          PERMIT,
          BANS,
          TELL,
          PHONE,
          FIRST_AID,
          REPELLENT,
          VEST_BOAT,
          i('nalobnyy-fonar', 'Налобный фонарь и запасные батарейки', 'Маңдай шамы және қосалқы батареялар'),
        ],
      },
      {
        id: 'tackle',
        items: [
          i('udochki-noch', 'Удочки: фидер, донка или поплавочная', 'Қармақтар: фидер, донка не қалтқылы'),
          SPARE_TACKLE,
          i('nazhivka-zapas', 'Наживка и прикормка на все дни', 'Барлық күнге жем және прикормка'),
          i('signalizatory', 'Сигнализаторы поклёвки для ночи', 'Түнгі қабуға арналған сигнализаторлар'),
          i('podstavki-noch', 'Подставки или род-под', 'Қармақ тіреуіштері не род-под'),
          LANDING_NET,
          KEEPNET,
          EXTRACTOR,
        ],
      },
      {
        id: 'clothes',
        items: [
          i('teplaya-odezhda', 'Тёплая одежда на ночь: у воды ночью холодно', 'Түнге жылы киім: түнде су жағасы салқын'),
          i('odezhda-son', 'Сухая одежда для сна', 'Ұйықтауға арналған құрғақ киім'),
          RAINCOAT,
          i('obuv-smennaya', 'Сменная обувь', 'Ауыстыратын аяқ киім'),
          i('shapka-noch', 'Шапка и тёплые носки', 'Бөрік және жылы шұлық'),
          CAP,
        ],
      },
      {
        id: 'food',
        items: [
          i('voda-noch', 'Вода для питья и готовки — больше, чем кажется нужным', 'Ішуге және ас пісіруге су — керегінен көбірек'),
          i('eda-dni', 'Еда на все дни и запас на один приём пищи', 'Барлық күнге тамақ және бір реттік қор'),
          i('chay', 'Чай, кофе, сахар', 'Шай, кофе, қант'),
          SNACKS,
          i('holodilnik-noch', 'Сумка-холодильник', 'Салқындатқыш сөмке'),
        ],
      },
      {
        id: 'other',
        items: [
          i('palatka', 'Палатка', 'Шатыр'),
          i('spalnik', 'Спальник по погоде', 'Ауа райына сай ұйықтау қабы'),
          i('kovrik-son', 'Коврик для сна', 'Ұйықтауға арналған төсеніш'),
          i('gorelka', 'Горелка и газ — готовить на берегу', 'Жанарғы мен газ — жағада ас пісіру үшін'),
          i('posuda', 'Котелок, кружка, ложка', 'Қазан, саптыаяқ, қасық'),
          i('spichki', 'Спички или зажигалка', 'Сіріңке не оттық'),
          KNIFE,
          GARBAGE,
          i('tualetnaya-bumaga', 'Туалетная бумага', 'Дәретхана қағазы'),
          WIPES,
        ],
      },
    ],
  },
  {
    id: 'kids',
    anchor: 'deti',
    groups: [
      {
        id: 'safety',
        items: [
          i('detskiy-zhilet', 'Детский спасательный жилет по размеру', 'Өлшеміне сай балалар құтқару жилеті'),
          i('vzroslyy-ryadom', 'Взрослый рядом с ребёнком всё время у воды', 'Су жағасында бала қасында үнемі ересек адам'),
          ID_CARD,
          BANS,
          TELL,
          PHONE,
          i('aptechka-deti', 'Аптечка с детскими лекарствами', 'Балалар дәрілері бар дәрі қобдишасы'),
          i('repellent-deti', 'Детское средство от комаров', 'Балаларға арналған масаға қарсы құрал'),
          SUNSCREEN,
        ],
      },
      {
        id: 'tackle',
        items: [
          i('detskaya-udochka', 'Лёгкая короткая удочка для ребёнка', 'Балаға арналған жеңіл қысқа қармақ'),
          i('nazhivka-deti', 'Простая наживка: червь или опарыш', 'Қарапайым жем: құрт не опарыш'),
          SPARE_TACKLE,
          LANDING_NET,
          i('vederko', 'Ведёрко, чтобы рассмотреть улов', 'Олжаны қарауға шелек'),
          CHAIR,
        ],
      },
      {
        id: 'clothes',
        items: [
          i('sloy-teplee', 'Одежда на слой теплее, чем у взрослого', 'Ересектердікінен бір қабат жылырақ киім'),
          i('smena-polnaya', 'Полная смена одежды и обуви', 'Толық ауыстыратын киім мен аяқ киім'),
          i('varezhki', 'Зимой — две пары варежек', 'Қыста — екі жұп биялай'),
          i('panama-deti', 'Летом — панама', 'Жазда — панама'),
          RAINCOAT,
        ],
      },
      {
        id: 'food',
        items: [
          i('perekusy-deti', 'Больше перекусов, чем кажется нужным', 'Керегінен көбірек жеңіл тағам'),
          i('termos-sladkiy', 'Сладкий горячий чай в термосе', 'Термостағы тәтті ыстық шай'),
          WATER,
        ],
      },
      {
        id: 'other',
        items: [
          WIPES,
          i('paket-mokroe', 'Пакет для мокрых вещей', 'Ылғал киімге арналған пакет'),
          i('igrushka', 'Книжка или игрушка, если клёва нет', 'Қабу болмаса — кітап не ойыншық'),
          GARBAGE,
        ],
      },
    ],
  },
];

/** Every item of a list, in page order. */
export function checklistItems(list: Checklist): ChecklistItem[] {
  return list.groups.flatMap((g) => g.items);
}
