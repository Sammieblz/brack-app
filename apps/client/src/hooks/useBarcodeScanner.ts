import {
  useState,
  useCallback,
  useEffect,
  useRef,
  type RefObject,
} from "react";
import { Capacitor } from "@capacitor/core";
import { useHapticFeedback } from "./useHapticFeedback";
import { extractIsbnFromScan } from "@/utils/isbn";
import { trackCoreEvent } from "@/services/telemetry";

type VideoInputDevice = { deviceId: string; label?: string };
type WebCodeReader = {
  reset: () => void;
  listVideoInputDevices: () => Promise<VideoInputDevice[]>;
  decodeFromStream: (
    stream: MediaStream,
    video: HTMLVideoElement,
    callback: (
      result: { getText: () => string } | undefined,
      error: unknown
    ) => void
  ) => Promise<void>;
};
type ScanRun = {
  closed: boolean;
  native: boolean;
  reader?: WebCodeReader;
  stream?: MediaStream;
  timeout?: number;
  resolve: (isbn: string | null) => void;
};
// The installed plugin has no programmatic close API. Never open another native overlay while one is outstanding.
let nativeScanPending = false;
export const getPreferredDeviceId = (devices: VideoInputDevice[]) =>
  devices.find((device) =>
    /back|rear|environment|world/i.test(device.label ?? "")
  )?.deviceId ?? null;
export const isScannerCancellation = (reason: unknown) =>
  /cancel(?:led|ed)?|user.*clos|scan.*dismiss/i.test(
    reason instanceof Error ? reason.message : String(reason)
  );

export const useBarcodeScanner = (
  options: { videoRef?: RefObject<HTMLVideoElement> } = {}
) => {
  const [isScanning, setIsScanning] = useState(false);
  const [scannedCode, setScannedCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const runRef = useRef<ScanRun | null>(null);
  const mounted = useRef(true);
  const { triggerHaptic } = useHapticFeedback();
  const nativeScanner = Capacitor.isNativePlatform();
  const finish = useCallback(
    (run: ScanRun, isbn: string | null, message?: string) => {
      if (run.closed) return;
      run.closed = true;
      if (run.timeout !== undefined) window.clearTimeout(run.timeout);
      try {
        run.reader?.reset();
      } catch (reason) {
        console.error("Scanner cleanup failed", reason);
      }
      run.stream?.getTracks().forEach((track) => track.stop());
      run.resolve(isbn);
      if (runRef.current === run) {
        runRef.current = null;
        if (mounted.current) {
          setIsScanning(false);
          setScannedCode(isbn);
          setError(message ?? null);
          try {
            if (isbn) {
              void triggerHaptic("success");
              trackCoreEvent("barcode_scan_succeeded", {
                scanner: run.native ? "native" : "web",
              });
            } else if (message) {
              void triggerHaptic("error");
              trackCoreEvent("barcode_scan_failed", {
                scanner: run.native ? "native" : "web",
                reason: message.slice(0, 120),
              });
            }
          } catch (reason) {
            console.error("Scanner feedback failed", reason);
          }
        }
      }
    },
    [triggerHaptic]
  );
  const stopScan = useCallback(() => {
    const run = runRef.current;
    if (run) finish(run, null);
  }, [finish]);
  const resetScan = useCallback(() => {
    stopScan();
    if (mounted.current) {
      setError(null);
      setScannedCode(null);
    }
  }, [stopScan]);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      stopScan();
    };
  }, [stopScan]);

  const startScan = useCallback((): Promise<string | null> => {
    if (runRef.current || !mounted.current) return Promise.resolve(null);
    if (nativeScanner && nativeScanPending) {
      setError(
        "Close the existing camera window before starting another scan."
      );
      return Promise.resolve(null);
    }
    setIsScanning(true);
    setError(null);
    setScannedCode(null);
    return new Promise((resolve) => {
      const run: ScanRun = { native: nativeScanner, closed: false, resolve };
      runRef.current = run;
      const active = () =>
        !run.closed && mounted.current && runRef.current === run;
      void (async () => {
        try {
          if (nativeScanner) {
            nativeScanPending = true;
            try {
              const plugin = await import("@capacitor/barcode-scanner");
              if (!active()) return;
              const result = await plugin.CapacitorBarcodeScanner.scanBarcode({
                hint: plugin.CapacitorBarcodeScannerTypeHint.ALL,
                scanInstructions:
                  "Align the ISBN barcode or book QR code inside the frame",
                scanButton: false,
                cameraDirection:
                  plugin.CapacitorBarcodeScannerCameraDirection.BACK,
                scanOrientation:
                  plugin.CapacitorBarcodeScannerScanOrientation.ADAPTIVE,
                android: {
                  scanningLibrary:
                    plugin.CapacitorBarcodeScannerAndroidScanningLibrary.MLKIT,
                },
              });
              if (!active()) return;
              if (!result.ScanResult) {
                finish(run, null);
                return;
              }
              const isbn = extractIsbnFromScan(result.ScanResult);
              finish(
                run,
                isbn,
                isbn
                  ? undefined
                  : "This code does not contain a valid ISBN. Try the book barcode or enter it manually."
              );
            } finally {
              nativeScanPending = false;
            }
            return;
          }
          if (!navigator.mediaDevices?.getUserMedia)
            throw new Error(
              "Camera access is not available in this browser. Enter the ISBN manually."
            );
          if (
            !window.isSecureContext &&
            window.location.hostname !== "localhost"
          )
            throw new Error(
              "Camera scanning requires HTTPS or localhost. Enter the ISBN manually."
            );
          const video = options.videoRef?.current;
          if (!video)
            throw new Error(
              "The camera preview is unavailable. Try again or enter the ISBN manually."
            );
          const { BrowserMultiFormatReader, NotFoundException } = await import(
            "@zxing/library"
          );
          if (!active()) return;
          const reader = new BrowserMultiFormatReader() as WebCodeReader;
          run.reader = reader;
          const devices = await reader.listVideoInputDevices().catch(() => []);
          if (!active()) return;
          const deviceId = getPreferredDeviceId(devices);
          const stream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: deviceId
              ? { deviceId: { exact: deviceId } }
              : { facingMode: { ideal: "environment" } },
          });
          // Permission prompts cannot be aborted. Release a late grant without attaching it to a preview.
          if (!active()) {
            stream.getTracks().forEach((track) => track.stop());
            return;
          }
          run.stream = stream;
          video.muted = true;
          video.autoplay = true;
          video.playsInline = true;
          run.timeout = window.setTimeout(
            () =>
              finish(
                run,
                null,
                "No ISBN was found within 45 seconds. Try better lighting or enter it manually."
              ),
            45_000
          );
          await reader.decodeFromStream(stream, video, (result, failure) => {
            if (!active()) return;
            if (result) {
              const isbn = extractIsbnFromScan(result.getText());
              finish(
                run,
                isbn,
                isbn
                  ? undefined
                  : "This code does not contain a valid ISBN. Try the book barcode or enter it manually."
              );
            } else if (failure && !(failure instanceof NotFoundException))
              finish(
                run,
                null,
                failure instanceof Error
                  ? failure.message
                  : "Camera scanning failed. Try again or enter the ISBN manually."
              );
          });
        } catch (reason) {
          if (!active()) return;
          const message = isScannerCancellation(reason)
            ? undefined
            : /permission|notallowed|denied/i.test(
                reason instanceof Error
                  ? `${reason.name} ${reason.message}`
                  : String(reason)
              )
            ? "Camera access was denied. Allow it in device or browser settings, try again, or enter the ISBN manually."
            : reason instanceof Error
            ? reason.message
            : "Camera scanning failed. Try again or enter the ISBN manually.";
          finish(run, null, message);
        }
      })();
    });
  }, [finish, nativeScanner, options.videoRef]);
  return {
    isScanning,
    scannedCode,
    error,
    nativeScanner,
    startScan,
    stopScan,
    resetScan,
  };
};
