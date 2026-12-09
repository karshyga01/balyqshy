// Build-time settings from the environment: the Keystatic repo, the Yandex Metrika counter id, the Google
// Analytics measurement id and the search-engine verification codes.
// Unset → the dev/CI behaviour; set but malformed → the build fails with a Russian message.
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, test } from 'vitest';
import SiteVerification from '../../src/components/SiteVerification.astro';
import {
  FAKE_GA_ID,
  FAKE_YM_ID,
  parseKeystaticRepo,
  resolveGaId,
  resolveSiteVerification,
  resolveYmId,
} from '../../src/lib/build-env';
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

describe('PUBLIC_GA_ID', () => {
  test('a G-… measurement id is used as is (lower case is upper-cased)', () => {
    expect(resolveGaId('G-AB12CD34EF', false)).toBe('G-AB12CD34EF');
    expect(resolveGaId(' g-ab12cd34ef ', true)).toBe('G-AB12CD34EF');
  });

  test('unset → no Google Analytics; in a test build a fake id so e2e can exercise it', () => {
    expect(resolveGaId(undefined, false)).toBe('');
    expect(resolveGaId('  ', false)).toBe('');
    expect(resolveGaId(undefined, true)).toBe(FAKE_GA_ID);
    expect(resolveGaId(FAKE_GA_ID, false)).toBe(FAKE_GA_ID);
  });

  test('set but malformed → clear Russian error', () => {
    for (const v of ['UA-12345678-1', 'GTM-ABC123', '1234567890', 'G-', 'G-AB 12', 'G-AB12CD34EF"', 'G-AB12CD34EF;alert(1)']) {
      expect(() => resolveGaId(v, false), v).toThrow(/PUBLIC_GA_ID.*G-AB12CD34EF/s);
    }
  });
});

describe('PUBLIC_GSC_VERIFICATION and PUBLIC_BING_VERIFICATION', () => {
  test('a code is used as is; unset → no tag', () => {
    expect(resolveSiteVerification('PUBLIC_GSC_VERIFICATION', ' aBc-123_XyZ ')).toBe('aBc-123_XyZ');
    expect(resolveSiteVerification('PUBLIC_BING_VERIFICATION', '0123456789ABCDEF0123456789ABCDEF')).toBe('0123456789ABCDEF0123456789ABCDEF');
    expect(resolveSiteVerification('PUBLIC_GSC_VERIFICATION', undefined)).toBe('');
    expect(resolveSiteVerification('PUBLIC_BING_VERIFICATION', '')).toBe('');
  });

  test('the whole meta tag pasted by mistake → its content', () => {
    expect(resolveSiteVerification('PUBLIC_GSC_VERIFICATION', '<meta name="google-site-verification" content="abc_DEF-123" />')).toBe(
      'abc_DEF-123',
    );
    expect(resolveSiteVerification('PUBLIC_BING_VERIFICATION', "<meta name='msvalidate.01' content='ABCDEF' />")).toBe('ABCDEF');
  });

  test('spaces, quotes or angle brackets → clear Russian error naming the variable', () => {
    for (const v of ['abc def', 'abc"def', "abc'def", 'abc<script>', 'x'.repeat(201)]) {
      expect(() => resolveSiteVerification('PUBLIC_GSC_VERIFICATION', v), v).toThrow(/PUBLIC_GSC_VERIFICATION.*код подтверждения/s);
      expect(() => resolveSiteVerification('PUBLIC_BING_VERIFICATION', v), v).toThrow(/PUBLIC_BING_VERIFICATION/);
    }
  });

  test('meta tags in the head: only for the codes that are set', async () => {
    const container = await AstroContainer.create();
    const render = (props: { google: string; bing: string }) => container.renderToString(SiteVerification, { props });
    const both = await render({ google: 'g-code_1', bing: 'B1NG' });
    expect(both).toContain('<meta name="google-site-verification" content="g-code_1">');
    expect(both).toContain('<meta name="msvalidate.01" content="B1NG">');
    expect(await render({ google: '', bing: 'B1NG' })).not.toContain('google-site-verification');
    expect((await render({ google: '', bing: '' })).trim()).toBe('');
  });
});

test('contact e-mail lives in one constant and is not invented', () => {
  expect(CONTACT_EMAIL === null || /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(CONTACT_EMAIL)).toBe(true);
});
