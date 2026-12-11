/**
 * Browser download helpers shared by every tool.
 */

/**
 * Reads the filename from a Content-Disposition header, preferring the
 * RFC 5987 `filename*` (exact UTF-8, e.g. "Adéọlá CV.pdf") over the ASCII
 * `filename` fallback.
 */
export function filenameFromDisposition(header: string | null | undefined, fallback: string): string {
  if (!header) return fallback;

  const star = header.match(/filename\*\s*=\s*([\w-]+)'[^']*'([^;]+)/i);
  if (star) {
    try {
      const decoded = decodeURIComponent(star[2].trim().replace(/^"|"$/g, ''));
      if (decoded) return decoded;
    } catch {
      // Malformed percent-encoding: fall through to the plain filename.
    }
  }

  const quoted = header.match(/filename\s*=\s*"((?:\\.|[^"\\])*)"/i);
  if (quoted?.[1]) return quoted[1].replace(/\\(.)/g, '$1');

  const bare = header.match(/filename\s*=\s*([^;\s]+)/i);
  return bare?.[1] || fallback;
}

/**
 * Saves a Blob as a file. The link is attached to the document (Firefox
 * ignores clicks on detached links) and the object URL is revoked later:
 * revoking right after click() can cancel the download in Safari/Firefox.
 */
export function saveBlob(blob: Blob, filename: string, doc: Document = document): void {
  const url = URL.createObjectURL(blob);
  const anchor = doc.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  doc.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
