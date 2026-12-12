import { height } from './perch-birds.js';
import { createFlock } from './perch-flock.js';

const namespace = 'http://www.w3.org/2000/svg';
const cover = createFlock();

let lastWidth = 0;
let observedPerch = null;
let resizeObserver = null;
let hasInitializedOnce = false;
let hopTimers = [];

function getHeaderAndPerch() {
  const header = document.querySelector('.site-header');
  const perch = header?.querySelector('.header-perch') ?? null;
  return { header, perch };
}

function render(force = false) {
  const { header, perch } = getHeaderAndPerch();
  if (!header || !perch) return;

  // Match the CSS pixel size without stretching the SVG to fit the viewport.
  const rect = perch.getBoundingClientRect();
  const scale = rect.height / height;
  const width = Math.ceil(rect.width / scale);
  if (!Number.isFinite(width) || width <= 0) return;

  if (!force && width === lastWidth && perch.firstElementChild?.tagName === 'svg') {
    header.classList.add('has-random-perch');
    return;
  }

  const svg = document.createElementNS(namespace, 'svg');
  svg.setAttribute('width', String(width * scale));
  svg.setAttribute('height', String(height * scale));
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('shape-rendering', 'crispEdges');
  svg.setAttribute('focusable', 'false');

  for (const { bird, x, flipped } of cover(width)) {
    const group = document.createElementNS(namespace, 'g');
    const baseTransform = flipped
      ? `translate(${x + bird.width} 0) scale(-1 1)`
      : `translate(${x} 0)`;
    group.setAttribute('transform', baseTransform);
    group.dataset.baseTransform = baseTransform;
    group.dataset.species = bird.name;

    for (const [colour, d] of Object.entries(bird.paths)) {
      const path = document.createElementNS(namespace, 'path');
      path.setAttribute('fill', colour);
      path.setAttribute('d', d);
      group.append(path);
    }
    svg.append(group);
  }

  perch.replaceChildren(svg);
  header.classList.add('has-random-perch');
  lastWidth = width;
}

function clearHopTimers() {
  for (const timer of hopTimers) clearTimeout(timer);
  hopTimers = [];
}

function hopRandomBirds() {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const { perch } = getHeaderAndPerch();
  const svg = perch?.querySelector('svg');
  if (!svg) return;

  const groups = Array.from(svg.querySelectorAll('g[data-base-transform]'));
  if (groups.length === 0) return;

  clearHopTimers();
  const hopCount = Math.min(groups.length, Math.random() < 0.5 ? 1 : 2);
  const picked = new Set();
  while (picked.size < hopCount) {
    picked.add(Math.floor(Math.random() * groups.length));
  }

  let stagger = 0;
  for (const idx of picked) {
    const group = groups[idx];
    const base = group.dataset.baseTransform || '';
    const startTimer = setTimeout(() => {
      // One pixel cell up (= 2 CSS px at x2), matching the brand magpie hop.
      group.setAttribute('transform', `translate(0 -1) ${base}`);
      const endTimer = setTimeout(() => {
        group.setAttribute('transform', base);
      }, 160);
      hopTimers.push(endTimer);
    }, stagger);
    hopTimers.push(startTimer);
    stagger += 90;
  }
}

function attachObserver() {
  const { perch } = getHeaderAndPerch();
  if (!perch) return;

  if (typeof ResizeObserver !== 'undefined') {
    if (observedPerch !== perch) {
      resizeObserver?.disconnect();
      resizeObserver = new ResizeObserver(() => render(false));
      resizeObserver.observe(perch);
      observedPerch = perch;
    }
  } else if (!observedPerch) {
    window.addEventListener('resize', () => render(false));
    observedPerch = perch;
  }
}

function syncPerch(isClientNavigation) {
  const { header, perch } = getHeaderAndPerch();
  if (!header || !perch) return;

  if (perch.firstElementChild?.tagName === 'svg') {
    header.classList.add('has-random-perch');
  }
  render(false);
  attachObserver();

  if (isClientNavigation) {
    hopRandomBirds();
  }
}

document.addEventListener('astro:after-swap', () => {
  const { header, perch } = getHeaderAndPerch();
  if (header && perch?.firstElementChild?.tagName === 'svg') {
    header.classList.add('has-random-perch');
  }
});

document.addEventListener('astro:page-load', () => {
  const isClientNavigation = hasInitializedOnce;
  hasInitializedOnce = true;
  syncPerch(isClientNavigation);
});

// Fallback if script executes in an environment without ClientRouter events
if (document.readyState !== 'loading') {
  syncPerch(false);
}
