// Stale-green guard. HomeBan, RegionBan (forecast pages) and the /zaprety/ index show ban statuses computed on
// the build day, labelled «на DD.MM». Deploys rebuild them every few hours, but if deploys stop (Actions
// minutes run out, a data error) a page can be served for days, and a ban that starts meanwhile would leave a
// green «можно» on screen: the worst thing this site can show (spec §1, anti-goals). So once the device's date
// in Kazakhstan is after the build day, every green status turns neutral with «Статус на DD.MM — откройте
// страницу области»; its link to the region's ban page (which has the live status island) stays.
//
// Markup (staleGreenAttrs in src/lib/bans/view.ts): the element with `data-tone` also carries `data-ban-day`
// (the build day) and `data-stale` (the neutral text). The text goes into its [data-stale-label] child, or
// into the element itself; [data-stale-hide] children are hidden in place. Text and tone swap in place, so
// nothing moves. Without JS the status keeps its «на DD.MM» label.
import { todayInKz } from '../../lib/dates';
import { isLaterDay } from '../../lib/bans/stale';
import type { ISODate } from '../../lib/types';

/** Apply the rule to one status element; `today` is the device's date in Kazakhstan. */
export function guardGreen(el: HTMLElement, today: ISODate): void {
  const day = el.dataset.banDay;
  const stale = el.dataset.tone === 'green' && !!day && isLaterDay(today, day);
  // The home picker reuses one element for every city: undo a previous city's hiding first.
  el.querySelectorAll<HTMLElement>('[data-stale-hide]').forEach((n) => {
    n.style.visibility = stale ? 'hidden' : '';
  });
  if (!stale) return;
  el.dataset.tone = 'neutral';
  (el.querySelector<HTMLElement>('[data-stale-label]') ?? el).textContent = el.dataset.stale ?? '';
}

/** Apply the rule to every status element of the page. */
export function guardAllGreen(today: ISODate = todayInKz(new Date())): void {
  document.querySelectorAll<HTMLElement>('[data-ban-day]').forEach((el) => guardGreen(el, today));
}
