// Tools (spec 2026-12-08 wave 2, items 4–5): packing checklists and the moon calendar. Runs against the fixture
// build, whose build day is 2026-03-02 (TEST_BUILD_DAY): the calendar starts in March 2026 and marks 2 March.
// In the fixture articles «Что взять на зимнюю рыбалку» is a draft, so only the beginner guide is linked.
import { expect, test } from '@playwright/test';
import { PAGE_SCRIPTS } from './scripts';

test('/chek-list/: four lists readable as plain HTML, ban reminder, winter guides', async ({ page }) => {
  const res = await page.goto('/chek-list/');
  expect(res?.status()).toBe(200);
  await expect(page.locator('h1')).toHaveText('Чек-лист рыбака: что взять на рыбалку');
  await expect(page.locator('form[data-checklist]')).toHaveCount(4);
  await expect(page.locator('section[data-checklist-section] h2')).toHaveText([
    'Зимняя рыбалка',
    'Летом на день',
    'С ночёвкой',
    'С детьми',
  ]);
  const winter = page.locator('form[data-checklist="winter"]');
  await expect(winter.locator('legend')).toHaveText(['Документы и безопасность', 'Снасти', 'Одежда', 'Еда и вода', 'Прочее']);
  await expect(winter.locator('[data-item="spasalki"]')).toBeVisible();
  await expect(winter).toContainText('Верёвка от 11 мм, длиной от 12 м');
  await expect(page.locator('[data-checklist-bans] a[href="/zaprety/"]')).toBeVisible();
  await expect(page.locator('[data-checklist-guides] a')).toHaveAttribute('href', '/gaidy/zimnyaya-rybalka-dlya-novichka/');
  await expect(page.locator('[data-checklist-guides] a[href*="chto-vzyat"]')).toHaveCount(0);
  await expect(page.locator('link[hreflang="kk-KZ"]')).toHaveAttribute('href', 'https://balyqshy.com/kk/tizim/');

  const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((s) => JSON.parse(s));
  const crumbs = ld.find((x) => x['@type'] === 'BreadcrumbList');
  expect(crumbs.itemListElement.map((i: { name: string }) => i.name)).toEqual(['Главная', 'Чек-лист сборов']);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', 'https://balyqshy.com/og/chek-list.png');
  const og = await page.request.get('/og/chek-list.png');
  expect(og.status()).toBe(200);
});

test('ticks survive a reload, «Сбросить» clears them, «Распечатать» appears with JS', async ({ page }) => {
  await page.goto('/chek-list/');
  const winter = page.locator('form[data-checklist="winter"]');
  const count = winter.locator('[data-checklist-count]');
  await expect(winter.locator('[data-checklist-print]')).toBeVisible();
  await expect(count).toHaveText(/^Отмечено 0 из \d+$/);

  await winter.locator('label', { has: page.locator('[data-item="spasalki"]') }).click();
  await winter.locator('[data-item="termos"]').check();
  await page.locator('form[data-checklist="kids"] [data-item="detskiy-zhilet"]').check();
  await expect(count).toHaveText(/^Отмечено 2 из \d+$/);

  await page.reload();
  await expect(winter.locator('[data-item="spasalki"]')).toBeChecked();
  await expect(winter.locator('[data-item="termos"]')).toBeChecked();
  await expect(winter.locator('[data-item="zhilet"]')).not.toBeChecked();
  await expect(page.locator('form[data-checklist="kids"] [data-item="detskiy-zhilet"]')).toBeChecked();
  await expect(count).toHaveText(/^Отмечено 2 из \d+$/);

  // The same ids on the Kazakh page: ticks carry over.
  await page.goto('/kk/tizim/');
  await expect(page.locator('form[data-checklist="winter"] [data-item="spasalki"]')).toBeChecked();
  await expect(page.locator('form[data-checklist="winter"] [data-checklist-count]')).toHaveText(/^\d+ заттың 2 белгіленді$/);

  await page.goto('/chek-list/');
  await winter.locator('[data-checklist-reset]').click();
  await expect(winter.locator('input:checked')).toHaveCount(0);
  await expect(count).toHaveText(/^Отмечено 0 из \d+$/);
  await page.reload();
  await expect(winter.locator('input:checked')).toHaveCount(0);
  // Resetting one list leaves the others alone.
  await expect(page.locator('form[data-checklist="kids"] [data-item="detskiy-zhilet"]')).toBeChecked();
});

test('print stylesheet: black on white, only the list', async ({ page }) => {
  await page.goto('/chek-list/');
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('header.top')).toBeHidden();
  await expect(page.locator('footer')).toBeHidden();
  await expect(page.locator('[data-checklist-reset]').first()).toBeHidden();
  await expect(page.locator('form[data-checklist="winter"] label').first()).toBeVisible();
  const colors = await page.evaluate(() => ({
    body: getComputedStyle(document.body).backgroundColor,
    label: getComputedStyle(document.querySelector('form[data-checklist] label')!).color,
  }));
  expect(colors).toEqual({ body: 'rgb(255, 255, 255)', label: 'rgb(0, 0, 0)' });
});

test.describe('without JS', () => {
  test.use({ javaScriptEnabled: false });
  test('the lists still work as plain checkboxes', async ({ page }) => {
    await page.goto('/chek-list/');
    await expect(page.locator('form[data-checklist="summer"] input[type="checkbox"]').first()).toBeVisible();
    await expect(page.locator('[data-checklist-print]').first()).toBeHidden();
    await page.locator('form[data-checklist="summer"] [data-item="podsak"]').check();
    await expect(page.locator('form[data-checklist="summer"] [data-item="podsak"]')).toBeChecked();
  });
});

test('/kk/tizim/: Kazakh labels, links to the Russian guides marked', async ({ page }) => {
  await page.goto('/kk/tizim/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'kk');
  await expect(page.locator('h1')).toHaveText('Балықшы тізімі: балық аулауға не алу керек');
  await expect(page.locator('form[data-checklist="winter"] legend').first()).toHaveText('Құжаттар және қауіпсіздік');
  await expect(page.locator('form[data-checklist="winter"]')).toContainText('Құтқару жилеті');
  await expect(page.locator('[data-checklist-bans] a[href="/kk/tyiym/"]')).toBeVisible();
  await expect(page.locator('[data-checklist-guides]')).toContainText('(орысша)');
  await expect(page.locator('link[hreflang="ru-KZ"]')).toHaveAttribute('href', 'https://balyqshy.com/chek-list/');
});

test('/lunnyj-kalendar/: build month, today marked, honest note, 12 month pages', async ({ page }) => {
  const res = await page.goto('/lunnyj-kalendar/');
  expect(res?.status()).toBe(200);
  await expect(page.locator('h1')).toHaveText('Лунный календарь рыбака 2026–2027');
  await expect(page).toHaveTitle(/Лунный календарь рыбака 2026–2027, Казахстан/);
  await expect(page.locator('[data-moon-month]')).toHaveAttribute('data-moon-month', '2026-03');
  await expect(page.locator('[data-moon-note] a[href="/klev/"]')).toBeVisible();
  await expect(page.locator('[data-moon-note] a[href="/chto-klyuet/"]')).toBeVisible();

  const rows = page.locator('[data-moon-table] tbody tr');
  await expect(rows).toHaveCount(31);
  const today = page.locator('[data-moon-table] tr[aria-current="date"]');
  await expect(today).toHaveCount(1);
  await expect(today).toHaveAttribute('data-date', '2026-03-02');
  await expect(today).toContainText('сегодня');
  // Full moon (total lunar eclipse) of 3 March 2026, 11:38 UTC = 16:38 in Kazakhstan.
  const full = page.locator('tr[data-date="2026-03-03"]');
  await expect(full).toHaveAttribute('data-event', '2');
  await expect(full).toContainText('Полнолуние');
  await expect(full).toContainText(/в 16:3\d/);
  await expect(full.locator('svg path')).toHaveCount(1);
  await expect(rows.first().locator('td.sun')).toHaveCount(2);
  await expect(rows.first().locator('td.sun').first()).toHaveText(/^\s*восход \d\d:\d\d\s*, заход \d\d:\d\d\s*$/);
  await expect(page.locator('[data-moon-table] thead')).toContainText('Астана');
  await expect(page.locator('[data-moon-table] thead')).toContainText('Алматы');
  await expect(page.locator(PAGE_SCRIPTS)).toHaveCount(0);

  const months = page.getByRole('navigation', { name: 'Месяцы' }).getByRole('link');
  await expect(months).toHaveCount(12);
  await expect(months.first()).toHaveAttribute('href', '/lunnyj-kalendar/2026-03/');
  await expect(months.last()).toHaveAttribute('href', '/lunnyj-kalendar/2027-02/');
  await months.nth(10).click();
  await expect(page).toHaveURL(/\/lunnyj-kalendar\/2027-01\/$/);
  await expect(page.locator('h1')).toHaveText('Лунный календарь рыбака на январь 2027');
  // New moon of 7 January 2027, 20:24 UTC, is already 8 January in Kazakhstan.
  await expect(page.locator('tr[data-date="2027-01-08"]')).toHaveAttribute('data-event', '0');
  await expect(page.locator('tr[data-date="2027-01-08"]')).toContainText('Новолуние');
  await expect(page.locator('tr[aria-current="date"]')).toHaveCount(0);
  await expect(page.locator('[data-moon-months] a[aria-current="page"]')).toHaveAttribute('href', '/lunnyj-kalendar/2027-01/');
  await expect(page.locator('link[hreflang="kk-KZ"]')).toHaveAttribute('href', 'https://balyqshy.com/kk/ay-kuntizbesi/2027-01/');
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', 'https://balyqshy.com/og/lunnyj-kalendar.png');

  const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((s) => JSON.parse(s));
  const crumbs = ld.find((x) => x['@type'] === 'BreadcrumbList');
  expect(crumbs.itemListElement.map((i: { name: string }) => i.name)).toEqual(['Главная', 'Лунный календарь', 'Январь 2027']);
});

test('/kk/ay-kuntizbesi/: Kazakh calendar', async ({ page }) => {
  await page.goto('/kk/ay-kuntizbesi/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'kk');
  await expect(page.locator('h1')).toHaveText('Балықшының ай күнтізбесі 2026–2027');
  await expect(page.locator('tr[data-date="2026-03-03"]')).toContainText('Толған ай');
  await expect(page.locator('tr[aria-current="date"]')).toContainText('бүгін');
  await expect(page.locator('[data-moon-note] a[href="/kk/qabu/"]')).toBeVisible();
  await page.goto('/kk/ay-kuntizbesi/2026-12/');
  await expect(page.locator('h1')).toHaveText('Балықшының ай күнтізбесі: 2026 жылғы желтоқсан');
  await expect(page.locator('link[hreflang="ru-KZ"]')).toHaveAttribute('href', 'https://balyqshy.com/lunnyj-kalendar/2026-12/');
});

test('footer links to both tools in both languages', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('footer a[href="/lunnyj-kalendar/"]')).toHaveText('Лунный календарь');
  await expect(page.locator('footer a[href="/chek-list/"]')).toHaveText('Чек-лист сборов');
  await page.goto('/kk/');
  await expect(page.locator('footer a[href="/kk/ay-kuntizbesi/"]')).toHaveText('Ай күнтізбесі');
  await expect(page.locator('footer a[href="/kk/tizim/"]')).toHaveText('Жиналу тізімі');
});

test('tool pages fit a phone screen (no horizontal scroll)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const path of ['/chek-list/', '/kk/tizim/', '/lunnyj-kalendar/', '/kk/ay-kuntizbesi/', '/lunnyj-kalendar/2026-07/']) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});
