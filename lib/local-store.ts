import 'server-only';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

/** Single-process JSON storage for local development. Each file has its own write queue. */
export function localStore<T>(filename: string, empty: () => T) {
  let queue = Promise.resolve();
  // Development-only files: tell the bundler not to trace (and ship) the whole project for them.
  const path = () => join(/*turbopackIgnore: true*/ process.env.EAZITOOL_DATA_DIR?.trim() || join(/*turbopackIgnore: true*/ process.cwd(), 'data'), filename);

  async function read(): Promise<T> {
    if (process.env.VERCEL) throw new Error('Configure Redis for persistent storage on Vercel.');
    try {
      return JSON.parse(await readFile(path(), 'utf8'));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return empty();
      throw error;
    }
  }

  function update(change: (value: T) => T) {
    const next = queue.then(async () => {
      const destination = path();
      const updated = change(await read());
      await mkdir(dirname(destination), { recursive: true });
      const temporary = `${destination}.${randomUUID()}.tmp`;
      await writeFile(temporary, JSON.stringify(updated), { mode: 0o600 });
      await rename(temporary, destination);
    });
    queue = next.catch(() => undefined);
    return next;
  }

  return { read, update };
}
