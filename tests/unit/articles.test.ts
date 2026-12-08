import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { parse } from 'yaml';
import { article } from '../../src/lib/jsonld';
import {
  articleHref,
  articleLinks,
  articleParams,
  articlePath,
  assertUniqueArticles,
  parseArticleId,
  type ArticleRef,
} from '../../src/lib/articles/links';
import { groupByTopic, guidesAboutFish } from '../../src/lib/articles/guides';
import { officialSource } from '../../src/lib/articles/sources';
import { articleDataSchema } from '../../src/lib/schemas';
import { DATA_ROOT } from './data-root';
import { GUIDE_TOPICS, type GuideTopic } from '../../src/lib/types';

const ROOT = join(import.meta.dirname, '../..');

/** Frontmatter of every .mdoc file under `dir/<lang>/` (`dir` absolute). */
function frontmatters(dir: string): { file: string; data: unknown }[] {
  const out: { file: string; data: unknown }[] = [];
  for (const lang of readdirSync(dir)) {
    for (const f of readdirSync(join(dir, lang)).filter((n) => n.endsWith('.mdoc'))) {
      const text = readFileSync(join(dir, lang, f), 'utf8');
      // Working copies on Windows may have CRLF (the repo stores LF).
      const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(text);
      if (!m) throw new Error(`${lang}/${f}: no frontmatter`);
      out.push({ file: `${lang}/${f}`, data: parse(m[1]) as unknown });
    }
  }
  return out;
}

const valid = {
  title: 'Заголовок',
  description: 'Описание',
  section: 'gaidy',
  level: 'novichok',
  status: 'draft',
  updatedAt: '2026-12-06',
  translationKey: 'zimnyaya-rybalka',
};

describe('articleDataSchema', () => {
  // Real articles are owner data: the owner publishes them and edits their sources in the admin, so no
  // test here pins their status or content (every deploy runs `npm test`). Rules about them live in the
  // Zod schema, which fails the build with a Russian message (docs/OPERATIONS.md).
  test('validates every real article and every fixture as written', () => {
    const all = [...frontmatters(join(DATA_ROOT, 'src/content/articles')), ...frontmatters(join(ROOT, 'tests/fixtures/data/articles'))];
    expect(all.length).toBeGreaterThanOrEqual(5);
    for (const { file, data } of all) {
      const res = articleDataSchema.safeParse(data);
      expect(res.success, `${file}: ${res.error?.message}`).toBe(true);
    }
  });

  test('real articles load as the build loads them: ids parse, one article per language and translation key', () => {
    const refs: ArticleRef[] = frontmatters(join(DATA_ROOT, 'src/content/articles')).map(({ file, data }) => {
      const a = articleDataSchema.parse(data);
      return { ...parseArticleId(file.replace(/\.mdoc$/, '')), section: a.section, translationKey: a.translationKey, status: a.status };
    });
    expect(() => assertUniqueArticles(refs)).not.toThrow();
    for (const r of refs.filter((x) => x.status === 'published')) expect(() => articleLinks(r, refs), r.slug).not.toThrow();
  });

  test('`fish` of every real article and fixture names a fish of src/data/fish', () => {
    const fishIds = new Set(
      readdirSync(join(DATA_ROOT, 'src/data/fish'))
        .filter((f) => f.endsWith('.yaml'))
        .map((f) => f.replace(/\.yaml$/, '')),
    );
    const all = [...frontmatters(join(DATA_ROOT, 'src/content/articles')), ...frontmatters(join(ROOT, 'tests/fixtures/data/articles'))];
    for (const { file, data } of all) {
      for (const id of articleDataSchema.parse(data).fish ?? []) expect(fishIds.has(id), `${file}: fish "${id}"`).toBe(true);
    }
  });

  test('at most one source is flagged official (none → the disclaimer names the first source)', () => {
    const src = (official?: boolean) => ({ title: 'Закон', url: 'https://adilet.zan.kz/', ...(official === undefined ? {} : { official }) });
    const rules = { ...valid, section: 'pravila', level: undefined };
    expect(articleDataSchema.safeParse({ ...rules, sources: [src(), src()] }).success).toBe(true);
    expect(articleDataSchema.safeParse({ ...rules, sources: [src(true), src(false)] }).success).toBe(true);
    const two = articleDataSchema.safeParse({ ...rules, sources: [src(true), src(), src(true)] });
    expect(two.success).toBe(false);
    expect(two.error?.issues.map((i) => i.message).join(' ')).toMatch(/нескольких источников/);
  });

  test('source `official` is an optional boolean', () => {
    const src = { title: 'Закон', url: 'https://adilet.zan.kz/' };
    expect(articleDataSchema.safeParse({ ...valid, sources: [{ ...src, official: true }] }).success).toBe(true);
    expect(articleDataSchema.safeParse({ ...valid, sources: [src] }).success).toBe(true);
    expect(articleDataSchema.safeParse({ ...valid, sources: [{ ...src, official: 'yes' }] }).success).toBe(false);
  });

  test('accepts a minimal guide; YAML dates become ISO strings', () => {
    expect(articleDataSchema.parse(valid).updatedAt).toBe('2026-12-06');
    expect(articleDataSchema.parse({ ...valid, updatedAt: new Date('2026-12-06T00:00:00Z') }).updatedAt).toBe('2026-12-06');
  });

  test('rejects malformed articles', () => {
    const bad: Record<string, unknown>[] = [
      { ...valid, section: 'mesta' },
      { ...valid, level: 'pro' },
      { ...valid, status: 'review' },
      { ...valid, updatedAt: '06.12.2026' },
      { ...valid, translationKey: 'Not A Slug' },
      { ...valid, unknownField: 1 },
      { ...valid, title: ' ' },
      { ...valid, sources: [{ title: 'Закон', url: 'http://adilet.zan.kz/' }] },
      { ...valid, regions: ['Karaganda'] },
      { ...valid, topic: 'vesna' },
      { ...valid, fish: ['Okun'] },
      { ...valid, fish: 'okun' },
      // Every guide has a level (spec §6.3)…
      { ...valid, level: undefined },
      // …and every rules article cites its sources (spec §6.3).
      { ...valid, section: 'pravila', level: undefined },
    ];
    for (const b of bad) expect(articleDataSchema.safeParse(b).success, JSON.stringify(b)).toBe(false);
  });
});

const ref = (r: Partial<ArticleRef> & Pick<ArticleRef, 'lang' | 'slug'>): ArticleRef => ({
  section: 'gaidy',
  translationKey: 'zimnyaya-rybalka',
  status: 'published',
  ...r,
});

describe('parseArticleId', () => {
  test('splits <lang>/<slug>', () => {
    expect(parseArticleId('ru/pravila-rybalki-na-ldu')).toEqual({ lang: 'ru', slug: 'pravila-rybalki-na-ldu' });
    expect(parseArticleId('kk/qysqy-balyq-aulau')).toEqual({ lang: 'kk', slug: 'qysqy-balyq-aulau' });
  });

  test('throws on a file outside ru/ and kk/ or a bad slug', () => {
    expect(() => parseArticleId('en/winter')).toThrow();
    expect(() => parseArticleId('winter')).toThrow();
    expect(() => parseArticleId('ru/Зима')).toThrow();
    expect(() => parseArticleId('ru/a/b')).toThrow();
  });
});

describe('articlePath', () => {
  test('section segment is translated in kk', () => {
    expect(articlePath(ref({ lang: 'ru', slug: 'x', section: 'pravila' }))).toBe('/pravila/x/');
    expect(articlePath(ref({ lang: 'kk', slug: 'x', section: 'pravila' }))).toBe('/kk/erezheler/x/');
    expect(articlePath(ref({ lang: 'kk', slug: 'x', section: 'gaidy' }))).toBe('/kk/nusqaulyqtar/x/');
  });

  test('route params match the path', () => {
    expect(articleParams(ref({ lang: 'ru', slug: 'x', section: 'gaidy' }))).toEqual({ section: 'gaidy', slug: 'x' });
    expect(articleParams(ref({ lang: 'kk', slug: 'y', section: 'pravila' }))).toEqual({ section: 'erezheler', slug: 'y' });
  });
});

describe('articleHref', () => {
  const articles = [
    ref({ lang: 'ru', slug: 'zimnyaya-rybalka-dlya-novichka' }),
    ref({ lang: 'kk', slug: 'qysqy-balyq-aulau' }),
    ref({ lang: 'ru', slug: 'chto-vzyat', translationKey: 'chto-vzyat', status: 'draft' }),
    ref({ lang: 'ru', slug: 'led', translationKey: 'led', section: 'pravila' }),
  ];

  test('published article in that language → its URL', () => {
    expect(articleHref(articles, 'ru', 'gaidy', 'zimnyaya-rybalka')).toBe('/gaidy/zimnyaya-rybalka-dlya-novichka/');
    expect(articleHref(articles, 'kk', 'gaidy', 'zimnyaya-rybalka')).toBe('/kk/nusqaulyqtar/qysqy-balyq-aulau/');
    expect(articleHref(articles, 'ru', 'pravila', 'led')).toBe('/pravila/led/');
  });

  test('draft, other language only or missing → section index', () => {
    expect(articleHref(articles, 'ru', 'gaidy', 'chto-vzyat')).toBe('/gaidy/');
    expect(articleHref(articles, 'kk', 'pravila', 'led')).toBe('/kk/erezheler/');
    expect(articleHref(articles, 'ru', 'pravila', 'nothing')).toBe('/pravila/');
    expect(articleHref([], 'kk', 'gaidy', 'zimnyaya-rybalka')).toBe('/kk/nusqaulyqtar/');
  });
});

describe('articleLinks', () => {
  const ru = ref({ lang: 'ru', slug: 'led', section: 'pravila', translationKey: 'led' });
  const kkDraft = ref({ lang: 'kk', slug: 'muz', section: 'pravila', translationKey: 'led', status: 'draft' });
  const kk = { ...kkDraft, status: 'published' as const };

  test('untranslated: alternates hold only this page; the switch leads to the other section index', () => {
    expect(articleLinks(ru, [ru, kkDraft])).toEqual({
      alternates: { ru: '/pravila/led/' },
      langSwitch: { ru: '/pravila/led/', kk: '/kk/erezheler/' },
    });
    expect(articleLinks(kk, [kk])).toEqual({
      alternates: { kk: '/kk/erezheler/muz/' },
      langSwitch: { ru: '/pravila/', kk: '/kk/erezheler/muz/' },
    });
  });

  test('published pair: alternates and switch both ways', () => {
    const links = { ru: '/pravila/led/', kk: '/kk/erezheler/muz/' };
    expect(articleLinks(ru, [ru, kk])).toEqual({ alternates: links, langSwitch: links });
    expect(articleLinks(kk, [ru, kk])).toEqual({ alternates: links, langSwitch: links });
  });
});

describe('assertUniqueArticles', () => {
  test('one article per language and translationKey', () => {
    expect(() => assertUniqueArticles([ref({ lang: 'ru', slug: 'a' }), ref({ lang: 'kk', slug: 'b' })])).not.toThrow();
    expect(() => assertUniqueArticles([ref({ lang: 'ru', slug: 'a' }), ref({ lang: 'ru', slug: 'b', status: 'draft' })])).toThrow(
      /zimnyaya-rybalka/,
    );
  });
});

describe('officialSource', () => {
  const explainer = { title: 'gov.kz — как получить разрешение', url: 'https://www.gov.kz/situations/230' };
  const law = { title: 'Правила рыболовства', url: 'https://adilet.zan.kz/rus/docs/V1500010606', official: true };
  const code = { title: 'КоАП РК', url: 'https://adilet.zan.kz/rus/docs/K1400000235', official: true };

  test('flagged: the first source marked official, wherever it is in the list', () => {
    expect(officialSource([explainer, law, code])).toBe(law);
  });

  test('fallback: the first source when none is flagged; undefined without sources', () => {
    expect(officialSource([explainer, { ...law, official: false }])).toBe(explainer);
    expect(officialSource([])).toBeUndefined();
    expect(officialSource(undefined)).toBeUndefined();
  });
});

describe('article JSON-LD', () => {
  test('Article with headline, dateModified, inLanguage', () => {
    const ld = article(
      { headline: 'Заголовок', description: 'Описание', dateModified: '2026-12-06', inLanguage: 'ru', path: '/gaidy/x/' },
      'Balyqshy',
      new URL('https://balyqshy.com'),
    );
    expect(ld).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: 'Заголовок',
      description: 'Описание',
      dateModified: '2026-12-06',
      inLanguage: 'ru',
      mainEntityOfPage: 'https://balyqshy.com/gaidy/x/',
      publisher: { '@type': 'Organization', name: 'Balyqshy', url: 'https://balyqshy.com/' },
    });
  });
});

describe('guidesAboutFish', () => {
  const g = (slug: string, more: Partial<ArticleRef & { fish: string[] }> = {}) => ({
    lang: 'ru' as const,
    slug,
    section: 'gaidy' as const,
    translationKey: slug,
    status: 'published' as const,
    ...more,
  });

  test('published guides in that language naming the fish, in the given order', () => {
    const articles = [
      g('shchuka-osenyu', { fish: ['shchuka'] }),
      g('okun-zimoy', { fish: ['okun'] }),
      g('shchuka-zimoy', { fish: ['shchuka', 'okun'] }),
      g('draft', { fish: ['shchuka'], status: 'draft' }),
      g('kk-guide', { fish: ['shchuka'], lang: 'kk' }),
      g('rules', { fish: ['shchuka'], section: 'pravila' }),
      g('no-fish'),
    ];
    expect(guidesAboutFish(articles, 'shchuka', 'ru').map((a) => a.slug)).toEqual(['shchuka-osenyu', 'shchuka-zimoy']);
    expect(guidesAboutFish(articles, 'shchuka', 'kk').map((a) => a.slug)).toEqual(['kk-guide']);
    expect(guidesAboutFish(articles, 'som', 'ru')).toEqual([]);
  });
});

describe('groupByTopic', () => {
  const item = (slug: string, topic?: GuideTopic) => ({ slug, topic });
  const groups = (items: ReturnType<typeof item>[]) =>
    groupByTopic(items, (i) => i.topic).map((g) => [g.topic, g.items.map((i) => i.slug)]);

  test('topics in fixed order, then guides without a topic; order inside a group kept; empty groups dropped', () => {
    expect(groups([item('a', 'snasti'), item('b'), item('c', 'zima'), item('d', 'snasti'), item('e', 'zima')])).toEqual([
      ['zima', ['c', 'e']],
      ['snasti', ['a', 'd']],
      [null, ['b']],
    ]);
  });

  test('all five topics in index order: zima, leto-osen, snasti, nazhivki-ulov, poleznoe', () => {
    expect(GUIDE_TOPICS).toEqual(['zima', 'leto-osen', 'snasti', 'nazhivki-ulov', 'poleznoe']);
    expect(
      groups([item('a', 'poleznoe'), item('b', 'nazhivki-ulov'), item('c', 'leto-osen'), item('d', 'snasti'), item('e')]),
    ).toEqual([
      ['leto-osen', ['c']],
      ['snasti', ['d']],
      ['nazhivki-ulov', ['b']],
      ['poleznoe', ['a']],
      [null, ['e']],
    ]);
  });

  test('no topics → one flat group; no items → no groups', () => {
    expect(groups([item('a'), item('b')])).toEqual([[null, ['a', 'b']]]);
    expect(groups([])).toEqual([]);
  });
});
