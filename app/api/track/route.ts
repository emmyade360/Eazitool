import { getTool } from '@/lib/tools/registry';
import { BODY_LIMITS, RATE_LIMITS, checkRateLimit, payloadTooLarge, readBodyWithinLimit, tooManyRequests } from '@/lib/rate-limit';
import { recordUsage } from '@/lib/usage-store';

export async function POST(req: Request) {
  const limit = await checkRateLimit(req, RATE_LIMITS.visits);
  if (!limit.ok) return tooManyRequests(limit.retryAfterSec, 'Too many usage updates.');
  const body = await readBodyWithinLimit(req, BODY_LIMITS.visits);
  if (!body) return payloadTooLarge('Event is too large.');
  const event = await body.json().catch(() => null);
  if (event?.type === 'view' && typeof event.firstToday === 'boolean') {
    await recordUsage({ type: 'view', firstToday: event.firstToday });
  } else if (event?.type === 'download' && typeof event.tool === 'string' && getTool(event.tool)?.status === 'live') {
    await recordUsage({ type: 'download', tool: event.tool });
  } else {
    return Response.json({ error: 'Invalid usage event.' }, { status: 400 });
  }
  return new Response(null, { status: 204 });
}
