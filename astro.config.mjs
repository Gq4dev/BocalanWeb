import { defineConfig } from 'astro/config';
import admin from './admin/integration.mjs';

export default defineConfig({
  site: 'https://bocalanargentina.org',
  trailingSlash: 'always',
  integrations: [admin()],
  redirects: { '/prensa/': '/noticias/' },
});
