import { afterEach, describe, expect, it, vi } from 'vitest';
import { UserFacingError } from '@/lib/http/errors';
import { GROQ_MAX_RETRIES, GROQ_TIMEOUT_MS, getGroqClient, requireGroqClient } from './groq-client';

afterEach(() => vi.unstubAllEnvs());

describe('groq client', () => {
  it('is null without an API key, and the required variant throws a 503 user error', () => {
    vi.stubEnv('GROQ_API_KEY', '  ');
    expect(getGroqClient()).toBeNull();
    try {
      requireGroqClient();
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(UserFacingError);
      expect((error as UserFacingError).status).toBe(503);
    }
  });

  it('uses a short timeout and a single retry instead of the SDK defaults', () => {
    vi.stubEnv('GROQ_API_KEY', 'gsk_test_1');
    const client = getGroqClient()!;
    expect(client.timeout).toBe(GROQ_TIMEOUT_MS);
    expect(client.timeout).toBeLessThanOrEqual(25_000);
    expect(client.maxRetries).toBe(GROQ_MAX_RETRIES);
  });

  it('reuses the client and rebuilds it when the key changes', () => {
    vi.stubEnv('GROQ_API_KEY', 'gsk_test_2');
    const a = getGroqClient();
    expect(getGroqClient()).toBe(a);
    vi.stubEnv('GROQ_API_KEY', 'gsk_test_3');
    expect(getGroqClient()).not.toBe(a);
  });
});
