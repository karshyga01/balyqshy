// Fixed vocabularies of the places catalogue (src/data/places/*.yaml). Labels live in the dictionaries
// (`places.kind.*`, `places.feature.*` in src/i18n/ru.ts and kk.ts), so the KZ pages show translated labels
// instead of machine-translated prose. A new feature is added here, in both dictionaries and nowhere else.

/**
 * free — a public water body where amateur fishing is allowed and common; paid — a paid pond («платник»);
 * base — a holiday base with fishing. The page has one section per kind, in this order.
 */
export const PLACE_KINDS = ['free', 'paid', 'base'] as const;
export type PlaceKind = (typeof PLACE_KINDS)[number];

/**
 * What a place offers (filters of the city page). «Бесплатно» is not a feature: it is the kind `free`.
 * domiki — houses or cabins; nochevka — overnight stay possible; zimoy — winter (ice) fishing;
 * s-detmi — suitable for children; prokat-snastey — tackle rental; prokat-lodok — boat rental;
 * banya — bath house; kafe — café or meals; palatki — place for tents.
 */
export const PLACE_FEATURES = [
  'domiki',
  'nochevka',
  'zimoy',
  's-detmi',
  'prokat-snastey',
  'prokat-lodok',
  'banya',
  'kafe',
  'palatki',
] as const;
export type PlaceFeature = (typeof PLACE_FEATURES)[number];

/** Owner verification of price and contacts (paid ponds and bases). */
export const PLACE_VERIFICATION = ['draft', 'verified'] as const;
export type PlaceVerification = (typeof PLACE_VERIFICATION)[number];

/** Contact fields of a paid pond or a base, in display order. */
export const CONTACT_KEYS = ['phone', 'whatsapp', 'instagram', 'website'] as const;
export type ContactKey = (typeof CONTACT_KEYS)[number];

/** Length limits of the texts, in words. */
export const INTRO_WORDS = { min: 150, max: 300 } as const;
export const DESCRIPTION_WORDS = { min: 60, max: 200 } as const;

/** A city is listed on /mesta/ only with at least this many places (its own page exists with one). */
export const MIN_INDEX_PLACES = 3;

/** Kazakhstan's bounding box (as for cities, src/lib/schemas.ts). */
export const KZ_BBOX = { lat: { min: 40.5, max: 55.5 }, lon: { min: 46.5, max: 87.5 } } as const;

/** A place farther than this from its city is almost certainly a typo in the coordinates (lat/lon swapped). */
export const MAX_KM_FROM_CITY = 350;
