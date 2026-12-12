import { siteConfig } from '../../site.config';

export const RESERVED_SLUGS = new Set([
  'index',
  'about',
  'links',
  '404',
  'feed.xml',
  'og',
  'page',
  'life',
  'fiction',
  'poem',
  'phil',
  'tech',
  'work',
]);

export function postUrlPath(slug: string): string {
  return `/${slug}.html`;
}

export function postCanonicalUrl(slug: string): string {
  return `${siteConfig.siteUrl}/${slug}.html`;
}

export function postAtomId(slug: string): string {
  return `${siteConfig.siteUrl}/${slug}`;
}

export function standaloneUrlPath(name: string): string {
  return `/${name}.html`;
}

export function standaloneCanonicalUrl(name: string): string {
  return `${siteConfig.siteUrl}/${name}`;
}

export function pageUrlPath(pageNum: number): string {
  return pageNum <= 1 ? '/' : `/page/${pageNum}/`;
}

export function pageCanonicalUrl(pageNum: number): string {
  return `${siteConfig.siteUrl}${pageUrlPath(pageNum)}`;
}

export function feedCanonicalUrl(): string {
  return `${siteConfig.siteUrl}/feed.xml`;
}

export function ogImageUrl(slug?: string): string {
  return `${siteConfig.siteUrl}/og/${slug ? encodeURIComponent(slug) : 'default'}.png`;
}

export function tagUrlPath(tag: string): string {
  return `/${tag}.html`;
}

export interface HeadTitleOptions {
  pageTitle?: string;
  pageNum?: number;
  totalPages?: number;
}

function smartifyTitle(text: string): string {
  return text
    .replace(/\.\.\./g, '…')
    .replace(/(^|[\s(\[])"/g, '$1“')
    .replace(/"/g, '”')
    .replace(/(^|[\s(\[])'/g, '$1‘')
    .replace(/'/g, '’');
}

export function buildHeadTitle(options: HeadTitleOptions = {}): string {
  const { pageTitle, pageNum, totalPages } = options;

  if (pageNum && pageNum > 1 && totalPages) {
    return `第 ${pageNum} 页 / 共 ${totalPages} 页 | ${siteConfig.title}`;
  }

  if (pageTitle) {
    return `${smartifyTitle(pageTitle)} | ${siteConfig.title}`;
  }

  return `${siteConfig.title} | ${siteConfig.description}`;
}
