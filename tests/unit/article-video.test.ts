// {% video %} in article bodies (spec 2026-12-10): the site renders a YouTube card without a player or script —
// one link with a lazy, sized thumbnail, the title, the author and «Смотреть на YouTube» — the admin's editor
// knows the same tag (so a save keeps it), and an article has at most 3 videos (build error otherwise).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Markdoc } from '@astrojs/markdoc/config';
import { fields } from '@keystatic/core';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, test } from 'vitest';
import markdocConfig from '../../markdoc.config.mjs';
import Video from '../../src/components/articles/Video.astro';
import { MAX_VIDEOS_PER_ARTICLE, videoLang, videoProblems, type VideoProps } from '../../src/lib/articles/video';
import { ARTICLE_COMPONENTS, ARTICLE_EDITOR_OPTIONS } from '../../src/keystatic/components';
import { dataPath } from './data-root';

const ROOT = join(import.meta.dirname, '../..');
const FIXTURE_RU = join(ROOT, 'tests/fixtures/data/articles/ru/zimnyaya-rybalka-dlya-novichka.mdoc');

type Config = Parameters<typeof Markdoc.validate>[1];

// The site's schema with the components replaced by plain tag names, so Markdoc can transform it in Node.
const siteConfig = {
  ...markdocConfig,
  nodes: { ...markdocConfig.nodes, document: { ...markdocConfig.nodes!.document, render: undefined } },
  tags: {
    figure: { ...markdocConfig.tags!.figure, render: 'site-figure' },
    video: { ...markdocConfig.tags!.video, render: 'site-video' },
  },
} as unknown as Config;

/** Validation errors of a Markdoc source (warnings left out), as the build reports them. */
function errors(source: string, config: Config = siteConfig): string[] {
  return Markdoc.validate(Markdoc.parse(source), config)
    .filter((e) => e.error.level === 'error' || e.error.level === 'critical')
    .map((e) => e.error.message);
}

/** Attributes of every {% video %} in a source, as Markdoc hands them to the component. */
function videosOf(source: string): VideoProps[] {
  const out: VideoProps[] = [];
  const walk = (node: unknown) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) return node.forEach(walk);
    const tag = node as { name?: string; attributes?: VideoProps; children?: unknown[] };
    if (tag.name === 'site-video') out.push(tag.attributes!);
    tag.children?.forEach(walk);
  };
  walk(Markdoc.transform(Markdoc.parse(source), siteConfig));
  return out;
}

async function renderVideo(props: VideoProps, path = '/gaidy/test/'): Promise<string> {
  const container = await AstroContainer.create();
  return container.renderToString(Video, { props, request: new Request(`https://balyqshy.com${path}`) });
}

const tag = (id: string) => `{% video id="${id}" title="Тест: видео" author="Тест: канал" /%}`;

describe('{% video %} on the site', () => {
  test('the fixture guide has one valid video', () => {
    const source = readFileSync(FIXTURE_RU, 'utf8');
    expect(errors(source)).toEqual([]);
    expect(videosOf(source)).toEqual([{ id: 'aaaaaaaaaa1', title: 'Тест: как сверлить лунку', author: 'Тест: канал автора' }]);
  });

  test('renders one link card: YouTube page in a new tab, sized lazy thumbnail, title, author, «Смотреть на YouTube»', async () => {
    const html = await renderVideo({ id: 'dQw4w9WgXcQ', title: 'Узел клинч', author: 'Канал автора' });
    const links = [...html.matchAll(/<a\b[^>]*>/g)].map((m) => m[0]);
    expect(links).toHaveLength(1);
    expect(links[0]).toContain('href="https://www.youtube.com/watch?v=dQw4w9WgXcQ"');
    expect(links[0]).toContain('target="_blank"');
    expect(links[0]).toContain('rel="noopener noreferrer"');
    // The whole card is the link: thumbnail and texts are inside it.
    const card = /<a\b[^>]*>([\s\S]*)<\/a>/.exec(html)![1];
    const img = /<img[^>]*>/.exec(card)![0];
    expect(img).toContain('src="https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg"');
    expect(img).toContain('alt="Узел клинч"');
    expect(img).toContain('width="480"');
    expect(img).toContain('height="360"');
    expect(img).toContain('loading="lazy"');
    expect(card).toContain('Узел клинч');
    expect(card).toContain('Канал автора');
    expect(card).toContain('Смотреть на YouTube');
    // No player, no script.
    expect(html).not.toMatch(/<iframe|<script|youtube-nocookie/);
  });

  test('the Kazakh page says «YouTube-та көру»', async () => {
    const html = await renderVideo({ id: 'dQw4w9WgXcQ', title: 'Клинч түйіні', author: 'Арна' }, '/kk/nusqaulyqtar/test/');
    expect(html).toContain('YouTube-та көру');
    expect(html).not.toContain('Смотреть на YouTube');
    expect(videoLang('/kk/')).toBe('kk');
    expect(videoLang('/kkk/')).toBe('ru');
    expect(videoLang('/gaidy/')).toBe('ru');
  });

  test.each([
    ['id too short', '{% video id="abc" title="Т" author="А" /%}'],
    ['id too long', '{% video id="dQw4w9WgXcQx" title="Т" author="А" /%}'],
    ['a whole link instead of the id', '{% video id="https://youtu.be/dQw4w9WgXcQ" title="Т" author="А" /%}'],
    ['bad character in the id', '{% video id="dQw4w9WgXc!" title="Т" author="А" /%}'],
    ['no title', '{% video id="dQw4w9WgXcQ" author="А" /%}'],
    ['empty title', '{% video id="dQw4w9WgXcQ" title=" " author="А" /%}'],
    ['no author', '{% video id="dQw4w9WgXcQ" title="Т" /%}'],
    ['empty author', '{% video id="dQw4w9WgXcQ" title="Т" author="" /%}'],
    ['unknown attribute', '{% video id="dQw4w9WgXcQ" title="Т" author="А" start=10 /%}'],
  ])('build stops on a bad video: %s', (_name, source) => {
    expect(errors(source).length).toBeGreaterThan(0);
  });

  test('videoProblems: Russian messages, empty for a good video', () => {
    expect(videoProblems({ id: 'dQw4w9WgXcQ', title: 'Узел', author: 'Канал' })).toEqual([]);
    expect(videoProblems({ id: 'abc', title: '', author: undefined }).join('\n')).toMatch(/код видео[\s\S]*название[\s\S]*автор/);
  });

  test(`at most ${MAX_VIDEOS_PER_ARTICLE} videos per article (a Russian build error otherwise)`, () => {
    const ids = ['aaaaaaaaaa1', 'aaaaaaaaaa2', 'aaaaaaaaaa3', 'aaaaaaaaaa4'];
    const three = ids.slice(0, 3).map(tag).join('\n\nТекст.\n\n');
    expect(errors(three)).toEqual([]);
    const four = ids.map(tag).join('\n\nТекст.\n\n');
    expect(errors(four)).toEqual(['в статье 4 видео — можно не больше 3: оставьте самые полезные']);
    // Also inside a list item or under a heading.
    expect(errors(`## Видео\n\n${three}\n\n- пункт\n\n  ${tag('aaaaaaaaaa4')}\n`).length).toBe(1);
  });
});

describe('{% video %} in the admin', () => {
  const adminConfig = fields.markdoc.createMarkdocConfig({
    options: ARTICLE_EDITOR_OPTIONS,
    components: ARTICLE_COMPONENTS,
  }) as unknown as Config & { tags: Record<string, { attributes: Record<string, { type?: unknown }> }> };

  test('the «Видео» block declares the same attributes, in the same order and types, as the site', () => {
    expect(ARTICLE_COMPONENTS.video.label).toBe('Видео');
    const site = markdocConfig.tags!.video.attributes!;
    const admin = adminConfig.tags.video.attributes;
    expect(Object.keys(admin)).toEqual(Object.keys(site));
    for (const [name, attr] of Object.entries(site)) expect(admin[name].type, name).toBe((attr as { type: unknown }).type);
  });

  test('the fixture guide with a video opens in the admin without unknown content', () => {
    expect(errors(readFileSync(FIXTURE_RU, 'utf8'), adminConfig)).toEqual([]);
  });
});

describe('videos of real articles', () => {
  const mdoc = (lang: string) => {
    const dir = dataPath('src/content/articles', lang);
    return existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.mdoc')).map((f) => join(dir, f)) : [];
  };
  const files = [...mdoc('ru'), ...mdoc('kk')];

  test('every real article passes the video rules (valid id, title, author, at most 3)', () => {
    for (const file of files) {
      const problems = errors(readFileSync(file, 'utf8')).filter((m) => /video|видео/i.test(m));
      expect(problems, file).toEqual([]);
    }
  });
});
