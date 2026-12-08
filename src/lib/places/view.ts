// Pure helpers of the places pages (no `astro:content`, so unit tests can import them).
//
// Owner decision (spec 2026-12-08): descriptions of free water bodies and general information are published at
// once; the PRICE and CONTACTS of paid ponds and bases reach the page only after the owner marks the place
// verified in the admin. Until then the page shows a neutral «цены и контакты уточняются». The sources of a
// paid pond or a base are usually its own Instagram or listing page, i.e. contacts too, so they follow the
// same rule. Every page reads these through `placeDetails`, never the raw fields.
import { CONTACT_KEYS, MAX_KM_FROM_CITY, MIN_INDEX_PLACES, PLACE_FEATURES, PLACE_KINDS, type ContactKey, type PlaceFeature, type PlaceKind } from './vocab';
import { distanceKm } from './text';
import type { City, Place, PlaceContacts, PlaceSource, PlacesFile } from '../types';

/** True when the owner's verification lets price and contacts of a paid pond or a base be shown. */
export function showsPriceAndContacts(place: Place): boolean {
  return place.kind !== 'free' && place.verification === 'verified';
}

export interface ContactLink {
  key: ContactKey;
  href: string;
  /** Text of the link: the number, @account or the site's host. */
  text: string;
}

const digits = (phone: string) => phone.replace(/\D/g, '');

/** Links of the contacts, in CONTACT_KEYS order. */
export function contactLinks(contacts: PlaceContacts | undefined): ContactLink[] {
  if (!contacts) return [];
  const out: ContactLink[] = [];
  for (const key of CONTACT_KEYS) {
    const v = contacts[key];
    if (!v) continue;
    if (key === 'phone') out.push({ key, href: `tel:+${digits(v)}`, text: v });
    else if (key === 'whatsapp') out.push({ key, href: `https://wa.me/${digits(v)}`, text: v });
    else if (key === 'instagram') out.push({ key, href: `https://www.instagram.com/${v}/`, text: `@${v}` });
    else out.push({ key, href: v, text: new URL(v).host.replace(/^www\./, '') });
  }
  return out;
}

/** What a page may show of a place's price, contacts and sources. */
export interface PlaceDetails {
  /** Paid/base not verified yet: show «цены и контакты уточняются» instead of price and contacts. */
  pending: boolean;
  price?: string;
  contacts: ContactLink[];
  /** Free places always; paid/base only once verified. */
  sources: PlaceSource[];
}

export function placeDetails(place: Place): PlaceDetails {
  if (place.kind === 'free') return { pending: false, contacts: [], sources: place.sources };
  if (!showsPriceAndContacts(place)) return { pending: true, contacts: [], sources: [] };
  return { pending: false, price: place.price, contacts: contactLinks(place.contacts), sources: place.sources };
}

/** Map links built from coordinates (no map library on the page); none without coordinates. */
export function mapLinks(place: Pick<Place, 'lat' | 'lon'>): { twoGis: string; google: string } | undefined {
  if (place.lat === undefined || place.lon === undefined) return undefined;
  const { lat, lon } = place;
  return {
    twoGis: `https://2gis.kz/geo/${lon}%2C${lat}?m=${lon}%2C${lat}%2F15`,
    google: `https://www.google.com/maps/search/?api=1&query=${lat}%2C${lon}`,
  };
}

/** Sections of the city page in display order (free, paid, base); kinds without places are left out. */
export function placesByKind(places: readonly Place[]): { kind: PlaceKind; places: Place[] }[] {
  return PLACE_KINDS.map((kind) => ({ kind, places: places.filter((p) => p.kind === kind) })).filter((g) => g.places.length > 0);
}

/** Features any place of the list has, in vocabulary order (the filter links of the city page). */
export function featuresOf(places: readonly Place[]): PlaceFeature[] {
  return PLACE_FEATURES.filter((f) => places.some((p) => p.features.includes(f)));
}

/** Fish ids of all places, in first-seen order. */
export function fishOf(places: readonly Place[]): string[] {
  return [...new Set(places.flatMap((p) => p.fish))];
}

/**
 * A city gets its own page only with MIN_INDEX_PLACES or more places: no thin pages with one or two places
 * (anti-goal «пустые страницы»). Fewer places stay in the data file and appear once the city has enough.
 */
export function hasPage(file: Pick<PlacesFile, 'places'>): boolean {
  return file.places.length >= MIN_INDEX_PLACES;
}

/** A city is listed on the /mesta/ index exactly when it has a page. */
export function isListed(file: Pick<PlacesFile, 'places'>): boolean {
  return hasPage(file);
}

export interface PlaceRefs {
  cityIds: ReadonlySet<string>;
  fishIds: ReadonlySet<string>;
  waterbodyIds: ReadonlySet<string>;
  /** Protected fish (osetr…): never listed at a place, the page would suggest catching it. */
  protectedFishIds?: ReadonlySet<string>;
  /** Cities by id, for the distance check. */
  cities?: ReadonlyMap<string, Pick<City, 'lat' | 'lon'>>;
}

/**
 * Broken cross-file references of a places file (Russian messages, for the build error and the data test):
 * the file name must be the city id, and every city, fish and water body must exist (no protected fish); a place with coordinates
 * must lie within MAX_KM_FROM_CITY of its city.
 */
export function placeRefErrors(fileId: string, file: PlacesFile, refs: PlaceRefs): string[] {
  const errors: string[] = [];
  const at = `src/data/places/${fileId}.yaml`;
  if (file.cityId !== fileId) errors.push(`${at}: cityId «${file.cityId}» не совпадает с именем файла «${fileId}»`);
  if (!refs.cityIds.has(file.cityId)) errors.push(`${at}: города «${file.cityId}» нет в src/data/cities`);
  const city = refs.cities?.get(file.cityId);
  for (const p of file.places) {
    for (const f of p.fish) {
      if (!refs.fishIds.has(f)) errors.push(`${at}, место «${p.id}»: рыбы «${f}» нет в src/data/fish`);
      if (refs.protectedFishIds?.has(f)) errors.push(`${at}, место «${p.id}»: «${f}» — охраняемая рыба, её ловить нельзя`);
    }
    if (p.waterbody && !refs.waterbodyIds.has(p.waterbody)) {
      errors.push(`${at}, место «${p.id}»: водоёма «${p.waterbody}» нет в src/data/waterbodies.yaml`);
    }
    if (city && p.lat !== undefined && p.lon !== undefined) {
      const km = Math.round(distanceKm(city, { lat: p.lat, lon: p.lon }));
      if (km > MAX_KM_FROM_CITY) {
        errors.push(`${at}, место «${p.id}»: координаты в ${km} км от города — проверьте широту и долготу (не перепутаны ли)`);
      }
    }
  }
  return errors;
}
