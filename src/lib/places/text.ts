// Text checks of the places catalogue, shared by the Zod schema (src/lib/schemas.ts) and the unit tests.
// No `astro:content` here.

/** Words of a text: whitespace-separated tokens with at least one letter or digit («—» is not a word). */
export function wordCount(text: string): number {
  return text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

const LEAKS: { re: RegExp; what: string }[] = [
  // +7 701 234 56 78, 8 (701) 234-56-78, +77012345678
  { re: /(?:\+7|(?<![\p{N}])8)[\s(-]*\d{3}[\s)-]*\d{3}[\s-]*\d{2}[\s-]*\d{2}(?![\p{N}])/u, what: 'телефон' },
  // 3000 тг, 5 000 тенге, 2500₸, 1000 теңге
  { re: /\d[\d\s.,]*\s*(?:тг|тенге|теңге|₸|kzt)(?![\p{L}])/iu, what: 'цена' },
  { re: /instagram|insta\b|wa\.me|whats\s?app|ватсап|вотсап|https?:\/\/|www\./iu, what: 'ссылка или мессенджер' },
  { re: /(?<![\p{L}\p{N}])@[a-z0-9_.]{3,}/iu, what: 'аккаунт @…' },
];

/**
 * What in a free text looks like a price or a contact, or undefined. Prices and contacts of paid places appear
 * only after the owner's verification (spec 2026-12-08), so they must live in the `price` and `contacts` fields,
 * never in a description, area, caution or intro (those are published at once).
 */
export function priceOrContactIn(text: string): string | undefined {
  return LEAKS.find((l) => l.re.test(text))?.what;
}

/** Great-circle distance in km. */
export function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}
