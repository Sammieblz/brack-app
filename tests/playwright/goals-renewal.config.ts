import { defineConfig } from "@playwright/test";
import { fileURLToPath } from "node:url";
const run = process.env.F13B_RUN ?? "final";
export default defineConfig({
  testDir: "../e2e",
  testMatch: "goals-renewal.spec.ts",
  workers: 1,
  timeout: 45000,
  outputDir: `../../test-results/f13b-${run}`,
  reporter: [
    ["list"],
    [
      "json",
      {
        outputFile: fileURLToPath(
          new URL(`../../test-results/f13b-${run}.json`, import.meta.url)
        ),
      },
    ],
  ],
  use: {
    baseURL: "http://127.0.0.1:8113",
    serviceWorkers: "block",
    reducedMotion: "reduce",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "npx vite --config tests/fixtures/goals/vite.config.ts",
    cwd: fileURLToPath(new URL("../..", import.meta.url)),
    url: "http://127.0.0.1:8113",
    reuseExistingServer: false,
    timeout: 120000,
  },
  projects: ["chromium", "webkit", "firefox"].map((name) => ({
    name,
    use: { browserName: name as "chromium" | "webkit" | "firefox" },
  })),
});
