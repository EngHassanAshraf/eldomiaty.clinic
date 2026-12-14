process.env.JWT_SECRET = 'x'.repeat(32);

/**
 * The default test environment is `node` (see `vitest.config.ts`), because most
 * tests in this repo are pure unit tests or server-render assertions.
 *
 * Component tests that need to assert an effect — hydration, a click handler, a
 * toast — opt into `jsdom` per file with a `@vitest-environment jsdom` docblock.
 * The DOM setup file is imported here, conditionally, so it only loads when the
 * running file is actually in a DOM environment.
 *
 * This is per-file rather than a global `environmentMatchGlobs` because Vitest 4
 * removed that option; a `projects` split would also work but is heavier than
 * this repo needs.
 */
if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  await import('./src/test/setup-dom');
}

export {};
