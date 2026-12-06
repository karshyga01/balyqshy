// A fixture build (fake «verified» bans, fake forecast) must never be deployed: test builds leave a
// marker file in dist/, and the deploy workflow runs scripts/deploy-guard.mjs right before wrangler.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, describe, expect, test } from 'vitest';
import { deployProblems } from '../../scripts/deploy-guard.mjs';
import { BUILD_MODE_FILE, TEST_BUILD_MARKER, isTestBuild, testBuildMarker } from '../../src/integrations/test-build-marker.mjs';

const dirs: string[] = [];
function dist(withMarker: boolean): string {
  const root = mkdtempSync(join(tmpdir(), 'balyqshy-dist-'));
  dirs.push(root);
  mkdirSync(join(root, 'client'), { recursive: true });
  writeFileSync(join(root, 'client', 'index.html'), '<!doctype html>');
  if (withMarker) writeFileSync(join(root, TEST_BUILD_MARKER), 'test');
  return root;
}
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('deploy guard', () => {
  test('a clean real build may be deployed', () => {
    expect(deployProblems({ env: {}, distDir: dist(false) })).toEqual([]);
    expect(deployProblems({ env: { BALYQSHY_TEST: '', BALYQSHY_MET_FIXTURE: '' }, distDir: dist(false) })).toEqual([]);
  });

  test('test variables in the environment block the deploy (any non-empty value)', () => {
    expect(deployProblems({ env: { BALYQSHY_TEST: '0' }, distDir: dist(false) })).toHaveLength(1);
    expect(deployProblems({ env: { BALYQSHY_TEST: '1' }, distDir: dist(false) }).join('\n')).toMatch(/BALYQSHY_TEST/);
    expect(deployProblems({ env: { BALYQSHY_MET_FIXTURE: '1' }, distDir: dist(false) }).join('\n')).toMatch(/BALYQSHY_MET_FIXTURE/);
  });

  test('a test-build marker in dist/ blocks the deploy', () => {
    const problems = deployProblems({ env: {}, distDir: dist(true) });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/тестов/);
  });

  test('no build at all blocks the deploy', () => {
    const root = mkdtempSync(join(tmpdir(), 'balyqshy-empty-'));
    dirs.push(root);
    expect(deployProblems({ env: {}, distDir: root }).join('\n')).toMatch(/сборк/);
  });
});

describe('test-build marker integration', () => {
  test('test mode is BALYQSHY_TEST=1 or BALYQSHY_MET_FIXTURE=1', () => {
    expect(isTestBuild({})).toBe(false);
    expect(isTestBuild({ BALYQSHY_TEST: '0' })).toBe(false);
    expect(isTestBuild({ BALYQSHY_TEST: '1' })).toBe(true);
    expect(isTestBuild({ BALYQSHY_MET_FIXTURE: '1' })).toBe(true);
  });

  async function runBuild(env: Record<string, string>, root: string, failed = false) {
    const integration = testBuildMarker(env);
    const outDir = pathToFileURL(`${root}/`);
    const logger = { info() {}, warn() {} };
    const hooks = integration.hooks as Record<string, (arg: unknown) => Promise<void> | void>;
    await hooks['astro:config:done']({ config: { outDir }, logger });
    await hooks['astro:build:start']({ logger });
    rmSync(root, { recursive: true, force: true }); // Astro empties outDir after build:start
    await hooks['astro:build:setup']({ logger });
    if (failed) return;
    mkdirSync(join(root, 'client'), { recursive: true }); // the pages the build writes
    writeFileSync(join(root, 'client', 'index.html'), '<!doctype html>');
    await hooks['astro:build:done']({ logger });
  }

  test('a test build writes the marker; the next real build removes it', async () => {
    const root = dist(false);
    await runBuild({ BALYQSHY_TEST: '1' }, root);
    expect(existsSync(join(root, TEST_BUILD_MARKER))).toBe(true);
    expect(deployProblems({ env: {}, distDir: root })).toHaveLength(1);
    await runBuild({}, root);
    expect(existsSync(join(root, TEST_BUILD_MARKER))).toBe(false);
    expect(deployProblems({ env: {}, distDir: root })).toEqual([]);
  });

  test('a test build that fails half-way still leaves the marker (written at build:setup)', async () => {
    const root = dist(false);
    await runBuild({ BALYQSHY_MET_FIXTURE: '1' }, root, true);
    mkdirSync(join(root, 'client'), { recursive: true });
    writeFileSync(join(root, 'client', 'index.html'), '<!doctype html>');
    expect(existsSync(join(root, TEST_BUILD_MARKER))).toBe(true);
    expect(deployProblems({ env: {}, distDir: root }).join(' ')).toMatch(/тестовая сборка/);
  });
});

describe('content cache between fixture and real builds', () => {
  async function configSetup(env: Record<string, string>, cacheDir: string, command = 'build') {
    const hooks = testBuildMarker(env).hooks as Record<string, (arg: unknown) => Promise<void> | void>;
    await hooks['astro:config:setup']({ config: { cacheDir: pathToFileURL(`${cacheDir}/`) }, command, logger: { info() {} } });
  }
  function cache(mode?: string): string {
    const dir = mkdtempSync(join(tmpdir(), 'balyqshy-cache-'));
    dirs.push(dir);
    writeFileSync(join(dir, 'data-store.json'), '{}');
    if (mode) writeFileSync(join(dir, BUILD_MODE_FILE), mode);
    return dir;
  }

  test('switching between a fixture and a real build drops the cached content store', async () => {
    const dir = cache('test');
    await configSetup({}, dir);
    expect(existsSync(join(dir, 'data-store.json'))).toBe(false);
    expect(readFileSync(join(dir, BUILD_MODE_FILE), 'utf8')).toBe('real');

    writeFileSync(join(dir, 'data-store.json'), '{}');
    await configSetup({ BALYQSHY_TEST: '1' }, dir);
    expect(existsSync(join(dir, 'data-store.json'))).toBe(false);
    expect(readFileSync(join(dir, BUILD_MODE_FILE), 'utf8')).toBe('test');
  });

  test('the same mode keeps the cache; an unknown previous mode drops it; dev is left alone', async () => {
    const same = cache('real');
    await configSetup({}, same);
    expect(existsSync(join(same, 'data-store.json'))).toBe(true);

    const unknown = cache();
    await configSetup({}, unknown);
    expect(existsSync(join(unknown, 'data-store.json'))).toBe(false);

    const dev = cache('test');
    await configSetup({}, dev, 'dev');
    expect(existsSync(join(dev, 'data-store.json'))).toBe(true);
  });
});
