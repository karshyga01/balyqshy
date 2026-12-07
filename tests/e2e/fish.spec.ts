// Fish reference and «Что клюёт» (spec 2026-12-08 wave 2). Runs against the fixture build, whose build day is
// 2026-03-02 (TEST_BUILD_DAY), so «сейчас» is March. Fish data is the real src/data/fish.
import { expect, test } from '@playwright/test';
import { PAGE_SCRIPTS } from './scripts';

test('/ryby/: predators, peaceful and protected fish with «клюёт сейчас»', async ({ page }) => {
  const res = await page.goto('/ryby/');
  expect(res?.status()).toBe(200);
  await expect(page.locator('h1')).toHaveText('Рыбы Казахстана: справочник рыбака');
  await expect(page.locator('[data-fish-group]')).toHaveCount(3);
  await expect(page.locator('[data-fish-group="predator"] [data-fish="shchuka"]')).toContainText('Клюёт сейчас: средне');
  await expect(page.locator('[data-fish-group="protected"] [data-fish="osetr"]')).toContainText('Ловить запрещено');
  expect(await page.locator('[data-fish]').count()).toBeGreaterThanOrEqual(18);
  await expect(page.locator(PAGE_SCRIPTS)).toHaveCount(0);
  await expect(page.locator('link[hreflang="kk-KZ"]')).toHaveAttribute('href', 'https://balyqshy.com/kk/balyqtar/');
});

test('/ryby/shchuka/: month strip, baits by season, places, bans, breadcrumbs', async ({ page }) => {
  await page.goto('/ryby/shchuka/');
  await expect(page.locator('h1')).toHaveText('Щука: где и на что ловить в Казахстане');

  const strip = page.getByRole('list', { name: 'Клёв по месяцам' });
  await expect(strip.locator('li')).toHaveCount(12);
  // The level is text, not only a colour; the build month is marked.
  await expect(strip.locator('li[aria-current="date"]')).toHaveCount(1);
  await expect(strip.locator('li[aria-current="date"]')).toContainText('Март: средне (сейчас)');
  await expect(strip.locator('li').first()).toContainText('Январь: средне');

  const baits = page.locator('[data-fish-baits]');
  await expect(baits.locator('[data-season]')).toHaveCount(4);
  await expect(baits.locator('[data-season="winter"]')).toContainText('жерлицы');

  await expect(page.locator('[data-fish-where] a[href^="/klev/"]').first()).toBeVisible();
  await expect(page.locator('[data-fish-bans] a[href="/zaprety/"]')).toBeVisible();
  await expect(page.locator('[data-fish-bans]')).toContainText('нерест');
  await expect(page.locator('[data-fish-sources] a').first()).toHaveAttribute('href', /^https:\/\//);

  const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((s) => JSON.parse(s));
  const crumbs = ld.find((x) => x['@type'] === 'BreadcrumbList');
  expect(crumbs.itemListElement.map((i: { name: string }) => i.name)).toEqual(['Главная', 'Рыбы', 'Щука']);
  expect(crumbs.itemListElement[2].item).toBe('https://balyqshy.com/ryby/shchuka/');
  await expect(page.locator('link[hreflang="kk-KZ"]')).toHaveAttribute('href', 'https://balyqshy.com/kk/balyqtar/shchuka/');
});

test('a protected fish says «ловить запрещено» and shows no baits', async ({ page }) => {
  await page.goto('/ryby/osetr/');
  await expect(page.locator('h1')).toHaveText('Осётр — ловить запрещено');
  await expect(page.locator('[data-fish-protected]')).toContainText('Ловить запрещено');
  await expect(page.locator('[data-fish-baits]')).toHaveCount(0);
  await expect(page.locator('[data-fish-months]')).toHaveCount(0);
});

test('/chto-klyuet/: the build month, active fish with baits, 12 month links', async ({ page }) => {
  await page.goto('/chto-klyuet/');
  await expect(page.locator('h1')).toHaveText('Что клюёт сейчас: март');
  const months = page.getByRole('navigation', { name: 'Месяц' }).getByRole('link');
  await expect(months).toHaveCount(12);
  await expect(months.first()).toHaveAttribute('href', '/chto-klyuet/yanvar/');
  await expect(page.locator('[data-fish="shchuka"]')).toContainText('колебалка');
  await expect(page.locator('[data-fish="osetr"]')).toHaveCount(0);
  await expect(page.locator('[data-biting-bans] a[href="/zaprety/"]')).toBeVisible();
  await expect(page.locator(PAGE_SCRIPTS)).toHaveCount(0);

  await months.nth(6).click();
  await expect(page).toHaveURL(/\/chto-klyuet\/iyul\/$/);
  await expect(page.locator('h1')).toHaveText('Что клюёт в июле');
  await expect(page.locator('[data-biting-months] a[aria-current="page"]')).toHaveAttribute('href', '/chto-klyuet/iyul/');
  await expect(page.locator('[data-fish="sazan"]')).toBeVisible();
  await expect(page.locator('link[hreflang="kk-KZ"]')).toHaveAttribute('href', 'https://balyqshy.com/kk/ne-qabady/shilde/');
});

test('/kk/balyqtar/: Kazakh index, fish pages in Kazakh with a link to the Russian text', async ({ page }) => {
  await page.goto('/kk/balyqtar/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'kk');
  await expect(page.locator('h1')).toHaveText('Қазақстан балықтары: балықшы анықтамалығы');
  await expect(page.locator('[data-fish="shchuka"]')).toContainText('Шортан');
  await expect(page.locator('[data-fish="shchuka"]')).toContainText('Қазір қабуы: орташа');

  await page.locator('a[data-fish="shchuka"]').click();
  await expect(page).toHaveURL(/\/kk\/balyqtar\/shchuka\/$/);
  await expect(page.locator('h1')).toHaveText('Шортан: Қазақстанда қайда және немен аулайды');
  await expect(page.locator('[data-fish-ru-only] a')).toHaveAttribute('href', '/ryby/shchuka/');
  await expect(page.locator('[data-fish-bans] a[href="/kk/tyiym/"]')).toBeVisible();
  await expect(page.locator('[data-fish-where] a[href^="/kk/qabu/"]').first()).toBeVisible();

  await page.goto('/kk/ne-qabady/');
  await expect(page.locator('h1')).toHaveText('Қазір не қабады: наурыз');
  await page.goto('/kk/ne-qabady/zheltoqsan/');
  await expect(page.locator('h1')).toHaveText('Желтоқсанда не қабады');
});

test('header and footer link to the fish pages; home shows «Что клюёт»', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('navigation', { name: 'Разделы' }).getByRole('link', { name: 'Рыбы' })).toHaveAttribute(
    'href',
    '/ryby/',
  );
  await expect(page.locator('footer a[href="/chto-klyuet/"]')).toHaveText('Что клюёт');
  const block = page.locator('[data-home="biting"]');
  await expect(block.locator('h2')).toHaveText('Что клюёт в марте');
  expect(await block.locator('a[href^="/ryby/"]').count()).toBeGreaterThan(0);
  await expect(block.locator('a[href="/chto-klyuet/"]')).toBeVisible();

  await page.goto('/kk/');
  await expect(page.locator('[data-home="biting"] h2')).toHaveText('Наурызда не қабады');
});

test('fish pages fit a phone screen (no horizontal scroll)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const path of ['/ryby/', '/ryby/shchuka/', '/chto-klyuet/', '/kk/balyqtar/shchuka/']) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});
