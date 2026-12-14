import { vi } from 'vitest';

/**
 * An in-memory stand-in for the Upstash REST /pipeline endpoint, implementing
 * just the Redis commands the app uses with real Redis semantics. Install it
 * with `installFakeUpstash()`; it stubs the env vars and global fetch.
 */
export class FakeUpstash {
  strings = new Map<string, string>();
  hashes = new Map<string, Map<string, string>>();
  lists = new Map<string, string[]>();
  zsets = new Map<string, Map<string, number>>();
  expiries = new Map<string, number>();
  calls: string[][][] = [];
  now = () => Date.now();

  private hash(key: string) {
    let h = this.hashes.get(key);
    if (!h) this.hashes.set(key, (h = new Map()));
    return h;
  }

  private list(key: string) {
    let l = this.lists.get(key);
    if (!l) this.lists.set(key, (l = []));
    return l;
  }

  private zset(key: string) {
    let z = this.zsets.get(key);
    if (!z) this.zsets.set(key, (z = new Map()));
    return z;
  }

  private exists(key: string) {
    return this.strings.has(key) || this.hashes.has(key) || this.lists.has(key) || this.zsets.has(key);
  }

  private expireIfDue(key: string) {
    const at = this.expiries.get(key);
    if (at !== undefined && at <= this.now()) {
      this.strings.delete(key);
      this.hashes.delete(key);
      this.lists.delete(key);
      this.zsets.delete(key);
      this.expiries.delete(key);
    }
  }

  /** Redis LRANGE/LTRIM/ZREMRANGEBYRANK index normalization. */
  private range(length: number, start: number, stop: number): [number, number] {
    const s = start < 0 ? Math.max(length + start, 0) : start;
    const e = stop < 0 ? length + stop : Math.min(stop, length - 1);
    return [s, e];
  }

  exec(command: string[]): unknown {
    const [name, key, ...args] = command;
    if (key !== undefined) this.expireIfDue(key);

    switch (name.toUpperCase()) {
      case 'INCR': {
        const next = Number(this.strings.get(key) ?? '0') + 1;
        this.strings.set(key, String(next));
        return next;
      }
      case 'PEXPIRE':
      case 'EXPIRE': {
        if (!this.exists(key)) return 0;
        const nx = args.includes('NX');
        if (nx && this.expiries.has(key)) return 0;
        const ms = Number(args[0]) * (name.toUpperCase() === 'EXPIRE' ? 1000 : 1);
        this.expiries.set(key, this.now() + ms);
        return 1;
      }
      case 'PTTL': {
        if (!this.exists(key)) return -2;
        const at = this.expiries.get(key);
        return at === undefined ? -1 : at - this.now();
      }
      case 'HSET': {
        const h = this.hash(key);
        let added = 0;
        for (let i = 0; i + 1 < args.length; i += 2) {
          if (!h.has(args[i])) added += 1;
          h.set(args[i], args[i + 1]);
        }
        return added;
      }
      case 'HSETNX': {
        const h = this.hash(key);
        if (h.has(args[0])) return 0;
        h.set(args[0], args[1]);
        return 1;
      }
      case 'HINCRBY': {
        const h = this.hash(key);
        const next = Number(h.get(args[0]) ?? '0') + Number(args[1]);
        h.set(args[0], String(next));
        return next;
      }
      case 'HGETALL': {
        const h = this.hashes.get(key);
        return h ? [...h].flat() : [];
      }
      case 'LPUSH': {
        const l = this.list(key);
        for (const value of args) l.unshift(value);
        return l.length;
      }
      case 'LTRIM': {
        const l = this.lists.get(key);
        if (!l) return 'OK';
        const [s, e] = this.range(l.length, Number(args[0]), Number(args[1]));
        this.lists.set(key, s > e ? [] : l.slice(s, e + 1));
        return 'OK';
      }
      case 'LRANGE': {
        const l = this.lists.get(key) ?? [];
        const [s, e] = this.range(l.length, Number(args[0]), Number(args[1]));
        return s > e ? [] : l.slice(s, e + 1);
      }
      case 'ZADD': {
        const z = this.zset(key);
        const added = z.has(args[1]) ? 0 : 1;
        z.set(args[1], Number(args[0]));
        return added;
      }
      case 'SET': {
        this.strings.set(key, args[0]);
        this.expiries.delete(key);
        const px = args.findIndex((a) => a.toUpperCase() === 'PX');
        if (px >= 0) this.expiries.set(key, this.now() + Number(args[px + 1]));
        return 'OK';
      }
      case 'GET':
        return this.strings.get(key) ?? null;
      case 'MGET':
        return [key, ...args].map((k) => {
          this.expireIfDue(k);
          return this.strings.get(k) ?? null;
        });
      case 'ZREM': {
        const z = this.zsets.get(key);
        let removed = 0;
        for (const member of args) if (z?.delete(member)) removed += 1;
        return removed;
      }
      case 'ZCARD':
        return this.zsets.get(key)?.size ?? 0;
      case 'ZREMRANGEBYSCORE': {
        const z = this.zsets.get(key);
        if (!z) return 0;
        const bound = (v: string) => (v === '-inf' ? -Infinity : v === '+inf' ? Infinity : Number(v));
        let removed = 0;
        for (const [member, score] of z) {
          if (score >= bound(args[0]) && score <= bound(args[1])) {
            z.delete(member);
            removed += 1;
          }
        }
        return removed;
      }
      case 'ZRANGE':
      case 'ZREVRANGE':
      case 'ZREMRANGEBYRANK': {
        if (name.toUpperCase() === 'ZRANGE') {
          const z = this.zsets.get(key);
          if (!z) return [];
          const ascending = [...z].sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]));
          const [s, e] = this.range(ascending.length, Number(args[0]), Number(args[1]));
          return s > e ? [] : ascending.slice(s, e + 1).map(([member]) => member);
        }
        const z = this.zsets.get(key);
        if (!z) return name.toUpperCase() === 'ZREVRANGE' ? [] : 0;
        const ascending = [...z].sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]));
        if (name.toUpperCase() === 'ZREVRANGE') {
          const descending = ascending.reverse();
          const [s, e] = this.range(descending.length, Number(args[0]), Number(args[1]));
          return s > e ? [] : descending.slice(s, e + 1).map(([member]) => member);
        }
        const [s, e] = this.range(ascending.length, Number(args[0]), Number(args[1]));
        if (s > e) return 0;
        const doomed = ascending.slice(s, e + 1);
        for (const [member] of doomed) z.delete(member);
        return doomed.length;
      }
      default:
        throw new Error(`FakeUpstash: unsupported command ${name}`);
    }
  }

  readonly fetch = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
    const commands = JSON.parse(String(init?.body)) as string[][];
    this.calls.push(commands);
    const replies = commands.map((command) => {
      try {
        return { result: this.exec(command) };
      } catch (error) {
        return { error: (error as Error).message };
      }
    });
    return Response.json(replies);
  });
}

export function installFakeUpstash(): FakeUpstash {
  const fake = new FakeUpstash();
  vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://fake-upstash.test');
  vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'test-token');
  vi.stubGlobal('fetch', fake.fetch);
  return fake;
}
