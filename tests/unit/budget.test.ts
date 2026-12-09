// JS budget (spec §6.8): every built page loads < 30 KB of gzipped JavaScript (Metrika excluded: it is
// external and loads only after consent, like Google Analytics). Reads dist/ after `npm run build`; without a build the
// tests are skipped (CI runs them after the build, see .github/workflows).
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, posix, relative } from 'node:path';
import { gzipSync } from 'node:zlib';
import { describe, expect, test } from 'vitest';

const CLIENT = 'dist/client';
const BUDGET = 30 * 1024;
const built = existsSync(join(CLIENT, 'index.html'));
if (!built) console.warn('budget.test.ts: dist/client/index.html is missing, run `npm run build` first. Skipping.');

function htmlFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...htmlFiles(full));
    else if (name.endsWith('.html')) out.push(full);
  }
  return out;
}

/** Site-relative URLs of the JS a page loads directly: module scripts and modulepreloads. */
function pageScripts(html: string): string[] {
  const urls: string[] = [];
  for (const m of html.matchAll(/<script\b([^>]*)>/g)) {
    const src = /\bsrc="([^"]+)"/.exec(m[1])?.[1];
    if (src) urls.push(src);
  }
  for (const m of html.matchAll(/<link\b([^>]*)>/g)) {
    if (/\brel="modulepreload"/.test(m[1])) urls.push(/\bhref="([^"]+)"/.exec(m[1])![1]);
  }
  return urls;
}

/** Static imports of a built chunk (`import "x"`, `import {a} from "x"`, `export * from "x"`); not import(). */
function staticImports(code: string): string[] {
  const out: string[] = [];
  for (const m of code.matchAll(/(?:^|[;\s}])(?:import|export)\s*(?:[\w*{}\s,$]+from\s*)?["']([^"']+)["']/g)) out.push(m[1]);
  return out;
}

/** Every JS file the page pulls in statically (site-relative URLs). */
function jsClosure(entry: string[]): Set<string> {
  const seen = new Set<string>();
  const queue = [...entry];
  while (queue.length) {
    const url = queue.pop()!;
    if (seen.has(url)) continue;
    if (!url.startsWith('/')) throw new Error(`external or relative script on a page: ${url}`);
    seen.add(url);
    const file = join(CLIENT, url);
    expect(existsSync(file), `script ${url} exists in dist`).toBe(true);
    for (const spec of staticImports(readFileSync(file, 'utf8'))) {
      if (spec.startsWith('.')) queue.push(posix.join(posix.dirname(url), spec));
      else if (spec.startsWith('/')) queue.push(spec);
      else throw new Error(`bare import "${spec}" in ${url}`);
    }
  }
  return seen;
}

const gz = (url: string) => gzipSync(readFileSync(join(CLIENT, url))).length;

describe.skipIf(!built)('built pages (dist/client)', () => {
  const pages = built ? htmlFiles(CLIENT).filter((f) => !relative(CLIENT, f).startsWith('keystatic')) : [];

  test('the closure parser follows static imports only', () => {
    expect(staticImports('import{a as b}from"./x.js";import"./y.js";export*from"./z.js";import("./lazy.js")')).toEqual([
      './x.js',
      './y.js',
      './z.js',
    ]);
  });

  test('JS loaded by each built HTML page < 30 KB gzip (без Метрики)', () => {
    expect(pages.length).toBeGreaterThan(80);
    let max = { page: '', bytes: 0 };
    for (const page of pages) {
      const urls = jsClosure(pageScripts(readFileSync(page, 'utf8')));
      const bytes = [...urls].reduce((sum, u) => sum + gz(u), 0);
      if (bytes > max.bytes) max = { page, bytes };
      expect(bytes, `${page}: ${[...urls].join(', ')}`).toBeLessThan(BUDGET);
    }
    console.info(`largest page JS: ${max.bytes} B gzip (${relative(CLIENT, max.page)})`);
  });

  test('consent script only on pages with the banner (none at all in a build without PUBLIC_YM_ID and PUBLIC_GA_ID)', () => {
    for (const page of pages) {
      const html = readFileSync(page, 'utf8');
      const consentJs = [...jsClosure(pageScripts(html))].filter((u) => readFileSync(join(CLIENT, u), 'utf8').includes('balyqshy:consent'));
      if (html.includes('data-consent-banner')) expect(consentJs.length, page).toBeGreaterThan(0);
      else expect(consentJs, page).toEqual([]);
    }
  });

  test('no page loads React or Keystatic', () => {
    for (const page of pages) {
      for (const url of jsClosure(pageScripts(readFileSync(page, 'utf8')))) {
        expect(url, page).not.toMatch(/react|keystatic/i);
        const code = readFileSync(join(CLIENT, url), 'utf8');
        expect(code, `${page} → ${url}`).not.toMatch(/react\.(transitional\.)?element|__SECRET_INTERNALS|@keystatic/);
      }
    }
  });
});
