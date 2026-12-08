// Tackle sets (/snasti/, spec 2026-12-08 «Партия В — решения») on the fixture build: tests/fixtures/data/tackle has
// test-nabor (2 items: a draft model with price and store in the data, a verified model, two more drafts) and
// test-pustoy (no items: no page, not on the index). Both name the fixture guide zimnyaya-rybalka-dlya-novichka.
import { expect, test } from '@playwright/test';
import { PAGE_SCRIPTS } from './scripts';

test('/snasti/: only sets with items', async ({ page }) => {
  const res = await page.goto('/snasti/');
  expect(res?.status()).toBe(200);
  await expect(page.locator('h1')).toHaveText('Снасти для новичка: что купить');
  await expect(page.locator('a[href="/snasti/test-nabor/"]')).toContainText('Пунктов: 2');
  await expect(page.locator('a[href="/snasti/test-pustoy/"]')).toHaveCount(0);
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  await expect(page.locator(PAGE_SCRIPTS)).toHaveCount(0);
  await expect(page.locator('link[hreflang="kk-KZ"]')).toHaveAttribute('href', 'https://balyqshy.com/kk/quraldar/');
});

test('/snasti/test-nabor/: models at once, price and store links only when verified', async ({ page }) => {
  await page.goto('/snasti/test-nabor/');
  await expect(page.locator('h1')).toHaveText('Тестовая подборка снастей');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /^Тестовая подборка снастей для автотестов/);
  await expect(page.locator('[data-tackle-item]')).toHaveCount(2);
  await expect(page.locator('[data-tackle-item="udilishche"] [data-tackle-look-for]')).toContainText('Длина, тест и строй');
  await expect(page.locator('[data-tackle-item="udilishche"] [data-tackle-mistakes]')).toContainText('слишком длинное');

  const draft = page.locator('[data-tackle-option="Test Rod Draft 100"]');
  await expect(draft).toContainText('2,4 м, тест 5–25 г');
  await expect(draft.locator('[data-tackle-level]')).toHaveText('эконом');
  await expect(draft.locator('[data-tackle-pending]')).toHaveText('Цены и магазины уточняются');
  await expect(draft).not.toContainText('9999');
  await expect(draft).not.toContainText('9 999');
  await expect(draft.locator('a')).toHaveCount(0);

  const verified = page.locator('[data-tackle-option="Test Rod Verified 200"]');
  await expect(verified.locator('[data-tackle-pending]')).toHaveCount(0);
  await expect(verified.locator('[data-tackle-price]')).toContainText('около 15 990 ₸');
  const store = verified.locator('[data-tackle-stores] a');
  await expect(store).toHaveAttribute('href', 'https://example.com/store-verified');
  await expect(store).toHaveAttribute('rel', 'nofollow noopener');
  await expect(verified).toContainText('Цена и наличие проверены 25.02.2026');
  await expect(verified.locator('[data-tackle-sources] a')).toHaveAttribute('href', 'https://example.com/source-verified');

  // Nothing of the draft models' prices and stores anywhere on the page.
  const html = await page.content();
  for (const s of ['store-draft', 'source-draft', 'store-reel', '45000', '45 000']) expect(html, s).not.toContain(s);

  await expect(page.locator('[data-tackle-guides] a[href="/gaidy/zimnyaya-rybalka-dlya-novichka/"]')).toBeVisible();
  await expect(page.locator('[data-tackle-checklist]')).toHaveAttribute('href', '/chek-list/');
  await expect(page.locator('[data-tackle-disclosure]')).toContainText('сайт ничего не получает');
  await expect(page.locator(PAGE_SCRIPTS)).toHaveCount(0);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', 'https://balyqshy.com/og/snasti/test-nabor.png');

  const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((s) => JSON.parse(s));
  const crumbs = ld.find((x) => x['@type'] === 'BreadcrumbList');
  expect(crumbs.itemListElement.map((i: { name: string }) => i.name)).toEqual(['Главная', 'Снасти', 'Тестовая подборка снастей']);
});

test('the OG card of a set exists', async ({ request }) => {
  const res = await request.get('/og/snasti/test-nabor.png');
  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toContain('image/png');
});

test('a set without items has no page', async ({ page }) => {
  expect((await page.goto('/snasti/test-pustoy/'))?.status()).toBe(404);
  expect((await page.goto('/kk/quraldar/test-pustoy/'))?.status()).toBe(404);
});

test('/kk/quraldar/test-nabor/: Kazakh template, RU texts linked, prices still hidden', async ({ page }) => {
  await page.goto('/kk/quraldar/test-nabor/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'kk');
  await expect(page.locator('h1')).toHaveText('Сынақ құрал жинағы');
  await expect(page.locator('[data-tackle-ru-only] a')).toHaveAttribute('href', '/snasti/test-nabor/');
  await expect(page.locator('[data-tackle-item="katushka"] h2')).toHaveText('Сынақ катушка');
  await expect(page.locator('[data-tackle-item="katushka"] [data-tackle-more-ru]')).toHaveAttribute('href', '/snasti/test-nabor/#item-katushka');
  const draft = page.locator('[data-tackle-option="Test Rod Draft 100"]');
  await expect(draft.locator('[data-tackle-pending]')).toHaveText('Бағасы мен дүкендері нақтылануда');
  await expect(draft).not.toContainText('9999');
  await expect(page.locator('[data-tackle-option="Test Rod Verified 200"] [data-tackle-stores] a')).toHaveAttribute('rel', 'nofollow noopener');
  // The kk translation of the guide is published in the fixtures.
  await expect(page.locator('[data-tackle-guides] a[href="/kk/nusqaulyqtar/qysqy-balyq-aulau/"]')).toBeVisible();
  await expect(page.locator('[data-tackle-checklist]')).toHaveAttribute('href', '/kk/tizim/');
});

test('the guides of a set show the «Что купить» box; other guides do not', async ({ page }) => {
  await page.goto('/gaidy/zimnyaya-rybalka-dlya-novichka/');
  await expect(page.locator('[data-tackle-box] h2')).toHaveText('Что купить');
  await expect(page.locator('[data-tackle-box] a')).toHaveCount(1);
  await expect(page.locator('[data-tackle-box] a[href="/snasti/test-nabor/"]')).toHaveText('Тестовая подборка снастей');

  await page.goto('/kk/nusqaulyqtar/qysqy-balyq-aulau/');
  await expect(page.locator('[data-tackle-box] a[href="/kk/quraldar/test-nabor/"]')).toHaveText('Сынақ құрал жинағы');

  await page.goto('/gaidy/kak-vybrat-palatku/');
  await expect(page.locator('[data-tackle-box]')).toHaveCount(0);
});

test('footer links to the sets, the header does not', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('navigation', { name: 'Разделы' }).getByRole('link', { name: 'Снасти' })).toHaveCount(0);
  await expect(page.locator('footer a[href="/snasti/"]')).toHaveText('Снасти');
  await page.goto('/kk/');
  await expect(page.locator('footer a[href="/kk/quraldar/"]')).toHaveText('Құралдар');
});

test('the sets are in the sitemap with hreflang alternates', async ({ request }) => {
  const index = await (await request.get('/sitemap-index.xml')).text();
  const files = [...index.matchAll(/<loc>https:\/\/balyqshy\.com(\/[^<]+)<\/loc>/g)].map((m) => m[1]);
  const xml = (await Promise.all(files.map(async (f) => (await request.get(f)).text()))).join('\n');
  expect(xml).toContain('<loc>https://balyqshy.com/snasti/test-nabor/</loc>');
  expect(xml).toContain('<loc>https://balyqshy.com/kk/quraldar/</loc>');
  expect(xml).not.toContain('test-pustoy');
});

test('tackle pages fit a phone screen (no horizontal scroll)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const path of ['/snasti/', '/snasti/test-nabor/', '/kk/quraldar/test-nabor/']) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});
