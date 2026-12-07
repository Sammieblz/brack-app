import { defineConfig } from "@playwright/test";
import { fileURLToPath } from "node:url";
const run = process.env.F12D_RUN ?? "final";
export default defineConfig({
  testDir: "../e2e",
  testMatch: "acquisition-import.spec.ts",
  workers: 1,
  timeout: 45_000,
  outputDir: `../../test-results/f12d-${run}`,
  reporter: [
    ["list"],
    [
      "json",
      {
        outputFile: fileURLToPath(
          new URL(`../../test-results/f12d-${run}.json`, import.meta.url)
        ),
      },
    ],
  ],
  use: {
    baseURL: "http://127.0.0.1:8111",
    serviceWorkers: "block",
    reducedMotion: "reduce",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: {
    command:
      "npx vite --config tests/fixtures/settings-continuity/import.vite.config.ts",
    cwd: fileURLToPath(new URL("../..", import.meta.url)),
    url: "http://127.0.0.1:8111",
    reuseExistingServer: false,
    timeout: 120_000,
  },
  projects: ["chromium", "webkit", "firefox"].map((name) => ({
    name,
    use: { browserName: name as "chromium" | "webkit" | "firefox" },
  })),
});
