// Security headers (spec §6.9). Static files get them from public/_headers (Cloudflare static assets). That
// includes the 404 page: for an unknown URL the Worker fetches the prerendered 404.html through the ASSETS
// binding and passes its headers on. Responses the Worker renders itself (/keystatic, /api/keystatic) get
// them from src/middleware.ts, because Cloudflare does not apply _headers to those.
// tests/unit/headers.test.ts checks that public/_headers equals SECURITY_HEADERS.

/**
 * Yandex Metrika hosts beyond the brief (yandex.ru/support/metrica/ru/code/install-counter-csp lists the
 * addresses without mapping them to directives). Kept to what a Kazakhstan audience reaches:
 * - mc.yandex.ru: tag.js and hits; mc.yandex.kz / mc.yandex.com: regional hit and cookie-sync domains;
 * - mc.webvisor.org / mc.webvisor.com and the wss:// variants: Webvisor session recording;
 * - metrika/metrica.yandex.{ru,kz,com} in frame-ancestors: the Metrika interface shows the site in a
 *   frame for click/scroll maps and Webvisor playback. Nobody else may frame the site.
 */
const MC = ['https://mc.yandex.ru', 'https://mc.yandex.kz', 'https://mc.yandex.com'];
const MC_WSS = ['wss://mc.yandex.ru', 'wss://mc.yandex.kz', 'wss://mc.yandex.com'];
const WEBVISOR = ['https://mc.webvisor.org', 'https://mc.webvisor.com', 'wss://mc.webvisor.org', 'wss://mc.webvisor.com'];
const METRIKA_UI = [
  'https://metrika.yandex.ru',
  'https://metrica.yandex.ru',
  'https://metrika.yandex.kz',
  'https://metrica.yandex.kz',
  'https://metrika.yandex.com',
  'https://metrica.yandex.com',
];

/**
 * Cloudflare Web Analytics (developers.cloudflare.com/web-analytics/faq/, «Content Security Policy»).
 * Cloudflare injects the beacon into every HTML response at its edge (an external <script type="module">,
 * no inline code), so it is not in our HTML and needs no consent: it sets no cookies. The beacon script
 * comes from static.cloudflareinsights.com; with automatic injection it reports to this site's own
 * /cdn-cgi/rum ('self', checked on the live site), with a manual snippet to cloudflareinsights.com.
 */
const CF_BEACON_SCRIPT = 'https://static.cloudflareinsights.com';
const CF_BEACON_REPORT = 'https://cloudflareinsights.com';

/**
 * Google Analytics 4 (gtag.js), loaded only after consent like Metrika. Hosts from Google's CSP guide
 * (developers.google.com/tag-platform/security/guides/csp, «Google Analytics … without any Ads
 * features»): the script from www.googletagmanager.com; hits to *.google-analytics.com (region1.…),
 * *.analytics.google.com (Google Signals) and www.googletagmanager.com; *.google.com is in Google's
 * connect-src list too. No Ads hosts (doubleclick, googlesyndication): the site shows no ads.
 */
const GTM = 'https://www.googletagmanager.com';
const GA_SCRIPT = [GTM];
const GA_IMG = [GTM, 'https://*.google-analytics.com'];
const GA_CONNECT = [GTM, 'https://*.google-analytics.com', 'https://*.analytics.google.com', 'https://*.google.com'];

/**
 * YouTube thumbnails (https://i.ytimg.com/vi/<id>/hqdefault.jpg) of the {% video %} cards in articles
 * (src/components/articles/Video.astro). Only the image: the card links to YouTube, there is no player frame.
 */
const YT_THUMBS = 'https://i.ytimg.com';

const csp = (directives: Record<string, string[]>) =>
  Object.entries(directives)
    .map(([name, sources]) => [name, ...sources].join(' '))
    .join('; ');

/**
 * CSP of every public page: no inline scripts (islands are external files), no eval. Third parties:
 * Yandex Metrika and Google Analytics (both only after consent), Cloudflare's cookie-less beacon and YouTube
 * thumbnails (images only).
 * connect-src has no https://api.github.com, although the brief listed it for /*: only the Keystatic admin
 * talks to GitHub, and it has its own policy (ADMIN_CSP, set by src/middleware.ts). Public pages never need it.
 */
export const PUBLIC_CSP = csp({
  'default-src': ["'self'"],
  'script-src': ["'self'", ...MC, 'https://yastatic.net', CF_BEACON_SCRIPT, ...GA_SCRIPT],
  'img-src': ["'self'", 'data:', ...MC, ...GA_IMG, YT_THUMBS],
  'connect-src': ["'self'", ...MC, ...MC_WSS, ...WEBVISOR, CF_BEACON_REPORT, ...GA_CONNECT],
  'frame-src': [...MC, ...WEBVISOR.filter((h) => h.startsWith('https:'))],
  'style-src': ["'self'", "'unsafe-inline'"],
  'frame-ancestors': METRIKA_UI,
  'base-uri': ["'self'"],
});

/**
 * CSP of the Keystatic admin (/keystatic, /api/keystatic). Looser than PUBLIC_CSP only where the admin
 * needs it (checked in the browser with this policy applied, see the Task 14 report):
 * - GitHub avatars and repo images; the GitHub API; blob:/data: images for upload previews; YouTube thumbnails
 *   in the preview of the «Видео» block;
 * - Google Fonts: Keystatic's UI (@keystar/ui) loads the Inter font from fonts.googleapis.com; only the
 *   admin, used by the owner, may load it (public pages never use Google Fonts, spec §6.1);
 * - Astro's inline island bootstrap scripts are allowed by their SHA-256 hashes (withScriptHashes),
 *   never by 'unsafe-inline'. No Metrika in the admin.
 * - Cloudflare Web Analytics: the edge injects the beacon into the admin's HTML too, so its script host and
 *   report host are allowed exactly as in PUBLIC_CSP (/cdn-cgi/rum is 'self'); without them the admin logs a
 *   CSP violation on every load.
 */
export const ADMIN_CSP = csp({
  'default-src': ["'self'"],
  'script-src': ["'self'", CF_BEACON_SCRIPT],
  'img-src': ["'self'", 'data:', 'blob:', 'https://avatars.githubusercontent.com', 'https://raw.githubusercontent.com', YT_THUMBS],
  'connect-src': ["'self'", 'https://api.github.com', CF_BEACON_REPORT],
  'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
  'font-src': ["'self'", 'data:', 'https://fonts.gstatic.com'],
  'frame-ancestors': ["'none'"],
  'base-uri': ["'self'"],
  'form-action': ["'self'"],
});

/** Headers of every public response (the /* rule of public/_headers). */
export const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  'Content-Security-Policy': PUBLIC_CSP,
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'geolocation=(), camera=(), microphone=()',
};

/** /keystatic and /api/keystatic, with or without a trailing path. */
export function isAdminPath(pathname: string): boolean {
  return /^\/(api\/)?keystatic(\/|$)/.test(pathname);
}

/** The headers a Worker response for `pathname` must carry (one CSP, never two). */
export function securityHeadersFor(pathname: string): Record<string, string> {
  return isAdminPath(pathname) ? { ...SECURITY_HEADERS, 'Content-Security-Policy': ADMIN_CSP } : { ...SECURITY_HEADERS };
}

const INLINE_SCRIPT = /<script\b((?:(?!\bsrc\s*=)[^>])*)>([\s\S]*?)<\/script>/gi;
const DATA_TYPE = /\btype\s*=\s*["']?application\/(?:ld\+)?json/i;

/** `csp` with a 'sha256-…' source in script-src for every inline script of `html` (JSON blocks are data). */
export async function withScriptHashes(csp: string, html: string): Promise<string> {
  const hashes = new Set<string>();
  for (const [, attrs, body] of html.matchAll(INLINE_SCRIPT)) {
    if (DATA_TYPE.test(attrs)) continue;
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body));
    hashes.add(`'sha256-${btoa(String.fromCharCode(...new Uint8Array(digest)))}'`);
  }
  if (hashes.size === 0) return csp;
  return csp.replace(/(^|;\s*)script-src([^;]*)/, (_, lead: string, sources: string) => `${lead}script-src${sources} ${[...hashes].join(' ')}`);
}
