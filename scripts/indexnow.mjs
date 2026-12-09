// IndexNow (www.indexnow.org): tells Bing, Yandex, Seznam, Naver and other IndexNow engines which pages exist,
// so new and changed pages are crawled sooner. Runs in .github/workflows/deploy.yml after a successful
// publish on a push to main (not on the scheduled rebuilds, which change only the forecast).
// Usage: node scripts/indexnow.mjs [distDir]
// - the URL list comes from the built sitemap (dist/client/sitemap-*.xml), or, when there is no build,
//   from the live https://balyqshy.com/sitemap-index.xml;
// - the key is the 32-hex file public/<key>.txt (served at https://balyqshy.com/<key>.txt, the file's text
//   is the key itself); the engines check it there;
// - never fails the deploy: a network error or a refusal is logged as a warning, exit code is always 0.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SITE = 'https://balyqshy.com';
export const ENDPOINT = 'https://api.indexnow.org/indexnow';
/** IndexNow accepts at most 10,000 URLs per request. */
export const MAX_URLS = 10000;

/** <loc> values of a sitemap or sitemap index. */
export function sitemapLocs(xml) {
  return [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) =>
    m[1].replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'"),
  );
}

/** The IndexNow key: the only file named <32 hex>.txt in `publicDir`, whose content must equal the name. */
export function readKey(publicDir) {
  const files = readdirSync(publicDir).filter((f) => /^[0-9a-f]{32}\.txt$/.test(f));
  if (files.length !== 1) throw new Error(`expected one IndexNow key file <32 hex>.txt in ${publicDir}, found ${files.length}`);
  const key = files[0].slice(0, -4);
  const content = readFileSync(join(publicDir, files[0]), 'utf8').trim();
  if (content !== key) throw new Error(`IndexNow key file ${files[0]} must contain exactly its own name (the key)`);
  return key;
}

/** Page URLs of the built sitemaps in `clientDir` (sitemap-0.xml, …; the index only points to them). */
export function builtUrls(clientDir) {
  if (!existsSync(clientDir)) return [];
  const files = readdirSync(clientDir).filter((f) => /^sitemap-.+\.xml$/.test(f) && f !== 'sitemap-index.xml');
  return files.flatMap((f) => sitemapLocs(readFileSync(join(clientDir, f), 'utf8')));
}

/** Page URLs of the live sitemap index and the sitemaps it lists. */
export async function liveUrls(fetchImpl = fetch, site = SITE) {
  const get = async (url) => {
    const res = await fetchImpl(url, { signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
    return res.text();
  };
  const index = await get(`${site}/sitemap-index.xml`);
  const maps = sitemapLocs(index);
  return (await Promise.all(maps.map(get))).flatMap(sitemapLocs);
}

/** The request body: only this site's URLs, no duplicates, at most MAX_URLS. */
export function buildPayload(urls, key, site = SITE) {
  const host = new URL(site).host;
  const urlList = [...new Set(urls)].filter((u) => {
    try {
      return new URL(u).host === host;
    } catch {
      return false;
    }
  });
  return { host, key, keyLocation: `${site}/${key}.txt`, urlList: urlList.slice(0, MAX_URLS) };
}

/** What an IndexNow status code means (www.indexnow.org/documentation, «Response format»). */
export function describeStatus(status) {
  const known = {
    200: 'OK, URLs submitted',
    202: 'Accepted: URLs received, the key will be validated later',
    400: 'Bad request: invalid format',
    403: 'Forbidden: the key is not valid (key file not found or does not match)',
    422: 'Unprocessable: URLs do not belong to the host or the key does not match the schema',
    429: 'Too many requests (potential spam)',
  };
  return known[status] ?? `unexpected HTTP ${status}`;
}

/**
 * Collect URLs and submit them. Returns a short result; never throws.
 * @param {{ distDir: string, publicDir: string, fetchImpl?: typeof fetch, log?: (s: string) => void, warn?: (s: string) => void }} opts
 */
export async function submit({ distDir, publicDir, fetchImpl = fetch, log = console.log, warn = (s) => console.log(`::warning::${s}`) }) {
  try {
    const key = readKey(publicDir);
    let urls = builtUrls(join(distDir, 'client'));
    let source = 'built sitemap';
    if (urls.length === 0) {
      urls = await liveUrls(fetchImpl);
      source = `${SITE}/sitemap-index.xml`;
    }
    const payload = buildPayload(urls, key);
    if (payload.urlList.length === 0) {
      warn('IndexNow: no URLs found, nothing submitted.');
      return { ok: false, submitted: 0 };
    }
    const res = await fetchImpl(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(30000),
    });
    const line = `IndexNow: ${payload.urlList.length} URLs from the ${source} → HTTP ${res.status} (${describeStatus(res.status)})`;
    if (res.status === 200 || res.status === 202) {
      log(line);
      return { ok: true, status: res.status, submitted: payload.urlList.length };
    }
    warn(line);
    return { ok: false, status: res.status, submitted: 0 };
  } catch (error) {
    warn(`IndexNow: not submitted (${error instanceof Error ? error.message : String(error)}). The deploy itself is fine.`);
    return { ok: false, submitted: 0 };
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(fileURLToPath(import.meta.url), '..', '..');
  await submit({ distDir: resolve(process.argv[2] ?? 'dist'), publicDir: join(root, 'public') });
  process.exit(0);
}
