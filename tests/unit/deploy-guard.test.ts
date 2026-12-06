// A fixture build (fake «verified» bans, fake forecast) must never be deployed: test builds leave a
// marker file in dist/, and the deploy workflow runs scripts/deploy-guard.mjs right before wrangler.
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, describe, expect, test } from 'vitest';
import { deployProblems } from '../../scripts/deploy-guard.mjs';
import { TEST_BUILD_MARKER, isTestBuild, testBuildMarker } from '../../src/integrations/test-build-marker.mjs';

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

  async function runBuild(env: Record<string, string>, root: string) {
    const integration = testBuildMarker(env);
    const outDir = pathToFileURL(`${root}/`);
    const logger = { info() {}, warn() {} };
    const hooks = integration.hooks as Record<string, (arg: unknown) => Promise<void> | void>;
    await hooks['astro:config:done']({ config: { outDir }, logger });
    await hooks['astro:build:start']({ logger });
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
});
