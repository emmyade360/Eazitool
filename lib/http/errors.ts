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
  // A file the image library can't read is about the upload, not a fault in Eazitool:
  // answer with the route's own explanation, and keep it off the Problems page.
  if (isUnreadableInput(error)) {
    return Response.json({ error: fallback }, { status: 422 });
  }
  console.error(`[${context}]`, error);
  // Anything not caused by the request is something broken: show it on the admin's Problems page.
  if (status >= 500) logServerProblem(context, error);
  return Response.json({ error: fallback }, { status });
}

/** sharp/libvips errors for input that isn't a readable image (wrong type, truncated, corrupt). */
export function isUnreadableInput(error: unknown): boolean {
  const message = error instanceof Error ? error.message : '';
  return /unsupported image format|Input (buffer|file) (contains|is missing|has corrupt)|corrupt|premature end|Invalid SOS|bad seek/i.test(message);
}
