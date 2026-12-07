// Fishing season of a calendar date, for the home page «Сезон сейчас» block (picked at build time).
import { monthOf, seasonOfMonth } from './fish/months';
import type { FishSeason } from './fish/vocab';
import type { ISODate } from './types';

export type Season = FishSeason;

/** dec–feb winter (ice fishing), mar–may spring (spawning bans), jun–aug summer, sep–nov autumn. */
export function seasonFor(d: ISODate): Season {
  return seasonOfMonth(monthOf(d));
}
