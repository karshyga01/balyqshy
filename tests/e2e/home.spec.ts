// Home page. Built with BALYQSHY_TEST=1 BALYQSHY_MET_FIXTURE=1: every city gets the Karaganda MET fixture
// (page "now" = 06.12 04:19 in Kazakhstan, so the headline day is «Сегодня»), except zhezkazgan, which has
// no forecast. Ban fixtures: verified karaganda-2026 and pavlodar-2025 only, so Astana is «Данные уточняются».
import { gzipSync } from 'node:zlib';
import { expect, test, type Page } from '@playwright/test';
import { fill, type Dict } from '../../src/i18n';
import { kk } from '../../src/i18n/kk';
import { ru } from '../../src/i18n/ru';

const KEY = 'balyqshy:city';
const field = (page: Page, name: string) => page.locator(`[data-home="${name}"]`);

async function choose(page: Page, name: string) {
  await field(page, 'picker').locator('summary').click();
  await field(page, 'picker').getByRole('link', { name, exact: true }).click();
}

test('default city Astana', async ({ page }) => {
  await page.goto('/');
  await expect(field(page, 'city')).toHaveText('Астана');
  await expect(field(page, 'score')).toHaveText(/^Сегодня: [1-5] из 5$/);
  await expect(field(page, 'verdict')).toHaveText(/клёв$/);
  await expect(page.locator('.glints li')).toHaveCount(5);
  await expect(field(page, 'forecast')).toHaveAttribute('href', '/klev/astana/');

  const ban = field(page, 'ban');
  await expect(ban).toHaveAttribute('data-tone', 'neutral');
  await expect(field(page, 'ban-label')).toHaveText('Данные уточняются');
  await expect(field(page, 'ban-asof')).toHaveText(/^на \d{2}\.\d{2}\.\d{4}$/);
  await expect(field(page, 'ban-link')).toHaveAttribute('href', '/zaprety/astana/');
  await expect(ban).toContainText('Проверяйте перед выездом.');

  // MET attribution next to the score, not only in the footer; never «Yr».
  await expect(page.locator('main [data-home="attribution"]')).toHaveText('Данные погоды: MET Norway, CC BY 4.0');
  await expect(page.locator('main')).toContainText('Оценка клёва — ориентир, а не гарантия.');
  expect(await page.content()).not.toMatch(/\bYr\b/);
});

test('choosing Karaganda persists after reload', async ({ page }) => {
  await page.goto('/');
  await choose(page, 'Караганда');
  await expect(page).toHaveURL('/');
  await expect(field(page, 'city')).toHaveText('Караганда');
  await expect(field(page, 'picker')).not.toHaveAttribute('open', '');
  await expect(field(page, 'forecast')).toHaveAttribute('href', '/klev/karaganda/');
  await expect(field(page, 'ban-link')).toHaveAttribute('href', '/zaprety/karagandinskaya-oblast/');
  await expect(field(page, 'region')).toHaveText('Карагандинская область');
  expect(await page.evaluate((k) => localStorage.getItem(k), KEY)).toBe('karaganda');

  await page.reload();
  await expect(field(page, 'city')).toHaveText('Караганда');
  await expect(field(page, 'forecast')).toHaveAttribute('href', '/klev/karaganda/');
  await expect(field(page, 'picker').locator('a[aria-current="true"]')).toHaveAttribute('data-city', 'karaganda');

  // The choice is per site, so the kk home opens on the same city.
  await page.goto('/kk/');
  await expect(field(page, 'city')).toHaveText('Қарағанды');
  await expect(field(page, 'forecast')).toHaveAttribute('href', '/kk/qabu/qaragandy/');
});

test('localStorage throwing → still renders Astana', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('blocked');
      },
    });
  });
  await page.goto('/');
  await expect(field(page, 'city')).toHaveText('Астана');
  await expect(field(page, 'score')).toHaveText(/^Сегодня: [1-5] из 5$/);
  // Choosing still works for this visit, it just is not remembered.
  await choose(page, 'Караганда');
  await expect(field(page, 'city')).toHaveText('Караганда');
  expect(errors).toEqual([]);
});

test('unknown saved city falls back to Astana', async ({ page }) => {
  await page.addInitScript((k) => localStorage.setItem(k, 'atlantis'), KEY);
  await page.goto('/');
  await expect(field(page, 'city')).toHaveText('Астана');
  await expect(field(page, 'forecast')).toHaveAttribute('href', '/klev/astana/');
});

test('city without a forecast says so and lights no glints', async ({ page }) => {
  await page.goto('/');
  await choose(page, 'Жезказган');
  await expect(field(page, 'verdict')).toHaveText('Прогноз временно недоступен');
  await expect(field(page, 'score')).toBeHidden();
  await expect(page.locator('.glints li.on')).toHaveCount(0);
  await expect(field(page, 'forecast')).toHaveAttribute('href', '/klev/zhezkazgan/');
  await expect(field(page, 'ban-link')).toHaveAttribute('href', '/zaprety/oblast-ulytau/');
  await expect(field(page, 'ban')).toHaveAttribute('data-tone', 'neutral');
});

test('works without JavaScript: Astana, build date, picker links to forecast pages', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('/');
  await expect(field(page, 'city')).toHaveText('Астана');
  await expect(field(page, 'score')).toHaveText(/^Сегодня: [1-5] из 5$/);
  await expect(field(page, 'ban-label')).toHaveText('Данные уточняются');
  await expect(field(page, 'ban-asof')).toHaveText(/^на \d{2}\.\d{2}\.\d{4}$/);
  const links = field(page, 'picker').locator('a[data-city]');
  await expect(links).toHaveCount(20);
  await choose(page, 'Караганда');
  await expect(page).toHaveURL('/klev/karaganda/');
  await ctx.close();
});

// Every box below the picker keeps its size whatever city is shown. Fixture builds give every city the same
// forecast, so the test swaps to cities with really different data: zhezkazgan (no forecast: no score,
// chip or best time) and karaganda rewritten to the longest texts any city can get in that language.
const SHIFT_BOXES = [
  '.home-sky',
  'h1',
  '[data-home="lead"]',
  '[data-home="best"]',
  '[data-home="forecast"]',
  '[data-home="score"]',
  '[data-home="ban"]',
  '[data-home="ban-label"]',
  '[data-home="ban-sub"]',
  '[data-season]',
  '[data-home="popular"]',
];

const longest = (xs: string[]) => xs.reduce((a, b) => (b.length > a.length ? b : a));

/** Longest texts a city summary can hold in `d`'s language (see src/lib/home/summary.ts). */
function worstCase(d: Dict) {
  const when = longest([d['forecast.when.today'], d['forecast.when.tomorrow'], '08.12']);
  const reasons = (['pressure', 'wind', 'temp', 'precip', 'moon', 'good'] as const).map((r) => d[`bite.reason.${r}`]);
  return {
    when,
    verdict: longest(([1, 2, 3, 4, 5] as const).map((n) => d[`bite.${n}`])),
    lead: longest([...reasons, d['home.noForecast']]),
    best: `${d['forecast.best']}: 07:40–09:30, 14:50–16:10`,
    score: { stars: 5, text: fill(d['forecast.score'], { day: when, stars: 5 }) },
    ban: {
      tone: 'red',
      label: longest([
        d['ban.status.banned'],
        d['ban.status.partial'],
        d['ban.status.allowed'],
        d['ban.status.unknown'],
        d['ban.reference.banned'],
        d['ban.reference.partial'],
        d['ban.reference.free'],
      ]),
      sub: longest([fill(d['ban.until'], { date: '30.05.2027' }), fill(d['ban.next'], { date: '01.04.2027' })]),
      region: d === ru ? 'Восточно-Казахстанская область' : 'Шығыс Қазақстан облысы',
    },
  };
}

/** Serve `path` with the summary of city `id` patched by `patch`. */
async function patchSummary(page: Page, path: string, id: string, patch: ReturnType<typeof worstCase>) {
  await page.route(
    (url) => url.pathname === path,
    async (route) => {
      const res = await route.fetch();
      const html = (await res.text()).replace(
        /(<script type="application\/json" id="home-data">)(.*?)(<\/script>)/s,
        (_, open: string, json: string, close: string) => {
          const data = JSON.parse(json);
          const city = data.cities.find((c: { id: string }) => c.id === id);
          Object.assign(city, patch, { ban: { ...city.ban, ...patch.ban } });
          return open + JSON.stringify(data).replace(/</g, '\u003c') + close;
        },
      );
      await route.fulfill({ response: res, body: html });
    },
  );
}

async function boxes(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  return page.evaluate(
    (sels) =>
      sels.map((sel) => {
        const r = document.querySelector(sel)!.getBoundingClientRect();
        return { sel, x: r.x, y: r.y, w: r.width, h: r.height };
      }),
    SHIFT_BOXES,
  );
}

/** Layout-shift score of the page load so far (Chromium Layout Instability API). */
function loadShift(page: Page) {
  return page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        let sum = 0;
        new PerformanceObserver((list) => {
          for (const e of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) {
            if (!e.hadRecentInput) sum += e.value;
          }
        }).observe({ type: 'layout-shift', buffered: true });
        setTimeout(() => resolve(sum), 300);
      }),
  );
}

test('swapping the city never shifts the layout (no forecast, longest texts)', async ({ page }) => {
  for (const [path, dict, zh, kar] of [
    ['/', ru, 'Жезказган', 'Караганда'],
    ['/kk/', kk, 'Жезқазған', 'Қарағанды'],
  ] as const) {
    await page.goto(path);
    await expect(field(page, 'city')).toHaveText('Астана');
    const base = await boxes(page);
    const baseShift = await loadShift(page);

    // Saved city without a forecast, restored on load.
    await page.evaluate((k) => localStorage.setItem(k, 'zhezkazgan'), KEY);
    await page.reload();
    await expect(field(page, 'city')).toHaveText(zh);
    await expect(field(page, 'score')).toBeHidden();
    expect(await boxes(page), `${path} zhezkazgan`).toEqual(base);
    expect(await loadShift(page), `${path} zhezkazgan CLS`).toBeLessThanOrEqual(baseShift + 0.001);

    // Longest possible texts, chosen in the picker.
    await page.evaluate((k) => localStorage.removeItem(k), KEY);
    await patchSummary(page, path, 'karaganda', worstCase(dict));
    await page.reload();
    await choose(page, kar);
    await expect(field(page, 'ban')).toHaveAttribute('data-tone', 'red');
    expect(await boxes(page), `${path} longest texts`).toEqual(base);
    await page.unrouteAll();
    await page.evaluate((k) => localStorage.removeItem(k), KEY);
  }
});

test('season block matches the build month and links to sections', async ({ page }) => {
  const SEASON_BY_MONTH = ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'];
  const LINKS: Record<string, { ru: string[]; kk: string[] }> = {
    // Article links go to the article only when it is published in that language, otherwise to the section
    // index (src/lib/articles/links.ts). Fixture articles (tests/fixtures/data/articles): the beginner guide is
    // published in ru and kk, the gear guide is a draft, the ice rules are published in ru only.
    winter: {
      ru: ['/gaidy/zimnyaya-rybalka-dlya-novichka/', '/gaidy/', '/pravila/pravila-rybalki-na-ldu/'],
      kk: ['/kk/nusqaulyqtar/qysqy-balyq-aulau/', '/kk/nusqaulyqtar/', '/kk/erezheler/'],
    },
    spring: { ru: ['/zaprety/'], kk: ['/kk/tyiym/'] },
    summer: { ru: ['/klev/'], kk: ['/kk/qabu/'] },
    autumn: { ru: ['/klev/', '/gaidy/'], kk: ['/kk/qabu/', '/kk/nusqaulyqtar/'] },
  };
  for (const lang of ['ru', 'kk'] as const) {
    await page.goto(lang === 'ru' ? '/' : '/kk/');
    const asof = (await field(page, 'ban-asof').innerText()).match(/(\d{2})\.(\d{2})\.(\d{4})/)!;
    const season = SEASON_BY_MONTH[Number(asof[2]) - 1];
    const block = page.locator('[data-season]');
    await expect(block).toHaveAttribute('data-season', season);
    await expect(block.locator('h2')).toHaveText(/\S/);
    const hrefs = await block.locator('a').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
    expect(hrefs, lang).toEqual(LINKS[season][lang]);
  }
});

test('kk home: Kazakh texts and kk links', async ({ page }) => {
  await page.goto('/kk/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'kk');
  await expect(field(page, 'city')).toHaveText('Астана');
  await expect(field(page, 'score')).toHaveText(/^Бүгін: 5-тен [1-5]$/);
  await expect(field(page, 'verdict')).toHaveText(/^Қабу /);
  await expect(field(page, 'forecast')).toHaveAttribute('href', '/kk/qabu/astana/');
  await expect(field(page, 'ban-link')).toHaveAttribute('href', '/kk/tyiym/astana/');
  await expect(field(page, 'ban-asof')).toHaveText(/^\d{2}\.\d{2}\.\d{4} жағдай бойынша$/);
  await expect(page.locator('main [data-home="attribution"]')).toHaveText('Ауа райы деректері: MET Norway, CC BY 4.0');
  await choose(page, 'Қарағанды');
  await expect(field(page, 'forecast')).toHaveAttribute('href', '/kk/qabu/qaragandy/');
  await expect(field(page, 'ban-link')).toHaveAttribute('href', '/kk/tyiym/qaragandy-oblysy/');
  expect(await page.content()).not.toMatch(/\bYr\b/);
});

test('popular cities link to forecast pages with scores', async ({ page }) => {
  await page.goto('/');
  const chips = field(page, 'popular').locator('a');
  await expect(chips).toHaveCount(6);
  for (const a of await chips.all()) await expect(a).toHaveAttribute('href', /^\/klev\/[a-z0-9-]+\/$/);
  await expect(field(page, 'popular').locator('a[href="/klev/astana/"] .stars')).toHaveAttribute('data-stars', /^[1-5]$/);
});

test('embedded city summary: 20 cities, script-safe', async ({ page }) => {
  await page.goto('/');
  const raw = await page.locator('script#home-data').textContent();
  expect(raw).not.toContain('<');
  const data = JSON.parse(raw!);
  expect(data.cities).toHaveLength(20);
  const astana = data.cities.find((c: { id: string }) => c.id === 'astana');
  expect(astana).toMatchObject({ name: 'Астана', forecast: '/klev/astana/', ban: { href: '/zaprety/astana/', tone: 'neutral' } });
  expect(astana.score.stars).toBeGreaterThanOrEqual(1);
  const zh = data.cities.find((c: { id: string }) => c.id === 'zhezkazgan');
  expect(zh.score).toBeNull();
  // Green only with a verified current-year record.
  for (const c of data.cities) if (c.id !== 'karaganda') expect(c.ban.tone, c.id).not.toBe('green');
});

test('home JSON-LD: WebSite and Organization', async ({ page }) => {
  await page.goto('/');
  const blocks = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((t) => JSON.parse(t));
  const site = blocks.find((b) => b['@type'] === 'WebSite');
  const org = blocks.find((b) => b['@type'] === 'Organization');
  expect(site).toMatchObject({ name: 'Balyqshy', url: 'https://balyqshy.com/', inLanguage: 'ru-KZ' });
  expect(org).toMatchObject({ name: 'Balyqshy', url: 'https://balyqshy.com/' });
  await expect(page).toHaveTitle('Balyqshy — рыбалка в Казахстане');
  await expect(page.locator('link[hreflang="kk-KZ"]')).toHaveAttribute('href', 'https://balyqshy.com/kk/');
});

test('city picker ships at most 4 KB of JS; page JS under 30 KB (gzip)', async ({ page, request }) => {
  await page.goto('/');
  const scripts = page.locator('script:not([type="application/ld+json"]):not([type="application/json"])');
  await expect(scripts).toHaveCount(1);
  const src = await scripts.first().getAttribute('src');
  expect(src, 'island is an external file (CSP: no inline scripts)').toBeTruthy();
  const code = await (await request.get(src!)).text();
  expect(code.length).toBeLessThanOrEqual(4 * 1024);
  expect(gzipSync(code).length).toBeLessThanOrEqual(4 * 1024);
  expect(gzipSync(code).length).toBeLessThan(30 * 1024);
});

test('fits a 390px screen without horizontal scroll', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ['/', '/kk/']) {
    await page.goto(path);
    await field(page, 'picker').locator('summary').click();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});
