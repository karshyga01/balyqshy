// View model for ban pages: pages render only what this returns; all texts come from the dictionaries.
// `createBanView` takes the translator as a parameter so the client status island can reuse it with a
// handful of embedded strings instead of shipping both dictionaries.
import { t, type DictKey } from '../../i18n';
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
  /** Year of the shown record (the `periods` table). */
  periodsYear?: number;
  /** Notes and fines of the shown record, in the page language. */
  notes?: string;
  fines?: string;
  /** Verified record of `today`'s year when the shown record is another one (last year's ban still in force). */
  current?: { year: number; periods: BanPeriodView[]; notes?: string; checkedAt: ISODate };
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

/** 'YYYY-MM-DD' → 'DD.MM'. */
export function formatDayMonth(d: ISODate): string {
  const [, m, day] = d.split('-');
  return `${day}.${m}`;
}

/**
 * Attributes of a build-time status element (HomeBan, RegionBan, BanIndex chip) for the stale-green guard
 * (src/components/bans/staleGreen.ts): the day it was built for and the neutral text shown once that day is
 * over, «Статус на DD.MM — откройте страницу области» (`chip`: the short «Статус на DD.MM» of the index).
 */
export function staleGreenAttrs(lang: Lang, day: ISODate, chip = false): { 'data-ban-day': ISODate; 'data-stale': string } {
  return { 'data-ban-day': day, 'data-stale': t(lang, chip ? 'ban.stale.chip' : 'ban.stale', { date: formatDayMonth(day) }) };
}

export type Translate = (key: DictKey, params?: Record<string, string | number>) => string;

/** Every dictionary key `createBanView` reads; the status island embeds exactly these. */
export const BAN_VIEW_KEYS = [
  'ban.status.banned',
  'ban.status.partial',
  'ban.status.allowed',
  'ban.status.reference',
  'ban.status.unknown',
  'ban.until',
  'ban.next',
  'ban.reference.notPublished',
  'ban.reference.banned',
  'ban.reference.partial',
  'ban.reference.free',
  'ban.doc.unknown',
  'disclaimer',
] as const satisfies readonly DictKey[];

const byFrom = (a: BanPeriod, b: BanPeriod) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0);

export function buildBanView(
  status: BanStatus,
  lang: Lang,
  region: Region,
  today: ISODate,
  regionRecords: BanRecord[],
): BanView {
  return createBanView((key, params) => t(lang, key, params), status, lang, region, today, regionRecords);
}

/** `buildBanView` with an explicit translator `tr` (must cover BAN_VIEW_KEYS in `lang`). */
export function createBanView(
  tr: Translate,
  status: BanStatus,
  lang: Lang,
  region: Pick<Region, 'id'>,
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
  const table = (r: BanRecord) => [...r.periods].sort(byFrom).map(toView);
  const periods = shown ? table(shown) : [];

  const year = Number(today.slice(0, 4));
  const currentRecord = records.find((r) => r.verification === 'verified' && r.year === year);
  const current =
    currentRecord && shown && currentRecord !== shown
      ? {
          year,
          periods: table(currentRecord),
          checkedAt: currentRecord.checkedAt,
          ...(currentRecord.notes ? { notes: currentRecord.notes[lang] } : {}),
        }
      : undefined;

  const docSource = active[0]?.source ?? (shown ? shown.sources[0] : undefined);
  const doc = docSource ? docSource.title : tr('ban.doc.unknown');
  const disclaimer = tr('disclaimer', { doc });
  const asOf = today;
  const base = {
    asOf,
    periods,
    active,
    disclaimer,
    ...(shown ? { periodsYear: shown.year } : {}),
    ...(shown?.notes ? { notes: shown.notes[lang] } : {}),
    ...(shown?.fines ? { fines: shown.fines[lang] } : {}),
    ...(current ? { current } : {}),
  };

  switch (status.kind) {
    case 'banned':
    case 'partial':
      return {
        ...base,
        tone: status.kind === 'banned' ? 'red' : 'amber',
        headline: tr(status.kind === 'banned' ? 'ban.status.banned' : 'ban.status.partial'),
        subline: tr('ban.until', { date: active[0].to }),
        checkedAt: status.record.checkedAt,
      };
    case 'allowed':
      return {
        ...base,
        tone: 'green',
        headline: tr('ban.status.allowed'),
        ...(status.next ? { subline: tr('ban.next', { date: formatDate(status.next.from) }) } : {}),
        checkedAt: status.record.checkedAt,
      };
    case 'reference':
      return {
        ...base,
        tone: 'neutral',
        headline: tr(`ban.reference.${status.wouldBe}`),
        banner: `${tr('ban.status.reference', { year, prevYear: status.lastYear })} ${tr('ban.reference.notPublished', { year })}`,
        checkedAt: status.record.checkedAt,
      };
    case 'unknown':
      return { ...base, tone: 'neutral', headline: tr('ban.status.unknown') };
  }
}
