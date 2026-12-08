import { describe, expect, test } from 'vitest';
import { localizedPath } from '../../src/i18n/routes';
import { t, dictionaries } from '../../src/i18n';
import { ru } from '../../src/i18n/ru';
import { kk } from '../../src/i18n/kk';

describe('localizedPath', () => {
  test('ru ban path', () =>
    expect(localizedPath('ban', 'ru', 'karagandinskaya-oblast')).toBe('/zaprety/karagandinskaya-oblast/'));
  test('kk ban path', () =>
    expect(localizedPath('ban', 'kk', 'qaragandy-oblysy')).toBe('/kk/tyiym/qaragandy-oblysy/'));
  test('home', () => {
    expect(localizedPath('home', 'ru')).toBe('/');
    expect(localizedPath('home', 'kk')).toBe('/kk/');
  });

  test('section index pages', () => {
    expect(localizedPath('bans', 'ru')).toBe('/zaprety/');
    expect(localizedPath('bans', 'kk')).toBe('/kk/tyiym/');
    expect(localizedPath('forecasts', 'ru')).toBe('/klev/');
    expect(localizedPath('forecasts', 'kk')).toBe('/kk/qabu/');
    expect(localizedPath('rules', 'ru')).toBe('/pravila/');
    expect(localizedPath('rules', 'kk')).toBe('/kk/erezheler/');
    expect(localizedPath('guides', 'ru')).toBe('/gaidy/');
    expect(localizedPath('guides', 'kk')).toBe('/kk/nusqaulyqtar/');
    expect(localizedPath('privacy', 'ru')).toBe('/konfidentsialnost/');
    expect(localizedPath('privacy', 'kk')).toBe('/kk/qupialylyq/');
    expect(localizedPath('contacts', 'ru')).toBe('/kontakty/');
    expect(localizedPath('contacts', 'kk')).toBe('/kk/baylanys/');
  });

  test('forecast detail pages', () => {
    expect(localizedPath('forecast', 'ru', 'karaganda')).toBe('/klev/karaganda/');
    expect(localizedPath('forecast', 'kk', 'qaragandy')).toBe('/kk/qabu/qaragandy/');
  });

  test('article path carries its section explicitly', () => {
    expect(localizedPath('article', 'ru', 'pravila-rybalki-na-ldu', 'pravila')).toBe('/pravila/pravila-rybalki-na-ldu/');
    expect(localizedPath('article', 'ru', 'zimnyaya-rybalka-dlya-novichka', 'gaidy')).toBe(
      '/gaidy/zimnyaya-rybalka-dlya-novichka/',
    );
    expect(localizedPath('article', 'kk', 'muz-ustindegi-erezheler', 'pravila')).toBe(
      '/kk/erezheler/muz-ustindegi-erezheler/',
    );
    expect(localizedPath('article', 'kk', 'qysqy-balyq-aulau', 'gaidy')).toBe('/kk/nusqaulyqtar/qysqy-balyq-aulau/');
  });

  test('article section path equals the section index path plus slug', () => {
    for (const lang of ['ru', 'kk'] as const) {
      expect(localizedPath('article', lang, 'x', 'pravila')).toBe(`${localizedPath('rules', lang)}x/`);
      expect(localizedPath('article', lang, 'x', 'gaidy')).toBe(`${localizedPath('guides', lang)}x/`);
    }
  });

  test('fish reference and «Что клюёт» pages', () => {
    expect(localizedPath('fishes', 'ru')).toBe('/ryby/');
    expect(localizedPath('fishes', 'kk')).toBe('/kk/balyqtar/');
    expect(localizedPath('fish', 'ru', 'shchuka')).toBe('/ryby/shchuka/');
    expect(localizedPath('fish', 'kk', 'shchuka')).toBe('/kk/balyqtar/shchuka/');
    expect(localizedPath('biting', 'ru')).toBe('/chto-klyuet/');
    expect(localizedPath('biting', 'kk')).toBe('/kk/ne-qabady/');
    expect(localizedPath('bitingMonth', 'ru', 'dekabr')).toBe('/chto-klyuet/dekabr/');
    expect(localizedPath('bitingMonth', 'kk', 'zheltoqsan')).toBe('/kk/ne-qabady/zheltoqsan/');
    expect(() => localizedPath('fish', 'ru')).toThrow();
    expect(() => localizedPath('bitingMonth', 'kk')).toThrow();
  });

  test('places: index and city pages', () => {
    expect(localizedPath('places', 'ru')).toBe('/mesta/');
    expect(localizedPath('places', 'kk')).toBe('/kk/orindar/');
    expect(localizedPath('placesCity', 'ru', 'karaganda')).toBe('/mesta/karaganda/');
    expect(localizedPath('placesCity', 'kk', 'qaragandy')).toBe('/kk/orindar/qaragandy/');
    expect(() => localizedPath('placesCity', 'ru')).toThrow();
  });

  test('tools: checklist and moon calendar', () => {
    expect(localizedPath('checklist', 'ru')).toBe('/chek-list/');
    expect(localizedPath('checklist', 'kk')).toBe('/kk/tizim/');
    expect(localizedPath('moonCalendar', 'ru')).toBe('/lunnyj-kalendar/');
    expect(localizedPath('moonCalendar', 'kk')).toBe('/kk/ay-kuntizbesi/');
    expect(localizedPath('moonMonth', 'ru', '2027-01')).toBe('/lunnyj-kalendar/2027-01/');
    expect(localizedPath('moonMonth', 'kk', '2027-01')).toBe('/kk/ay-kuntizbesi/2027-01/');
    expect(() => localizedPath('moonMonth', 'ru')).toThrow();
  });

  test('detail routes require a slug, article requires a section', () => {
    expect(() => localizedPath('ban', 'ru')).toThrow();
    expect(() => localizedPath('forecast', 'kk')).toThrow();
    expect(() => localizedPath('article', 'ru', 'some-slug')).toThrow();
  });

  test('rejects malformed slugs', () => {
    expect(() => localizedPath('ban', 'ru', 'Bad Slug')).toThrow();
    expect(() => localizedPath('ban', 'ru', '../x')).toThrow();
  });
});

describe('dictionaries', () => {
  test('kk has exactly the keys of ru, all non-empty', () => {
    expect(Object.keys(kk).sort()).toEqual(Object.keys(ru).sort());
    for (const dict of [ru, kk]) {
      for (const [key, value] of Object.entries(dict)) {
        expect(value.trim(), key).not.toBe('');
      }
    }
  });

  test('placeholders are the same in ru and kk for every key', () => {
    const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    for (const key of Object.keys(ru) as (keyof typeof ru)[]) {
      expect(placeholders(kk[key]), key).toEqual(placeholders(ru[key]));
    }
  });

  test('required keys exist', () => {
    const required = [
      'nav.bans',
      'nav.forecast',
      'nav.rules',
      'nav.guides',
      'lang.ru',
      'lang.kk',
      'ban.status.banned',
      'ban.status.partial',
      'ban.status.allowed',
      'ban.status.reference',
      'ban.status.unknown',
      'bite.1',
      'bite.2',
      'bite.3',
      'bite.4',
      'bite.5',
      'bite.reason.pressure',
      'bite.reason.wind',
      'bite.reason.temp',
      'bite.reason.precip',
      'bite.reason.moon',
      'bite.reason.good',
      'forecast.unavailable',
      'forecast.updatedAt',
      'met.attribution',
      'cookie.text',
      'cookie.accept',
      'disclaimer',
    ];
    for (const key of required) expect(Object.keys(ru), key).toContain(key);
  });

  test('dictionaries map is keyed by lang', () => {
    expect(dictionaries.ru).toBe(ru);
    expect(dictionaries.kk).toBe(kk);
  });
});

describe('t', () => {
  test('returns the string for the language', () => {
    expect(t('ru', 'ban.status.unknown')).toBe('Данные уточняются');
    expect(t('ru', 'forecast.unavailable')).toBe('Прогноз временно недоступен');
    expect(t('ru', 'met.attribution')).toBe('Данные погоды: MET Norway, CC BY 4.0');
    expect(t('ru', 'cookie.accept')).toBe('Принять');
    expect(t('kk', 'met.attribution')).toContain('MET Norway, CC BY 4.0');
    expect(t('kk', 'ban.status.unknown')).not.toBe(t('ru', 'ban.status.unknown'));
  });

  test('disclaimer keeps the {doc} placeholder when no params given', () => {
    expect(t('ru', 'disclaimer')).toBe(
      'Информация справочная. Официальный источник — {doc}. Проверяйте перед выездом.',
    );
    expect(t('kk', 'disclaimer')).toContain('{doc}');
  });

  test('fills placeholders from params', () => {
    expect(t('ru', 'disclaimer', { doc: 'приказ № 78' })).toBe(
      'Информация справочная. Официальный источник — приказ № 78. Проверяйте перед выездом.',
    );
    expect(t('kk', 'disclaimer', { doc: '№ 78 бұйрық' })).toContain('№ 78 бұйрық');
    expect(t('ru', 'ban.status.reference', { year: 2027, prevYear: 2026 })).toContain('2027');
  });

  test('unknown placeholders are left intact', () => {
    expect(t('ru', 'disclaimer', { other: 'x' })).toContain('{doc}');
  });
});
