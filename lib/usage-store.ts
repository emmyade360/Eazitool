import 'server-only';
import { localStore } from './local-store';
import { hashReplyToObject, isRedisConfigured, redisPipeline, type RedisCommand } from './redis';
import type { TrackEvent } from './track';

type Counts = Record<string, number>;
const file = localStore<Record<string, Counts>>('usage.json', () => ({}));
const DAY = 86_400_000;
const dayKey = (time: number) => new Date(time + 3_600_000).toISOString().slice(0, 10);
const redisKey = (date: string) => `eazitool:usage:${date}`;

export async function recordUsage(event: TrackEvent, now = Date.now()) {
  const day = dayKey(now);
  const fields = event.type === 'download' ? [`download:${event.tool}`] : event.firstToday ? ['views', 'visitors'] : ['views'];
  if (isRedisConfigured()) {
    const key = redisKey(day);
    const increments: RedisCommand[] = fields.map((field) => ['HINCRBY', key, field, 1]);
    await redisPipeline([...increments, ['EXPIRE', key, 8 * DAY / 1000]]);
  } else {
    await file.update((days) => {
      const counts = days[day] ??= {};
      for (const field of fields) counts[field] = (counts[field] ?? 0) + 1;
      const cutoff = dayKey(now - 7 * DAY);
      for (const key of Object.keys(days)) if (key < cutoff) delete days[key];
      return days;
    });
  }
}

export async function usageSummary(now = Date.now()) {
  const week = Array.from({ length: 7 }, (_, i) => dayKey(now - i * DAY));
  let days: Counts[];
  if (isRedisConfigured()) {
    const replies = await redisPipeline(week.map((day) => ['HGETALL', redisKey(day)]));
    days = replies.map((reply) => Object.fromEntries(Object.entries(hashReplyToObject(reply)).map(([key, count]) => [key, Number(count)])));
  } else {
    const stored = await file.read();
    days = week.map((day) => stored[day] ?? {});
  }
  const tools: Counts = {};
  let views = 0;
  let downloads = 0;
  for (const day of days) {
    views += day.views ?? 0;
    for (const [field, count] of Object.entries(day)) {
      if (!field.startsWith('download:')) continue;
      const tool = field.slice('download:'.length);
      tools[tool] = (tools[tool] ?? 0) + count;
      downloads += count;
    }
  }
  return { visitorsToday: days[0].visitors ?? 0, views, downloads, topTools: Object.entries(tools).sort((a, b) => b[1] - a[1]).slice(0, 5) };
}
