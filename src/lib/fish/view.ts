// Pure helpers of the fish pages (no `astro:content`, so unit tests can import them).
import type { City, Fish, Lang } from '../types';
import { seasonOfMonth } from './months';
import type { ActivityLevel, BaitId, FishGroup } from './vocab';

/** Bite activity of a fish in a month (1–12). */
export function activityIn(fish: Fish, month: number): ActivityLevel {
  return (fish.activity[month - 1] ?? 0) as ActivityLevel;
}

export interface BitingFish {
  fish: Fish;
  level: ActivityLevel;
  /** Baits of the month's season. */
  baits: BaitId[];
}

/**
 * Fish that bite in `month` (1–12): never protected fish, only activity ≥ 1, most active first, then by name
 * in `lang`. Each with the baits of the month's season.
 */
export function bitingIn(fishes: readonly Fish[], month: number, lang: Lang): BitingFish[] {
  const season = seasonOfMonth(month);
  return fishes
    .filter((f) => !f.protected && activityIn(f, month) > 0)
    .map((fish) => ({ fish, level: activityIn(fish, month), baits: fish.baits[season] }))
    .sort((a, b) => b.level - a.level || a.fish.name[lang].localeCompare(b.fish.name[lang], lang));
}

export type FishIndexGroup = FishGroup | 'protected';

/** Index groups in display order: predators, peaceful fish, then protected fish (whatever their group). */
export function groupFishes(fishes: readonly Fish[], lang: Lang): { group: FishIndexGroup; fishes: Fish[] }[] {
  const byName = (a: Fish, b: Fish) => a.name[lang].localeCompare(b.name[lang], lang);
  const groups: { group: FishIndexGroup; fishes: Fish[] }[] = [
    { group: 'predator', fishes: fishes.filter((f) => !f.protected && f.group === 'predator').sort(byName) },
    { group: 'peaceful', fishes: fishes.filter((f) => !f.protected && f.group === 'peaceful').sort(byName) },
    { group: 'protected', fishes: fishes.filter((f) => f.protected).sort(byName) },
  ];
  return groups.filter((g) => g.fishes.length > 0);
}

/** Months (1–12) with the highest activity of the fish; empty when it never bites (protected fish). */
export function bestMonths(fish: Fish): number[] {
  const max = Math.max(...fish.activity);
  if (max <= 0) return [];
  return fish.activity.flatMap((a, i) => (a === max ? [i + 1] : []));
}

/**
 * Forecast cities near each water body of the fish: cities whose `nearbyWaters` list the water body, sorted by
 * name in `lang`. Water bodies no city lists get an empty list.
 */
export function citiesByWater(fish: Fish, cities: readonly City[], lang: Lang): Map<string, City[]> {
  return new Map(
    fish.waterbodies.map((w) => [
      w,
      cities.filter((c) => c.nearbyWaters.includes(w)).sort((a, b) => a.name[lang].localeCompare(b.name[lang], lang)),
    ]),
  );
}

/** Paragraphs of a long text: blank lines separate paragraphs, single line breaks are spaces. */
export function paragraphs(text: string): string[] {
  return text
    .split(/\r?\n\s*\r?\n/)
    .map((p) => p.replace(/\s*\r?\n\s*/g, ' ').trim())
    .filter(Boolean);
}
