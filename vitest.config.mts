import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
    alias: {
      'server-only': fileURLToPath(new URL('./test/server-only-stub.ts', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    // Local JSON stores (problems, usage, jobs) write here in tests, never into the repo's data/.
    env: { EAZITOOL_DATA_DIR: join(tmpdir(), 'eazitool-vitest-data') },
    include: ['lib/**/*.test.ts', 'app/**/*.test.ts', 'features/**/*.test.ts', 'components/**/*.test.ts'],
  },
});
