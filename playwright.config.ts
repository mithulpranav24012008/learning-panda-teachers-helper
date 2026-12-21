import { defineConfig } from "@playwright/test";

/**
 * End-to-end tests against the real app (real search, real Gemini calls), so they need
 * `npm run ingest`, `npm run ingest:embed` and a GEMINI_API_KEY in .env.local.
 * Uses Playwright's bundled Chromium (`npx playwright install chromium --only-shell` once).
 * Set E2E_CHANNEL=chrome to use an installed Google Chrome instead. Run: npm run test:e2e
 */
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 240_000,
  expect: { timeout: 90_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    ...(process.env.E2E_CHANNEL ? { channel: process.env.E2E_CHANNEL } : {}),
    headless: true,
    trace: "retain-on-failure",
    // A fake microphone (a test tone) with permission granted, for the voice-note test on /notes.
    launchOptions: { args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] },
    permissions: ["microphone"],
  },
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000/api/health",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
