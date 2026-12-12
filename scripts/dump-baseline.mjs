#!/usr/bin/env node
/**
 * Zero-dependency Node 22 ESM script to capture the authoritative compatibility
 * baseline from the live Jekyll site (https://coink.wang) cross-referenced
 * against local `_posts/`.
 *
 * Output: scripts/baseline.json
 */

import { readdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE_URL = 'https://coink.wang';
const CONCURRENCY = 6;
const MAX_RETRIES = 3;
const RETRY_BASE_MS = 500;

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = resolve(__dirname, '..');
const POSTS_DIR = join(ROOT_DIR, '_posts');
const OUTPUT_PATH = join(__dirname, 'baseline.json');

const TAG_PAGES = [
  '/life.html',
  '/fiction.html',
  '/poem.html',
  '/phil.html',
  '/tech.html',
  '/work.html',
];

const STANDALONE_PAGES = [
  '/about.html',
  '/links.html',
  ...TAG_PAGES,
  '/404.html',
];

const NAMED_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: '\u00a0',
  rsquo: '\u2019',
  lsquo: '\u2018',
  rdquo: '\u201d',
  ldquo: '\u201c',
  mdash: '\u2014',
  ndash: '\u2013',
  hellip: '\u2026',
  copy: '\u00a9',
};

function decodeEntities(str) {
  if (str == null) return str;
  return str.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z][a-zA-Z0-9]+);/g, (match, entity) => {
    if (entity.startsWith('#x') || entity.startsWith('#X')) {
      return String.fromCodePoint(parseInt(entity.slice(2), 16));
    }
    if (entity.startsWith('#')) {
      return String.fromCodePoint(parseInt(entity.slice(1), 10));
    }
    return Object.prototype.hasOwnProperty.call(NAMED_ENTITIES, entity)
      ? NAMED_ENTITIES[entity]
      : match;
  });
}

function stripTags(html) {
  return decodeEntities(html.replace(/<[^>]*>/g, ''));
}

function parseAttributes(tagOpen) {
  const attrs = {};
  // Strip tag name and trailing / or >
  const body = tagOpen.replace(/^<[a-zA-Z0-9:-]+/, '').replace(/\/?>$/, '');
  const re = /([a-zA-Z0-9_:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m;
  while ((m = re.exec(body)) !== null) {
    const key = m[1].toLowerCase();
    const val = m[2] ?? m[3] ?? m[4] ?? '';
    attrs[key] = decodeEntities(val);
  }
  return attrs;
}

function extractHead(html) {
  const headMatch = html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i);
  const head = headMatch ? headMatch[1] : html;

  const titleMatch = head.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const headTitle = titleMatch ? decodeEntities(titleMatch[1]).trim() : null;

  const linkTags = head.match(/<link\b[^>]*>/gi) || [];
  const metaTags = head.match(/<meta\b[^>]*>/gi) || [];

  let canonical = null;
  let atomAutodiscovery = null;
  let relPrev = null;
  let relNext = null;

  for (const tag of linkTags) {
    const attrs = parseAttributes(tag);
    if (attrs.rel === 'canonical' && attrs.href) canonical = attrs.href;
    if (attrs.type === 'application/atom+xml' && attrs.href) atomAutodiscovery = attrs.href;
    if (attrs.rel === 'prev' && attrs.href) relPrev = attrs.href;
    if (attrs.rel === 'next' && attrs.href) relNext = attrs.href;
  }

  let ogUrl = null;
  let description = null;
  let ogType = null;

  for (const tag of metaTags) {
    const attrs = parseAttributes(tag);
    if (attrs.property === 'og:url' && attrs.content !== undefined) ogUrl = attrs.content;
    if (attrs.name === 'description' && attrs.content !== undefined) description = attrs.content;
    if (attrs.property === 'og:type' && attrs.content !== undefined) ogType = attrs.content;
  }

  return {
    headTitle,
    canonical,
    ogUrl,
    description,
    ogType,
    atomAutodiscovery,
    relPrev,
    relNext,
  };
}

function parsePostDom(html) {
  const articleMatch = html.match(/<article\b[^>]*class="[^"]*\barticle\b[^"]*"[^>]*>([\s\S]*?)<\/article>/i);
  const article = articleMatch ? articleMatch[1] : '';

  const headerMatch = article.match(/<header\b[^>]*>([\s\S]*?)<\/header>/i);
  const header = headerMatch ? headerMatch[1] : '';

  const h3Match = header.match(/<h3\b[^>]*>([\s\S]*?)<\/h3>/i);
  const displayTitle = h3Match ? stripTags(h3Match[1]).trim() : null;

  const tags = [];
  for (const m of header.matchAll(/<span\b[^>]*class="[^"]*\bbadge\b[^"]*"[^>]*>([\s\S]*?)<\/span>/gi)) {
    tags.push(stripTags(m[1]).trim());
  }

  // Subtitle is a <p> in <header> that does NOT have class="article-meta"
  let subtitle = null;
  for (const m of header.matchAll(/<p(\b[^>]*)>([\s\S]*?)<\/p>/gi)) {
    const attrs = parseAttributes(`<p${m[1]}>`);
    if (attrs.class && /\barticle-meta\b/.test(attrs.class)) continue;
    subtitle = stripTags(m[2]).trim();
    break;
  }

  const timeMatch = article.match(/<time\b([^>]*)>([\s\S]*?)<\/time>/i);
  const datetimeAttr = timeMatch ? (parseAttributes(`<time${timeMatch[1]}>`).datetime ?? null) : null;
  const publishedText = timeMatch ? stripTags(timeMatch[2]).trim() : null;

  // Alert box rendered directly inside article body <div>
  const alertMatch = article.match(/<div\b[^>]*class="([^"]*\balert\b[^"]*)"[^>]*>/i);
  const hasAlert = Boolean(alertMatch);
  const alertClass = alertMatch ? alertMatch[1].trim() : null;

  // Footnote references: sup[id^="fnref:"]
  const fnrefMatches = article.match(/<sup\b[^>]*\bid="fnref:[^"]*"[^>]*>/gi);
  const footnoteRefCount = fnrefMatches ? fnrefMatches.length : 0;

  // Waline path: init({ ... path: "..." })
  let walinePath = null;
  const initMatch = article.match(/init\s*\(\s*\{([\s\S]*?)\}\s*\)/);
  if (initMatch) {
    const pathMatch = initMatch[1].match(/\bpath\s*:\s*("([^"\\]|\\.)*"|'([^'\\]|\\.)*')/);
    if (pathMatch) {
      const raw = pathMatch[1];
      walinePath = raw.startsWith('"') ? JSON.parse(raw) : raw.slice(1, -1);
    }
  }

  return {
    displayTitle,
    subtitle,
    publishedText,
    datetimeAttr,
    tags,
    hasAlert,
    alertClass,
    footnoteRefCount,
    walinePath,
  };
}

function parsePostListItems(html) {
  const items = [];
  // Split on each <div class="post-link"> block
  const blocks = html.split(/<div\s+class="post-link">/i).slice(1);

  for (const block of blocks) {
    const titleLinkMatch = block.match(/<a\b([^>]*class="[^"]*\bpost-link-title\b[^"]*"[^>]*)>([\s\S]*?)<\/a>/i);
    if (!titleLinkMatch) continue;
    const titleAttrs = parseAttributes(`<a${titleLinkMatch[1]}>`);
    const urlPath = titleAttrs.href ?? null;
    const title = stripTags(titleLinkMatch[2]).trim();

    const metaMatch = block.match(/<span\b[^>]*class="[^"]*\bpost-meta-list\b[^"]*"[^>]*>([\s\S]*?)<\/span>\s*<\/div>/i);
    const metaHtml = metaMatch ? metaMatch[1] : '';

    const tags = [];
    let dateText = null;
    for (const badgeMatch of metaHtml.matchAll(/<span\b[^>]*class="[^"]*\bpost-badge\b[^"]*"[^>]*>([\s\S]*?)<\/span>/gi)) {
      const inner = badgeMatch[1];
      if (/<a\b/i.test(inner)) {
        tags.push(stripTags(inner).trim());
      } else {
        dateText = stripTags(inner).trim();
      }
    }

    const subtitleMatch = block.match(/<div\b[^>]*class="[^"]*\bpost-subtitle\b[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
    const subtitle = subtitleMatch ? stripTags(subtitleMatch[1]).trim() : '';

    const previewMatch = block.match(/<div\b[^>]*class="[^"]*\bpost-preview\b[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
    const preview = previewMatch ? decodeEntities(previewMatch[1]).trim() : '';

    items.push({
      urlPath,
      title,
      tags,
      dateText,
      subtitle,
      preview,
    });
  }

  return items;
}

function parseYearHeadings(html) {
  const headings = [];
  for (const m of html.matchAll(/<h2\b[^>]*class="[^"]*\byear-heading\b[^"]*"[^>]*>([\s\S]*?)<\/h2>/gi)) {
    headings.push(stripTags(m[1]).trim());
  }
  return headings;
}

function parseAboutDom(html) {
  const mainMatch = html.match(/<main\b([^>]*)>([\s\S]*?)<\/main>/i);
  const mainAttrs = mainMatch ? parseAttributes(`<main${mainMatch[1]}>`) : {};
  const mainHtml = mainMatch ? mainMatch[2] : '';

  const cardIds = [];
  for (const m of mainHtml.matchAll(/<article\b([^>]*class="[^"]*\bshot\b[^"]*"[^>]*)>/gi)) {
    const attrs = parseAttributes(`<article${m[1]}>`);
    if (attrs.id) cardIds.push(attrs.id);
  }
  if (cardIds.length === 0) {
    for (const m of mainHtml.matchAll(/<div\b([^>]*class="[^"]*\babout-item\b[^"]*"[^>]*)>/gi)) {
      const attrs = parseAttributes(`<div${m[1]}>`);
      if (attrs.id) cardIds.push(attrs.id);
    }
  }

  const xhsMatch = mainHtml.match(/<a\b([^>]*href="[^"]*xiaohongshu\.com[^"]*"[^>]*)>/i);
  const xiaohongshuHref = xhsMatch ? (parseAttributes(`<a${xhsMatch[1]}>`).href ?? null) : null;

  return {
    mainClass: mainAttrs.class ?? null,
    cardIds,
    hasXiaohongshuLink: Boolean(xiaohongshuHref),
    xiaohongshuHref,
  };
}

function parseLinksDom(html) {
  const friendLinks = [];
  for (const m of html.matchAll(/<div\b[^>]*class="[^"]*\bfriend-links\b[^"]*"[^>]*>([\s\S]*?)<\/div>/gi)) {
    const block = m[1];
    const aMatch = block.match(/<a\b([^>]*)>/i);
    const btnMatch = block.match(/<button\b([^>]*)>([\s\S]*?)<\/button>/i);
    if (!aMatch || !btnMatch) continue;
    const aAttrs = parseAttributes(`<a${aMatch[1]}>`);
    const btnAttrs = parseAttributes(`<button${btnMatch[1]}>`);
    friendLinks.push({
      name: stripTags(btnMatch[2]).trim(),
      href: aAttrs.href ?? null,
      popoverTop: btnAttrs['popover-top'] ?? null,
    });
  }
  return friendLinks;
}

function unwrapXmlText(raw) {
  if (raw == null) return null;
  const cdata = raw.match(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/);
  if (cdata) return cdata[1];
  return decodeEntities(raw);
}

function parseAtomFeed(xml) {
  const feedOpenEnd = xml.indexOf('<entry>');
  const headerXml = feedOpenEnd === -1 ? xml : xml.slice(0, feedOpenEnd);

  const feedId = unwrapXmlText(headerXml.match(/<id>([\s\S]*?)<\/id>/)?.[1] ?? null);
  const feedTitle = unwrapXmlText(headerXml.match(/<title\b[^>]*>([\s\S]*?)<\/title>/)?.[1] ?? null);
  const feedSubtitle = unwrapXmlText(headerXml.match(/<subtitle\b[^>]*>([\s\S]*?)<\/subtitle>/)?.[1] ?? null);
  const feedUpdated = unwrapXmlText(headerXml.match(/<updated>([\s\S]*?)<\/updated>/)?.[1] ?? null);

  let selfLink = null;
  let alternateLink = null;
  for (const m of headerXml.matchAll(/<link\b([^>]*?)\/?>/g)) {
    const attrs = parseAttributes(`<link${m[1]}>`);
    if (attrs.rel === 'self') selfLink = attrs.href ?? null;
    if (attrs.rel === 'alternate') alternateLink = attrs.href ?? null;
  }

  const entryMatches = xml.match(/<entry>[\s\S]*?<\/entry>/g) || [];
  const entries = entryMatches.map((entryXml) => {
    const id = unwrapXmlText(entryXml.match(/<id>([\s\S]*?)<\/id>/)?.[1] ?? null);
    const title = unwrapXmlText(entryXml.match(/<title\b[^>]*>([\s\S]*?)<\/title>/)?.[1] ?? null);
    const published = unwrapXmlText(entryXml.match(/<published>([\s\S]*?)<\/published>/)?.[1] ?? null);
    const updated = unwrapXmlText(entryXml.match(/<updated>([\s\S]*?)<\/updated>/)?.[1] ?? null);

    let alternateHref = null;
    for (const m of entryXml.matchAll(/<link\b([^>]*?)\/?>/g)) {
      const attrs = parseAttributes(`<link${m[1]}>`);
      if (attrs.rel === 'alternate') {
        alternateHref = attrs.href ?? null;
        break;
      }
    }

    const authorMatch = entryXml.match(/<author>[\s\S]*?<name>([\s\S]*?)<\/name>[\s\S]*?<\/author>/);
    const authorName = unwrapXmlText(authorMatch?.[1] ?? null);

    const categories = [];
    for (const m of entryXml.matchAll(/<category\b([^>]*?)\/?>/g)) {
      const attrs = parseAttributes(`<category${m[1]}>`);
      if (attrs.term !== undefined) categories.push(attrs.term);
    }

    const summaryMatch = entryXml.match(/<summary\b[^>]*>([\s\S]*?)<\/summary>/);
    const summary = summaryMatch ? unwrapXmlText(summaryMatch[1]) : null;

    const contentTagMatch = entryXml.match(/<content\b([^>]*)>/);
    const contentAttrs = contentTagMatch ? parseAttributes(`<content${contentTagMatch[1]}>`) : {};
    const contentXmlBase = contentAttrs['xml:base'] ?? null;

    return {
      id,
      title,
      alternateHref,
      published,
      updated,
      authorName,
      categories,
      summary,
      contentXmlBase,
    };
  });

  return {
    id: feedId,
    title: feedTitle,
    subtitle: feedSubtitle,
    updated: feedUpdated,
    selfLink,
    alternateLink,
    entryCount: entries.length,
    entries,
  };
}

async function fetchWithRetry(url) {
  let lastErr;
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const res = await fetch(url, {
        redirect: 'manual',
        headers: { 'user-agent': 'coink-astro-migration-baseline/1.0' },
      });
      const body = await res.text();
      if (res.status >= 500 && attempt < MAX_RETRIES) {
        await new Promise((r) => setTimeout(r, RETRY_BASE_MS * attempt));
        continue;
      }
      return { status: res.status, body };
    } catch (err) {
      lastErr = err;
      if (attempt < MAX_RETRIES) {
        await new Promise((r) => setTimeout(r, RETRY_BASE_MS * attempt));
      }
    }
  }
  throw new Error(`Failed to fetch ${url} after ${MAX_RETRIES} attempts: ${lastErr?.message}`);
}

async function mapConcurrent(items, limit, worker) {
  const results = new Array(items.length);
  let nextIdx = 0;

  async function runWorker() {
    while (true) {
      const idx = nextIdx++;
      if (idx >= items.length) return;
      results[idx] = await worker(items[idx], idx);
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, () => runWorker());
  await Promise.all(workers);
  return results;
}

async function collectPosts() {
  const files = (await readdir(POSTS_DIR))
    .filter((f) => /^(\d{4}-\d{2}-\d{2})-(.+)\.md$/.test(f))
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

  return mapConcurrent(files, CONCURRENCY, async (file) => {
    const match = file.match(/^(\d{4}-\d{2}-\d{2})-(.+)\.md$/);
    const slug = match[2];
    const urlPath = `/${slug}.html`;
    const { status, body } = await fetchWithRetry(`${BASE_URL}${urlPath}`);

    const head = extractHead(body);
    const dom = parsePostDom(body);

    return {
      file,
      slug,
      urlPath,
      httpStatus: status,
      headTitle: head.headTitle,
      canonical: head.canonical,
      ogUrl: head.ogUrl,
      description: head.description,
      ogType: head.ogType,
      atomAutodiscovery: head.atomAutodiscovery,
      ...dom,
    };
  });
}

async function collectPagination() {
  const pages = [];
  const MAX_PAGES = 20;

  for (let pageNum = 1; pageNum <= MAX_PAGES; pageNum++) {
    const urlPath = pageNum === 1 ? '/' : `/page/${pageNum}/`;
    const { status, body } = await fetchWithRetry(`${BASE_URL}${urlPath}`);
    if (pageNum > 1 && status === 404) {
      break;
    }

    const head = extractHead(body);
    const yearHeadings = parseYearHeadings(body);
    const items = parsePostListItems(body);

    pages.push({
      pageNum,
      urlPath,
      httpStatus: status,
      headTitle: head.headTitle,
      canonical: head.canonical,
      ogUrl: head.ogUrl,
      relPrev: head.relPrev,
      relNext: head.relNext,
      yearHeadings,
      items,
    });
  }

  const orderedPostSlugs = pages.flatMap((p) =>
    p.items.map((item) => item.urlPath.replace(/^\//, '').replace(/\.html$/, ''))
  );

  return { pages, orderedPostSlugs };
}

async function collectStandalonePages() {
  return mapConcurrent(STANDALONE_PAGES, CONCURRENCY, async (urlPath) => {
    const { status, body } = await fetchWithRetry(`${BASE_URL}${urlPath}`);
    const head = extractHead(body);

    const record = {
      urlPath,
      httpStatus: status,
      headTitle: head.headTitle,
      canonical: head.canonical,
      ogUrl: head.ogUrl,
    };

    if (TAG_PAGES.includes(urlPath)) {
      record.postUrls = parsePostListItems(body).map((item) => item.urlPath);
    } else if (urlPath === '/about.html') {
      Object.assign(record, parseAboutDom(body));
    } else if (urlPath === '/links.html') {
      record.friendLinks = parseLinksDom(body);
    }

    return record;
  });
}

async function collectFeed() {
  const urlPath = '/feed.xml';
  const { status, body } = await fetchWithRetry(`${BASE_URL}${urlPath}`);
  return {
    urlPath,
    httpStatus: status,
    ...parseAtomFeed(body),
  };
}

async function main() {
  console.error(`Collecting baseline from ${BASE_URL}...`);
  const [posts, pagination, standalonePages, feed] = await Promise.all([
    collectPosts(),
    collectPagination(),
    collectStandalonePages(),
    collectFeed(),
  ]);

  const baseline = {
    baseUrl: BASE_URL,
    postCount: posts.length,
    posts,
    pagination: {
      pageCount: pagination.pages.length,
      orderedPostSlugs: pagination.orderedPostSlugs,
      pages: pagination.pages,
    },
    standalonePages,
    feed,
  };

  await writeFile(OUTPUT_PATH, `${JSON.stringify(baseline, null, 2)}\n`, 'utf8');
  console.error(
    `Wrote ${OUTPUT_PATH} (${posts.length} posts, ${pagination.pages.length} index pages, ${standalonePages.length} standalone/tag pages, ${feed.entryCount} feed entries).`
  );
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
