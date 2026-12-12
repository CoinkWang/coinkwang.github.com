export const THEME_STYLES = [
  'glance',
  'pixel',
] as const;

export type ThemeStyle = (typeof THEME_STYLES)[number];

const THEME_STYLE_SET = new Set<string>(THEME_STYLES);

export function resolveThemeStyle(envValue: string | undefined): ThemeStyle {
  const candidate = envValue?.trim();
  if (candidate && THEME_STYLE_SET.has(candidate)) {
    return candidate as ThemeStyle;
  }
  return 'pixel';
}

export const ALLOWED_TAGS = [
  'life',
  'fiction',
  'poem',
  'phil',
  'tech',
  'work',
] as const;

export type PostTag = (typeof ALLOWED_TAGS)[number];

export interface HeaderPageLink {
  href: string;
  title: string;
}

export interface SiteConfig {
  siteUrl: string;
  title: string;
  /** Title string as rendered in <title> by jekyll-seo-tag (without the pipe separator) */
  seoTitle: string;
  description: string;
  /** Description string with typographic apostrophe for <title> parity */
  seoDescriptionTitle: string;
  lang: string;
  copyrightStartYear: number;
  author: {
    name: string;
    email: string;
  };
  showSubtitle: boolean;
  themeStyle: ThemeStyle;
  headerPages: HeaderPageLink[];
  waline: {
    serverUrl: string;
  };
  paginate: number;
  feedLimit: number;
}

export const siteConfig: SiteConfig = {
  siteUrl: 'https://coink.wang',
  title: 'Coink | DO BOOM!',
  seoTitle: 'Coink DO BOOM!',
  description: "Coink's Blog",
  seoDescriptionTitle: 'Coink’s Blog',
  lang: 'en',
  copyrightStartYear: 2015,
  author: {
    name: 'CoinkWang',
    email: 'cn.coink.wang@gmail.com',
  },
  showSubtitle: true,
  themeStyle: resolveThemeStyle(process.env.SITE_THEME),
  headerPages: [
    { href: '/about.html', title: 'About' },
    { href: '/links.html', title: 'Friends' },
  ],
  waline: {
    serverUrl: 'https://comments.coink.wang',
  },
  paginate: 10,
  feedLimit: 10,
};
