import { NextRequest, NextResponse } from 'next/server';
import { statusPagePath, validateSubmission } from '@/features/jobs/logic/posted';
import { PostingUnavailableError, ReviewQueueFullError, submitJob } from '@/features/jobs/server/posted-store';
import { BODY_LIMITS, RATE_LIMITS, checkRateLimit, payloadTooLarge, readBodyWithinLimit, tooManyRequests } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * An employer submits a job. It is saved as pending and stays hidden until
 * an admin approves it at /admin/jobs. The reply carries a private status
 * page address for the employer.
 */
export async function POST(req: NextRequest) {
  const limited = await readBodyWithinLimit(req, BODY_LIMITS.jobPost);
  if (!limited) return payloadTooLarge('The job is too long. Shorten the description and try again.');

  let body: unknown;
  try {
    body = await limited.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  // Mistakes cost nothing: only valid jobs count towards the hourly limit.
  const result = validateSubmission(body);
  if (!result.ok) {
    return NextResponse.json({ error: 'Please fix the highlighted fields.', fields: result.errors }, { status: 400 });
  }

  const limit = await checkRateLimit(req, RATE_LIMITS.jobPost);
  if (!limit.ok) return tooManyRequests(limit.retryAfterSec, 'You’ve posted several jobs in the last hour. Please try again later.');

  // A hidden field people never see; bots fill it in. Pretend it worked.
  const trap = (body as Record<string, unknown>).fax;
  if (typeof trap === 'string' && trap.trim()) {
    return NextResponse.json({ ok: true, statusPath: null }, { status: 201 });
  }

  try {
    const { job, key } = await submitJob(result.value);
    return NextResponse.json({ ok: true, id: job.id, statusPath: statusPagePath(job.id, key) }, { status: 201 });
  } catch (error) {
    if (error instanceof ReviewQueueFullError) {
      return NextResponse.json({ error: error.message }, { status: 503, headers: { 'Retry-After': '3600' } });
    }
    if (error instanceof PostingUnavailableError) {
      return NextResponse.json({ error: 'Job posting isn’t available right now. Please try again later.' }, { status: 503 });
    }
    throw error;
  }
}
