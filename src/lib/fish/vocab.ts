// Fixed vocabularies of the fish reference (src/data/fish/*.yaml). Labels live in the dictionaries
// (`fish.group.*`, `season.*`, `bait.*` in src/i18n/ru.ts and kk.ts), so the KZ pages show short
// translated lists instead of machine-translated prose. A new bait is added here and in both dictionaries.

/** Index groups of fish that may be caught. Protected fish are listed separately, whatever their group. */
export const FISH_GROUPS = ['predator', 'peaceful'] as const;
export type FishGroup = (typeof FISH_GROUPS)[number];

/** Fishing seasons: dec–feb winter, mar–may spring, jun–aug summer, sep–nov autumn (src/lib/season.ts). */
export const SEASONS = ['winter', 'spring', 'summer', 'autumn'] as const;
export type FishSeason = (typeof SEASONS)[number];

/** Baits, lures and methods, as stable latin ids. */
export const BAIT_IDS = [
  'mormyshka',
  'motyl',
  'oparysh',
  'cherv',
  'balansir',
  'blesna-otves',
  'rattlin',
  'zherlica',
  'zhivets',
  'ryba-kusok',
  'vrashchalka',
  'kolebalka',
  'kastmaster',
  'vobler',
  'dzhig',
  'kvok',
  'testo',
  'hleb',
  'manka',
  'perlovka',
  'kukuruza',
  'goroh',
  'kartofel',
  'boyly',
  'trava',
  'pruzhina',
  'kuznechik',
  'mushka',
  'forel-pasta',
] as const;
export type BaitId = (typeof BAIT_IDS)[number];

/** Bite activity of one month: 0 — not caught, 1 — weak, 2 — moderate, 3 — active. */
export type ActivityLevel = 0 | 1 | 2 | 3;
