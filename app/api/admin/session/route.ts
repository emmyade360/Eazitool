import { NextRequest, NextResponse } from 'next/server';
import {
  ADMIN_SESSION_COOKIE,
  adminSessionCookieOptions,
  createAdminSessionToken,
  isAdminConfigured,
  isAdminPassword,
} from '@/lib/admin-auth';
import {
  BODY_LIMITS,
  RATE_LIMITS,
  checkRateLimit,
  payloadTooLarge,
  readBodyWithinLimit,
  tooManyRequests,
} from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  if (!isAdminConfigured()) {
    return NextResponse.json({ error: 'Admin access is not configured.' }, { status: 503 });
  }

  // Counts every attempt, not just failures, so guessing is capped at
  // RATE_LIMITS.adminLogin.max tries per window per client.
  const limit = await checkRateLimit(req, RATE_LIMITS.adminLogin);
  if (!limit.ok) {
    return tooManyRequests(limit.retryAfterSec, 'Too many sign-in attempts. Try again later.');
  }

  const limited = await readBodyWithinLimit(req, BODY_LIMITS.adminLogin);
  if (!limited) {
    return payloadTooLarge('Sign-in request is too large.');
  }

  try {
    const body = await limited.json();
    const password = typeof body?.password === 'string' ? body.password : '';
    if (!isAdminPassword(password)) {
      return NextResponse.json({ error: 'Incorrect password.' }, { status: 401 });
    }

    const token = createAdminSessionToken();
    if (!token) {
      return NextResponse.json({ error: 'Admin access is not configured.' }, { status: 503 });
    }

    const response = NextResponse.json({ ok: true });
    response.cookies.set(ADMIN_SESSION_COOKIE, token, adminSessionCookieOptions);
    return response;
  } catch {
    return NextResponse.json({ error: 'Invalid sign-in request.' }, { status: 400 });
  }
}

export function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(ADMIN_SESSION_COOKIE, '', { ...adminSessionCookieOptions, maxAge: 0 });
  return response;
}
