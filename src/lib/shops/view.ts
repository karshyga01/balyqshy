// Pure helpers of the shops block (no `astro:content`, so unit tests can import them).
//
// Spec 2026-12-10: 2–3 tackle and bait shops per city that has a places page, shown on that page. Each shop is
// confirmed by its own site or Instagram and links to its 2GIS card; no phones, prices or rankings.
import type { Lang } from '../types';
import type { ShopData, ShopsFileData } from '../schemas';
import { SELLS_LABELS, SHOP_SELLS, SHOPS_TEXT } from './vocab';

export interface ShopRefs {
  /** Every city id of src/data/cities. */
  cityIds: ReadonlySet<string>;
  /** Cities with a places page (src/lib/places/view.ts hasPage: MIN_INDEX_PLACES or more places). */
  pageCityIds: ReadonlySet<string>;
}

/**
 * Broken cross-file references of a shops file (Russian messages, for the build error and the data test): the
 * file name must be the city id, the city must exist and must have a places page (the block lives there).
 */
export function shopRefErrors(fileId: string, file: Pick<ShopsFileData, 'city'>, refs: ShopRefs): string[] {
  const at = `src/data/shops/${fileId}.yaml`;
  const errors: string[] = [];
  if (file.city !== fileId) errors.push(`${at}: город «${file.city}» не совпадает с именем файла «${fileId}»`);
  if (!refs.cityIds.has(file.city)) errors.push(`${at}: города «${file.city}» нет в src/data/cities`);
  else if (!refs.pageCityIds.has(file.city)) {
    errors.push(
      `${at}: у города «${file.city}» нет страницы мест (нужно хотя бы 3 места в src/data/places/${file.city}.yaml) — магазины показывать негде`,
    );
  }
  return errors;
}

export interface ShopLink {
  key: 'twogis' | 'instagram' | 'site';
  href: string;
  text: string;
}

/** Links of a shop in display order: 2GIS, Instagram, site. */
export function shopLinks(shop: Pick<ShopData, 'links'>, lang: Lang): ShopLink[] {
  const text = SHOPS_TEXT[lang];
  const out: ShopLink[] = [{ key: 'twogis', href: shop.links.twogis, text: text.twogis }];
  if (shop.links.instagram) out.push({ key: 'instagram', href: shop.links.instagram, text: text.instagram });
  if (shop.links.site) out.push({ key: 'site', href: shop.links.site, text: text.site });
  return out;
}

/** Short labels of what a shop sells, in vocabulary order. */
export function sellsLabels(shop: Pick<ShopData, 'sells'>, lang: Lang): string[] {
  return SHOP_SELLS.filter((s) => shop.sells.includes(s)).map((s) => SELLS_LABELS[lang][s]);
}
