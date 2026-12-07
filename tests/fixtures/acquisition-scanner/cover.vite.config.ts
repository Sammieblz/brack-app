import path from "node:path";
import base from "./vite.config";
const aliases = base.resolve.alias;
export default {
  ...base,
  cacheDir: path.resolve(
    __dirname,
    "../../../node_modules/.vite/acquisition-cover"
  ),
  resolve: {
    alias: [
      {
        find: "@capacitor/camera",
        replacement: path.join(__dirname, "cover-plugin.ts"),
      },
      {
        find: "tesseract.js",
        replacement: path.join(__dirname, "cover-plugin.ts"),
      },
      ...aliases,
    ],
  },
  server: { ...base.server, port: 8110 },
};
