// Analytics consent (spec §6.10). The visitor's choice is stored in localStorage under CONSENT_KEY as
// 'yes' or 'no'; Yandex Metrika is injected only after 'yes'. Every storage access is guarded: private
// modes and blocked storage throw, and the page must keep working (the choice then lasts one page).

export const CONSENT_KEY = 'balyqshy:consent';
export type Consent = 'yes' | 'no';

export const METRIKA_SRC = 'https://mc.yandex.ru/metrika/tag.js';

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

/** The stored choice, or null when there is none (or storage is unavailable). */
export function readConsent(storage: () => StorageLike): Consent | null {
  try {
    const v = storage().getItem(CONSENT_KEY);
    return v === 'yes' || v === 'no' ? v : null;
  } catch {
    return null;
  }
}

export function writeConsent(storage: () => StorageLike, value: Consent): void {
  try {
    storage().setItem(CONSENT_KEY, value);
  } catch {
    // Storage blocked: the choice still applies to this page.
  }
}

type YmQueue = ((...args: unknown[]) => void) & { a?: unknown[][]; l?: number };
type MetrikaWindow = { ym?: YmQueue; [key: string]: unknown };
type MetrikaDocument = Pick<Document, 'createElement'> & { head: Pick<HTMLHeadElement, 'appendChild'> };

/**
 * Yandex Metrika's official loader, as an external module (the CSP allows no inline scripts):
 * a `ym` queue, the tag.js script, then `init`. Calling it twice loads Metrika once.
 */
export function loadMetrika(win: MetrikaWindow, doc: MetrikaDocument, counterId: string): void {
  if (win.ym) return;
  const ym: YmQueue = (...args: unknown[]) => {
    (ym.a ??= []).push(args);
  };
  ym.l = Date.now();
  win.ym = ym;
  const script = doc.createElement('script');
  script.async = true;
  script.src = METRIKA_SRC;
  doc.head.appendChild(script);
  ym(Number(counterId), 'init', {
    clickmap: true,
    trackLinks: true,
    accurateTrackBounce: true,
    webvisor: true,
  });
}

/** Deletes Metrika's cookies (_ym_uid, _ym_d, _ym_isad, …) for this host and its parent domain. */
export function clearMetrikaCookies(doc: { cookie: string; location: { hostname: string } }): void {
  const names = doc.cookie
    .split(';')
    .map((c) => c.split('=')[0].trim())
    .filter((n) => n.startsWith('_ym'));
  const host = doc.location.hostname;
  const domains = ['', `; domain=${host}`, `; domain=.${host.split('.').slice(-2).join('.')}`];
  for (const name of names) {
    for (const domain of domains) doc.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domain}`;
  }
}

/** Deletes Metrika's localStorage keys (_ym_uid, _ym<id>_lastHit, _ym_retryReqs, …); storage errors are ignored. */
export function clearMetrikaStorage(storage: () => Pick<Storage, 'length' | 'key' | 'removeItem'>): void {
  try {
    const s = storage();
    const names: string[] = [];
    for (let i = 0; i < s.length; i++) {
      const name = s.key(i);
      if (name?.startsWith('_ym')) names.push(name);
    }
    for (const name of names) s.removeItem(name);
  } catch {
    // Storage blocked: nothing Metrika could have written there either.
  }
}
