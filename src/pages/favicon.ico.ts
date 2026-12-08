// /favicon.ico for browsers that ask for it by default: the site icon (public/favicon.svg) at 32 px, built
// once at build time like /logo.png. Served as a static file with the headers of public/_headers.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { APIRoute } from 'astro';
import { pngToIco } from '../lib/icon/ico';
import { renderLogoPng } from '../lib/og/render';

export const prerender = true;

const SIZE = 32;

export const GET: APIRoute = () => {
  const svg = readFileSync(join(process.cwd(), 'public', 'favicon.svg'), 'utf8');
  const ico = pngToIco(new Uint8Array(renderLogoPng(svg, SIZE)), SIZE);
  return new Response(ico, { headers: { 'Content-Type': 'image/x-icon' } });
};
