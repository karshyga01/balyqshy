// Places catalogue (/mesta/, spec 2026-12-08 wave 2) on the fixture build: tests/fixtures/data/places has
// karaganda (3 places: free with a caution, a paid pond not verified, a verified base), pavlodar (1 place: no
// page, not on the index) and kostanay (no places: no page). tests/fixtures/data/shops has karaganda (2 shops).
import { expect, test } from '@playwright/test';
import { PAGE_SCRIPTS } from './scripts';

test('/mesta/: only cities with 3+ places, grouped by region', async ({ page }) => {
  const res = await page.goto('/mesta/');
  expect(res?.status()).toBe(200);
  await expect(page.locator('h1')).toHaveText('Где порыбачить в Казахстане: места у городов');
  await expect(page.locator('[data-places-region="karaganda"] a[href="/mesta/karaganda/"]')).toContainText('Мест: 3');
  await expect(page.locator('a[href="/mesta/pavlodar/"]')).toHaveCount(0);
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  await expect(page.locator(PAGE_SCRIPTS)).toHaveCount(0);
  await expect(page.locator('link[hreflang="kk-KZ"]')).toHaveAttribute('href', 'https://balyqshy.com/kk/orindar/');
});

test('/mesta/karaganda/: sections, caution, prices only when verified, map and related links', async ({ page }) => {
  await page.goto('/mesta/karaganda/');
  await expect(page.locator('h1')).toHaveText('Рыбалка в Караганде: бесплатные места, платные водоёмы и базы отдыха');
  await expect(page.locator('[data-places-kind]')).toHaveCount(3);

  const free = page.locator('[data-place="test-free"]');
  await expect(free.locator('[data-place-caution]')).toContainText('заповедная');
  await expect(free.locator('[data-place-map] a').first()).toHaveAttribute('href', /^https:\/\/2gis\.kz\/geo\/73\.2%2C49\.95/);
  await expect(free.locator('[data-place-map] a').first()).toHaveAttribute('rel', 'noopener');
  await expect(free.locator('[data-place-sources] a')).toHaveAttribute('href', 'https://example.com/free-source');

  const draft = page.locator('[data-place="test-paid-draft"]');
  await expect(draft.locator('[data-place-pending]')).toContainText('Цены и контакты уточняются');
  await expect(draft).not.toContainText('9999');
  await expect(draft).not.toContainText('000 00 01');
  await expect(draft.locator('a[href^="tel:"], a[href*="instagram.com"], [data-place-sources]')).toHaveCount(0);

  const base = page.locator('[data-place="test-base-verified"]');
  await expect(base.locator('[data-place-pending]')).toHaveCount(0);
  await expect(base.locator('[data-place-price]')).toContainText('5000 тг');
  await expect(base.locator('a[href="tel:+77000000002"]')).toBeVisible();
  await expect(base.locator('a[href="https://wa.me/77000000003"]')).toHaveAttribute('rel', 'noopener');

  await expect(page.locator('[data-places-ban]')).toHaveAttribute('href', '/zaprety/karagandinskaya-oblast/');
  await expect(page.locator('[data-places-forecast]')).toHaveAttribute('href', '/klev/karaganda/');
  await expect(page.locator('[data-places-fish] a[href="/ryby/okun/"]')).toBeVisible();
  await expect(page.locator(PAGE_SCRIPTS)).toHaveCount(0);

  const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((s) => JSON.parse(s));
  const crumbs = ld.find((x) => x['@type'] === 'BreadcrumbList');
  expect(crumbs.itemListElement.map((i: { name: string }) => i.name)).toEqual(['Главная', 'Места', 'Караганда']);
});

test('feature filter works without JS (CSS :target)', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/mesta/karaganda/');
  await expect(page.locator('[data-place]:visible')).toHaveCount(3);
  await page.locator('[data-places-filters] a[href="#f-domiki"]').click();
  await expect(page.locator('[data-place]:visible')).toHaveCount(1);
  await expect(page.locator('[data-place="test-base-verified"]')).toBeVisible();
  await expect(page.locator('[data-places-kind="free"]')).toBeHidden();
  await page.locator('[data-places-filters] a[href="#f-zimoy"]').click();
  await expect(page.locator('[data-place]:visible')).toHaveCount(2);
  await page.locator('[data-places-filters] a[href="#places"]').click();
  await expect(page.locator('[data-place]:visible')).toHaveCount(3);
  await context.close();
});

test('a city with fewer than 3 places has no page, nor a city without places', async ({ page }) => {
  expect((await page.goto('/mesta/pavlodar/'))?.status()).toBe(404);
  expect((await page.goto('/kk/orindar/pavlodar/'))?.status()).toBe(404);
  expect((await page.goto('/mesta/kostanay/'))?.status()).toBe(404);
  expect((await page.goto('/kk/orindar/qostanai/'))?.status()).toBe(404);
});

test('/kk/orindar/qaragandy/: Kazakh template, RU texts linked, prices still hidden', async ({ page }) => {
  await page.goto('/kk/orindar/qaragandy/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'kk');
  await expect(page.locator('h1')).toHaveText('Қарағандыда балық аулау: тегін орындар, ақылы су айдындары және демалыс базалары');
  await expect(page.locator('[data-places-ru-only] a')).toHaveAttribute('href', '/mesta/karaganda/');
  await expect(page.locator('[data-place="test-free"] h3')).toHaveText('Тестілік тегін орын');
  await expect(page.locator('[data-place="test-paid-draft"] h3')).toHaveAttribute('lang', 'ru');
  await expect(page.locator('[data-place="test-paid-draft"] [data-place-pending]')).toContainText('нақтылануда');
  await expect(page.locator('[data-place="test-paid-draft"]')).not.toContainText('9999');
  await expect(page.locator('[data-places-ban]')).toHaveAttribute('href', '/kk/tyiym/qaragandy-oblysy/');
});

test('shops block: after the places, labels, external nofollow links, note and check date (tests/fixtures/data/shops)', async ({ page }) => {
  await page.goto('/mesta/karaganda/');
  const block = page.locator('[data-shops]');
  await expect(block.locator('h2')).toHaveText('Где купить снасти и наживку');
  await expect(block.locator('[data-shop]')).toHaveCount(2);
  // After the places list, before the fish links.
  const order = await page.evaluate(() =>
    ['#places', '[data-shops]', '[data-places-fish]'].map((s) => document.querySelector(s)!.getBoundingClientRect().top),
  );
  expect(order[0]).toBeLessThan(order[1]);
  expect(order[1]).toBeLessThan(order[2]);

  const shop = block.locator('[data-shop="test-rybolov"]');
  await expect(shop.locator('h3')).toHaveText('Тест: Рыболов');
  await expect(shop.locator('[data-shop-address]')).toHaveText('ул. Абая, 12');
  await expect(shop.locator('[data-shop-sells] li')).toHaveText(['снасти', 'наживка', 'зимнее']);
  await expect(shop.locator('[data-shop-note]')).toContainText('мотыль и опарыш');
  await expect(shop.locator('[data-shop-checked]')).toHaveText('проверено 10.12.2026');
  const links = shop.locator('[data-shop-links] a');
  await expect(links).toHaveText(['2ГИС', 'Instagram', 'Сайт']);
  await expect(links.first()).toHaveAttribute('href', 'https://2gis.kz/karaganda/firm/70000001000000001');
  for (const a of await links.all()) {
    await expect(a).toHaveAttribute('rel', 'noopener noreferrer nofollow');
    await expect(a).toHaveAttribute('target', '_blank');
  }
  // No phones on the page block.
  await expect(block.locator('a[href^="tel:"]')).toHaveCount(0);

  const boats = block.locator('[data-shop="test-lodki"]');
  await expect(boats.locator('[data-shop-sells] li')).toHaveText(['лодки']);
  await expect(boats.locator('[data-shop-note]')).toHaveCount(0);
  await expect(boats.locator('[data-shop-links] a')).toHaveText(['2ГИС']);
  await expect(page.locator(PAGE_SCRIPTS)).toHaveCount(0);

  await page.goto('/kk/orindar/qaragandy/');
  const kk = page.locator('[data-shops]');
  await expect(kk.locator('h2')).toHaveText('Құрал мен жем қайдан алуға болады');
  await expect(kk.locator('[data-shop="test-rybolov"] [data-shop-sells] li')).toHaveText(['құрал', 'жем', 'қысқы']);
  await expect(kk.locator('[data-shop="test-rybolov"] [data-shop-address]')).toHaveAttribute('lang', 'ru');
  await expect(kk.locator('[data-shop="test-rybolov"] [data-shop-checked]')).toHaveText('тексерілді 10.12.2026');
});

test('footer, fish pages and the home picker link to places', async ({ page }) => {
  await page.goto('/ryby/okun/');
  // Footer only: a sixth header item would overflow the menu on a 360 px phone.
  await expect(page.getByRole('navigation', { name: 'Разделы' }).getByRole('link', { name: 'Места' })).toHaveCount(0);
  await expect(page.locator('footer a[href="/mesta/"]')).toHaveText('Места');
  await expect(page.locator('[data-fish-places] a[href="/mesta/karaganda/"]')).toBeVisible();

  // Fixture default city (Astana) has no places page: the line keeps its box but is invisible.
  await page.goto('/');
  await expect(page.locator('[data-home="places"]')).toBeHidden();
  await page.locator('[data-home="picker"] summary').click();
  await page.locator('[data-home="picker"] a[data-city="karaganda"]').click();
  await expect(page.locator('[data-home="places"]')).toHaveText('Где ловить в Караганде');
  await expect(page.locator('[data-home="places"]')).toHaveAttribute('href', '/mesta/karaganda/');
});

test('places pages fit a phone screen (no horizontal scroll)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const path of ['/mesta/', '/mesta/karaganda/', '/kk/orindar/qaragandy/']) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});
