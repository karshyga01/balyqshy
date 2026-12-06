// Runs in .github/workflows/deploy.yml right before `wrangler deploy`: refuses to deploy a test build.
// Usage: node scripts/deploy-guard.mjs [distDir]   (exit code 1 and a Russian message when not deployable)
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TEST_BUILD_MARKER } from '../src/integrations/test-build-marker.mjs';

/**
 * Reasons why `distDir` must not be deployed (empty array = OK).
 * @param {{ env: Record<string, string | undefined>, distDir: string }} opts
 * @returns {string[]}
 */
export function deployProblems({ env, distDir }) {
  const problems = [];
  for (const name of ['BALYQSHY_TEST', 'BALYQSHY_MET_FIXTURE']) {
    if (env[name]) {
      problems.push(`Задана переменная ${name}=${env[name]}: это настройка тестовой сборки, её нельзя использовать при деплое.`);
    }
  }
  if (!existsSync(join(distDir, 'client', 'index.html'))) {
    problems.push(`Нет сборки сайта: не найден ${join(distDir, 'client', 'index.html')}. Сначала выполните npm run build.`);
  } else if (existsSync(join(distDir, TEST_BUILD_MARKER))) {
    problems.push(
      `В ${distDir} лежит тестовая сборка (файл ${TEST_BUILD_MARKER}): в ней ненастоящие данные запретов и прогноза. ` +
        'Пересоберите сайт без BALYQSHY_TEST и BALYQSHY_MET_FIXTURE.',
    );
  }
  return problems;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const distDir = resolve(process.argv[2] ?? 'dist');
  const problems = deployProblems({ env: process.env, distDir });
  if (problems.length) {
    for (const p of problems) console.error(`Деплой остановлен: ${p}`);
    process.exit(1);
  }
  console.log(`deploy-guard: ${distDir} is a real build, OK to deploy.`);
}
