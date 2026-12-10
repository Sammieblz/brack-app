import { defineConfig } from "@playwright/test";
import { fileURLToPath } from "node:url";
import history from "./history-renewal.config";
import shell from "./adaptive-shell.config";
const run = process.env.CR10C_RUN ?? "final";
const servers = [history.webServer, shell.webServer].flatMap((server) =>
  server ? (Array.isArray(server) ? server : [server]) : []
);
export default defineConfig({
  ...history,
  testMatch: "reading-space.spec.ts",
  outputDir: `../../test-results/cr10c-${run}`,
  reporter: [
    ["list"],
    [
      "json",
      {
        outputFile: fileURLToPath(
          new URL(`../../test-results/cr10c-${run}.json`, import.meta.url)
        ),
      },
    ],
  ],
  webServer: servers,
});
