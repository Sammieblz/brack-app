let mode: "resolve" | "defer" | "deny" = "resolve";
let requests = 0,
  stops = 0,
  decodes = 0,
  resets = 0;
const grants: Array<(stream: MediaStream) => void> = [];
let callback:
  | ((result: { getText: () => string } | undefined, error: unknown) => void)
  | null = null;
function stream() {
  // The controlled decoder does not consume real media; WebKit CI may have no MediaStream constructor.
  return {
    getTracks: () => [
      {
        stop: () => {
          stops++;
        },
      },
    ],
  } as unknown as MediaStream;
}
export function installMedia() {
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: {
      getUserMedia: async () => {
        requests++;
        if (mode === "deny")
          throw new DOMException("Permission denied", "NotAllowedError");
        if (mode === "defer")
          return new Promise<MediaStream>((resolve) => grants.push(resolve));
        return stream();
      },
    },
  });
}
export const webCamera = {
  configure: (next: typeof mode) => {
    mode = next;
  },
  grant: (index: number) => {
    grants[index]?.(stream());
  },
  decode: (value = "9780140328721") =>
    callback?.({ getText: () => value }, undefined),
  snapshot: () => ({ requests, stops, decodes, resets }),
};
export class NotFoundException extends Error {}
export class BrowserMultiFormatReader {
  private video: HTMLVideoElement | null = null;
  listVideoInputDevices = async () => [
    { deviceId: "rear", label: "Back camera" },
  ];
  reset = () => {
    resets++;
    if (this.video) {
      delete this.video.dataset.fixtureStream;
      this.video = null;
    }
  };
  decodeFromStream = async (
    _stream: MediaStream,
    video: HTMLVideoElement,
    next: typeof callback
  ) => {
    decodes++;
    this.video = video;
    video.dataset.fixtureStream = "attached";
    callback = next;
  };
}
