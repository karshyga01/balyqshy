// UI labels of the fish pages: months, activity levels, baits and basins in a language.
import { t, type DictKey } from '../../i18n';
import type { Lang } from '../types';
import type { ActivityLevel, BaitId } from './vocab';

/** «январь» / «қаңтар». */
export const monthName = (lang: Lang, month: number) => t(lang, `month.${month}` as DictKey);
/** «в январе» / «қаңтарда». */
export const monthIn = (lang: Lang, month: number) => t(lang, `month.in.${month}` as DictKey);
/** «янв» / «қаң». */
export const monthShort = (lang: Lang, month: number) => t(lang, `month.short.${month}` as DictKey);
/** «активно» / «белсенді». */
export const levelLabel = (lang: Lang, level: ActivityLevel) => t(lang, `fish.level.${level}`);
export const baitLabel = (lang: Lang, bait: BaitId) => t(lang, `bait.${bait}`);
/** Basin ids are checked by the schema (BASIN_IDS), so every one has a label. */
export const basinLabel = (lang: Lang, basin: string) => t(lang, `basin.${basin}` as DictKey);

/** First letter in upper case: kk headings start with the month («желтоқсанда не қабады»). */
export function capitalize(s: string): string {
  return s.charAt(0).toLocaleUpperCase() + s.slice(1);
}
