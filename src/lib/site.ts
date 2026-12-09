// Site-wide facts used by pages.
import { resolveGaId, resolveSiteVerification, resolveYmId } from './build-env';

/**
 * Contact e-mail shown on /kontakty/ and in the privacy policy. `null` until the owner gives one
 * (docs/OPERATIONS.md, step «[владелец] указать e-mail»); while null, the pages say it will appear soon.
 */
export const CONTACT_EMAIL: string | null = 'info@balyqshy.com';

const testBuild = process.env.BALYQSHY_TEST === '1';

/** Yandex Metrika counter id for this build ('' = Metrika off). */
export const YM_ID = resolveYmId(import.meta.env.PUBLIC_YM_ID, testBuild);

/** Google Analytics 4 measurement id for this build ('' = Google Analytics off). */
export const GA_ID = resolveGaId(import.meta.env.PUBLIC_GA_ID, testBuild);

/** Search-engine verification codes rendered as <meta> tags on every page ('' = no tag). */
export const SITE_VERIFICATION = {
  google: resolveSiteVerification('PUBLIC_GSC_VERIFICATION', import.meta.env.PUBLIC_GSC_VERIFICATION),
  bing: resolveSiteVerification('PUBLIC_BING_VERIFICATION', import.meta.env.PUBLIC_BING_VERIFICATION),
} as const;
