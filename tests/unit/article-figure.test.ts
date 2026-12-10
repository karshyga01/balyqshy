// {% figure %} in article bodies: the site renders it as <figure><a><img …></a></figure>, the admin's editor
// knows the same tag (so a save keeps it), and every drawing a real article uses exists and is light.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { Markdoc } from '@astrojs/markdoc/config';
import { fields } from '@keystatic/core';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, test } from 'vitest';
import markdocConfig from '../../markdoc.config.mjs';
import Figure from '../../src/components/articles/Figure.astro';
import { figureProblems, type FigureProps } from '../../src/lib/articles/figure';
import { ARTICLE_COMPONENTS, ARTICLE_EDITOR_OPTIONS } from '../../src/keystatic/components';
import { dataPath } from './data-root';

const ROOT = join(import.meta.dirname, '../..');
const FIXTURE = join(ROOT, 'tests/fixtures/data/articles/ru/zimnyaya-rybalka-dlya-novichka.mdoc');

const mdocFiles = (dir: string) =>
  existsSync(dir)
    ? readdirSync(dir)
        .filter((f) => f.endsWith('.mdoc'))
        .map((f) => join(dir, f))
    : [];
const realArticles = [...mdocFiles(dataPath('src/content/articles/ru')), ...mdocFiles(dataPath('src/content/articles/kk'))];
const fixtureArticles = [...mdocFiles(join(ROOT, 'tests/fixtures/data/articles/ru')), ...mdocFiles(join(ROOT, 'tests/fixtures/data/articles/kk'))];
const short = (file: string) => file.split(/[\\/]/).slice(-3).join('/');

// The site's schema with the components replaced by plain tag names, so Markdoc can transform it in Node.
const siteConfig = {
  ...markdocConfig,
  nodes: { ...markdocConfig.nodes, document: { ...markdocConfig.nodes!.document, render: undefined } },
  tags: {
    figure: { ...markdocConfig.tags!.figure, render: 'site-figure' },
    video: { ...markdocConfig.tags!.video, render: 'site-video' },
  },
} as unknown as Parameters<typeof Markdoc.validate>[1];

/** Validation errors of a Markdoc source against a config (warnings left out). */
function errors(source: string, config: Parameters<typeof Markdoc.validate>[1]) {
  return Markdoc.validate(Markdoc.parse(source), config)
    .filter((e) => e.error.level === 'error' || e.error.level === 'critical')
    .map((e) => `${e.lines[0] + 1}: ${e.error.message}`);
}

/** Attributes of every {% figure %} in a source, as Markdoc hands them to the component. */
function figuresOf(source: string): FigureProps[] {
  const out: FigureProps[] = [];
  const walk = (node: unknown) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) return node.forEach(walk);
    const tag = node as { name?: string; attributes?: FigureProps; children?: unknown[] };
    if (tag.name === 'site-figure') out.push(tag.attributes!);
    tag.children?.forEach(walk);
  };
  walk(Markdoc.transform(Markdoc.parse(source), siteConfig));
  return out;
}

async function renderFigure(props: FigureProps): Promise<string> {
  const container = await AstroContainer.create();
  return container.renderToString(Figure, { props });
}

describe('{% figure %} on the site', () => {
  test('the fixture guide renders <figure><a><img src alt width height lazy></a> with a caption', async () => {
    const source = readFileSync(FIXTURE, 'utf8');
    expect(errors(source, siteConfig)).toEqual([]);
    const figs = figuresOf(source);
    expect(figs).toEqual([
      {
        src: '/images/zimnyaya-rybalka-dlya-novichka/lunka.svg',
        alt: 'Тест: схема лунки во льду',
        width: 800,
        height: 450,
        caption: 'Тест: подпись к рисунку',
      },
    ]);
    const html = await renderFigure(figs[0]);
    // The image links to its own file: on a phone a tap opens the drawing full size.
    expect(html).toMatch(
      /<figure[^>]*>\s*<a href="\/images\/zimnyaya-rybalka-dlya-novichka\/lunka\.svg"[^>]*>\s*<img[^>]*>\s*<\/a>\s*<figcaption[^>]*>Тест: подпись к рисунку<\/figcaption>\s*<\/figure>/,
    );
    const img = /<img[^>]*>/.exec(html)![0];
    expect(img).toContain('src="/images/zimnyaya-rybalka-dlya-novichka/lunka.svg"');
    expect(img).toContain('alt="Тест: схема лунки во льду"');
    expect(img).toContain('width="800"');
    expect(img).toContain('height="450"');
    expect(img).toContain('loading="lazy"');
    expect(img).toContain('decoding="async"');
  });

  test('without a caption there is no <figcaption>', async () => {
    const html = await renderFigure({ src: '/images/uzly/klinch.svg', alt: 'Узел', width: 640, height: 400 });
    expect(html).toContain('<figure');
    expect(html).not.toContain('<figcaption');
  });

  test.each([
    ['no width', '{% figure src="/images/uzly/a.svg" alt="Узел" height=400 /%}'],
    ['width in quotes', '{% figure src="/images/uzly/a.svg" alt="Узел" width="640" height=400 /%}'],
    ['no alt', '{% figure src="/images/uzly/a.svg" width=640 height=400 /%}'],
    ['empty alt', '{% figure src="/images/uzly/a.svg" alt=" " width=640 height=400 /%}'],
    ['src outside /images/', '{% figure src="/favicon.svg" alt="Узел" width=640 height=400 /%}'],
    ['external src', '{% figure src="https://example.com/a.svg" alt="Узел" width=640 height=400 /%}'],
    ['fractional size', '{% figure src="/images/uzly/a.svg" alt="Узел" width=640.5 height=400 /%}'],
    ['unknown attribute', '{% figure src="/images/uzly/a.svg" alt="Узел" width=640 height=400 title="x" /%}'],
  ])('build stops on a bad figure: %s', (_name, source) => {
    expect(errors(source, siteConfig).length).toBeGreaterThan(0);
  });

  test('figureProblems accepts a good figure', () => {
    expect(figureProblems({ src: '/images/uzly/klinch.svg', alt: 'Узел клинч', width: 640, height: 400 })).toEqual([]);
  });
});

describe('{% figure %} in the admin', () => {
  // The schema the admin's editor builds from keystatic.config.ts (same options and components).
  const adminConfig = fields.markdoc.createMarkdocConfig({
    options: ARTICLE_EDITOR_OPTIONS,
    components: ARTICLE_COMPONENTS,
  }) as unknown as Parameters<typeof Markdoc.validate>[1] & { tags: Record<string, { attributes: Record<string, { type?: unknown }> }> };

  test('declares the same attributes, in the same order and types, as the site', () => {
    const site = markdocConfig.tags!.figure.attributes!;
    const admin = adminConfig.tags.figure.attributes;
    expect(Object.keys(admin)).toEqual(Object.keys(site));
    for (const [name, attr] of Object.entries(site)) expect(admin[name].type, name).toBe((attr as { type: unknown }).type);
  });

  test('knows every tag the site defines', () => {
    expect(Object.keys(adminConfig.tags).sort()).toEqual(Object.keys(markdocConfig.tags!).sort());
  });

  test('the check below is real: an editor without the component reports the tag as unknown', () => {
    const bare = fields.markdoc.createMarkdocConfig({ options: ARTICLE_EDITOR_OPTIONS }) as unknown as Parameters<typeof Markdoc.validate>[1];
    expect(errors(readFileSync(FIXTURE, 'utf8'), bare).join('\n')).toContain("Undefined tag: 'figure'");
  });

  test.each([...realArticles, ...fixtureArticles].map((file) => [short(file), file]))(
    '%s opens in the admin without unknown content',
    (_name, file) => {
      expect(errors(readFileSync(file, 'utf8'), adminConfig)).toEqual([]);
    },
  );
});

describe('drawings of real articles', () => {
  const used = realArticles.flatMap((file) => figuresOf(readFileSync(file, 'utf8')).map((fig) => ({ ...fig, article: short(file) })));

  test('every real article passes the site schema', () => {
    for (const file of realArticles) expect(errors(readFileSync(file, 'utf8'), siteConfig), short(file)).toEqual([]);
  });

  test.runIf(used.length > 0).each(used)('$article → $src exists, is small and matches width/height', (fig) => {
    const path = join(ROOT, 'public', fig.src);
    expect(existsSync(path), `${fig.src} is missing in public/`).toBe(true);
    // Lighthouse: drawings are a few kilobytes, never a heavy picture.
    expect(statSync(path).size, fig.src).toBeLessThanOrEqual(60_000);
    if (!fig.src.endsWith('.svg')) return;
    const svg = readFileSync(path, 'utf8');
    // Static drawing only: no scripts, no embedded or remote content.
    expect(svg).not.toMatch(/<script|<foreignObject|<image|\bon[a-z]+\s*=|href\s*=\s*["'](?!#)|url\(\s*["']?(?!#)/i);
    const viewBox = /viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)\s*["']/.exec(svg);
    expect(viewBox, `${fig.src} needs a viewBox`).not.toBeNull();
    const [vw, vh] = [Number(viewBox![1]), Number(viewBox![2])];
    // width/height keep the drawing's proportions (else it is stretched and the page jumps).
    expect(Math.abs(fig.width / fig.height - vw / vh) / (vw / vh), fig.src).toBeLessThan(0.01);
  });
});
