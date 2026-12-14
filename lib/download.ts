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
