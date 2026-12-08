import path from "node:path";
import base from "../home/vite.config";
const aliases = base.resolve?.alias;
if (!Array.isArray(aliases)) throw new Error("Expected aliases");
export default {
  ...base,
  root: __dirname,
  cacheDir: path.resolve(
    __dirname,
    "../../../node_modules/.vite/goals-renewal"
  ),
  resolve: {
    alias: [
      {
        find: "@/hooks/useGoals",
        replacement: path.resolve(
          __dirname,
          "../../../apps/client/src/hooks/useGoals.ts"
        ),
      },
      {
        find: "@/services/goalProgress",
        replacement: path.join(__dirname, "api.ts"),
      },
      {
        find: /^@\/services\/api(?:\/.*)?$/,
        replacement: path.join(__dirname, "api.ts"),
      },
      ...aliases,
    ],
  },
  server: { ...base.server, port: 8113 },
};
