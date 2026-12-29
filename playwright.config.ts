import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  testMatch: '*.spec.ts',
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4179 --strictPort',
    url: 'http://127.0.0.1:4179',
  },
  use: { baseURL: 'http://127.0.0.1:4179', screenshot: 'only-on-failure' },
  workers: 1,
  timeout: 45000,
  expect: { timeout: 10000 },
})
