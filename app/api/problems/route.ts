import { normalizeProblem } from '@/lib/problems';
import { recordProblemQuietly } from '@/lib/problem-store';
import { BODY_LIMITS, RATE_LIMITS, checkRateLimit, payloadTooLarge, readBodyWithinLimit, tooManyRequests } from '@/lib/rate-limit';
import { getTool } from '@/lib/tools/registry';

/** Problems reported by browsers: failed downloads and exports, page crashes. */
export async function POST(req: Request) {
  const limit = await checkRateLimit(req, RATE_LIMITS.problems);
  if (!limit.ok) return tooManyRequests(limit.retryAfterSec, 'Too many reports.');
  const body = await readBodyWithinLimit(req, BODY_LIMITS.problems);
  if (!body) return payloadTooLarge('Report is too large.');
  const report = normalizeProblem(await body.json().catch(() => null));
  // Browsers may report export and page problems; server errors come only from the server itself.
  if (!report || report.source === 'server' || (report.tool && !getTool(report.tool))) {
    return Response.json({ error: 'Invalid report.' }, { status: 400 });
  }
  await recordProblemQuietly(report);
  return new Response(null, { status: 204 });
}
