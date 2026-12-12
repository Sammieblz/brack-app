import { defineConfig } from "@playwright/test";
import { fileURLToPath } from "node:url";
import base from "./social-destinations.config";
const run = process.env.F14A_RUN ?? "final";
export default defineConfig({
  ...base,
  testMatch: "social-feed.spec.ts",
  timeout: 60_000,
  outputDir: `../../test-results/f14a-${run}`,
  reporter: [
    ["list"],
    [
      "json",
      {
        outputFile: fileURLToPath(
          new URL(`../../test-results/f14a-${run}.json`, import.meta.url)
        ),
      },
    ],
  ],
  use: { ...base.use, baseURL: "http://127.0.0.1:8117" },
  webServer: {
    ...base.webServer,
    command: "npx vite --config tests/fixtures/social-feed/vite.config.ts",
    url: "http://127.0.0.1:8117",
  },
});
