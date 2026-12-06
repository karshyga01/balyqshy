// Client island of the consent banner (ConsentBanner.astro) and of the settings block on the privacy page
// (ConsentSettings.astro). Shows the banner only while there is no stored choice; loads Metrika after 'yes'.
import { clearMetrikaCookies, clearMetrikaStorage, loadMetrika, readConsent, writeConsent, type Consent } from './consent';

const storage = () => window.localStorage;
const banner = document.querySelector<HTMLElement>('[data-consent-banner]');
const counterId = banner?.dataset.ymId;

if (banner && counterId) {
  let current: Consent | null = readConsent(storage);
  let metrikaLoaded = false;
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
    if (current === 'yes' && !metrikaLoaded) {
      loadMetrika(window as never, document, counterId);
      metrikaLoaded = true;
    }
  };

  const choose = (choice: Consent) => {
    current = choice;
    writeConsent(storage, choice);
    if (choice === 'no') {
      // Remove whatever Metrika left (cookies, localStorage). It cannot be switched off in a running page,
      // so if it was loaded here, reload without it.
      clearMetrikaCookies(document);
      clearMetrikaStorage(storage);
      if (metrikaLoaded) {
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
