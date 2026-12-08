// The {% figure %} tag of article bodies: a simple drawing (knot, rig) from public/images/<article-slug>/.
// One definition for the site (markdoc.config.mjs), the admin (src/keystatic/components.ts) and the tests.
//
// Writers put it on its own line, between blank lines:
//   {% figure src="/images/uzly/klinch.svg" alt="Узел клинч: …" width=640 height=400 caption="…" /%}
// width and height are numbers without quotes (the drawing's viewBox size); caption is optional.

/** A file under /images/<article-slug>/ (lower-case latin, digits, hyphens), SVG or a raster fallback. */
export const FIGURE_SRC_RE = /^\/images\/[a-z0-9]+(?:-[a-z0-9]+)*\/[a-z0-9]+(?:-[a-z0-9]+)*\.(?:svg|png|jpg|webp)$/;

/** Bounds of width / height: a drawing in the reading column never needs more. */
export const FIGURE_MAX_SIDE = 2000;

export type FigureProps = {
  src: string;
  alt: string;
  width: number;
  height: number;
  caption?: string;
};

/** Problems of one figure's attributes (empty = fine); messages are for the build log and the tests. */
export function figureProblems(attrs: Partial<Record<keyof FigureProps, unknown>>): string[] {
  const problems: string[] = [];
  if (typeof attrs.src !== 'string' || !FIGURE_SRC_RE.test(attrs.src))
    problems.push(`figure: src must look like /images/<article-slug>/<name>.svg, got ${JSON.stringify(attrs.src)}`);
  if (typeof attrs.alt !== 'string' || attrs.alt.trim() === '') problems.push('figure: alt must describe the drawing');
  for (const side of ['width', 'height'] as const) {
    const v = attrs[side];
    if (typeof v !== 'number' || !Number.isInteger(v) || v < 1 || v > FIGURE_MAX_SIDE)
      problems.push(`figure: ${side} must be a whole number 1–${FIGURE_MAX_SIDE} without quotes, got ${JSON.stringify(v)}`);
  }
  if (attrs.caption !== undefined && (typeof attrs.caption !== 'string' || attrs.caption.trim() === ''))
    problems.push('figure: caption, when given, must be text');
  return problems;
}
