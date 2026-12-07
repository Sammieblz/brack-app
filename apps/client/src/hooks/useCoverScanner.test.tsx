import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const sdk = vi.hoisted(() => ({
  photo: vi.fn(),
  prepare: vi.fn(),
  make: vi.fn(),
  read: vi.fn(),
  terminate: vi.fn(),
  feedback: vi.fn(),
  logger: undefined as
    | undefined
    | ((event: { status: string; progress: number }) => void),
}));
vi.mock("@capacitor/core", () => ({
  Capacitor: { isNativePlatform: () => true },
}));
vi.mock("@capacitor/camera", () => ({
  Camera: { getPhoto: sdk.photo },
  CameraResultType: { DataUrl: "dataUrl" },
  CameraSource: { Camera: "CAMERA", Photos: "PHOTOS" },
}));
vi.mock("./useHapticFeedback", () => ({
  useHapticFeedback: () => ({ triggerHaptic: sdk.feedback }),
}));
vi.mock("tesseract.js", () => ({ createWorker: sdk.make }));
vi.mock("@/utils/ocrHelpers", async (original) => ({
  ...(await original<typeof import("@/utils/ocrHelpers")>()),
  preprocessImageForOCR: sdk.prepare,
}));
import { useCoverScanner } from "./useCoverScanner";
const text = "THE LEFT HAND OF DARKNESS\nby Ursula K. Le Guin";
const photo = { dataUrl: "data:image/png;base64,fixture" };
const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
};
const worker = () => ({ recognize: sdk.read, terminate: sdk.terminate });
beforeEach(() => {
  vi.resetAllMocks();
  sdk.logger = undefined;
  sdk.photo.mockResolvedValue(photo);
  sdk.prepare.mockResolvedValue("prepared-image");
  sdk.read.mockResolvedValue({ data: { text } });
  sdk.terminate.mockResolvedValue({});
  sdk.feedback.mockResolvedValue(undefined);
  sdk.make.mockImplementation(async (_language, _engine, options) => {
    sdk.logger = options.logger;
    return worker();
  });
});
afterEach(cleanup);
describe("owned cover recognition lifetime", () => {
  it("retains recognized text when worker termination reports a cleanup failure", async () => {
    sdk.terminate.mockRejectedValueOnce(new Error("Termination failed"));
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { result } = renderHook(() => useCoverScanner());
    await act(async () => {
      await result.current.startScan();
    });
    expect(result.current.scannedInfo?.title).toBe("THE LEFT HAND OF DARKNESS");
    expect(result.current.error).toBeNull();
    expect(sdk.terminate).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
  it("opens no photo window and starts no reader on mount", () => {
    renderHook(() => useCoverScanner());
    expect(sdk.photo).not.toHaveBeenCalled();
    expect(sdk.make).not.toHaveBeenCalled();
  });
  it("returns editable uncertain text and terminates the worker with one success feedback", async () => {
    const { result } = renderHook(() => useCoverScanner());
    let info;
    await act(async () => {
      info = await result.current.startScan();
    });
    expect(info).toMatchObject({
      title: "THE LEFT HAND OF DARKNESS",
      author: "Ursula K. Le Guin",
    });
    expect(sdk.read).toHaveBeenCalledExactlyOnceWith("prepared-image");
    expect(sdk.terminate).toHaveBeenCalledTimes(1);
    expect(sdk.feedback).toHaveBeenCalledExactlyOnceWith("success");
    expect(result.current.phase).toBe("idle");
    expect(result.current.progress).toBeNull();
  });
  it("serializes repeated intent while a photo window is outstanding", async () => {
    const pending = deferred<typeof photo>();
    sdk.photo.mockReturnValueOnce(pending.promise);
    const { result } = renderHook(() => useCoverScanner());
    let first!: ReturnType<typeof result.current.startScan>;
    act(() => {
      first = result.current.startScan();
    });
    await act(async () => {
      expect(await result.current.startScan()).toBeNull();
    });
    expect(sdk.photo).toHaveBeenCalledTimes(1);
    await act(async () => {
      pending.resolve(photo);
      await first;
    });
  });
  it("keeps the previous recognized result on canceled photo selection without extra feedback", async () => {
    const { result } = renderHook(() => useCoverScanner());
    await act(async () => {
      await result.current.startScan();
    });
    const previous = result.current.scannedInfo;
    sdk.photo.mockRejectedValueOnce(new Error("User cancelled photos app"));
    await act(async () => {
      await result.current.startScan();
    });
    expect(result.current.scannedInfo).toBe(previous);
    expect(result.current.photoUrl).toBe(photo.dataUrl);
    expect(result.current.error).toBeNull();
    expect(sdk.feedback).toHaveBeenCalledTimes(1);
  });
  it.each(["Camera permission denied", "No photo returned"])(
    "recovers from photo failure: %s",
    async (message) => {
      sdk.photo.mockRejectedValueOnce(new Error(message));
      const { result } = renderHook(() => useCoverScanner());
      await act(async () => {
        await result.current.startScan();
      });
      expect(result.current.error).toBeTruthy();
      expect(sdk.make).not.toHaveBeenCalled();
      expect(result.current.isScanning).toBe(false);
    }
  );
  it("reports missing photo data before creating an OCR worker", async () => {
    sdk.photo.mockResolvedValueOnce({});
    const { result } = renderHook(() => useCoverScanner());
    await act(async () => {
      await result.current.startScan();
    });
    expect(result.current.error).toContain("No photo");
    expect(sdk.make).not.toHaveBeenCalled();
  });
  it("does not start an OCR worker when stopped during preprocessing", async () => {
    const pending = deferred<string>();
    sdk.prepare.mockReturnValueOnce(pending.promise);
    const { result } = renderHook(() => useCoverScanner());
    act(() => {
      void result.current.startScan();
    });
    await waitFor(() => expect(sdk.prepare).toHaveBeenCalled());
    act(() => result.current.stopScan());
    await act(async () => {
      pending.resolve("late-image");
      await pending.promise;
    });
    expect(sdk.make).not.toHaveBeenCalled();
    expect(result.current.scannedInfo).toBeNull();
  });
  it("terminates a reader that becomes available after setup was canceled without stopping the next job", async () => {
    const pending = deferred<ReturnType<typeof worker>>();
    const oldTerminate = vi.fn().mockResolvedValue({});
    sdk.make.mockReturnValueOnce(pending.promise);
    const reading = deferred<{ data: { text: string } }>();
    sdk.read.mockReturnValueOnce(reading.promise);
    const { result } = renderHook(() => useCoverScanner());
    act(() => {
      void result.current.startScan();
    });
    await waitFor(() => expect(sdk.make).toHaveBeenCalledTimes(1));
    act(() => result.current.stopScan());
    act(() => {
      void result.current.startScan();
    });
    await waitFor(() => expect(sdk.read).toHaveBeenCalledTimes(1));
    await act(async () => {
      pending.resolve({ recognize: vi.fn(), terminate: oldTerminate });
      await pending.promise;
    });
    expect(oldTerminate).toHaveBeenCalledTimes(1);
    expect(result.current.isScanning).toBe(true);
    expect(sdk.terminate).not.toHaveBeenCalled();
    await act(async () => {
      reading.resolve({ data: { text } });
      await reading.promise;
    });
    expect(sdk.terminate).toHaveBeenCalledTimes(1);
  });
  it("stops an active worker and ignores late progress and recognition results", async () => {
    const pending = deferred<{ data: { text: string } }>();
    sdk.read.mockReturnValueOnce(pending.promise);
    const { result } = renderHook(() => useCoverScanner());
    act(() => {
      void result.current.startScan();
    });
    await waitFor(() => expect(sdk.read).toHaveBeenCalled());
    act(() => sdk.logger?.({ status: "recognizing text", progress: 0.42 }));
    expect(result.current.progress).toBe(42);
    act(() => result.current.stopScan());
    expect(sdk.terminate).toHaveBeenCalledTimes(1);
    await act(async () => {
      sdk.logger?.({ status: "recognizing text", progress: 0.99 });
      pending.resolve({ data: { text } });
      await pending.promise;
    });
    expect(result.current.progress).toBeNull();
    expect(result.current.scannedInfo).toBeNull();
    expect(sdk.feedback).not.toHaveBeenCalled();
  });
  it("terminates an active worker on owner unmount without applying its result", async () => {
    const pending = deferred<{ data: { text: string } }>();
    sdk.read.mockReturnValueOnce(pending.promise);
    const { result, unmount } = renderHook(() => useCoverScanner());
    act(() => {
      void result.current.startScan();
    });
    await waitFor(() => expect(sdk.read).toHaveBeenCalled());
    unmount();
    expect(sdk.terminate).toHaveBeenCalledTimes(1);
    await act(async () => {
      pending.resolve({ data: { text } });
      await pending.promise;
    });
    expect(sdk.feedback).not.toHaveBeenCalled();
  });
  it("does not reopen a photo window after remount until an old device request settles", async () => {
    const pending = deferred<typeof photo>();
    sdk.photo.mockReturnValueOnce(pending.promise);
    const first = renderHook(() => useCoverScanner());
    act(() => {
      void first.result.current.startScan();
    });
    first.unmount();
    const next = renderHook(() => useCoverScanner());
    await act(async () => {
      await next.result.current.startScan();
    });
    expect(sdk.photo).toHaveBeenCalledTimes(1);
    expect(next.result.current.error).toContain("existing photo window");
    await act(async () => {
      pending.resolve(photo);
      await pending.promise;
    });
    expect(sdk.prepare).not.toHaveBeenCalled();
    await act(async () => {
      await next.result.current.startScan();
    });
    expect(sdk.photo).toHaveBeenCalledTimes(2);
  });
  it.each(["preprocessing", "initialization", "recognition", "no text"])(
    "retains the prior review on %s failure and cleans every returned worker",
    async (failure) => {
      const { result } = renderHook(() => useCoverScanner());
      await act(async () => {
        await result.current.startScan();
      });
      const previous = result.current.scannedInfo;
      if (failure === "preprocessing")
        sdk.prepare.mockRejectedValueOnce(new Error("Preprocessing failed"));
      else if (failure === "initialization")
        sdk.make.mockRejectedValueOnce(new Error("Reader setup failed"));
      else if (failure === "recognition")
        sdk.read.mockRejectedValueOnce(new Error("Recognition failed"));
      else sdk.read.mockResolvedValueOnce({ data: { text: "" } });
      await act(async () => {
        await result.current.startScan();
      });
      expect(result.current.scannedInfo).toBe(previous);
      expect(result.current.error).toBeTruthy();
      expect(sdk.terminate).toHaveBeenCalledTimes(
        ["recognition", "no text"].includes(failure) ? 2 : 1
      );
      expect(sdk.feedback).toHaveBeenCalledTimes(1);
    }
  );
});
