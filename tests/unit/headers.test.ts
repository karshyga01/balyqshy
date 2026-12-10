// Security headers (spec §6.9): public/_headers serves static files, including the prerendered 404 page
// the Worker returns for unknown URLs (checked on a real response in tests/e2e/seo.spec.ts);
// src/middleware.ts sets the same headers on responses the Worker renders (/keystatic, /api/keystatic),
// because Cloudflare does not apply _headers to those.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import {
  ADMIN_CSP,
  PUBLIC_CSP,
  SECURITY_HEADERS,
  isAdminPath,
  securityHeadersFor,
  withScriptHashes,
} from '../../src/lib/security/headers';

/** `_headers` → [{ pattern, headers: [name, value][] }] in file order. */
function parseHeadersFile(text: string): { pattern: string; headers: [string, string][] }[] {
  const rules: { pattern: string; headers: [string, string][] }[] = [];
  for (const raw of text.split('\n')) {
    if (!raw.trim() || raw.trim().startsWith('#')) continue;
    if (!/^\s/.test(raw)) {
      rules.push({ pattern: raw.trim(), headers: [] });
      continue;
    }
    const line = raw.trim();
    const rule = rules.at(-1);
    if (!rule) throw new Error(`header line before any URL pattern: ${line}`);
    if (line.startsWith('!')) {
      rule.headers.push([line.slice(1).trim().toLowerCase(), '!detach']);
      continue;
    }
    const i = line.indexOf(':');
    rule.headers.push([line.slice(0, i).trim().toLowerCase(), line.slice(i + 1).trim()]);
  }
  return rules;
}

/** CSP string → directive → sources. */
function parseCsp(csp: string): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const part of csp.split(';')) {
    const [name, ...values] = part.trim().split(/\s+/);
    if (!name) continue;
    expect(map.has(name), `duplicate directive ${name}`).toBe(false);
    map.set(name, values);
  }
  return map;
}

const file = readFileSync('public/_headers', 'utf8');
const rules = parseHeadersFile(file);
const all = rules.find((r) => r.pattern === '/*');
const header = (name: string) => all?.headers.filter(([n]) => n === name).map(([, v]) => v) ?? [];

/**
 * Third-party sources beyond the brief and Metrika, by directive: Cloudflare Web Analytics (its beacon is
 * injected by Cloudflare's edge; reports go to /cdn-cgi/rum on 'self' or to cloudflareinsights.com) and
 * Google Analytics 4 without Ads features (Google's CSP guide; *.analytics.google.com for Google Signals).
 */
const THIRD_PARTY: Record<string, string[]> = {
  'script-src': ['https://static.cloudflareinsights.com', 'https://www.googletagmanager.com'],
  // i.ytimg.com: thumbnails of the {% video %} cards (images only, no YouTube player or script).
  'img-src': ['https://www.googletagmanager.com', 'https://*.google-analytics.com', 'https://i.ytimg.com'],
  'connect-src': [
    'https://cloudflareinsights.com',
    'https://www.googletagmanager.com',
    'https://*.google-analytics.com',
    'https://*.analytics.google.com',
    'https://*.google.com',
  ],
};

describe('public/_headers', () => {
  test('has a /* rule and only LF line endings, lines under the 2000-char Cloudflare limit', () => {
    expect(all).toBeDefined();
    expect(file.includes('\r')).toBe(false);
    for (const line of file.split('\n')) expect(line.length).toBeLessThan(2000);
  });

  test('CSP has no unsafe-eval and no script unsafe-inline', () => {
    expect(file).not.toContain('unsafe-eval');
    const csp = header('content-security-policy');
    expect(csp).toHaveLength(1);
    const d = parseCsp(csp[0]);
    expect(d.get('script-src')).toBeDefined();
    expect(d.get('script-src')).not.toContain("'unsafe-inline'");
    expect(d.get('default-src')).toEqual(["'self'"]);
  });

  test('CSP keeps every source of the brief (plus only Metrika, Google Analytics and Cloudflare beacon hosts), minus the admin-only GitHub API', () => {
    const d = parseCsp(header('content-security-policy')[0]);
    // Narrowed on purpose (final review, M-5): api.github.com is for the Keystatic admin only (ADMIN_CSP);
    // public pages never call it, so it is left out of the public policy.
    const ADMIN_ONLY = ['https://api.github.com'];
    expect(d.get('connect-src')).not.toContain('https://api.github.com');
    const brief = parseCsp(
      "default-src 'self'; script-src 'self' https://mc.yandex.ru https://yastatic.net; img-src 'self' data: https://mc.yandex.ru; connect-src 'self' https://mc.yandex.ru https://api.github.com; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'self'",
    );
    for (const [name, sources] of brief) {
      if (name === 'frame-ancestors') continue; // Metrika's map overlays need its own hosts (see headers.ts).
      for (const s of sources) if (!ADMIN_ONLY.includes(s)) expect(d.get(name), `${name} ${s}`).toContain(s);
    }
    for (const [name, sources] of d) {
      for (const s of sources) {
        const known = brief.get(name)?.includes(s);
        const metrika = /^(https|wss):\/\/(mc\.yandex\.(ru|kz|com)|mc\.webvisor\.(org|com)|metri[kc]a\.yandex\.(ru|kz|com))$/.test(s);
        const other = (THIRD_PARTY[name] ?? []).includes(s);
        expect(known || metrika || other, `${name} ${s} is neither in the brief nor a Metrika, GA, Cloudflare or YouTube thumbnail host`).toBe(true);
      }
    }
    // YouTube is allowed for thumbnails only: no player frames, no scripts.
    expect(file).not.toMatch(/youtube\.com|youtube-nocookie\.com/);
    for (const name of ['script-src', 'frame-src', 'connect-src']) expect(d.get(name), name).not.toContain('https://i.ytimg.com');
    expect(d.get('frame-ancestors')).not.toContain('*');
    expect(d.get('frame-ancestors')).not.toContain("'self'");
  });

  test('CSP allows the Cloudflare Web Analytics beacon and Google Analytics 4 (and nothing for ads)', () => {
    const d = parseCsp(header('content-security-policy')[0]);
    for (const [name, sources] of Object.entries(THIRD_PARTY)) {
      for (const s of sources) expect(d.get(name), `${name} ${s}`).toContain(s);
    }
    // The beacon reports to /cdn-cgi/rum of this site when Cloudflare injects it automatically.
    expect(d.get('connect-src')).toContain("'self'");
    expect(file).not.toMatch(/doubleclick|googlesyndication|googleadservices/);
  });

  test('HSTS present', () => {
    expect(header('strict-transport-security')).toEqual(['max-age=31536000; includeSubDomains; preload']);
  });

  test('other security headers of the brief', () => {
    expect(header('x-content-type-options')).toEqual(['nosniff']);
    expect(header('referrer-policy')).toEqual(['strict-origin-when-cross-origin']);
    expect(header('permissions-policy')).toEqual(['geolocation=(), camera=(), microphone=()']);
  });

  test('no Cache-Control on /* (the adapter adds immutable caching for /_astro/* only when none matches)', () => {
    expect(header('cache-control')).toEqual([]);
  });

  test('equals the headers the Worker middleware sets (one source of truth)', () => {
    const fromFile = Object.fromEntries(all!.headers);
    expect(fromFile).toEqual(Object.fromEntries(Object.entries(SECURITY_HEADERS).map(([k, v]) => [k.toLowerCase(), v])));
    expect(fromFile['content-security-policy']).toBe(PUBLIC_CSP);
  });

  test('every rule after /* that sets a CSP first detaches the inherited one (no double CSP)', () => {
    for (const r of rules.slice(rules.indexOf(all!) + 1)) {
      const names = r.headers.map(([n]) => n);
      const set = names.indexOf('content-security-policy');
      if (set === -1) continue;
      expect(r.headers.findIndex(([n, v]) => n === 'content-security-policy' && v === '!detach'), r.pattern).toBe(0);
    }
  });
});

describe('Worker responses (middleware)', () => {
  test('admin paths', () => {
    expect(isAdminPath('/keystatic')).toBe(true);
    expect(isAdminPath('/keystatic/collection/bans')).toBe(true);
    expect(isAdminPath('/api/keystatic/github/login')).toBe(true);
    expect(isAdminPath('/keystaticx')).toBe(false);
    expect(isAdminPath('/zaprety/')).toBe(false);
    expect(isAdminPath('/kk/keystatic')).toBe(false);
  });

  test('public paths get exactly the public headers', () => {
    expect(securityHeadersFor('/nope/')).toEqual(SECURITY_HEADERS);
  });

  test('admin gets one looser CSP: GitHub avatars, no unsafe-eval, still no script unsafe-inline', () => {
    const h = securityHeadersFor('/keystatic/');
    expect(h['Content-Security-Policy']).toBe(ADMIN_CSP);
    expect(h['Strict-Transport-Security']).toBe(SECURITY_HEADERS['Strict-Transport-Security']);
    const d = parseCsp(ADMIN_CSP);
    expect(d.get('img-src')).toContain('https://avatars.githubusercontent.com');
    // Thumbnail in the preview of the «Видео» block.
    expect(d.get('img-src')).toContain('https://i.ytimg.com');
    expect(d.get('connect-src')).toContain('https://api.github.com');
    expect(ADMIN_CSP).not.toContain('unsafe-eval');
    expect(d.get('script-src')).not.toContain("'unsafe-inline'");
    expect(d.get('frame-ancestors')).toEqual(["'none'"]);
  });

  test("admin allows Cloudflare's injected Web Analytics beacon, exactly as the public CSP does, and nothing else extra", () => {
    const d = parseCsp(ADMIN_CSP);
    const pub = parseCsp(PUBLIC_CSP);
    // Cloudflare injects the beacon into every HTML response, the admin's too; it reports to /cdn-cgi/rum ('self').
    expect(d.get('script-src')).toEqual(["'self'", 'https://static.cloudflareinsights.com']);
    expect(d.get('connect-src')).toEqual(["'self'", 'https://api.github.com', 'https://cloudflareinsights.com']);
    expect(pub.get('script-src')).toContain('https://static.cloudflareinsights.com');
    expect(pub.get('connect-src')).toContain('https://cloudflareinsights.com');
    // Still no analytics that need consent in the admin.
    expect(ADMIN_CSP).not.toContain('yandex');
    expect(ADMIN_CSP).not.toContain('googletagmanager');
  });

  test('inline scripts of an admin page are allowed by their SHA-256 hash only', async () => {
    const html =
      '<script type="module" src="/_astro/a.js"></script><script>console.log(1)</script>' +
      '<script type="application/json">{"a":1}</script><script type="module">import "/x.js";</script>';
    const csp = await withScriptHashes(ADMIN_CSP, html);
    const scriptSrc = parseCsp(csp).get('script-src')!;
    // sha256("console.log(1)") and sha256('import "/x.js";'); the JSON block is data, not a script.
    expect(scriptSrc).toContain("'sha256-CihokcEcBW4atb/CW/XWsvWwbTjqwQlE9nj9ii5ww5M='");
    expect(scriptSrc.filter((s) => s.startsWith("'sha256-"))).toHaveLength(2);
    expect(scriptSrc).not.toContain("'unsafe-inline'");
    expect(await withScriptHashes(ADMIN_CSP, '<p>no scripts</p>')).toBe(ADMIN_CSP);
  });
});
