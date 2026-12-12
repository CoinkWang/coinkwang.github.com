import { fileURLToPath } from 'node:url';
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
