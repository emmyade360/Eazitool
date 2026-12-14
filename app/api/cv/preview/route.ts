import { NextRequest, NextResponse } from 'next/server';
import { exportPdf } from '@/features/cv/server/cv-export';
import { CV_TEMPLATE_META, parseResumeMarkdown } from '@/features/cv/shared/cv-document';
import { errorResponse } from '@/lib/http/errors';
import { BODY_LIMITS, RATE_LIMITS, checkRateLimit, exceedsBodyLimit, payloadTooLarge, readBodyWithinLimit, tooManyRequests } from '@/lib/rate-limit';

/**
 * The CV as it will download, for previews: the same PDF the export route
 * makes, shown inline. Cheap (a few milliseconds), so the limit is generous
 * enough for flicking through the 100 designs.
 */
export async function POST(req: NextRequest) {
  if (exceedsBodyLimit(req, BODY_LIMITS.cv)) return payloadTooLarge('Upload is too large.');
  const rateLimit = await checkRateLimit(req, RATE_LIMITS.cvPreview);
  if (!rateLimit.ok) return tooManyRequests(rateLimit.retryAfterSec, 'Too many previews. Wait a minute and try again.');
  const limited = await readBodyWithinLimit(req, BODY_LIMITS.cv);
  if (!limited) return payloadTooLarge('Upload is too large.');

  try {
    const body = (await limited.json().catch(() => ({}))) as Record<string, unknown>;
    const content = typeof body.content === 'string' ? body.content.slice(0, 30_000) : '';
    const templateId = typeof body.templateId === 'string' ? body.templateId : '';
    if (!content.trim() || !CV_TEMPLATE_META[templateId]) {
      return NextResponse.json({ error: 'Missing CV text or an unknown design.' }, { status: 400 });
    }
    const pdf = await exportPdf(
      { content, templateId, format: 'pdf', passportPhoto: typeof body.passportPhoto === 'string' ? body.passportPhoto : undefined },
      parseResumeMarkdown(content),
    );
    return new NextResponse(new Uint8Array(pdf), { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': 'inline' } });
  } catch (error) {
    return errorResponse(error, { context: 'cv preview', fallback: 'The preview couldn’t be made. Please try again.' });
  }
}
