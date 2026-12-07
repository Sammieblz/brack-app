import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const sdk = vi.hoisted(() => ({
  native: false,
  scan: vi.fn(),
  list: vi.fn(),
  decode: vi.fn(),
  reset: vi.fn(),
  haptic: vi.fn(),
  event: vi.fn(),
}));
vi.mock("@capacitor/core", () => ({
  Capacitor: { isNativePlatform: () => sdk.native },
}));
vi.mock("./useHapticFeedback", () => ({
  useHapticFeedback: () => ({ triggerHaptic: sdk.haptic }),
}));
vi.mock("@/services/telemetry", () => ({ trackCoreEvent: sdk.event }));
vi.mock("@capacitor/barcode-scanner", () => ({
  CapacitorBarcodeScanner: { scanBarcode: sdk.scan },
  CapacitorBarcodeScannerTypeHint: { ALL: 17 },
  CapacitorBarcodeScannerCameraDirection: { BACK: 1 },
  CapacitorBarcodeScannerScanOrientation: { ADAPTIVE: 3 },
  CapacitorBarcodeScannerAndroidScanningLibrary: { MLKIT: "mlkit" },
}));
vi.mock("@zxing/library", () => ({
  NotFoundException: class extends Error {},
  BrowserMultiFormatReader: class {
    listVideoInputDevices = sdk.list;
    decodeFromStream = sdk.decode;
    reset = sdk.reset;
  },
}));
import { useBarcodeScanner } from "./useBarcodeScanner";
const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
};
const stream = () => {
  const stop = vi.fn();
  return {
    value: { getTracks: () => [{ stop }] } as unknown as MediaStream,
    stop,
  };
};
beforeEach(() => {
  vi.clearAllMocks();
  sdk.native = false;
  sdk.scan.mockResolvedValue({ ScanResult: "9780140328721" });
  sdk.list.mockResolvedValue([]);
  sdk.decode.mockResolvedValue(undefined);
  sdk.reset.mockImplementation(() => undefined);
  sdk.haptic.mockResolvedValue(undefined);
  sdk.event.mockImplementation(() => undefined);
  Object.defineProperty(window, "isSecureContext", {
    configurable: true,
    value: true,
  });
});
afterEach(cleanup);
describe("barcode task lifetime", () => {
  it("does not request camera access during mount", () => {
    sdk.native = true;
    renderHook(() => useBarcodeScanner());
    expect(sdk.scan).not.toHaveBeenCalled();
  });
  it("emits one success feedback for a valid native scan and no toast-owned duplicate", async () => {
    sdk.native = true;
    const { result } = renderHook(() => useBarcodeScanner());
    let value: string | null = null;
    await act(async () => {
      value = await result.current.startScan();
    });
    expect(value).toBe("9780140328721");
    expect(sdk.haptic).toHaveBeenCalledExactlyOnceWith("success");
    expect(sdk.event).toHaveBeenCalledTimes(1);
  });
  it("treats native cancellation as an idle result without error feedback", async () => {
    sdk.native = true;
    sdk.scan.mockRejectedValueOnce(new Error("User cancelled scanning"));
    const { result } = renderHook(() => useBarcodeScanner());
    await act(async () => {
      await result.current.startScan();
    });
    expect(result.current.error).toBeNull();
    expect(result.current.isScanning).toBe(false);
    expect(sdk.haptic).not.toHaveBeenCalled();
  });
  it("keeps native overlay exclusion after unmount until the outstanding device call closes", async () => {
    sdk.native = true;
    const pending = deferred<{ ScanResult: string }>();
    sdk.scan.mockReturnValueOnce(pending.promise);
    const first = renderHook(() => useBarcodeScanner());
    act(() => {
      void first.result.current.startScan();
    });
    await waitFor(() => expect(sdk.scan).toHaveBeenCalledTimes(1));
    first.unmount();
    const next = renderHook(() => useBarcodeScanner());
    await act(async () => {
      await next.result.current.startScan();
    });
    expect(next.result.current.error).toContain("existing camera window");
    expect(sdk.scan).toHaveBeenCalledTimes(1);
    await act(async () => {
      pending.resolve({ ScanResult: "9780140328721" });
      await pending.promise;
    });
    expect(sdk.haptic).not.toHaveBeenCalled();
    await act(async () => {
      await next.result.current.startScan();
    });
    expect(sdk.scan).toHaveBeenCalledTimes(2);
    expect(next.result.current.scannedCode).toBe("9780140328721");
  });
  it("releases a late browser permission grant after unmount without attaching a decoder", async () => {
    const grant = deferred<MediaStream>();
    const media = stream();
    const getUserMedia = vi.fn(() => grant.promise);
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia },
    });
    const { result, unmount } = renderHook(() =>
      useBarcodeScanner({
        videoRef: { current: document.createElement("video") },
      })
    );
    act(() => {
      void result.current.startScan();
    });
    await waitFor(() => expect(getUserMedia).toHaveBeenCalledTimes(1));
    unmount();
    await act(async () => {
      grant.resolve(media.value);
      await grant.promise;
    });
    expect(media.stop).toHaveBeenCalledTimes(1);
    expect(sdk.decode).not.toHaveBeenCalled();
    expect(sdk.haptic).not.toHaveBeenCalled();
  });
  it("cancels before device discovery resolves without starting a permission request", async () => {
    const devices = deferred<[]>();
    sdk.list.mockReturnValueOnce(devices.promise);
    const getUserMedia = vi.fn();
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia },
    });
    const { result } = renderHook(() =>
      useBarcodeScanner({
        videoRef: { current: document.createElement("video") },
      })
    );
    act(() => {
      void result.current.startScan();
    });
    await waitFor(() => expect(sdk.list).toHaveBeenCalled());
    act(() => result.current.stopScan());
    await act(async () => {
      devices.resolve([]);
      await devices.promise;
    });
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(result.current.isScanning).toBe(false);
  });
  it("a reader cleanup failure cannot prevent stream release or the scan result", async () => {
    const media = stream();
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia: vi.fn().mockResolvedValue(media.value) },
    });
    const { result } = renderHook(() =>
      useBarcodeScanner({
        videoRef: { current: document.createElement("video") },
      })
    );
    let pending!: Promise<string | null>;
    act(() => {
      pending = result.current.startScan();
    });
    await waitFor(() => expect(sdk.decode).toHaveBeenCalled());
    sdk.reset.mockImplementationOnce(() => {
      throw new Error("Decoder cleanup failed");
    });
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    await act(async () => {
      sdk.decode.mock.calls[0][2](
        { getText: () => "9780140328721" },
        undefined
      );
      await pending;
    });
    expect(await pending).toBe("9780140328721");
    expect(media.stop).toHaveBeenCalledTimes(1);
    log.mockRestore();
  });
});
