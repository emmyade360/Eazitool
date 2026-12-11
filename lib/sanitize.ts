import sanitize from 'sanitize-html';

/**
 * Sanitizes AI-generated CV template HTML with an allow-list parser
 * (sanitize-html / htmlparser2) instead of regexes, which missed unquoted
 * handlers such as <div onclick=alert(1)> and <a href=javascript:…>.
 *
 * This is one of two layers: the browser also renders and prints templates
 * in sandboxed iframes with scripts disabled (components/cv-preview.tsx).
 */

const ALLOWED_TAGS = [
  'html', 'head', 'body', 'meta', 'title', 'style',
  'header', 'footer', 'main', 'section', 'article', 'aside', 'div', 'span',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'p', 'br', 'hr',
  'ul', 'ol', 'li', 'dl', 'dt', 'dd',
  'strong', 'b', 'em', 'i', 'u', 'small', 'sup', 'sub',
  'a', 'blockquote',
  'table', 'thead', 'tbody', 'tfoot', 'tr', 'td', 'th', 'colgroup', 'col',
];

const GLOBAL_ATTRIBUTES = ['class', 'id', 'style', 'lang', 'dir', 'title'];

/** Strips CSS that can fetch remote resources or execute legacy expressions. */
export function sanitizeCss(css: string): string {
  return css
    .replace(/@import[^;]*;?/gi, '')
    .replace(/url\s*\([^)]*\)/gi, 'none')
    .replace(/expression\s*\(/gi, '(')
    .replace(/(?:java|vb)script\s*:/gi, '')
    .replace(/-moz-binding[^;]*;?/gi, '')
    .replace(/behavior\s*:[^;]*;?/gi, '');
}

const OPTIONS: sanitize.IOptions = {
  allowedTags: ALLOWED_TAGS,
  allowedAttributes: {
    '*': GLOBAL_ATTRIBUTES,
    a: ['href', 'name', 'target', 'rel'],
    meta: ['charset', 'name', 'content'],
    td: ['colspan', 'rowspan'],
    th: ['colspan', 'rowspan', 'scope'],
    col: ['span'],
    colgroup: ['span'],
  },
  allowedSchemes: ['http', 'https', 'mailto', 'tel'],
  allowedSchemesAppliedToAttributes: ['href'],
  allowProtocolRelative: false,
  // <style> is needed for template layout; its contents are filtered below.
  allowVulnerableTags: true,
  disallowedTagsMode: 'discard',
  nonTextTags: ['script', 'textarea', 'option', 'noscript', 'iframe', 'object', 'embed', 'template'],
  // One transform for every tag: sanitize-html runs a tag-specific transform
  // *instead of* '*', so splitting them would let <a style> skip the CSS filter.
  transformTags: {
    '*': (tagName, attribs) => {
      const next = { ...attribs };
      if (next.style) next.style = sanitizeCss(next.style);
      if (tagName === 'a') {
        next.rel = 'noopener noreferrer';
        next.target = '_blank';
      }
      return { tagName, attribs: next };
    },
  },
};

export function sanitizeHtml(html: string): string {
  const cleaned = sanitize(html, OPTIONS);
  // sanitize-html passes <style> contents through verbatim (it is raw text,
  // never parsed as markup), so filter the CSS itself on the normalized output.
  return cleaned.replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi, (_, open, css, close) => open + sanitizeCss(css) + close);
}

/** Sanitizes and wraps template HTML as a complete document. */
export function sanitizeTemplateDocument(html: string, title: string): string {
  const cleaned = sanitizeHtml(html).trim();
  if (/<html[\s>]/i.test(cleaned)) return `<!DOCTYPE html>\n${cleaned}`;
  const safeTitle = sanitize(title, { allowedTags: [], allowedAttributes: {} });
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${safeTitle}</title>
</head>
<body>
${cleaned}
</body>
</html>`;
}
