// Articles (rules and guides). Built with BALYQSHY_TEST=1: the articles collection then holds only the
// fixtures in tests/fixtures/data/articles:
//   ru/pravila-rybalki-na-ldu         pravila, published; its kk translation (kk/muz-ustindegi-erezheler) is a draft
//   ru/zimnyaya-rybalka-dlya-novichka gaidy novichok, topic zima, fish okun, published; translated pair with
//                                     kk/qysqy-balyq-aulau (fish okun, no topic); has a {% figure %} (its image
//                                     file is not in public/, only the markup is checked); both have a {% video %}
//   ru/kak-vybrat-palatku             gaidy lyubitel, no topic, published, ru only
//   ru/chto-vzyat-na-zimnyuyu-rybalku  gaidy, topic zima, fish okun, draft
import { expect, test, type Page } from '@playwright/test';
import { PAGE_SCRIPTS } from './scripts';

const SITE = 'https://balyqshy.com';
const RULE = '/pravila/pravila-rybalki-na-ldu/';
const GUIDE_RU = '/gaidy/zimnyaya-rybalka-dlya-novichka/';
const GUIDE_KK = '/kk/nusqaulyqtar/qysqy-balyq-aulau/';
const DRAFTS = ['/gaidy/chto-vzyat-na-zimnyuyu-rybalku/', '/kk/erezheler/muz-ustindegi-erezheler/'];

const hreflang = (page: Page, code: string) => page.locator(`link[rel="alternate"][hreflang="${code}"]`);

async function jsonLd(page: Page): Promise<Record<string, unknown>[]> {
  const raw = await page.locator('script[type="application/ld+json"]').allTextContents();
  return raw.map((s) => JSON.parse(s) as Record<string, unknown>);
}

test('draft article not built (404)', async ({ page, request }) => {
  for (const path of DRAFTS) {
    const res = await request.get(path);
    expect(res.status(), path).toBe(404);
  }
  // …and never linked from an index.
  for (const index of ['/gaidy/', '/kk/erezheler/']) {
    await page.goto(index);
    for (const path of DRAFTS) await expect(page.locator(`a[href="${path}"]`), `${index} → ${path}`).toHaveCount(0);
  }
});

test('ru article with a draft kk translation: ru-only hreflang, lang switch → /kk/erezheler/', async ({ page }) => {
  const res = await page.goto(RULE);
  expect(res?.status()).toBe(200);
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
  await expect(page.locator('h1')).toHaveText('Тест: правила рыбалки на льду');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${SITE}${RULE}`);
  await expect(hreflang(page, 'ru-KZ')).toHaveAttribute('href', `${SITE}${RULE}`);
  // The kk translation is a draft: no kk hreflang, not even to the kk index.
  await expect(hreflang(page, 'kk-KZ')).toHaveCount(0);
  await expect(page.locator('header a[hreflang="kk"]')).toHaveAttribute('href', '/kk/erezheler/');
  await expect(page.locator('header a[hreflang="ru"]')).toHaveAttribute('aria-current', 'true');
});

test('translated pair: hreflang both ways', async ({ page }) => {
  await page.goto(GUIDE_RU);
  await expect(hreflang(page, 'ru-KZ')).toHaveAttribute('href', `${SITE}${GUIDE_RU}`);
  await expect(hreflang(page, 'kk-KZ')).toHaveAttribute('href', `${SITE}${GUIDE_KK}`);
  await expect(hreflang(page, 'x-default')).toHaveAttribute('href', `${SITE}${GUIDE_RU}`);
  await expect(page.locator('header a[hreflang="kk"]')).toHaveAttribute('href', GUIDE_KK);

  await page.goto(GUIDE_KK);
  await expect(page.locator('html')).toHaveAttribute('lang', 'kk');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${SITE}${GUIDE_KK}`);
  await expect(hreflang(page, 'ru-KZ')).toHaveAttribute('href', `${SITE}${GUIDE_RU}`);
  await expect(hreflang(page, 'kk-KZ')).toHaveAttribute('href', `${SITE}${GUIDE_KK}`);
  await expect(page.locator('header a[hreflang="ru"]')).toHaveAttribute('href', GUIDE_RU);
  await expect(page.locator('main')).toContainText('Мұзға жалғыз шықпаңыз.');
});

test('pravila article has disclaimer and sources', async ({ page }) => {
  await page.goto(RULE);
  const disclaimer = page.locator('[data-article="disclaimer"]');
  // {doc} = the source flagged `official: true` (the second one here), not simply the first.
  await expect(disclaimer).toHaveText(
    'Информация справочная. Официальный источник — Кодекс РК об административных правонарушениях (тест). Проверяйте перед выездом.',
  );
  const sources = page.locator('[data-article="sources"] li');
  await expect(sources).toHaveCount(2);
  const first = sources.first().locator('a');
  await expect(first).toHaveAttribute('href', 'https://adilet.zan.kz/rus/docs/V15C0010335');
  await expect(first).toHaveAttribute('rel', 'noopener');
  await expect(first).toHaveAttribute('target', '_blank');
  await expect(page.locator('[data-article="updated"]')).toHaveText('Обновлено 20.11.2026');
  await expect(page.locator('[data-article="updated"] time')).toHaveAttribute('datetime', '2026-11-20');

  // Markdoc body: headings, tables, lists, inline links.
  const body = page.locator('[data-article="body"]');
  await expect(body.locator('h2').first()).toHaveText('Сколько должно быть льда');
  await expect(body.locator('table tbody tr')).toHaveCount(2);
  await expect(body.locator('ul li')).toHaveCount(3);
  await expect(body.locator('a[href="/zaprety/"]')).toHaveCount(1);

  // Guides keep their sources but get no rules disclaimer.
  await page.goto(GUIDE_RU);
  await expect(page.locator('[data-article="disclaimer"]')).toHaveCount(0);
  await expect(page.locator('[data-article="sources"] li')).toHaveCount(1);
});

test('{% figure %}: <figure> with a sized lazy <img> and a caption, inside the column', async ({ page }) => {
  await page.goto(GUIDE_RU);
  const figure = page.locator('[data-article="body"] figure');
  await expect(figure).toHaveCount(1);
  const img = figure.locator('img');
  await expect(img).toHaveAttribute('src', '/images/zimnyaya-rybalka-dlya-novichka/lunka.svg');
  await expect(img).toHaveAttribute('alt', 'Тест: схема лунки во льду');
  await expect(img).toHaveAttribute('width', '800');
  await expect(img).toHaveAttribute('height', '450');
  await expect(img).toHaveAttribute('loading', 'lazy');
  // On a phone the drawing's labels get small: a tap opens the file full size.
  await expect(figure.locator('a')).toHaveAttribute('href', '/images/zimnyaya-rybalka-dlya-novichka/lunka.svg');
  await expect(figure.locator('figcaption')).toHaveText('Тест: подпись к рисунку');
  // width=800 still fits a phone: the image scales down to the column.
  await page.setViewportSize({ width: 390, height: 844 });
  const [imgBox, bodyBox] = [await img.boundingBox(), await page.locator('[data-article="body"]').boundingBox()];
  expect(imgBox!.width).toBeLessThanOrEqual(bodyBox!.width + 0.5);
});

test('{% video %}: one link card to YouTube with a sized lazy thumbnail, no player or script', async ({ page }) => {
  // The thumbnail host is not needed for the markup checks (and CI may have no network): answer with nothing.
  await page.route('https://i.ytimg.com/**', (route) => route.fulfill({ status: 204, body: '' }));
  await page.goto(GUIDE_RU);
  const card = page.locator('[data-article="body"] a[data-article="video"]');
  await expect(card).toHaveCount(1);
  await expect(card).toHaveAttribute('href', 'https://www.youtube.com/watch?v=aaaaaaaaaa1');
  await expect(card).toHaveAttribute('target', '_blank');
  await expect(card).toHaveAttribute('rel', 'noopener noreferrer');
  const img = card.locator('img');
  await expect(img).toHaveAttribute('src', 'https://i.ytimg.com/vi/aaaaaaaaaa1/hqdefault.jpg');
  await expect(img).toHaveAttribute('alt', 'Тест: как сверлить лунку');
  await expect(img).toHaveAttribute('width', '480');
  await expect(img).toHaveAttribute('height', '360');
  await expect(img).toHaveAttribute('loading', 'lazy');
  await expect(card).toContainText('Тест: канал автора');
  await expect(card).toContainText('Смотреть на YouTube');
  await expect(page.locator('[data-article="body"] iframe')).toHaveCount(0);
  await expect(page.locator(PAGE_SCRIPTS)).toHaveCount(0);
  // A 360 px phone: the card fits the column, no horizontal scroll.
  await page.setViewportSize({ width: 360, height: 740 });
  const [cardBox, bodyBox] = [await card.boundingBox(), await page.locator('[data-article="body"]').boundingBox()];
  expect(cardBox!.width).toBeLessThanOrEqual(bodyBox!.width + 0.5);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

  await page.goto(GUIDE_KK);
  await expect(page.locator('[data-article="body"] a[data-article="video"]')).toContainText('YouTube-та көру');
});

test('level badge rendered for guides', async ({ page }) => {
  await page.goto(GUIDE_RU);
  await expect(page.locator('[data-level]')).toHaveAttribute('data-level', 'novichok');
  await expect(page.locator('[data-level]')).toContainText('Новичок');
  await page.goto(GUIDE_KK);
  await expect(page.locator('[data-level]')).toContainText('Бастаушы');
  await page.goto('/gaidy/kak-vybrat-palatku/');
  await expect(page.locator('[data-level]')).toContainText('Любитель');
  // Rules have no level.
  await page.goto(RULE);
  await expect(page.locator('[data-level]')).toHaveCount(0);
});

test('Article and BreadcrumbList JSON-LD', async ({ page }) => {
  await page.goto(GUIDE_KK);
  const ld = await jsonLd(page);
  const article = ld.find((d) => d['@type'] === 'Article');
  expect(article).toMatchObject({
    '@context': 'https://schema.org',
    headline: 'Тест: жаңадан бастаушыға қысқы балық аулау',
    dateModified: '2026-12-02',
    inLanguage: 'kk',
    mainEntityOfPage: `${SITE}${GUIDE_KK}`,
  });
  const crumbs = ld.find((d) => d['@type'] === 'BreadcrumbList') as { itemListElement: { item: string }[] };
  expect(crumbs.itemListElement.map((i) => i.item)).toEqual([`${SITE}/kk/`, `${SITE}/kk/nusqaulyqtar/`, `${SITE}${GUIDE_KK}`]);
  await expect(page.locator('nav.crumbs a[href="/kk/nusqaulyqtar/"]')).toHaveText('Нұсқаулықтар');
});

test('indexes list published articles of their language and section', async ({ page }) => {
  await page.goto('/gaidy/');
  await expect(page.locator('h1')).toHaveText('Гайды по рыбалке');
  // Newest first; drafts and other sections are left out.
  const ru = page.locator('[data-article-list] a');
  await expect(ru).toHaveCount(2);
  expect(await ru.evaluateAll((as) => as.map((a) => a.getAttribute('href')))).toEqual([
    GUIDE_RU,
    '/gaidy/kak-vybrat-palatku/',
  ]);
  await expect(page.locator('[data-article-list] li').first().locator('[data-level]')).toContainText('Новичок');
  // Both indexes exist in both languages: hreflang pair.
  await expect(hreflang(page, 'kk-KZ')).toHaveAttribute('href', `${SITE}/kk/nusqaulyqtar/`);

  await page.goto('/pravila/');
  await expect(page.locator('[data-article-list] a')).toHaveCount(1);
  await expect(page.locator('[data-article-list] a')).toHaveAttribute('href', RULE);

  await page.goto('/kk/nusqaulyqtar/');
  await expect(page.locator('[data-article-list] a')).toHaveCount(1);
  await expect(page.locator('[data-article-list] a')).toHaveAttribute('href', GUIDE_KK);
});

test('guides index: groups by topic with anchor links, guides without a topic last; kk index without topics stays flat', async ({
  page,
}) => {
  await page.goto('/gaidy/');
  const nav = page.locator('[data-article-topics] a');
  expect(await nav.evaluateAll((as) => as.map((a) => [a.getAttribute('href'), a.textContent?.trim()]))).toEqual([
    ['#t-zima', 'Зима'],
    ['#t-other', 'Другие гайды'],
  ]);
  await expect(page.locator('h2#t-zima')).toHaveText('Зима');
  await expect(page.locator('[data-article-list][data-topic="zima"] a')).toHaveAttribute('href', GUIDE_RU);
  await expect(page.locator('[data-article-list][data-topic="other"] a')).toHaveAttribute('href', '/gaidy/kak-vybrat-palatku/');

  await page.goto('/kk/nusqaulyqtar/');
  await expect(page.locator('[data-article-topics]')).toHaveCount(0);
  await expect(page.locator('main h2')).toHaveCount(0);
  await expect(page.locator('[data-article-list]')).toHaveCount(1);

  await page.goto('/pravila/');
  await expect(page.locator('[data-article-topics]')).toHaveCount(0);
});

test('fish page links the published guides about it (frontmatter fish), in its language', async ({ page }) => {
  await page.goto('/ryby/okun/');
  const ru = page.locator('[data-fish-guides] a');
  await expect(ru).toHaveCount(1); // the draft that also names okun is left out
  await expect(ru).toHaveAttribute('href', GUIDE_RU);
  await expect(ru).toHaveText('Тест: зимняя рыбалка для новичка');
  await expect(page.locator('#h-guides')).toHaveText('Гайды');

  await page.goto('/kk/balyqtar/okun/');
  await expect(page.locator('[data-fish-guides] a')).toHaveAttribute('href', GUIDE_KK);

  await page.goto('/ryby/som/');
  await expect(page.locator('[data-fish-guides]')).toHaveCount(0);
});

test('empty kk index still builds with an intro and a friendly empty state', async ({ page }) => {
  const res = await page.goto('/kk/erezheler/');
  expect(res?.status()).toBe(200);
  await expect(page.locator('h1')).toHaveText(/\S/);
  await expect(page.locator('[data-article-list]')).toHaveCount(0);
  const empty = page.locator('[data-article="empty"]');
  await expect(empty).toBeVisible();
  // Rules exist in Russian: the empty state points there, and to the always-present sections.
  await expect(empty.locator('a[href="/pravila/"]')).toHaveCount(1);
  await expect(empty.locator('a[href="/kk/tyiym/"]')).toHaveCount(1);
  await expect(empty.locator('a[href="/kk/qabu/"]')).toHaveCount(1);
});

test('an index without published articles is noindex and out of the sitemap; indexes with articles are indexed', async ({
  page,
  request,
}) => {
  // Fixtures: /kk/erezheler/ has no published kk rules; the other three indexes have articles.
  await page.goto('/kk/erezheler/');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  for (const path of ['/pravila/', '/gaidy/', '/kk/nusqaulyqtar/']) {
    await page.goto(path);
    await expect(page.locator('meta[name="robots"]'), path).toHaveCount(0);
    await expect(page.locator('link[rel="canonical"]'), path).toHaveAttribute('href', `${SITE}${path}`);
  }
  // hreflang never points at the empty kk index.
  await page.goto('/pravila/');
  await expect(hreflang(page, 'kk-KZ')).toHaveCount(0);
  await expect(hreflang(page, 'ru-KZ')).toHaveAttribute('href', `${SITE}/pravila/`);
  // The language switch still leads there (friendly empty state).
  await expect(page.locator('header a[hreflang="kk"]')).toHaveAttribute('href', '/kk/erezheler/');

  const index = await (await request.get('/sitemap-index.xml')).text();
  const files = [...index.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  const xml = (await Promise.all(files.map(async (f) => (await request.get(f)).text()))).join('\n');
  expect(xml).not.toContain(`<loc>${SITE}/kk/erezheler/</loc>`);
  expect(xml).not.toContain(`href="${SITE}/kk/erezheler/"`);
  for (const path of ['/pravila/', '/gaidy/', '/kk/nusqaulyqtar/']) expect(xml, path).toContain(`<loc>${SITE}${path}</loc>`);
});

test('article pages ship no client JS', async ({ page }) => {
  for (const path of [RULE, GUIDE_KK, '/gaidy/', '/kk/erezheler/']) {
    await page.goto(path);
    await expect(page.locator(PAGE_SCRIPTS), path).toHaveCount(0);
  }
});

test('readable at 390px: no horizontal scroll, ~70ch measure', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of [RULE, GUIDE_RU, '/gaidy/', '/kk/erezheler/']) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(RULE);
  const style = await page
    .locator('[data-article="body"] p')
    .first()
    .evaluate((p) => {
      const cs = getComputedStyle(p);
      // Width of 70ch in this paragraph's font.
      const probe = document.createElement('span');
      probe.style.cssText = 'display:inline-block;width:70ch';
      p.append(probe);
      const measure = probe.getBoundingClientRect().width;
      probe.remove();
      return {
        lineHeight: parseFloat(cs.lineHeight) / parseFloat(cs.fontSize),
        width: p.getBoundingClientRect().width,
        measure,
      };
    });
  expect(style.lineHeight).toBeCloseTo(1.55, 2);
  // The reading column stops at 70ch, far narrower than the 1280px page.
  expect(style.width).toBeLessThanOrEqual(style.measure + 0.5);
  expect(style.width).toBeLessThan(900);
});
