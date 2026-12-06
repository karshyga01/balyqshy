// FAQ of a ban page (visible on the page and as FAQPage JSON-LD), built only from the BanView.
import { t } from '../../i18n';
import type { Lang } from '../types';
import type { BanPeriodView, BanView } from './view';

export interface FaqItem {
  question: string;
  answer: string;
}

const dates = (p: BanPeriodView) => `${p.from} – ${p.to}`;

export function buildBanFaq(view: BanView, lang: Lang): FaqItem[] {
  const all = [...view.periods, ...(view.current?.periods ?? [])];
  const unknown = t(lang, 'ban.faq.unknown');

  const when = all.length
    ? [view.banner, ...all.map((p) => `${dates(p)} — ${p.where}: ${p.what}.`)].filter(Boolean).join(' ')
    : unknown;

  const exceptions = all.filter((p) => p.allowed).map((p) => `${dates(p)} — ${p.where}: ${p.allowed}.`);
  const allowed = !all.length ? unknown : exceptions.length ? exceptions.join(' ') : t(lang, 'ban.faq.allowed.none');

  return [
    { question: t(lang, 'ban.faq.when'), answer: when },
    { question: t(lang, 'ban.faq.allowed'), answer: allowed },
    { question: t(lang, 'ban.faq.fines'), answer: view.fines ?? t(lang, 'ban.faq.fines.none') },
  ];
}
