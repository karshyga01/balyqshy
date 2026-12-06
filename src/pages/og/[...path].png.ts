// Open Graph cards, prerendered at build time: /og/<page path>.png (1200×630), see src/lib/og.
import type { APIRoute, GetStaticPaths } from 'astro';
import { ogPages } from '../../lib/og/pages';
import { ogRouteParam } from '../../lib/og/paths';
import { renderOgPng, type OgCard } from '../../lib/og/render';

export const prerender = true;

export const getStaticPaths = (async () =>
  (await ogPages()).map(({ path, lang, title, kicker }) => ({
    params: { path: ogRouteParam(path) },
    props: { lang, title, kicker },
  }))) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ props }) => {
  const png = await renderOgPng(props as OgCard);
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
};
