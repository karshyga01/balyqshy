// Build-time data for the ban pages. Only verified records ever leave this module.
import { getCollection } from 'astro:content';
import { todayInKz } from '../dates';
import type { BanRecord, City, ISODate, Lang, Region } from '../types';

export interface BanRegionData {
  region: Region;
  /** Cities of the region (forecast links). */
  cities: City[];
  /** Verified ban records of the region, every year. */
  records: BanRecord[];
}

/** Every region with its cities and verified records, sorted by name in `lang`. */
export async function loadBanRegions(lang: Lang): Promise<BanRegionData[]> {
  const [regions, cities, bans] = await Promise.all([
    getCollection('regions'),
    getCollection('cities'),
    getCollection('bans'),
  ]);
  const verified = bans.map((b) => b.data).filter((r) => r.verification === 'verified');
  return regions
    .map(({ id, data }) => ({
      region: { id, ...data },
      cities: cities.filter((c) => c.data.regionId === id).map((c) => ({ id: c.id, ...c.data })),
      records: verified.filter((r) => r.regionId === id),
    }))
    .sort((a, b) => a.region.name[lang].localeCompare(b.region.name[lang], lang));
}

/**
 * Build day of test builds (BALYQSHY_TEST=1, fixture ban records, never deployed: scripts/deploy-guard.mjs).
 * Pinned so that e2e checks of build-time statuses do not depend on the calendar: on this day the verified
 * karaganda-2026 fixture is green («можно», next ban 16.04.2026) and pavlodar-2025 is in reference mode.
 */
export const TEST_BUILD_DAY: ISODate = '2026-03-02';

/** "Today" of this build in Kazakhstan (one value for every page); pages show it as «на DD.MM.YYYY». */
export const BUILD_DAY: ISODate = process.env.BALYQSHY_TEST === '1' ? TEST_BUILD_DAY : todayInKz(new Date());
