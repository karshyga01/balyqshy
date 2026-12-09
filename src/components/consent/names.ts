// Names of the analytics services a build has, for the {names} placeholder of the consent texts.
import type { Lang } from '../../lib/types';

export const METRIKA_NAME = 'Яндекс Метрика';
export const GA_NAME = 'Google Analytics';

/** «Яндекс Метрика», «Google Analytics» or both joined with «и» / «және»; '' when neither id is set. */
export function analyticsNames(lang: Lang, ymId: string, gaId: string): string {
  const names = [ymId && METRIKA_NAME, gaId && GA_NAME].filter(Boolean);
  return names.join(lang === 'kk' ? ' және ' : ' и ');
}
