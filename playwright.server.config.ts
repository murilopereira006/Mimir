/**
 * The phase 3 acceptance criteria against a real server. Needs the compose stack running:
 *   COMPOSE_PROJECT_NAME=mimir-validate MIMIR_PORT=3999 docker compose -f infrastructure/docker/compose.yaml up -d --build --wait
 * The tests create accounts in it and stop and start its API.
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
