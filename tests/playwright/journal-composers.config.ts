import { defineConfig } from "@playwright/test";
import { fileURLToPath } from "node:url";
import base from "./reading-session.config";
const run = process.env.F13D1_RUN ?? "final";
export default defineConfig({
  ...base,
  testMatch: "journal-composers.spec.ts",
  outputDir: `../../test-results/f13d1-${run}`,
  reporter: [
    ["list"],
    [
      "json",
      {
        outputFile: fileURLToPath(
          new URL(`../../test-results/f13d1-${run}.json`, import.meta.url)
        ),
      },
    ],
  ],
  use: {
    ...base.use,
    baseURL: "http://127.0.0.1:8115",
    reducedMotion: "reduce",
  },
  webServer: {
    ...base.webServer,
    command: "npx vite --config tests/fixtures/writing/vite.config.ts",
    url: "http://127.0.0.1:8115",
  },
});
