import type { APIRoute } from 'astro';
import { siteConfig } from '../../site.config';
import { formatUtcIso, getAllPosts } from '../lib/posts';
import { feedCanonicalUrl } from '../lib/urls';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeCdata(str: string): string {
  return str.replace(/]]>/g, ']]]]><![CDATA[>');
}

export const GET: APIRoute = async () => {
  const allPosts = await getAllPosts();
  const entries = allPosts.slice(0, siteConfig.feedLimit);
  const feedUpdated = entries[0]?.dateIso ?? formatUtcIso(new Date());
  const selfUrl = feedCanonicalUrl();
  const homeUrl = `${siteConfig.siteUrl}/`;

  const entryXml = entries
    .map((post) => {
      const authorName = post.authors[0] || siteConfig.author.name;
      const categoriesXml = post.tags
        .map((tag) => `    <category term="${escapeXml(tag)}" />`)
        .join('\n');

      return [
        '  <entry>',
        `    <title type="html">${escapeXml(post.title)}</title>`,
        `    <link href="${escapeXml(post.canonicalUrl)}" rel="alternate" type="text/html" title="${escapeXml(post.title)}" />`,
        `    <published>${post.dateIso}</published>`,
        `    <updated>${post.dateIso}</updated>`,
        `    <id>${escapeXml(post.atomId)}</id>`,
        `    <content type="html" xml:base="${escapeXml(post.canonicalUrl)}"><![CDATA[${escapeCdata(post.renderedHtml)}]]></content>`,
        '    <author>',
        `      <name>${escapeXml(authorName)}</name>`,
        '    </author>',
        categoriesXml,
        `    <summary type="html"><![CDATA[${escapeCdata(escapeXml(post.atomSummary))}]]></summary>`,
        '  </entry>',
      ]
        .filter(Boolean)
        .join('\n');
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <generator uri="https://astro.build/">Astro</generator>
  <link href="${escapeXml(selfUrl)}" rel="self" type="application/atom+xml" />
  <link href="${escapeXml(homeUrl)}" rel="alternate" type="text/html" />
  <updated>${feedUpdated}</updated>
  <id>${escapeXml(selfUrl)}</id>
  <title type="html">${escapeXml(siteConfig.title)}</title>
  <subtitle>${escapeXml(siteConfig.description)}</subtitle>
  <author>
    <name>${escapeXml(siteConfig.author.name)}</name>
    <email>${escapeXml(siteConfig.author.email)}</email>
  </author>
${entryXml}
</feed>
`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/atom+xml; charset=utf-8',
    },
  });
};
