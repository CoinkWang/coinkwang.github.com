import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const rawArgs = process.argv.slice(2);
let distArg = 'dist';
let requireSubset = process.env.REQUIRE_FONT_SUBSET === '1';

for (const arg of rawArgs) {
  if (arg === '--require-subset') {
    requireSubset = true;
  } else if (!arg.startsWith('-')) {
    distArg = arg;
  }
}

const distDir = path.resolve(root, distArg);
const postsDir = path.resolve(root, '_posts');
const themeStyle = (process.env.SITE_THEME || '').trim() || 'pixel';

const TAG_SLUGS = ['life', 'fiction', 'poem', 'phil', 'tech', 'work'];
const SITE_URL = 'https://coink.wang';
const PAGINATE = 10;
const FILENAME_RE = /^(\d{4}-\d{2}-\d{2})-(.+)\.(md|mdx)$/;

function decodeHtml(str) {
  return str
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'");
}

function getTagText(html, tag) {
  const m = html.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  return m ? decodeHtml(m[1]).trim() : null;
}

function getLinkHref(html, rel) {
  const re = new RegExp(
    `<link\\b[^>]*\\brel=["']${rel}["'][^>]*\\bhref=["']([^"']+)["']|<link\\b[^>]*\\bhref=["']([^"']+)["'][^>]*\\brel=["']${rel}["']`,
    'i',
  );
  const m = html.match(re);
  return m ? decodeHtml(m[1] || m[2]) : null;
}

function getMetaProperty(html, prop) {
  const re = new RegExp(
    `<meta\\b[^>]*\\bproperty=["']${prop}["'][^>]*\\bcontent=["']([^"']+)["']|<meta\\b[^>]*\\bcontent=["']([^"']+)["'][^>]*\\bproperty=["']${prop}["']`,
    'i',
  );
  const m = html.match(re);
  return m ? decodeHtml(m[1] || m[2]) : null;
}

function walkFiles(dir, exts, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, exts, out);
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      out.push(full);
    }
  }
  return out;
}

function hasExactPath(baseDir, relPath) {
  const parts = relPath.split('/').filter(Boolean);
  let cur = baseDir;
  for (const part of parts) {
    if (!fs.existsSync(cur) || !fs.statSync(cur).isDirectory()) return false;
    const entries = fs.readdirSync(cur);
    if (!entries.includes(part)) return false;
    cur = path.join(cur, part);
  }
  return true;
}

function isValidPng(filePath) {
  if (!fs.existsSync(filePath)) return false;
  const buf = fs.readFileSync(filePath);
  return (
    buf.length > 2048 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  );
}

const errors = [];
function check(cond, msg) {
  if (!cond) errors.push(msg);
}

check(fs.existsSync(distDir) && fs.statSync(distDir).isDirectory(), `Dist directory not found: ${distDir}`);
if (errors.length > 0) {
  console.error(`FAILED: ${errors[0]}`);
  process.exit(1);
}

// Discover all source post slugs dynamically from _posts/
const sourceSlugs = fs
  .readdirSync(postsDir)
  .filter((name) => FILENAME_RE.test(name))
  .map((name) => name.match(FILENAME_RE)[2]);

check(sourceSlugs.length > 0, 'No posts found in _posts/');

const distEntries = new Set(fs.readdirSync(distDir));

// ---------------------------------------------------------------------------
// 1. Posts, OG Cards, Footnotes & Code Highlighting
// ---------------------------------------------------------------------------
let totalCodeBlocks = 0;
let checkedAstroImages = 0;

check(isValidPng(path.join(distDir, 'og', 'default.png')), 'Missing or invalid default OG card: dist/og/default.png');

for (const slug of sourceSlugs) {
  const filename = `${slug}.html`;
  check(distEntries.has(filename), `Missing post HTML in dist/: ${filename}`);
  const ogRel = `og/${slug}.png`;
  check(isValidPng(path.join(distDir, ogRel)), `Missing or invalid OG card: dist/${ogRel}`);
  if (!distEntries.has(filename)) continue;

  const html = fs.readFileSync(path.join(distDir, filename), 'utf8');
  const title = getTagText(html, 'title');
  const canonical = getLinkHref(html, 'canonical');
  const ogUrl = getMetaProperty(html, 'og:url');
  const ogImage = getMetaProperty(html, 'og:image');
  const ogLocale = getMetaProperty(html, 'og:locale');
  const walineMatch = html.match(/id="waline"[^>]*data-waline-path="([^"]+)"/i);

  check(Boolean(title), `${filename} missing <title>`);
  check(canonical === `${SITE_URL}/${slug}.html`, `${filename} canonical mismatch: got "${canonical}"`);
  check(ogUrl === `${SITE_URL}/${slug}.html`, `${filename} og:url mismatch: got "${ogUrl}"`);
  check(
    ogImage === `${SITE_URL}/og/${encodeURIComponent(slug)}.png`,
    `${filename} og:image mismatch: got "${ogImage}"`,
  );
  check(ogLocale === 'zh_CN', `${filename} og:locale should be zh_CN, got "${ogLocale}"`);
  check(walineMatch?.[1] === `/${slug}.html`, `${filename} walinePath mismatch: got "${walineMatch?.[1]}"`);

  // Footnotes contract
  check(!html.includes('user-content-fn'), `${filename} leaked raw "user-content-fn"`);
  check(!html.includes('footnote-label'), `${filename} leaked raw "footnote-label"`);

  const fnRefMatches = [...html.matchAll(/<sup\b[^>]*\bid="fnref:([^"]+)"[^>]*>/gi)];
  if (fnRefMatches.length > 0) {
    const fnDefinitions = new Map();
    for (const m of html.matchAll(/<li\b[^>]*\bid="fn:([^"]+)"[^>]*>([\s\S]*?)<\/li>/gi)) {
      const id = m[1];
      const textContent = decodeHtml(m[2].replace(/<[^>]+>/g, '')).trim();
      fnDefinitions.set(id, textContent);
    }

    for (const refMatch of fnRefMatches) {
      const refId = refMatch[1];
      check(
        fnDefinitions.has(refId) && fnDefinitions.get(refId).length > 0,
        `${filename} footnote ref "fnref:${refId}" does not point to a non-empty <li id="fn:${refId}">`,
      );
    }
  }

  // Code highlighting contract: .highlighter-rouge > .highlight > pre.highlight, zero inline style=
  const preHighlightMatches = [...html.matchAll(/<pre\b[^>]*class="[^"]*\bhighlight\b[^"]*"[^>]*>[\s\S]*?<\/pre>/gi)];
  const rougeWrapperMatches = [
    ...html.matchAll(
      /<div\b[^>]*class="[^"]*\bhighlighter-rouge\b[^"]*"[^>]*>\s*<div\b[^>]*class="[^"]*\bhighlight\b[^"]*"[^>]*>\s*<pre\b[^>]*class="[^"]*\bhighlight\b[^"]*"[^>]*>/gi,
    ),
  ];

  check(
    preHighlightMatches.length === rougeWrapperMatches.length,
    `${filename} has ${preHighlightMatches.length} <pre class="highlight"> but ${rougeWrapperMatches.length} .highlighter-rouge > .highlight > pre.highlight wrappers`,
  );

  for (const preMatch of preHighlightMatches) {
    totalCodeBlocks++;
    const preHtml = preMatch[0];
    const openPreTag = preHtml.match(/^<pre\b[^>]*>/i)?.[0] || '';
    check(!/\bstyle\s*=/i.test(openPreTag), `${filename} <pre class="highlight"> has forbidden inline style=`);
    const spanTags = preHtml.match(/<span\b[^>]*>/gi) || [];
    for (const spanTag of spanTags) {
      if (/\bstyle\s*=/i.test(spanTag)) {
        check(false, `${filename} token <span> inside <pre class="highlight"> has forbidden inline style=`);
        break;
      }
    }
  }

  // Verify every Astro-bundled image referenced in the post exists in dist/
  for (const imgMatch of html.matchAll(/<img\b[^>]*\bsrc="(\/_astro\/[^"]+)"/gi)) {
    const assetRel = imgMatch[1].replace(/^\//, '');
    checkedAstroImages++;
    check(hasExactPath(distDir, assetRel), `${filename} references missing built image: ${imgMatch[1]}`);
  }
}

check(totalCodeBlocks > 0, 'Expected highlighted code blocks across posts, found 0');
check(checkedAstroImages > 0, 'Expected Astro-built /_astro/ images in posts, found 0');

// ---------------------------------------------------------------------------
// 2. Dynamic Pagination, Standalone & Tag Pages
// ---------------------------------------------------------------------------
const totalPages = Math.max(1, Math.ceil(sourceSlugs.length / PAGINATE));
const collectedSlugs = [];

for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
  const relFile = pageNum === 1 ? 'index.html' : `page/${pageNum}/index.html`;
  check(hasExactPath(distDir, relFile), `Missing pagination file: ${relFile}`);
  if (!hasExactPath(distDir, relFile)) continue;

  const html = fs.readFileSync(path.join(distDir, relFile), 'utf8');
  const cardHrefs = [...html.matchAll(/<a href="\/([^"]+)\.html" class="clean-link post-link-title">/g)].map((m) => m[1]);
  collectedSlugs.push(...cardHrefs);
}

check(!fs.existsSync(path.join(distDir, 'page', String(totalPages + 1))), `Unexpected extra pagination dir: dist/page/${totalPages + 1}`);
check(
  collectedSlugs.length === sourceSlugs.length,
  `Pagination post count mismatch: got ${collectedSlugs.length}, expected ${sourceSlugs.length}`,
);

for (const page of ['about.html', 'links.html', '404.html', ...TAG_SLUGS.map((t) => `${t}.html`)]) {
  check(distEntries.has(page), `Missing standalone/tag page: ${page}`);
}

// ---------------------------------------------------------------------------
// 3. Static Root Files, Sitemap & Robots.txt
// ---------------------------------------------------------------------------
for (const asset of [
  '.nojekyll',
  'CNAME',
  'keybase.txt',
  'favicon.ico',
  'robots.txt',
  'sitemap-index.xml',
  'feed.xml',
  'assets/fonts/pixel.css',
  'assets/favicon/site.webmanifest',
]) {
  check(hasExactPath(distDir, asset), `Missing required asset in dist/: ${asset}`);
}

if (hasExactPath(distDir, 'CNAME')) {
  const cname = fs.readFileSync(path.join(distDir, 'CNAME'), 'utf8').trim();
  check(cname === 'coink.wang', `dist/CNAME mismatch: got "${cname}", expected "coink.wang"`);
}

if (hasExactPath(distDir, 'robots.txt')) {
  const robots = fs.readFileSync(path.join(distDir, 'robots.txt'), 'utf8');
  check(robots.includes(`${SITE_URL}/sitemap-index.xml`), 'robots.txt missing Sitemap URL');
}

if (hasExactPath(distDir, 'sitemap-index.xml')) {
  const smIndex = fs.readFileSync(path.join(distDir, 'sitemap-index.xml'), 'utf8');
  check(smIndex.includes('sitemap-0.xml'), 'sitemap-index.xml missing sitemap-0.xml reference');
  if (hasExactPath(distDir, 'sitemap-0.xml')) {
    const sm0 = fs.readFileSync(path.join(distDir, 'sitemap-0.xml'), 'utf8');
    check(sm0.includes(`${SITE_URL}/`), 'sitemap-0.xml missing site URLs');
    check(!sm0.includes(`${SITE_URL}/404.html`), 'sitemap-0.xml should exclude 404.html');
  } else {
    check(false, 'Missing dist/sitemap-0.xml');
  }
}

// ---------------------------------------------------------------------------
// 4. Atom Feed Contract (dist/feed.xml)
// ---------------------------------------------------------------------------
const feedPath = path.join(distDir, 'feed.xml');
if (hasExactPath(distDir, 'feed.xml')) {
  const xml = fs.readFileSync(feedPath, 'utf8');
  check(xml.trimStart().startsWith('<?xml'), 'feed.xml missing XML declaration');
  check(xml.includes('<feed xmlns="http://www.w3.org/2005/Atom">') && xml.trimEnd().endsWith('</feed>'), 'feed.xml missing Atom <feed> root');

  const xmlNoCdata = xml.replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, '');
  const badAmp = xmlNoCdata.match(/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)/);
  check(!badAmp, `feed.xml contains unescaped ampersand near: ${badAmp ? xmlNoCdata.slice(Math.max(0, badAmp.index - 20), badAmp.index + 20) : ''}`);

  const openEntries = (xml.match(/<entry>/g) || []).length;
  const closeEntries = (xml.match(/<\/entry>/g) || []).length;
  check(openEntries === closeEntries && openEntries > 0, `feed.xml invalid <entry> count (${openEntries} open vs ${closeEntries} close)`);
}

// ---------------------------------------------------------------------------
// 5. HTML Metadata & Zero Unauthorized External CDN Guarantee
// ---------------------------------------------------------------------------
const FORBIDDEN_CDN_HOSTS = [
  'fonts.googleapis.com',
  'fonts.gstatic.com',
  'unpkg.com',
  'jsdelivr.net',
  'cdnjs.cloudflare.com',
];

const htmlFiles = walkFiles(distDir, ['.html']);
const cssFiles = walkFiles(distDir, ['.css']);

for (const filePath of htmlFiles) {
  const content = fs.readFileSync(filePath, 'utf8');
  const rel = path.relative(distDir, filePath);

  check(/<html\b[^>]*\blang="zh-CN"/i.test(content), `${rel} missing <html lang="zh-CN">`);
  check(getLinkHref(content, 'sitemap') === '/sitemap-index.xml', `${rel} missing <link rel="sitemap" href="/sitemap-index.xml">`);
  check(Boolean(getMetaProperty(content, 'og:image')), `${rel} missing og:image meta`);

  const tagRefs = [
    ...(content.match(/<link\b[^>]*>/gi) || []),
    ...(content.match(/<script\b[^>]*>/gi) || []),
  ];
  for (const tag of tagRefs) {
    for (const host of FORBIDDEN_CDN_HOSTS) {
      if (tag.toLowerCase().includes(host)) {
        check(false, `Forbidden CDN reference (${host}) in ${rel}: ${tag.slice(0, 140)}`);
      }
    }
  }
  const styleBlocks = content.match(/<style\b[^>]*>[\s\S]*?<\/style>/gi) || [];
  for (const block of styleBlocks) {
    const cssRefs = [
      ...(block.match(/@import\b[^;]+/gi) || []),
      ...(block.match(/url\([^)]+\)/gi) || []),
    ];
    for (const ref of cssRefs) {
      for (const host of FORBIDDEN_CDN_HOSTS) {
        if (ref.toLowerCase().includes(host)) {
          check(false, `Forbidden CDN CSS reference (${host}) in ${rel}: ${ref.slice(0, 140)}`);
        }
      }
    }
  }
}

for (const filePath of cssFiles) {
  const content = fs.readFileSync(filePath, 'utf8');
  const rel = path.relative(distDir, filePath);
  const cssRefs = [
    ...(content.match(/@import\b[^;]+/gi) || []),
    ...(content.match(/url\([^)]+\)/gi) || []),
  ];
  for (const ref of cssRefs) {
    for (const host of FORBIDDEN_CDN_HOSTS) {
      if (ref.toLowerCase().includes(host)) {
        check(false, `Forbidden CDN CSS reference (${host}) in ${rel}: ${ref.slice(0, 140)}`);
      }
    }
  }
}

// ---------------------------------------------------------------------------
// 6. Pixel Font Subset & Fence Anti-Silent-Failure Check
// ---------------------------------------------------------------------------
if (themeStyle === 'pixel' && requireSubset) {
  const subsetRel = 'assets/fonts/ark-pixel/ark-pixel-subset.woff2';
  const fullRel = 'assets/fonts/ark-pixel/ark-pixel-12px-proportional-zh_hans.otf.woff2';
  const pixelCssRel = 'assets/fonts/pixel.css';

  const subsetPath = path.join(distDir, subsetRel);
  const pixelCssPath = path.join(distDir, pixelCssRel);

  check(hasExactPath(distDir, subsetRel), `Missing pixel font subset: ${subsetRel}`);
  if (hasExactPath(distDir, subsetRel)) {
    const sizeBytes = fs.statSync(subsetPath).size;
    check(
      sizeBytes > 10 * 1024 && sizeBytes < 200 * 1024,
      `${subsetRel} size out of bounds (expected 10 KB < size < 200 KB): got ${(sizeBytes / 1024).toFixed(1)} KB`,
    );
  }

  check(hasExactPath(distDir, fullRel), `Missing full pixel font fallback: ${fullRel}`);

  if (hasExactPath(distDir, pixelCssRel)) {
    const pixelCss = fs.readFileSync(pixelCssPath, 'utf8');
    const fontFaceBlocks = pixelCss.match(/@font-face\s*\{[^}]*\}/gi) || [];
    const fullFaceBlock = fontFaceBlocks.find((b) => /font-family:\s*['"]Ark Pixel Full['"]/i.test(b));
    check(Boolean(fullFaceBlock), `${pixelCssRel} missing @font-face block for 'Ark Pixel Full'`);
    if (fullFaceBlock) {
      check(
        /\bunicode-range\s*:/i.test(fullFaceBlock),
        `${pixelCssRel} 'Ark Pixel Full' @font-face block is missing unicode-range fence`,
      );
    }
  }

  const expectedPreloadHref = '/assets/fonts/ark-pixel/ark-pixel-subset.woff2';
  for (const filePath of htmlFiles) {
    const html = fs.readFileSync(filePath, 'utf8');
    const rel = path.relative(distDir, filePath);
    const preloadFontTags = (html.match(/<link\b[^>]*>/gi) || []).filter(
      (tag) => /\brel=["']preload["']/i.test(tag) && /\bas=["']font["']/i.test(tag),
    );
    check(
      preloadFontTags.length > 0,
      `${rel} missing <link rel="preload" ... as="font"> for pixel font subset`,
    );
    for (const tag of preloadFontTags) {
      const href = tag.match(/\bhref=["']([^"']+)["']/i)?.[1];
      check(
        href === expectedPreloadHref,
        `${rel} font preload href mismatch: got "${href}", expected "${expectedPreloadHref}"`,
      );
    }
  }
}

if (errors.length > 0) {
  console.error(`FAILED with ${errors.length} error(s):`);
  for (const e of errors.slice(0, 40)) console.error(' -', e);
  if (errors.length > 40) {
    console.error(` ... and ${errors.length - 40} more error(s).`);
  }
  process.exit(1);
}

console.log(
  `ALL QUALITY CHECKS PASSED (${sourceSlugs.length} posts, ${totalPages} pagination pages, ${sourceSlugs.length + 1} OG PNG cards, ${checkedAstroImages} Astro-optimized post images, ${totalCodeBlocks} code blocks, sitemap + robots.txt + feed.xml, ${htmlFiles.length} HTML + ${cssFiles.length} CSS files scanned for CDNs${themeStyle === 'pixel' && requireSubset ? ', pixel font subset & unicode-range fence verified' : ''}).`,
);
