import { safeHref } from '@/lib/safeUrl';

/**
 * Allow-list HTML sanitizer for lesson content (mirrors backend App\Services\HtmlSanitizer).
 * Unknown tags are unwrapped, dangerous tags are removed with their contents, every
 * attribute not on the allow-list is dropped. Uses an inert DOMParser document, so
 * nothing is executed while sanitizing. Returns '' on the server (render client-side only).
 */
const ALLOWED = new Set([
  'p', 'br', 'hr', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'strong', 'b', 'em', 'i', 'u', 's', 'sub', 'sup',
  'ul', 'ol', 'li', 'blockquote', 'pre', 'code', 'a', 'img', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td',
  'span', 'div', 'figure', 'figcaption', 'dl', 'dt', 'dd', 'mark', 'small', 'kbd',
]);
const DROP = new Set([
  'script', 'style', 'iframe', 'frame', 'frameset', 'object', 'embed', 'applet', 'svg', 'math', 'form', 'input',
  'button', 'textarea', 'select', 'option', 'link', 'meta', 'base', 'noscript', 'template', 'audio', 'video',
  'source', 'track', 'canvas', 'title', 'head',
]);
const ATTRS: Record<string, string[]> = {
  a: ['href', 'title'],
  img: ['src', 'alt', 'title', 'width', 'height'],
  td: ['colspan', 'rowspan'],
  th: ['colspan', 'rowspan'],
};

export function sanitizeHtml(html: string | null | undefined): string {
  if (!html || typeof DOMParser === 'undefined') return '';
  const doc = new DOMParser().parseFromString(`<body>${html}`, 'text/html');
  const walk = (node: Element) => {
    for (const child of Array.from(node.children)) {
      const tag = child.tagName.toLowerCase();
      if (DROP.has(tag)) { child.remove(); continue; }
      walk(child);
      if (!ALLOWED.has(tag)) { child.replaceWith(...Array.from(child.childNodes)); continue; }
      const keep = ATTRS[tag] ?? [];
      for (const attr of Array.from(child.attributes)) {
        if (!keep.includes(attr.name.toLowerCase())) child.removeAttribute(attr.name);
      }
      if (tag === 'a') {
        const href = safeHref(child.getAttribute('href'), { mailto: true });
        if (href) {
          child.setAttribute('href', href);
          child.setAttribute('rel', 'noopener noreferrer nofollow');
          child.setAttribute('target', '_blank');
        } else child.removeAttribute('href');
      }
      if (tag === 'img') {
        const src = safeHref(child.getAttribute('src'));
        if (src) child.setAttribute('src', src); else child.remove();
      }
    }
  };
  walk(doc.body);
  return doc.body.innerHTML;
}
