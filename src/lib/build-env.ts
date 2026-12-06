// Build-time settings read from the environment (GitHub repository variables in the deploy workflow,
// see docs/OPERATIONS.md). Unset means "not configured yet" and the build keeps working; a value that
// is set but malformed fails the build with a message the owner can act on.

/** Placeholder owner when PUBLIC_KEYSTATIC_REPO is unset. It contains "_", so it is never a real GitHub user. */
const REPO_PLACEHOLDER = { owner: 'PUBLIC_KEYSTATIC_REPO_not_set', name: 'balyqshy' } as const;

/**
 * Keystatic's GitHub repo, "owner/name" (PUBLIC_KEYSTATIC_REPO).
 * - unset or empty → placeholder (dev, CI, builds before the owner set the variable);
 * - set but not "owner/name" (a full URL, no slash, ".git") → throws.
 */
export function parseKeystaticRepo(value: string | undefined): { owner: string; name: string } {
  const v = value?.trim() ?? '';
  if (!v) return { ...REPO_PLACEHOLDER };
  // GitHub user names: letters, digits, single hyphens; repo names: letters, digits, ".", "_", "-".
  const m = /^([A-Za-z0-9](?:[A-Za-z0-9-]{0,38}))\/([A-Za-z0-9._-]{1,100})$/.exec(v);
  if (!m || m[2].endsWith('.git') || m[2] === '.' || m[2] === '..') {
    throw new Error(
      `Переменная PUBLIC_KEYSTATIC_REPO задана неверно: «${v}». ` +
        'Нужен вид «владелец/репозиторий», например «ivan-ivanov/balyqshy», без https://github.com/ и без .git. ' +
        'Исправьте её в GitHub: Settings → Secrets and variables → Actions → Variables (см. docs/OPERATIONS.md).',
    );
  }
  return { owner: m[1], name: m[2] };
}

/** Counter id used by test builds (BALYQSHY_TEST=1) so e2e can exercise the consent banner; never deployed. */
export const FAKE_YM_ID = '10000001';

/**
 * Yandex Metrika counter id (PUBLIC_YM_ID): digits only.
 * - unset or empty → '' (no banner, no Metrika), or FAKE_YM_ID in a test build;
 * - set but not a number → throws.
 */
export function resolveYmId(value: string | undefined, testBuild: boolean): string {
  const v = value?.trim() ?? '';
  if (!v) return testBuild ? FAKE_YM_ID : '';
  if (!/^\d{5,12}$/.test(v)) {
    throw new Error(
      `Переменная PUBLIC_YM_ID задана неверно: «${v}». Нужен только номер счётчика Яндекс Метрики — ` +
        'цифры из адреса metrika.yandex.ru/dashboard?id=… , например «98765432». ' +
        'Исправьте её в GitHub: Settings → Secrets and variables → Actions → Variables (см. docs/OPERATIONS.md).',
    );
  }
  return v;
}
