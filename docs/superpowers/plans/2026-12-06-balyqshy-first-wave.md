# Balyqshy — первая волна. План реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** К 28.02.2027 запустить на `balyqshy.com` быстрый двуязычный (RU/KZ) статический сайт: запреты по 20 регионам, прогноз клёва по 20 городам, 3 статьи о правилах, 2 зимних гайда, админка для владельца.

**Architecture:** Astro в режиме static: все публичные страницы собираются заранее. Сервером рендерятся только маршруты админки Keystatic (через адаптер Cloudflare). Данные лежат в YAML/Markdoc-файлах в Git и проверяются Zod-схемами при сборке. Прогноз берётся с api.met.no во время сборки и кэшируется. GitHub Actions собирает и деплоит сайт на Cloudflare при каждом пуше и каждые 3 часа.

**Tech Stack:** Astro (последняя стабильная), TypeScript strict, Tailwind CSS v4 (`@tailwindcss/vite`), Keystatic (`@keystatic/core`, `@keystatic/astro`), `@astrojs/cloudflare`, `@astrojs/sitemap`, `@astrojs/markdoc`, SunCalc, Vitest, Playwright, Lighthouse CI, Wrangler.

**Spec:** [`docs/superpowers/specs/2026-12-06-balyqshy-design.md`](../specs/2026-12-06-balyqshy-design.md). Спрос: [`docs/2026-12-06-analiz-sprosa.md`](../../2026-12-06-analiz-sprosa.md).

Пометка **[владелец]** у шага означает: шаг делает владелец сайта (аккаунты, выбор, проверка). Исполнитель готовит всё нужное и ждёт.

## Global Constraints

- Домен `balyqshy.com` (куплен владельцем в Cloudflare). Хостинг — Cloudflare.
- Языки `ru` (без префикса) и `kk` (префикс `/kk/`). Казахские буквы ә ғ қ ң ө ұ ү һ і должны отображаться выбранным шрифтом. Шрифты самостоятельно размещённые, без Google Fonts.
- Часовой пояс всех дат «сегодня» — `Asia/Almaty` (UTC+5). Сервер сборки работает в UTC.
- MET Norway:
  - `User-Agent: balyqshy.com/1.0 (+https://balyqshy.com/kontakty)`;
  - кэш не реже чем раз в 3 часа;
  - координаты обрезаны до 4 знаков после запятой;
  - атрибуция «Данные погоды: MET Norway, CC BY 4.0» на страницах прогноза и в подвале;
  - нигде не используется слово «Yr».
- Open-Meteo не использовать.
- Запрет: на сайт попадают только записи `verification: verified`. Без проверенной записи на текущий год **никогда не показывать зелёное «можно»**.
- Каждый период запрета ссылается на источник (документ, номер, дата, URL) и дату проверки.
- Дисклеймер на страницах запретов и правил: «Информация справочная. Официальный источник — {документ}. Проверяйте перед выездом.»
- KZ-версия статьи публикуется только при наличии перевода. Шаблонные страницы (запреты, клёв) всегда есть на обоих языках.
- Без cookies до согласия: Яндекс Метрика загружается только после нажатия «Принять» в баннере.
- JS на странице < 30 КБ (без Метрики). Lighthouse (mobile) в CI: сборка падает при оценке < 90 в любой категории. Цель — ≥ 95.
- Ссылки на товары: `rel="sponsored nofollow noopener"` (вторая волна; правило вводится сейчас в компоненте ссылки).
- Секреты только в GitHub Secrets. Никаких токенов в репозитории.
- Тексты для владельца пишутся по-русски, просто, без жаргона.

## Review Focus

1. **Около полуночи в Казахстане.** Сборка идёт в UTC. В 20:30 UTC 12 мая в Алматы уже 01:30 13 мая. Статус запрета должен считаться по дате в Алматы, а не UTC. Тест: Task 4.
2. **MET недоступен или вернул неполный ряд.** Сборка не падает. Страница показывает последний кэш с временем «обновлено …» или фразу «Прогноз временно недоступен». Оценки не выдумываются. Тест: Task 5.
3. **Для региона есть только `draft` или нет записей вообще.** Показывается «Данные уточняются», а не «можно». Если есть проверенная запись прошлого года, показывается режим «ориентир». Тест: Task 4.
4. **У статьи нет казахского перевода.** KZ-страницы нет. Переключатель языка на этой статье ведёт на казахский список раздела, а не на 404. Тест: Task 12.
5. **В браузере отключён JS или заблокирован `localStorage`** (приватный режим Safari). Статус запрета виден из HTML, собранного при сборке, с датой «на {дата}». Главная берёт город по умолчанию (Астана) без ошибки. Тест: Task 9 и Task 11.

---

## Карта файлов

```
astro.config.mjs              — Astro: static, адаптер cloudflare, i18n, sitemap, markdoc, keystatic
keystatic.config.ts           — схема админки (зеркало src/content.config.ts)
src/content.config.ts         — Zod-схемы коллекций
src/lib/types.ts              — общие типы (Lang, ISODate, BanRecord, …)
src/lib/dates.ts              — todayInKz, сдвиг дат
src/lib/bans/status.ts        — getBanStatus
src/lib/bans/view.ts          — buildBanView (данные → то, что рисует страница)
src/lib/weather/met.ts        — загрузка + кэш MET
src/lib/weather/days.ts       — часы → дни (Asia/Almaty)
src/lib/bite/weights.ts       — веса и пороги оценки клёва
src/lib/bite/score.ts         — scoreDay
src/lib/bite/astro.ts         — солнце/луна через SunCalc
src/lib/forecast/view.ts      — buildForecastView
src/i18n/ru.ts, kk.ts         — словари интерфейса
src/i18n/routes.ts            — localizedPath, alternatePath
src/data/regions/*.yaml       — 20 регионов
src/data/cities/*.yaml        — 20 городов
src/data/bans/<region>-<year>.yaml — записи запретов
src/content/articles/<lang>/<slug>.mdoc — статьи
src/layouts/Base.astro, src/components/* — вёрстка
src/pages/…                   — маршруты RU, src/pages/kk/… — маршруты KZ
public/_headers               — заголовки безопасности
.github/workflows/*.yml       — CI/CD
tests/unit/*.test.ts, tests/e2e/*.spec.ts, tests/fixtures/*
docs/mockups/*.html           — макеты для выбора вида
```

---

### Task 1: Макеты и выбор внешнего вида

**Files:**
- Create: `docs/mockups/a.html`, `docs/mockups/b.html`, `docs/mockups/c.html` (самостоятельные HTML-файлы, без сборки)

**Interfaces:**
- Produces: выбранное направление + набор токенов (цвета, шрифты, радиусы), записанный в `docs/mockups/CHOICE.md`. Его использует Task 8.

- [ ] **Step 1:** Для каждого из 3 направлений сверстать два экрана, мобильный (390 px) и десктопный, — главную и страницу «Запрет на рыбалку в Карагандинской области 2027». Использовать навык `frontend-design:frontend-design`. Направления:
  - **A** «Природа Казахстана» (предложение спецификации): сине-бирюзовая вода, песок, акцент цвета рассвета;
  - **B** — тёмное, «приборное» (как навигатор или эхолот);
  - **C** — светлое редакционное, журнального вида.
  - Во всех вариантах показать на экране строку «Әә Ғғ Ққ Ңң Өө Ұұ Үү Һһ Іі».
- [ ] **Step 2:** Опубликовать три макета как артефакт или открыть в браузерной панели и показать владельцу.
- [ ] **Step 3 [владелец]:** Выбрать направление (можно «A, но кнопки как в B»).
- [ ] **Step 4:** Записать выбор и токены в `docs/mockups/CHOICE.md`: цвета в OKLCH или hex, семейство шрифта и файлы, радиусы, тени.

Задачи 2–7 от выбора не зависят и выполняются, пока владелец решает.

---

### Task 2: Каркас проекта, тесты, CI проверки

**Files:**
- Create: `package.json`, `astro.config.mjs`, `tsconfig.json`, `vitest.config.ts`, `playwright.config.ts`, `src/pages/index.astro` (заглушка), `tests/unit/smoke.test.ts`, `.github/workflows/ci.yml`, `.gitignore`, `.nvmrc` (Node LTS)

**Interfaces:**
- Produces: скрипты `npm run dev | build | preview | test | test:e2e | check`. `check` = `astro check && tsc --noEmit`.

- [ ] **Step 1:** `git init`. Создать проект `npm create astro@latest` (пустой шаблон, TS strict). Добавить Tailwind v4 через `@tailwindcss/vite`, Vitest, Playwright (только chromium + mobile-профиль Pixel 7).
- [ ] **Step 2:** Написать `tests/unit/smoke.test.ts` с утверждением `expect(1 + 1).toBe(2)` и e2e `tests/e2e/smoke.spec.ts`: страница `/` отвечает 200.
- [ ] **Step 3:** Run: `npm run check && npm test && npm run build && npm run test:e2e`. Expected: всё зелёное, создана папка `dist/`.
- [ ] **Step 4:** Создать `.github/workflows/ci.yml`: на push и pull_request выполнять `npm ci`, `check`, `test`, `build`, `test:e2e`.
- [ ] **Step 5:** Commit: `chore: bootstrap astro project with tests and CI` (вместе с `docs/`).

---

### Task 3: Типы, i18n и справочные данные (регионы, города)

**Files:**
- Create: `src/lib/types.ts`, `src/lib/schemas.ts` (все Zod-схемы данных, `import { z } from 'astro/zod'`; импортируются и `content.config.ts`, и тестами — Vitest не умеет `astro:content`), `src/i18n/ru.ts`, `src/i18n/kk.ts`, `src/i18n/routes.ts`, `src/content.config.ts`, `src/data/regions/*.yaml` (20), `src/data/cities/*.yaml` (20)
- Test: `tests/unit/i18n.test.ts`, `tests/unit/data-integrity.test.ts`

**Interfaces:**
- Produces:
  ```ts
  // src/lib/types.ts
  export type Lang = 'ru' | 'kk';
  export type ISODate = string; // 'YYYY-MM-DD'
  export type L10n = Record<Lang, string>;
  export interface Region { id: string /* = имя файла */; slug: L10n; name: L10n; nameIn: L10n /* «в Карагандинской области» / «Қарағанды облысында» */; basins: string[]; }
  export interface City { id: string; slug: L10n; name: L10n; regionId: string; lat: number; lon: number; description: L10n; nearbyWaters: string[]; }
  // src/i18n/routes.ts
  export type RouteKey = 'home' | 'bans' | 'ban' | 'forecasts' | 'forecast' | 'rules' | 'guides' | 'article' | 'privacy';
  export function localizedPath(key: RouteKey, lang: Lang, slug?: string): string;
  // src/i18n/ru.ts: export const ru = { ... } as const;  kk.ts: export const kk: Dict = {...}; type Dict = typeof ru (все ключи обязательны)
  export function t(lang: Lang, key: keyof Dict): string;
  ```
- Сегменты путей (решение плана):

  | key | ru | kk |
  |---|---|---|
  | bans/ban | `/zaprety/`, `/zaprety/{slug}/` | `/kk/tyiym/`, `/kk/tyiym/{slug}/` |
  | forecasts/forecast | `/klev/`, `/klev/{slug}/` | `/kk/qabu/`, `/kk/qabu/{slug}/` |
  | rules | `/pravila/` | `/kk/erezheler/` |
  | guides | `/gaidy/` | `/kk/nusqaulyqtar/` |
  | article | `/{section}/{slug}/` | `/kk/{section}/{slug}/` |
  | privacy | `/konfidentsialnost/` | `/kk/qupialylyq/` |

- Регионы (id → ru slug): `abai` (abaiskaya-oblast), `akmola`, `aktobe`, `almaty-obl`, `atyrau`, `vko`, `zhambyl`, `zhetisu`, `zko`, `karaganda`, `kostanay`, `kyzylorda`, `mangystau`, `pavlodar`, `sko`, `turkistan`, `ulytau`, `astana`, `almaty`, `shymkent`.
- Города (id → центр региона): `semey`, `kokshetau`, `aktobe`, `konaev`, `atyrau`, `oskemen`, `taraz`, `taldykorgan`, `oral`, `karaganda`, `kostanay`, `kyzylorda`, `aktau`, `pavlodar`, `petropavl`, `turkistan`, `zhezkazgan`, `astana`, `almaty`, `shymkent`.

- [ ] **Step 1: Write failing tests**
  ```ts
  // tests/unit/i18n.test.ts
  test('ru ban path', () => expect(localizedPath('ban','ru','karagandinskaya-oblast')).toBe('/zaprety/karagandinskaya-oblast/'));
  test('kk ban path', () => expect(localizedPath('ban','kk','qaragandy-oblysy')).toBe('/kk/tyiym/qaragandy-oblysy/'));
  test('home', () => { expect(localizedPath('home','ru')).toBe('/'); expect(localizedPath('home','kk')).toBe('/kk/'); });
  // tests/unit/data-integrity.test.ts (читает YAML напрямую через `yaml`)
  test('20 regions, 20 cities');
  test('every city.regionId exists');
  test('coords inside KZ bbox lat 40.5..55.5, lon 46.5..87.5');
  test('slugs unique per language and match /^[a-z0-9-]+$/');
  test('every L10n field has non-empty ru and kk');
  test('city.description.ru length >= 300 chars (anti-thin-content)');
  ```
- [ ] **Step 2:** Run: `npm test`. Expected: FAIL (модулей нет).
- [ ] **Step 3:** Реализовать типы, `routes.ts`, словари (ключи навигации, статусов запрета, клёва, баннера cookies, дисклеймера) и `content.config.ts`. Коллекции `regions` и `cities` используют `file`/`glob` loader с Zod-схемами, совпадающими с типами выше.
- [ ] **Step 4:** Заполнить 20 регионов и 20 городов: названия RU/KZ, KZ-slug транслитом (`qaragandy-oblysy`), координаты, `nearbyWaters`. Описания городов (≥ 300 знаков RU и KZ: где ловят рядом, какая рыба) создать со статусом черновика. Их содержание пишется в Task 16; на этом шаге — честные короткие тексты достаточной длины.
- [ ] **Step 5:** Run: `npm test && npm run build`. Expected: PASS.
- [ ] **Step 6:** Commit: `feat: types, i18n routing, regions and cities data`.

---

### Task 4: Логика статуса запрета

**Files:**
- Create: `src/lib/dates.ts`, `src/lib/bans/status.ts`; добавить коллекцию `bans` в `src/content.config.ts`
- Test: `tests/unit/bans-status.test.ts`, `tests/fixtures/bans.ts`

**Interfaces:**
- Consumes: `ISODate`, `L10n` (Task 3)
- Produces:
  ```ts
  export interface BanSource { id: string; title: string; url: string; date: ISODate; }
  export interface BanPeriod { from: ISODate; to: ISODate; scope: 'full' | 'partial'; where: L10n; what: L10n; allowed?: L10n; sourceId: string; }
  export interface BanRecord { regionId: string; year: number; verification: 'draft' | 'verified'; periods: BanPeriod[]; sources: BanSource[]; checkedAt: ISODate; fines?: L10n; notes?: L10n; }
  export type BanStatus =
    | { kind: 'banned' | 'partial'; year: number; period: BanPeriod; record: BanRecord }
    | { kind: 'allowed'; year: number; record: BanRecord; next?: BanPeriod }
    | { kind: 'reference'; lastYear: number; wouldBe: 'banned' | 'partial' | 'free'; period?: BanPeriod; record: BanRecord }
    | { kind: 'unknown' };
  export function todayInKz(now: Date): ISODate;                 // src/lib/dates.ts
  export function shiftYear(d: ISODate, years: number): ISODate;  // 02-29 → 02-28 в невисокосный год
  export function getBanStatus(records: BanRecord[], regionId: string, today: ISODate): BanStatus;
  ```
- Решение плана: режим «ориентир» вычисляется из записей (есть проверенная запись за `год-1`, нет проверенной за текущий год), а не хранится отдельным статусом. Это отклонение от формулировки спецификации §6.3: так режим не может «устареть».
- Если два периода пересекаются, `full` важнее `partial` («более строгий вариант»).

- [ ] **Step 1: Write failing tests** (фикстура: регион `karaganda`, 2026 verified, период `full` 2026-04-01..2026-05-31; период `partial` 2026-06-01..2026-06-20)
  ```ts
  test('todayInKz near midnight', () => expect(todayInKz(new Date('2027-05-12T20:30:00Z'))).toBe('2027-05-13'));
  test('banned inside full period', () => expect(getBanStatus(recs,'karaganda','2026-04-15').kind).toBe('banned'));
  test('period bounds inclusive', () => { expect(kind('2026-04-01')).toBe('banned'); expect(kind('2026-05-31')).toBe('banned'); });
  test('partial', () => expect(kind('2026-06-10')).toBe('partial'));
  test('allowed with next period', () => { const s = getBanStatus(recs,'karaganda','2026-03-01'); expect(s.kind).toBe('allowed'); expect(s.next?.from).toBe('2026-04-01'); });
  test('full beats partial on overlap');
  test('reference mode in 2027 without verified 2027', () => { const s = getBanStatus(recs,'karaganda','2027-04-15'); expect(s).toMatchObject({kind:'reference', lastYear:2026, wouldBe:'banned'}); });
  test('reference mode never allowed', () => expect(getBanStatus(recs,'karaganda','2027-03-01')).toMatchObject({kind:'reference', wouldBe:'free'}));
  test('draft record ignored', () => expect(getBanStatus([draft2027, ...recs],'karaganda','2027-04-15').kind).toBe('reference'));
  test('unknown region', () => expect(getBanStatus(recs,'pavlodar','2027-04-15').kind).toBe('unknown'));
  test('only draft → unknown');
  test('shiftYear leap', () => expect(shiftYear('2028-02-29', -1)).toBe('2027-02-28'));
  ```
- [ ] **Step 2:** Run: `npx vitest run tests/unit/bans-status.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Реализовать `todayInKz` через `Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Almaty' })`, `shiftYear`, `getBanStatus`. В режиме «ориентир» периоды прошлого года сдвигаются на +1 год. Добавить Zod-схему `bans` (glob `src/data/bans/*.yaml`, проверка: `from <= to`, `sourceId` существует в `sources`, `url` — https).
- [ ] **Step 4:** Run: `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: ban status logic with kz timezone and reference mode`.

---

### Task 5: Загрузка погоды MET и разбивка по дням

**Files:**
- Create: `src/lib/weather/met.ts`, `src/lib/weather/days.ts`
- Test: `tests/unit/met.test.ts`, `tests/unit/days.test.ts`, `tests/fixtures/met-karaganda.json` (реальный ответ `compact`, сохранённый один раз)

**Interfaces:**
- Produces:
  ```ts
  export interface HourPoint { time: string /* ISO UTC */; pressureHpa: number; windMs: number; tempC: number; precipMm: number; }
  export interface MetResult { points: HourPoint[]; fetchedAt: string /* ISO */; stale: boolean; }
  export async function getForecast(lat: number, lon: number, opts?: { fetchImpl?: typeof fetch; cacheDir?: string; now?: Date }): Promise<MetResult | null>;
  export interface DayWeather { date: ISODate; hours: HourPoint[]; tempMean: number; pressureMean: number; pressureFirst: number; pressureLast: number; windMax: number; precipSum: number; }
  export function toDays(points: HourPoint[]): DayWeather[]; // группировка по дате Asia/Almaty; дни с < 4 точками отбрасываются
  ```
- URL: `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat={lat.toFixed(4)}&lon={lon.toFixed(4)}`. Кэш: `.cache/met/{lat},{lon}.json` = `{ fetchedAt, expires, lastModified, body }`. Свежий кэш: `now < max(expires, fetchedAt + 3h)` → сеть не трогаем. Устаревший кэш: запрос с `If-Modified-Since`; ответ 304 → обновить `fetchedAt` и `expires`.
- Осадки: `next_1_hours.details.precipitation_amount`, иначе `next_6_hours … / 6`, иначе 0.

- [ ] **Step 1: Write failing tests**
  ```ts
  test('sends identifying UA and 4-decimal coords', async () => { /* fetchImpl spy: url содержит lat=49.8019&lon=73.1021, headers['User-Agent'] начинается с 'balyqshy.com/' */ });
  test('fresh cache → no network call');
  test('network error + cache → stale result', async () => expect(await getForecast(...)).toMatchObject({ stale: true }));
  test('network error + no cache → null');
  test('HTTP 429/500 treated as error, not thrown');
  test('parses fixture: points.length > 48, first point has finite pressureHpa');
  // days
  test('groups by Almaty date: 2027-01-10T19:00Z goes to 2027-01-11');
  test('drops days with < 4 points');
  test('precipSum sums hours');
  ```
- [ ] **Step 2:** Run: `npx vitest run tests/unit/met.test.ts tests/unit/days.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Реализовать `getForecast` и `toDays`. `getForecast` никогда не бросает исключение.
- [ ] **Step 4:** Run: тот же. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: MET Norway forecast fetch with cache and daily grouping`.

---

### Task 6: Оценка клёва

**Files:**
- Create: `src/lib/bite/weights.ts`, `src/lib/bite/score.ts`, `src/lib/bite/astro.ts`
- Test: `tests/unit/bite.test.ts`

**Interfaces:**
- Consumes: `DayWeather` (Task 5)
- Produces:
  ```ts
  export type Component = 'pressure' | 'wind' | 'temp' | 'precip' | 'moon';
  export interface BiteInput { day: DayWeather; prevDay?: DayWeather; moonPhase: number /* 0..1, SunCalc */; sunrise: Date; sunset: Date; }
  export interface BiteResult { stars: 1|2|3|4|5; total: number; components: Record<Component, number>; bestWindows: { from: string; to: string }[] /* 'HH:MM' Asia/Almaty */; reasonKey: string; }
  export function scoreDay(input: BiteInput): BiteResult;
  export function sunMoon(date: ISODate, lat: number, lon: number): { sunrise: Date; sunset: Date; moonPhase: number };
  ```
- Правила (решение плана; значения живут в `weights.ts`):
  - веса: pressure 0.35, wind 0.20, temp 0.15, precip 0.10, moon 0.20;
  - Δp = `day.pressureMean − prevDay.pressureMean`, а без prevDay — `pressureLast − pressureFirst`. |Δp| ≤ 3 → 1.0; ≤ 6 → 0.6; > 6 → 0.2. Если Δp ≤ −4, то pressure = min(pressure, 0.4);
  - wind = `windMax`: < 1 → 0.8; ≤ 5 → 1.0; ≤ 8 → 0.6; ≤ 12 → 0.3; > 12 → 0.1;
  - temp = |tempMean − prev.tempMean| (без prev → 1.0): ≤ 3 → 1.0; ≤ 6 → 0.6; > 6 → 0.3;
  - precip = `precipSum`: ≤ 2 → 1.0; ≤ 10 → 0.7; > 10 → 0.4;
  - moon = `0.6 + 0.4·|cos(2π·phase)|`;
  - total = Σ вес·компонент; stars = clamp(round(1 + 4·total), 1, 5);
  - bestWindows = [восход − 1 ч, восход + 2 ч] и [закат − 2 ч, закат + 1 ч];
  - reasonKey: если минимальный компонент < 0.5 → `bite.reason.{component}`, иначе `bite.reason.good`.

- [ ] **Step 1: Write failing tests**
  ```ts
  test('ideal day → 5 stars', () => { const r = scoreDay(mk({ dp: 1, wind: 3, dT: 1, precip: 0, phase: 0 })); expect(r.total).toBeCloseTo(1); expect(r.stars).toBe(5); expect(r.reasonKey).toBe('bite.reason.good'); });
  test('storm → 2 stars', () => { const r = scoreDay(mk({ dp: -8, wind: 14, dT: 8, precip: 15, phase: 0.25 })); expect(r.total).toBeCloseTo(0.295, 3); expect(r.stars).toBe(2); });
  test('fast pressure fall capped', () => expect(scoreDay(mk({ dp: -5 })).components.pressure).toBe(0.4));
  test('moon quarter = 0.6, full = 1', () => { expect(scoreDay(mk({ phase: 0.25 })).components.moon).toBeCloseTo(0.6); expect(scoreDay(mk({ phase: 0.5 })).components.moon).toBeCloseTo(1); });
  test('reasonKey points to worst component', () => expect(scoreDay(mk({ wind: 14 })).reasonKey).toBe('bite.reason.wind'));
  test('best windows in Almaty time', () => { /* sunrise 2027-01-10T03:30Z → '08:30' → окно '07:30'–'10:30' */ });
  ```
  (`mk` — хелпер фикстуры в том же файле: строит DayWeather/prevDay из параметров.)
- [ ] **Step 2:** Run: `npx vitest run tests/unit/bite.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Реализовать `score.ts`, `weights.ts`, `astro.ts` (SunCalc `getTimes`, `getMoonIllumination().phase`).
- [ ] **Step 4:** Run: тот же. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: transparent bite score heuristic`.

---

### Task 7: Модели представления для страниц

**Files:**
- Create: `src/lib/bans/view.ts`, `src/lib/forecast/compute.ts`, `src/lib/forecast/view.ts`
- Test: `tests/unit/views.test.ts`

**Interfaces:**
- Consumes: Tasks 3–6
- Produces:
  ```ts
  export interface BanView { tone: 'red' | 'amber' | 'green' | 'neutral'; headline: string; subline?: string; asOf: ISODate; banner?: string; periods: { from: string; to: string; scope: 'full'|'partial'; where: string; what: string; allowed?: string; source: BanSource }[]; disclaimer: string; checkedAt?: ISODate; }
  export function buildBanView(status: BanStatus, lang: Lang, region: Region, today: ISODate): BanView;
  export interface ForecastDayView { date: ISODate; weekday: string; stars: number; label: string; reason: string; bestWindows: string[]; tempMean: number; windMax: number; pressureMean: number; pressureTrend: 'up'|'down'|'flat'; precipSum: number; moonPhaseName: string; sunrise: string; sunset: string /* 'HH:MM' Алматы */; }
  export interface ForecastView { available: boolean; updatedAt?: string /* 'DD.MM HH:MM' Алматы */; stale: boolean; days: ForecastDayView[] /* до 5 */; attribution: string; }
  export type ScoredDay = DayWeather & { bite: BiteResult; sunrise: Date; sunset: Date; moonPhase: number };
  export function computeDays(met: MetResult | null, city: City, now: Date): ScoredDay[]; // compute.ts: toDays → только дни с даты todayInKz(now) → sunMoon → scoreDay (prevDay = предыдущий день ряда); не более 5
  export function buildForecastView(met: MetResult | null, city: City, lang: Lang, now: Date): ForecastView; // использует computeDays
  ```
- Цвета: `banned` → red; `partial` → amber; `allowed` → green; `reference` и `unknown` → **neutral** (всегда).

- [ ] **Step 1: Write failing tests**
  ```ts
  test('reference is neutral and has banner', () => { const v = buildBanView(refStatus,'ru',karaganda,'2027-03-01'); expect(v.tone).toBe('neutral'); expect(v.banner).toContain('2027'); expect(v.headline).not.toMatch(/можно/i); });
  test('unknown → «Данные уточняются»');
  test('disclaimer names source document');
  test('kk strings used for lang kk');
  test('forecast null → available false, days []');
  test('stale forecast → stale true and updatedAt set');
  test('max 5 days, attribution contains "MET Norway" and "CC BY 4.0"');
  ```
- [ ] **Step 2:** Run: `npx vitest run tests/unit/views.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Реализовать обе функции. Тексты берутся только из словарей `t()`.
- [ ] **Step 4:** Run: тот же. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: page view models for bans and forecast`.

---

### Task 8: Базовый макет, дизайн-система, SEO-компонент

Начинается после Task 1, Step 4.

**Files:**
- Create: `src/styles/global.css` (токены из `docs/mockups/CHOICE.md`, `@theme` Tailwind), `public/fonts/*`, `src/layouts/Base.astro`, `src/components/Header.astro`, `src/components/Footer.astro`, `src/components/LangSwitch.astro`, `src/components/Seo.astro`, `src/components/Stars.astro`, `src/components/OutboundLink.astro`
- Test: `tests/e2e/layout.spec.ts`

**Interfaces:**
- Produces:
  ```ts
  // Base.astro props
  { lang: Lang; title: string; description: string;
    alternates: Partial<Record<Lang, string>>; // только настоящие переводы → <link hreflang>
    langSwitch: Record<Lang, string>;          // куда ведёт переключатель языка (всегда оба языка)
    jsonLd?: object[]; ogImage?: string; }
  // OutboundLink.astro props: { href: string; kind: 'sponsored' | 'external' } → sponsored: rel="sponsored nofollow noopener", target=_blank
  ```
- В подвале: атрибуция MET, ссылки на «Конфиденциальность», «Контакты» (`/kontakty/` с e-mail владельца — **[владелец]** даёт адрес) и переключатель языка.

- [ ] **Step 1: Write failing e2e test**
  ```ts
  test('hreflang pair and canonical', async ({ page }) => { await page.goto('/'); await expect(page.locator('link[hreflang="ru-KZ"]')).toHaveAttribute('href', 'https://balyqshy.com/'); await expect(page.locator('link[hreflang="kk-KZ"]')).toHaveAttribute('href', 'https://balyqshy.com/kk/'); await expect(page.locator('link[rel=canonical]')).toHaveCount(1); });
  test('html lang attr', ...);            // ru / kk
  test('footer has MET attribution', ...);
  test('kazakh glyphs use self-hosted font', async ({ page }) => { /* document.fonts.check('16px "<Family>"', 'ӘҒҚҢӨҰҮҺІ') === true */ });
  test('no requests to fonts.googleapis.com');
  ```
- [ ] **Step 2:** Run: `npm run build && npx playwright test tests/e2e/layout.spec.ts`. Expected: FAIL.
- [ ] **Step 3:** Реализовать макет по выбранному направлению. Шрифты в `woff2`, подмножество latin + cyrillic + cyrillic-ext, `font-display: swap`, preload основного начертания.
- [ ] **Step 4:** Run: тот же. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: base layout, design tokens, seo component`.

---

### Task 9: Страницы запретов

**Files:**
- Create: `src/pages/zaprety/index.astro`, `src/pages/zaprety/[slug].astro`, `src/pages/kk/tyiym/index.astro`, `src/pages/kk/tyiym/[slug].astro`, `src/components/bans/BanPage.astro` (общая разметка для обоих языков), `src/components/bans/BanStatusIsland.ts` (клиентский скрипт ≤ 3 КБ)
- Test: `tests/e2e/bans.spec.ts`, фикстуры `tests/fixtures/data/bans/*.yaml` (verified-запись `karaganda-2026` и запись прошлого года для `pavlodar`). Коллекция `bans` подключает этот каталог **только при `BALYQSHY_TEST=1`** (в `content.config.ts` — второй glob-loader по условию env) и тогда игнорирует `src/data/bans/`. E2E собираются с `BALYQSHY_TEST=1 BALYQSHY_MET_FIXTURE=1`.

**Interfaces:**
- Consumes: `getBanStatus`, `buildBanView`, `todayInKz`, `Base.astro`
- Островок: данные записей региона встраиваются в `<script type="application/json" id="ban-data">`. Скрипт пересчитывает статус по `todayInKz(new Date())` и заменяет блок статуса, если дата отличается от даты сборки. Логика импортируется из `src/lib/bans/status.ts`, а не дублируется.
- Заголовок H1: «Запрет на рыбалку {nameIn} {год}» / «{nameIn} балық аулауға тыйым {год}», где год = год `today`.
- JSON-LD: `BreadcrumbList`, `FAQPage` (3 вопроса: «Когда запрет?», «Что разрешено во время запрета?», «Какой штраф?»).

- [ ] **Step 1: Write failing e2e tests**
  ```ts
  test('region page shows status, periods, source link, disclaimer', ...);
  test('reference-mode banner and no green tone', ...);   // для записи прошлого года
  test('status visible with JS disabled', async ({ browser }) => { const ctx = await browser.newContext({ javaScriptEnabled: false }); /* блок статуса содержит «на DD.MM.YYYY» */ });
  test('kk page exists for every region and links back via hreflang', ...);
  test('index lists 20 regions with status chips', ...);
  test('FAQPage JSON-LD parses', ...);
  ```
- [ ] **Step 2:** Run: `BALYQSHY_TEST=1 BALYQSHY_MET_FIXTURE=1 npm run build && npx playwright test tests/e2e/bans.spec.ts`. Expected: FAIL.
- [ ] **Step 3:** Реализовать страницы. Для каждого региона под шапкой ссылки на прогноз клёва его городов.
- [ ] **Step 4:** Run: тот же. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: ban pages ru/kk with live status island`.

---

### Task 10: Страницы прогноза клёва

**Files:**
- Create: `src/pages/klev/index.astro`, `src/pages/klev/[slug].astro`, `src/pages/kk/qabu/index.astro`, `src/pages/kk/qabu/[slug].astro`, `src/components/forecast/ForecastPage.astro`, `src/lib/forecast/load.ts`
- Test: `tests/e2e/forecast.spec.ts`

**Interfaces:**
- Consumes: `getForecast`, `toDays`, `sunMoon`, `scoreDay`, `buildForecastView`, `getBanStatus`
- Produces: `export async function loadCityForecast(city: City, now?: Date): Promise<{ met: MetResult | null; days: ScoredDay[] }>` — один запрос MET на город за сборку (кэш на уровне модуля), дни через `computeDays` (Task 7); используется и главной (Task 11).
- Тестовый режим (в `load.ts`, не в `getForecast`): при `BALYQSHY_MET_FIXTURE=1` для всех городов берётся `tests/fixtures/met-karaganda.json` (с `fetchedAt` из файла, `stale: false`), **кроме города `zhezkazgan` — для него `null`**. E2E не ходят в сеть. Для детерминизма страницы в тестовом режиме используют `now` = `BALYQSHY_NOW` (ISO), если задано.
- H1: «Прогноз клёва в {город} на 5 дней» / «{город}: балықтың қабу болжамы 5 күнге». На странице:
  - пояснение «Как считается оценка» с весами из `weights.ts`;
  - описание города;
  - ближайшие водоёмы;
  - статус запрета его региона со ссылкой.

- [ ] **Step 1: Write failing e2e tests**
  ```ts
  test('city page shows 5 days with stars and updated time', ...);
  test('shows MET attribution and "это ориентир" note', ...);
  test('unavailable forecast renders fallback text, page still 200', ...); // /klev/zhezkazgan/ в режиме фикстуры
  test('links to region ban page', ...);
  test('index lists 20 cities', ...);
  ```
- [ ] **Step 2:** Run: `BALYQSHY_TEST=1 BALYQSHY_MET_FIXTURE=1 npm run build && npx playwright test tests/e2e/forecast.spec.ts`. Expected: FAIL.
- [ ] **Step 3:** Реализовать страницы.
- [ ] **Step 4:** Run: тот же. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: forecast pages ru/kk`.

---

### Task 11: Главная страница с выбором города

**Files:**
- Create: `src/pages/index.astro` (заменить заглушку), `src/pages/kk/index.astro`, `src/components/home/CityPicker.ts` (≤ 4 КБ), `src/lib/season.ts` (`export function seasonFor(d: ISODate): 'winter' | 'spring' | 'summer' | 'autumn'`)
- Test: `tests/e2e/home.spec.ts`, `tests/unit/season.test.ts`

**Interfaces:**
- Consumes: `loadCityForecast`, `buildBanView`, `getBanStatus`
- Сводка по 20 городам (город, оценка сегодня, статус запрета региона, ссылки) встраивается JSON-ом. Город по умолчанию — `astana`. Ключ `localStorage`: `balyqshy:city`. Любая ошибка `localStorage` перехватывается.
- Блок «Сезон сейчас» выбирается по месяцу (`dec–feb` → зима, `mar–may` → запреты, `jun–aug` → места, `sep–nov` → осень) и ведёт на соответствующие разделы.

- [ ] **Step 1: Write failing e2e tests**
  ```ts
  test('default city Astana', ...);
  test('choosing Karaganda persists after reload', ...);
  test('localStorage throwing → still renders Astana', async ({ page }) => { await page.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }); }); ... });
  // season.test.ts: seasonFor('2026-12-06')==='winter', '2027-03-01'→'spring', '2027-06-01'→'summer', '2027-09-01'→'autumn', '2027-02-28'→'winter' (блок выбирается при сборке)
  ```
- [ ] **Step 2:** Run: `BALYQSHY_TEST=1 BALYQSHY_MET_FIXTURE=1 npm run build && npx vitest run tests/unit/season.test.ts && npx playwright test tests/e2e/home.spec.ts`. Expected: FAIL.
- [ ] **Step 3:** Реализовать.
- [ ] **Step 4:** Run: тот же. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: home page with city picker`.

---

### Task 12: Статьи (правила, гайды)

**Files:**
- Create: коллекция `articles` в `src/content.config.ts`, `src/pages/[section]/[slug].astro`, `src/pages/kk/[section]/[slug].astro`, `src/pages/pravila/index.astro`, `src/pages/gaidy/index.astro` (+ kk), `src/components/ArticleLayout.astro`
- Test: `tests/e2e/articles.spec.ts`, тестовые статьи `tests/fixtures/data/articles/{ru,kk}/*.mdoc` — подключаются вместо `src/content/articles/` только при `BALYQSHY_TEST=1` (тот же приём, что для `bans` в Task 9).

**Interfaces:**
- Схема статьи: `{ title: string; description: string; section: 'pravila' | 'gaidy'; level?: 'novichok' | 'lyubitel' | 'fishki'; status: 'draft' | 'published'; updatedAt: ISODate; translationKey: string; regions?: string[]; sources?: { title: string; url: string }[] }`. Пара RU/KZ связывается через `translationKey`.
- Для статьи без перевода: `alternates` содержит только текущий язык (hreflang на индекс **не** ставится), `langSwitch.kk` = `localizedPath('rules'|'guides','kk')`.
- JSON-LD `Article` (headline, dateModified, inLanguage). Статьи раздела `pravila` получают дисклеймер и список источников.

- [ ] **Step 1: Write failing e2e tests**
  ```ts
  test('draft article not built (404)', ...);
  test('ru-only article: no kk page, no kk hreflang, lang switch → /kk/erezheler/', ...);
  test('translated pair: hreflang both ways', ...);
  test('pravila article has disclaimer and sources', ...);
  test('level badge rendered for guides', ...);
  ```
- [ ] **Step 2:** Run: `BALYQSHY_TEST=1 BALYQSHY_MET_FIXTURE=1 npm run build && npx playwright test tests/e2e/articles.spec.ts`. Expected: FAIL.
- [ ] **Step 3:** Реализовать.
- [ ] **Step 4:** Run: тот же. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: articles with translation pairing`.

---

### Task 13: Админка Keystatic

**Files:**
- Create: `keystatic.config.ts`; Modify: `astro.config.mjs` (интеграции `@keystatic/astro`, `@astrojs/markdoc`, `@astrojs/react` (нужен Keystatic), адаптер `@astrojs/cloudflare`)
- Test: `tests/unit/keystatic-parity.test.ts`

**Interfaces:**
- Коллекции в админке:
  - «Запреты» (`src/data/bans/*`): поля как в `BanRecord`; у источника кнопка «Открыть»;
  - «Города» (только описания и водоёмы);
  - «Статьи RU», «Статьи KZ».
- `storage`: `{ kind: 'local' }` в dev, `{ kind: 'github', repo: '<owner>/balyqshy' }` в production. Публичные страницы остаются `prerender = true`, по запросу работают только маршруты `/keystatic` и `/api/keystatic`.
- Запасной вариант: если маршруты Keystatic не запускаются на Cloudflare Workers, перейти на `storage: { kind: 'cloud' }` (Keystatic Cloud) и записать это в `docs/OPERATIONS.md`.

- [ ] **Step 1: Write failing test** `keystatic-parity.test.ts`: для каждой коллекции множество полей в Keystatic равно множеству ключей Zod-схемы (через `Object.keys(schema.shape)`).
- [ ] **Step 2:** Run: `npx vitest run tests/unit/keystatic-parity.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Реализовать конфиг.
- [ ] **Step 4:** Run: тест PASS; `npm run dev` → открыть `/keystatic`, создать и удалить тестовую статью (локальный режим). Expected: файл появился и исчез в `src/content/articles/ru/`.
- [ ] **Step 5:** Обновить `playwright.config.ts`, если адаптер изменил структуру `dist/`: e2e должны по-прежнему обслуживать собранные статические файлы, все прежние e2e — зелёные. Run: `npm run build`, затем убедиться, что все публичные страницы в выходном каталоге — `.html`. Expected: 20 + 20 страниц запретов (ru+kk), 20 + 20 страниц клёва.
- [ ] **Step 6:** Commit: `feat: keystatic admin`.

---

### Task 14: SEO, безопасность, аналитика, деплой

**Files:**
- Create: `public/_headers`, `public/robots.txt`, `src/pages/og/[...path].png.ts` (OG-картинки: satori + @resvg/resvg-js), `src/components/ConsentBanner.astro`, `src/pages/konfidentsialnost.astro` (+ kk), `src/pages/kontakty.astro` (+ kk), `src/pages/404.astro`, `wrangler.jsonc`, `.github/workflows/deploy.yml`, `.github/dependabot.yml`, `lighthouserc.json`, `docs/OPERATIONS.md`
- Test: `tests/unit/headers.test.ts`, `tests/unit/budget.test.ts`, `tests/e2e/seo.spec.ts`

**Interfaces:**
- `_headers` для `/*`:
  - `Content-Security-Policy: default-src 'self'; script-src 'self' https://mc.yandex.ru https://yastatic.net; img-src 'self' data: https://mc.yandex.ru; connect-src 'self' https://mc.yandex.ru https://api.github.com; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'self'`;
  - `Strict-Transport-Security: max-age=31536000; includeSubDomains; preload`;
  - `X-Content-Type-Options: nosniff`;
  - `Referrer-Policy: strict-origin-when-cross-origin`;
  - `Permissions-Policy: geolocation=(), camera=(), microphone=()`.
  - Скрипт-островки подключаются как внешние файлы, поэтому `unsafe-inline` для скриптов не нужен. JSON-данные `type="application/json"` под CSP не попадают.
  - Для `/keystatic/*` отдельное, более мягкое правило CSP: разрешить `https://avatars.githubusercontent.com` в `img-src` и всё, что потребует админка. Проверить вручную в браузере.
- Метрика: ID из переменной окружения `PUBLIC_YM_ID` (**[владелец]** создаёт счётчик). Баннер ставит `localStorage['balyqshy:consent']='yes'`, только после этого скрипт Метрики подгружается.
- `deploy.yml`:
  - триггеры: `push` в `main`, `schedule: cron '0 */3 * * *'`, `workflow_dispatch`;
  - шаги: `actions/cache` для `.cache/met` (`key: met-${{ github.run_id }}`, `restore-keys: met-`, чтобы обновлённый кэш сохранялся каждый запуск), затем check, test, build, Lighthouse CI (mobile, 5 URL: `/`, `/zaprety/`, `/zaprety/karagandinskaya-oblast/`, `/klev/karaganda/`, `/kk/`; assert ≥ 0.9 по всем категориям), проверка ссылок (`lychee --offline dist`), `wrangler deploy`;
  - секреты: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `PUBLIC_YM_ID`, а также `KEYSTATIC_GITHUB_CLIENT_ID/SECRET`, `KEYSTATIC_SECRET` как секреты Worker.
- Sitemap: `@astrojs/sitemap` с `i18n: { defaultLocale: 'ru', locales: { ru: 'ru-KZ', kk: 'kk-KZ' } }`, без `/keystatic`.

- [ ] **Step 1: Write failing tests**
  ```ts
  // headers.test.ts
  test('CSP has no unsafe-eval and no script unsafe-inline');
  test('HSTS present');
  // budget.test.ts (читает dist/ после сборки)
  test('JS loaded by each built HTML page < 30 KB gzip (без Метрики)');
  // seo.spec.ts
  test('sitemap contains ru and kk ban pages with xhtml:link alternates');
  test('robots.txt disallows /keystatic and points to sitemap');
  test('no yandex metrika request before consent; request after clicking Принять');
  test('og:image resolves to 1200x630 png');
  test('unknown url → 404 page in ru with links to sections');
  ```
- [ ] **Step 2:** Run: `BALYQSHY_TEST=1 BALYQSHY_MET_FIXTURE=1 npm run build && npx vitest run tests/unit/headers.test.ts tests/unit/budget.test.ts && npx playwright test tests/e2e/seo.spec.ts`. Expected: FAIL.
- [ ] **Step 3:** Реализовать файлы. Политику конфиденциальности написать простым языком: какие данные собирает Метрика, зачем, как отказаться, контакт.
- [ ] **Step 4:** Run: тот же. Expected: PASS.
- [ ] **Step 5 [владелец]:**
  - создать репозиторий GitHub `balyqshy` и включить 2FA;
  - создать API-токен Cloudflare (права: Workers Scripts Edit, Account Read) и добавить его в Secrets;
  - создать GitHub OAuth App для Keystatic.
  - Исполнитель даёт пошаговую инструкцию в `docs/OPERATIONS.md` и ничего из этого не делает сам.
- [ ] **Step 6:** Пуш в `main` → workflow зелёный → `wrangler deploy` прошёл. Привязать `balyqshy.com` и `www` (редирект на апекс) как Custom Domain у Worker. Проверить `curl -I https://balyqshy.com/` → 200 + заголовки из `_headers`.
- [ ] **Step 7:** Commit: `feat: seo, security headers, consent, deploy pipeline`.

---

### Task 15: Данные запретов по 20 регионам

**Files:**
- Create: `src/data/bans/<regionId>-2026.yaml` × 20
- Test: существующие схема-тесты + `tests/unit/bans-data.test.ts`

- [ ] **Step 1: Write failing test** `bans-data.test.ts`:
  - для каждого из 20 регионов есть файл `-2026.yaml`;
  - у каждого периода есть `sourceId` и `https`-URL.
- [ ] **Step 2:** Run: `npx vitest run tests/unit/bans-data.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Собрать сроки 2026 года:
  - приказ МСХ РК № 78 от 03.03.2026 (prg.kz / zakon.uchet.kz / adilet.zan.kz);
  - решения акиматов и областных инспекций.
  - Записать периоды, места, что разрешено и штрафы со ссылками. Все записи — `verification: draft`.
  - Если источники расходятся, записать более строгий вариант и пояснить в `notes`.
- [ ] **Step 4:** Run: `npm test`. Expected: PASS.
- [ ] **Step 5 [владелец]:** В админке открыть каждую запись, перейти по ссылке на источник, сверить сроки и поставить `verified`. Это ≈ 20 минут на регион; можно делать порциями по неделям.
- [ ] **Step 6:** Commit: `content: 2026 fishing bans for 20 regions (draft)`.

---

### Task 16: Описания городов и казахский интерфейс

**Files:**
- Modify: `src/data/cities/*.yaml` (описания RU/KZ), `src/i18n/kk.ts`

- [ ] **Step 1:** Для каждого из 20 городов написать описание (≥ 300 знаков RU и KZ): ближайшие водоёмы, какая рыба, когда клюёт, как добраться. Только проверяемые факты; при сомнении — без цифр.
- [ ] **Step 2:** Вычитать `kk.ts`: живой казахский, русские термины там, где так понятнее («фидер», «спиннинг»).
- [ ] **Step 3:** Run: `npm test` (тест длины описаний из Task 3). Expected: PASS.
- [ ] **Step 4 [владелец]:** Просмотреть описания в админке (≈ 2 ч на все).
- [ ] **Step 5:** Commit: `content: city descriptions and kk ui strings`.

---

### Task 17: Статьи о правилах и зимние гайды

**Files:**
- Create: `src/content/articles/ru/`:
  - `pravila-rybalki-v-kazakhstane.mdoc`;
  - `pravila-rybalki-na-ldu.mdoc`;
  - `shtrafy-i-razreshenie-na-rybalku.mdoc`;
  - `zimnyaya-rybalka-dlya-novichka.mdoc`;
  - `chto-vzyat-na-zimnyuyu-rybalku.mdoc`.

- [ ] **Step 1:** Написать 5 статей (`status: draft`), каждая 1200–2000 слов.
  - Ориентироваться на запросы из `docs/2026-12-06-analiz-sprosa.md`.
  - В статьях о правилах — ссылки на источники (egov.kz, приказ № 78, Административный кодекс РК, статьи о штрафах) и блок FAQ.
  - В гайдах — уровень `novichok`, практичный список снаряжения, меры безопасности на льду (толщина льда, спасалки, не ходить в одиночку).
- [ ] **Step 2:** Run: `npm run build`. Expected: черновики в `dist/` не попали.
- [ ] **Step 3 [владелец]:** Прочитать, поправить и перевести в `published` (≈ 2,5 ч).
- [ ] **Step 4:** Commit: `content: rules articles and winter guides (draft)`.

---

### Task 18: Запуск и подключение поисковиков

**Files:**
- Modify: `docs/OPERATIONS.md` (раздел «Запуск»)

- [ ] **Step 1:** Финальная проверка на проде:
  - Lighthouse mobile по 5 URL из Task 14 ≥ 95 (цель спецификации). Если ниже 95, но ≥ 90, записать причину и план исправления;
  - PageSpeed Insights показывает LCP < 1,5 с на `/zaprety/karagandinskaya-oblast/`.
- [ ] **Step 2 [владелец]:** По инструкции подтвердить сайт в Google Search Console и Яндекс Вебмастере (регион — Казахстан), отправить `https://balyqshy.com/sitemap-index.xml`.
- [ ] **Step 3:** Проверить, что расписание `0 */3 * * *` отработало хотя бы дважды и время «обновлено» на странице клёва меняется.
- [ ] **Step 4:** Commit: `docs: launch checklist`.

---

## Порядок и зависимости

- Task 1 (макеты) идёт параллельно с Tasks 2–7.
- Tasks 8–14 выполняются по порядку и требуют выбора владельца из Task 1.
- Tasks 15–17 (контент) можно начинать сразу после Task 4 (схема `bans`) и Task 12 (схема статей). Чем раньше начаты шаги [владелец], тем лучше: это узкое место (~2 ч в неделю).
- Task 18 — в начале февраля.
