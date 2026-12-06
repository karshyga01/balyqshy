// Live status island. The status block is built at deploy time «на DD.MM.YYYY»; the page may be
// served for days, so this script recomputes the status for today's date in Kazakhstan with the
// same logic (src/lib/bans) and refreshes the block when today is a later day than the build day.
// A device whose clock is behind (an earlier date) keeps the build-time block: a wrong phone date must
// never turn a correct red status into an older day's green. Without JS the build-time block stays,
// labelled with its date.
import { fill, type DictKey } from '../../i18n';
import { getBanStatus } from '../../lib/bans/status';
import { isLaterDay } from '../../lib/bans/stale';
import { createBanView, formatDate, type BanPeriodView } from '../../lib/bans/view';
import { todayInKz } from '../../lib/dates';
import type { BanRecord, ISODate, Lang } from '../../lib/types';

/** Contents of <script type="application/json" id="ban-data"> (see BanStatus.astro). */
export interface BanIslandData {
  lang: Lang;
  regionId: string;
  asOf: ISODate;
  records: BanRecord[];
  strings: Partial<Record<DictKey, string>>;
}

type Tr = (key: DictKey, params?: Record<string, string | number>) => string;

/** Set the text of `sel` inside `root`; hide it (or its [data-ban-box] wrapper) when there is none. */
function put(root: ParentNode, sel: string, text?: string) {
  const el = root.querySelector<HTMLElement>(sel);
  if (!el) return;
  el.textContent = text ?? '';
  (el.closest<HTMLElement>('[data-ban-box]') ?? el).hidden = !text;
}

function row(template: HTMLTemplateElement, p: BanPeriodView, tr: Tr): Node {
  const li = template.content.firstElementChild!.cloneNode(true) as HTMLElement;
  const f = (name: string) => `[data-ban-row="${name}"]`;
  li.dataset.scope = p.scope;
  put(li, f('scope'), tr(`ban.scope.${p.scope}`));
  put(li, f('dates'), `${p.from} – ${p.to}`);
  put(li, f('where'), p.where);
  put(li, f('what'), p.what);
  put(li, f('allowed'), p.allowed);
  return li;
}

function refresh(data: BanIslandData, today: ISODate) {
  const tr: Tr = (key, params) => fill(data.strings[key] ?? '', params);
  const status = getBanStatus(data.records, data.regionId, today);
  const v = createBanView(tr, status, data.lang, { id: data.regionId }, today, data.records);
  const f = (name: string) => `[data-ban="${name}"]`;

  document.querySelector<HTMLElement>(f('status'))!.dataset.tone = v.tone;
  put(document, f('asof'), tr('ban.asOf', { date: formatDate(today) }));
  put(document, f('banner'), v.banner);
  put(document, f('headline'), v.headline);
  put(document, f('subline'), v.subline);
  put(document, f('active-title'), v.active.length ? tr(v.banner ? 'ban.active.reference' : 'ban.active.title') : '');
  const template = document.querySelector<HTMLTemplateElement>(f('row'))!;
  document.querySelector(f('active'))!.replaceChildren(...v.active.map((p) => row(template, p, tr)));
  put(document, f('checked'), v.checkedAt && tr('ban.checkedAt', { date: formatDate(v.checkedAt) }));
  put(document, f('disclaimer'), v.disclaimer);
}

const source = document.getElementById('ban-data');
if (source) {
  const data = JSON.parse(source.textContent ?? '') as BanIslandData;
  const today = todayInKz(new Date());
  if (isLaterDay(today, data.asOf)) refresh(data, today);
}
