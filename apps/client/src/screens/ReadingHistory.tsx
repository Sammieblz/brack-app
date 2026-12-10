import { useEffect, useId, useRef } from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { Book, Search, Refresh, Xmark } from "iconoir-react";
import { MobileLayout } from "@/components/MobileLayout";
import { MobileHeader } from "@/components/MobileHeader";
import { AppBackButton } from "@/components/AppBackButton";
import {
  LoadingError,
  LoadingRegion,
} from "@/components/loading/LoadingRegion";
import { ReadingHistorySkeleton } from "@/components/skeletons/ReadingRouteSkeletons";
import { PremiumEmptyState } from "@/components/empty/PremiumEmptyState";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useReadingHistory } from "@/hooks/useReadingHistory";
import { useUIEnvironmentValue } from "@/hooks/useUIEnvironment";
import {
  historyDate,
  historyDestination,
  matchesHistory,
  type HistoryItem,
} from "@/lib/readingHistory";
const typeNames: Record<string, string> = {
  manual: "Manual log",
  timer_based: "Timer log",
  automatic: "Automatic log",
  note: "Note",
  quote: "Quote",
  reflection: "Reflection",
};
const action = "min-h-11 h-auto whitespace-normal py-2";
function TimelineEntry({ item }: { item: HistoryItem }) {
  const date = historyDate(item.at),
    cover = useRef<HTMLImageElement>(null);
  const bookTitle = item.book?.title || "Book details unavailable";
  const validPage =
    typeof item.page === "number" &&
    Number.isFinite(item.page) &&
    item.page >= 0;
  const validMinutes =
    typeof item.minutes === "number" &&
    Number.isFinite(item.minutes) &&
    item.minutes > 0;
  const label = `Open ${bookTitle}, ${
    item.collection === "progressLogs"
      ? "progress log"
      : item.title || typeNames[item.type] || "journal entry"
  } from ${date.full}${validPage ? `, page ${item.page}` : ""}`;
  const body = (
    <>
      <div
        className="relative shrink-0 overflow-hidden rounded bg-muted"
        style={{ width: 44, height: 64 }}
        aria-hidden="true"
      >
        <Book className="absolute inset-0 m-auto size-5" />
        {item.book?.cover_url && (
          <img
            ref={cover}
            src={item.book.cover_url}
            alt=""
            loading="lazy"
            className="relative h-full w-full object-cover"
            onError={(event) => {
              event.currentTarget.style.display = "none";
            }}
          />
        )}
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm">
          <span>{typeNames[item.type] || "Reading record"}</span>
          <span>{date.time ?? "Time unavailable"}</span>
        </div>
        <h4 className="break-words font-serif text-lg font-semibold leading-snug">
          {bookTitle}
        </h4>
        {item.book?.author && (
          <p className="break-words text-sm">{item.book.author}</p>
        )}
        {item.title && (
          <p className="break-words font-semibold">{item.title}</p>
        )}
        <p className="break-words text-sm">
          {validPage
            ? `Page ${item.page!.toLocaleString()}`
            : "Page not recorded"}
          {validMinutes ? ` · ${item.minutes!.toLocaleString()} min` : ""}
          {Number.isFinite(item.chapter) && item.chapter > 0
            ? ` · Chapter ${item.chapter}`
            : ""}
          {Number.isFinite(item.paragraph) && item.paragraph > 0
            ? ` · Paragraph ${item.paragraph}`
            : ""}
        </p>
        {item.text && (
          <p className="line-clamp-3 break-words font-serif leading-relaxed">
            {item.text}
          </p>
        )}
        {item.tags.length > 0 && (
          <p className="break-words text-sm">
            {item.tags.slice(0, 2).join(" · ")}
            {item.tags.length > 2 ? ` · +${item.tags.length - 2} tags` : ""}
          </p>
        )}
        <p className="text-sm">
          {item.source === "device" ? "Saved on this device" : "Loaded online"}
          {!item.book ? " · Open the book to check its availability." : ""}
        </p>
      </div>
    </>
  );
  return (
    <li className="border-b border-border last:border-0">
      {item.bookId ? (
        <Link
          to={historyDestination(item)}
          aria-label={label}
          className="flex min-h-11 min-w-0 rounded-sm py-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 hover:bg-muted/30"
          style={{ gap: 12 }}
        >
          {body}
        </Link>
      ) : (
        <article
          aria-label={label.replace(/^Open /, "")}
          className="flex min-w-0 py-5"
          style={{ gap: 12 }}
        >
          {body}
          <span className="sr-only">Book link unavailable</span>
        </article>
      )}
    </li>
  );
}
export default function ReadingHistory() {
  const timelineHeading = useId();
  const searchRef = useRef<HTMLInputElement>(null);
  const { user, loading: authLoading } = useAuth();
  const reader = authLoading ? undefined : user?.id;
  const navigate = useNavigate(),
    location = useLocation();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "journals" ? "journals" : "logs";
  const logs = useReadingHistory("progressLogs"),
    journals = useReadingHistory("journalEntries");
  const compact = useUIEnvironmentValue(
    (environment) => environment.windowClass !== "expanded"
  );
  const saved = location.state?.brackHistory;
  const context = saved?.owner === reader && reader ? saved : {};
  const query = typeof context.query === "string" ? context.query : "";
  const options =
    tab === "logs"
      ? ["manual", "timer_based", "automatic"]
      : ["note", "quote", "reflection"];
  const type = options.includes(context.types?.[tab])
    ? context.types[tab]
    : "all";
  const rawLimit = context.limits?.[tab];
  const limit =
    Number.isSafeInteger(rawLimit) && rawLimit >= 50 ? rawLimit : 50;
  const update = (patch: object) => {
    if (!reader) return;
    navigate(
      {
        pathname: location.pathname,
        search: location.search,
        hash: location.hash,
      },
      {
        replace: true,
        state: {
          ...location.state,
          brackHistory: { ...context, ...patch, owner: reader },
        },
      }
    );
  };
  useEffect(() => {
    if (!authLoading && !user) navigate("/auth");
  }, [authLoading, user, navigate]);
  const data = tab === "logs" ? logs : journals;
  const filtered = data.items.filter((item) =>
    matchesHistory(item, query, type)
  );
  const shown = filtered.slice(0, limit);
  const groups = new Map<string, { label: string; items: HistoryItem[] }>();
  for (const item of shown) {
    const date = historyDate(item.at);
    const group = groups.get(date.day) ?? { label: date.label, items: [] };
    group.items.push(item);
    groups.set(date.day, group);
  }
  const loading =
    authLoading ||
    data.loading ||
    (data.pending &&
      !data.onlineLoaded &&
      !data.offline &&
      data.items.length === 0);
  const hasMore = filtered.length > shown.length || data.hasMore;
  return (
    <MobileLayout
      scrollRestoration={{
        key: `/history:${reader ?? "signed-out"}`,
        ready: !loading && data.loaded,
      }}
    >
      {compact && (
        <MobileHeader
          title="Reading History"
          showNotifications={!authLoading}
          back={{
            label: "Back",
            ariaLabel: "Go back",
            fallbackPath: "/analytics",
          }}
        />
      )}
      <div className="app-page mx-auto w-full max-w-4xl space-y-4 sm:space-y-6">
        {!compact && (
          <div className="flex flex-wrap items-center gap-3">
            <AppBackButton
              label="Back"
              ariaLabel="Go back"
              fallbackPath="/analytics"
              showLabel
              variant="outline"
              className={action}
            />
            <h1 className="font-display text-3xl font-semibold">
              Reading History
            </h1>
          </div>
        )}
        <section aria-labelledby={timelineHeading} className="min-w-0">
          <h2 id={timelineHeading} className="sr-only">
            Reading timeline
          </h2>
          <div className="min-w-0 space-y-3 sm:space-y-4">
            <div className="flex min-w-0 items-center gap-2">
              <div className="relative min-w-0 flex-1">
                <Search
                  aria-hidden="true"
                  className="absolute left-3 top-1/2 size-4 -translate-y-1/2"
                />
                <Input
                  ref={searchRef}
                  className="min-h-11 pl-10"
                  aria-label="Search reading history"
                  placeholder="Search books, words or tags"
                  value={query}
                  disabled={authLoading}
                  onChange={(event) =>
                    update({
                      query: event.target.value,
                      limits: { ...context.limits, [tab]: 50 },
                    })
                  }
                />
              </div>
              {query && (
                <Button
                  className="shrink-0 p-0"
                  style={{ minWidth: 44, minHeight: 44, width: 44, height: 44 }}
                  variant="outline"
                  aria-label="Clear search"
                  onClick={() => {
                    update({
                      query: "",
                      limits: { ...context.limits, [tab]: 50 },
                    });
                    searchRef.current?.focus();
                  }}
                >
                  <Xmark className="size-5" aria-hidden="true" />
                </Button>
              )}
            </div>
            <Tabs
              value={tab}
              onValueChange={(next) => {
                const value = new URLSearchParams(params);
                if (next === "journals") value.set("tab", next);
                else value.delete("tab");
                setParams(value, { replace: true, state: location.state });
              }}
            >
              <TabsList className="grid h-auto w-full grid-cols-2 rounded-none border-b bg-transparent p-0 shadow-none">
                {(
                  [
                    ["logs", "Progress Logs", logs],
                    ["journals", "Journal Entries", journals],
                  ] as const
                ).map(([value, label, state]) => {
                  const count =
                    authLoading || state.loading
                      ? "…"
                      : `${state.items.length} loaded`;
                  return (
                    <TabsTrigger
                      key={value}
                      value={value}
                      aria-label={`${label} (${count})`}
                      className="min-h-11 min-w-0 flex-col gap-0.5 whitespace-normal rounded-none border-b-2 border-transparent bg-transparent px-1 py-2 shadow-none data-[state=active]:border-foreground data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none"
                    >
                      <span className="text-sm font-medium">
                        {value === "logs" ? "Logs" : "Journal"}
                      </span>
                      <span className="text-xs font-normal text-muted-foreground">
                        {count}
                      </span>
                    </TabsTrigger>
                  );
                })}
              </TabsList>
              <TabsContent value={tab} className="mt-3 space-y-4">
                <details className="border-b border-border pb-1">
                  <summary className="min-h-11 cursor-pointer content-center py-2 text-sm">
                    Filters &amp; refresh
                    {type !== "all" ? ` · ${typeNames[type]}` : ""}
                  </summary>
                  <p className="py-3 text-sm">
                    {data.offline
                      ? "Offline · showing available history. Entries marked Saved on this device are stored locally."
                      : data.onlineLoaded
                      ? "Showing entries available on this device and loaded online history."
                      : "Reading history saved on this device; online history is checked when connected."}
                    {data.hasMore
                      ? " More online history is available. Search and filters apply to loaded entries."
                      : ""}
                  </p>
                  <div className="max-w-sm space-y-2 py-3">
                    <label
                      htmlFor="history-type"
                      className="block text-sm font-medium"
                    >
                      Entry type
                    </label>
                    <select
                      id="history-type"
                      value={type}
                      onChange={(event) =>
                        update({
                          types: {
                            ...context.types,
                            [tab]: event.target.value,
                          },
                          limits: { ...context.limits, [tab]: 50 },
                        })
                      }
                      className="min-h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-foreground"
                    >
                      <option value="all">All types</option>
                      {options.map((value) => (
                        <option key={value} value={value}>
                          {typeNames[value]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <Button
                    variant="outline"
                    className={`${action} max-w-full justify-start gap-2 px-3`}
                    aria-label="Refresh history"
                    disabled={authLoading || data.pending || !reader}
                    onClick={() => void data.refetch()}
                  >
                    <Refresh className="size-5 shrink-0" aria-hidden="true" />
                    <span className="min-w-0 text-left text-sm">
                      Refresh history
                    </span>
                  </Button>
                </details>
                {data.offline && (
                  <p className="text-sm" role="status">
                    Offline · available history
                  </p>
                )}
                <LoadingRegion
                  loading={loading}
                  refreshing={data.refreshing}
                  label={
                    tab === "logs"
                      ? "Reading progress history"
                      : "Journal history"
                  }
                >
                  {data.error && (
                    <LoadingError
                      message={data.error}
                      onRetry={() => void data.refetch()}
                    />
                  )}
                  {loading ? (
                    <ReadingHistorySkeleton />
                  ) : !data.loaded && data.error ? null : shown.length === 0 ? (
                    <PremiumEmptyState
                      asset={
                        query || type !== "all"
                          ? "noResults"
                          : tab === "logs"
                          ? "emptyProgress"
                          : "emptyJournal"
                      }
                      title={
                        query || type !== "all"
                          ? "No matching entries in loaded history"
                          : tab === "logs"
                          ? "No progress logs found"
                          : "No journal entries found"
                      }
                      description={
                        query || type !== "all"
                          ? "Try another search or filter, or load more available history."
                          : data.offline
                          ? "Reconnect to check entries from your other devices."
                          : tab === "logs"
                          ? "Log progress from a book page to build your history."
                          : "Notes, quotes and reflections from your books will appear here."
                      }
                      variant="plain"
                      size="compact"
                    />
                  ) : (
                    <div className="space-y-6">
                      {[...groups].map(([day, group]) => (
                        <section key={day} aria-label={group.label}>
                          <h3 className="border-b border-border pb-3 font-display text-lg font-semibold">
                            {group.label}
                          </h3>
                          <ol>
                            {group.items.map((item) => (
                              <TimelineEntry key={item.id} item={item} />
                            ))}
                          </ol>
                        </section>
                      ))}
                    </div>
                  )}
                </LoadingRegion>
                {hasMore && (
                  <Button
                    variant="outline"
                    className={`${action} w-full`}
                    disabled={data.pending}
                    onClick={() => {
                      update({
                        limits: { ...context.limits, [tab]: limit + 50 },
                      });
                      if (filtered.length <= limit) void data.loadMore();
                    }}
                  >
                    {data.pending
                      ? "Loading more history…"
                      : "Load more history"}
                  </Button>
                )}
              </TabsContent>
            </Tabs>
          </div>
        </section>
      </div>
    </MobileLayout>
  );
}
