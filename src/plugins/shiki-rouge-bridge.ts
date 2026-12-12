import type { Element, Root } from 'hast';

const TOKEN_TO_ROUGE: Record<string, string> = {
  comment: 'c',
  keyword: 'k',
  string: 's',
  'string-expression': 's',
  constant: 'm',
  function: 'nf',
  parameter: 'nv',
  punctuation: 'p',
  link: 'sx',
  inserted: 'gi',
  deleted: 'gd',
  changed: 'gu',
};

const CSS_VAR_TOKEN_RE = /var\(--astro-code-token-([a-z-]+)\)/;

function getStringProp(el: Element, key: string): string {
  const val = el.properties?.[key];
  if (typeof val === 'string') return val;
  if (Array.isArray(val)) return val.join(' ');
  return '';
}

export interface ShikiTransformerLike {
  name: string;
  span?: (this: { options: { lang?: string } }, node: Element) => void;
  pre?: (this: { options: { lang?: string } }, node: Element) => void;
  root?: (this: { options: { lang?: string } }, node: Root) => void;
}

/**
 * Bridges Shiki's built-in `css-variables` theme output to Jekyll Rouge markup:
 * - Maps `--astro-code-token-*` inline styles on `<span>` to Rouge classes (`.c`, `.k`, `.s`, `.m`, `.nf`, `.nv`, `.p`, `.sx`, ...)
 * - Strips all inline `style` attributes from `<pre>` and `<span>` so all 7 themes' `_highlight.scss` control colors/fonts
 * - Wraps `<pre class="highlight">` in `<div class="highlighter-rouge"><div class="highlight">...</div></div>`
 */
export function shikiRougeBridge(): ShikiTransformerLike {
  return {
    name: 'shiki-rouge-bridge',

    span(node) {
      const style = getStringProp(node, 'style');
      const match = style.match(CSS_VAR_TOKEN_RE);

      if (node.properties) {
        delete node.properties.style;
      }

      if (match) {
        const rougeClass = TOKEN_TO_ROUGE[match[1]];
        if (rougeClass) {
          node.properties = node.properties || {};
          const existing = getStringProp(node, 'class') || getStringProp(node, 'className');
          delete node.properties.className;
          node.properties.class = existing ? `${existing} ${rougeClass}` : rougeClass;
        }
      }
    },

    pre(node) {
      node.properties = node.properties || {};
      delete node.properties.style;
      delete node.properties.className;
      node.properties.class = 'highlight';
    },

    root(node) {
      const lang = this.options?.lang;
      const outerClasses =
        lang && lang !== 'plaintext' && lang !== 'text'
          ? [`language-${lang}`, 'highlighter-rouge']
          : ['highlighter-rouge'];

      const wrapper: Element = {
        type: 'element',
        tagName: 'div',
        properties: { className: outerClasses },
        children: [
          {
            type: 'element',
            tagName: 'div',
            properties: { className: ['highlight'] },
            children: node.children.filter(
              (child): child is Element => child.type === 'element',
            ),
          },
        ],
      };

      node.children = [wrapper];
    },
  };
}
