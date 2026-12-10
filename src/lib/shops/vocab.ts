// Fixed vocabulary and labels of the shops block (src/data/shops/<city>.yaml, spec 2026-12-10 «Магазины, видео и
// новые гайды»). The block sits on the places city page (/mesta/<city>/ and /kk/orindar/<city>/), so its few
// labels live here, next to the data rules, in both languages.
import type { Lang } from '../types';

/**
 * What a shop sells: snasti — tackle; nazhivka — live bait (мотыль, опарыш, червь); zimnee — ice-fishing gear;
 * lodki — boats and motors. Shown as short labels in this order.
 */
export const SHOP_SELLS = ['snasti', 'nazhivka', 'zimnee', 'lodki'] as const;
export type ShopSells = (typeof SHOP_SELLS)[number];

/** Short note about a shop: at most this many words. */
export const SHOP_NOTE_WORDS = 40;

/** 2GIS card hosts (Kazakhstan and the Russian mirror). */
export const TWOGIS_HOSTS = ['2gis.kz', 'www.2gis.kz', '2gis.ru', 'www.2gis.ru'] as const;
/** Instagram hosts. */
export const INSTAGRAM_HOSTS = ['instagram.com', 'www.instagram.com'] as const;

/** Labels of what a shop sells (owner's admin uses the Russian ones too). */
export const SELLS_LABELS: Record<Lang, Record<ShopSells, string>> = {
  ru: { snasti: 'снасти', nazhivka: 'наживка', zimnee: 'зимнее', lodki: 'лодки' },
  kk: { snasti: 'құрал', nazhivka: 'жем', zimnee: 'қысқы', lodki: 'қайық' },
};

/** Texts of the block. `checked` has a {date} placeholder. */
export const SHOPS_TEXT: Record<
  Lang,
  { title: string; hint: string; sells: string; twogis: string; instagram: string; site: string; checked: string }
> = {
  ru: {
    title: 'Где купить снасти и наживку',
    hint: 'Телефон и часы работы — в карточке магазина в 2ГИС.',
    sells: 'Что есть',
    twogis: '2ГИС',
    instagram: 'Instagram',
    site: 'Сайт',
    checked: 'проверено {date}',
  },
  kk: {
    title: 'Құрал мен жем қайдан алуға болады',
    hint: 'Телефон мен жұмыс уақыты — дүкеннің 2ГИС карточкасында.',
    sells: 'Не бар',
    twogis: '2ГИС',
    instagram: 'Instagram',
    site: 'Сайт',
    checked: 'тексерілді {date}',
  },
};
