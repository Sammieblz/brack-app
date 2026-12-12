import path from "node:path";
import base from "../social-destinations/vite.config";
const aliases = base.resolve?.alias;
if (!Array.isArray(aliases)) throw Error("Expected aliases");
export default {
  ...base,
  root: __dirname,
  cacheDir: path.resolve(
    __dirname,
    "../../../node_modules/.vite/social-feed-renewal"
  ),
  resolve: {
    alias: [
      {
        find: /^@\/services\/api$/,
        replacement: path.join(__dirname, "api.ts"),
      },
      ...[
        "@/services/api/readers",
        "@/services/api/clubs",
        "@/services/api/social",
      ].map((find) => ({ find, replacement: path.join(__dirname, "api.ts") })),
      { find: "@/hooks/useAuth", replacement: path.join(__dirname, "data.ts") },
      ...aliases,
    ],
  },
  server: { ...base.server, port: 8117 },
};
