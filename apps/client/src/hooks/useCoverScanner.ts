import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CameraResultType, CameraSource } from "@capacitor/camera";
import { Capacitor } from "@capacitor/core";
import type { Worker } from "tesseract.js";
import { useHapticFeedback } from "./useHapticFeedback";
import {
  preprocessImageForOCR,
  parseBookCoverText,
  type ExtractedBookInfo,
} from "@/utils/ocrHelpers";

export type CoverScanPhase =
  | "idle"
  | "choosing"
  | "preparing"
  | "starting"
  | "recognizing";
type CoverJob = {
  closed: boolean;
  worker?: Worker;
  resolve: (info: ExtractedBookInfo | null) => void;
};
let photoRequestPending = false;
async function releaseWorker(job: CoverJob) {
  const worker = job.worker;
  job.worker = undefined;
  if (worker) {
    try {
      await worker.terminate();
    } catch (reason) {
      console.error("Cover reader cleanup failed", reason);
    }
  }
}
const messageOf = (reason: unknown) =>
  reason instanceof Error
    ? reason.message
    : reason && typeof reason === "object" && "message" in reason
    ? String(reason.message)
    : String(reason);
export const useCoverScanner = () => {
  const [phase, setPhase] = useState<CoverScanPhase>("idle");
  const [scannedInfo, setScannedInfo] = useState<ExtractedBookInfo | null>(
    null
  );
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const mounted = useRef(true);
  const jobRef = useRef<CoverJob | null>(null);
  const { triggerHaptic } = useHapticFeedback();
  const nativeCamera = Capacitor.isNativePlatform();
  const finish = useCallback(
    (
      job: CoverJob,
      info: ExtractedBookInfo | null,
      image?: string,
      failure?: string
    ) => {
      if (job.closed) return;
      job.closed = true;
      void releaseWorker(job);
      job.resolve(info);
      if (jobRef.current === job) {
        jobRef.current = null;
        if (mounted.current) {
          setPhase("idle");
          setProgress(null);
          setError(failure ?? null);
          if (info) {
            setScannedInfo(info);
            setPhotoUrl(image ?? null);
            void triggerHaptic("success");
          }
        }
      }
    },
    [triggerHaptic]
  );
  const stopScan = useCallback(() => {
    const job = jobRef.current;
    if (job) finish(job, null);
  }, [finish]);
  const resetScan = useCallback(() => {
    stopScan();
    if (mounted.current) {
      setScannedInfo(null);
      setPhotoUrl(null);
      setError(null);
      setProgress(null);
    }
  }, [stopScan]);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      stopScan();
    };
  }, [stopScan]);
  const startScan = useCallback((): Promise<ExtractedBookInfo | null> => {
    if (jobRef.current || !mounted.current) return Promise.resolve(null);
    if (photoRequestPending) {
      setError(
        "Close the existing photo window before choosing another cover."
      );
      return Promise.resolve(null);
    }
    setPhase("choosing");
    setError(null);
    setProgress(null);
    return new Promise((resolve) => {
      const job: CoverJob = { closed: false, resolve };
      jobRef.current = job;
      const active = () =>
        !job.closed && mounted.current && jobRef.current === job;
      void (async () => {
        try {
          photoRequestPending = true;
          let image;
          try {
            image = await Camera.getPhoto({
              quality: 90,
              allowEditing: false,
              resultType: CameraResultType.DataUrl,
              source: nativeCamera ? CameraSource.Camera : CameraSource.Photos,
            });
          } finally {
            photoRequestPending = false;
          }
          if (!active()) return;
          if (!image.dataUrl)
            throw new Error(
              "No photo was returned. Choose another image or enter the book manually."
            );
          setPhase("preparing");
          const prepared = await preprocessImageForOCR(image.dataUrl);
          if (!active()) return;
          setPhase("starting");
          const { createWorker } = await import("tesseract.js");
          if (!active()) return;
          const worker = await createWorker("eng", 1, {
            logger: (event) => {
              if (active() && event.status === "recognizing text") {
                setPhase("recognizing");
                setProgress(
                  Number.isFinite(event.progress)
                    ? Math.round(Math.max(0, Math.min(1, event.progress)) * 100)
                    : null
                );
              }
            },
          });
          job.worker = worker;
          if (!active()) {
            await releaseWorker(job);
            return;
          }
          setPhase("recognizing");
          const { data } = await worker.recognize(prepared);
          if (!active()) return;
          const info = parseBookCoverText(data.text);
          if (!info.title.trim())
            throw new Error(
              "No usable title was recognized. Try a clearer photo or enter the book manually."
            );
          finish(job, info, image.dataUrl);
        } catch (reason) {
          if (!active()) return;
          const message = messageOf(reason);
          finish(
            job,
            null,
            undefined,
            /cancel(?:led|ed)?|no image picked/i.test(message)
              ? undefined
              : /permission|denied|notallowed/i.test(message)
              ? "Photo access was denied. Check device or browser permissions, choose again, or enter the book manually."
              : message ||
                "This cover could not be read. Choose another photo or enter the book manually."
          );
        }
      })();
    });
  }, [finish, nativeCamera]);
  return {
    isScanning: phase !== "idle",
    phase,
    scannedInfo,
    photoUrl,
    error,
    progress,
    nativeCamera,
    startScan,
    stopScan,
    resetScan,
  };
};
