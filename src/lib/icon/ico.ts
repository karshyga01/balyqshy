// /favicon.ico: browsers ask for it even when the page names an SVG icon, and a 404 there is a console error
// (Lighthouse best practices). The file is a single 32×32 PNG of public/favicon.svg in an ICO container
// (PNG-in-ICO, read by every current browser). Pure, so unit tests can import it.

/** Wraps one square PNG (`size` px, at most 256) in an ICO file: 6-byte header, one 16-byte entry, the PNG. */
export function pngToIco(png: Uint8Array, size: number): Uint8Array<ArrayBuffer> {
  if (!Number.isInteger(size) || size < 1 || size > 256) throw new Error(`ICO image size ${size} not in 1…256`);
  const head = new DataView(new ArrayBuffer(22));
  head.setUint16(0, 0, true); // reserved
  head.setUint16(2, 1, true); // type: icon
  head.setUint16(4, 1, true); // one image
  head.setUint8(6, size % 256); // width (0 means 256)
  head.setUint8(7, size % 256); // height
  head.setUint8(8, 0); // no palette
  head.setUint8(9, 0); // reserved
  head.setUint16(10, 1, true); // colour planes
  head.setUint16(12, 32, true); // bits per pixel
  head.setUint32(14, png.length, true); // image size
  head.setUint32(18, 22, true); // image offset
  const out = new Uint8Array(22 + png.length);
  out.set(new Uint8Array(head.buffer), 0);
  out.set(png, 22);
  return out;
}
