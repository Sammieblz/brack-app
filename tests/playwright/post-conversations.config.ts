import { defineConfig } from "@playwright/test";
import { fileURLToPath } from "node:url";
import base from "./social-feed.config";
const run = process.env.F14B_RUN ?? "final";
export default defineConfig({
  ...base,
  testMatch: "post-conversations.spec.ts",
  outputDir: `../../test-results/f14b-${run}`,
  reporter: [
    ["list"],
    [
      "json",
      {
        outputFile: fileURLToPath(
          new URL(`../../test-results/f14b-${run}.json`, import.meta.url)
        ),
      },
    ],
  ],
  use: { ...base.use, baseURL: "http://127.0.0.1:8118" },
  webServer: {
    ...base.webServer,
    command:
      "npx vite --config tests/fixtures/post-conversations/vite.config.ts",
    url: "http://127.0.0.1:8118",
  },
});
