// View model for ban pages: pages render only what this returns; all texts come from the dictionaries.
import { t } from '../../i18n';
import { shiftYear } from '../dates';
import type { BanPeriod, BanRecord, BanSource, BanStatus, ISODate, Lang, Region } from '../types';

export interface BanPeriodView {
  scope: 'full' | 'partial';
  from: string;
  to: string;
  where: string;
  what: string;
  allowed?: string;
  source: BanSource;
}

export interface BanView {
  tone: 'red' | 'amber' | 'green' | 'neutral';
  headline: string;
  subline?: string;
  asOf: ISODate;
  banner?: string;
  /** Table: all periods of the shown record (for reference mode: last year's, unshifted). */
  periods: BanPeriodView[];
  /** Every period in force today, strictest first; a second simultaneous restriction is never hidden. */
  active: BanPeriodView[];
  disclaimer: string;
  checkedAt?: ISODate;
}

/** 'YYYY-MM-DD' → 'DD.MM.YYYY'. */
export function formatDate(d: ISODate): string {
  const [y, m, day] = d.split('-');
  return `${day}.${m}.${y}`;
}

export function buildBanView(
  status: BanStatus,
  lang: Lang,
  region: Region,
  today: ISODate,
  regionRecords: BanRecord[],
): BanView {
  const records = regionRecords.filter((r) => r.regionId === region.id);
  const shown = status.kind === 'unknown' ? undefined : status.record;

  const sourceOf = (p: BanPeriod): BanSource => {
    const owner = records.find((r) => r.periods.includes(p));
    for (const r of [owner, shown, ...records]) {
      const s = r?.sources.find((x) => x.id === p.sourceId);
      if (s) return s;
    }
    throw new Error(`Ban period ${p.from}..${p.to} of region "${region.id}": unknown sourceId "${p.sourceId}"`);
  };

  const toView = (p: BanPeriod): BanPeriodView => ({
    scope: p.scope,
    from: formatDate(p.from),
    to: formatDate(p.to),
    where: p.where[lang],
    what: p.what[lang],
    ...(p.allowed ? { allowed: p.allowed[lang] } : {}),
    source: sourceOf(p),
  });

  // Reference mode: status.active holds last year's periods shifted +1 year; show the original dates.
  const unshift = (p: BanPeriod): BanPeriod =>
    status.kind !== 'reference'
      ? p
      : (status.record.periods.find(
          (o) =>
            o.scope === p.scope &&
            o.sourceId === p.sourceId &&
            shiftYear(o.from, 1) === p.from &&
            shiftYear(o.to, 1) === p.to,
        ) ?? p);
  const activePeriods =
    status.kind === 'unknown' || status.kind === 'allowed' ? [] : status.active.map(unshift);
  const active = activePeriods.map(toView);
  const periods = shown ? [...shown.periods].sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0)).map(toView) : [];

  const docSource = active[0]?.source ?? (shown ? shown.sources[0] : undefined);
  const doc = docSource ? docSource.title : t(lang, 'ban.doc.unknown');
  const disclaimer = t(lang, 'disclaimer', { doc });
  const asOf = today;
  const base = { asOf, periods, active, disclaimer };

  switch (status.kind) {
    case 'banned':
    case 'partial':
      return {
        ...base,
        tone: status.kind === 'banned' ? 'red' : 'amber',
        headline: t(lang, status.kind === 'banned' ? 'ban.status.banned' : 'ban.status.partial'),
        subline: t(lang, 'ban.until', { date: active[0].to }),
        checkedAt: status.record.checkedAt,
      };
    case 'allowed':
      return {
        ...base,
        tone: 'green',
        headline: t(lang, 'ban.status.allowed'),
        ...(status.next ? { subline: t(lang, 'ban.next', { date: formatDate(status.next.from) }) } : {}),
        checkedAt: status.record.checkedAt,
      };
    case 'reference': {
      const year = today.slice(0, 4);
      const banner = `${t(lang, 'ban.status.reference', { year, prevYear: status.lastYear })} ${t(lang, 'ban.reference.notPublished', { year })}`;
      return {
        ...base,
        tone: 'neutral',
        headline: t(lang, `ban.reference.${status.wouldBe === 'free' ? 'free' : status.wouldBe}`),
        banner,
        checkedAt: status.record.checkedAt,
      };
    }
    case 'unknown':
      return { ...base, tone: 'neutral', headline: t(lang, 'ban.status.unknown') };
  }
}
