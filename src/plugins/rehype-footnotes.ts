import type { Element, Root } from 'hast';
import { visit } from 'unist-util-visit';

function getPropString(el: Element, key: string): string {
  const val = el.properties?.[key];
  if (typeof val === 'string') return val;
  if (Array.isArray(val)) return val.join(' ');
  return '';
}

function hasProp(el: Element, key: string): boolean {
  return el.properties != null && Object.prototype.hasOwnProperty.call(el.properties, key);
}

/**
 * Transforms remark-gfm footnote HTML into kramdown-compatible markup expected by
 * `src/scripts/footnotes.js` and all 7 themes' `_footnotes.scss` files:
 * - Reference: `<sup id="fnref:${id}"><a href="#fn:${id}" class="footnote" rel="footnote">${index}</a></sup>`
 * - Bottom list: `<div class="footnotes" role="doc-endnotes"><ol><li id="fn:${id}">...<a href="#fnref:${id}" class="reversefootnote" role="doc-backlink">&#8617;</a></li></ol></div>`
 * - Removes remark-gfm's sr-only `<h2 id="footnote-label">Footnotes</h2>` heading.
 */
export function rehypeFootnotes() {
  return (tree: Root) => {
    const refCounts = new Map<string, number>();
    const oldRefIdToNew = new Map<string, string>();
    let runningIndex = 0;

    // 1. Transform inline footnote references: <sup><a data-footnote-ref ...></a></sup>
    visit(tree, 'element', (node) => {
      if (node.tagName !== 'sup') return;

      const anchor = node.children.find(
        (child): child is Element =>
          child.type === 'element' &&
          child.tagName === 'a' &&
          hasProp(child, 'dataFootnoteRef'),
      );
      if (!anchor) return;

      const href = getPropString(anchor, 'href');
      const oldAnchorId = getPropString(anchor, 'id');
      const fnIdMatch = href.match(/^#(?:user-content-)?fn-(.+)$/);
      if (!fnIdMatch) return;

      const rawId = fnIdMatch[1];
      const count = refCounts.get(rawId) ?? 0;
      refCounts.set(rawId, count + 1);
      runningIndex += 1;

      const supId = count === 0 ? `fnref:${rawId}` : `fnref:${rawId}:${count}`;
      if (oldAnchorId) {
        oldRefIdToNew.set(oldAnchorId, supId);
      }

      node.properties = { id: supId };
      anchor.properties = {
        href: `#fn:${rawId}`,
        className: ['footnote'],
        rel: ['footnote'],
      };
      anchor.children = [{ type: 'text', value: String(runningIndex) }];
    });

    // 2. Transform bottom footnotes section: <section data-footnotes ...>
    visit(tree, 'element', (node) => {
      if (node.tagName !== 'section' || !hasProp(node, 'dataFootnotes')) return;

      node.tagName = 'div';
      node.properties = {
        className: ['footnotes'],
        role: 'doc-endnotes',
      };

      // Remove remark-gfm's <h2 id="footnote-label">Footnotes</h2> heading
      node.children = node.children.filter((child) => {
        if (child.type !== 'element') return true;
        if (child.tagName === 'h2' && getPropString(child, 'id') === 'footnote-label') {
          return false;
        }
        return true;
      });

      // Rewrite <li id="user-content-fn-..."> and backlinks inside <div class="footnotes">
      visit(node, 'element', (descendant) => {
        if (descendant.tagName === 'li') {
          const liId = getPropString(descendant, 'id');
          const m = liId.match(/^(?:user-content-)?fn-(.+)$/);
          if (m) {
            descendant.properties = { ...descendant.properties, id: `fn:${m[1]}` };
          }
          return;
        }

        if (descendant.tagName === 'a' && hasProp(descendant, 'dataFootnoteBackref')) {
          const href = getPropString(descendant, 'href');
          const targetId = href.replace(/^#/, '');
          let newTarget = oldRefIdToNew.get(targetId);
          if (!newTarget) {
            const m = targetId.match(/^(?:user-content-)?fnref-(.+)$/);
            newTarget = m ? `fnref:${m[1]}` : targetId;
          }

          descendant.properties = {
            href: `#${newTarget}`,
            className: ['reversefootnote'],
            role: 'doc-backlink',
          };
          descendant.children = [{ type: 'text', value: '\u21a9' }];
        }
      });
    });
  };
}
