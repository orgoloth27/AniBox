import type { E2EConfig } from "e2e";
import { web } from "@e2e-dev/web";

const externalUrl = process.env.APP_URL || process.env.AUDIT_BASE_URL;

export default {
  tests: "tests/flows/**/*.e2e.ts",
  targets: [
    {
      name: "web",
      engine: web(),
      app: externalUrl
        ? { url: externalUrl }
        : {
            url: "http://127.0.0.1:3100",
            readyUrl: "http://127.0.0.1:3100/api/health",
            command: {
              executable: process.execPath,
              args: [
                "node_modules/next/dist/bin/next",
                "start",
                "-p",
                "3100",
                "-H",
                "127.0.0.1",
              ],
              reuseExisting: true,
              log: ".e2e/logs/app.log",
            },
          },
    },
  ],
} satisfies E2EConfig;
