import { cloudflareTest } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

/** The tests run inside workerd, the runtime Cloudflare uses, with a real Durable Object. */
export default defineConfig({
  plugins: [
    cloudflareTest({
      main: './worker/index.ts',
      miniflare: {
        compatibilityDate: '2026-12-17',
        durableObjects: { ROOM: { className: 'Room', useSQLite: true } },
      },
    }),
  ],
  test: { include: ['tests/*.test.ts'] },
});
