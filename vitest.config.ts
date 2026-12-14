import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  oxc: {
    jsx: {
      runtime: 'automatic',
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['./vitest.setup.ts'],
    // The property-based suites in src/__tests__ run 100 fast-check iterations
    // each; `fc.webUrl()` alone takes ~3s. Under parallel load that overruns
    // Vitest's 5s default, so the budget is raised rather than the properties
    // being weakened.
    testTimeout: 20_000,
    hookTimeout: 20_000,
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});
