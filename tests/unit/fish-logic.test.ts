// Month selection and the lists of the fish pages («Что клюёт», index groups, best months, nearby cities).
import { describe, expect, test } from 'vitest';
import { capitalize } from '../../src/lib/fish/labels';
import { MONTH_SLUGS, monthFromSlug, monthOf, monthSlug, seasonMonths, seasonOfMonth } from '../../src/lib/fish/months';
import { activityIn, bestMonths, bitingIn, citiesByWater, groupFishes, paragraphs } from '../../src/lib/fish/view';
import type { City, Fish } from '../../src/lib/types';

function fish(id: string, over: Partial<Fish> = {}): Fish {
  return {
    id,
    name: { ru: id, kk: id },
    latin: 'X',
    group: 'peaceful',
    aliases: [],
    protected: false,
    size: { ru: '', kk: '' },
    habitat: '',
    basins: ['esil'],
    waterbodies: [],
    activity: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    baits: { winter: ['motyl'], spring: ['cherv'], summer: ['kukuruza'], autumn: ['oparysh'] },
    description: { ru: '' },
    sources: [],
    ...over,
  };
}

function city(id: string, nearbyWaters: string[]): City {
  return {
    id,
    slug: { ru: id, kk: id },
    name: { ru: id, kk: id },
    nameIn: { ru: id, kk: id },
    regionId: 'r',
    lat: 50,
    lon: 70,
    description: { ru: '', kk: '' },
    nearbyWaters,
  };
}

describe('month of the build day', () => {
  test('is the calendar month of the date (the build day is already in KZ time)', () => {
    expect(monthOf('2026-12-08')).toBe(12);
    expect(monthOf('2027-01-01')).toBe(1);
    expect(monthOf('2026-03-02')).toBe(3);
    expect(monthOf('2027-02-28')).toBe(2);
  });

  test('rejects a malformed date', () => {
    expect(() => monthOf('2026-13-01')).toThrow(RangeError);
    expect(() => monthOf('2026-00-01')).toThrow(RangeError);
  });
});

describe('month slugs', () => {
  test('12 unique URL-safe slugs per language', () => {
    for (const lang of ['ru', 'kk'] as const) {
      expect(MONTH_SLUGS[lang]).toHaveLength(12);
      expect(new Set(MONTH_SLUGS[lang]).size).toBe(12);
      for (const s of MONTH_SLUGS[lang]) expect(s).toMatch(/^[a-z]+$/);
    }
  });

  test('slug ↔ month round trip', () => {
    expect(monthSlug('ru', 12)).toBe('dekabr');
    expect(monthSlug('kk', 12)).toBe('zheltoqsan');
    expect(monthSlug('ru', 1)).toBe('yanvar');
    for (const lang of ['ru', 'kk'] as const) {
      for (let m = 1; m <= 12; m++) expect(monthFromSlug(lang, monthSlug(lang, m))).toBe(m);
    }
    expect(monthFromSlug('ru', 'zheltoqsan')).toBeUndefined();
    expect(() => monthSlug('ru', 0)).toThrow(RangeError);
    expect(() => monthSlug('ru', 13)).toThrow(RangeError);
  });
});

describe('seasons', () => {
  test('dec–feb winter, mar–may spring, jun–aug summer, sep–nov autumn', () => {
    expect([12, 1, 2].map(seasonOfMonth)).toEqual(['winter', 'winter', 'winter']);
    expect([3, 4, 5].map(seasonOfMonth)).toEqual(['spring', 'spring', 'spring']);
    expect([6, 7, 8].map(seasonOfMonth)).toEqual(['summer', 'summer', 'summer']);
    expect([9, 10, 11].map(seasonOfMonth)).toEqual(['autumn', 'autumn', 'autumn']);
  });

  test('season months in season order', () => {
    expect(seasonMonths('winter')).toEqual([12, 1, 2]);
    expect(seasonMonths('autumn')).toEqual([9, 10, 11]);
  });
});

describe('bitingIn', () => {
  const pike = fish('shchuka', { name: { ru: 'Щука', kk: 'Шортан' }, activity: [2, 1, 2, 2, 2, 2, 1, 2, 3, 3, 2, 3] });
  const perch = fish('okun', { name: { ru: 'Окунь', kk: 'Алабұға' }, activity: [2, 2, 3, 2, 2, 2, 2, 2, 3, 3, 2, 3] });
  const carp = fish('sazan', { name: { ru: 'Сазан', kk: 'Сазан' }, activity: [0, 0, 1, 1, 2, 3, 2, 3, 3, 2, 1, 0] });
  const sturgeon = fish('osetr', {
    name: { ru: 'Осётр', kk: 'Бекіре' },
    protected: true,
    activity: [3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3],
  });
  const all = [pike, perch, carp, sturgeon];

  test('never lists a protected fish, whatever its activity', () => {
    for (let m = 1; m <= 12; m++) expect(bitingIn(all, m, 'ru').map((b) => b.fish.id)).not.toContain('osetr');
  });

  test('leaves out fish that do not bite in the month', () => {
    expect(bitingIn(all, 1, 'ru').map((b) => b.fish.id)).not.toContain('sazan');
    expect(bitingIn(all, 6, 'ru').map((b) => b.fish.id)).toContain('sazan');
  });

  test('most active first, then by name in the language', () => {
    expect(bitingIn(all, 12, 'ru').map((b) => b.fish.id)).toEqual(['okun', 'shchuka']);
    expect(bitingIn(all, 9, 'ru').map((b) => b.fish.id)).toEqual(['okun', 'sazan', 'shchuka']);
    expect(bitingIn(all, 9, 'kk').map((b) => b.fish.id)).toEqual(['okun', 'sazan', 'shchuka']);
    expect(bitingIn(all, 2, 'ru').map((b) => [b.fish.id, b.level])).toEqual([
      ['okun', 2],
      ['shchuka', 1],
    ]);
  });

  test('gives the baits of the month’s season', () => {
    expect(bitingIn([pike], 12, 'ru')[0].baits).toEqual(['motyl']);
    expect(bitingIn([pike], 3, 'ru')[0].baits).toEqual(['cherv']);
    expect(bitingIn([pike], 8, 'ru')[0].baits).toEqual(['kukuruza']);
    expect(bitingIn([pike], 11, 'ru')[0].baits).toEqual(['oparysh']);
  });

  test('activityIn reads the month (1 = January)', () => {
    expect(activityIn(carp, 1)).toBe(0);
    expect(activityIn(carp, 6)).toBe(3);
  });
});

describe('groupFishes', () => {
  test('predators, peaceful, then protected; empty groups dropped; sorted by name', () => {
    const groups = groupFishes(
      [
        fish('b', { group: 'predator', name: { ru: 'Щука', kk: 'Шортан' } }),
        fish('a', { group: 'predator', name: { ru: 'Окунь', kk: 'Алабұға' } }),
        fish('o', { group: 'peaceful', protected: true }),
      ],
      'ru',
    );
    expect(groups.map((g) => g.group)).toEqual(['predator', 'protected']);
    expect(groups[0].fishes.map((f) => f.id)).toEqual(['a', 'b']);
  });
});

describe('bestMonths', () => {
  test('months with the highest activity', () => {
    expect(bestMonths(fish('x', { activity: [0, 0, 1, 1, 2, 3, 2, 3, 3, 2, 1, 0] }))).toEqual([6, 8, 9]);
  });
  test('none for a fish that never bites', () => {
    expect(bestMonths(fish('x', { activity: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }))).toEqual([]);
  });
});

describe('citiesByWater', () => {
  test('forecast cities whose nearbyWaters list the water body, by name; others empty', () => {
    const f = fish('x', { waterbodies: ['irtysh', 'kopa'] });
    const map = citiesByWater(f, [city('semey', ['irtysh']), city('pavlodar', ['irtysh']), city('astana', ['ishim'])], 'ru');
    expect(map.get('irtysh')?.map((c) => c.id)).toEqual(['pavlodar', 'semey']);
    expect(map.get('kopa')).toEqual([]);
    expect([...map.keys()]).toEqual(['irtysh', 'kopa']);
  });
});

describe('text helpers', () => {
  test('paragraphs split on blank lines and join wrapped lines', () => {
    expect(paragraphs('Один\nдва.\n\nТри.\n\n\n')).toEqual(['Один два.', 'Три.']);
  });
  test('capitalize the first letter (kk headings start with the month)', () => {
    expect(capitalize('желтоқсанда не қабады')).toBe('Желтоқсанда не қабады');
    expect(capitalize('')).toBe('');
  });
});
