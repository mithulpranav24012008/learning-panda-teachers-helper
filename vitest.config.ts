import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": path.resolve(__dirname, "src") },
  },
  test: {
    include: ["tests/unit/**/*.test.ts"],
    environment: "node",
    setupFiles: ["tests/setup.ts"],
    // PGlite starts a Postgres per test file; give it time on a cold start.
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
