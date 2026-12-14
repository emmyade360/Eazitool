import { NextRequest, NextResponse } from 'next/server';
import { EMBEDDABLE_FAMILIES, MAX_FONT_CHARS, fontUrlFromCss, googleFontCssUrl } from '@/features/doc-editor/logic/fonts';
import { errorResponse } from '@/lib/http/errors';
import { RATE_LIMITS, checkRateLimit, tooManyRequests } from '@/lib/rate-limit';

export const maxDuration = 20;

/** Google Fonts sends TrueType (which a PDF can embed) to plain HTTP clients, WOFF2 to browsers. */
const PLAIN_CLIENT = 'Mozilla/4.0';
const MAX_FONT_BYTES = 3 * 1024 * 1024;

/**
 * One font style as TrueType, cut down to the characters given, for the Doc
 * Editor's PDF export. Receives only a family name, a style and a set of
 * characters (never the document) and only serves the families the export
 * uses, so it can't be used as an open proxy.
 */
export async function GET(req: NextRequest) {
  const rateLimit = await checkRateLimit(req, RATE_LIMITS.font);
  if (!rateLimit.ok) return tooManyRequests(rateLimit.retryAfterSec, 'Too many font requests. Try again shortly.');

  const params = req.nextUrl.searchParams;
  const family = params.get('family') ?? '';
  const weight = Number(params.get('weight'));
  const italic = params.get('italic') === '1';
  const text = params.get('text') ?? '';

  if (!EMBEDDABLE_FAMILIES.has(family)) return NextResponse.json({ error: 'Unknown font.' }, { status: 400 });
  if (!Number.isInteger(weight) || weight < 100 || weight > 900 || weight % 100 !== 0) {
    return NextResponse.json({ error: 'Invalid weight.' }, { status: 400 });
  }
  if (!text || Array.from(text).length > MAX_FONT_CHARS) return NextResponse.json({ error: 'Invalid text.' }, { status: 400 });

  try {
    const cssRes = await fetch(googleFontCssUrl({ family, weight, italic, serif: false }, text), {
      headers: { 'User-Agent': PLAIN_CLIENT },
      signal: AbortSignal.timeout(8000),
    });
    if (!cssRes.ok) return NextResponse.json({ error: 'Font not available.' }, { status: 404 });
    const url = fontUrlFromCss(await cssRes.text());
    if (!url || new URL(url).hostname !== 'fonts.gstatic.com') return NextResponse.json({ error: 'Font not available.' }, { status: 404 });

    const fontRes = await fetch(url, { signal: AbortSignal.timeout(8000) });
    const bytes = new Uint8Array(await fontRes.arrayBuffer());
    if (!fontRes.ok || bytes.length === 0 || bytes.length > MAX_FONT_BYTES) {
      return NextResponse.json({ error: 'Font not available.' }, { status: 502 });
    }
    return new Response(bytes, {
      headers: {
        'Content-Type': 'font/ttf',
        // Same query, same file: safe to cache for a long time.
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch (error) {
    return errorResponse(error, { context: 'font', fallback: 'Font not available.', status: 502 });
  }
}
