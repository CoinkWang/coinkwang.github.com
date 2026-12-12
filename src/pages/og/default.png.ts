import type { APIRoute } from 'astro';
import { siteConfig } from '../../../site.config';
import { renderOgCardPng } from '../../lib/og';

export const GET: APIRoute = async () => {
  const png = await renderOgCardPng({
    slug: 'default',
    title: siteConfig.title,
    subtitle: siteConfig.description,
    date: `${siteConfig.copyrightStartYear} – ${new Date().getUTCFullYear()}`,
    tags: ['BLOG', 'BIRDING'],
    author: siteConfig.author.name,
    urlDisplay: 'coink.wang',
  });

  return new Response(new Uint8Array(png), {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
};
