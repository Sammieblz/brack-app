import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { StrictMode, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type {
  ReadingHistoryData,
  ReadingHistoryCollection,
} from "@/services/api/activity";
import type { LocalHistory } from "@/lib/readingHistory";
const mocks = vi.hoisted(() => ({
  auth: { user: { id: "reader" }, loading: false },
  online: true,
  local: vi.fn(),
  remote: vi.fn(),
}));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => mocks.auth }));
vi.mock("@/services/api", () => ({
  fetchReadingHistory: mocks.remote,
  HISTORY_PAGE_SIZE: 50,
}));
vi.mock("@/services/api/client", () => ({
  getApiErrorStatus: (error: unknown) =>
    error && typeof error === "object" && "status" in error
      ? error.status
      : null,
}));
vi.mock("@/services/connectivity", () => ({
  isConnectivityAvailable: () => mocks.online,
}));
vi.mock("@/services/readingHistory", () => ({ readLocalHistory: mocks.local }));
import { useReadingHistory } from "./useReadingHistory";
const empty = (): LocalHistory => ({
  items: [],
  pending: new Set(),
  removed: new Set(),
  removedBooks: new Set(),
  metadataUnavailable: false,
});
const response = (
  prefix = "log",
  offset = 0,
  count = 1
): ReadingHistoryData => ({
  progressLogs: Array.from({ length: count }, (_, i) => ({
    id: `${prefix}-${offset + i}`,
    book_id: "book",
    user_id: mocks.auth.user.id,
    page_number: i,
    chapter_number: null,
    paragraph_number: null,
    notes: "Online words",
    logged_at: "2026-12-07T12:00:00Z",
    log_type: "manual",
    time_spent_minutes: 15,
    books: null,
  })),
  journalEntries: [],
});
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
let queryClient: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => (
  <StrictMode>
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  </StrictMode>
);
function renderHistory<Result>(
  callback: () => Result,
  options: { wrapper?: typeof wrapper } = {}
) {
  return renderHook(callback, { wrapper, ...options });
}
beforeEach(() => {
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  mocks.auth = { user: { id: "reader" }, loading: false };
  mocks.online = true;
  mocks.local.mockReset().mockImplementation(async () => empty());
  mocks.remote.mockReset().mockResolvedValue(response());
});
afterEach(() => {
  cleanup();
  queryClient.clear();
});
describe("history read ownership", () => {
  it("restores loaded pages only after checking local tombstones and refreshes the retained window", async () => {
    mocks.remote.mockImplementation(
      async (_owner: string, { offset }: { offset: number }) => ({
        ...response("log", offset, offset === 0 ? 50 : 1),
        hasMore: { progressLogs: offset === 0 },
      })
    );
    const first = renderHistory(() => useReadingHistory("progressLogs"));
    await waitFor(() => expect(first.result.current.items).toHaveLength(50));
    await act(async () => first.result.current.loadMore());
    expect(first.result.current.items).toHaveLength(51);
    first.unmount();
    const local = deferred<LocalHistory>();
    mocks.local.mockReturnValue(local.promise);
    mocks.remote.mockClear();
    const second = renderHistory(() => useReadingHistory("progressLogs"));
    expect(second.result.current.items).toEqual([]);
    const snapshot = empty();
    snapshot.removed.add("log-50");
    await act(async () => local.resolve(snapshot));
    await waitFor(() => expect(second.result.current.pending).toBe(false));
    expect(second.result.current.items).toHaveLength(50);
    expect(second.result.current.items.some((row) => row.id === "log-50")).toBe(
      false
    );
    expect(mocks.remote.mock.calls.map((call) => call[1].offset)).toEqual([
      0, 50,
    ]);
  });
  it("keeps an access-denied window masked across remount until a successful online read", async () => {
    mocks.remote.mockResolvedValue({
      ...response(),
      failures: { progressLogs: { status: 403 } },
    });
    const first = renderHistory(() => useReadingHistory("progressLogs"));
    await waitFor(() =>
      expect(first.result.current.error).toContain("Sign in again")
    );
    first.unmount();
    mocks.online = false;
    const second = renderHistory(() => useReadingHistory("progressLogs"));
    await waitFor(() =>
      expect(second.result.current.error).toContain("Sign in again")
    );
    expect(second.result.current.items).toEqual([]);
    mocks.online = true;
    mocks.remote.mockResolvedValue(response());
    await act(async () => second.result.current.refetch());
    expect(second.result.current.items).toHaveLength(1);
  });
  it("publishes a known local snapshot while the online read waits and keeps it after failure", async () => {
    const pending = deferred<ReadingHistoryData>();
    mocks.remote.mockReturnValue(pending.promise);
    const snapshot = empty();
    snapshot.items = [
      {
        id: "local",
        bookId: "book",
        book: null,
        collection: "progressLogs",
        type: "manual",
        at: "",
        title: null,
        text: "Saved words",
        page: 3,
        minutes: null,
        chapter: null,
        paragraph: null,
        tags: [],
        source: "device",
      },
    ];
    mocks.local.mockResolvedValue(snapshot);
    const { result } = renderHistory(() => useReadingHistory("progressLogs"), {
      wrapper,
    });
    await waitFor(() =>
      expect(result.current.items[0]?.text).toBe("Saved words")
    );
    expect(result.current.loading).toBe(false);
    expect(result.current.refreshing).toBe(true);
    await act(async () =>
      pending.resolve({
        progressLogs: [],
        journalEntries: [],
        failures: { progressLogs: Error("internal") },
      })
    );
    expect(result.current.items[0].text).toBe("Saved words");
    expect(result.current.error).toContain("could not be refreshed");
    expect(result.current.error).not.toContain("internal");
  });
  it("keeps collection failures independent", async () => {
    mocks.remote.mockImplementation(
      async (
        _owner: string,
        { collection }: { collection: ReadingHistoryCollection }
      ) =>
        collection === "progressLogs"
          ? {
              progressLogs: [],
              journalEntries: [],
              failures: { progressLogs: Error("logs unavailable") },
            }
          : {
              progressLogs: [],
              journalEntries: [
                {
                  id: "journal",
                  book_id: "book",
                  entry_type: "note",
                  title: null,
                  content: "Journal words",
                  created_at: "2026-12-07T12:00:00Z",
                  books: null,
                  page_reference: null,
                  tags: null,
                },
              ],
            }
    );
    const { result } = renderHistory(() => ({
      logs: useReadingHistory("progressLogs"),
      journals: useReadingHistory("journalEntries"),
    }));
    await waitFor(() => expect(result.current.journals.items).toHaveLength(1));
    expect(result.current.logs.error).toBeTruthy();
    expect(result.current.journals.error).toBeNull();
  });
  it("rejects old-reader callbacks and late responses including auth loading", async () => {
    const pending = deferred<ReadingHistoryData>();
    mocks.remote.mockReturnValue(pending.promise);
    const { result, rerender } = renderHistory(() =>
      useReadingHistory("progressLogs")
    );
    await waitFor(() => expect(mocks.remote).toHaveBeenCalled());
    const old = result.current;
    mocks.auth.loading = true;
    rerender();
    expect(result.current.items).toEqual([]);
    const before = mocks.remote.mock.calls.length;
    await act(async () => old.refetch());
    expect(mocks.remote).toHaveBeenCalledTimes(before);
    mocks.auth = { user: { id: "other" }, loading: false };
    mocks.remote.mockResolvedValue(response("other"));
    rerender();
    await waitFor(() => expect(result.current.items[0]?.id).toBe("other-0"));
    await act(async () =>
      pending.resolve({
        progressLogs: [
          { ...response("old").progressLogs[0], user_id: "reader" },
        ],
        journalEntries: [],
      })
    );
    expect(result.current.items[0].id).toBe("other-0");
  });
  it("locks duplicate pages and re-reads local pending/tombstones after an older response", async () => {
    mocks.remote.mockResolvedValue({
      ...response("log", 0, 50),
      hasMore: { progressLogs: true },
    });
    const { result } = renderHistory(() => useReadingHistory("progressLogs"));
    await waitFor(() => expect(result.current.items).toHaveLength(50));
    const next = deferred<ReadingHistoryData>();
    mocks.remote.mockReturnValue(next.promise);
    let first!: Promise<void>;
    act(() => {
      first = result.current.loadMore();
    });
    await waitFor(() => expect(mocks.remote).toHaveBeenCalledTimes(2));
    await act(async () => result.current.loadMore());
    expect(mocks.remote).toHaveBeenCalledTimes(2);
    expect(mocks.remote.mock.calls[1][1]).toEqual({
      collection: "progressLogs",
      offset: 50,
    });
    const snapshot = empty();
    snapshot.items = [
      {
        ...result.current.items[0],
        id: "log-50",
        text: "New pending words",
        source: "device",
      },
    ];
    snapshot.pending.add("log-50");
    snapshot.removed.add("log-0");
    mocks.local.mockResolvedValue(snapshot);
    await act(async () => {
      next.resolve(response("log", 50));
      await first;
    });
    expect(result.current.items.find((row) => row.id === "log-50")?.text).toBe(
      "New pending words"
    );
    expect(result.current.items.some((row) => row.id === "log-0")).toBe(false);
    expect(result.current.items).toHaveLength(50);
  });
  it("masks access-rejected local rows and does not reveal them on an offline retry", async () => {
    mocks.remote.mockResolvedValue({
      ...response(),
      failures: { progressLogs: { status: 403, message: "internal policy" } },
    });
    const { result } = renderHistory(() => useReadingHistory("progressLogs"));
    await waitFor(() =>
      expect(result.current.error).toContain("Sign in again")
    );
    expect(result.current.items).toEqual([]);
    mocks.online = false;
    await act(async () => result.current.refetch());
    expect(result.current.items).toEqual([]);
    expect(result.current.error).toContain("Sign in again");
  });
  it("retains available online session history when device reads fail and the app goes offline", async () => {
    mocks.local.mockRejectedValue(Error("read failed"));
    const { result } = renderHistory(() => useReadingHistory("progressLogs"));
    await waitFor(() => expect(result.current.items).toHaveLength(1));
    expect(result.current.error).toContain(
      "saved on this device could not be read"
    );
    mocks.online = false;
    await act(async () => result.current.refetch());
    expect(result.current.offline).toBe(true);
    expect(result.current.items).toHaveLength(1);
  });
  it("never turns an initial failed offline read into a known empty history", async () => {
    mocks.online = false;
    mocks.local.mockRejectedValue(Error("read failed"));
    const { result } = renderHistory(() => useReadingHistory("progressLogs"));
    await waitFor(() =>
      expect(result.current.error).toContain("could not be read")
    );
    expect(result.current.loaded).toBe(false);
    expect(result.current.items).toEqual([]);
    expect(mocks.remote).not.toHaveBeenCalled();
    mocks.local.mockResolvedValue(empty());
    await act(async () => result.current.refetch());
    expect(result.current.loaded).toBe(true);
    expect(result.current.items).toEqual([]);
    expect(result.current.error).toBeNull();
  });
});
