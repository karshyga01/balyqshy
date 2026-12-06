// Fishing season of a calendar date, for the home page «Сезон сейчас» block (picked at build time).
import type { ISODate } from './types';

export type Season = 'winter' | 'spring' | 'summer' | 'autumn';

/** dec–feb winter (ice fishing), mar–may spring (spawning bans), jun–aug summer, sep–nov autumn. */
export function seasonFor(d: ISODate): Season {
  const month = Number(d.slice(5, 7));
  if (month === 12 || month <= 2) return 'winter';
  if (month <= 5) return 'spring';
  if (month <= 8) return 'summer';
  return 'autumn';
}
