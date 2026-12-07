import type { LoggerMessage } from "tesseract.js";
const pixel =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=";
type Mode = "resolve" | "defer" | "deny" | "cancel" | "error" | "empty";
let photoMode: Mode = "resolve",
  workerMode: Mode = "resolve",
  recognitionMode: Mode = "resolve";
const sources: Array<string | undefined> = [];
let photos = 0,
  workers = 0,
  recognitions = 0,
  terminations = 0;
let finishPhoto: ((value: { dataUrl: string }) => void) | null = null;
let finishWorker: ((value: ReturnType<typeof worker>) => void) | null = null;
let finishRead: ((value: { data: { text: string } }) => void) | null = null;
let logger: ((value: LoggerMessage) => void) | undefined;
const text = "THE LEFT HAND OF DARKNESS\nby Ursula K. Le Guin";
function worker() {
  return {
    recognize: async () => {
      recognitions++;
      if (recognitionMode === "defer")
        return new Promise<{ data: { text: string } }>((resolve) => {
          finishRead = resolve;
        });
      if (recognitionMode === "error") throw new Error("Recognition failed");
      return { data: { text: recognitionMode === "empty" ? "" : text } };
    },
    terminate: async () => {
      terminations++;
      return {};
    },
  };
}
export const Camera = {
  getPhoto: async (options?: { source?: string }) => {
    photos++;
    sources.push(options?.source);
    if (photoMode === "defer")
      return new Promise<{ dataUrl: string }>((resolve) => {
        finishPhoto = resolve;
      });
    if (photoMode === "deny") throw new Error("Camera permission denied");
    if (photoMode === "cancel") throw new Error("User cancelled photos app");
    if (photoMode === "empty") return {};
    return { dataUrl: pixel };
  },
};
export const CameraResultType = { DataUrl: "dataUrl" };
export const CameraSource = { Camera: "CAMERA", Photos: "PHOTOS" };
export async function createWorker(
  _language: unknown,
  _engine: unknown,
  options?: { logger?: (value: LoggerMessage) => void }
) {
  workers++;
  logger = options?.logger;
  if (workerMode === "error") throw new Error("Recognition engine unavailable");
  if (workerMode === "defer")
    return new Promise<ReturnType<typeof worker>>((resolve) => {
      finishWorker = resolve;
    });
  return worker();
}
export const cover = {
  configure: (
    photo: Mode = "resolve",
    engine: Mode = "resolve",
    read: Mode = "resolve"
  ) => {
    photoMode = photo;
    workerMode = engine;
    recognitionMode = read;
  },
  finishPhoto: () => {
    finishPhoto?.({ dataUrl: pixel });
    finishPhoto = null;
  },
  finishWorker: () => {
    finishWorker?.(worker());
    finishWorker = null;
  },
  finishRead: () => {
    finishRead?.({ data: { text } });
    finishRead = null;
  },
  progress: (value: number) =>
    logger?.({ status: "recognizing text", progress: value } as LoggerMessage),
  snapshot: () => ({
    photos,
    workers,
    recognitions,
    terminations,
    sources: [...sources],
  }),
};
