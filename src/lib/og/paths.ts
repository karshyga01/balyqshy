// Where the Open Graph image of a page lives: /og/<page path without slashes>.png
// ("/" → /og/index.png, "/kk/" → /og/kk/index.png, "/zaprety/x/" → /og/zaprety/x.png).

/** `[...path]` param of src/pages/og/[...path].png.ts for a site-relative page path. */
export function ogRouteParam(pagePath: string): string {
  if (!pagePath.startsWith('/')) throw new Error(`ogRouteParam: page path must start with "/": ${pagePath}`);
  const trimmed = pagePath.replace(/^\/|\/$/g, '');
  if (trimmed === '') return 'index';
  return trimmed === 'kk' ? 'kk/index' : trimmed;
}

/** Site-relative URL of the OG image of a page. */
export function ogImagePath(pagePath: string): string {
  return `/og/${ogRouteParam(pagePath)}.png`;
}

/** Size of every OG image. */
export const OG_SIZE = { width: 1200, height: 630 } as const;
