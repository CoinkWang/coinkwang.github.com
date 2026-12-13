import { getCollection, type CollectionEntry } from 'astro:content';
import { ALLOWED_TAGS, siteConfig, type PostTag } from '../../site.config';
import { postAtomId, postCanonicalUrl, postUrlPath, RESERVED_SLUGS } from './urls';

export interface PostAlert {
  content: string;
  type?: 'primary' | 'secondary' | 'success' | 'warning' | 'danger';
}

export interface NormalizedPost {
  entry: CollectionEntry<'posts'>;
  id: string;
  filename: string;
  slug: string;
  urlPath: string;
  canonicalUrl: string;
  atomId: string;
  title: string;
  subtitle: string | null;
  date: Date;
  dateIso: string;
  dateFormatted: string;
  year: string;
  tags: PostTag[];
  authors: string[];
  alert: PostAlert | null;
  renderedHtml: string;
  preview: string;
  seoDescription: string;
  atomSummary: string;
}

const ALLOWED_TAG_SET = new Set<string>(ALLOWED_TAGS);
const FILENAME_RE = /^(\d{4}-\d{2}-\d{2})-(.+)$/;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function synthesizeTitleFromSlug(slug: string): string {
  return slug
    .split(/[-_]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

function parseUtcDate(rawDate: Date | string | null | undefined, fallbackDateStr: string): Date {
  if (rawDate instanceof Date && !Number.isNaN(rawDate.getTime())) {
    return rawDate;
  }

  const input = typeof rawDate === 'string' && rawDate.trim() ? rawDate.trim() : fallbackDateStr;

  // Match YYYY-MM-DD with optional HH:MM and optional :SS (no timezone => UTC, matching GitHub Actions runner)
  const m = input.match(
    /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?(?:\s*([+-]\d{2}:?\d{2}|Z))?$/,
  );
  if (m) {
    const year = Number(m[1]);
    const month = Number(m[2]);
    const day = Number(m[3]);
    const hour = m[4] ? Number(m[4]) : 0;
    const minute = m[5] ? Number(m[5]) : 0;
    const second = m[6] ? Number(m[6]) : 0;
    const tz = m[7];

    if (!tz || tz === 'Z') {
      return new Date(Date.UTC(year, month - 1, day, hour, minute, second));
    }

    const normalizedTz = tz.includes(':') ? tz : `${tz.slice(0, 3)}:${tz.slice(3)}`;
    return new Date(
      `${year}-${pad2(month)}-${pad2(day)}T${pad2(hour)}:${pad2(minute)}:${pad2(second)}${normalizedTz}`,
    );
  }

  const parsed = new Date(input);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed;
  }

  const [fy, fm, fd] = fallbackDateStr.split('-').map(Number);
  return new Date(Date.UTC(fy, fm - 1, fd, 0, 0, 0));
}

export function formatUtcIso(date: Date): string {
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}T${pad2(date.getUTCHours())}:${pad2(date.getUTCMinutes())}:${pad2(date.getUTCSeconds())}+00:00`;
}

export function formatUtcDate(date: Date): string {
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

function normalizeTags(raw: string | string[] | null | undefined, id: string): PostTag[] {
  if (!raw) return [];
  const list = (Array.isArray(raw) ? raw : [raw])
    .map((t) => String(t).trim())
    .filter(Boolean);

  for (const tag of list) {
    if (!ALLOWED_TAG_SET.has(tag)) {
      throw new Error(`Invalid tag "${tag}" in post "${id}". Allowed: ${ALLOWED_TAGS.join(', ')}`);
    }
  }
  return list as PostTag[];
}

function normalizeAuthors(raw: string | string[] | null | undefined): string[] {
  if (!raw) return [];
  return (Array.isArray(raw) ? raw : [raw])
    .map((a) => String(a).trim())
    .filter(Boolean);
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&nbsp;/g, '\u00a0')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)));
}

export function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<div\b[^>]*\bclass="[^"]*\bfootnotes\b[^"]*"[^>]*>[\s\S]*?<\/div>/gi, '')
    .replace(/<sup\b[^>]*\bid="fnref:[^"]*"[^>]*>[\s\S]*?<\/sup>/gi, '')
    .replace(/<[^>]+>/g, '');
}

function stripMarkdownFallback(body: string): string {
  return body
    .replace(/^import\s+.+$/gm, '')
    .replace(/^export\s+.+$/gm, '')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/[#>*_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getCardPreview(renderedHtml: string, rawBody = ''): string {
  const plain = renderedHtml
    ? decodeHtmlEntities(stripHtml(renderedHtml)).replace(/[\s\u00a0]+/g, ' ').trim()
    : stripMarkdownFallback(rawBody);
  if (plain.length <= 100) {
    return plain;
  }
  return `${plain.slice(0, 97)}...`;
}

function extractFirstBlockHtml(renderedHtml: string): string {
  const trimmed = renderedHtml.trim();
  if (!trimmed) return '';

  // Match first top-level block element (heading, paragraph, blockquote, list, pre, div)
  const blockMatch = trimmed.match(
    /^<(p|h[1-6]|blockquote|ul|ol|pre|div)\b[^>]*>[\s\S]*?<\/\1>/i,
  );
  if (blockMatch) {
    return blockMatch[0];
  }
  return trimmed;
}

export function getSeoDescription(
  renderedHtml: string,
  fallback: string = siteConfig.description,
  rawBody = '',
): string {
  if (!renderedHtml) {
    const plainMd = stripMarkdownFallback(rawBody);
    return plainMd ? plainMd.slice(0, 160) : fallback;
  }
  const firstBlock = extractFirstBlockHtml(renderedHtml);
  const plain = decodeHtmlEntities(stripHtml(firstBlock)).replace(/\s+/g, ' ').trim();
  if (plain) return plain;

  const fullPlain = decodeHtmlEntities(stripHtml(renderedHtml)).replace(/\s+/g, ' ').trim();
  return fullPlain || fallback;
}

export function getAtomSummary(renderedHtml: string, rawBody = ''): string {
  if (!renderedHtml) {
    return stripMarkdownFallback(rawBody).slice(0, 200);
  }
  const firstBlock = extractFirstBlockHtml(renderedHtml);
  return decodeHtmlEntities(stripHtml(firstBlock)).replace(/\s+/g, ' ').trim();
}

let cachedPostsPromise: Promise<NormalizedPost[]> | null = null;

export async function getAllPosts(): Promise<NormalizedPost[]> {
  if (cachedPostsPromise) {
    return cachedPostsPromise;
  }

  cachedPostsPromise = (async () => {
    const entries = await getCollection('posts');
    const seenSlugs = new Map<string, string>();
    const normalized: NormalizedPost[] = [];

    for (const entry of entries) {
      const match = entry.id.match(FILENAME_RE);
      if (!match) {
        throw new Error(`Post filename "${entry.id}.md" does not match YYYY-MM-DD-<slug>`);
      }

      const [, fileDateStr, slug] = match;

      if (RESERVED_SLUGS.has(slug) || RESERVED_SLUGS.has(slug.toLowerCase())) {
        throw new Error(`Post slug "${slug}" (from "${entry.id}.md") collides with a reserved route name`);
      }

      const prevId = seenSlugs.get(slug);
      if (prevId) {
        throw new Error(`Duplicate post slug "${slug}" in "${prevId}.md" and "${entry.id}.md"`);
      }
      seenSlugs.set(slug, entry.id);

      const rawTitle = entry.data.title != null ? String(entry.data.title).trim() : '';
      const title = rawTitle || synthesizeTitleFromSlug(slug);
      const rawSubtitle = entry.data.subtitle != null ? String(entry.data.subtitle).trim() : '';
      const subtitle = rawSubtitle || null;

      const date = parseUtcDate(entry.data.date, fileDateStr);
      const tags = normalizeTags(entry.data.tag, entry.id);
      const authors = normalizeAuthors(entry.data.author);

      const alertContent = entry.data.alert?.content?.trim();
      const alert: PostAlert | null = alertContent
        ? {
            content: alertContent,
            type: entry.data.alert?.type ?? undefined,
          }
        : null;

      const renderedHtml = entry.rendered?.html ?? '';
      const rawBody = entry.body ?? '';
      const filename = entry.filePath ? entry.filePath.split('/').pop() || `${entry.id}.md` : `${entry.id}.md`;

      normalized.push({
        entry,
        id: entry.id,
        filename,
        slug,
        urlPath: postUrlPath(slug),
        canonicalUrl: postCanonicalUrl(slug),
        atomId: postAtomId(slug),
        title,
        subtitle,
        date,
        dateIso: formatUtcIso(date),
        dateFormatted: formatUtcDate(date),
        year: String(date.getUTCFullYear()),
        tags,
        authors,
        alert,
        renderedHtml,
        preview: getCardPreview(renderedHtml, rawBody),
        seoDescription: getSeoDescription(renderedHtml, siteConfig.description, rawBody),
        atomSummary: getAtomSummary(renderedHtml, rawBody),
      });
    }

    // Sort newest first; same-timestamp tie-break descending by slug (matches Jekyll site.posts.reverse)
    normalized.sort((a, b) => {
      const diff = b.date.getTime() - a.date.getTime();
      if (diff !== 0) return diff;
      return b.slug.localeCompare(a.slug);
    });

    return normalized;
  })();

  return cachedPostsPromise;
}

export async function getPostsByTag(tag: PostTag): Promise<NormalizedPost[]> {
  const posts = await getAllPosts();
  return posts.filter((p) => p.tags.includes(tag));
}
