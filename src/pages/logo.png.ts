// Raster site logo for the schema.org Organization (Google wants ≥ 112 px, not SVG): the favicon at 512 px.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { APIRoute } from 'astro';
import { renderLogoPng } from '../lib/og/render';

export const prerender = true;

export const GET: APIRoute = () => {
  const svg = readFileSync(join(process.cwd(), 'public', 'favicon.svg'), 'utf8');
  return new Response(new Uint8Array(renderLogoPng(svg, 512)), { headers: { 'Content-Type': 'image/png' } });
};
