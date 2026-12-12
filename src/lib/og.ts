import fs from 'node:fs';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import satori from 'satori';
import { decompress } from 'wawoff2';
import { siteConfig } from '../../site.config';
import { birds, height as birdCanvasHeight } from '../scripts/perch-birds.js';

const COLORS = {
  ground: '#0c1714',
  mid: '#1f3a33',
  shade: '#4f8f7a',
  ink: '#a8e3c7',
  paper: '#d6d9d3',
  print: '#151816',
  printSoft: '#4f544f',
  printFaint: '#a9ada7',
} as const;

// Exact magpie & bird-track sprites from src/styles/pixel/_sprites.scss
const MAGPIE_PATH =
  'M20 0h4v1h-4zM19 1h6v1h-6zM19 2h2v1h-2zM22 2h6v1h-6zM18 3h8v1h-8zM17 4h7v1h-7zM12 5h12v1h-12zM11 6h2v1h-2zM18 6h6v1h-6zM9 7h2v1h-2zM17 7h6v1h-6zM8 8h14v1h-14zM7 9h7v1h-7zM20 9h2v1h-2zM5 10h8v1h-8zM20 10h1v1h-1zM3 11h5v1h-5zM9 11h4v1h-4zM19 11h1v1h-1zM1 12h5v1h-5zM12 12h7v1h-7zM0 13h3v1h-3zM14 13h1v1h-1zM17 13h1v1h-1zM14 14h1v1h-1zM17 14h1v1h-1zM13 15h2v1h-2zM16 15h2v1h-2z';

const TRACKS_PATH =
  'M0 0h1v1h-1zM2 0h1v1h-1zM4 0h1v1h-1zM16 0h1v1h-1zM18 0h1v1h-1zM20 0h1v1h-1zM1 1h3v1h-3zM17 1h3v1h-3zM2 2h1v1h-1zM18 2h1v1h-1zM2 3h1v1h-1zM7 3h1v1h-1zM9 3h1v1h-1zM11 3h1v1h-1zM18 3h1v1h-1zM24 3h1v1h-1zM26 3h1v1h-1zM28 3h1v1h-1zM8 4h3v1h-3zM25 4h3v1h-3zM9 5h1v1h-1zM26 5h1v1h-1zM9 6h1v1h-1zM26 6h1v1h-1z';

interface OgFont {
  name: string;
  data: Buffer;
  weight: 400;
  style: 'normal';
}

let cachedFontsPromise: Promise<OgFont[]> | null = null;

function findFallbackCjkFont(): string | null {
  const candidates = [
    process.env.OG_FALLBACK_FONT,
    '/usr/share/fonts/truetype/droid/DroidSansFallbackFull.ttf',
    '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.otf',
    '/usr/share/fonts/noto-cjk/NotoSansCJK-Regular.otf',
    '/System/Library/Fonts/Supplemental/Arial Unicode.ttf',
    '/Library/Fonts/Arial Unicode.ttf',
  ].filter((p): p is string => Boolean(p));

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

async function loadOgFonts(): Promise<OgFont[]> {
  if (cachedFontsPromise) return cachedFontsPromise;

  cachedFontsPromise = (async () => {
    const arkWoff2Path = path.resolve(
      process.cwd(),
      'public/assets/fonts/ark-pixel/ark-pixel-12px-proportional-zh_hans.otf.woff2',
    );
    const arkWoff2 = fs.readFileSync(arkWoff2Path);
    const arkOtf = Buffer.from(await decompress(arkWoff2));

    const fonts: OgFont[] = [
      {
        name: 'Ark Pixel',
        data: arkOtf,
        weight: 400,
        style: 'normal',
      },
    ];

    const fallbackPath = findFallbackCjkFont();
    if (fallbackPath) {
      fonts.push({
        name: 'FallbackSans',
        data: fs.readFileSync(fallbackPath),
        weight: 400,
        style: 'normal',
      });
    }

    return fonts;
  })();

  return cachedFontsPromise;
}

function hashString(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash = Math.imul(hash ^ input.charCodeAt(i), 0x01000193);
  }
  return hash >>> 0;
}

function makeMagpieDataUri(fill: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 16" shape-rendering="crispEdges"><path fill="${fill}" d="${MAGPIE_PATH}"/></svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
}

function makeTracksDataUri(fill: string, repeats: number): string {
  const totalW = repeats * 32;
  const groups = Array.from(
    { length: repeats },
    (_, i) => `<g transform="translate(${i * 32} 0)"><path fill="${fill}" d="${TRACKS_PATH}"/></g>`,
  ).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} 7" shape-rendering="crispEdges">${groups}</svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
}

function makeTeethDataUri(widthPx: number, fill: string): string {
  // 16px wide × 8px tall crisp stepped pixel teeth (4×2 sprite scaled ×4)
  const toothW = 16;
  const count = Math.floor(widthPx / toothW);
  const totalW = count * toothW;
  const rects: string[] = [];
  for (let i = 0; i < count; i++) {
    const x = i * toothW;
    rects.push(`<rect x="${x}" y="0" width="16" height="4" fill="${fill}"/>`);
    rects.push(`<rect x="${x + 4}" y="4" width="8" height="4" fill="${fill}"/>`);
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="8" viewBox="0 0 ${totalW} 8" shape-rendering="crispEdges">${rects.join('')}</svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
}

function makePerchedBirdDataUri(seed: string): { uri: string; width: number; height: number } {
  const bird = birds[hashString(seed) % birds.length];
  // Feet rest on row 24 of the 38-row canvas; crop cleanly to y=0..24 so the bird sits right on the wire.
  const cropH = Math.min(24, birdCanvasHeight);
  const paths = Object.entries(bird.paths)
    .map(([colour, d]) => `<path fill="${colour}" d="${d}"/>`)
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${bird.width} ${cropH}" shape-rendering="crispEdges">${paths}</svg>`;
  const scale = 3;
  return {
    uri: `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`,
    width: bird.width * scale,
    height: cropH * scale,
  };
}

function truncateText(text: string, maxChars: number): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxChars) return cleaned;
  return `${cleaned.slice(0, maxChars - 1)}…`;
}

function pickTitleFontSize(title: string): number {
  let units = 0;
  for (const ch of title) {
    units += ch.charCodeAt(0) > 0x7f ? 2 : 1;
  }
  if (units <= 26) return 48;
  if (units <= 44) return 40;
  return 34;
}

export interface OgCardInput {
  slug: string;
  title: string;
  subtitle?: string | null;
  excerpt?: string | null;
  date?: string | null;
  tags?: string[];
  author?: string | null;
  urlDisplay?: string;
}

export async function renderOgCardPng(input: OgCardInput): Promise<Buffer> {
  const fonts = await loadOgFonts();
  const fontFamily = fonts.length > 1 ? 'Ark Pixel, FallbackSans' : 'Ark Pixel';

  const title = truncateText(input.title, 64);
  const titleFontSize = pickTitleFontSize(title);
  const bodySnippet = truncateText(
    input.subtitle?.trim() || input.excerpt?.trim() || siteConfig.description,
    84,
  );
  const tags = (input.tags ?? []).slice(0, 3);
  const metaParts = [input.date, input.author].filter(Boolean);
  const metaLine = metaParts.join('  •  ');
  const urlDisplay = input.urlDisplay ?? `coink.wang/${input.slug}.html`;

  const INNER_W = 1088;
  const PAPER_W = 1056; // divisible by 16 for exact pixel teeth

  const headerMagpie = makeMagpieDataUri(COLORS.ground);
  const footerMagpie = makeMagpieDataUri(COLORS.print);
  const tracksUri = makeTracksDataUri(COLORS.printFaint, 8);
  const teethUri = makeTeethDataUri(PAPER_W, COLORS.paper);
  const perchedBird = makePerchedBirdDataUri(input.slug || 'default');

  const node = {
    type: 'div',
    props: {
      style: {
        width: '1200px',
        height: '630px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: COLORS.ground,
        fontFamily,
      },
      children: {
        type: 'div',
        props: {
          style: {
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            width: '1144px',
            height: '582px',
            border: `4px solid ${COLORS.ink}`,
            backgroundColor: COLORS.ground,
          },
          children: [
            // Top LCD camera bar (78px tall; perched bird sits right on the ink wire below)
            {
              type: 'div',
              props: {
                style: {
                  display: 'flex',
                  flexDirection: 'row',
                  alignItems: 'flex-end',
                  justifyContent: 'space-between',
                  width: `${INNER_W}px`,
                  height: '78px',
                  marginTop: '14px',
                },
                children: [
                  // Reversed brand plate
                  {
                    type: 'div',
                    props: {
                      style: {
                        display: 'flex',
                        flexDirection: 'row',
                        alignItems: 'center',
                        backgroundColor: COLORS.ink,
                        color: COLORS.ground,
                        padding: '10px 18px',
                        marginBottom: '12px',
                        gap: '14px',
                      },
                      children: [
                        {
                          type: 'img',
                          props: {
                            src: headerMagpie,
                            width: 56,
                            height: 32,
                          },
                        },
                        {
                          type: 'span',
                          props: {
                            style: {
                              fontSize: '24px',
                              lineHeight: '24px',
                              color: COLORS.ground,
                            },
                            children: siteConfig.title,
                          },
                        },
                      ],
                    },
                  },
                  // Right side: tag badges + colorful perched wire bird standing on the slot
                  {
                    type: 'div',
                    props: {
                      style: {
                        display: 'flex',
                        flexDirection: 'row',
                        alignItems: 'flex-end',
                        gap: '14px',
                      },
                      children: [
                        ...tags.map((tag) => ({
                          type: 'div',
                          props: {
                            style: {
                              display: 'flex',
                              alignItems: 'center',
                              backgroundColor: COLORS.mid,
                              color: COLORS.ink,
                              padding: '6px 14px',
                              fontSize: '20px',
                              lineHeight: '22px',
                              marginBottom: '14px',
                            },
                            children: `#${tag.toUpperCase()}`,
                          },
                        })),
                        {
                          type: 'img',
                          props: {
                            src: perchedBird.uri,
                            width: perchedBird.width,
                            height: perchedBird.height,
                          },
                        },
                      ],
                    },
                  },
                ],
              },
            },

            // Printer slot bar (8px solid ink wire)
            {
              type: 'div',
              props: {
                style: {
                  width: `${INNER_W}px`,
                  height: '8px',
                  backgroundColor: COLORS.ink,
                  display: 'flex',
                },
              },
            },

            // Thermal paper strip feeding out of slot (exact 1056px width, centered)
            {
              type: 'div',
              props: {
                style: {
                  display: 'flex',
                  flexDirection: 'column',
                  width: `${PAPER_W}px`,
                  height: '458px',
                },
                children: [
                  // Main thermal paper body (no padding on sized box to avoid content-box overflow)
                  {
                    type: 'div',
                    props: {
                      style: {
                        display: 'flex',
                        width: `${PAPER_W}px`,
                        height: '450px',
                        backgroundColor: COLORS.paper,
                        color: COLORS.print,
                      },
                      children: {
                        type: 'div',
                        props: {
                          style: {
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                            width: `${PAPER_W - 80}px`,
                            height: '402px',
                            marginTop: '26px',
                            marginLeft: '40px',
                          },
                      children: [
                        // Receipt top metadata row
                        {
                          type: 'div',
                          props: {
                            style: {
                              display: 'flex',
                              flexDirection: 'row',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              borderBottom: `2px dashed ${COLORS.printFaint}`,
                              paddingBottom: '14px',
                            },
                            children: [
                              {
                                type: 'span',
                                props: {
                                  style: {
                                    fontSize: '20px',
                                    color: COLORS.printSoft,
                                  },
                                  children: metaLine || 'COINK.WANG',
                                },
                              },
                              {
                                type: 'div',
                                props: {
                                  style: {
                                    display: 'flex',
                                    backgroundColor: COLORS.print,
                                    color: COLORS.paper,
                                    padding: '4px 12px',
                                    fontSize: '18px',
                                    lineHeight: '22px',
                                  },
                                  children: 'THERMAL PRINT',
                                },
                              },
                            ],
                          },
                        },

                        // Title + excerpt block
                        {
                          type: 'div',
                          props: {
                            style: {
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '18px',
                            },
                            children: [
                              {
                                type: 'div',
                                props: {
                                  style: {
                                    display: 'flex',
                                    fontSize: `${titleFontSize}px`,
                                    lineHeight: 1.32,
                                    color: COLORS.print,
                                  },
                                  children: title,
                                },
                              },
                              bodySnippet
                                ? {
                                    type: 'div',
                                    props: {
                                      style: {
                                        display: 'flex',
                                        borderLeft: `6px solid ${COLORS.printSoft}`,
                                        paddingLeft: '18px',
                                        fontSize: '22px',
                                        lineHeight: 1.55,
                                        color: COLORS.printSoft,
                                      },
                                      children: bodySnippet,
                                    },
                                  }
                                : null,
                            ].filter(Boolean),
                          },
                        },

                        // Receipt footer: magpie stamp + bird tracks + URL
                        {
                          type: 'div',
                          props: {
                            style: {
                              display: 'flex',
                              flexDirection: 'row',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              borderTop: `2px dashed ${COLORS.printFaint}`,
                              paddingTop: '14px',
                            },
                            children: [
                              {
                                type: 'div',
                                props: {
                                  style: {
                                    display: 'flex',
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: '16px',
                                  },
                                  children: [
                                    {
                                      type: 'img',
                                      props: {
                                        src: footerMagpie,
                                        width: 42,
                                        height: 24,
                                      },
                                    },
                                    {
                                      type: 'img',
                                      props: {
                                        src: tracksUri,
                                        width: 256,
                                        height: 14,
                                      },
                                    },
                                  ],
                                },
                              },
                              {
                                type: 'span',
                                props: {
                                  style: {
                                    fontSize: '18px',
                                    color: COLORS.printSoft,
                                  },
                                  children: urlDisplay,
                                },
                              },
                            ],
                          },
                        },
                          ],
                        },
                      },
                    },
                  },

                  // Toothed tear edge at bottom of thermal paper strip (8px)
                  {
                    type: 'img',
                    props: {
                      src: teethUri,
                      width: PAPER_W,
                      height: 8,
                    },
                  },
                ],
              },
            },
          ],
        },
      },
    },
  };

  const svg = await satori(node as Parameters<typeof satori>[0], {
    width: 1200,
    height: 630,
    fonts,
  });

  const resvg = new Resvg(svg, {
    fitTo: {
      mode: 'width',
      value: 1200,
    },
  });

  return Buffer.from(resvg.render().asPng());
}
