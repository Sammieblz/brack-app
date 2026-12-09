import path from "node:path";
import base from "../home/vite.config";
const aliases = base.resolve?.alias;
if (!Array.isArray(aliases)) throw new Error("Expected aliases");
export default {
  ...base,
  root: __dirname,
  cacheDir: path.resolve(
    __dirname,
    "../../../node_modules/.vite/history-renewal"
  ),
  resolve: {
    alias: [
      {
        find: /^@\/services\/api(?:\/.*)?$/,
        replacement: path.join(__dirname, "api.ts"),
      },
      ...["services/local", "services/connectivity"].map((name) => ({
        find: `@/${name}`,
        replacement: path.join(__dirname, "api.ts"),
      })),
      ...aliases,
    ],
  },
  server: { ...base.server, port: 8114 },
};
