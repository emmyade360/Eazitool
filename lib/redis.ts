/**
 * Minimal Upstash Redis client over its REST API — no SDK, works on any
 * runtime with fetch. Configured by UPSTASH_REDIS_REST_URL and
 * UPSTASH_REDIS_REST_TOKEN (Vercel's Upstash integration sets both).
 */

export type RedisCommand = (string | number)[];

export interface RedisConfig {
  url: string;
  token: string;
}

const DEFAULT_TIMEOUT_MS = 2500;

export function redisConfig(): RedisConfig | null {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  return url && token ? { url: url.replace(/\/+$/, ''), token } : null;
}

export function isRedisConfigured(): boolean {
  return redisConfig() !== null;
}

/**
 * Runs commands in one round trip and returns each command's result.
 * Throws when Redis is not configured, unreachable, or any command errors.
 */
export async function redisPipeline(
  commands: RedisCommand[],
  { timeoutMs = DEFAULT_TIMEOUT_MS }: { timeoutMs?: number } = {},
): Promise<unknown[]> {
  const config = redisConfig();
  if (!config) throw new Error('Redis is not configured.');
  if (commands.length === 0) return [];

  const res = await fetch(`${config.url}/pipeline`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(commands.map((command) => command.map(String))),
    signal: AbortSignal.timeout(timeoutMs),
    cache: 'no-store',
  });

  if (!res.ok) throw new Error(`Upstash responded ${res.status}`);

  const replies = (await res.json()) as Array<{ result?: unknown; error?: string }>;
  if (!Array.isArray(replies) || replies.length !== commands.length) {
    throw new Error('Unexpected Upstash reply');
  }
  const failed = replies.find((reply) => reply?.error);
  if (failed) throw new Error(`Redis command failed: ${failed.error}`);

  return replies.map((reply) => reply.result);
}

/** Converts an HGETALL reply ([field, value, field, value, …]) to an object. */
export function hashReplyToObject(reply: unknown): Record<string, string> {
  const result: Record<string, string> = {};
  if (!Array.isArray(reply)) return result;
  for (let i = 0; i + 1 < reply.length; i += 2) {
    result[String(reply[i])] = String(reply[i + 1]);
  }
  return result;
}
