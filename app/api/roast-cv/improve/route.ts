import { NextRequest, NextResponse } from 'next/server';
import { MAX_CV_CHARS, improveCv } from '@/features/cv/server/cv-improver';
import { errorResponse } from '@/lib/http/errors';
import {
  BODY_LIMITS,
  RATE_LIMITS,
  checkRateLimit,
  exceedsBodyLimit,
  payloadTooLarge,
  readBodyWithinLimit,
  tooManyRequests,
} from '@/lib/rate-limit';

export const maxDuration = 60;

const str = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

/**
 * Rewrites a reviewed CV into a clean, keyword-matched final version. The
 * page sends the CV text it already has from the review, plus what the review
 * flagged; nothing is stored.
 */
export async function POST(req: NextRequest) {
  if (exceedsBodyLimit(req, BODY_LIMITS.cv)) return payloadTooLarge('Upload is too large.');
  const rateLimit = await checkRateLimit(req, RATE_LIMITS.cvImprove);
  if (!rateLimit.ok) return tooManyRequests(rateLimit.retryAfterSec, 'Too many CV rewrites. Try again in a few minutes.');
  const limited = await readBodyWithinLimit(req, BODY_LIMITS.cv);
  if (!limited) return payloadTooLarge('Upload is too large.');

  try {
    const body = (await limited.json()) as Record<string, unknown>;
    const text = str(body.text, MAX_CV_CHARS + 1);
    if (text.length < 200) return NextResponse.json({ error: 'There isn’t enough text in this CV to improve.' }, { status: 422 });
    if (text.length > MAX_CV_CHARS) return NextResponse.json({ error: 'This CV is too long to rewrite in one go.' }, { status: 413 });

    const issues = Array.isArray(body.issues)
      ? body.issues
          .filter((i): i is Record<string, unknown> => typeof i === 'object' && i !== null)
          .map((i) => ({ title: str(i.title, 120), suggestion: str(i.suggestion, 300) }))
          .filter((i) => i.title)
          .slice(0, 10)
      : [];
    const missingKeywords = Array.isArray(body.missingKeywords)
      ? body.missingKeywords.filter((k): k is string => typeof k === 'string').map((k) => k.trim().slice(0, 60)).filter(Boolean).slice(0, 25)
      : [];

    const improved = await improveCv({ text, targetRole: str(body.targetRole, 120) || undefined, issues, missingKeywords });
    return NextResponse.json(improved);
  } catch (error) {
    return errorResponse(error, { context: 'roast-cv/improve', fallback: 'Your CV couldn’t be improved right now. Please try again.' });
  }
}
