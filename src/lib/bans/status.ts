// Fishing-ban status. Safety-critical: a wrong "allowed" can get a reader fined,
// so every uncertain case degrades to 'reference' or 'unknown', never to 'allowed'.
// Invariant (schema): a period belongs to the record of the year it starts in and may end in the next year.
import { shiftYear } from '../dates';
import type { BanPeriod, BanRecord, BanStatus, ISODate } from '../types';

/** All periods covering `day` (inclusive), strictest first: full before partial, then earlier `from`. */
function covering(periods: BanPeriod[], day: ISODate): BanPeriod[] {
  return periods
    .filter((p) => p.from <= day && day <= p.to)
    .sort((a, b) => {
      if (a.scope !== b.scope) return a.scope === 'full' ? -1 : 1;
      return a.from < b.from ? -1 : a.from > b.from ? 1 : 0;
    });
}

function inForce(year: number, active: BanPeriod[], record: BanRecord): BanStatus | undefined {
  const first = active[0];
  if (!first) return undefined;
  return { kind: first.scope === 'full' ? 'banned' : 'partial', year, period: first, active, record };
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
    const active = covering([...current.periods, ...spill], today);
    const first = active[0];
    if (first) return inForce(year, active, current.periods.includes(first) ? current : (previous as BanRecord)) as BanStatus;
    const next = current.periods
      .filter((p) => p.from > today)
      .sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0))[0];
    return next ? { kind: 'allowed', year, record: current, next } : { kind: 'allowed', year, record: current };
  }

  if (previous) {
    // A verified ban from last year that still runs today is real, not a reference.
    const real = inForce(year - 1, covering(previous.periods, today), previous);
    if (real) return real;

    const shifted = previous.periods.map((p) => ({ ...p, from: shiftYear(p.from, 1), to: shiftYear(p.to, 1) }));
    const active = covering(shifted, today);
    const first = active[0];
    return {
      kind: 'reference',
      lastYear: year - 1,
      wouldBe: !first ? 'free' : first.scope === 'full' ? 'banned' : 'partial',
      ...(first ? { period: first } : {}),
      active,
      record: previous,
    };
  }

  return { kind: 'unknown' };
}
