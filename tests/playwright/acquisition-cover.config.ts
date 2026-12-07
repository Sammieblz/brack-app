import { defineConfig } from "@playwright/test";
import { fileURLToPath } from "node:url";
import base from "./acquisition-scanner.config";
const run = process.env.F12C2_RUN ?? "final";
export default defineConfig({
  ...base,
  testMatch: "acquisition-cover.spec.ts",
  outputDir: `../../test-results/f12c2-${run}`,
  reporter: [
    ["list"],
    [
      "json",
      {
        outputFile: fileURLToPath(
          new URL(`../../test-results/f12c2-${run}.json`, import.meta.url)
        ),
      },
    ],
  ],
  use: { ...base.use, baseURL: "http://127.0.0.1:8110" },
  webServer: {
    command:
      "npx vite --config tests/fixtures/acquisition-scanner/cover.vite.config.ts",
    cwd: fileURLToPath(new URL("../..", import.meta.url)),
    url: "http://127.0.0.1:8110",
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
