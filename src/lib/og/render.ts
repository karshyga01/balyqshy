// Renders one Open Graph card (1200×630 PNG) with satori (layout → SVG) and resvg (SVG → PNG), at build
// time only. Look: design direction A (docs/mockups/CHOICE.md): deep-water background, sunrise accent.
//
// Fonts: Onest 400/700 WOFF from @fontsource/onest 5.3.2 (OFL-1.1, src/assets/fonts/og/OFL.txt). Satori
// cannot read the site's WOFF2 files. Three subsets cover Kazakh: ұ і in cyrillic, ә ғ қ ң ө ү һ in
// cyrillic-ext. Satori keeps only one font per family name, so each subset gets its own family name
// and the card lists all three in font-family: satori then falls back glyph by glyph.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import satori from 'satori';
import type { Lang } from '../types';
import { OG_SIZE } from './paths';

export interface OgCard {
  lang: Lang;
  /** Main line: the page heading. */
  title: string;
  /** Small label above the title: the section. */
  kicker: string;
}

const C = {
  deep: '#082A31',
  water: '#0F3F48',
  teal: '#3FB5B0',
  foam: '#BFE8E2',
  text: '#F4ECDD',
  muted: '#A3BDBB',
  sun: '#FF9D5C',
  sun2: '#FFCB6B',
  ink: '#2B1407',
};

type FontWeight = 400 | 700;
const SUBSETS = ['cyrillic', 'cyrillic-ext', 'latin'] as const;
const FONT_FAMILY = SUBSETS.map((s) => `'Onest ${s}'`).join(', ');
let fonts: { name: string; data: Buffer; weight: FontWeight; style: 'normal' }[] | undefined;

function loadFonts() {
  // process.cwd() is the project root during `astro build` and vitest (the module itself may be bundled).
  const dir = join(process.cwd(), 'src', 'assets', 'fonts', 'og');
  fonts ??= SUBSETS.flatMap((subset) =>
    ([400, 700] as const).map((weight) => ({
      name: `Onest ${subset}`,
      data: readFileSync(join(dir, `onest-${subset}-${weight}-normal.woff`)),
      weight,
      style: 'normal' as const,
    })),
  );
  return fonts;
}

/** Minimal element tree for satori (no React needed). */
type Node = { type: string; props: Record<string, unknown> & { style?: Record<string, unknown>; children?: unknown } };
const el = (type: string, style: Record<string, unknown>, children?: unknown, extra: Record<string, unknown> = {}): Node => ({
  type,
  props: { style, children, ...extra },
});

/** Long headings get a smaller size so they stay within three lines. */
function titleSize(title: string): number {
  if (title.length <= 34) return 72;
  if (title.length <= 60) return 60;
  return 50;
}

function card({ title, kicker }: OgCard): Node {
  const mark = el('svg', { width: 64, height: 64 }, [
    el('rect', {}, undefined, { width: 32, height: 32, rx: 8, fill: C.water }),
    el('path', {}, undefined, { d: 'M9 17.5a7 7 0 0 1 14 0', fill: 'none', stroke: C.sun2, 'stroke-width': 2, 'stroke-linecap': 'round' }),
    el('path', {}, undefined, { d: 'M16 7v2.5', fill: 'none', stroke: C.sun2, 'stroke-width': 2, 'stroke-linecap': 'round' }),
    el('path', {}, undefined, {
      d: 'M5 22c2.2 0 2.2-1.3 4.4-1.3s2.2 1.3 4.4 1.3 2.2-1.3 4.4-1.3 2.2 1.3 4.4 1.3 2.2-1.3 4.4-1.3',
      fill: 'none',
      stroke: C.teal,
      'stroke-width': 2,
      'stroke-linecap': 'round',
    }),
  ]);
  mark.props.viewBox = '0 0 32 32';

  return el(
    'div',
    {
      width: OG_SIZE.width,
      height: OG_SIZE.height,
      display: 'flex',
      flexDirection: 'column',
      padding: '56px 72px',
      fontFamily: FONT_FAMILY,
      color: C.text,
      backgroundColor: C.deep,
      // Sky of the hero: deep night water at the top, dawn near the horizon.
      backgroundImage: `linear-gradient(180deg, #0A2A3A 0%, ${C.deep} 55%, #1C4F63 70%, #C9875F 79%, ${C.sun2} 84%)`,
      position: 'relative',
    },
    [
      // Rising sun on the horizon and its reflection in the water: the site's memorable element.
      el('div', {
        position: 'absolute',
        left: 900,
        top: 440,
        width: 180,
        height: 180,
        borderRadius: 90,
        backgroundImage: `linear-gradient(180deg, ${C.sun2} 0%, ${C.sun} 100%)`,
      }),
      el('div', {
        position: 'absolute',
        left: 0,
        top: 530,
        width: OG_SIZE.width,
        height: OG_SIZE.height - 530,
        backgroundImage: `linear-gradient(180deg, ${C.water} 0%, ${C.deep} 100%)`,
      }),
      ...[
        { top: 552, left: 930, width: 120 },
        { top: 574, left: 950, width: 80 },
        { top: 594, left: 966, width: 48 },
      ].map((g) =>
        el('div', {
          position: 'absolute',
          top: g.top,
          left: g.left,
          width: g.width,
          height: 6,
          borderRadius: 3,
          backgroundColor: C.sun,
        }),
      ),
      el('div', { display: 'flex', alignItems: 'center', gap: 20 }, [
        mark,
        el('div', { display: 'flex', fontSize: 40, fontWeight: 700, letterSpacing: '-0.02em' }, 'Balyqshy'),
      ]),
      el('div', { position: 'absolute', left: 72, top: 150, width: 1000, height: 300, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 22 }, [
        kicker
          ? el(
              'div',
              {
                display: 'flex',
                alignSelf: 'flex-start',
                padding: '8px 22px',
                borderRadius: 999,
                backgroundColor: C.sun,
                color: C.ink,
                fontSize: 30,
                fontWeight: 700,
              },
              kicker,
            )
          : el('div', { display: 'flex' }),
        el(
          'div',
          { display: 'flex', fontSize: titleSize(title), fontWeight: 700, lineHeight: 1.1, letterSpacing: '-0.02em' },
          title,
        ),
      ]),
      el('div', { position: 'absolute', left: 72, top: 560, display: 'flex', fontSize: 30, color: C.foam }, 'balyqshy.com'),
    ],
  );
}

/** The card as SVG (text converted to paths). */
export async function renderOgSvg(c: OgCard): Promise<string> {
  return satori(card(c) as never, { ...OG_SIZE, fonts: loadFonts() });
}

/** The card as a 1200×630 PNG. */
export async function renderOgPng(c: OgCard): Promise<Buffer> {
  const svg = await renderOgSvg(c);
  return new Resvg(svg, { fitTo: { mode: 'width', value: OG_SIZE.width } }).render().asPng();
}

/** A square raster of the site icon (public/favicon.svg) for the Organization logo. */
export function renderLogoPng(svg: string, size: number): Buffer {
  return new Resvg(svg, { fitTo: { mode: 'width', value: size } }).render().asPng();
}
