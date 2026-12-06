import { defineConfig } from 'astro/config';
import markdoc from '@astrojs/markdoc';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://balyqshy.com',
  output: 'static',
  // Articles are Markdoc (.mdoc), the format the Keystatic admin edits.
  integrations: [markdoc()],
  vite: {
    plugins: [tailwindcss()],
    build: {
      // Client islands always ship as external files, never inlined into the HTML: the CSP
      // (Task 14) allows no inline scripts. Other assets keep Vite's default limit.
      assetsInlineLimit: (file) => (file.endsWith('.js') ? false : undefined),
    },
  },
});
