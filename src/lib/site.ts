// Site-wide facts used by pages.
import { resolveYmId } from './build-env';

/**
 * Contact e-mail shown on /kontakty/ and in the privacy policy. `null` until the owner gives one
 * (docs/OPERATIONS.md, step «[владелец] указать e-mail»); while null, the pages say it will appear soon.
 */
export const CONTACT_EMAIL: string | null = 'info@balyqshy.com';

/** Yandex Metrika counter id for this build ('' = analytics off: no banner, no Metrika). */
export const YM_ID = resolveYmId(import.meta.env.PUBLIC_YM_ID, process.env.BALYQSHY_TEST === '1');
