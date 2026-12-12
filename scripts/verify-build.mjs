import assert from 'node:assert/strict';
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
const themeStyle = (process.env.SITE_THEME || '').trim() || 'pixel';
const baseline = JSON.parse(fs.readFileSync(path.join(root, 'scripts/baseline.json'), 'utf8'));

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

function getAtomLinkHref(html) {
  const links = html.match(/<link\b[^>]*>/gi) || [];
  for (const tag of links) {
    if (/\btype=["']application\/atom\+xml["']/i.test(tag)) {
      const hrefMatch = tag.match(/\bhref=["']([^"']+)["']/i);
      if (hrefMatch) return decodeHtml(hrefMatch[1]);
    }
  }
  return null;
}

function getMetaProperty(html, prop) {
  const re = new RegExp(
    `<meta\\b[^>]*\\bproperty=["']${prop}["'][^>]*\\bcontent=["']([^"']+)["']|<meta\\b[^>]*\\bcontent=["']([^"']+)["'][^>]*\\bproperty=["']${prop}["']`,
    'i',
  );
  const m = html.match(re);
  return m ? decodeHtml(m[1] || m[2]) : null;
}

function normalizePreviewForComparison(text) {
  return decodeHtml(text)
    .replace(/\*\*/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\.\.\.$/, '')
    .trim();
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

const errors = [];
function check(cond, msg) {
  if (!cond) errors.push(msg);
}

check(fs.existsSync(distDir) && fs.statSync(distDir).isDirectory(), `Dist directory not found: ${distDir}`);
if (errors.length > 0) {
  console.error(`FAILED: ${errors[0]}`);
  process.exit(1);
}

const distEntries = new Set(fs.readdirSync(distDir));

// ---------------------------------------------------------------------------
// 1. Exact File & URL Parity + 2. SEO, Waline, Footnotes & Code Highlighting
// ---------------------------------------------------------------------------
let totalCodeBlocks = 0;

for (const post of baseline.posts) {
  const filename = `${post.slug}.html`;
  check(distEntries.has(filename), `Missing or wrong-case post file in dist/: ${filename}`);
  if (!distEntries.has(filename)) continue;

  const html = fs.readFileSync(path.join(distDir, filename), 'utf8');
  const title = getTagText(html, 'title');
  const canonical = getLinkHref(html, 'canonical');
  const ogUrl = getMetaProperty(html, 'og:url');
  const atomHref = getAtomLinkHref(html);
  const h3 = getTagText(html, 'h3');
  const timeMatch = html.match(/<time\s+datetime="([^"]+)"[^>]*>([^<]+)<\/time>/i);
  const walineMatch = html.match(/id="waline"[^>]*data-waline-path="([^"]+)"/i);

  check(title === post.headTitle, `${filename} title mismatch: got "${title}", expected "${post.headTitle}"`);
  check(canonical === post.canonical, `${filename} canonical mismatch: got "${canonical}", expected "${post.canonical}"`);
  check(ogUrl === post.ogUrl, `${filename} og:url mismatch: got "${ogUrl}", expected "${post.ogUrl}"`);
  check(atomHref === post.atomAutodiscovery, `${filename} atom autodiscovery mismatch: got "${atomHref}", expected "${post.atomAutodiscovery}"`);
  check(h3 === post.displayTitle, `${filename} h3 mismatch: got "${h3}", expected "${post.displayTitle}"`);
  check(timeMatch?.[1] === post.datetimeAttr, `${filename} datetimeAttr mismatch: got "${timeMatch?.[1]}", expected "${post.datetimeAttr}"`);
  check(timeMatch?.[2]?.trim() === post.publishedText, `${filename} publishedText mismatch: got "${timeMatch?.[2]?.trim()}", expected "${post.publishedText}"`);
  check(walineMatch?.[1] === post.walinePath, `${filename} walinePath mismatch: got "${walineMatch?.[1]}", expected "${post.walinePath}"`);

  if (post.hasAlert && post.alertClass) {
    check(html.includes(`class="${post.alertClass}"`), `${filename} missing alert class "${post.alertClass}"`);
  }

  // Footnotes contract
  check(!html.includes('user-content-fn'), `${filename} leaked raw "user-content-fn"`);
  check(!html.includes('footnote-label'), `${filename} leaked raw "footnote-label"`);

  const fnRefMatches = [...html.matchAll(/<sup\b[^>]*\bid="fnref:([^"]+)"[^>]*>/gi)];
  check(
    fnRefMatches.length === post.footnoteRefCount,
    `${filename} footnoteRefCount mismatch: got ${fnRefMatches.length}, expected ${post.footnoteRefCount}`,
  );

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
}

check(totalCodeBlocks > 0, 'Expected highlighted code blocks across posts, found 0');

// Pagination pages
const collectedSlugs = [];
for (const page of baseline.pagination.pages) {
  const relFile = page.pageNum === 1 ? 'index.html' : `page/${page.pageNum}/index.html`;
  check(hasExactPath(distDir, relFile), `Missing pagination file: ${relFile}`);
  if (page.pageNum >= 2) {
    check(!hasExactPath(distDir, `page/${page.pageNum}.html`), `Forbidden flat pagination file exists: page/${page.pageNum}.html`);
  }
  if (!hasExactPath(distDir, relFile)) continue;

  const html = fs.readFileSync(path.join(distDir, relFile), 'utf8');
  const title = getTagText(html, 'title');
  const canonical = getLinkHref(html, 'canonical');
  const ogUrl = getMetaProperty(html, 'og:url');
  const relPrev = getLinkHref(html, 'prev');
  const relNext = getLinkHref(html, 'next');

  check(title === page.headTitle, `${relFile} title mismatch: got "${title}", expected "${page.headTitle}"`);
  check(canonical === page.canonical, `${relFile} canonical mismatch: got "${canonical}", expected "${page.canonical}"`);
  check(ogUrl === page.ogUrl, `${relFile} og:url mismatch: got "${ogUrl}", expected "${page.ogUrl}"`);
  check(relPrev === page.relPrev, `${relFile} relPrev mismatch: got "${relPrev}", expected "${page.relPrev}"`);
  check(relNext === page.relNext, `${relFile} relNext mismatch: got "${relNext}", expected "${page.relNext}"`);

  const yearMatches = [...html.matchAll(/<h2 class="year-heading"[^>]*>(\d{4})<\/h2>/g)].map((m) => m[1]);
  check(
    JSON.stringify(yearMatches) === JSON.stringify(page.yearHeadings),
    `${relFile} yearHeadings mismatch: got ${JSON.stringify(yearMatches)}, expected ${JSON.stringify(page.yearHeadings)}`,
  );

  const cardHrefs = [...html.matchAll(/<a href="\/([^"]+)\.html" class="clean-link post-link-title">/g)].map((m) => m[1]);
  collectedSlugs.push(...cardHrefs);

  // Verify .post-preview texts match baseline.pagination
  const previews = [...html.matchAll(/<div class="post-preview"[^>]*>([\s\S]*?)<\/div>/g)].map((m) => m[1]);
  check(
    previews.length === page.items.length,
    `${relFile} .post-preview count mismatch: got ${previews.length}, expected ${page.items.length}`,
  );
  for (let i = 0; i < Math.min(previews.length, page.items.length); i++) {
    const expectedNorm = normalizePreviewForComparison(page.items[i].preview);
    const gotNorm = normalizePreviewForComparison(previews[i]);
    if (expectedNorm.length === 0) {
      check(gotNorm.length === 0, `${relFile} item[${i}] (${page.items[i].urlPath}) expected empty preview, got "${gotNorm.slice(0, 40)}"`);
    } else {
      const compareLen = Math.min(expectedNorm.length, gotNorm.length, 40);
      check(
        compareLen > 0 && expectedNorm.slice(0, compareLen) === gotNorm.slice(0, compareLen),
        `${relFile} item[${i}] (${page.items[i].urlPath}) preview mismatch: got "${gotNorm.slice(0, 50)}", expected "${expectedNorm.slice(0, 50)}"`,
      );
    }
  }
}

// Ensure page/9 does NOT exist
check(!fs.existsSync(path.join(distDir, 'page', '9')), 'Forbidden pagination directory dist/page/9 exists');

check(
  JSON.stringify(collectedSlugs) === JSON.stringify(baseline.pagination.orderedPostSlugs),
  `Pagination orderedPostSlugs mismatch! Got ${collectedSlugs.length} slugs vs ${baseline.pagination.orderedPostSlugs.length}`,
);

// Standalone & Tag pages
for (const page of baseline.standalonePages) {
  const filename = page.urlPath.replace(/^\//, '');
  check(distEntries.has(filename), `Missing or wrong-case standalone page: ${filename}`);
  if (!distEntries.has(filename)) continue;

  const html = fs.readFileSync(path.join(distDir, filename), 'utf8');
  const title = getTagText(html, 'title');
  const canonical = getLinkHref(html, 'canonical');
  const ogUrl = getMetaProperty(html, 'og:url');

  check(title === page.headTitle, `${filename} title mismatch: got "${title}", expected "${page.headTitle}"`);
  check(canonical === page.canonical, `${filename} canonical mismatch: got "${canonical}", expected "${page.canonical}"`);
  check(ogUrl === page.ogUrl, `${filename} og:url mismatch: got "${ogUrl}", expected "${page.ogUrl}"`);

  if (page.urlPath === '/about.html' && themeStyle === 'pixel') {
    check(html.includes('<main class="page-content album"'), 'about.html missing <main class="page-content album">');
    check(!html.includes('<div class="wrapper">'), 'about.html should not be wrapped in .wrapper in pixel theme');
    const cardIds = [...html.matchAll(/<article class="shot" id="([^"]+)"/g)].map((m) => m[1]);
    check(
      JSON.stringify(cardIds) === JSON.stringify(page.cardIds),
      `about.html cardIds mismatch: got ${JSON.stringify(cardIds)}, expected ${JSON.stringify(page.cardIds)}`,
    );
    check(
      html.includes(`<a href="${page.xiaohongshuHref}"`),
      'about.html missing clickable Xiaohongshu <a href="..."> link',
    );
    check(
      !html.includes(`&lt;a href="${page.xiaohongshuHref}"`),
      'about.html has escaped Xiaohongshu anchor HTML',
    );
  }

  if (page.urlPath === '/links.html') {
    for (const fl of page.friendLinks) {
      check(html.includes(`href="${fl.href}"`), `links.html missing href ${fl.href}`);
      check(html.includes(`popover-top="${fl.popoverTop}"`), `links.html missing popover-top "${fl.popoverTop}"`);
    }
  }

  if (Array.isArray(page.postUrls)) {
    const tagPostUrls = [...html.matchAll(/<a href="([^"]+)" class="clean-link post-link-title">/g)].map((m) => m[1]);
    check(
      JSON.stringify(tagPostUrls) === JSON.stringify(page.postUrls),
      `${filename} postUrls mismatch: got ${JSON.stringify(tagPostUrls)}, expected ${JSON.stringify(page.postUrls)}`,
    );
  }
}

// Static root files & required static assets
for (const asset of [
  '.nojekyll',
  'CNAME',
  'keybase.txt',
  'favicon.ico',
  'download/coinkDeWallpaper.zip',
  'assets/css/fonts.css',
  'assets/fonts/pixel.css',
  'assets/favicon/site.webmanifest',
  'assets/favicon/browserconfig.xml',
]) {
  check(hasExactPath(distDir, asset), `Missing static asset in dist/: ${asset}`);
}

if (hasExactPath(distDir, 'CNAME')) {
  const cname = fs.readFileSync(path.join(distDir, 'CNAME'), 'utf8').trim();
  check(cname === 'coink.wang', `dist/CNAME mismatch: got "${cname}", expected "coink.wang"`);
}

if (hasExactPath(distDir, 'assets/favicon/site.webmanifest')) {
  const manifest = fs.readFileSync(path.join(distDir, 'assets/favicon/site.webmanifest'), 'utf8');
  check(manifest.includes('/assets/favicon/android-chrome-192x192.png'), 'site.webmanifest icon path not fixed');
}

if (hasExactPath(distDir, 'assets/favicon/browserconfig.xml')) {
  const browserconfig = fs.readFileSync(path.join(distDir, 'assets/favicon/browserconfig.xml'), 'utf8');
  check(browserconfig.includes('/assets/favicon/mstile-150x150.png'), 'browserconfig.xml icon path not fixed');
}

// ---------------------------------------------------------------------------
// 3. Atom Feed Contract (dist/feed.xml)
// ---------------------------------------------------------------------------
const feedPath = path.join(distDir, 'feed.xml');
check(hasExactPath(distDir, 'feed.xml'), 'Missing dist/feed.xml');
if (hasExactPath(distDir, 'feed.xml')) {
  const xml = fs.readFileSync(feedPath, 'utf8');
  check(xml.trimStart().startsWith('<?xml'), 'feed.xml missing XML declaration');
  check(xml.includes('<feed xmlns="http://www.w3.org/2005/Atom">') && xml.trimEnd().endsWith('</feed>'), 'feed.xml missing Atom <feed> root');

  // Verify no bare unescaped ampersands outside CDATA and valid XML entities
  const xmlNoCdata = xml.replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, '');
  const badAmp = xmlNoCdata.match(/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)/);
  check(!badAmp, `feed.xml contains unescaped ampersand near: ${badAmp ? xmlNoCdata.slice(Math.max(0, badAmp.index - 20), badAmp.index + 20) : ''}`);

  check(xml.includes(`<id>${baseline.feed.id}</id>`), `feed.xml missing feed <id>${baseline.feed.id}</id>`);

  const openEntries = (xml.match(/<entry>/g) || []).length;
  const closeEntries = (xml.match(/<\/entry>/g) || []).length;
  check(openEntries === closeEntries, `feed.xml unbalanced <entry> tags (${openEntries} open vs ${closeEntries} close)`);

  const entryBlocks = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map((m) => m[1]);
  check(entryBlocks.length === baseline.feed.entryCount, `feed.xml entryCount mismatch: got ${entryBlocks.length}, expected ${baseline.feed.entryCount}`);

  entryBlocks.forEach((block, i) => {
    const expected = baseline.feed.entries[i];
    if (!expected) return;

    const id = block.match(/<id>([^<]+)<\/id>/)?.[1];
    const href = block.match(/<link\b[^>]*\bhref="([^"]+)"[^>]*\brel="alternate"/)?.[1]
      || block.match(/<link\b[^>]*\brel="alternate"[^>]*\bhref="([^"]+)"/)?.[1];
    const published = block.match(/<published>([^<]+)<\/published>/)?.[1];
    const updated = block.match(/<updated>([^<]+)<\/updated>/)?.[1];
    const author = block.match(/<author>[\s\S]*?<name>([^<]+)<\/name>/)?.[1];
    const cats = [...block.matchAll(/<category\b[^>]*\bterm="([^"]+)"/g)].map((m) => m[1]);
    const contentMatch = block.match(/<content\b[^>]*\btype="html"[^>]*\bxml:base="([^"]+)"[^>]*>([\s\S]*?)<\/content>/);
    const summaryMatch = block.match(/<summary\b[^>]*>([\s\S]*?)<\/summary>/);

    check(id === expected.id, `feed entry[${i}] id mismatch: got "${id}", expected "${expected.id}"`);
    check(href === expected.alternateHref, `feed entry[${i}] alternate href mismatch: got "${href}", expected "${expected.alternateHref}"`);
    check(published === expected.published, `feed entry[${i}] published mismatch: got "${published}", expected "${expected.published}"`);
    check(updated === expected.updated, `feed entry[${i}] updated mismatch: got "${updated}", expected "${expected.updated}"`);
    check(author === expected.authorName, `feed entry[${i}] author mismatch: got "${author}", expected "${expected.authorName}"`);
    check(JSON.stringify(cats) === JSON.stringify(expected.categories), `feed entry[${i}] categories mismatch: got ${JSON.stringify(cats)}, expected ${JSON.stringify(expected.categories)}`);
    check(
      contentMatch?.[1] === expected.contentXmlBase && (contentMatch?.[2]?.trim().length || 0) > 0,
      `feed entry[${i}] <content type="html" xml:base="..."> mismatch: got xml:base="${contentMatch?.[1]}", expected "${expected.contentXmlBase}"`,
    );
    check(
      summaryMatch !== null && summaryMatch[1].trim().length > 0,
      `feed entry[${i}] missing or empty <summary>`,
    );
  });
}

// ---------------------------------------------------------------------------
// 4. Zero Unauthorized External CDN Guarantee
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
// 5. Pixel Font Subset & Fence Anti-Silent-Failure Check
// ---------------------------------------------------------------------------
if (themeStyle === 'pixel' && requireSubset) {
  const subsetRel = 'assets/fonts/ark-pixel/ark-pixel-subset.woff2';
  const fullRel = 'assets/fonts/ark-pixel/ark-pixel-12px-proportional-zh_hans.otf.woff2';
  const pixelCssRel = 'assets/fonts/pixel.css';

  const subsetPath = path.join(distDir, subsetRel);
  const fullPath = path.join(distDir, fullRel);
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

  // Every HTML page's <link rel="preload" ... as="font"> must point to /assets/fonts/ark-pixel/ark-pixel-subset.woff2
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

assert.equal(collectedSlugs.length, 74);
console.log(
  `ALL RELEASE-GATE CHECKS PASSED (${baseline.posts.length} posts, ${baseline.pagination.pages.length} pagination pages, ${baseline.standalonePages.length} standalone/tag pages, feed.xml, ${totalCodeBlocks} code blocks, ${htmlFiles.length} HTML + ${cssFiles.length} CSS files scanned for CDNs${themeStyle === 'pixel' && requireSubset ? ', pixel font subset & unicode-range fence verified' : ''}).`,
);
