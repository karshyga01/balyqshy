// Fixed vocabularies and limits of the tackle sets (/snasti/, src/data/tackle/*.yaml). Labels live in the
// dictionaries (`tackle.level.*` in src/i18n/ru.ts and kk.ts), so the KZ pages show translated labels.

/** Budget level of an example product. An item has 2–3 options, each on its own level, in this order. */
export const TACKLE_LEVELS = ['econom', 'middle', 'upper'] as const;
export type TackleLevel = (typeof TACKLE_LEVELS)[number];

/** Owner verification of the price and store links of one option (as places: draft until the owner checks). */
export const TACKLE_VERIFICATION = ['draft', 'verified'] as const;
export type TackleVerification = (typeof TACKLE_VERIFICATION)[number];

/** Options per item: neutral examples across budget levels, never one «right» product. */
export const OPTIONS_PER_ITEM = { min: 2, max: 3 } as const;

/** Length limits of the texts, in words (description of a set: in characters, it is the meta description). */
export const SET_INTRO_WORDS = { min: 40, max: 200 } as const;
export const LOOK_FOR_WORDS = { min: 25, max: 150 } as const;
export const MISTAKES_WORDS = { min: 10, max: 100 } as const;
export const SPECS_WORDS = { min: 3, max: 40 } as const;
export const SET_DESCRIPTION_CHARS = { min: 80, max: 200 } as const;

/** Plausible price of one product, in tenge (a typo of a zero is caught, not a real limit). */
export const PRICE_TENGE = { min: 100, max: 3_000_000 } as const;
