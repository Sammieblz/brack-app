import path from "node:path";
import base from "../social-feed/vite.config";
const aliases = base.resolve.alias;
export default {
  ...base,
  root: __dirname,
  publicDir: base.publicDir,
  cacheDir: path.resolve(
    __dirname,
    "../../../node_modules/.vite/post-conversations"
  ),
  resolve: {
    alias: [
      {
        find: "@capacitor/app-launcher",
        replacement: path.join(__dirname, "native.ts"),
      },
      {
        find: /^@\/services\/api$/,
        replacement: path.join(__dirname, "api.ts"),
      },
      ...[
        "@/services/api/readers",
        "@/services/api/clubs",
        "@/services/api/social",
      ].map((find) => ({ find, replacement: path.join(__dirname, "api.ts") })),
      ...aliases,
    ],
  },
  server: { ...base.server, port: 8118 },
};
