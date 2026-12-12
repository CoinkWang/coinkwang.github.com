import type { APIRoute, GetStaticPaths } from 'astro';
import { siteConfig } from '../../../site.config';
import { renderOgCardPng } from '../../lib/og';
import { getAllPosts, type NormalizedPost } from '../../lib/posts';

export const getStaticPaths: GetStaticPaths = async () => {
  const posts = await getAllPosts();
  return posts.map((post) => ({
    params: { slug: post.slug },
    props: { post },
  }));
};

export const GET: APIRoute = async ({ props }) => {
  const { post } = props as { post: NormalizedPost };
  const png = await renderOgCardPng({
    slug: post.slug,
    title: post.title,
    subtitle: post.subtitle,
    excerpt: post.seoDescription,
    date: post.dateFormatted,
    tags: post.tags,
    author: post.authors[0] || siteConfig.author.name,
    urlDisplay: `coink.wang${post.urlPath}`,
  });

  return new Response(new Uint8Array(png), {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
};
