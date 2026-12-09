// Client island of the consent banner (ConsentBanner.astro) and of the settings block on the privacy page
// (ConsentSettings.astro). Shows the banner only while there is no stored choice; after 'yes' loads the
// counters this build has: Yandex Metrika (data-ym-id) and Google Analytics (data-ga-id).
import {
  clearGaCookies,
  clearMetrikaCookies,
  clearMetrikaStorage,
  loadGoogleAnalytics,
  loadMetrika,
  readConsent,
  writeConsent,
  type Consent,
} from './consent';

const storage = () => window.localStorage;
const banner = document.querySelector<HTMLElement>('[data-consent-banner]');
const ymId = banner?.dataset.ymId ?? '';
const gaId = banner?.dataset.gaId ?? '';

if (banner && (ymId || gaId)) {
  let current: Consent | null = readConsent(storage);
  let analyticsLoaded = false;
  const settings = document.querySelector<HTMLElement>('[data-consent-settings]');

  // The banner appears only once the web font is in: a font swap would otherwise resize it on screen
  // and count as a layout shift.
  const fontsReady = document.fonts?.ready ?? Promise.resolve();
  const show = () => {
    if (current !== null) banner.hidden = true;
    else void fontsReady.then(() => (banner.hidden = current !== null));
    for (const el of settings?.querySelectorAll<HTMLElement>('[data-consent-state]') ?? []) {
      el.hidden = el.dataset.consentState !== (current ?? 'none');
    }
    if (current === 'yes' && !analyticsLoaded) {
      if (ymId) loadMetrika(window as never, document, ymId);
      if (gaId) loadGoogleAnalytics(window as never, document, gaId);
      analyticsLoaded = true;
    }
  };

  const choose = (choice: Consent) => {
    current = choice;
    writeConsent(storage, choice);
    if (choice === 'no') {
      // Remove whatever the counters left (cookies, localStorage). They cannot be switched off in a running
      // page, so if they were loaded here, reload without them.
      clearMetrikaCookies(document);
      clearMetrikaStorage(storage);
      clearGaCookies(document);
      if (analyticsLoaded) {
        window.location.reload();
        return;
      }
    }
    show();
  };

  document.addEventListener('click', (event) => {
    const button = (event.target as Element | null)?.closest<HTMLElement>('[data-consent-choice]');
    const choice = button?.dataset.consentChoice;
    if (choice === 'yes' || choice === 'no') choose(choice);
  });
  show();
}
