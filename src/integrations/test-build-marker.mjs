// Test builds (BALYQSHY_TEST=1: fixture ban records with fake «verified» data; BALYQSHY_MET_FIXTURE=1:
// a fake forecast) leave a marker file in dist/. scripts/deploy-guard.mjs refuses to deploy a dist/
// that has it, so a fixture build can never reach the live site by accident. A real build removes it.
import { rm, writeFile } from 'node:fs/promises';

/** File name of the marker, in the build output root (dist/), outside the uploaded dist/client. */
export const TEST_BUILD_MARKER = 'BALYQSHY-TEST-BUILD-DO-NOT-DEPLOY';

/** @param {Record<string, string | undefined>} env */
export function isTestBuild(env) {
  return env.BALYQSHY_TEST === '1' || env.BALYQSHY_MET_FIXTURE === '1';
}

/**
 * @param {Record<string, string | undefined>} env
 * @returns {import('astro').AstroIntegration}
 */
export function testBuildMarker(env = process.env) {
  /** @type {URL | undefined} */
  let marker;
  return {
    name: 'balyqshy:test-build-marker',
    hooks: {
      'astro:config:done': ({ config }) => {
        marker = new URL(TEST_BUILD_MARKER, config.outDir);
      },
      'astro:build:start': async () => {
        if (marker) await rm(marker, { force: true });
      },
      'astro:build:done': async ({ logger }) => {
        if (!marker || !isTestBuild(env)) return;
        await writeFile(
          marker,
          'Тестовая сборка (BALYQSHY_TEST / BALYQSHY_MET_FIXTURE): данные запретов и прогноза ненастоящие.\n' +
            'Её нельзя выкладывать на сайт: scripts/deploy-guard.mjs остановит деплой.\n',
        );
        logger.warn(`test build: wrote dist/${TEST_BUILD_MARKER}; this build cannot be deployed`);
      },
    },
  };
}
