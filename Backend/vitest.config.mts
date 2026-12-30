import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    setupFiles: ['./tests/vitest.setup.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/{services,controllers,validation,middleware,utils}/**/*.ts'],
      reporter: ['text', 'json-summary', 'html'],
      thresholds: {
        'src/{services,validation}/**/*.ts': { lines: 80, branches: 70 },
      },
    },
  },
});