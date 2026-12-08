// Packing checklists (/chek-list/, /kk/tizim/): data rules. Item ids are kept in visitors' browsers, so they must
// be stable, unique and URL-safe; every item needs both languages.
import { describe, expect, test } from 'vitest';
import { CHECKLIST_IDS, CHECKLISTS, GROUP_IDS, checklistItems } from '../../src/lib/checklist/data';

const ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

describe('checklist data', () => {
  test('the four lists, in order, with unique anchors', () => {
    expect(CHECKLISTS.map((l) => l.id)).toEqual([...CHECKLIST_IDS]);
    const anchors = CHECKLISTS.map((l) => l.anchor);
    expect(new Set(anchors).size).toBe(anchors.length);
    for (const a of anchors) expect(a).toMatch(ID_RE);
  });

  test('each list has 20–40 items in the five groups, in order', () => {
    for (const list of CHECKLISTS) {
      expect(list.groups.map((g) => g.id), list.id).toEqual([...GROUP_IDS]);
      for (const g of list.groups) expect(g.items.length, `${list.id}/${g.id}`).toBeGreaterThan(0);
      const n = checklistItems(list).length;
      expect(n, list.id).toBeGreaterThanOrEqual(20);
      expect(n, list.id).toBeLessThanOrEqual(40);
    }
  });

  test('item ids are slugs, unique within each list', () => {
    for (const list of CHECKLISTS) {
      const ids = checklistItems(list).map((i) => i.id);
      for (const id of ids) expect(id, list.id).toMatch(ID_RE);
      expect(ids.filter((id, i) => ids.indexOf(id) !== i), list.id).toEqual([]);
    }
  });

  test('one id means one item: the same id has the same labels in every list', () => {
    const seen = new Map<string, string>();
    for (const item of CHECKLISTS.flatMap(checklistItems)) {
      const labels = JSON.stringify(item.label);
      expect(seen.get(item.id) ?? labels, item.id).toBe(labels);
      seen.set(item.id, labels);
    }
  });

  test('every RU item has a KZ label, both non-empty and without stray spaces', () => {
    for (const item of CHECKLISTS.flatMap(checklistItems)) {
      for (const lang of ['ru', 'kk'] as const) {
        const s = item.label[lang];
        expect(s?.trim(), `${item.id} ${lang}`).toBeTruthy();
        expect(s, `${item.id} ${lang}`).toBe(s.trim());
        expect(s, `${item.id} ${lang}`).not.toMatch(/\s{2}/);
      }
      // Kazakh labels are Cyrillic: a missing translation copied from Latin ids would show up here.
      expect(item.label.kk, item.id).toMatch(/[А-Яа-яӘәҒғҚқҢңӨөҰұҮүҺһІі]/);
    }
  });

  test('winter safety matches the winter guides: spasalki, vest, rope, pole, whistle, partner, ice pick', () => {
    const winter = CHECKLISTS.find((l) => l.id === 'winter')!;
    const safety = winter.groups.find((g) => g.id === 'safety')!.items.map((i) => i.id);
    for (const id of ['spasalki', 'zhilet', 'verevka', 'palka', 'svistok', 'telefon-paket', 'naparnik', 'peshnya']) {
      expect(safety).toContain(id);
    }
    const label = (id: string) => winter.groups.flatMap((g) => g.items).find((i) => i.id === id)!.label.ru;
    expect(label('verevka')).toMatch(/11 мм.*12 м/);
    expect(label('palka')).toMatch(/2 м/);
  });
});
