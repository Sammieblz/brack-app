import { Link } from "react-router-dom";
import { useRef, useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  LoadingError,
  LoadingRegion,
} from "@/components/loading/LoadingRegion";
import { DashboardCardSkeleton } from "@/components/skeletons/DashboardCardSkeleton";
import { PremiumEmptyState } from "@/components/empty/PremiumEmptyState";
import { APP_ICONS } from "@/config/iconography";
import type { Book } from "@/types";
import type { DashboardBookCandidate } from "@/hooks/useDashboardHomeData";

export interface HomeSessionState {
  visible: boolean;
  running: boolean;
  bookId: string | null;
  bookTitle: string;
  starting: boolean;
  saving: boolean;
  frozen: boolean;
}
interface Props {
  booksOpen: boolean;
  onBooksOpen: (open: boolean) => void;
  loading: boolean;
  refreshing: boolean;
  hasLoaded: boolean;
  error: string | null;
  onRetry: () => void;
  primaryBook: DashboardBookCandidate | null;
  secondaryBooks: DashboardBookCandidate[];
  hasAnyBooks: boolean;
  onAddBook: () => void;
  onScanBook: () => void;
  onLogProgress: (book: Book, invoker?: HTMLElement) => void;
  onViewLibrary: () => void;
  session: HomeSessionState;
  onStart: (book: Book) => void;
  onToggleSession: () => void;
}
const actionClass = "min-h-11 h-auto max-w-full whitespace-normal py-3";
function Cover({ book, small = false }: { book: Book; small?: boolean }) {
  const source = book.cover_url;
  const currentSource = useRef(source);
  currentSource.current = source;
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const size = small ? "h-20 w-14" : "h-32 w-[5.5rem] sm:h-40 sm:w-28";
  return source && failedSource !== source ? (
    <img
      key={source}
      src={source}
      onError={() => {
        if (currentSource.current === source) setFailedSource(source);
      }}
      alt=""
      className={`${size} shrink-0 rounded-sm object-cover shadow-sm`}
      decoding="async"
      draggable={false}
    />
  ) : (
    <span
      aria-hidden="true"
      className={`${size} flex shrink-0 items-center justify-center rounded-sm border border-primary/15 bg-primary/10 text-primary`}
    >
      <APP_ICONS.dashboard.coverFallback className="h-8 w-8" />
    </span>
  );
}
function Place({ candidate }: { candidate: DashboardBookCandidate }) {
  const { book } = candidate;
  const total = book.pages && book.pages > 0 ? book.pages : null;
  return (
    <div className="space-y-2">
      <p className="text-sm tabular-nums">
        {total
          ? `Page ${book.current_page || 0} of ${total}`
          : `Page ${book.current_page || 0} · Total pages not set`}
      </p>
      {total && (
        <Progress
          value={candidate.progressPercent}
          aria-label={`${book.title} reading progress`}
          className="h-1.5"
        />
      )}
    </div>
  );
}
export function ContinueReading({
  booksOpen,
  onBooksOpen,
  loading,
  refreshing,
  hasLoaded,
  error,
  onRetry,
  primaryBook,
  secondaryBooks,
  hasAnyBooks,
  onAddBook,
  onScanBook,
  onLogProgress,
  onViewLibrary,
  session,
  onStart,
  onToggleSession,
}: Props) {
  const sameSession = Boolean(
    session.visible && primaryBook && session.bookId === primaryBook.book.id
  );
  const blocked = session.starting || session.saving || session.frozen;
  const stamp = primaryBook ? new Date(primaryBook.lastActivityAt) : null;
  const activity =
    stamp && Number.isFinite(stamp.getTime())
      ? formatDistanceToNow(stamp, { addSuffix: true })
      : null;
  return (
    <section
      aria-labelledby="continue-reading-heading"
      className="min-w-0 space-y-4"
    >
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <h2
          id="continue-reading-heading"
          className="font-display text-2xl font-semibold"
        >
          {primaryBook?.book.status === "to_read"
            ? "Your next chapter"
            : "Continue reading"}
        </h2>
        {hasAnyBooks && (
          <Button
            variant="ghost"
            className={actionClass}
            onClick={onViewLibrary}
          >
            Library
          </Button>
        )}
      </div>
      <LoadingRegion
        loading={loading && !primaryBook}
        refreshing={refreshing}
        label={loading ? "Loading current books" : "Refreshing current books"}
      >
        {error && (
          <LoadingError
            message={
              primaryBook
                ? "Your last loaded book is still available. We couldn’t refresh Home."
                : "We couldn’t load your reading dashboard."
            }
            onRetry={onRetry}
            className="mb-4"
          />
        )}
        {session.visible && !sameSession && (
          <aside
            aria-label="Your open reading session"
            className="mb-4 space-y-3 border-l-2 border-primary py-2 pl-4"
          >
            <p className="text-sm">
              Your timer is {session.running ? "running" : "paused"} for{" "}
              <strong className="break-words font-serif">
                {session.bookTitle || "another book"}
              </strong>
              .
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                className={actionClass}
                disabled={blocked}
                onClick={onToggleSession}
              >
                {session.running
                  ? "Pause active session"
                  : "Resume active session"}
              </Button>
              {session.bookId && (
                <Button asChild variant="outline" className={actionClass}>
                  <Link to={`/book/${session.bookId}`}>Open active book</Link>
                </Button>
              )}
            </div>
          </aside>
        )}
        {loading && !primaryBook ? (
          <DashboardCardSkeleton />
        ) : primaryBook ? (
          <article
            aria-label="Current reading focus"
            className="min-w-0 space-y-5 border-y border-primary/20 bg-primary/[0.035] px-4 py-5 sm:px-6"
          >
            <div className="flex min-w-0 flex-wrap items-start gap-4 sm:gap-5">
              <Link
                to={`/book/${primaryBook.book.id}`}
                aria-label={`Open ${primaryBook.book.title}`}
                className="shrink-0 rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
              >
                <Cover book={primaryBook.book} />
              </Link>
              <div className="min-w-0 flex-[1_1_9rem] space-y-2">
                <p className="text-xs font-medium text-foreground">
                  {primaryBook.book.status === "to_read"
                    ? "Ready when you are"
                    : "On your reading shelf"}
                </p>
                <Link
                  to={`/book/${primaryBook.book.id}`}
                  className="block rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <h3 className="break-words font-display text-xl font-semibold leading-snug sm:text-2xl">
                    {primaryBook.book.title}
                  </h3>
                </Link>
                {primaryBook.book.author && (
                  <p className="break-words font-serif text-sm text-foreground">
                    {primaryBook.book.author}
                  </p>
                )}
                {activity && (
                  <p className="text-xs text-foreground">
                    Last activity {activity}
                  </p>
                )}
              </div>
            </div>
            <Place candidate={primaryBook} />
            {sameSession && (
              <p role="status" className="text-sm">
                {session.frozen
                  ? "Your paused session needs its save reviewed."
                  : session.saving
                  ? "Saving your reading session…"
                  : session.starting
                  ? "Starting your reading session…"
                  : session.running
                  ? "Your reading timer is running."
                  : "Your reading timer is paused."}
              </p>
            )}
            <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2">
              {!session.visible ? (
                <Button
                  className={actionClass}
                  disabled={blocked}
                  onClick={() => onStart(primaryBook.book)}
                >
                  {session.starting ? "Starting…" : "Start reading"}
                </Button>
              ) : sameSession ? (
                <Button
                  className={actionClass}
                  disabled={blocked}
                  onClick={onToggleSession}
                >
                  {session.frozen
                    ? "Session needs review"
                    : session.saving
                    ? "Saving…"
                    : session.running
                    ? "Pause reading"
                    : "Resume reading"}
                </Button>
              ) : (
                <Button asChild className={actionClass}>
                  <Link to={`/book/${primaryBook.book.id}`}>Open book</Link>
                </Button>
              )}
              <Button
                className={actionClass}
                variant="outline"
                onClick={(event) =>
                  onLogProgress(primaryBook.book, event.currentTarget)
                }
              >
                Log progress
              </Button>
            </div>
            {session.frozen && (
              <p className="text-sm text-foreground">
                Open Session details in the reading bar to finish reviewing the
                earlier save before starting or resuming.
              </p>
            )}
          </article>
        ) : error && !hasLoaded ? null : (
          <PremiumEmptyState
            asset="emptyLibrary"
            title={
              hasAnyBooks ? "Choose your next read" : "Add your first book"
            }
            description={
              hasAnyBooks
                ? "Nothing is currently in progress. Choose a book from your library."
                : "Keep your books and reading moments together, one chapter at a time."
            }
            size="compact"
            action={
              <>
                <Button
                  className={actionClass}
                  onClick={hasAnyBooks ? onViewLibrary : onAddBook}
                >
                  {hasAnyBooks ? "Open library" : "Add book"}
                </Button>
                {!hasAnyBooks && (
                  <Button
                    className={actionClass}
                    variant="outline"
                    onClick={onScanBook}
                  >
                    Scan a book
                  </Button>
                )}
              </>
            }
          />
        )}
        {secondaryBooks.length > 0 && (
          <details
            open={booksOpen}
            onToggle={(event) => onBooksOpen(event.currentTarget.open)}
            className="mt-2 border-b border-border"
          >
            <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium">
              Other current books ({secondaryBooks.length})
            </summary>
            <ul className="divide-y divide-border">
              {secondaryBooks.map((candidate) => (
                <li key={candidate.book.id}>
                  <Link
                    to={`/book/${candidate.book.id}`}
                    className="flex min-w-0 items-start gap-4 rounded-sm py-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    <Cover book={candidate.book} small />
                    <div className="min-w-0 flex-1 space-y-2">
                      <p className="break-words font-serif text-base font-semibold">
                        {candidate.book.title}
                      </p>
                      {candidate.book.author && (
                        <p className="break-words text-sm text-foreground">
                          {candidate.book.author}
                        </p>
                      )}
                      <Place candidate={candidate} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </details>
        )}
      </LoadingRegion>
    </section>
  );
}
