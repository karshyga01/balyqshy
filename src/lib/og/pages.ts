// Pages that get their own Open Graph card (spec §6.7: links shared in WhatsApp/Telegram unfold into a
// card): home, section indexes, ban pages, forecast pages, fish pages, places pages, tackle sets, tools and published articles, in ru and kk. The text
// is the page's own heading (same i18n keys as the page). Other pages (privacy, contacts, 404) use the
// home card of their language (see Base.astro).
import { t } from '../../i18n';
import { localizedPath } from '../../i18n/routes';
import { articlePath, sectionIndexPath } from '../articles/links';
import { loadPublishedArticles } from '../articles/load';
import { BUILD_DAY, loadBanRegions } from '../bans/load';
import { loadFishes } from '../fish/load';
import { calendarMonths, calendarYears } from '../moon/calendar';
import { loadPlaces } from '../places/load';
import { placesTitle } from '../places/meta';
import { loadTackle } from '../tackle/load';
import { LANGS, type Lang } from '../types';
import type { OgCard } from './render';

export interface OgPage extends OgCard {
  /** Site-relative path of the page. */
  path: string;
}

export async function ogPages(): Promise<OgPage[]> {
  const year = Number(BUILD_DAY.slice(0, 4));
  const moonYears = calendarYears(calendarMonths(BUILD_DAY));
  const pages: OgPage[] = [];
  for (const lang of LANGS) {
    pages.push(
      { path: localizedPath('home', lang), lang, kicker: t(lang, 'site.tagline'), title: t(lang, 'site.description') },
      { path: localizedPath('bans', lang), lang, kicker: t(lang, 'nav.bans'), title: t(lang, 'ban.index.h1', { year }) },
      { path: localizedPath('forecasts', lang), lang, kicker: t(lang, 'nav.forecast'), title: t(lang, 'forecast.index.h1') },
      { path: sectionIndexPath('pravila', lang), lang, kicker: t(lang, 'nav.rules'), title: t(lang, 'article.rules.h1') },
      { path: sectionIndexPath('gaidy', lang), lang, kicker: t(lang, 'nav.guides'), title: t(lang, 'article.guides.h1') },
      { path: localizedPath('fishes', lang), lang, kicker: t(lang, 'nav.fish'), title: t(lang, 'fish.index.h1') },
      // The 12 month pages of «Что клюёт» share this card (BitingPage passes it), so it names no month.
      { path: localizedPath('biting', lang), lang, kicker: t(lang, 'site.name'), title: t(lang, 'nav.biting') },
      { path: localizedPath('checklist', lang), lang, kicker: t(lang, 'nav.checklist'), title: t(lang, 'checklist.h1') },
      // The month pages of the moon calendar share this card (MoonCalendarPage passes it), so it names no month.
      { path: localizedPath('moonCalendar', lang), lang, kicker: t(lang, 'nav.moon'), title: t(lang, 'moon.h1.index', { years: moonYears }) },
    );
    pages.push({ path: localizedPath('places', lang), lang, kicker: t(lang, 'nav.places'), title: t(lang, 'places.index.h1') });
    for (const { city, places } of (await loadPlaces(lang)).cities) {
      pages.push({
        path: localizedPath('placesCity', lang, city.slug[lang]),
        lang,
        kicker: t(lang, 'nav.places'),
        title: placesTitle(lang, city.nameIn[lang], places),
      });
    }
    pages.push({ path: localizedPath('tackle', lang), lang, kicker: t(lang, 'nav.tackle'), title: t(lang, 'tackle.index.h1') });
    for (const { id, set } of await loadTackle(lang)) {
      pages.push({ path: localizedPath('tackleSet', lang, id), lang, kicker: t(lang, 'nav.tackle'), title: set.title[lang] });
    }
    for (const fish of await loadFishes()) {
      const name = fish.name[lang];
      pages.push({
        path: localizedPath('fish', lang, fish.id),
        lang,
        kicker: t(lang, 'nav.fish'),
        title: t(lang, fish.protected ? 'fish.h1.protected' : 'fish.h1', { name }),
      });
    }
    for (const { region, cities } of await loadBanRegions(lang)) {
      pages.push({
        path: localizedPath('ban', lang, region.slug[lang]),
        lang,
        kicker: t(lang, 'nav.bans'),
        title: t(lang, 'ban.h1', { where: region.nameIn[lang], year }),
      });
      for (const city of cities) {
        pages.push({
          path: localizedPath('forecast', lang, city.slug[lang]),
          lang,
          kicker: t(lang, 'nav.forecast'),
          // Same heading as ForecastPage: ru uses the locative, kk the nominative.
          title: t(lang, 'forecast.h1', { city: lang === 'ru' ? city.nameIn.ru : city.name.kk }),
        });
      }
    }
  }
  for (const a of await loadPublishedArticles()) {
    pages.push({
      path: articlePath(a),
      lang: a.lang as Lang,
      kicker: t(a.lang, a.section === 'pravila' ? 'nav.rules' : 'nav.guides'),
      title: a.entry.data.title,
    });
  }
  return pages;
}
