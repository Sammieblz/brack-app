import { defineConfig } from "@playwright/test";
import { fileURLToPath } from "node:url";
import base from "./journal-composers.config";
const run = process.env.F13D2_RUN ?? "final";
export default defineConfig({
  ...base,
  testMatch: "book-notebook.spec.ts",
  outputDir: `../../test-results/f13d2-${run}`,
  reporter: [
    ["list"],
    [
      "json",
      {
        outputFile: fileURLToPath(
          new URL(`../../test-results/f13d2-${run}.json`, import.meta.url)
        ),
      },
    ],
  ],
  use: { ...base.use, baseURL: "http://127.0.0.1:8116" },
  webServer: {
    ...base.webServer,
    command: "npx vite --config tests/fixtures/notebook/vite.config.ts",
    url: "http://127.0.0.1:8116",
  },
});
