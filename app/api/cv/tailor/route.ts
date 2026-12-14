import { NextRequest, NextResponse } from 'next/server';
import { MAX_CV_CHARS, improveCv, markdownToPlain } from '@/features/cv/server/cv-improver';
import { matchCvToAdvert } from '@/features/cv/tailor/logic/job-match';
import { errorResponse } from '@/lib/http/errors';
import { BODY_LIMITS, RATE_LIMITS, checkRateLimit, exceedsBodyLimit, payloadTooLarge, readBodyWithinLimit, tooManyRequests } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const maxDuration = 60;
export const dynamic = 'force-dynamic';

const MAX_ADVERT_CHARS = 8_000;
const str = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

/**
 * CV Tailor: rewrites the CV for one job advert, working in the advert's own
 * keywords wherever the CV shows the candidate has them (and leaving out the
 * ones it can't honestly claim). Returns the tailored CV in the export format
 * plus the keyword match before and after. Nothing is stored.
 */
export async function POST(req: NextRequest) {
  if (exceedsBodyLimit(req, BODY_LIMITS.cv)) return payloadTooLarge('Input is too large.');
  const limit = await checkRateLimit(req, RATE_LIMITS.cvImprove);
  if (!limit.ok) return tooManyRequests(limit.retryAfterSec, 'Too many CVs tailored in a short time. Try again in a few minutes.');
  const limited = await readBodyWithinLimit(req, BODY_LIMITS.cv);
  if (!limited) return payloadTooLarge('Input is too large.');

  try {
    const body = (await limited.json().catch(() => ({}))) as Record<string, unknown>;
    const cvText = str(body.cvText, MAX_CV_CHARS + 1);
    const advert = str(body.advert, MAX_ADVERT_CHARS);
    if (cvText.length < 150) return NextResponse.json({ error: 'Paste or upload your full CV first.' }, { status: 422 });
    if (cvText.length > MAX_CV_CHARS) return NextResponse.json({ error: 'This CV is too long to tailor in one go.' }, { status: 413 });
    if (advert.length < 80) return NextResponse.json({ error: 'Paste the full job advert, with its requirements.' }, { status: 422 });

    const before = matchCvToAdvert(cvText, advert);
    const tailored = await improveCv({
      text: cvText,
      advert,
      targetRole: str(body.jobTitle, 120) || undefined,
      issues: [],
      missingKeywords: before.missing,
    });
    const after = matchCvToAdvert(markdownToPlain(tailored.markdown), advert);

    return NextResponse.json({
      markdown: tailored.markdown,
      changes: tailored.changes,
      keywordsAdded: tailored.keywordsAdded,
      keywordsSkipped: tailored.keywordsSkipped,
      matchBefore: Math.round(before.coverage * 100),
      matchAfter: Math.round(after.coverage * 100),
      matched: after.matched,
      stillMissing: after.missing,
    });
  } catch (error) {
    return errorResponse(error, { context: 'cv/tailor', fallback: 'Your CV couldn’t be tailored right now. Please try again.' });
  }
}
