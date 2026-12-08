// Title and meta description of a places city page (the title is also the H1 and the OG card title). They
// name only what the city really has: a city with free places only is not promised paid ponds or bases, and
// the description lists the city's own fish and features, so every city page has its own description.
import { t } from '../../i18n';
import type { Lang, Place } from '../types';
import { fishOf } from './view';
import { PLACE_KINDS } from './vocab';

/** Features named in the description (demand cluster 3: «с домиками», «с ночёвкой», «зимой»). */
const DESCRIPTION_FEATURES = ['domiki', 'nochevka', 'zimoy'] as const;
const DESCRIPTION_FISH = 4;

/** «a», «a и b», «a, b и c» (Kazakh: «және»). */
export function joinList(lang: Lang, items: readonly string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} ${t(lang, 'places.and')} ${items[items.length - 1]}`;
}

function kindsText(lang: Lang, places: readonly Pick<Place, 'kind'>[]): string {
  return joinList(
    lang,
    PLACE_KINDS.filter((k) => places.some((p) => p.kind === k)).map((k) => t(lang, `places.h1.${k}`)),
  );
}

/** «Рыбалка в Атырау: бесплатные места». */
export function placesTitle(lang: Lang, where: string, places: readonly Pick<Place, 'kind'>[]): string {
  return t(lang, 'places.h1', { where, kinds: kindsText(lang, places) });
}

const capitalize = (s: string, lang: Lang) => s.charAt(0).toLocaleUpperCase(lang) + s.slice(1);

/** Meta description: the kinds, the first fish of the places and the features the city has. */
export function placesDescription(
  lang: Lang,
  where: string,
  places: readonly Place[],
  fishName: (id: string) => string,
): string {
  const fish = fishOf(places)
    .slice(0, DESCRIPTION_FISH)
    .map((id) => fishName(id).toLocaleLowerCase(lang));
  const features = DESCRIPTION_FEATURES.filter((f) => places.some((p) => p.features.includes(f))).map((f) =>
    t(lang, `places.description.${f}`),
  );
  // The Kazakh sentence starts with the list («Үйшіктер және түнеу бар»).
  const list = joinList(lang, features);
  const extra = features.length
    ? t(lang, 'places.description.extra', { list: lang === 'kk' ? capitalize(list, lang) : list })
    : '';
  return t(lang, 'places.description', { where, kinds: kindsText(lang, places), fish: fish.join(', '), extra });
}
