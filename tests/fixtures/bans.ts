import type { BanPeriod, BanRecord, BanSource } from '../../src/lib/types';

export const source: BanSource = {
  id: 'order-1',
  title: 'Приказ',
  url: 'https://adilet.zan.kz/rus/docs/example',
  date: '2026-01-15',
};

export function period(from: string, to: string, scope: 'full' | 'partial', extra: Partial<BanPeriod> = {}): BanPeriod {
  return {
    from,
    to,
    scope,
    where: { ru: 'Все водоёмы', kk: 'Барлық су айдындары' },
    what: { ru: 'Любительское рыболовство', kk: 'Әуесқой балық аулау' },
    sourceId: 'order-1',
    ...extra,
  };
}

export function record(year: number, verification: 'draft' | 'verified', periods: BanPeriod[], regionId = 'karaganda'): BanRecord {
  return { regionId, year, verification, periods, sources: [source], checkedAt: `${year}-01-20` };
}

export const fullPeriod = period('2026-04-01', '2026-05-31', 'full');
export const partialPeriod = period('2026-06-01', '2026-06-20', 'partial');

/** karaganda, 2026 verified: full 04-01..05-31, partial 06-01..06-20. */
export const rec2026 = record(2026, 'verified', [fullPeriod, partialPeriod]);
export const recs: BanRecord[] = [rec2026];
export const draft2027 = record(2027, 'draft', [period('2027-04-10', '2027-05-10', 'full')]);
