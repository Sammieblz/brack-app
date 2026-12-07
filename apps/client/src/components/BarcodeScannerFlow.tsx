import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Camera, Book as BookIcon } from "iconoir-react";
import { useBarcodeScanner } from "@/hooks/useBarcodeScanner";
import { useHapticFeedback } from "@/hooks/useHapticFeedback";
import { useAuth } from "@/hooks/useAuth";
import { useAppBackGuard } from "@/hooks/useAppBackGuard";
import {
  addScannedBookToLibrary,
  resolveScannedBook,
  ScannedBookNoMatchError,
  ScannerConnectivityError,
  type BarcodeAddState,
  type ScannedBookAddResult,
  type ScannedBookMatch,
} from "@/services/scannerBookFlow";
import "@/components/acquisition/catalog-search.css";
import "@/components/acquisition/manual-entry.css";
import "@/components/acquisition/scanner.css";

interface BarcodeScannerFlowProps {
  className?: string;
  onManualEntry?: (isbn?: string | null) => void;
  onEditDetails?: (match: ScannedBookMatch) => void;
  onViewBook?: (bookId: string) => void;
  onGoToLibrary?: () => void;
}
export function BarcodeScannerFlow(props: BarcodeScannerFlowProps) {
  const { user, loading } = useAuth();
  if (loading || !user)
    return (
      <div role="status">
        {loading ? (
          "Loading your scanner..."
        ) : (
          <>
            Sign in to add a scanned book. <Link to="/auth">Sign in</Link>
          </>
        )}
      </div>
    );
  return <OwnedBarcodeFlow key={user.id} {...props} owner={user.id} />;
}
function OwnedBarcodeFlow({
  className,
  onManualEntry,
  onEditDetails,
  onViewBook,
  onGoToLibrary,
  owner,
}: BarcodeScannerFlowProps & { owner: string }) {
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement>(null);
  const startRef = useRef<HTMLButtonElement>(null);
  const { isScanning, error, nativeScanner, startScan, stopScan, resetScan } =
    useBarcodeScanner({ videoRef });
  const { triggerHaptic } = useHapticFeedback();
  const [stage, setStage] = useState<BarcodeAddState>("idle");
  const [isbn, setIsbn] = useState("");
  const [match, setMatch] = useState<ScannedBookMatch | null>(null);
  const [result, setResult] = useState<ScannedBookAddResult | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [manualOpen, setManualOpen] = useState(false);
  const epoch = useRef(0);
  const lock = useRef(false);
  const previousStage = useRef(stage);
  useLayoutEffect(() => {
    const generation = ++epoch.current;
    return () => {
      epoch.current = generation + 1;
    };
  }, []);
  const adding = stage === "adding";
  const finding = stage === "finding";
  const scanning = stage === "scanning" || isScanning;
  useAppBackGuard(adding || (scanning && nativeScanner), () => false);
  useEffect(() => {
    if (
      previousStage.current !== "idle" &&
      stage === "idle" &&
      document.activeElement === document.body
    )
      startRef.current?.focus();
    previousStage.current = stage;
  }, [stage]);
  const lookup = async (value: string, generation: number) => {
    setIsbn(value);
    setFailure(null);
    setMatch(null);
    setResult(null);
    setStage("finding");
    try {
      const found = await resolveScannedBook(value);
      if (epoch.current !== generation) return;
      setMatch(found);
      setIsbn(found.isbn);
      setStage("preview");
    } catch (reason) {
      if (epoch.current !== generation) return;
      setStage(
        reason instanceof ScannerConnectivityError
          ? "offline"
          : reason instanceof ScannedBookNoMatchError
          ? "no_match"
          : "error"
      );
      setFailure(
        reason instanceof Error
          ? reason.message
          : "This edition could not be found. Try again or enter its details manually."
      );
    } finally {
      if (epoch.current === generation) lock.current = false;
    }
  };
  const scan = async () => {
    if (lock.current) return;
    lock.current = true;
    const generation = ++epoch.current;
    setFailure(null);
    setMatch(null);
    setResult(null);
    setStage("scanning");
    const value = await startScan();
    if (epoch.current !== generation) return;
    if (value) await lookup(value, generation);
    else {
      lock.current = false;
      setStage("idle");
    }
  };
  const cancelLookup = () => {
    ++epoch.current;
    lock.current = false;
    setStage("idle");
    setFailure(null);
  };
  const reset = () => {
    if (adding) return;
    ++epoch.current;
    lock.current = false;
    resetScan();
    setStage("idle");
    setMatch(null);
    setResult(null);
    setFailure(null);
  };
  const manual = () => {
    if (adding || (scanning && nativeScanner)) return;
    ++epoch.current;
    lock.current = false;
    stopScan();
    if (onManualEntry) onManualEntry(isbn);
    else
      navigate(
        `/add-book?method=manual${
          isbn ? `&isbn=${encodeURIComponent(isbn)}` : ""
        }`
      );
  };
  const add = async () => {
    if (lock.current || !match) return;
    lock.current = true;
    const generation = ++epoch.current;
    const active = () => epoch.current === generation;
    setStage("adding");
    setFailure(null);
    try {
      const saved = await addScannedBookToLibrary(match, {
        expectedUserId: owner,
        isCurrent: active,
      });
      if (!active()) return;
      setResult(saved);
      setStage(saved.status === "duplicate" ? "duplicate" : "success");
      if (saved.status !== "duplicate") void triggerHaptic("success");
    } catch (reason) {
      if (!active()) return;
      setStage(
        reason instanceof ScannerConnectivityError ? "offline" : "error"
      );
      setFailure(
        reason instanceof Error
          ? reason.message
          : "This book could not be added. Try again."
      );
    } finally {
      if (active()) lock.current = false;
    }
  };
  const viewId = result?.book?.id ?? result?.bookId;
  const complete = stage === "success" || stage === "duplicate";
  const primary = (label: string, onClick: () => void, disabled = false) => (
    <button
      type="button"
      className="catalog-button catalog-button--primary"
      onClick={onClick}
      disabled={disabled}
    >
      {label}
    </button>
  );
  return (
    <section
      className={`barcode-task ${className ?? ""}`}
      aria-label="ISBN scanner"
    >
      <div className="barcode-camera" hidden={!scanning || nativeScanner}>
        <video
          ref={videoRef}
          muted
          playsInline
          autoPlay
          aria-label="Live camera barcode scanner preview"
        />
        {scanning && !nativeScanner && (
          <div className="barcode-camera__frame" aria-hidden="true" />
        )}
      </div>
      <div className="barcode-status" role="status" aria-live="polite">
        {scanning ? (
          <>
            <h3>
              {nativeScanner
                ? "Camera open on your device"
                : "Align the ISBN barcode"}
            </h3>
            <p>
              {nativeScanner
                ? "Use the camera window’s close or Back control to leave scanning."
                : "Hold the barcode inside the frame. You can stop and enter the ISBN instead."}
            </p>
          </>
        ) : finding ? (
          <>
            <h3>Finding this edition...</h3>
            <p>
              Checking for an exact ISBN match. You can stop waiting and enter
              the book manually.
            </p>
          </>
        ) : adding ? (
          <>
            <h3>Adding this edition...</h3>
            <p>
              Waiting for the book service. Keep this page open until the result
              is confirmed.
            </p>
          </>
        ) : complete ? (
          <>
            <h3>
              {stage === "duplicate"
                ? "Already in your Library"
                : result?.status === "restored"
                ? "Book restored"
                : "Added to Library"}
            </h3>
            <p>
              {stage === "duplicate"
                ? "The existing book is ready to view. It was not added again."
                : "This edition is ready in your To Read shelf."}
            </p>
          </>
        ) : match && stage === "preview" ? (
          <>
            <h3>Review the exact edition</h3>
            <p>
              {match.stale
                ? "Saved metadata may be out of date. Review it before adding."
                : match.cached
                ? "Found in saved metadata. Review it before adding."
                : "Check these details before adding this book."}
            </p>
          </>
        ) : (
          <>
            <Camera aria-hidden="true" />
            <h3>
              {failure || error
                ? "Try another way to find it"
                : "Find the edition in your hands"}
            </h3>
            <p>
              Scan its ISBN barcode, or type the ISBN below. Camera access
              starts only when you choose Scan barcode.
            </p>
          </>
        )}
      </div>
      {(failure || error) && !scanning && (
        <p role="alert" className="acquisition-error">
          {failure || error}
        </p>
      )}
      {isbn && !scanning && <p className="barcode-isbn">ISBN {isbn}</p>}
      {match && !finding && !complete && (
        <article className="barcode-edition" aria-label={match.book.title}>
          <div className="barcode-edition__identity">
            {match.book.cover_url ? (
              <img src={match.book.cover_url} alt="" />
            ) : (
              <BookIcon aria-hidden="true" />
            )}
            <div>
              <h4>{match.book.title}</h4>
              <p>{match.book.author || "Unknown author"}</p>
              <p>
                {match.book.pages
                  ? `${match.book.pages} pages`
                  : "Page count unknown"}
              </p>
            </div>
          </div>
          <details>
            <summary>About this edition</summary>
            <p>
              {(
                match.provider ||
                match.book.source_provider ||
                "Book provider"
              ).replace(/_/g, " ")}
            </p>
            <p>{match.book.genre || "Genre unknown"}</p>
            {match.book.description && <p>{match.book.description}</p>}
          </details>
        </article>
      )}
      <div className="barcode-actions">
        {scanning ? (
          !nativeScanner && (
            <button
              type="button"
              className="catalog-button"
              onClick={() => {
                ++epoch.current;
                lock.current = false;
                stopScan();
                setStage("idle");
              }}
            >
              Stop camera
            </button>
          )
        ) : finding ? (
          <button
            type="button"
            className="catalog-button"
            onClick={cancelLookup}
          >
            Cancel lookup
          </button>
        ) : adding ? (
          <button type="button" className="catalog-button" disabled>
            Adding to Library...
          </button>
        ) : complete ? (
          <>
            {primary(
              "View book",
              () => {
                if (viewId) {
                  if (onViewBook) onViewBook(viewId);
                  else navigate(`/book/${viewId}`);
                }
              },
              !viewId
            )}
            <button
              type="button"
              className="catalog-button"
              onClick={() =>
                onGoToLibrary ? onGoToLibrary() : navigate("/my-books")
              }
            >
              Go to Library
            </button>
            <button type="button" className="catalog-button" onClick={reset}>
              Scan another
            </button>
          </>
        ) : match ? (
          <>
            {primary("Add to Library", () => void add())}
            <button
              type="button"
              className="catalog-button"
              onClick={() => {
                if (onEditDetails) onEditDetails(match);
                else
                  navigate("/add-book", {
                    state: { scannedBook: match.book, scanSource: "barcode" },
                  });
              }}
            >
              Review details
            </button>
            <button type="button" className="catalog-button" onClick={reset}>
              Scan another
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              ref={startRef}
              className="catalog-button catalog-button--primary"
              onClick={() => void scan()}
            >
              Scan barcode
            </button>
            {failure && isbn && (
              <button
                type="button"
                className="catalog-button"
                onClick={() => {
                  if (lock.current) return;
                  lock.current = true;
                  void lookup(isbn, ++epoch.current);
                }}
              >
                Retry lookup
              </button>
            )}
          </>
        )}
        {!adding && !(scanning && nativeScanner) && (
          <button type="button" className="catalog-button" onClick={manual}>
            Enter book manually
          </button>
        )}
      </div>
      {!scanning && !finding && !adding && !complete && !match && (
        <details
          className="acquisition-details"
          open={manualOpen}
          onToggle={(event) => setManualOpen(event.currentTarget.open)}
        >
          <summary>Enter ISBN instead</summary>
          <form
            className="acquisition-group"
            aria-label="Find an edition by ISBN"
            onSubmit={(event) => {
              event.preventDefault();
              if (!isbn.trim() || lock.current) return;
              resetScan();
              lock.current = true;
              void lookup(isbn.trim(), ++epoch.current);
            }}
          >
            <div className="acquisition-field">
              <label htmlFor="scanner-isbn">ISBN-10 or ISBN-13</label>
              <input
                id="scanner-isbn"
                value={isbn}
                onChange={(event) => setIsbn(event.target.value)}
                inputMode="text"
                autoComplete="off"
              />
            </div>
            <button
              className="catalog-button"
              type="submit"
              disabled={!isbn.trim()}
            >
              Find edition
            </button>
          </form>
        </details>
      )}
      <details className="barcode-help">
        <summary>Scanning tips and privacy</summary>
        <p>
          Use good lighting and keep the full barcode in view. QR codes work
          only when they contain a valid ISBN. Camera access ends when browser
          scanning stops or you leave this task. In the native app, close the
          device’s camera window. Exact ISBN lookup and adding require the
          existing book service; use manual entry when offline.
        </p>
      </details>
    </section>
  );
}
