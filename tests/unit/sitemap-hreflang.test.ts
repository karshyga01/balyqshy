// The sitemap's xhtml:link alternates are read from each built page's own <link rel="alternate" hreflang>,
// so the sitemap can never disagree with the pages (kk slugs differ from ru ones; ru-only articles
// have no kk link).
import { describe, expect, test } from 'vitest';
import { hreflangLinks, htmlFileForUrl, keepInSitemap } from '../../src/integrations/sitemap-hreflang.mjs';

describe('hreflangLinks', () => {
  test('reads alternates in page order, in the sitemap item format', () => {
    const html =
      '<head><link rel="canonical" href="https://balyqshy.com/zaprety/x/">' +
      '<link rel="alternate" hreflang="ru-KZ" href="https://balyqshy.com/zaprety/x/">' +
      '<link rel="alternate" hreflang="kk-KZ" href="https://balyqshy.com/kk/tyiym/y/">' +
      '<link rel="alternate" hreflang="x-default" href="https://balyqshy.com/zaprety/x/"></head>';
    expect(hreflangLinks(html)).toEqual([
      { lang: 'ru-KZ', url: 'https://balyqshy.com/zaprety/x/' },
      { lang: 'kk-KZ', url: 'https://balyqshy.com/kk/tyiym/y/' },
      { lang: 'x-default', url: 'https://balyqshy.com/zaprety/x/' },
    ]);
  });

  test('a page without translations → only its own language', () => {
    const html = '<link rel="alternate" hreflang="ru-KZ" href="https://balyqshy.com/pravila/a/" />';
    expect(hreflangLinks(html)).toEqual([{ lang: 'ru-KZ', url: 'https://balyqshy.com/pravila/a/' }]);
  });
});

test('URL → built HTML file', () => {
  expect(htmlFileForUrl('https://balyqshy.com/', '/d/client/')).toBe('/d/client/index.html');
  expect(htmlFileForUrl('https://balyqshy.com/kk/tyiym/y/', '/d/client/')).toBe('/d/client/kk/tyiym/y/index.html');
});

test('sitemap filter: no admin, API, OG images or 404', () => {
  expect(keepInSitemap('https://balyqshy.com/zaprety/')).toBe(true);
  for (const u of [
    'https://balyqshy.com/keystatic/',
    'https://balyqshy.com/api/keystatic/x/',
    'https://balyqshy.com/og/index.png',
    'https://balyqshy.com/404/',
  ]) {
    expect(keepInSitemap(u), u).toBe(false);
  }
});
