// Months of the «Что клюёт» pages: URL slugs per language and the month of a build day.
import type { ISODate, Lang } from '../types';
import type { FishSeason } from './vocab';

/** 1 = January … 12 = December. */
export const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

/** URL slug of each month (index 0 = January): /chto-klyuet/dekabr/, /kk/ne-qabady/zheltoqsan/. */
export const MONTH_SLUGS: Record<Lang, readonly string[]> = {
  ru: ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentyabr', 'oktyabr', 'noyabr', 'dekabr'],
  kk: ['qantar', 'aqpan', 'nauryz', 'sauir', 'mamyr', 'mausym', 'shilde', 'tamyz', 'qyrkuiek', 'qazan', 'qarasha', 'zheltoqsan'],
};

function checkMonth(month: number): void {
  if (!Number.isInteger(month) || month < 1 || month > 12) throw new RangeError(`month must be 1–12, got ${month}`);
}

/**
 * Month (1–12) of a calendar date. The «Что клюёт» default month is the month of the build day in Kazakhstan
 * (BUILD_DAY = todayInKz, UTC+5): the site is static and rebuilt every 3 hours, so on the 1st of a month the
 * page switches within 3 hours after midnight.
 */
export function monthOf(d: ISODate): number {
  const month = Number(d.slice(5, 7));
  checkMonth(month);
  return month;
}

export function monthSlug(lang: Lang, month: number): string {
  checkMonth(month);
  return MONTH_SLUGS[lang][month - 1];
}

/** Month of a URL slug in `lang`, or undefined. */
export function monthFromSlug(lang: Lang, slug: string): number | undefined {
  const i = MONTH_SLUGS[lang].indexOf(slug);
  return i === -1 ? undefined : i + 1;
}

/** dec–feb winter, mar–may spring, jun–aug summer, sep–nov autumn. */
export function seasonOfMonth(month: number): FishSeason {
  checkMonth(month);
  if (month === 12 || month <= 2) return 'winter';
  if (month <= 5) return 'spring';
  if (month <= 8) return 'summer';
  return 'autumn';
}

/** Months of a season in calendar order of the season (winter: 12, 1, 2). */
export function seasonMonths(season: FishSeason): number[] {
  return MONTHS.filter((m) => seasonOfMonth(m) === season).sort((a, b) => (a === 12 ? -1 : b === 12 ? 1 : a - b));
}
