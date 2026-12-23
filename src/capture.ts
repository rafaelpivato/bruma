import type { Snapshot } from './model';

/**
 * Runs inside the active page, in Chrome's isolated world. Keep this function
 * self-contained: chrome.scripting serializes the function, not its imports.
 * Reconstruct inert HTML from visible DOM, never serialize the original page.
 */
export function captureVisiblePage(): Snapshot {
  const maxNodes = 20_000;
  const maxChars = 400_000;
  const blocked = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'IFRAME', 'FRAME', 'OBJECT', 'EMBED',
    'LINK', 'META', 'BASE', 'SVG', 'MATH', 'CANVAS', 'VIDEO', 'AUDIO', 'INPUT', 'TEXTAREA', 'SELECT', 'OPTION']);
  const allowed = new Set(['ARTICLE', 'ASIDE', 'SECTION', 'MAIN', 'HEADER', 'FOOTER', 'NAV', 'DIV', 'P',
    'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'LI', 'DL', 'DT', 'DD', 'TABLE', 'THEAD', 'TBODY',
    'TFOOT', 'TR', 'TH', 'TD', 'CAPTION', 'BLOCKQUOTE', 'PRE', 'CODE', 'SPAN', 'STRONG', 'EM', 'B',
    'I', 'SMALL', 'A', 'BUTTON', 'LABEL', 'TIME', 'FIGURE', 'FIGCAPTION', 'BR', 'HR', 'SUMMARY']);
  const allowedAttributes = ['role', 'aria-label', 'aria-level', 'aria-expanded', 'aria-selected'];
  const resultDoc = document.implementation.createHTMLDocument('');
  const textParts: string[] = [];
  let visited = 0;
  let chars = 0;
  let truncated = false;

  function sanitizeText(value: string): string {
    const limited = value.slice(0, Math.max(0, maxChars - chars));
    if (limited.length < value.length) truncated = true;
    chars += limited.length;
    return limited;
  }

  function walk(node: Node, parent: Node, depth: number): void {
    if (++visited > maxNodes || depth > 100 || chars >= maxChars) {
      truncated = true;
      return;
    }
    if (node.nodeType === Node.TEXT_NODE) {
      const value = sanitizeText(node.textContent ?? '');
      parent.appendChild(resultDoc.createTextNode(value));
      if (value.trim()) textParts.push(value);
      return;
    }
    if (!(node instanceof Element) || node.namespaceURI !== 'http://www.w3.org/1999/xhtml' || blocked.has(node.tagName)) return;
    if (node.hasAttribute('hidden') || node.getAttribute('aria-hidden') === 'true'
        || node.hasAttribute('contenteditable') || node.closest('[data-bruma-private]')) return;
    const style = getComputedStyle(node);
    if (style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse'
        || style.opacity === '0' || style.contentVisibility === 'hidden') return;

    // Unknown/custom elements become plain containers. Never preserve URLs,
    // handlers, styles, classes, IDs, form values, or arbitrary data attributes.
    const dest = resultDoc.createElement(allowed.has(node.tagName) ? node.tagName.toLowerCase() : 'div');
    for (const attribute of allowedAttributes) {
      const value = node.getAttribute(attribute);
      if (value) dest.setAttribute(attribute, sanitizeText(value.slice(0, 180)));
    }
    parent.appendChild(dest);
    for (const child of node.childNodes) {
      if (visited >= maxNodes || chars >= maxChars) { truncated = true; break; }
      walk(child, dest, depth + 1);
    }
  }

  if (document.body) walk(document.body, resultDoc.body, 0);
  const url = new URL(location.href);
  const safeUrl = url.protocol === 'http:' || url.protocol === 'https:' ? url.origin + url.pathname : '';
  const html = '<!doctype html>\n' + resultDoc.documentElement.outerHTML;
  const text = textParts.join(' ').replace(/\s+/g, ' ').trim();
  return {
    url: safeUrl,
    title: document.title.slice(0, 500),
    capturedAt: new Date().toISOString(),
    html,
    text,
    truncated,
  };
}
