import { PIXEL_LIMIT_MESSAGE, isPixelLimitError } from '@/lib/image/server-limits';
import { logServerProblem } from '@/lib/problem-store';

/**
 * An error whose message is written for the user and safe to show. Anything
 * else thrown inside a route is treated as internal: logged on the server and
 * replaced with a generic message, so library internals, file paths and
 * provider errors never reach the browser.
 */
export class UserFacingError extends Error {
  constructor(
    message: string,
    readonly status = 422,
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.name = 'UserFacingError';
  }
}

export function errorResponse(
  error: unknown,
  { context, fallback, status = 500 }: { context: string; fallback: string; status?: number },
): Response {
  if (error instanceof UserFacingError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  if (isPixelLimitError(error)) {
    return Response.json({ error: PIXEL_LIMIT_MESSAGE }, { status: 422 });
  }
  console.error(`[${context}]`, error);
  // Anything not caused by the request is something broken: show it on the admin's Problems page.
  if (status >= 500) logServerProblem(context, error);
  return Response.json({ error: fallback }, { status });
}
