// Pure helpers of the tackle pages (no `astro:content`, so unit tests can import them).
//
// Owner decision (spec 2026-12-08, «Партия В — решения»): what to look for, typical mistakes and the example
// models (name, budget level, specs) are a guide and are published at once; the PRICE, the STORE LINKS and the
// sources of a model reach the page only after the owner marks that model verified in the admin. Until then
// the page shows «Цены и магазины уточняются». Sources of a model are usually store or catalogue pages, i.e.
// store links too, so they follow the same rule. Every page reads these through `optionDetails`, never the raw
// fields (as places read price and contacts through placeDetails).
import type { TackleOption, TackleSet, TackleSource, TackleStore } from '../types';

/** True when the owner's verification lets the price and store links of a model be shown. */
export function showsPriceAndStores(option: Pick<TackleOption, 'verification'>): boolean {
  return option.verification === 'verified';
}

/** What a page may show of a model's price, stores and sources. */
export interface OptionDetails {
  /** Not verified yet: show «Цены и магазины уточняются» instead of price and stores. */
  pending: boolean;
  /** Price in tenge (verified only). */
  price?: number;
  stores: TackleStore[];
  sources: TackleSource[];
}

export function optionDetails(option: TackleOption): OptionDetails {
  if (!showsPriceAndStores(option)) return { pending: true, stores: [], sources: [] };
  return { pending: false, price: option.price, stores: option.stores, sources: option.sources };
}

/** «12 990 ₸» (thin groups with a no-break space, as Kazakh stores write prices). */
export function formatTenge(price: number): string {
  return `${String(Math.round(price)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} ₸`;
}

/** A set gets a page (and a line on /snasti/) only with at least one item: no empty pages. */
export function hasPage(set: Pick<TackleSet, 'items'>): boolean {
  return set.items.length > 0;
}

/** Number of models waiting for the owner's check (OPERATIONS.md checklist, admin list label). */
export function pendingCount(set: Pick<TackleSet, 'items'>): number {
  return set.items.reduce((n, item) => n + item.options.filter((o) => !showsPriceAndStores(o)).length, 0);
}

export interface TackleRefs {
  /** Slugs of every RU guide (src/content/articles/ru, section gaidy), drafts included. */
  guideSlugs: ReadonlySet<string>;
}

/**
 * Broken cross-file references of a set (Russian messages, for the build error and the data test): every guide
 * must be an existing RU guide. A guide that is still a draft is fine (the page just does not link it yet).
 */
export function tackleRefErrors(fileId: string, set: Pick<TackleSet, 'guides'>, refs: TackleRefs): string[] {
  const at = `src/data/tackle/${fileId}.yaml`;
  return set.guides
    .filter((g) => !refs.guideSlugs.has(g))
    .map((g) => `${at}: гайда «${g}» нет в src/content/articles/ru (нужен адрес гайда, например spinning-dlya-novichka)`);
}
