// Sitemap (spec §6.7) with hreflang alternates. @astrojs/sitemap's own i18n option pairs pages by
// identical paths under a locale prefix, but kk pages have their own slugs (/zaprety/x/ ↔ /kk/tyiym/y/)
// and ru-only articles have no kk twin. So each URL's xhtml:link alternates are read from the built
// page's own <link rel="alternate" hreflang> (written by src/components/Seo.astro): the sitemap can
// never disagree with the pages. Drafts are never built (loadPublishedArticles), so never listed.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sitemap from '@astrojs/sitemap';

/**
 * @param {string} html
 * @returns {{ lang: string, url: string }[]}
 */
export function hreflangLinks(html) {
  const links = [];
  for (const [tag] of html.matchAll(/<link\b[^>]*>/g)) {
    if (!/\brel="alternate"/.test(tag)) continue;
    const lang = /\bhreflang="([^"]+)"/.exec(tag)?.[1];
    const url = /\bhref="([^"]+)"/.exec(tag)?.[1];
    if (lang && url) links.push({ lang, url });
  }
  return links;
}

/** Built file of a directory-style page URL. `clientDir` ends with "/". */
export function htmlFileForUrl(url, clientDir) {
  const path = new URL(url).pathname.replace(/^\//, '');
  return `${clientDir}${path}index.html`;
}

/**
 * True when the built page asks not to be indexed (<meta name="robots" content="noindex">), e.g. an article
 * section index with no published article yet (spec §6.2). Such pages never go into the sitemap.
 * @param {string} html
 */
export function isNoindex(html) {
  for (const [tag] of html.matchAll(/<meta\b[^>]*>/g)) {
    if (/\bname="robots"/.test(tag) && /\bcontent="[^"]*\bnoindex\b/.test(tag)) return true;
  }
  return false;
}

/** Pages only: no admin, API, OG images, 404. */
export function keepInSitemap(url) {
  const path = new URL(url).pathname;
  return !/^\/(keystatic|api\/|og\/)/.test(path) && !/^\/404\/?$/.test(path);
}

/**
 * The sitemap integration plus a tiny one that remembers the client output dir.
 * List both in this order: Astro runs astro:build:done hooks one after another.
 * @returns {import('astro').AstroIntegration[]}
 */
export function hreflangSitemap() {
  /** @type {string | undefined} */
  let clientDir;
  return [
    {
      name: 'balyqshy:sitemap-client-dir',
      hooks: {
        'astro:build:done': ({ dir }) => {
          clientDir = fileURLToPath(dir).replace(/\\/g, '/').replace(/\/?$/, '/');
        },
      },
    },
    sitemap({
      i18n: { defaultLocale: 'ru', locales: { ru: 'ru-KZ', kk: 'kk-KZ' } },
      filter: keepInSitemap,
      serialize(item) {
        if (!clientDir) throw new Error('sitemap-hreflang: build output dir unknown');
        const html = readFileSync(htmlFileForUrl(item.url, clientDir), 'utf8');
        // Returning undefined leaves the URL out of the sitemap.
        if (isNoindex(html)) return undefined;
        item.links = hreflangLinks(html);
        return item;
      },
    }),
  ];
}
