import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://bocalanargentina.org',
  trailingSlash: 'always',
  redirects: { '/prensa/': '/noticias/' },
});
