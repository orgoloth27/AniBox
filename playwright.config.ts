import { defineConfig } from "@playwright/test";

const BASE_URL = process.env.AUDIT_BASE_URL || "http://127.0.0.1:3100";

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 45_000,
  expect: {
    timeout: 10_000,
  },
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
  },
  webServer: process.env.AUDIT_BASE_URL
    ? undefined
    : {
        command: "npx next start -p 3100 -H 127.0.0.1",
        url: "http://127.0.0.1:3100/api/health",
        reuseExistingServer: !process.env.CI,
        timeout: 60_000,
      },
});
