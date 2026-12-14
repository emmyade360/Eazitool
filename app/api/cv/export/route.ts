import { NextRequest, NextResponse } from 'next/server';
import { exportDocx, exportPdf, type ExportPayload } from '@/features/cv/server/cv-export';
import { parseResumeMarkdown } from '@/features/cv/shared/cv-document';
import { attachmentDisposition } from '@/lib/http/content-disposition';
import { errorResponse } from '@/lib/http/errors';
import { BODY_LIMITS, RATE_LIMITS, checkRateLimit, exceedsBodyLimit, payloadTooLarge, readBodyWithinLimit, tooManyRequests } from '@/lib/rate-limit';

export const maxDuration = 60;

/** The CV as a file to download, in the chosen design: PDF or Word. */
export async function POST(req: NextRequest) {
  if (exceedsBodyLimit(req, BODY_LIMITS.cv)) return payloadTooLarge('Upload is too large.');
  const rateLimit = await checkRateLimit(req, RATE_LIMITS.cv);
  if (!rateLimit.ok) return tooManyRequests(rateLimit.retryAfterSec, 'Too many exports. Try again in a few minutes.');
  const limited = await readBodyWithinLimit(req, BODY_LIMITS.cv);
  if (!limited) return payloadTooLarge('Upload is too large.');

  try {
    const payload = (await limited.json()) as ExportPayload;
    if (!payload.content || !payload.templateId || !payload.format) {
      return NextResponse.json({ error: 'Missing content, templateId, or format.' }, { status: 400 });
    }
    const resume = parseResumeMarkdown(payload.content);
    const fileBaseName = payload.fileBaseName ?? resume.header.name ?? 'CV';

    if (payload.format === 'docx') {
      return new NextResponse(new Uint8Array(await exportDocx(payload, resume)), {
        headers: {
          'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'Content-Disposition': attachmentDisposition(`${fileBaseName}.docx`),
        },
      });
    }
    if (payload.format === 'pdf') {
      return new NextResponse(new Uint8Array(await exportPdf(payload, resume)), {
        headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': attachmentDisposition(`${fileBaseName}.pdf`) },
      });
    }
    return NextResponse.json({ error: 'Unsupported export format.' }, { status: 400 });
  } catch (error) {
    return errorResponse(error, { context: 'cv export', fallback: 'Your CV file couldn’t be made. Please try again.' });
  }
}
