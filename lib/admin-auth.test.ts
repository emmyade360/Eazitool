import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ADMIN_SESSION_TTL_SECONDS,
  createAdminSessionToken,
  hasAdminSession,
  isAdminPassword,
} from './admin-auth';

describe('admin auth', () => {
  beforeEach(() => vi.stubEnv('ADMIN_DASHBOARD_PASSWORD', 'correct horse'));
  afterEach(() => vi.unstubAllEnvs());

  it('accepts only the configured password', () => {
    expect(isAdminPassword('correct horse')).toBe(true);
    expect(isAdminPassword('correct hors')).toBe(false);
    expect(isAdminPassword('')).toBe(false);
  });

  it('issues a token that validates until it expires', () => {
    const now = 1_700_000_000_000;
    const token = createAdminSessionToken(now)!;
    expect(hasAdminSession(token, now)).toBe(true);
    expect(hasAdminSession(token, now + ADMIN_SESSION_TTL_SECONDS * 1000 - 1)).toBe(true);
    expect(hasAdminSession(token, now + ADMIN_SESSION_TTL_SECONDS * 1000)).toBe(false);
  });

  it('rejects a token whose expiry was extended by hand', () => {
    const now = 1_700_000_000_000;
    const [, sig] = createAdminSessionToken(now)!.split('.');
    const forged = `${now + 10 * 365 * 24 * 3600 * 1000}.${sig}`;
    expect(hasAdminSession(forged, now)).toBe(false);
  });

  it('invalidates sessions when the password changes', () => {
    const token = createAdminSessionToken()!;
    vi.stubEnv('ADMIN_DASHBOARD_PASSWORD', 'new password');
    expect(hasAdminSession(token)).toBe(false);
  });

  it('rejects malformed and legacy tokens', () => {
    for (const token of [undefined, '', '.', 'abc', '123', 'NaN.abc', '-5.abc', 'legacy-token-without-expiry']) {
      expect(hasAdminSession(token)).toBe(false);
    }
  });

  it('refuses everything when no password is configured', () => {
    const token = createAdminSessionToken()!;
    vi.stubEnv('ADMIN_DASHBOARD_PASSWORD', '');
    expect(createAdminSessionToken()).toBeNull();
    expect(hasAdminSession(token)).toBe(false);
    expect(isAdminPassword('')).toBe(false);
  });
});
