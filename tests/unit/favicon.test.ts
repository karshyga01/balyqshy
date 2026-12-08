// /favicon.ico: a 32×32 PNG of public/favicon.svg in an ICO container (src/pages/favicon.ico.ts).
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { pngToIco } from '../../src/lib/icon/ico';
import { renderLogoPng } from '../../src/lib/og/render';

describe('favicon.ico', () => {
  const png = new Uint8Array(renderLogoPng(readFileSync('public/favicon.svg', 'utf8'), 32));
  const ico = pngToIco(png, 32);
  const view = new DataView(ico.buffer, ico.byteOffset, ico.byteLength);

  test('ICO header with one 32×32 32-bit entry pointing at the PNG', () => {
    expect([view.getUint16(0, true), view.getUint16(2, true), view.getUint16(4, true)]).toEqual([0, 1, 1]);
    expect([view.getUint8(6), view.getUint8(7)]).toEqual([32, 32]);
    expect(view.getUint16(12, true)).toBe(32);
    expect(view.getUint32(14, true)).toBe(png.length);
    expect(view.getUint32(18, true)).toBe(22);
    expect(ico.length).toBe(22 + png.length);
  });

  test('the embedded image is a 32×32 PNG', () => {
    const inner = Buffer.from(ico.subarray(22));
    expect(inner.subarray(1, 4).toString('latin1')).toBe('PNG');
    expect([inner.readUInt32BE(16), inner.readUInt32BE(20)]).toEqual([32, 32]);
  });

  test('256 px is stored as 0, bad sizes throw', () => {
    expect(pngToIco(png, 256)[6]).toBe(0);
    expect(() => pngToIco(png, 0)).toThrow();
    expect(() => pngToIco(png, 257)).toThrow();
  });
});
