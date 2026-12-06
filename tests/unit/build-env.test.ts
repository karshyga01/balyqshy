// Build-time settings from the environment: the Keystatic repo and the Yandex Metrika counter id.
// Unset → the dev/CI behaviour; set but malformed → the build fails with a Russian message.
import { describe, expect, test } from 'vitest';
import { FAKE_YM_ID, parseKeystaticRepo, resolveYmId } from '../../src/lib/build-env';
import { CONTACT_EMAIL } from '../../src/lib/site';

describe('PUBLIC_KEYSTATIC_REPO', () => {
  test('owner/name', () => {
    expect(parseKeystaticRepo('ivan-ivanov/balyqshy')).toEqual({ owner: 'ivan-ivanov', name: 'balyqshy' });
    expect(parseKeystaticRepo('  Owner2/balyqshy.site  ')).toEqual({ owner: 'Owner2', name: 'balyqshy.site' });
  });

  test('unset or empty → placeholder that cannot be a GitHub user (dev and CI builds)', () => {
    for (const v of [undefined, '', '   ']) {
      expect(parseKeystaticRepo(v)).toEqual({ owner: 'PUBLIC_KEYSTATIC_REPO_not_set', name: 'balyqshy' });
    }
  });

  test('set but malformed → clear Russian error', () => {
    for (const v of [
      'https://github.com/ivan/balyqshy',
      'github.com/ivan/balyqshy',
      'ivan',
      'ivan/balyqshy/',
      'ivan/',
      '/balyqshy',
      'ivan balyqshy',
      'ivan_x/balyqshy',
      'ivan/balyqshy.git',
    ]) {
      expect(() => parseKeystaticRepo(v), v).toThrow(/PUBLIC_KEYSTATIC_REPO.*«владелец\/репозиторий»/s);
    }
  });
});

describe('PUBLIC_YM_ID', () => {
  test('a numeric counter id is used as is', () => {
    expect(resolveYmId('12345678', false)).toBe('12345678');
    expect(resolveYmId(' 98765432 ', true)).toBe('98765432');
  });

  test('unset → no Metrika at all; in a test build a fake id so e2e can exercise the banner', () => {
    expect(resolveYmId(undefined, false)).toBe('');
    expect(resolveYmId('', false)).toBe('');
    expect(resolveYmId(undefined, true)).toBe(FAKE_YM_ID);
    expect(FAKE_YM_ID).toMatch(/^\d+$/);
  });

  test('set but malformed → clear Russian error', () => {
    for (const v of ['abc', '1234', 'ym-12345678', '12345678;alert(1)', 'https://metrika.yandex.ru/dashboard?id=1']) {
      expect(() => resolveYmId(v, false), v).toThrow(/PUBLIC_YM_ID.*номер счётчика/s);
    }
  });
});

test('contact e-mail lives in one constant and is not invented', () => {
  expect(CONTACT_EMAIL === null || /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(CONTACT_EMAIL)).toBe(true);
});
