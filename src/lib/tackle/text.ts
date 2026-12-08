// Text checks of the tackle sets, shared by the Zod schema (src/lib/schemas.ts) and the unit tests.
// No `astro:content` here.
import { priceOrContactIn } from '../places/text';

// «лучший», «лучшая катушка», «топ-5», «№ 1»: the site gives neutral examples, never a ranking. The comparative
// «лучше» («лучше взять 2500») is advice, not an endorsement, and stays allowed.
const ENDORSEMENT = /(?<![\p{L}])(?:лучш(?:ий|ая|ее|ие|его|ей|ему|ую|им|их|ими)|топ[\s-]?\d+|№\s?1)(?![\p{L}\p{N}])/iu;

/**
 * What in a published text of a set must not be there, or undefined: a price, a phone, a link or messenger
 * (prices and store links wait for the owner's check in their own fields, spec 2026-12-08), or a «лучший»
 * ranking.
 */
export function tackleLeakIn(text: string): string | undefined {
  return priceOrContactIn(text) ?? (ENDORSEMENT.test(text) ? 'оценка «лучший» или рейтинг' : undefined);
}
