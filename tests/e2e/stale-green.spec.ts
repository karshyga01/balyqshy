// Stale-green guard (src/components/bans/staleGreen.ts). Build-time ban statuses on the home page, the forecast
// pages (RegionBan) and the /zaprety/ index are snapshots of the build day; if deploys stop, a green «можно»
// must not outlive that day. Test builds (BALYQSHY_TEST=1) pin the build day to 2026-03-02 (TEST_BUILD_DAY in
// src/lib/bans/load.ts), when the verified karaganda-2026 fixture is green. The browser clock is pinned:
// on the build day green stays; on any later day it turns neutral in place; an earlier device date changes nothing.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { PAGE_SCRIPTS } from './scripts';

const BUILD_DAY = '2026-03-02';
const NEXT_DAY = '2026-03-03';
const STALE_RU = 'Статус на 02.03 — откройте страницу области';
const STALE_KK = '02.03 күнгі мәртебе — облыс бетін ашыңыз';
const GREEN_RU = 'Сезонного запрета сейчас нет';
const BAN_PAGE = '/zaprety/karagandinskaya-oblast/';
const GUARD = 'script[src*="/StaleGreenGuard."]';

/** Browser "now": 11:00 in Kazakhstan on `date`. */
async function pinDay(page: Page, date: string) {
  await page.clock.setFixedTime(new Date(`${date}T06:00:00Z`));
}

const box = async (l: Locator) => {
  const b = (await l.boundingBox())!;
  return { width: Math.round(b.width), height: Math.round(b.height) };
};

test.describe('forecast page (RegionBan)', () => {
  const ban = (page: Page) => page.locator('[data-forecast="ban"]');

  test('green on the build day; neutral in place on a later day, link kept', async ({ page }) => {
    await pinDay(page, BUILD_DAY);
    await page.goto('/klev/karaganda/');
    await expect(ban(page)).toHaveAttribute('data-ban-day', BUILD_DAY);
    await expect(ban(page)).toHaveAttribute('data-tone', 'green');
    await expect(ban(page).locator('.verdict')).toHaveText(GREEN_RU);
    await expect(ban(page).locator('.sub')).toBeVisible();
    const before = await box(ban(page));

    await pinDay(page, NEXT_DAY);
    await page.goto('/klev/karaganda/');
    await expect(ban(page)).toHaveAttribute('data-tone', 'neutral');
    await expect(ban(page).locator('.verdict')).toHaveText(STALE_RU);
    // Hidden in place: the sub line keeps its box, so nothing below moves.
    await expect(ban(page).locator('.sub')).toHaveCSS('visibility', 'hidden');
    await expect(ban(page).locator(`a[href="${BAN_PAGE}"]`)).toHaveCount(1);
    expect(await box(ban(page))).toEqual(before);
    await expect(page.locator(GUARD)).toHaveCount(1);
  });

  test('kk text', async ({ page }) => {
    await pinDay(page, NEXT_DAY);
    await page.goto('/kk/qabu/qaragandy/');
    await expect(ban(page)).toHaveAttribute('data-tone', 'neutral');
    await expect(ban(page).locator('.verdict')).toHaveText(STALE_KK);
  });

  test('a device date before the build day changes nothing', async ({ page }) => {
    await pinDay(page, '2026-02-01');
    await page.goto('/klev/karaganda/');
    await expect(ban(page)).toHaveAttribute('data-tone', 'green');
    await expect(ban(page).locator('.verdict')).toHaveText(GREEN_RU);
  });

  test('a page without a green status loads no guard (forecast pages stay free of JS)', async ({ page }) => {
    await page.goto('/klev/astana/');
    await expect(ban(page)).toHaveAttribute('data-tone', 'neutral');
    await expect(ban(page)).not.toHaveAttribute('data-ban-day', /./);
    await expect(page.locator(PAGE_SCRIPTS)).toHaveCount(0);
  });
});

test.describe('/zaprety/ index', () => {
  const chip = (page: Page) => page.locator(`[data-ban-index] a[href="${BAN_PAGE}"] [data-kind]`);

  test('green chip on the build day; «Статус на 02.03» on a later day; other chips untouched', async ({ page }) => {
    await pinDay(page, BUILD_DAY);
    await page.goto('/zaprety/');
    await expect(chip(page)).toHaveAttribute('data-tone', 'green');
    await expect(chip(page)).toHaveText('Без запрета');
    const others = await page.locator('[data-ban-index] [data-kind]:not([data-tone="green"])').allTextContents();
    await expect(page.locator(GUARD)).toHaveCount(1);
    const list = await box(page.locator('[data-ban-index]'));

    await pinDay(page, NEXT_DAY);
    await page.goto('/zaprety/');
    await expect(chip(page)).toHaveAttribute('data-tone', 'neutral');
    await expect(chip(page)).toHaveText('Статус на 02.03');
    await expect(page.locator('[data-ban-index] [data-tone="green"]')).toHaveCount(0);
    expect(await page.locator('[data-ban-index] [data-kind]:not([data-ban-day])').allTextContents()).toEqual(others);
    expect(await box(page.locator('[data-ban-index]'))).toEqual(list);
  });

  test('kk index', async ({ page }) => {
    await pinDay(page, NEXT_DAY);
    await page.goto('/kk/tyiym/');
    const kk = page.locator('[data-ban-index] a[href="/kk/tyiym/qaragandy-oblysy/"] [data-kind]');
    await expect(kk).toHaveAttribute('data-tone', 'neutral');
    await expect(kk).toHaveText('02.03 күнгі мәртебе');
  });
});

test.describe('home page (picker swaps statuses in)', () => {
  const field = (page: Page, name: string) => page.locator(`[data-home="${name}"]`);
  async function choose(page: Page, name: string) {
    await field(page, 'picker').locator('summary').click();
    await field(page, 'picker').getByRole('link', { name, exact: true }).click();
  }

  test('build day: Karaganda green', async ({ page }) => {
    await pinDay(page, BUILD_DAY);
    await page.goto('/');
    await choose(page, 'Караганда');
    await expect(field(page, 'ban')).toHaveAttribute('data-tone', 'green');
    await expect(field(page, 'ban-label')).toHaveText(GREEN_RU);
    await expect(field(page, 'ban-sub')).toBeVisible();
  });

  test('later day: a swapped-in green turns neutral; the next city is shown normally', async ({ page }) => {
    await pinDay(page, NEXT_DAY);
    await page.goto('/');
    const before = await box(field(page, 'ban'));
    await choose(page, 'Караганда');
    await expect(field(page, 'ban')).toHaveAttribute('data-tone', 'neutral');
    await expect(field(page, 'ban-label')).toHaveText(STALE_RU);
    await expect(field(page, 'ban-sub')).toHaveCSS('visibility', 'hidden');
    await expect(field(page, 'ban-link')).toHaveAttribute('href', BAN_PAGE);
    expect(await box(field(page, 'ban'))).toEqual(before);

    // Saved choice: neutral straight after load.
    await page.reload();
    await expect(field(page, 'city')).toHaveText('Караганда');
    await expect(field(page, 'ban')).toHaveAttribute('data-tone', 'neutral');
    await expect(field(page, 'ban-label')).toHaveText(STALE_RU);

    // Another city: its own status, sub line visible again.
    await choose(page, 'Павлодар');
    await expect(field(page, 'ban')).toHaveAttribute('data-tone', 'neutral');
    await expect(field(page, 'ban-label')).not.toHaveText(STALE_RU);
    await expect(field(page, 'ban-sub')).toHaveCSS('visibility', 'visible');
    await page.evaluate(() => localStorage.clear());
  });

  test('kk home', async ({ page }) => {
    await pinDay(page, NEXT_DAY);
    await page.goto('/kk/');
    await choose(page, 'Қарағанды');
    await expect(field(page, 'ban')).toHaveAttribute('data-tone', 'neutral');
    await expect(field(page, 'ban-label')).toHaveText(STALE_KK);
    await page.evaluate(() => localStorage.clear());
  });
});
