// Ban pages. Built with BALYQSHY_TEST=1: the bans collection then holds only the fixtures in
// tests/fixtures/data/bans (verified karaganda-2026, verified pavlodar-2025 → reference mode in 2026).
// The build day of test builds is pinned to 2026-03-02 (TEST_BUILD_DAY, src/lib/bans/load.ts). Status checks
// that depend on "today" pin the browser clock to a later day and go through the live status island.
import { readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { expect, test, type Page } from '@playwright/test';
import { parse } from 'yaml';

const KARAGANDA = '/zaprety/karagandinskaya-oblast/';
const PAVLODAR = '/zaprety/pavlodarskaya-oblast/';

interface RegionYaml {
  slug: { ru: string; kk: string };
  nameIn: { ru: string; kk: string };
}
const REGIONS: RegionYaml[] = readdirSync('src/data/regions')
  .filter((f) => f.endsWith('.yaml'))
  .map((f) => parse(readFileSync(`src/data/regions/${f}`, 'utf8')) as RegionYaml);

/** Browser "now" in Kazakhstan: 11:00 Asia/Almaty on `date`. */
async function pinDate(page: Page, date: string) {
  await page.clock.setFixedTime(new Date(`${date}T06:00:00Z`));
}

const status = (page: Page) => page.locator('[data-ban="status"]');
const field = (page: Page, name: string) => page.locator(`[data-ban="${name}"]`);

test('region page shows status, periods, source link, disclaimer', async ({ page }) => {
  await page.goto(KARAGANDA);
  await expect(page.locator('h1')).toContainText(/^Запрет на рыбалку в Карагандинской области \d{4}$/);
  await expect(status(page)).toBeVisible();
  await expect(field(page, 'headline')).toHaveText(/\S/);

  const rows = page.locator('[data-ban-periods] tbody tr');
  await expect(rows).toHaveCount(3);
  await expect(page.locator('[data-ban-periods]').first()).toContainText('16.04.2026');

  const src = page.locator('a[href="https://adilet.zan.kz/rus/docs/V2600038112"]').first();
  await expect(src).toHaveAttribute('rel', 'noopener');
  await expect(src).toHaveAttribute('target', '_blank');
  // Every source shows its document date.
  await expect(page.locator('[data-ban-sources] li').first()).toContainText('Дата документа: 03.03.2026');
  await expect(page.locator('[data-ban-sources] li').nth(1)).toContainText('Дата документа: 08.04.2026');

  await expect(field(page, 'disclaimer')).toContainText('Информация справочная. Официальный источник —');
  await expect(field(page, 'disclaimer')).toContainText('Проверяйте перед выездом.');

  // Record notes carry critical info and are shown near the status block.
  await expect(page.locator('[data-ban-notes]')).toContainText('зонах покоя');
  // Forecast links for the region's cities.
  await expect(page.locator('[data-ban-cities] a[href="/klev/karaganda/"]')).toHaveCount(1);
});

test('island refreshes status to today and lists every active period', async ({ page }) => {
  await pinDate(page, '2026-05-01');
  await page.goto(KARAGANDA);
  await expect(field(page, 'asof')).toHaveText('на 01.05.2026');
  await expect(status(page)).toHaveAttribute('data-tone', 'red');
  await expect(field(page, 'headline')).toHaveText('Рыбалка запрещена');
  await expect(field(page, 'subline')).toHaveText('Действует до 30.05.2026');
  const active = field(page, 'active').locator('li');
  await expect(active).toHaveCount(2);
  await expect(active.nth(0)).toContainText('Полный запрет');
  await expect(active.nth(0)).toContainText('16.04.2026 – 30.05.2026');
  await expect(active.nth(1)).toContainText('Частичный запрет');
  await expect(active.nth(1)).toContainText('Лов судака');
});

test('island keeps the build-time status when the device date is earlier than the build day', async ({ page }) => {
  // A phone with a wrong (past) date must not recompute the status for an older day.
  await pinDate(page, '2026-02-01');
  await page.goto(KARAGANDA);
  await expect(field(page, 'asof')).toHaveText('на 02.03.2026');
  await expect(status(page)).toHaveAttribute('data-tone', 'green');
  await expect(field(page, 'headline')).toHaveText('Сезонного запрета сейчас нет');
  // Same day: nothing to refresh either.
  await pinDate(page, '2026-03-02');
  await page.goto(KARAGANDA);
  await expect(field(page, 'asof')).toHaveText('на 02.03.2026');
  await expect(field(page, 'subline')).toHaveText('Ближайший запрет начнётся 16.04.2026');
});

test('reference-mode banner and no green tone', async ({ page }) => {
  await pinDate(page, '2026-05-01');
  await page.goto(PAVLODAR);
  await expect(field(page, 'asof')).toHaveText('на 01.05.2026');
  await expect(status(page)).toHaveAttribute('data-tone', 'neutral');
  await expect(field(page, 'banner')).toContainText('Показаны сроки 2025 года');
  await expect(field(page, 'banner')).toContainText('Приказ на 2026 год ещё не опубликован.');
  await expect(field(page, 'headline')).toHaveText('По прошлому году в эти даты действовал запрет');
  // Last year's original dates, not shifted ones.
  await expect(field(page, 'active').locator('li').first()).toContainText('10.04.2025 – 10.06.2025');

  await pinDate(page, '2026-08-01');
  await page.goto(PAVLODAR);
  await expect(field(page, 'asof')).toHaveText('на 01.08.2026');
  await expect(status(page)).toHaveAttribute('data-tone', 'neutral');
  await expect(field(page, 'headline')).toHaveText('По прошлому году в эти даты запрета не было');
  await expect(status(page)).not.toContainText('Сезонного запрета сейчас нет');
});

test('status visible with JS disabled', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto(KARAGANDA);
  await expect(status(page)).toBeVisible();
  await expect(field(page, 'asof')).toHaveText(/^на \d{2}\.\d{2}\.\d{4}$/);
  await expect(field(page, 'headline')).toHaveText(/\S/);
  await page.goto('/kk/tyiym/qaragandy-oblysy/');
  await expect(field(page, 'asof')).toHaveText(/^\d{2}\.\d{2}\.\d{4} жағдай бойынша$/);
  await ctx.close();
});

test('kk page exists for every region and links back via hreflang', async ({ request }) => {
  expect(REGIONS).toHaveLength(20);
  for (const r of REGIONS) {
    const ruPath = `/zaprety/${r.slug.ru}/`;
    const kkPath = `/kk/tyiym/${r.slug.kk}/`;
    const ru = await request.get(ruPath);
    expect(ru.status(), ruPath).toBe(200);
    expect(await ru.text()).toContain(`<link rel="alternate" hreflang="kk-KZ" href="https://balyqshy.com${kkPath}">`);
    const kk = await request.get(kkPath);
    expect(kk.status(), kkPath).toBe(200);
    const html = await kk.text();
    expect(html).toContain('<html lang="kk"');
    expect(html).toContain(`<link rel="alternate" hreflang="ru-KZ" href="https://balyqshy.com${ruPath}">`);
    expect(html).toContain(`${r.nameIn.kk} балық аулауға тыйым`);
  }
});

test('index lists 20 regions with status chips', async ({ page }) => {
  for (const [path, prefix] of [
    ['/zaprety/', '/zaprety/'],
    ['/kk/tyiym/', '/kk/tyiym/'],
  ]) {
    await page.goto(path);
    const items = page.locator('[data-ban-index] > li');
    await expect(items).toHaveCount(20);
    for (const li of await items.all()) {
      await expect(li.locator('a')).toHaveAttribute('href', new RegExp(`^${prefix}[a-z0-9-]+/$`));
      await expect(li.locator('[data-kind]')).toHaveText(/\S/);
    }
  }
  await page.goto('/zaprety/');
  await expect(page.locator(`[data-ban-index] a[href="${KARAGANDA}"]`)).toHaveCount(1);
});

test('FAQPage JSON-LD parses', async ({ page }) => {
  await page.goto(KARAGANDA);
  const blocks = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((t) => JSON.parse(t));
  const faq = blocks.find((b) => b['@type'] === 'FAQPage');
  expect(faq).toBeDefined();
  expect(faq.mainEntity.map((q: { name: string }) => q.name)).toEqual([
    'Когда запрет?',
    'Что разрешено во время запрета?',
    'Какой штраф?',
  ]);
  for (const q of faq.mainEntity) {
    expect(q['@type']).toBe('Question');
    expect(q.acceptedAnswer['@type']).toBe('Answer');
    expect(q.acceptedAnswer.text.trim()).not.toBe('');
  }
  const crumbs = blocks.find((b) => b['@type'] === 'BreadcrumbList');
  expect(crumbs.itemListElement.map((i: { item: string }) => i.item)).toEqual([
    'https://balyqshy.com/',
    'https://balyqshy.com/zaprety/',
    `https://balyqshy.com${KARAGANDA}`,
  ]);
  // The FAQ is also visible on the page.
  await expect(page.locator('[data-ban-faq] summary')).toHaveCount(3);
});

test('status island ships at most 3 KB of JS (gzip)', async ({ page, request }) => {
  await page.goto(KARAGANDA);
  const scripts = page.locator('script:not([type="application/ld+json"]):not([type="application/json"])');
  expect(await scripts.count()).toBeGreaterThan(0);
  let total = 0;
  for (const s of await scripts.all()) {
    const src = await s.getAttribute('src');
    const code = src ? await (await request.get(src)).text() : await s.innerText();
    total += gzipSync(code).length;
  }
  expect(total).toBeLessThanOrEqual(3 * 1024);
});
