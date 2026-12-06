import { expect, test, type Page } from '@playwright/test';
import { PAGE_SCRIPTS } from './scripts';

const KZ_LETTERS = 'ӘҒҚҢӨҰҮҺІәғқңөұүһі';
const FONT_FAMILY = 'Onest';

test('hreflang pair and canonical', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('link[hreflang="ru-KZ"]')).toHaveAttribute('href', 'https://balyqshy.com/');
  await expect(page.locator('link[hreflang="kk-KZ"]')).toHaveAttribute('href', 'https://balyqshy.com/kk/');
  await expect(page.locator('link[rel=canonical]')).toHaveCount(1);
});

test('canonical is the absolute URL of the page, x-default is ru', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', 'https://balyqshy.com/');
  await expect(page.locator('link[hreflang="x-default"]')).toHaveAttribute('href', 'https://balyqshy.com/');
  await page.goto('/kk/');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', 'https://balyqshy.com/kk/');
  await expect(page.locator('link[hreflang="ru-KZ"]')).toHaveAttribute('href', 'https://balyqshy.com/');
  await expect(page.locator('link[hreflang="x-default"]')).toHaveAttribute('href', 'https://balyqshy.com/');
});

test('html lang attr', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
  await page.goto('/kk/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'kk');
});

test('meta: description, dark color scheme, theme color, og tags', async ({ page }) => {
  await page.goto('/kk/');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /.+/);
  await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute('content', 'dark');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#082A31');
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', 'https://balyqshy.com/kk/');
  await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute('content', 'kk_KZ');
  const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(ld.length).toBeGreaterThan(0);
  for (const text of ld) expect(() => JSON.parse(text)).not.toThrow();
});

test('footer has MET attribution', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('footer')).toContainText('Данные погоды: MET Norway, CC BY 4.0');
  await page.goto('/kk/');
  await expect(page.locator('footer')).toContainText('Ауа райы деректері: MET Norway, CC BY 4.0');
});

test('footer links: privacy, contacts, language switch', async ({ page }) => {
  await page.goto('/');
  const footer = page.locator('footer');
  await expect(footer.getByRole('link', { name: 'Конфиденциальность' })).toHaveAttribute('href', '/konfidentsialnost/');
  await expect(footer.getByRole('link', { name: 'Контакты' })).toHaveAttribute('href', '/kontakty/');
  await expect(footer.locator('a[hreflang="kk"]')).toHaveAttribute('href', '/kk/');
  await expect(footer).toContainText('© Balyqshy');
  await page.goto('/kk/');
  await expect(page.locator('footer a[href="/kk/qupialylyq/"]')).toHaveCount(1);
  await expect(page.locator('footer a[href="/kk/baylanys/"]')).toHaveCount(1);
});

test('external links open in a new tab with rel=noopener', async ({ page }) => {
  await page.goto('/');
  const met = page.locator('footer a[href^="https://"]').first();
  await expect(met).toHaveAttribute('rel', 'noopener');
  await expect(met).toHaveAttribute('target', '_blank');
});

test('header nav uses localized paths and the language switch', async ({ page }) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Разделы' });
  await expect(nav.getByRole('link', { name: 'Запреты' })).toHaveAttribute('href', '/zaprety/');
  await expect(nav.getByRole('link', { name: 'Клёв' })).toHaveAttribute('href', '/klev/');
  await expect(nav.getByRole('link', { name: 'Правила' })).toHaveAttribute('href', '/pravila/');
  await expect(nav.getByRole('link', { name: 'Гайды' })).toHaveAttribute('href', '/gaidy/');
  const header = page.locator('header');
  await expect(header.locator('a[hreflang="ru"]')).toHaveAttribute('aria-current', 'true');
  await expect(header.locator('a[hreflang="kk"]')).toHaveAttribute('href', '/kk/');

  await page.goto('/kk/');
  const kkNav = page.getByRole('navigation', { name: 'Бөлімдер' });
  await expect(kkNav.getByRole('link', { name: 'Тыйымдар' })).toHaveAttribute('href', '/kk/tyiym/');
  await expect(kkNav.getByRole('link', { name: 'Қабу' })).toHaveAttribute('href', '/kk/qabu/');
  await expect(kkNav.getByRole('link', { name: 'Ережелер' })).toHaveAttribute('href', '/kk/erezheler/');
  await expect(kkNav.getByRole('link', { name: 'Нұсқаулықтар' })).toHaveAttribute('href', '/kk/nusqaulyqtar/');
  await expect(page.locator('header a[hreflang="ru"]')).toHaveAttribute('href', '/');
  await expect(page.locator('header a[hreflang="kk"]')).toHaveAttribute('aria-current', 'true');
});

async function renderedFontsOf(page: Page, selector: string): Promise<string[]> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('DOM.enable');
  await cdp.send('CSS.enable');
  const { root } = await cdp.send('DOM.getDocument');
  const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector });
  const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
  return fonts.map((f: { familyName: string }) => f.familyName);
}

test('kazakh glyphs use self-hosted font', async ({ page }) => {
  await page.goto('/kk/');
  const result = await page.evaluate(
    async ({ family, letters }) => {
      await document.fonts.load(`16px "${family}"`, letters);
      await document.fonts.load(`650 16px "${family}"`, letters);
      const faces = [...document.fonts].filter((f) => f.family.replace(/"/g, '') === family);
      return {
        faces: faces.length,
        check: document.fonts.check(`16px "${family}"`, letters),
        checkBold: document.fonts.check(`650 16px "${family}"`, letters),
      };
    },
    { family: FONT_FAMILY, letters: KZ_LETTERS },
  );
  expect(result.faces).toBeGreaterThan(0);
  expect(result.check).toBe(true);
  expect(result.checkBold).toBe(true);

  // Kazakh text on the page is actually drawn with the web font, not a system fallback:
  // «Нұсқаулықтар» (ұ from the cyrillic file, қ from cyrillic-ext) and the bold heading.
  await page.evaluate(() => document.fonts.ready);
  expect(await renderedFontsOf(page, 'header nav a[href="/kk/nusqaulyqtar/"]')).toEqual([FONT_FAMILY]);
  // The kk home h1 is Kazakh text («Қабу …»), drawn from both Onest subset files: one family, listed per file.
  expect([...new Set(await renderedFontsOf(page, 'h1'))]).toEqual([FONT_FAMILY]);
});

test('no requests to fonts.googleapis.com', async ({ page }) => {
  const external: string[] = [];
  const fontUrls: string[] = [];
  page.on('request', (req) => {
    const url = new URL(req.url());
    if (url.hostname !== '127.0.0.1') external.push(req.url());
    if (req.resourceType() === 'font') fontUrls.push(req.url());
  });
  await page.goto('/kk/');
  await page.evaluate(() => document.fonts.ready);
  expect(external.filter((u) => /fonts\.(googleapis|gstatic)\.com/.test(u))).toEqual([]);
  expect(external).toEqual([]);
  expect(fontUrls.length).toBeGreaterThan(0);
  for (const u of fontUrls) expect(u).toMatch(/^http:\/\/127\.0\.0\.1:4321\/fonts\/.+\.woff2$/);
});

test('main font is preloaded', async ({ page }) => {
  await page.goto('/');
  const preload = page.locator('link[rel="preload"][as="font"]');
  await expect(preload.first()).toHaveAttribute('type', 'font/woff2');
  await expect(preload.first()).toHaveAttribute('crossorigin', '');
});

test('no client-side JavaScript on layout pages', async ({ page }) => {
  // The layout itself adds no script of its own (the home page has its city picker island, see home.spec.ts;
  // the consent banner island is site-wide, see seo.spec.ts).
  // (/zaprety/ adds the stale-green guard when a chip is green, see stale-green.spec.ts.)
  await page.goto('/klev/');
  await expect(page.locator(PAGE_SCRIPTS)).toHaveCount(0);
});
