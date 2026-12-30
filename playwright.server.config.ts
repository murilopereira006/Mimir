/**
 * The server scenarios against a real Mimir-server in Docker. Build the app, then start the stack from
 * the server repository, serving this build:
 *   npm run build
 *   MIMIR_WEB=$PWD/apps/web/dist MIMIR_WEB_DIR=/app/web MIMIR_PORT=3999 \
 *     docker compose -p mimir-validate -f ../Mimir-server/infrastructure/docker/compose.yaml up -d --build --wait
 *   MIMIR_SERVER_DIR=../Mimir-server npx playwright test -c playwright.server.config.ts
 * The tests create accounts and libraries in it and stop and start its API.
 */
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e/server',
  timeout: 120_000,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: process.env.MIMIR_URL ?? 'http://127.0.0.1:3999',
    channel: 'chrome',
    viewport: { width: 390, height: 844 },
  },
});
