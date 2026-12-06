import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Vite's default TypeScript filter skips Electron's CommonJS sources (.cts).
  esbuild: { include: /\.[cm]?ts$/ },
  test: { include: ['electron/**/*.spec.ts'] },
});
