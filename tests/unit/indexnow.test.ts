// IndexNow (scripts/indexnow.mjs): the key file in public/, the URL list from the built sitemap, the
// request body, and that a network failure never fails the deploy.
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';
import { ENDPOINT, MAX_URLS, buildPayload, builtUrls, readKey, sitemapLocs, submit } from '../../scripts/indexnow.mjs';

const dirs: string[] = [];
function tmp(): string {
  const d = mkdtempSync(join(tmpdir(), 'balyqshy-indexnow-'));
  dirs.push(d);
  return d;
}
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

const SITEMAP = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
<url><loc>https://balyqshy.com/</loc></url><url><loc>https://balyqshy.com/zaprety/?a=1&amp;b=2</loc></url></urlset>`;
const INDEX = `<sitemapindex><sitemap><loc>https://balyqshy.com/sitemap-0.xml</loc></sitemap></sitemapindex>`;

function fixture(): { distDir: string; publicDir: string; key: string } {
  const root = tmp();
  const key = '0123456789abcdef0123456789abcdef';
  const publicDir = join(root, 'public');
  mkdirSync(publicDir);
  writeFileSync(join(publicDir, `${key}.txt`), key);
  writeFileSync(join(publicDir, 'robots.txt'), 'User-agent: *');
  const distDir = join(root, 'dist');
  mkdirSync(join(distDir, 'client'), { recursive: true });
  writeFileSync(join(distDir, 'client', 'sitemap-index.xml'), INDEX);
  writeFileSync(join(distDir, 'client', 'sitemap-0.xml'), SITEMAP);
  return { distDir, publicDir, key };
}

describe('the real key file', () => {
  test('public/ has exactly one <32 hex>.txt whose content is its own name', () => {
    const files = readdirSync('public').filter((f) => /^[0-9a-f]{32}\.txt$/.test(f));
    expect(files).toHaveLength(1);
    expect(readFileSync(join('public', files[0]), 'utf8')).toBe(files[0].slice(0, -4));
    expect(readKey('public')).toBe(files[0].slice(0, -4));
  });
});

describe('IndexNow script', () => {
  test('reads <loc> values, unescaping XML entities', () => {
    expect(sitemapLocs(SITEMAP)).toEqual(['https://balyqshy.com/', 'https://balyqshy.com/zaprety/?a=1&b=2']);
    expect(sitemapLocs(INDEX)).toEqual(['https://balyqshy.com/sitemap-0.xml']);
  });

  test('URLs come from the built sitemaps, not from the index', () => {
    const { distDir } = fixture();
    expect(builtUrls(join(distDir, 'client'))).toEqual(['https://balyqshy.com/', 'https://balyqshy.com/zaprety/?a=1&b=2']);
    expect(builtUrls(join(distDir, 'nope'))).toEqual([]);
  });

  test('a key file that does not contain its own name is refused', () => {
    const dir = tmp();
    writeFileSync(join(dir, '0123456789abcdef0123456789abcdef.txt'), 'something else');
    expect(() => readKey(dir)).toThrow(/must contain exactly its own name/);
  });

  test('payload: host, key, keyLocation, only this site, no duplicates, at most 10,000 URLs', () => {
    const urls = [
      'https://balyqshy.com/',
      'https://balyqshy.com/',
      'https://example.com/x',
      'not a url',
      ...Array.from({ length: MAX_URLS + 5 }, (_, i) => `https://balyqshy.com/p${i}/`),
    ];
    const p = buildPayload(urls, 'k'.repeat(32));
    expect(p.host).toBe('balyqshy.com');
    expect(p.key).toBe('k'.repeat(32));
    expect(p.keyLocation).toBe(`https://balyqshy.com/${'k'.repeat(32)}.txt`);
    expect(p.urlList).toHaveLength(MAX_URLS);
    expect(p.urlList[0]).toBe('https://balyqshy.com/');
    expect(p.urlList.every((u: string) => u.startsWith('https://balyqshy.com/'))).toBe(true);
  });

  test('POSTs JSON to api.indexnow.org and logs the status', async () => {
    const { distDir, publicDir, key } = fixture();
    const calls: { url: string; init: RequestInit }[] = [];
    const logs: string[] = [];
    const result = await submit({
      distDir,
      publicDir,
      fetchImpl: (async (url: string, init: RequestInit) => {
        calls.push({ url, init });
        return new Response(null, { status: 202 });
      }) as never,
      log: (s) => logs.push(s),
      warn: (s) => logs.push(`WARN ${s}`),
    });
    expect(result).toMatchObject({ ok: true, status: 202, submitted: 2 });
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe(ENDPOINT);
    expect(ENDPOINT).toBe('https://api.indexnow.org/indexnow');
    expect(calls[0].init.method).toBe('POST');
    expect(JSON.parse(String(calls[0].init.body))).toEqual({
      host: 'balyqshy.com',
      key,
      keyLocation: `https://balyqshy.com/${key}.txt`,
      urlList: ['https://balyqshy.com/', 'https://balyqshy.com/zaprety/?a=1&b=2'],
    });
    expect(logs).toEqual([expect.stringMatching(/^IndexNow: 2 URLs .* HTTP 202/)]);
  });

  test('without a build it reads the live sitemap index', async () => {
    const { publicDir } = fixture();
    const fetched: string[] = [];
    const result = await submit({
      distDir: join(tmp(), 'no-dist'),
      publicDir,
      fetchImpl: (async (url: string) => {
        fetched.push(url);
        if (url.endsWith('sitemap-index.xml')) return new Response(INDEX);
        if (url.endsWith('sitemap-0.xml')) return new Response(SITEMAP);
        return new Response(null, { status: 200 });
      }) as never,
      log: () => {},
      warn: () => {},
    });
    expect(fetched).toEqual(['https://balyqshy.com/sitemap-index.xml', 'https://balyqshy.com/sitemap-0.xml', ENDPOINT]);
    expect(result).toMatchObject({ ok: true, submitted: 2 });
  });

  test('a network error or a refusal is a warning, never an exception', async () => {
    const { distDir, publicDir } = fixture();
    const warnings: string[] = [];
    const failing = await submit({
      distDir,
      publicDir,
      fetchImpl: (async () => {
        throw new TypeError('fetch failed');
      }) as never,
      log: () => {},
      warn: (s) => warnings.push(s),
    });
    expect(failing).toEqual({ ok: false, submitted: 0 });
    const refused = await submit({
      distDir,
      publicDir,
      fetchImpl: (async () => new Response(null, { status: 403 })) as never,
      log: () => {},
      warn: (s) => warnings.push(s),
    });
    expect(refused).toMatchObject({ ok: false, status: 403 });
    expect(warnings[0]).toMatch(/fetch failed/);
    expect(warnings[1]).toMatch(/HTTP 403 \(Forbidden: the key is not valid/);
  });
});
