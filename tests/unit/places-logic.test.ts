// Places catalogue (/mesta/): the schema, the owner's publishing rule (price, contacts and the sources of paid
// places only after verification) and the page rendering. Fake data only; real files: places-data.test.ts.
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, test } from 'vitest';
import PlacesCityPage from '../../src/components/places/PlacesCityPage.astro';
import PlacesIndex from '../../src/components/places/PlacesIndex.astro';
import type { PlaceCity } from '../../src/lib/places/load';
import { joinList, placesDescription, placesTitle } from '../../src/lib/places/meta';
import { distanceKm, priceOrContactIn, wordCount } from '../../src/lib/places/text';
import {
  contactLinks,
  featuresOf,
  hasPage,
  isListed,
  mapLinks,
  placeDetails,
  placeRefErrors,
  placesByKind,
  showsPriceAndContacts,
} from '../../src/lib/places/view';
import { placesFileSchema } from '../../src/lib/schemas';
import type { City, Fish, Place, PlacesFile, Region, Waterbody } from '../../src/lib/types';

const words = (n: number) => Array.from({ length: n }, (_, i) => `слово${i}`).join(' ');

const free: Place = {
  id: 'reka',
  name: { ru: 'Река у села' },
  kind: 'free',
  waterbody: 'nura',
  area: '20 км к северу от города.',
  lat: 49.9,
  lon: 73.2,
  fish: ['okun'],
  features: ['zimoy'],
  description: words(70),
  caution: 'Часть берега — заповедная зона.',
  verification: 'draft',
  checkedAt: '2026-12-08',
  sources: [{ title: 'Статья', url: 'https://example.com/free' }],
};
const paid: Place = {
  id: 'prud',
  name: { ru: 'Платный пруд' },
  kind: 'paid',
  area: '30 км к западу.',
  fish: ['karas'],
  features: ['domiki', 'nochevka'],
  description: words(70),
  price: 'Путёвка 5000 тг',
  contacts: { phone: '+7 701 234 56 78', whatsapp: '+7 701 234 56 79', instagram: 'prud_kz', website: 'https://www.prud.kz/' },
  verification: 'draft',
  checkedAt: '2026-12-08',
  sources: [{ title: 'Instagram пруда', url: 'https://www.instagram.com/prud_kz/' }],
};
const verified: Place = { ...paid, id: 'baza', kind: 'base', verification: 'verified' };
const file = (places: Place[]): PlacesFile => ({ cityId: 'karaganda', intro: { ru: words(160) }, places });

describe('placesFileSchema', () => {
  test('a valid file passes; unknown keys, kinds and features do not', () => {
    expect(placesFileSchema.safeParse(file([free, paid, verified])).success).toBe(true);
    expect(placesFileSchema.safeParse({ ...file([free]), extra: 1 }).success).toBe(false);
    expect(placesFileSchema.safeParse(file([{ ...free, kind: 'river' } as unknown as Place])).success).toBe(false);
    expect(placesFileSchema.safeParse(file([{ ...free, features: ['besplatno'] } as unknown as Place])).success).toBe(false);
  });

  test('a free place has no price or contacts', () => {
    const r = placesFileSchema.safeParse(file([{ ...free, price: '1000 тг' }]));
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].message).toMatch(/бесплатного места не бывает цены/);
    expect(placesFileSchema.safeParse(file([{ ...free, contacts: { phone: '+7 701 234 56 78' } }])).success).toBe(false);
  });

  test('intro 150–300 words, description 60–200 words', () => {
    expect(placesFileSchema.safeParse({ ...file([free]), intro: { ru: words(149) } }).success).toBe(false);
    expect(placesFileSchema.safeParse({ ...file([free]), intro: { ru: words(301) } }).success).toBe(false);
    expect(placesFileSchema.safeParse(file([{ ...free, description: words(59) }])).success).toBe(false);
    expect(placesFileSchema.safeParse(file([{ ...free, description: words(201) }])).success).toBe(false);
  });

  test('no price or contact in texts that are published at once', () => {
    const leak = (p: Partial<Place>) => placesFileSchema.safeParse(file([{ ...paid, ...p }])).success;
    expect(leak({ description: `${words(70)} Звоните +7 701 234 56 78.` })).toBe(false);
    expect(leak({ description: `${words(70)} Путёвка 3 000 тенге.` })).toBe(false);
    expect(leak({ area: 'Инстаграм @prud_kz' })).toBe(false);
    expect(leak({ caution: 'Пишите в WhatsApp' })).toBe(false);
    expect(placesFileSchema.safeParse({ ...file([free]), intro: { ru: `${words(160)} 2000 ₸` } }).success).toBe(false);
  });

  test('coordinates: both or neither, inside Kazakhstan', () => {
    const { lon: _lon, ...latOnly } = free;
    expect(placesFileSchema.safeParse(file([latOnly])).success).toBe(false);
    const { lat: _a, lon: _b, ...none } = free;
    expect(placesFileSchema.safeParse(file([none])).success).toBe(true);
    expect(placesFileSchema.safeParse(file([{ ...free, lat: 60 }])).success).toBe(false);
    expect(placesFileSchema.safeParse(file([{ ...free, lon: 30 }])).success).toBe(false);
  });

  test('contacts formats, sources, unique ids', () => {
    expect(placesFileSchema.safeParse(file([{ ...paid, contacts: { phone: '87012345678' } }])).success).toBe(false);
    expect(placesFileSchema.safeParse(file([{ ...paid, contacts: { instagram: '@prud' } }])).success).toBe(false);
    expect(placesFileSchema.safeParse(file([{ ...paid, contacts: { website: 'http://prud.kz' } }])).success).toBe(false);
    expect(placesFileSchema.safeParse(file([{ ...paid, contacts: {} }])).success).toBe(false);
    expect(placesFileSchema.safeParse(file([{ ...free, sources: [] }])).success).toBe(false);
    expect(placesFileSchema.safeParse(file([{ ...free, sources: [{ title: 'x', url: 'http://example.com' }] }])).success).toBe(false);
    expect(placesFileSchema.safeParse(file([{ ...free, fish: [] }])).success).toBe(false);
    expect(placesFileSchema.safeParse(file([free, free])).success).toBe(false);
  });

  test('a city file may have no places; a page needs 3 or more', () => {
    expect(placesFileSchema.safeParse(file([])).success).toBe(true);
    expect(hasPage(file([]))).toBe(false);
    expect(hasPage(file([free]))).toBe(false);
    expect(hasPage(file([free, paid]))).toBe(false);
    expect(hasPage(file([free, paid, verified]))).toBe(true);
    expect(isListed(file([free, paid]))).toBe(false);
    expect(isListed(file([free, paid, verified]))).toBe(true);
  });
});

describe('text helpers', () => {
  test('wordCount ignores dashes', () => {
    expect(wordCount('Есиль — река, 15 км')).toBe(4);
  });
  test('priceOrContactIn', () => {
    expect(priceOrContactIn('до 5 кг рыбы на человека')).toBeUndefined();
    expect(priceOrContactIn('шоссе Алаш, 240, 30 минут')).toBeUndefined();
    expect(priceOrContactIn('8 (701) 234-56-78')).toBe('телефон');
    expect(priceOrContactIn('+77012345678')).toBe('телефон');
    expect(priceOrContactIn('5000₸ в сутки')).toBe('цена');
    expect(priceOrContactIn('см. https://x.kz')).toBe('ссылка или мессенджер');
  });
  test('distanceKm', () => {
    // Astana → Karaganda ≈ 190 km.
    expect(distanceKm({ lat: 51.1283, lon: 71.4305 }, { lat: 49.8047, lon: 73.1094 })).toBeGreaterThan(180);
    expect(distanceKm({ lat: 51.1283, lon: 71.4305 }, { lat: 49.8047, lon: 73.1094 })).toBeLessThan(200);
  });
});

describe('owner rule: price and contacts only after verification', () => {
  test('free: no price, no contacts, sources shown', () => {
    expect(showsPriceAndContacts(free)).toBe(false);
    expect(placeDetails(free)).toEqual({ pending: false, contacts: [], sources: free.sources });
  });

  test('paid or base not verified: pending, nothing of price, contacts or sources', () => {
    for (const p of [paid, { ...paid, kind: 'base' as const }]) {
      expect(showsPriceAndContacts(p)).toBe(false);
      const d = placeDetails(p);
      expect(d).toEqual({ pending: true, contacts: [], sources: [] });
      expect(JSON.stringify(d)).not.toMatch(/5000|701|prud/);
    }
  });

  test('verified: price, contact links and sources', () => {
    expect(showsPriceAndContacts(verified)).toBe(true);
    const d = placeDetails(verified);
    expect(d.pending).toBe(false);
    expect(d.price).toBe('Путёвка 5000 тг');
    expect(d.sources).toEqual(verified.sources);
    expect(d.contacts).toEqual(contactLinks(verified.contacts));
  });

  test('contact links', () => {
    expect(contactLinks(verified.contacts)).toEqual([
      { key: 'phone', href: 'tel:+77012345678', text: '+7 701 234 56 78' },
      { key: 'whatsapp', href: 'https://wa.me/77012345679', text: '+7 701 234 56 79' },
      { key: 'instagram', href: 'https://www.instagram.com/prud_kz/', text: '@prud_kz' },
      { key: 'website', href: 'https://www.prud.kz/', text: 'prud.kz' },
    ]);
    expect(contactLinks(undefined)).toEqual([]);
  });
});

describe('page helpers', () => {
  test('sections in order free, paid, base; empty kinds left out', () => {
    expect(placesByKind([verified, free]).map((g) => g.kind)).toEqual(['free', 'base']);
  });
  test('features in vocabulary order', () => {
    expect(featuresOf([paid, free])).toEqual(['domiki', 'nochevka', 'zimoy']);
  });
  test('map links from coordinates only', () => {
    expect(mapLinks(free)).toEqual({
      twoGis: 'https://2gis.kz/geo/73.2%2C49.9?m=73.2%2C49.9%2F15',
      google: 'https://www.google.com/maps/search/?api=1&query=49.9%2C73.2',
    });
    expect(mapLinks(paid)).toBeUndefined();
  });
  test('cross-file references', () => {
    const refs = {
      cityIds: new Set(['karaganda']),
      fishIds: new Set(['okun', 'karas', 'osetr']),
      waterbodyIds: new Set(['nura']),
      protectedFishIds: new Set(['osetr']),
      cities: new Map([['karaganda', { lat: 49.8047, lon: 73.1094 }]]),
    };
    expect(placeRefErrors('karaganda', file([free, paid]), refs)).toEqual([]);
    expect(placeRefErrors('astana', file([free]), refs)[0]).toMatch(/не совпадает с именем файла/);
    expect(placeRefErrors('karaganda', file([{ ...free, fish: ['kit'] }]), refs)[0]).toMatch(/рыбы «kit» нет/);
    expect(placeRefErrors('karaganda', file([{ ...free, fish: ['osetr'] }]), refs)[0]).toMatch(/охраняемая/);
    expect(placeRefErrors('karaganda', file([{ ...free, waterbody: 'more' }]), refs)[0]).toMatch(/водоёма «more» нет/);
    // lat/lon swapped: far outside the city.
    expect(placeRefErrors('karaganda', file([{ ...free, lat: 53.2, lon: 49.9 }]), refs)[0]).toMatch(/км от города/);
  });
});

const city: City = {
  id: 'karaganda',
  slug: { ru: 'karaganda', kk: 'qaragandy' },
  name: { ru: 'Караганда', kk: 'Қарағанды' },
  nameIn: { ru: 'в Караганде', kk: 'Қарағандыда' },
  regionId: 'karaganda',
  lat: 49.8047,
  lon: 73.1094,
  description: { ru: 'x', kk: 'x' },
  nearbyWaters: ['nura'],
};
const region: Region = {
  id: 'karaganda',
  slug: { ru: 'karagandinskaya-oblast', kk: 'qaragandy-oblysy' },
  name: { ru: 'Карагандинская область', kk: 'Қарағанды облысы' },
  nameIn: { ru: 'в Карагандинской области', kk: 'Қарағанды облысында' },
  basins: ['nura-sarysu'],
};
const fish = new Map<string, Fish>(
  (['okun', 'karas'] as const).map((id) => [id, { id, name: { ru: id === 'okun' ? 'Окунь' : 'Карась', kk: id === 'okun' ? 'Алабұға' : 'Мөңке' } } as Fish]),
);
const waterbodies = new Map<string, Waterbody>([['nura', { id: 'nura', name: { ru: 'Река Нура', kk: 'Нұра өзені' } }]]);
const data: PlaceCity = { city, region, intro: { ru: words(160) }, places: [free, paid, { ...verified, fish: ['okun'] }] };

describe('title and description name only what the city has', () => {
  const name = (id: string) => ({ okun: 'Окунь', karas: 'Карась' })[id] ?? id;
  test('joinList', () => {
    expect(joinList('ru', ['a'])).toBe('a');
    expect(joinList('ru', ['a', 'b', 'c'])).toBe('a, b и c');
    expect(joinList('kk', ['a', 'b'])).toBe('a және b');
  });
  test('free places only: no paid ponds or bases promised', () => {
    expect(placesTitle('ru', 'в Атырау', [free, free])).toBe('Рыбалка в Атырау: бесплатные места');
    expect(placesTitle('kk', 'Атырауда', [free])).toBe('Атырауда балық аулау: тегін орындар');
    const d = placesDescription('ru', 'в Атырау', [free], name);
    expect(d).toBe('Где порыбачить в Атырау: бесплатные места. Рыба: окунь. Есть зимняя рыбалка.');
    expect(d).not.toMatch(/(?<!бес)плат|баз|домик|ночёвк/);
  });
  test('all kinds, fish and features of the city', () => {
    const all = [free, paid, verified];
    expect(placesTitle('ru', 'в Караганде', all)).toBe('Рыбалка в Караганде: бесплатные места, платные водоёмы и базы отдыха');
    expect(placesTitle('ru', 'в Туркестане', [paid])).toBe('Рыбалка в Туркестане: платные водоёмы');
    const d = placesDescription('ru', 'в Караганде', all, name);
    expect(d).toBe(
      'Где порыбачить в Караганде: бесплатные места, платные водоёмы и базы отдыха. Рыба: окунь, карась. Есть домики, ночёвка и зимняя рыбалка.',
    );
    const kk = placesDescription('kk', 'Қарағандыда', all, name);
    expect(kk).toMatch(/\. Үйшіктер, түнеу және қысқы балық аулау бар\.$/);
    expect(kk).not.toMatch(/\{\w+\}/);
  });
});

describe('PlacesCityPage', () => {
  test('ru: price and contacts of the verified place only; «уточняются» for the draft one', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(PlacesCityPage, { props: { lang: 'ru', data, fish, waterbodies } });
    expect(html).toMatch(/<h1[^>]*>Рыбалка в Караганде: бесплатные места, платные водоёмы и базы отдыха<\/h1>/);

    const card = (id: string) => {
      const start = html.indexOf(`data-place="${id}"`);
      expect(start, id).toBeGreaterThan(0);
      return html.slice(start, html.indexOf('</article>', start));
    };
    const draft = card('prud');
    expect(draft).toContain('Цены и контакты уточняются');
    expect(draft).not.toMatch(/5000|701|prud_kz|instagram\.com|wa\.me|tel:/);

    const base = card('baza');
    expect(base).not.toContain('Цены и контакты уточняются');
    expect(base).toContain('Путёвка 5000 тг');
    expect(base).toContain('href="tel:+77012345678"');
    expect(base).toContain('href="https://wa.me/77012345679"');
    expect(base).toContain('Цены и контакты проверены 08.12.2026');

    const river = card('reka');
    expect(river).toContain('data-place-caution');
    expect(river).toContain('Часть берега — заповедная зона.');
    expect(river).toContain('https://2gis.kz/geo/73.2%2C49.9');
    expect(river).toContain('rel="noopener"');
    expect(river).toContain('https://example.com/free');

    expect(html).toContain('href="/zaprety/karagandinskaya-oblast/"');
    expect(html).toContain('href="/klev/karaganda/"');
    expect(html).toContain('href="/ryby/okun/"');
    expect(html).toContain('href="#f-domiki"');
    expect(html).not.toMatch(/<script(?![^>]*application\/(ld\+)?json)/);
  });

  test('kk: template with data, RU texts linked; prices still hidden until verified', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(PlacesCityPage, { props: { lang: 'kk', data, fish, waterbodies } });
    expect(html).toContain('Қарағандыда балық аулау: тегін орындар, ақылы су айдындары және демалыс базалары');
    expect(html).toContain('data-places-ru-only');
    expect(html).toContain('href="/mesta/karaganda/#place-prud"');
    expect(html).toContain('Бағасы мен байланысы нақтылануда');
    expect(html).toContain('href="/kk/tyiym/qaragandy-oblysy/"');
    expect(html).toContain('href="/kk/qabu/qaragandy/"');
    const draft = html.slice(html.indexOf('data-place="prud"'));
    expect(draft.slice(0, draft.indexOf('</article>'))).not.toMatch(/701|prud_kz/);
  });
});

describe('PlacesIndex', () => {
  test('lists only cities with 3+ places, grouped by region; empty index is noindex', async () => {
    const container = await AstroContainer.create();
    const small: PlaceCity = { ...data, city: { ...city, id: 'pavlodar', slug: { ru: 'pavlodar', kk: 'pavlodar' } }, places: [free] };
    const html = await container.renderToString(PlacesIndex, { props: { lang: 'ru', cities: [data, small] } });
    expect(html).toContain('data-places-region="karaganda"');
    expect(html).toContain('href="/mesta/karaganda/"');
    expect(html).toContain('Мест: 3');
    expect(html).not.toContain('href="/mesta/pavlodar/"');
    expect(html).not.toContain('noindex');

    const empty = await container.renderToString(PlacesIndex, { props: { lang: 'ru', cities: [small] } });
    expect(empty).toContain('data-places-empty');
    expect(empty).toMatch(/<meta name="robots" content="noindex/);
  });
});
