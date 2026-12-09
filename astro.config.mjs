import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import markdoc from '@astrojs/markdoc';
import react from '@astrojs/react';
import keystatic from '@keystatic/astro';
import tailwindcss from '@tailwindcss/vite';
import { hreflangSitemap } from './src/integrations/sitemap-hreflang.mjs';
import { testBuildMarker } from './src/integrations/test-build-marker.mjs';
import { parseKeystaticRepo, resolveGaId, resolveSiteVerification, resolveYmId } from './src/lib/build-env.ts';

// Only `astro build` and `astro preview` use the Cloudflare adapter. Without it, `astro dev` stays a
// Node server: with it, the dev server would run inside workerd, where Keystatic's local mode
// (reading and writing files in the repo) cannot work. Vitest (getViteConfig) and `astro check`
// do not need the adapter either, and its Vite plugin would start workerd under Vitest.
const astroCommand = process.argv.slice(2).find((a) => !a.startsWith('-'));
const useAdapter = astroCommand === 'build' || astroCommand === 'preview';

// Build-time variables of the deploy workflow (docs/OPERATIONS.md): a value that is set but malformed
// stops the build here, with a Russian message, instead of producing a site with a broken admin or analytics.
if (astroCommand === 'build') {
  parseKeystaticRepo(process.env.PUBLIC_KEYSTATIC_REPO);
  resolveYmId(process.env.PUBLIC_YM_ID, process.env.BALYQSHY_TEST === '1');
  resolveGaId(process.env.PUBLIC_GA_ID, process.env.BALYQSHY_TEST === '1');
  resolveSiteVerification('PUBLIC_GSC_VERIFICATION', process.env.PUBLIC_GSC_VERIFICATION);
  resolveSiteVerification('PUBLIC_BING_VERIFICATION', process.env.PUBLIC_BING_VERIFICATION);
}

export default defineConfig({
  site: 'https://balyqshy.com',
  // Every public page is prerendered to .html. Only the Keystatic routes (/keystatic, /api/keystatic)
  // set `prerender = false` and run on demand in the Cloudflare Worker.
  output: 'static',
  adapter: useAdapter
    ? cloudflare({
        // Prerender in Node as before (the pages read the forecast cache and data files with node:fs).
        prerenderEnvironment: 'node',
        // Images are optimized at build time; no Cloudflare Images binding at run time.
        imageService: 'compile',
      })
    : undefined,
  // No Astro sessions: nothing uses them, and the adapter would otherwise require a KV namespace.
  session: false,
  // Articles are Markdoc (.mdoc), the format the Keystatic admin edits. React is only for the admin UI.
  // The sitemap reads hreflang alternates from the built pages; test builds leave a do-not-deploy marker.
  integrations: [react(), markdoc(), keystatic(), ...hreflangSitemap(), testBuildMarker()],
  vite: {
    plugins: [tailwindcss()],
    build: {
      // Client islands always ship as external files, never inlined into the HTML: the CSP
      // (Task 14) allows no inline scripts. Other assets keep Vite's default limit.
      assetsInlineLimit: (file) => (file.endsWith('.js') ? false : undefined),
    },
  },
});
