// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

// Public URL of the deployed site. Used for canonical URLs, Open Graph,
// the sitemap and robots.txt. Netlify sets URL automatically; elsewhere set SITE_URL.
const SITE_URL = process.env.SITE_URL ?? process.env.URL ?? 'https://taher-jhabuawala.netlify.app';
// Sub-path when served from a project page, e.g. "/portfolio" on GitHub Pages.
const BASE_PATH = process.env.BASE_PATH ?? '/';

export default defineConfig({
  site: SITE_URL,
  base: BASE_PATH,
  output: 'static',
  trailingSlash: 'ignore',
  integrations: [sitemap()],
  build: { inlineStylesheets: 'always' },
  vite: { plugins: [tailwindcss()] },
});
