import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { ADMIN_SESSION_COOKIE, hasAdminSession } from '@/lib/admin-auth';
import { POST } from './route';

/** Reads a cookie from Set-Cookie, as a browser would receive it. */
function setCookie(res: Response, name: string) {
  const header = res.headers.getSetCookie().find((c) => c.startsWith(`${name}=`));
  if (!header) return undefined;
  const [pair, ...attrs] = header.split(';').map((part) => part.trim());
  return {
    value: decodeURIComponent(pair.slice(name.length + 1)),
    httpOnly: attrs.some((a) => a.toLowerCase() === 'httponly'),
  };
}

let ipCounter = 0;
function login(password: unknown, ip = `203.0.113.${++ipCounter}`) {
  return POST(
    new NextRequest('https://eazitool.test/api/admin/session', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-real-ip': ip },
      body: JSON.stringify({ password }),
    }),
  );
}

describe('POST /api/admin/session', () => {
  beforeEach(() => vi.stubEnv('ADMIN_DASHBOARD_PASSWORD', 'letmein-please'));
  afterEach(() => vi.unstubAllEnvs());

  it('sets a valid, expiring session cookie on the right password', async () => {
    const res = await login('letmein-please');
    expect(res.status).toBe(200);
    const cookie = setCookie(res, ADMIN_SESSION_COOKIE);
    expect(cookie?.value).toMatch(/^\d+\./);
    expect(hasAdminSession(cookie?.value)).toBe(true);
    expect(cookie?.httpOnly).toBe(true);
  });

  it('rejects a wrong password with 401 and no cookie', async () => {
    const res = await login('nope');
    expect(res.status).toBe(401);
    expect(setCookie(res, ADMIN_SESSION_COOKIE)).toBeUndefined();
  });

  it('rejects a non-string password', async () => {
    expect((await login({ $ne: '' })).status).toBe(401);
  });

  it('locks out brute force after 5 attempts per client', async () => {
    const ip = '198.51.100.77';
    for (let i = 0; i < 5; i += 1) {
      expect((await login(`guess-${i}`, ip)).status).toBe(401);
    }
    const blocked = await login('letmein-please', ip);
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThan(0);
    // Other clients are unaffected.
    expect((await login('letmein-please')).status).toBe(200);
  });

  it('returns 503 when admin access is not configured', async () => {
    vi.stubEnv('ADMIN_DASHBOARD_PASSWORD', '');
    expect((await login('anything')).status).toBe(503);
  });

  it('rejects an oversized body', async () => {
    expect((await login('x'.repeat(5000))).status).toBe(413);
  });
});
