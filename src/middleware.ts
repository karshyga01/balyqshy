// Security headers on responses the Cloudflare Worker renders at request time: the Keystatic admin
// (/keystatic, /api/keystatic) and the 404 page for unknown URLs. Static pages get the same headers from
// public/_headers; Cloudflare does not apply that file to Worker responses.
import { defineMiddleware } from 'astro:middleware';
import { isAdminPath, securityHeadersFor, withScriptHashes } from './lib/security/headers';

export const onRequest = defineMiddleware(async (context, next) => {
  const response = await next();
  // Prerendered pages are files on the CDN: their headers come from public/_headers.
  if (context.isPrerendered) return response;

  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(securityHeadersFor(context.url.pathname))) headers.set(name, value);

  const isHtml = headers.get('content-type')?.includes('text/html') ?? false;
  if (isAdminPath(context.url.pathname) && isHtml) {
    // The admin page boots its React islands with Astro's inline scripts: allow exactly those by hash.
    const html = await response.text();
    headers.set('Content-Security-Policy', await withScriptHashes(headers.get('Content-Security-Policy')!, html));
    return new Response(html, { status: response.status, statusText: response.statusText, headers });
  }
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
});
