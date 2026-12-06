// Open Graph images: one 1200×630 PNG per main page, rendered at build time with satori + resvg.
import { describe, expect, test } from 'vitest';
import { ogImagePath, ogRouteParam } from '../../src/lib/og/paths';
import { renderOgPng, renderOgSvg } from '../../src/lib/og/render';

describe('paths', () => {
  test('page path → image path', () => {
    expect(ogImagePath('/')).toBe('/og/index.png');
    expect(ogImagePath('/kk/')).toBe('/og/kk/index.png');
    expect(ogImagePath('/zaprety/')).toBe('/og/zaprety.png');
    expect(ogImagePath('/kk/tyiym/qaragandy-oblysy/')).toBe('/og/kk/tyiym/qaragandy-oblysy.png');
  });

  test('route param of [...path].png', () => {
    expect(ogRouteParam('/')).toBe('index');
    expect(ogRouteParam('/kk/')).toBe('kk/index');
    expect(ogRouteParam('/klev/karaganda/')).toBe('klev/karaganda');
    expect(() => ogRouteParam('klev')).toThrow();
  });
});

describe('render', () => {
  test('1200×630 PNG', async () => {
    const png = await renderOgPng({ lang: 'ru', title: 'Запрет на рыбалку в Карагандинской области 2026', kicker: 'Запреты' });
    expect(png.subarray(1, 4).toString('latin1')).toBe('PNG');
    expect(png.readUInt32BE(16)).toBe(1200);
    expect(png.readUInt32BE(20)).toBe(630);
  });

  test('every Kazakh letter (and Latin, for the brand) has a real glyph, not the missing-glyph box', async () => {
    // A private-use character exists in no font: satori draws the "tofu" box for it. A covered letter
    // must render differently.
    const tofu = await renderOgSvg({ lang: 'kk', title: String.fromCodePoint(0xe000), kicker: '' });
    for (const ch of 'әғқңөұүһіӘҒҚҢӨҰҮҺІжBq') {
      const svg = await renderOgSvg({ lang: 'kk', title: ch, kicker: '' });
      expect(svg, ch).not.toBe(tofu);
    }
  });

  test('a kk image renders', async () => {
    const png = await renderOgPng({ lang: 'kk', title: 'Қарағанды облысында балық аулауға тыйым 2026', kicker: 'Тыйымдар' });
    expect(png.readUInt32BE(16)).toBe(1200);
  });
});
