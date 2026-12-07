import { defineConfig } from "@playwright/test";
import { fileURLToPath } from "node:url";
const run = process.env.F12C_RUN ?? "final";
export default defineConfig({
  testDir: "../e2e",
  testMatch: "acquisition-scanner.spec.ts",
  workers: 1,
  timeout: 45_000,
  outputDir: `../../test-results/f12c1-${run}`,
  reporter: [
    ["list"],
    [
      "json",
      {
        outputFile: fileURLToPath(
          new URL(`../../test-results/f12c1-${run}.json`, import.meta.url)
        ),
      },
    ],
  ],
  use: {
    baseURL: "http://127.0.0.1:8109",
    serviceWorkers: "block",
    reducedMotion: "reduce",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: {
    command:
      "npx vite --config tests/fixtures/acquisition-scanner/vite.config.ts",
    cwd: fileURLToPath(new URL("../..", import.meta.url)),
    url: "http://127.0.0.1:8109",
    reuseExistingServer: false,
    timeout: 120_000,
  },
  projects: ["chromium", "webkit", "firefox"].map((name) => ({
    name,
    use: { browserName: name as "chromium" | "webkit" | "firefox" },
  })),
});
