import path from "node:path";
import base from "../catalog-search/vite.config";
const aliases = base.resolve?.alias;
if (!Array.isArray(aliases)) throw new Error("Expected aliases");
export default {
  ...base,
  root: __dirname,
  cacheDir: path.resolve(
    __dirname,
    "../../../node_modules/.vite/acquisition-scanner"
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
      {
        find: "@/hooks/useBarcodeScanner",
        replacement: path.resolve(
          __dirname,
          "../../../apps/client/src/hooks/useBarcodeScanner.ts"
        ),
      },
      {
        find: "@/services/scannerBookFlow",
        replacement: path.join(__dirname, "scanner.ts"),
      },
      {
        find: "@capacitor/barcode-scanner",
        replacement: path.join(__dirname, "barcode-plugin.ts"),
      },
      {
        find: "@zxing/library",
        replacement: path.join(__dirname, "web-driver.ts"),
      },
      ...aliases,
    ],
  },
  server: { ...base.server, port: 8109 },
};
