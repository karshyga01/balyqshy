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

/** Measurement id used by test builds (BALYQSHY_TEST=1) so e2e can exercise Google Analytics; never deployed. */
export const FAKE_GA_ID = 'G-TEST000001';

/**
 * Google Analytics 4 measurement id (PUBLIC_GA_ID): «G-» and letters/digits, e.g. G-AB12CD34EF.
 * - unset or empty → '' (no Google Analytics), or FAKE_GA_ID in a test build;
 * - lower case is accepted and upper-cased (ids are shown in capitals in Google Analytics);
 * - anything else (a «UA-…» Universal Analytics id, a GTM-… container, a stream number) → throws.
 */
export function resolveGaId(value: string | undefined, testBuild: boolean): string {
  const v = value?.trim() ?? '';
  if (!v) return testBuild ? FAKE_GA_ID : '';
  if (!/^G-[A-Z0-9]{4,16}$/i.test(v)) {
    throw new Error(
      `Переменная PUBLIC_GA_ID задана неверно: «${v}». Нужен идентификатор потока данных Google Analytics 4 ` +
        'вида «G-AB12CD34EF» (Google Analytics → Администратор → Потоки данных → Идентификатор потока данных). ' +
        'Исправьте её в GitHub: Settings → Secrets and variables → Actions → Variables (см. docs/OPERATIONS.md).',
    );
  }
  return v.toUpperCase();
}

/**
 * Search-engine site-verification code for a <meta> tag: PUBLIC_GSC_VERIFICATION (Google Search Console,
 * google-site-verification) or PUBLIC_BING_VERIFICATION (Bing Webmaster Tools, msvalidate.01).
 * - unset or empty → '' (no meta tag);
 * - the whole tag pasted by mistake (<meta name="…" content="CODE" />) → CODE;
 * - otherwise one token without spaces, quotes or angle brackets, at most 200 characters, else throws.
 */
export function resolveSiteVerification(name: 'PUBLIC_GSC_VERIFICATION' | 'PUBLIC_BING_VERIFICATION', value: string | undefined): string {
  let v = value?.trim() ?? '';
  const fromTag = /\bcontent\s*=\s*["']([^"']*)["']/i.exec(v);
  if (fromTag) v = fromTag[1].trim();
  if (!v) return '';
  if (!/^[^\s"'<>&]{1,200}$/.test(v)) {
    throw new Error(
      `Переменная ${name} задана неверно: «${v}». Нужен только код подтверждения — значение content из мета-тега ` +
        '(без пробелов и кавычек), например «AbC123xYz…». ' +
        'Исправьте её в GitHub: Settings → Secrets and variables → Actions → Variables (см. docs/OPERATIONS.md).',
    );
  }
  return v;
}
