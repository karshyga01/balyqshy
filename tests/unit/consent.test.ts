// Analytics consent (spec §6.10): Yandex Metrika loads only after «Принять»; the choice lives in
// localStorage['balyqshy:consent'] ('yes' | 'no'); storage errors never break the page.
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, test } from 'vitest';
import ConsentBanner from '../../src/components/consent/ConsentBanner.astro';
import ConsentSettings from '../../src/components/consent/ConsentSettings.astro';
import {
  CONSENT_KEY,
  METRIKA_SRC,
  clearMetrikaCookies,
  clearMetrikaStorage,
  loadMetrika,
  readConsent,
  writeConsent,
} from '../../src/components/consent/consent';

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    data,
  };
}
const throwing = () => {
  throw new Error('SecurityError');
};

describe('stored choice', () => {
  test('key and values', () => {
    expect(CONSENT_KEY).toBe('balyqshy:consent');
    const s = memoryStorage();
    expect(readConsent(() => s)).toBeNull();
    writeConsent(() => s, 'yes');
    expect(s.data.get(CONSENT_KEY)).toBe('yes');
    expect(readConsent(() => s)).toBe('yes');
    writeConsent(() => s, 'no');
    expect(readConsent(() => s)).toBe('no');
  });

  test('anything else counts as no choice yet', () => {
    expect(readConsent(() => memoryStorage({ [CONSENT_KEY]: 'maybe' }))).toBeNull();
  });

  test('localStorage errors are caught', () => {
    expect(readConsent(throwing)).toBeNull();
    expect(() => writeConsent(throwing, 'yes')).not.toThrow();
    const s = { getItem: throwing, setItem: throwing };
    expect(readConsent(() => s)).toBeNull();
    expect(() => writeConsent(() => s, 'no')).not.toThrow();
  });
});

describe('Metrika loader', () => {
  function fakePage() {
    const appended: { src: string; async: boolean }[] = [];
    const win: Record<string, unknown> = {};
    const doc = {
      createElement: () => ({ src: '', async: false }),
      head: { appendChild: (el: { src: string; async: boolean }) => appended.push(el) },
    };
    return { win, doc, appended };
  }

  test('injects tag.js once and queues init with the counter id', () => {
    const { win, doc, appended } = fakePage();
    loadMetrika(win as never, doc as never, '12345678');
    loadMetrika(win as never, doc as never, '12345678');
    expect(appended).toEqual([{ src: METRIKA_SRC, async: true }]);
    expect(METRIKA_SRC).toBe('https://mc.yandex.ru/metrika/tag.js');
    const ym = win.ym as { a: unknown[][] };
    expect(typeof ym).toBe('function');
    expect(ym.a).toHaveLength(1);
    expect([...ym.a[0]].slice(0, 2)).toEqual([12345678, 'init']);
  });

  test('withdrawing consent deletes the _ym cookies', () => {
    const writes: string[] = [];
    const doc = {
      get cookie() {
        return '_ym_uid=1; other=2; _ym_d=3; _ymab_param=x';
      },
      set cookie(v: string) {
        writes.push(v);
      },
      location: { hostname: 'balyqshy.com' },
    };
    clearMetrikaCookies(doc as never);
    const names = new Set(writes.map((w) => w.split('=')[0]));
    expect(names).toEqual(new Set(['_ym_uid', '_ym_d', '_ymab_param']));
    expect(writes.every((w) => w.includes('expires=Thu, 01 Jan 1970'))).toBe(true);
    expect(writes.some((w) => w.includes('domain=.balyqshy.com'))).toBe(true);
  });

  test('withdrawing consent deletes the _ym* keys from localStorage and keeps the rest', () => {
    const data = new Map([
      ['_ym_uid', '1'],
      ['_ym12345_lastHit', '2'],
      ['_ym_retryReqs', '{}'],
      [CONSENT_KEY, 'no'],
      ['balyqshy:city', 'astana'],
    ]);
    const storage = {
      get length() {
        return data.size;
      },
      key: (i: number) => [...data.keys()][i] ?? null,
      removeItem: (k: string) => void data.delete(k),
    };
    clearMetrikaStorage(() => storage);
    expect([...data.keys()]).toEqual([CONSENT_KEY, 'balyqshy:city']);
    expect(() => clearMetrikaStorage(throwing)).not.toThrow();
  });
});

describe('components', () => {
  async function render(component: typeof ConsentBanner, props: Record<string, unknown>): Promise<string> {
    const container = await AstroContainer.create();
    return container.renderToString(component, { props });
  }

  test('without a counter id there is no banner and no settings block', async () => {
    // (Base.astro does not render the component at all then, so its script is not loaded either:
    // see budget.test.ts «consent script only on pages with the banner».)
    expect(await render(ConsentBanner, { lang: 'ru', ymId: '' })).not.toMatch(/data-consent-banner|<button/);
    expect(await render(ConsentSettings, { lang: 'ru', ymId: '' })).not.toContain('<button');
  });

  test('banner: ru, two equal buttons, hidden until the script decides, links to the privacy page', async () => {
    const html = await render(ConsentBanner, { lang: 'ru', ymId: '12345678' });
    expect(html).toContain('data-ym-id="12345678"');
    expect(html).toMatch(/<section[^>]*data-consent-banner[^>]*hidden/);
    expect(html).toContain('aria-label="Согласие на cookies"');
    const buttons = [...html.matchAll(/<button([^>]*)>([^<]*)<\/button>/g)];
    expect(buttons.map((b) => b[2].trim())).toEqual(['Принять', 'Отказаться']);
    const cls = (attrs: string) => /class="([^"]*)"/.exec(attrs)![1].split(/\s+/).filter((c) => !c.startsWith('astro-'));
    expect(cls(buttons[0][1])).toEqual(cls(buttons[1][1]));
    expect(html).toContain('href="/konfidentsialnost/"');
  });

  test('banner: kk', async () => {
    const html = await render(ConsentBanner, { lang: 'kk', ymId: '12345678' });
    expect(html).toContain('Қабылдау');
    expect(html).toContain('Бас тарту');
    expect(html).toContain('href="/kk/qupialylyq/"');
  });
});
