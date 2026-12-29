/**
 * Normalized text of one chapter, and the mapping between DOM positions and offsets in it
 * (READER_SPECIFICATION 4, normalization v1). The same function indexes the book and reads the live
 * page, so both count alike.
 */
const SKIPPED = new Set(['script', 'style', 'noscript', 'template', 'iframe', 'object', 'embed', 'head']);
const BLOCKS = new Set(
  (
    'address article aside blockquote body br caption dd details dialog div dl dt figcaption figure footer h1 h2 h3 ' +
    'h4 h5 h6 header hr li main nav ol p pre section summary table tbody td tfoot th thead tr ul'
  ).split(' '),
);

interface Segment {
  node: Text;
  /** offsets[i] is the offset in the chapter text of the character i of the node; the last is its end. */
  offsets: Int32Array;
}

export interface ChapterText {
  text: string;
  /** Offset of a DOM boundary point, as given by a Range. */
  offsetOf(container: Node, offset: number): number;
  /** DOM position of a text offset, or null when the chapter has no text. */
  positionOf(offset: number): { node: Text; offset: number } | null;
}

const isHidden = (element: Element): boolean =>
  element.hasAttribute('hidden') || /display\s*:\s*none/i.test(element.getAttribute('style') ?? '');

export function extractText(root: Node): ChapterText {
  let text = '';
  let pending = '';
  const segments: Segment[] = [];

  const separate = (kind: ' ' | '\n') => {
    if (text && pending !== '\n') pending = kind;
  };

  const readText = (node: Text) => {
    const data = node.data;
    const offsets = new Int32Array(data.length + 1);
    // A base character with its combining marks normalizes as one unit.
    for (const match of data.matchAll(/\P{M}\p{M}*|\p{M}+/gu)) {
      const chunk = match[0];
      if (/^\s/.test(chunk)) {
        offsets.fill(text.length, match.index, match.index + chunk.length);
        separate(' ');
        continue;
      }
      text += pending;
      pending = '';
      offsets.fill(text.length, match.index, match.index + chunk.length);
      text += chunk.normalize('NFC');
    }
    offsets[data.length] = text.length;
    segments.push({ node, offsets });
  };

  const walk = (node: Node) => {
    if (node.nodeType === 3 || node.nodeType === 4) {
      readText(node as Text);
      return;
    }
    let block = false;
    if (node.nodeType === 1) {
      const element = node as Element;
      const name = element.localName;
      if (SKIPPED.has(name) || isHidden(element)) return;
      block = BLOCKS.has(name);
    }
    if (block) separate('\n');
    for (const child of Array.from(node.childNodes)) walk(child);
    if (block) separate('\n');
  };
  walk(root);

  return {
    text,
    offsetOf(container, offset) {
      if (container.nodeType === 3 || container.nodeType === 4) {
        const own = segments.find((s) => s.node === container);
        if (own) return own.offsets[Math.min(offset, own.offsets.length - 1)] ?? text.length;
      }
      // An element boundary: the first indexed text at or after it.
      const child = container.childNodes[offset];
      const next = segments.find((s) => {
        if (child) return s.node === child || Boolean(child.compareDocumentPosition(s.node) & (16 | 4));
        const relation = container.compareDocumentPosition(s.node);
        return Boolean(relation & 4) && !(relation & 16);
      });
      return next ? (next.offsets[0] ?? 0) : text.length;
    },
    positionOf(offset) {
      let found: Segment | undefined;
      for (const segment of segments) {
        const last = segment.offsets[segment.offsets.length - 1] ?? 0;
        if (last > offset) {
          found = segment;
          break;
        }
      }
      found ??= segments[segments.length - 1];
      if (!found) return null;
      const index = found.offsets.findIndex((value) => value >= offset);
      return { node: found.node, offset: index < 0 ? found.node.length : Math.min(index, found.node.length) };
    },
  };
}
