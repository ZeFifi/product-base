import { defineConfig } from 'vitest/config';

// Separate from vite.config.ts: unit tests don't need the Start, Nitro or Tailwind plugins.
export default defineConfig({
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
