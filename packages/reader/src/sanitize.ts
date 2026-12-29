/** Sanitisation of book content before any document is created from it (SECURITY 2.2, layers 2 and 3). */
import createDOMPurify from 'dompurify';

export const sanitizeCss = (css: string): string =>
  css
    // Decode CSS escapes first: they could hide "url" or "@import" from the patterns below.
    .replace(/\\([0-9a-f]{1,6})\s?/gi, (_, hex: string) =>
      String.fromCodePoint(Math.min(Number.parseInt(hex, 16), 0x10ffff)),
    )
    .replace(/\\(?=[a-z@(])/gi, '')
    .replace(/@import[^;]*;?/gi, '')
    .replace(/url\(\s*(['"]?)\s*(?!blob:|data:|#)[^)]*\)/gi, 'url()')
    .replace(/(image-set|image)\(\s*['"](?!blob:|data:)[^)]*\)/gi, 'none')
    .replace(/position\s*:\s*fixed/gi, 'position: static');

const REMOTE = /^\s*(https?:|\/\/|ftp:|file:)/i;
const URL_ATTRIBUTES = new Set(['src', 'srcset', 'href', 'poster', 'data', 'background']);
const XLINK = 'http://www.w3.org/1999/xlink';

export function createSanitizer(window: Window & typeof globalThis): (source: string, type: string) => string {
  const purify = createDOMPurify(window);
  purify.addHook('uponSanitizeElement', (node, data) => {
    if (data.tagName === 'style') node.textContent = sanitizeCss(node.textContent ?? '');
  });
  purify.addHook('afterSanitizeAttributes', (node) => {
    // Resources must come from inside the book. Links are confirmed by the app instead.
    const isLink = node.localName === 'a';
    // The engine intercepts only a[href]: an SVG link written as xlink:href would navigate the frame.
    const xlink = node.getAttributeNS(XLINK, 'href');
    if (isLink && xlink !== null) {
      node.removeAttributeNS(XLINK, 'href');
      if (!node.hasAttribute('href')) node.setAttribute('href', xlink);
    }
    for (const attribute of Array.from(node.attributes)) {
      const name = attribute.localName;
      if (name === 'style') attribute.value = sanitizeCss(attribute.value);
      else if (node.localName === 'area' && name === 'href') node.removeAttributeNode(attribute);
      else if (!isLink && URL_ATTRIBUTES.has(name)) {
        if (REMOTE.test(attribute.value) || /,\s*(https?:)?\/\//i.test(attribute.value)) {
          node.removeAttributeNode(attribute);
        }
      }
    }
  });

  return (source, type) => {
    if (type === 'text/css') return sanitizeCss(source);
    const parsed = new window.DOMParser().parseFromString(source, type as DOMParserSupportedType);
    purify.sanitize(parsed.documentElement, {
      IN_PLACE: true,
      WHOLE_DOCUMENT: true,
      ADD_TAGS: ['link'],
      FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form', 'base', 'meta', 'animate', 'set', 'foreignObject'],
      FORBID_ATTR: ['ping'],
    });
    // Only stylesheets may stay as <link>.
    for (const link of Array.from(parsed.getElementsByTagName('link'))) {
      if (link.getAttribute('rel')?.trim().toLowerCase() !== 'stylesheet') link.remove();
    }
    return new window.XMLSerializer().serializeToString(parsed);
  };
}
