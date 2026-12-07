import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type FormEvent,
} from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Camera } from "iconoir-react";
import { MobileLayout } from "@/components/MobileLayout";
import { MobileHeader } from "@/components/MobileHeader";
import { AppBackButton } from "@/components/AppBackButton";
import { useUIEnvironmentValue } from "@/hooks/useUIEnvironment";
import { useAuth } from "@/hooks/useAuth";
import { useAppBackGuard } from "@/hooks/useAppBackGuard";
import { useConfirmDialog } from "@/contexts/ConfirmDialogContext";
import { useCoverScanner } from "@/hooks/useCoverScanner";
import { buildSearchQuery } from "@/utils/ocrHelpers";
import {
  blankCoverReview,
  hasCoverReview,
  readCoverReview,
  writeCoverReview,
  removeCoverReview,
  type CoverReview,
} from "@/lib/coverReview";
import "@/components/acquisition/catalog-search.css";
import "@/components/acquisition/manual-entry.css";
import "@/components/acquisition/scanner.css";

function CoverFrame({ children }: { children: ReactNode }) {
  const compact = useUIEnvironmentValue(
    (environment) => environment.windowClass !== "expanded"
  );
  return (
    <MobileLayout>
      {compact && (
        <MobileHeader
          title="Cover"
          back={{
            label: "Back",
            ariaLabel: "Go back",
            fallbackPath: "/add-book",
          }}
        />
      )}
      <div className="app-page-scan">
        {!compact && (
          <AppBackButton
            label="Back"
            ariaLabel="Go back"
            fallbackPath="/add-book"
            showLabel
            variant="outline"
            className="mb-4"
          />
        )}
        <section className="acquisition-page">
          <header className="acquisition-page__heading">
            <h2>Read a cover</h2>
          </header>
          {children}
        </section>
      </div>
    </MobileLayout>
  );
}
export default function ScanCover() {
  const { user, loading } = useAuth();
  if (loading || !user)
    return (
      <CoverFrame>
        <p role="status">
          {loading
            ? "Loading your cover review..."
            : "Sign in to keep your cover review."}
        </p>
        {!loading && <Link to="/auth">Sign in</Link>}
      </CoverFrame>
    );
  return <OwnedCoverReview key={user.id} owner={user.id} />;
}
function OwnedCoverReview({ owner }: { owner: string }) {
  const [initial] = useState(() => readCoverReview(owner));
  const [review, setReview] = useState<CoverReview>(
    () => initial.value ?? blankCoverReview(owner)
  );
  const [reviewing, setReviewing] = useState(Boolean(initial.value));
  const [warning, setWarning] = useState(initial.warning);
  const [titleError, setTitleError] = useState<string | null>(null);
  const used = useRef(Boolean(initial.value));
  const canPersist = useRef(!initial.warning);
  const title = useRef<HTMLInputElement>(null);
  const requestLock = useRef(false);
  const epoch = useRef(0);
  const navigate = useNavigate();
  const confirm = useConfirmDialog();
  const location = useLocation();
  const route = useRef(location.key);
  route.current = location.key;
  const {
    phase,
    isScanning,
    error,
    photoUrl,
    progress,
    nativeCamera,
    startScan,
    stopScan,
    resetScan,
  } = useCoverScanner();
  useLayoutEffect(() => {
    const generation = ++epoch.current;
    return () => {
      epoch.current = generation + 1;
    };
  }, []);
  useEffect(() => {
    if (canPersist.current && used.current)
      setWarning(writeCoverReview(review));
  }, [review]);
  useAppBackGuard(isScanning || Boolean(warning && reviewing), () => {
    if (isScanning || requestLock.current) return false;
    return confirm({
      title: "Leave cover review?",
      description:
        "These edits could not be kept on this device. Copy or search them before leaving if you need them.",
      confirmText: "Leave",
      cancelText: "Keep reviewing",
    });
  });
  const change = (field: "title" | "author", value: string) => {
    if (isScanning || requestLock.current) return;
    used.current = true;
    setTitleError(null);
    setReview((previous) => ({ ...previous, [field]: value }));
  };
  const choosePhoto = async () => {
    if (isScanning || requestLock.current) return;
    requestLock.current = true;
    const generation = epoch.current;
    const fromRoute = route.current;
    const active = () =>
      generation === epoch.current && fromRoute === route.current;
    try {
      if (hasCoverReview(review)) {
        const accepted = await confirm({
          title: "Read another cover?",
          description:
            "Your current text stays until another photo is read successfully.",
          confirmText: nativeCamera ? "Take photo" : "Choose photo",
          cancelText: "Keep text",
        });
        if (!accepted || !active()) return;
      }
      const info = await startScan();
      if (!info || !active()) return;
      used.current = true;
      setReview({
        version: 1,
        owner,
        title: info.title,
        author: info.author ?? "",
        rawText: info.rawText,
      });
      setReviewing(true);
      setTitleError(null);
    } finally {
      if (active()) requestLock.current = false;
    }
  };
  const clear = async () => {
    if (isScanning || requestLock.current) return;
    requestLock.current = true;
    const generation = epoch.current;
    const fromRoute = route.current;
    try {
      const accepted = await confirm({
        title: "Clear this cover review?",
        description: "This removes the saved cover text from this device.",
        confirmText: "Clear text",
        cancelText: "Keep text",
        variant: "destructive",
      });
      if (
        !accepted ||
        generation !== epoch.current ||
        fromRoute !== route.current
      )
        return;
      if (!removeCoverReview(owner)) {
        setWarning("This cover review could not be cleared. Try again.");
        return;
      }
      canPersist.current = true;
      used.current = false;
      resetScan();
      setReview(blankCoverReview(owner));
      setReviewing(false);
      setWarning(null);
      setTitleError(null);
    } finally {
      if (generation === epoch.current && fromRoute === route.current)
        requestLock.current = false;
    }
  };
  const search = (event: FormEvent) => {
    event.preventDefault();
    if (isScanning || requestLock.current) return;
    if (!review.title.trim()) {
      setTitleError("Enter a title to search.");
      title.current?.focus();
      return;
    }
    const query = buildSearchQuery({
      title: review.title.trim(),
      author: review.author.trim() || undefined,
      confidence: 0,
      rawText: review.rawText,
    });
    if (!query.trim()) {
      setTitleError("Enter a title to search.");
      title.current?.focus();
      return;
    }
    navigate(`/add-book?method=search&search=${encodeURIComponent(query)}`);
  };
  const manual = () => {
    if (phase === "choosing" || requestLock.current) return;
    stopScan();
    navigate("/add-book?method=manual", {
      state: reviewing
        ? {
            recognizedBook: {
              owner,
              title: review.title,
              author: review.author,
            },
          }
        : undefined,
    });
  };
  const phaseTitle =
    phase === "choosing"
      ? nativeCamera
        ? "Take a cover photo"
        : "Choose a cover photo"
      : phase === "preparing"
      ? "Preparing the photo..."
      : phase === "starting"
      ? "Preparing the text reader..."
      : "Reading text from the cover...";
  return (
    <CoverFrame>
      {!reviewing && !isScanning && (
        <div className="barcode-status">
          <Camera aria-hidden="true" />
          <h3>A starting point for your search</h3>
          <p>
            {nativeCamera
              ? "Take a clear photo of the cover."
              : "Choose a clear cover photo from your device."}{" "}
            Check the recognized title and author before searching for an
            edition.
          </p>
        </div>
      )}
      {warning && (
        <p role="status" className="acquisition-error">
          {warning}
        </p>
      )}
      {error && (
        <p role="alert" className="acquisition-error">
          {error}
        </p>
      )}
      {isScanning && (
        <section
          className="barcode-status"
          aria-label="Cover recognition status"
        >
          <h3 role="status">{phaseTitle}</h3>
          <p>
            {phase === "choosing"
              ? "Use the photo window’s Cancel or Back control to return. Your current text stays here."
              : phase === "starting"
              ? "You can stop waiting. Reader setup may finish in the background before it can be closed."
              : "You can stop reading this photo and keep your previous text."}
          </p>
          {phase === "recognizing" && (
            <progress
              className="cover-recognition-progress"
              max={100}
              value={progress ?? undefined}
              aria-label="Text recognition"
            />
          )}
          {phase !== "choosing" && (
            <button type="button" className="catalog-button" onClick={stopScan}>
              Stop recognition
            </button>
          )}
        </section>
      )}
      {reviewing && (
        <form
          className="acquisition-form"
          aria-label="Cover text review"
          onSubmit={search}
          noValidate
        >
          <section className="acquisition-group">
            <h3>Review the cover text</h3>
            <p className="catalog-search__note">
              Recognition can miss words. Check the title and author against the
              cover; this text has not been matched to a book yet.
            </p>
            <fieldset
              disabled={isScanning}
              className="acquisition-fields acquisition-group"
            >
              <div className="acquisition-field">
                <label htmlFor="cover-title">Title</label>
                <input
                  id="cover-title"
                  ref={title}
                  value={review.title}
                  required
                  aria-required="true"
                  aria-invalid={Boolean(titleError)}
                  aria-describedby={
                    titleError ? "cover-title-error" : undefined
                  }
                  onChange={(event) => change("title", event.target.value)}
                />
                {titleError && (
                  <p id="cover-title-error" className="acquisition-error">
                    {titleError}
                  </p>
                )}
              </div>
              <div className="acquisition-field">
                <label htmlFor="cover-author">
                  Author <span>Optional</span>
                </label>
                <input
                  id="cover-author"
                  value={review.author}
                  onChange={(event) => change("author", event.target.value)}
                />
              </div>
            </fieldset>
            <div className="barcode-actions">
              <button
                type="submit"
                disabled={isScanning}
                className="catalog-button catalog-button--primary"
              >
                Search for an edition
              </button>
              <button
                type="button"
                className="catalog-button"
                disabled={isScanning}
                onClick={manual}
              >
                Enter book manually
              </button>
            </div>
            <details className="acquisition-details">
              <summary>Photo and recognized text</summary>
              <div className="acquisition-group">
                {photoUrl && (
                  <img
                    src={photoUrl}
                    className="acquisition-cover"
                    alt="Cover photo used for this recognized text"
                  />
                )}
                <div className="acquisition-field">
                  <label htmlFor="cover-raw">Recognized text</label>
                  <textarea
                    id="cover-raw"
                    value={review.rawText}
                    readOnly
                    rows={6}
                  />
                </div>
              </div>
            </details>
          </section>
        </form>
      )}
      {!isScanning && (
        <div className="barcode-actions">
          <button
            type="button"
            className={`catalog-button ${
              reviewing ? "" : "catalog-button--primary"
            }`}
            onClick={() => void choosePhoto()}
          >
            {nativeCamera
              ? reviewing
                ? "Take another cover photo"
                : "Take cover photo"
              : reviewing
              ? "Choose another cover photo"
              : "Choose cover photo"}
          </button>
          {reviewing || warning ? (
            <button
              type="button"
              className="catalog-button"
              onClick={() => void clear()}
            >
              Clear cover review
            </button>
          ) : (
            <button type="button" className="catalog-button" onClick={manual}>
              Enter book manually
            </button>
          )}
        </div>
      )}
      {!warning && reviewing && (
        <p className="catalog-search__note">
          Cover text is kept on this device for your account.
        </p>
      )}
      {!isScanning && (
        <details className="barcode-help">
          <summary>Photo tips and other ways to add</summary>
          <p>
            Use good lighting, keep the cover flat and avoid glare. The text
            reader currently uses English recognition data; other titles can be
            entered manually. Reader setup may need a connection the first time.
          </p>
          <Link
            to="/scan-barcode"
            className="catalog-button inline-flex items-center"
          >
            Scan an ISBN instead
          </Link>
        </details>
      )}
    </CoverFrame>
  );
}
