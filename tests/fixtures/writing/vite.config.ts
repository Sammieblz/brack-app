import path from "node:path";
import base from "../reading-session/vite.config";
const aliases = base.resolve?.alias;
if (!Array.isArray(aliases)) throw Error("Expected fixture aliases");
export default {
  ...base,
  root: __dirname,
  cacheDir: path.resolve(
    __dirname,
    "../../../node_modules/.vite/journal-composers"
  ),
  resolve: {
    alias: [
      {
        find: /^@\/services\/api(?:\/.*)?$/,
        replacement: path.join(__dirname, "api.ts"),
      },
      ...["services/local", "utils/offlineOperation"].map((name) => ({
        find: `@/${name}`,
        replacement: path.join(__dirname, "api.ts"),
      })),
      ...aliases,
    ],
  },
  server: { ...base.server, port: 8115 },
};
