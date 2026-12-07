import { defineConfig } from "@playwright/test";
import { fileURLToPath } from "node:url";
import base from "./adaptive-shell.config";
const run = process.env.CR10A_RUN ?? "final";
export default defineConfig({
  ...base,
  testMatch: "scroll-return.spec.ts",
  outputDir: `../../test-results/cr10a-${run}`,
  reporter: [
    ["list"],
    [
      "json",
      {
        outputFile: fileURLToPath(
          new URL(`../../test-results/cr10a-${run}.json`, import.meta.url)
        ),
      },
    ],
  ],
  use: { ...base.use, reducedMotion: "reduce" },
});
