import 'server-only';

import { createHmac, timingSafeEqual } from 'node:crypto';

export const ADMIN_SESSION_COOKIE = 'eazitool_admin_session';

function getPassword() {
  return process.env.ADMIN_DASHBOARD_PASSWORD?.trim() || '';
}

function safeEqual(a: string, b: string) {
  const aBuffer = Buffer.from(a);
  const bBuffer = Buffer.from(b);
  return aBuffer.length === bBuffer.length && timingSafeEqual(aBuffer, bBuffer);
}

export const ADMIN_SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

function signature(password: string, expiresAt: number) {
  return createHmac('sha256', password).update(`eazitool:admin-feedback:v2:${expiresAt}`).digest('base64url');
}

export function isAdminPassword(password: string) {
  const configured = getPassword();
  return Boolean(configured) && safeEqual(password, configured);
}

/**
 * Token format: `<expiresAtMs>.<HMAC(password, expiresAt)>`. The expiry is
 * signed, so a stolen cookie stops working after the TTL even if replayed,
 * and changing the password invalidates every session.
 */
export function hasAdminSession(token: string | undefined, now = Date.now()) {
  const configured = getPassword();
  if (!configured || !token) return false;

  const dot = token.indexOf('.');
  if (dot <= 0) return false;
  const expiresAt = Number(token.slice(0, dot));
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= now) return false;

  return safeEqual(token.slice(dot + 1), signature(configured, expiresAt));
}

export function createAdminSessionToken(now = Date.now()) {
  const configured = getPassword();
  if (!configured) return null;
  const expiresAt = now + ADMIN_SESSION_TTL_SECONDS * 1000;
  return `${expiresAt}.${signature(configured, expiresAt)}`;
}

export function isAdminConfigured() {
  return Boolean(getPassword());
}

export const adminSessionCookieOptions = {
  httpOnly: true,
  sameSite: 'strict' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/admin',
  maxAge: ADMIN_SESSION_TTL_SECONDS,
};
