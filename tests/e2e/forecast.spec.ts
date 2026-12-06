// Forecast pages. Built with BALYQSHY_MET_FIXTURE=1: every city gets tests/fixtures/met-karaganda.json
// (fetchedAt 2026-12-05T23:19:32Z = 06.12 04:19 in Kazakhstan, the page "now" unless BALYQSHY_NOW is set),
// except zhezkazgan, which gets no forecast at all. No network calls.
import { readFileSync, readdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { parse } from 'yaml';
import { PAGE_SCRIPTS } from './scripts';

const KARAGANDA = '/klev/karaganda/';
const KARAGANDA_KK = '/kk/qabu/qaragandy/';

interface CityYaml {
  slug: { ru: string; kk: string };
  name: { ru: string; kk: string };
}
const CITIES: CityYaml[] = readdirSync('src/data/cities')
  .filter((f) => f.endsWith('.yaml'))
  .map((f) => parse(readFileSync(`src/data/cities/${f}`, 'utf8')) as CityYaml);

test('city page shows 5 days with stars and updated time', async ({ page }) => {
  const res = await page.goto(KARAGANDA);
  expect(res?.status()).toBe(200);
  await expect(page.locator('h1')).toHaveText('Прогноз клёва в Караганде на 5 дней');

  const days = page.locator('[data-forecast-day]');
  await expect(days).toHaveCount(5);
  for (const day of await days.all()) {
    await expect(day.locator('.stars[data-stars]')).toHaveAttribute('data-stars', /^[1-5]$/);
    await expect(day.locator('.stars')).toHaveAttribute('aria-label', /клёв/);
    await expect(day.locator('[data-forecast="best"]')).toContainText(/\d\d:\d\d–\d\d:\d\d/);
  }
  await expect(days.first()).toContainText('06.12');
  await expect(page.locator('[data-forecast="updated"]')).toHaveText('Обновлено 06.12 04:19');
  await expect(page.locator('[data-forecast="stale"]')).toHaveCount(0);
  await expect(page.locator('[data-forecast="unavailable"]')).toHaveCount(0);

  // Today's score is stated in text, not only by the glints.
  await expect(page.locator('[data-forecast="headline"]')).toHaveText(/^Сегодня: [1-5] из 5$/);
});

test('shows MET attribution and "это ориентир" note', async ({ page }) => {
  await page.goto(KARAGANDA);
  await expect(page.locator('main [data-forecast="attribution"]')).toHaveText('Данные погоды: MET Norway, CC BY 4.0');
  await expect(page.locator('main')).toContainText('Оценка клёва — ориентир, а не гарантия.');
  // How the score is computed, with the weights from src/lib/bite/weights.ts.
  const how = page.locator('[data-forecast="method"]');
  await expect(how).toContainText('Как считается оценка');
  await expect(how).toContainText('Давление — 35%');
  await expect(how).toContainText('Луна — 20%');
  // Never the product name of MET's consumer app.
  expect(await page.content()).not.toMatch(/\bYr\b/);

  await page.goto(KARAGANDA_KK);
  await expect(page.locator('main [data-forecast="attribution"]')).toHaveText('Ауа райы деректері: MET Norway, CC BY 4.0');
  expect(await page.content()).not.toMatch(/\bYr\b/);
});

test('unavailable forecast renders fallback text, page still 200', async ({ page }) => {
  const res = await page.goto('/klev/zhezkazgan/');
  expect(res?.status()).toBe(200);
  await expect(page.locator('h1')).toHaveText('Прогноз клёва в Жезказгане на 5 дней');
  await expect(page.locator('[data-forecast="unavailable"]')).toContainText('Прогноз временно недоступен');
  await expect(page.locator('[data-forecast-day]')).toHaveCount(0);
  // The rest of the page stays useful.
  await expect(page.locator('[data-forecast="about"]')).toContainText('Кенгирского водохранилища');
  await expect(page.locator('[data-forecast="waters"] li')).toHaveCount(2);
  await expect(page.locator('[data-forecast="ban"] a[href="/zaprety/oblast-ulytau/"]')).toHaveCount(1);
});

test('links to region ban page', async ({ page }) => {
  await page.goto(KARAGANDA);
  const ban = page.locator('[data-forecast="ban"]');
  await expect(ban).toBeVisible();
  await expect(ban.locator('a[href="/zaprety/karagandinskaya-oblast/"]')).toHaveCount(1);
  await expect(ban.locator('[data-ban="headline"]')).toHaveText(/\S/);
  await expect(page.locator('[data-forecast="waters"] li')).toHaveCount(5);
  await expect(page.locator('[data-forecast="waters"]')).toContainText('Самаркандское водохранилище');

  await page.goto(KARAGANDA_KK);
  await expect(page.locator('h1')).toHaveText('Қарағанды: балықтың қабу болжамы 5 күнге');
  await expect(page.locator('[data-forecast="ban"] a[href="/kk/tyiym/qaragandy-oblysy/"]')).toHaveCount(1);
});

test('ban status is never green without a verified current-year record', async ({ page }) => {
  // Test build: karaganda has a verified record for 2026 only; ulytau has none.
  await page.goto('/klev/zhezkazgan/');
  await expect(page.locator('[data-forecast="ban"]')).toHaveAttribute('data-tone', 'neutral');
});

test('index lists 20 cities', async ({ page }) => {
  for (const [path, prefix] of [
    ['/klev/', '/klev/'],
    ['/kk/qabu/', '/kk/qabu/'],
  ]) {
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    const items = page.locator('[data-forecast-index] > li');
    await expect(items).toHaveCount(20);
    for (const li of await items.all()) {
      await expect(li.locator('a')).toHaveAttribute('href', new RegExp(`^${prefix}[a-z0-9-]+/$`));
    }
  }
  await page.goto('/klev/');
  await expect(page.locator(`[data-forecast-index] a[href="${KARAGANDA}"]`)).toContainText('Караганда');
  await expect(page.locator(`[data-forecast-index] a[href="${KARAGANDA}"] .stars`)).toHaveAttribute('data-stars', /^[1-5]$/);
});

test('every city page exists in ru and kk with hreflang pair', async ({ request }) => {
  expect(CITIES).toHaveLength(20);
  for (const c of CITIES) {
    const ruPath = `/klev/${c.slug.ru}/`;
    const kkPath = `/kk/qabu/${c.slug.kk}/`;
    const ru = await request.get(ruPath);
    expect(ru.status(), ruPath).toBe(200);
    expect(await ru.text()).toContain(`<link rel="alternate" hreflang="kk-KZ" href="https://balyqshy.com${kkPath}">`);
    const kk = await request.get(kkPath);
    expect(kk.status(), kkPath).toBe(200);
    const html = await kk.text();
    expect(html).toContain('<html lang="kk"');
    expect(html).toContain(`<link rel="alternate" hreflang="ru-KZ" href="https://balyqshy.com${ruPath}">`);
    expect(html).toContain(`${c.name.kk}: балықтың қабу болжамы 5 күнге`);
  }
  const index = await (await request.get('/klev/')).text();
  expect(index).toContain('<link rel="alternate" hreflang="kk-KZ" href="https://balyqshy.com/kk/qabu/">');
});

test('BreadcrumbList JSON-LD', async ({ page }) => {
  await page.goto(KARAGANDA);
  const blocks = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((t) => JSON.parse(t));
  const crumbs = blocks.find((b) => b['@type'] === 'BreadcrumbList');
  expect(crumbs.itemListElement.map((i: { item: string }) => i.item)).toEqual([
    'https://balyqshy.com/',
    'https://balyqshy.com/klev/',
    `https://balyqshy.com${KARAGANDA}`,
  ]);
});

test('forecast pages ship no client JS, except the stale-green guard next to a green status', async ({ page }) => {
  for (const path of ['/klev/astana/', '/klev/']) {
    await page.goto(path);
    await expect(page.locator(PAGE_SCRIPTS)).toHaveCount(0);
  }
  // The test build day makes karaganda green (stale-green.spec.ts): only the guard loads.
  await page.goto(KARAGANDA);
  await expect(page.locator(PAGE_SCRIPTS)).toHaveCount(1);
  await expect(page.locator(PAGE_SCRIPTS)).toHaveAttribute('src', /\/StaleGreenGuard\./);
});

test('fits a 390px screen without horizontal scroll', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of [KARAGANDA, KARAGANDA_KK, '/klev/']) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});
