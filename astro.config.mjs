import { fileURLToPath } from 'node:url';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';
import { siteConfig } from './site.config.ts';
import { rehypeFootnotes } from './src/plugins/rehype-footnotes.ts';
import { shikiRougeBridge } from './src/plugins/shiki-rouge-bridge.ts';

const activeThemePath = fileURLToPath(
  new URL(`./src/styles/${siteConfig.themeStyle}.scss`, import.meta.url),
);

export default defineConfig({
  site: 'https://coink.wang',
  output: 'static',
  integrations: [
    mdx(),
    sitemap({
      filter: (page) => !/\/404(\.html)?$/.test(page),
      serialize(item) {
        const url = new URL(item.url);
        // Normalize pagination paths to trailing slash and flat HTML pages to match canonical URLs
        if (/^\/page\/\d+$/.test(url.pathname)) {
          url.pathname = `${url.pathname}/`;
        } else if (
          url.pathname !== '/' &&
          !url.pathname.endsWith('/') &&
          !url.pathname.endsWith('.html')
        ) {
          // Standalone pages (about, links, tag pages) use extensionless canonical; posts use .html
          const standalone = new Set([
            '/about',
            '/links',
            '/life',
            '/fiction',
            '/poem',
            '/phil',
            '/tech',
            '/work',
          ]);
          if (!standalone.has(url.pathname)) {
            url.pathname = `${url.pathname}.html`;
          }
        }
        return { ...item, url: url.toString() };
      },
    }),
  ],
  prefetch: {
    prefetchAll: true,
    defaultStrategy: 'hover',
  },
  build: {
    format: 'preserve',
  },
  trailingSlash: 'ignore',
  markdown: {
    rehypePlugins: [rehypeFootnotes],
    shikiConfig: {
      theme: 'css-variables',
      transformers: [shikiRougeBridge()],
      langAlias: {
        'php+HTML': 'php',
        'php+html': 'php',
        url: 'plaintext',
        HTML: 'html',
        HTMl: 'html',
        JSX: 'jsx',
      },
    },
  },
  vite: {
    resolve: {
      alias: {
        '@active-theme': activeThemePath,
      },
    },
    css: {
      preprocessorOptions: {
        scss: {
          silenceDeprecations: [
            'import',
            'global-builtin',
            'color-functions',
            'if-function',
            'slash-div',
          ],
        },
      },
    },
  },
});
