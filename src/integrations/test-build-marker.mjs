// Test builds (BALYQSHY_TEST=1: fixture ban records with fake «verified» data; BALYQSHY_MET_FIXTURE=1:
// a fake forecast) leave a marker file in dist/. scripts/deploy-guard.mjs refuses to deploy a dist/
// that has it, so a fixture build can never reach the live site by accident. A real build removes it.
// The marker is written as early as possible: Astro empties dist/ after astro:build:start, so the first
// hook after that is astro:build:setup. A test build that fails half-way therefore still leaves it.
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';

/** File name of the marker, in the build output root (dist/), outside the uploaded dist/client. */
export const TEST_BUILD_MARKER = 'BALYQSHY-TEST-BUILD-DO-NOT-DEPLOY';

/**
 * File in Astro's cache dir (node_modules/.astro) that remembers whether the last build was a test or a
 * real one. The cached content store (data-store.json) of one kind must not feed the other: after a switch
 * it held entries from the other data set («multiple entries with the same slug» warnings).
 */
export const BUILD_MODE_FILE = 'balyqshy-build-mode';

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
  /** Writes the marker in a test build; returns whether it did. */
  async function writeMarker() {
    if (!marker || !isTestBuild(env)) return false;
    await mkdir(new URL('./', marker), { recursive: true });
    await writeFile(
      marker,
      'Тестовая сборка (BALYQSHY_TEST / BALYQSHY_MET_FIXTURE): данные запретов и прогноза ненастоящие.\n' +
        'Её нельзя выкладывать на сайт: scripts/deploy-guard.mjs остановит деплой.\n',
    );
    return true;
  }
  return {
    name: 'balyqshy:test-build-marker',
    hooks: {
      // Before the content layer loads: drop the cached content store when the build kind changed.
      'astro:config:setup': async ({ config, command, logger }) => {
        if (command !== 'build') return;
        const modeFile = new URL(BUILD_MODE_FILE, config.cacheDir);
        const mode = isTestBuild(env) ? 'test' : 'real';
        const previous = await readFile(modeFile, 'utf8').catch(() => null);
        if (previous !== mode) {
          await rm(new URL('data-store.json', config.cacheDir), { force: true });
          if (previous) logger.info(`${previous} → ${mode} build: cleared the cached content store`);
        }
        await mkdir(config.cacheDir, { recursive: true });
        await writeFile(modeFile, mode);
      },
      'astro:config:done': ({ config }) => {
        marker = new URL(TEST_BUILD_MARKER, config.outDir);
      },
      'astro:build:start': async () => {
        if (marker) await rm(marker, { force: true });
      },
      // Runs once per Vite environment; writing the same file again is harmless.
      'astro:build:setup': async () => {
        await writeMarker();
      },
      'astro:build:done': async ({ logger }) => {
        if (await writeMarker()) logger.warn(`test build: wrote dist/${TEST_BUILD_MARKER}; this build cannot be deployed`);
      },
    },
  };
}
