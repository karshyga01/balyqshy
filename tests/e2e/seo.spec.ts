// SEO, legal pages, consent banner and 404 (Task 14). Runs against the fixture build, where PUBLIC_YM_ID and
// PUBLIC_GA_ID fall back to fake ids; no request ever reaches Yandex or Google (all routed below).
import { expect, test, type Page } from '@playwright/test';
import { SECURITY_HEADERS } from '../../src/lib/security/headers';

const KARAGANDA = { ru: '/zaprety/karagandinskaya-oblast/', kk: '/kk/tyiym/qaragandy-oblysy/' };
const SITE = 'https://balyqshy.com';

/** Answer every request that leaves the local preview server with an empty response and record it. */
async function blockExternal(page: Page): Promise<string[]> {
  const external: string[] = [];
  await page.route(
    (url) => url.hostname !== '127.0.0.1',
    (route) => {
      external.push(route.request().url());
      return route.fulfill({ status: 200, contentType: 'application/javascript', body: '' });
    },
  );
  return external;
}
const metrika = (urls: string[]) => urls.filter((u) => /mc\.yandex\.|yastatic\.net|webvisor/.test(u));
const google = (urls: string[]) => urls.filter((u) => /googletagmanager\.com|google-analytics\.com|analytics\.google\.com/.test(u));
const GA_TAG = 'https://www.googletagmanager.com/gtag/js?id=G-TEST000001';

function sitemapEntries(xml: string): { loc: string; links: { hreflang: string; href: string }[] }[] {
  return [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((m) => ({
    loc: /<loc>([^<]+)<\/loc>/.exec(m[1])![1],
    links: [...m[1].matchAll(/<xhtml:link rel="alternate" hreflang="([^"]+)" href="([^"]+)"\s*\/>/g)].map((l) => ({
      hreflang: l[1],
      href: l[2],
    })),
  }));
}

test.describe('sitemap and robots', () => {
  test('sitemap contains ru and kk ban pages with xhtml:link alternates', async ({ request }) => {
    const index = await (await request.get('/sitemap-index.xml')).text();
    const files = [...index.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
    expect(files.length).toBeGreaterThan(0);
    const entries = (await Promise.all(files.map(async (f) => sitemapEntries(await (await request.get(f)).text())))).flat();
    const byLoc = new Map(entries.map((e) => [e.loc, e]));

    const expected = [
      { hreflang: 'ru-KZ', href: SITE + KARAGANDA.ru },
      { hreflang: 'kk-KZ', href: SITE + KARAGANDA.kk },
      { hreflang: 'x-default', href: SITE + KARAGANDA.ru },
    ];
    for (const loc of [KARAGANDA.ru, KARAGANDA.kk]) {
      const e = byLoc.get(SITE + loc);
      expect(e, loc).toBeDefined();
      expect(new Set(e!.links.map((l) => JSON.stringify(l)))).toEqual(new Set(expected.map((l) => JSON.stringify(l))));
    }
    // Forecast pair and home pair too.
    expect(byLoc.get(`${SITE}/klev/karaganda/`)!.links).toContainEqual({ hreflang: 'kk-KZ', href: `${SITE}/kk/qabu/qaragandy/` });
    expect(byLoc.get(`${SITE}/kk/`)!.links).toContainEqual({ hreflang: 'ru-KZ', href: `${SITE}/` });

    // Every entry's alternates are exactly the hreflang links of the page itself.
    for (const e of entries.filter((x) => /\/(zaprety|klev|pravila|gaidy|tyiym|qabu)\//.test(x.loc)).slice(0, 12)) {
      const html = await (await request.get(new URL(e.loc).pathname)).text();
      const onPage = [...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)].map((m) => ({
        hreflang: m[1],
        href: m[2],
      }));
      expect(new Set(e.links.map((l) => JSON.stringify(l))), e.loc).toEqual(new Set(onPage.map((l) => JSON.stringify(l))));
    }

    const locs = entries.map((e) => e.loc);
    expect(locs.length).toBeGreaterThan(80);
    expect(locs.every((l) => l.startsWith(`${SITE}/`))).toBe(true);
    expect(locs.filter((l) => /\/keystatic|\/api\/|\/og\/|404/.test(l))).toEqual([]);
    // Drafts never appear: the fixture drafts are a ru guide and the kk translation of the ice rules.
    expect(locs.filter((l) => /chto-vzyat-na-zimnyuyu-rybalku|muz-ustindegi-erezheler/.test(l))).toEqual([]);
    // The ice rules are published only in ru: no kk alternate.
    const ruOnly = byLoc.get(`${SITE}/pravila/pravila-rybalki-na-ldu/`)!;
    expect(ruOnly.links.filter((l) => l.hreflang === 'kk-KZ')).toEqual([]);
    // A translated pair links both ways.
    expect(byLoc.get(`${SITE}/kk/nusqaulyqtar/qysqy-balyq-aulau/`)!.links).toContainEqual({
      hreflang: 'ru-KZ',
      href: `${SITE}/gaidy/zimnyaya-rybalka-dlya-novichka/`,
    });
  });

  test('robots.txt disallows /keystatic and points to sitemap', async ({ request }) => {
    const res = await request.get('/robots.txt');
    expect(res.status()).toBe(200);
    const text = await res.text();
    expect(text).toMatch(/^User-agent: \*$/m);
    expect(text).toMatch(/^Disallow: \/keystatic$/m);
    expect(text).toMatch(/^Disallow: \/api\/$/m);
    expect(text).toMatch(/^Sitemap: https:\/\/balyqshy\.com\/sitemap-index\.xml$/m);
    expect((await request.get('/sitemap-index.xml')).status()).toBe(200);
  });
});

test.describe('consent banner, Yandex Metrika and Google Analytics', () => {
  test('no yandex metrika request before consent; request after clicking Принять', async ({ page }) => {
    const external = await blockExternal(page);
    await page.goto('/');
    const banner = page.getByRole('region', { name: 'Согласие на cookies' });
    await expect(banner).toBeVisible();
    await expect(banner.getByRole('button', { name: 'Принять' })).toBeVisible();
    await expect(banner.getByRole('button', { name: 'Отказаться' })).toBeVisible();
    await expect(banner).toContainText('Яндекс Метрика и Google Analytics');
    await page.waitForLoadState('networkidle');
    expect(metrika(external)).toEqual([]);
    expect(google(external)).toEqual([]);

    await banner.getByRole('button', { name: 'Принять' }).click();
    await expect(banner).toBeHidden();
    await expect.poll(() => metrika(external).length).toBeGreaterThan(0);
    expect(metrika(external)[0]).toMatch(/^https:\/\/mc\.yandex\.ru\/metrika\/tag\.js/);
    await expect.poll(() => google(external)).toEqual([GA_TAG]);
    // Google's queue: dataLayer holds the js and config commands as Arguments objects.
    expect(
      await page.evaluate(() =>
        ((window as unknown as { dataLayer: IArguments[] }).dataLayer ?? []).map((a) => [Object.prototype.toString.call(a), a[0], a[1] instanceof Date ? 'date' : a[1]]),
      ),
    ).toEqual([
      ['[object Arguments]', 'js', 'date'],
      ['[object Arguments]', 'config', 'G-TEST000001'],
    ]);
    expect(await page.evaluate(() => document.querySelector(`script[src*="gtag/js"]`)?.hasAttribute('async'))).toBe(true);
    expect(await page.evaluate(() => localStorage.getItem('balyqshy:consent'))).toBe('yes');

    // The choice is remembered: no banner, both counters load straight away on the next page.
    await page.goto('/zaprety/');
    await expect(page.getByRole('region', { name: 'Согласие на cookies' })).toBeHidden();
    await expect.poll(() => metrika(external).filter((u) => u.includes('tag.js')).length).toBe(2);
    await expect.poll(() => google(external).length).toBe(2);
  });

  test('Отказаться: Metrika is never injected, the choice is remembered', async ({ page }) => {
    const external = await blockExternal(page);
    await page.goto('/klev/');
    await page.getByRole('button', { name: 'Отказаться' }).click();
    await expect(page.getByRole('region', { name: 'Согласие на cookies' })).toBeHidden();
    expect(await page.evaluate(() => localStorage.getItem('balyqshy:consent'))).toBe('no');
    await page.reload();
    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('region', { name: 'Согласие на cookies' })).toBeHidden();
    expect(metrika(external)).toEqual([]);
    expect(google(external)).toEqual([]);
    expect(await page.evaluate(() => typeof (window as unknown as { ym?: unknown }).ym)).toBe('undefined');
    expect(await page.evaluate(() => typeof (window as unknown as { gtag?: unknown }).gtag)).toBe('undefined');
  });

  test('buttons are equal: same size and style, no pre-selected choice', async ({ page }) => {
    await blockExternal(page);
    await page.goto('/');
    const accept = page.getByRole('button', { name: 'Принять' });
    const reject = page.getByRole('button', { name: 'Отказаться' });
    const style = (el: typeof accept) =>
      el.evaluate((b) => {
        const s = getComputedStyle(b);
        return [s.backgroundColor, s.color, s.fontSize, s.fontWeight, s.borderStyle, s.height].join('|');
      });
    expect(await style(accept)).toBe(await style(reject));
    await expect(page.locator('[data-consent-banner] :focus')).toHaveCount(0);
  });

  test('banner is fixed: it does not move the page content', async ({ page }) => {
    await blockExternal(page);
    await page.goto('/');
    const banner = page.locator('[data-consent-banner]');
    await expect(banner).toBeVisible();
    expect(await banner.evaluate((b) => getComputedStyle(b).position)).toBe('fixed');
    const before = await page.locator('h1').boundingBox();
    await page.getByRole('button', { name: 'Отказаться' }).click();
    expect(await page.locator('h1').boundingBox()).toEqual(before);
  });

  test('kk banner and localStorage errors do not break the page', async ({ page }) => {
    const external = await blockExternal(page);
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new Error('denied');
        },
      });
    });
    await page.goto('/kk/');
    const banner = page.getByRole('region', { name: 'Cookie келісімі' });
    await expect(banner).toBeVisible();
    await banner.getByRole('button', { name: 'Бас тарту' }).click();
    await expect(banner).toBeHidden();
    expect(metrika(external)).toEqual([]);
  });

  test('privacy page lets you change the choice', async ({ page }) => {
    const external = await blockExternal(page);
    await page.goto('/konfidentsialnost/');
    await page.getByRole('region', { name: 'Согласие на cookies' }).getByRole('button', { name: 'Отказаться' }).click();
    const settings = page.locator('[data-consent-settings]');
    await expect(settings).toContainText('Вы отказались');
    await settings.getByRole('button', { name: 'Разрешить аналитику' }).click();
    await expect(settings).toContainText('Вы разрешили');
    await expect.poll(() => metrika(external).length).toBeGreaterThan(0);
    await expect.poll(() => google(external).length).toBeGreaterThan(0);
    // What the counters would have left (the stubbed tag.js and gtag.js write nothing themselves).
    await page.evaluate(() => {
      localStorage.setItem('_ym_uid', '1');
      localStorage.setItem('_ym10000001_lastHit', '2');
      document.cookie = '_ga=GA1.1.123.456; path=/';
      document.cookie = '_ga_TEST000001=GS1.1.1; path=/';
      document.cookie = 'keep=1; path=/';
    });
    await settings.getByRole('button', { name: 'Запретить аналитику' }).click();
    // The counters were running, so the page reloads without them; their storage keys and cookies are gone,
    // the choice stays.
    await expect
      .poll(() => page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('_ym'))))
      .toEqual([]);
    await expect.poll(() => page.evaluate(() => document.cookie.split('; ').filter((c) => c.startsWith('_ga')))).toEqual([]);
    expect(await page.evaluate(() => document.cookie)).toContain('keep=1');
    expect(await page.evaluate(() => localStorage.getItem('balyqshy:consent'))).toBe('no');
    await expect(settings).toContainText('Вы отказались');
  });
});

test.describe('Open Graph', () => {
  async function pngSize(page: Page, path: string): Promise<{ width: number; height: number; type: string }> {
    await page.goto(path);
    const url = await page.locator('meta[property="og:image"]').getAttribute('content');
    expect(url).toMatch(/^https:\/\/balyqshy\.com\/og\/.+\.png$/);
    const res = await page.request.get(new URL(url!).pathname);
    expect(res.status()).toBe(200);
    const buf = await res.body();
    return {
      type: res.headers()['content-type'],
      width: buf.readUInt32BE(16),
      height: buf.readUInt32BE(20),
    };
  }

  test('og:image resolves to 1200x630 png', async ({ page }) => {
    for (const path of ['/', KARAGANDA.ru, KARAGANDA.kk, '/klev/karaganda/', '/kk/', '/gaidy/kak-vybrat-palatku/']) {
      const png = await pngSize(page, path);
      expect(png, path).toEqual({ type: 'image/png', width: 1200, height: 630 });
      await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute('content', '1200');
      await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');
    }
  });

  test('each main page has its own image; article pages are og:type article', async ({ page }) => {
    await page.goto(KARAGANDA.kk);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', `${SITE}/og/kk/tyiym/qaragandy-oblysy.png`);
    await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content', 'website');
    await page.goto('/gaidy/kak-vybrat-palatku/');
    await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content', 'article');
    await expect(page.locator('meta[property="article:modified_time"]')).toHaveAttribute('content', /^\d{4}-\d{2}-\d{2}$/);
  });

  test('Organization logo is a raster PNG of at least 112 px', async ({ page, request }) => {
    await page.goto('/');
    const blocks = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((t) => JSON.parse(t));
    const org = blocks.find((b) => b['@type'] === 'Organization');
    expect(org.logo).toBe(`${SITE}/logo.png`);
    const res = await request.get('/logo.png');
    expect(res.headers()['content-type']).toBe('image/png');
    expect((await res.body()).readUInt32BE(16)).toBeGreaterThanOrEqual(112);
  });

  test('/favicon.ico exists: an ICO with a 32 px PNG of the site icon', async ({ request }) => {
    const res = await request.get('/favicon.ico');
    expect(res.status()).toBe(200);
    expect(res.headers()['content-type']).toMatch(/^image\/(x-icon|vnd\.microsoft\.icon)/);
    const body = await res.body();
    expect([body.readUInt16LE(0), body.readUInt16LE(2), body.readUInt16LE(4)]).toEqual([0, 1, 1]);
    expect(body.subarray(23, 26).toString('latin1')).toBe('PNG');
  });
});

test.describe('legal pages', () => {
  test('privacy page (ru, kk) explains Metrika, Google Analytics and Cloudflare in plain words', async ({ page }) => {
    await page.goto('/konfidentsialnost/');
    await expect(page.locator('h1')).toHaveText('Политика конфиденциальности');
    for (const text of ['Яндекс Метрика', 'Google Analytics', '_ga', 'Cloudflare Web Analytics', 'не использует cookies', 'cookies', 'Отказаться', '/kontakty/']) {
      await expect(page.locator('main')).toContainText(text === '/kontakty/' ? 'Контакты' : text);
    }
    await expect(page.locator('main a[href="/kontakty/"]')).toHaveCount(1);
    await expect(page.locator('main')).toContainText('на своих серверах, в основном в России');
    await expect(page.locator('main a[href="https://policies.google.com/privacy"]')).toHaveCount(1);
    await expect(page.locator('main a[href="https://www.cloudflare.com/privacypolicy/"]')).toHaveCount(1);
    await expect(page.locator('link[rel="alternate"][hreflang="kk-KZ"]')).toHaveAttribute('href', `${SITE}/kk/qupialylyq/`);
    await page.goto('/kk/qupialylyq/');
    await expect(page.locator('h1')).toHaveText('Құпиялылық саясаты');
    await expect(page.locator('main a[href="/kk/baylanys/"]')).toHaveCount(1);
    await expect(page.locator('main')).toContainText('негізінен Ресейде');
    await expect(page.locator('main')).toContainText('Google Analytics');
    await expect(page.locator('main')).toContainText('Cloudflare Web Analytics');
    await expect(page.locator('main a[href="https://policies.google.com/privacy"]')).toHaveCount(1);
  });

  test('contacts page shows the contact e-mail in ru and kk', async ({ page }) => {
    await page.goto('/kontakty/');
    await expect(page.locator('h1')).toHaveText('Контакты');
    await expect(page.locator('main a[href="mailto:info@balyqshy.com"]')).toHaveCount(1);
    await expect(page.locator('main')).not.toContainText('Почта для связи скоро появится');
    await page.goto('/kk/baylanys/');
    await expect(page.locator('h1')).toHaveText('Байланыс');
    await expect(page.locator('main a[href="mailto:info@balyqshy.com"]')).toHaveCount(1);
  });
});

test.describe('404', () => {
  test('unknown url → 404 page in ru with links to sections', async ({ page }) => {
    const res = await page.goto('/net-takoy-stranicy/');
    expect(res?.status()).toBe(404);
    await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
    await expect(page.locator('h1')).toHaveText('Страница не найдена');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
    const main = page.locator('main');
    for (const href of ['/', '/zaprety/', '/klev/', '/pravila/', '/gaidy/']) await expect(main.locator(`a[href="${href}"]`)).toHaveCount(1);
    // kk visitors get the same page with links to the kk sections.
    for (const href of ['/kk/', '/kk/tyiym/', '/kk/qabu/']) await expect(main.locator(`a[href="${href}"]`)).toHaveCount(1);
    await expect(main.locator('[lang="kk"]')).toContainText('Бет табылмады');
  });

  test('a real 404 response carries the security headers', async ({ request }) => {
    // The Worker answers unknown URLs with the prerendered 404.html, fetched from the static-assets
    // binding: public/_headers applies to that fetch (src/middleware.ts does not run for it).
    for (const path of ['/net-takoy-stranicy/', '/kk/joq-bet/']) {
      const res = await request.get(path);
      expect(res.status(), path).toBe(404);
      for (const [name, value] of Object.entries(SECURITY_HEADERS)) expect(res.headers()[name.toLowerCase()], `${path} ${name}`).toBe(value);
    }
  });

  test('unknown /kk/ url also gets the 404 page', async ({ page }) => {
    const res = await page.goto('/kk/joq-bet/');
    expect(res?.status()).toBe(404);
    await expect(page.locator('h1')).toHaveText('Страница не найдена');
  });
});

test('search-engine verification tags appear only when their codes are set (none in the fixture build)', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('meta[name="google-site-verification"]')).toHaveCount(0);
  await expect(page.locator('meta[name="msvalidate.01"]')).toHaveCount(0);
});

test('IndexNow key file is served as plain text containing the key', async ({ request }) => {
  const { readdirSync } = await import('node:fs');
  const file = readdirSync('public').find((f) => /^[0-9a-f]{32}\.txt$/.test(f))!;
  const res = await request.get(`/${file}`);
  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toMatch(/^text\/plain/);
  expect((await res.text()).trim()).toBe(file.slice(0, -4));
});

test('no external request on any page before consent', async ({ page }) => {
  const external = await blockExternal(page);
  for (const path of ['/', '/kk/', KARAGANDA.ru, '/klev/karaganda/', '/konfidentsialnost/', '/kontakty/']) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
  }
  expect(external).toEqual([]);
});

