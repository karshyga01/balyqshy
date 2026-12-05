// Fishing-ban status. Safety-critical: a wrong "allowed" can get a reader fined,
// so every uncertain case degrades to 'reference' or 'unknown', never to 'allowed'.
import { shiftYear } from '../dates';
import type { BanPeriod, BanRecord, BanStatus, ISODate } from '../types';

/** Strictest period covering `day` (inclusive bounds); full beats partial. */
function strictest(periods: BanPeriod[], day: ISODate): BanPeriod | undefined {
  const hits = periods.filter((p) => p.from <= day && day <= p.to);
  return hits.find((p) => p.scope === 'full') ?? hits[0];
}

export function getBanStatus(records: BanRecord[], regionId: string, today: ISODate): BanStatus {
  const verified = records.filter((r) => r.regionId === regionId && r.verification === 'verified');

  const seen = new Set<number>();
  for (const r of verified) {
    if (seen.has(r.year)) {
      throw new Error(`Duplicate verified ban records for region "${regionId}", year ${r.year}`);
    }
    seen.add(r.year);
  }

  const year = Number(today.slice(0, 4));
  const current = verified.find((r) => r.year === year);
  const previous = verified.find((r) => r.year === year - 1);

  if (current) {
    // Previous year's periods that run past New Year are still in force in January.
    const spill = (previous?.periods ?? []).filter((p) => p.to >= today);
    const period = strictest([...current.periods, ...spill], today);
    if (period) {
      const record = current.periods.includes(period) ? current : (previous as BanRecord);
      return { kind: period.scope === 'full' ? 'banned' : 'partial', year, period, record };
    }
    const next = current.periods
      .filter((p) => p.from > today)
      .sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0))[0];
    return next ? { kind: 'allowed', year, record: current, next } : { kind: 'allowed', year, record: current };
  }

  if (previous) {
    const shifted = previous.periods.map((p) => ({ ...p, from: shiftYear(p.from, 1), to: shiftYear(p.to, 1) }));
    const period = strictest(shifted, today);
    if (period) {
      return {
        kind: 'reference',
        lastYear: year - 1,
        wouldBe: period.scope === 'full' ? 'banned' : 'partial',
        period,
        record: previous,
      };
    }
    return { kind: 'reference', lastYear: year - 1, wouldBe: 'free', record: previous };
  }

  return { kind: 'unknown' };
}
