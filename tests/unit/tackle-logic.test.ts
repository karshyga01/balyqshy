// Tackle sets (/snasti/): the schema, the owner's publishing rule (price, store links and sources of a model only
// after verification) and the page rendering. Fake data only; real files: tackle-data.test.ts.
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, test } from 'vitest';
import TackleIndex from '../../src/components/tackle/TackleIndex.astro';
import TackleSetPage from '../../src/components/tackle/TackleSetPage.astro';
import { localizedPath } from '../../src/i18n/routes';
import { tackleSetSchema } from '../../src/lib/schemas';
import type { TackleEntry } from '../../src/lib/tackle/load';
import { tackleLeakIn } from '../../src/lib/tackle/text';
import { formatTenge, hasPage, optionDetails, pendingCount, showsPriceAndStores, tackleRefErrors } from '../../src/lib/tackle/view';
import type { TackleItem, TackleOption, TackleSet } from '../../src/lib/types';

const words = (n: number) => Array.from({ length: n }, (_, i) => `слово${i}`).join(' ');

const draft: TackleOption = {
  name: 'Model Draft 2500',
  level: 'econom',
  specs: '2,4 м, тест 5–25 г',
  price: 9990,
  stores: [{ store: 'Магазин А', url: 'https://shop-a.example/item' }],
  sources: [{ title: 'Каталог', url: 'https://maker.example/draft' }],
  verification: 'draft',
  checkedAt: '2026-12-08',
};
const verified: TackleOption = {
  name: 'Model Verified 3000',
  level: 'middle',
  specs: '2,7 м, тест 10–30 г',
  price: 24990,
  stores: [
    { store: 'Магазин Б', url: 'https://shop-b.example/item' },
    { store: 'Магазин В', url: 'https://shop-c.example/item' },
  ],
  sources: [{ title: 'Сайт производителя', url: 'https://maker.example/verified' }],
  verification: 'verified',
  checkedAt: '2026-12-07',
};
const item: TackleItem = {
  id: 'udilishche',
  name: { ru: 'Удилище', kk: 'Қармақсап' },
  lookFor: words(30),
  mistakes: words(12),
  options: [draft, verified],
};
const set: TackleSet = {
  title: { ru: 'Спиннинг для новичка: что купить', kk: 'Спиннинг: не сатып алу керек' },
  description: 'Что купить для первого спиннинга: удилище, катушка, шнур и приманки. На что смотреть и примеры разного бюджета.',
  intro: { ru: words(50) },
  guides: ['spinning-dlya-novichka'],
  items: [item],
};
const withItem = (i: Partial<TackleItem>): TackleSet => ({ ...set, items: [{ ...item, ...i }] });
const withOption = (o: Partial<TackleOption>, at = 0): TackleSet =>
  withItem({ options: item.options.map((x, j) => (j === at ? { ...x, ...o } : x)) });
const ok = (s: unknown) => tackleSetSchema.safeParse(s).success;
const messages = (s: unknown) => tackleSetSchema.safeParse(s).error?.issues.map((i) => i.message) ?? [];

describe('tackleSetSchema', () => {
  test('a valid set passes; unknown keys and levels do not', () => {
    expect(messages(set)).toEqual([]);
    expect(ok({ ...set, extra: 1 })).toBe(false);
    expect(ok(withOption({ level: 'premium' as never }))).toBe(false);
    expect(ok({ ...set, items: [] })).toBe(true);
  });

  test('2–3 models per item, each on its own budget level, in budget order', () => {
    expect(ok(withItem({ options: [draft] }))).toBe(false);
    expect(ok(withItem({ options: [draft, verified, { ...verified, name: 'C', level: 'upper' }] }))).toBe(true);
    expect(
      ok(withItem({ options: [draft, verified, { ...verified, name: 'C', level: 'upper' }, { ...draft, name: 'D' }] })),
    ).toBe(false);
    expect(messages(withItem({ options: [draft, { ...verified, level: 'econom' }] }))).toContainEqual(
      expect.stringMatching(/одного бюджета/),
    );
    expect(messages(withItem({ options: [verified, draft] }))).toContainEqual(expect.stringMatching(/по порядку бюджета/));
    expect(messages(withItem({ options: [draft, { ...verified, name: draft.name }] }))).toContainEqual(
      expect.stringMatching(/указана дважды/),
    );
  });

  test('a store link is required (the owner checks the price there); https only', () => {
    expect(ok(withOption({ stores: [] }))).toBe(false);
    expect(ok(withOption({ stores: [{ store: 'X', url: 'http://shop.example' }] }))).toBe(false);
    expect(ok(withOption({ sources: [] }))).toBe(true);
  });

  test('price: whole tenge in a plausible range; a verified model needs one', () => {
    const { price: _p, ...noPrice } = draft;
    expect(ok(withItem({ options: [noPrice, verified] }))).toBe(true);
    expect(ok(withOption({ price: 12.5 }))).toBe(false);
    expect(ok(withOption({ price: 50 }))).toBe(false);
    expect(ok(withOption({ price: 9_000_000 }))).toBe(false);
    const { price: _q, ...verifiedNoPrice } = verified;
    expect(messages(withItem({ options: [draft, verifiedNoPrice] }))).toContainEqual(expect.stringMatching(/должен иметь цену/));
  });

  test('no price, phone, link or «лучший» in texts that are published at once', () => {
    expect(ok({ ...set, intro: { ru: `${words(50)} Стоит 5 000 тг.` } })).toBe(false);
    expect(ok({ ...set, description: `${set.description} Купить на https://kaspi.kz` })).toBe(false);
    expect(ok(withItem({ lookFor: `${words(30)} Цена около 12000₸.` }))).toBe(false);
    expect(ok(withItem({ mistakes: `${words(12)} Звоните +7 701 234 56 78.` }))).toBe(false);
    expect(ok(withOption({ specs: '2,4 м, цена 9990 тенге' }))).toBe(false);
    expect(ok(withOption({ name: 'Лучший спиннинг 2026' }))).toBe(false);
    expect(ok(withItem({ lookFor: `${words(30)} Это лучшая катушка.` }))).toBe(false);
    // Advice with the comparative stays allowed.
    expect(ok(withItem({ lookFor: `${words(30)} Новичку лучше взять катушку размера 2500.` }))).toBe(true);
  });

  test('length limits', () => {
    expect(ok({ ...set, intro: { ru: words(39) } })).toBe(false);
    expect(ok({ ...set, description: 'Коротко.' })).toBe(false);
    expect(ok(withItem({ lookFor: words(24) }))).toBe(false);
    expect(ok(withItem({ lookFor: words(151) }))).toBe(false);
    expect(ok(withItem({ mistakes: words(9) }))).toBe(false);
    expect(ok(withOption({ specs: 'тест' }))).toBe(false);
  });

  test('guides: at least one, no duplicates; item ids unique', () => {
    expect(ok({ ...set, guides: [] })).toBe(false);
    expect(ok({ ...set, guides: ['a', 'a'] })).toBe(false);
    expect(ok({ ...set, items: [item, item] })).toBe(false);
  });
});

describe('text checks', () => {
  test('tackleLeakIn', () => {
    expect(tackleLeakIn('Катушка размера 2500, леска 0,25 мм, тест 5–25 г')).toBeUndefined();
    expect(tackleLeakIn('лучше взять подлиннее')).toBeUndefined();
    expect(tackleLeakIn('лучший выбор')).toMatch(/лучший/);
    expect(tackleLeakIn('топ-5 катушек')).toMatch(/рейтинг/);
    expect(tackleLeakIn('около 15 000 ₸')).toBe('цена');
    expect(tackleLeakIn('kaspi.kz/shop')).toBeUndefined();
    expect(tackleLeakIn('www.kaspi.kz')).toBe('ссылка или мессенджер');
  });
});

describe('owner rule: price, stores and sources only after verification', () => {
  test('draft: pending, nothing of price, stores or sources', () => {
    expect(showsPriceAndStores(draft)).toBe(false);
    const d = optionDetails(draft);
    expect(d).toEqual({ pending: true, stores: [], sources: [] });
    expect(JSON.stringify(d)).not.toMatch(/9990|shop-a|maker/);
  });

  test('verified: price, stores and sources', () => {
    expect(showsPriceAndStores(verified)).toBe(true);
    expect(optionDetails(verified)).toEqual({ pending: false, price: 24990, stores: verified.stores, sources: verified.sources });
  });

  test('formatTenge, pendingCount, hasPage', () => {
    expect(formatTenge(24990)).toBe('24 990 ₸');
    expect(formatTenge(1_250_000)).toBe('1 250 000 ₸');
    expect(formatTenge(990)).toBe('990 ₸');
    expect(pendingCount(set)).toBe(1);
    expect(hasPage(set)).toBe(true);
    expect(hasPage({ items: [] })).toBe(false);
  });

  test('guide references', () => {
    expect(tackleRefErrors('spinning', set, { guideSlugs: new Set(['spinning-dlya-novichka']) })).toEqual([]);
    expect(tackleRefErrors('spinning', set, { guideSlugs: new Set() })[0]).toMatch(/гайда «spinning-dlya-novichka» нет/);
  });

  test('routes', () => {
    expect(localizedPath('tackle', 'ru')).toBe('/snasti/');
    expect(localizedPath('tackle', 'kk')).toBe('/kk/quraldar/');
    expect(localizedPath('tackleSet', 'ru', 'spinning')).toBe('/snasti/spinning/');
    expect(localizedPath('tackleSet', 'kk', 'spinning')).toBe('/kk/quraldar/spinning/');
  });
});

const entry: TackleEntry = {
  id: 'spinning',
  set,
  guides: [{ title: 'Спиннинг для новичка', href: '/gaidy/spinning-dlya-novichka/', lang: 'ru' }],
  guideKeys: ['spinning-dlya-novichka'],
};

describe('TackleSetPage', () => {
  const option = (html: string, name: string) => {
    const start = html.indexOf(`data-tackle-option="${name}"`);
    expect(start, name).toBeGreaterThan(0);
    return html.slice(start, html.indexOf('</li>', html.indexOf('data-tackle-level', start)) + 200);
  };

  test('ru: names and specs at once; price and nofollow store links of the verified model only', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(TackleSetPage, { props: { lang: 'ru', entry } });
    expect(html).toMatch(/<h1[^>]*>Спиннинг для новичка: что купить<\/h1>/);
    expect(html).toContain(`content="${set.description}"`);
    expect(html).toContain('id="item-udilishche"');
    expect(html).toContain('Что искать');
    expect(html).toContain('Частые ошибки');

    const d = html.slice(html.indexOf('data-tackle-option="Model Draft 2500"'), html.indexOf('data-tackle-option="Model Verified 3000"'));
    expect(d).toContain('2,4 м, тест 5–25 г');
    expect(d).toContain('эконом');
    expect(d).toContain('Цены и магазины уточняются');
    expect(d).not.toMatch(/9\s?990|shop-a|maker\.example|Магазин А/);

    const v = option(html, 'Model Verified 3000');
    expect(v).not.toContain('Цены и магазины уточняются');
    expect(v).toContain('около 24&nbsp;990&nbsp;₸'.replace(/&nbsp;/g, ' '));
    expect(v).toMatch(/<a href="https:\/\/shop-b\.example\/item" rel="nofollow noopener" target="_blank"[^>]*>Магазин Б<\/a>/);
    expect(v).toContain('Цена и наличие проверены 07.12.2026');
    expect(v).toContain('https://maker.example/verified');

    expect(html).toContain('href="/gaidy/spinning-dlya-novichka/"');
    expect(html).toContain('href="/chek-list/"');
    expect(html).toContain('сайт ничего не получает от покупок по ссылкам');
    expect(html).not.toMatch(/<script(?![^>]*application\/(ld\+)?json)/);
  });

  test('kk: template with data, RU texts linked; prices still hidden until verified', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(TackleSetPage, { props: { lang: 'kk', entry } });
    expect(html).toMatch(/<h1[^>]*>Спиннинг: не сатып алу керек<\/h1>/);
    expect(html).toContain('content="Спиннинг: не сатып алу керек: қармақсап. ');
    expect(html).toContain('data-tackle-ru-only');
    expect(html).toContain('href="/snasti/spinning/#item-udilishche"');
    expect(html).not.toContain('data-tackle-look-for');
    expect(html).toContain('Бағасы мен дүкендері нақтылануда');
    expect(html).toContain('үнемді');
    expect(html).toContain('href="/kk/tizim/"');
    expect(html).toContain('hreflang="ru"');
    const d = html.slice(html.indexOf('data-tackle-option="Model Draft 2500"'), html.indexOf('data-tackle-option="Model Verified 3000"'));
    expect(d).not.toMatch(/9\s?990|shop-a/);
  });
});

describe('TackleIndex', () => {
  test('lists sets with items; empty index is noindex', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(TackleIndex, { props: { lang: 'ru', sets: [entry] } });
    expect(html).toContain('href="/snasti/spinning/"');
    expect(html).toContain('Пунктов: 1');
    expect(html).not.toContain('noindex');

    const empty = await container.renderToString(TackleIndex, { props: { lang: 'ru', sets: [{ ...entry, set: { ...set, items: [] } }] } });
    expect(empty).toContain('data-tackle-empty');
    expect(empty).toMatch(/<meta name="robots" content="noindex/);
  });
});
