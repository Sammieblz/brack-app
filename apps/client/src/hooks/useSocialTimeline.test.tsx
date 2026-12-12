import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
const auth = vi.hoisted(() => ({ user: { id: "reader-a" }, loading: false }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => auth }));
vi.mock("@/services/api/client", () => ({
  getApiErrorStatus: (error: { status?: number }) => error.status,
}));
import { useSocialTimeline, type TimelinePage } from "./useSocialTimeline";
import { formatActivityTime } from "./useSocialFeed";
type Row = { id: string };
const page = (
  ids: string[],
  nextCursor: string | null = null
): TimelinePage<Row> => ({
  items: ids.map((id) => ({ id })),
  nextCursor,
  hasMore: !!nextCursor,
  caughtUp: !nextCursor,
});
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
function context() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return {
    client,
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  };
}
describe("social read window ownership", () => {
  beforeEach(() => {
    auth.user = { id: "reader-a" };
    auth.loading = false;
  });
  it("restores the whole opaque window immediately and revalidates its depth", async () => {
    const ctx = context();
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(page(["a"], "opaque-2"))
      .mockResolvedValueOnce(page(["b"]));
    const first = renderHook(() => useSocialTimeline("posts", fetch), ctx);
    await waitFor(() => expect(first.result.current.hasLoaded).toBe(true));
    act(() => first.result.current.loadMore());
    await waitFor(() =>
      expect(first.result.current.items.map((row) => row.id)).toEqual([
        "a",
        "b",
      ])
    );
    first.unmount();
    const head = deferred<TimelinePage<Row>>();
    fetch.mockReturnValueOnce(head.promise).mockResolvedValueOnce(page(["b"]));
    const second = renderHook(() => useSocialTimeline("posts", fetch), ctx);
    expect(second.result.current.items.map((row) => row.id)).toEqual([
      "a",
      "b",
    ]);
    await act(async () => head.resolve(page(["a"], "opaque-2")));
    await waitFor(() => expect(second.result.current.loading).toBe(false));
    expect(fetch.mock.calls.map((args) => args[0])).toEqual([
      null,
      "opaque-2",
      null,
      "opaque-2",
    ]);
  });
  it("synchronously rejects duplicate pagination and retries the exact failed cursor", async () => {
    const ctx = context(),
      gate = deferred<TimelinePage<Row>>();
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(page(["a"], "opaque-2"))
      .mockReturnValueOnce(gate.promise);
    const { result } = renderHook(() => useSocialTimeline("posts", fetch), ctx);
    await waitFor(() => expect(result.current.hasLoaded).toBe(true));
    act(() => {
      result.current.loadMore();
      result.current.loadMore();
    });
    expect(fetch).toHaveBeenCalledTimes(2);
    await act(async () => gate.reject(Error("Unavailable")));
    expect(result.current.items).toEqual([{ id: "a" }]);
    fetch.mockResolvedValueOnce(page(["a", "b"]));
    await act(async () =>
      expect(await result.current.retryLastRequest()).toBe(true)
    );
    expect(fetch).toHaveBeenLastCalledWith("opaque-2");
    expect(result.current.items.map((row) => row.id)).toEqual(["a", "b"]);
  });
  it("does not drop mounted pages when an inactive QueryClient entry expires", async () => {
    const ctx = context(),
      fetch = vi
        .fn()
        .mockResolvedValueOnce(page(["a"], "opaque-2"))
        .mockResolvedValueOnce(page(["b"]));
    const { result } = renderHook(() => useSocialTimeline("posts", fetch), ctx);
    await waitFor(() => expect(result.current.hasLoaded).toBe(true));
    ctx.client.removeQueries({
      queryKey: ["social-window", "reader-a", "posts"],
      exact: true,
    });
    act(() => result.current.loadMore());
    await waitFor(() =>
      expect(result.current.items.map((row) => row.id)).toEqual(["a", "b"])
    );
  });
  it("reports transient failure as false and removes every cached row after access rejection", async () => {
    const ctx = context(),
      fetch = vi.fn().mockResolvedValueOnce(page(["private"]));
    const { result } = renderHook(() => useSocialTimeline("posts", fetch), ctx);
    await waitFor(() => expect(result.current.hasLoaded).toBe(true));
    fetch.mockRejectedValueOnce(Error("Offline"));
    await act(async () => expect(await result.current.refetch()).toBe(false));
    expect(result.current.items).toHaveLength(1);
    fetch.mockRejectedValueOnce(
      Object.assign(Error("Forbidden"), { status: 403 })
    );
    await act(async () => expect(await result.current.refetch()).toBe(false));
    expect(result.current.items).toEqual([]);
    expect(result.current.hasLoaded).toBe(false);
    expect(
      ctx.client.getQueryData(["social-window", "reader-a", "posts"])
    ).toBeUndefined();
  });
  it("masks auth resolution and ignores the previous reader's late read and updater", async () => {
    const ctx = context(),
      old = deferred<TimelinePage<Row>>(),
      next = deferred<TimelinePage<Row>>();
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(page(["private-a"]))
      .mockReturnValueOnce(old.promise)
      .mockReturnValueOnce(next.promise);
    const { result, rerender } = renderHook(
      () => useSocialTimeline("posts", fetch),
      ctx
    );
    await waitFor(() => expect(result.current.hasLoaded).toBe(true));
    const previous = result.current;
    act(() => {
      void previous.refetch();
    });
    auth.loading = true;
    rerender();
    expect(result.current.items).toEqual([]);
    expect(previous.isCurrent()).toBe(false);
    auth.loading = false;
    auth.user = { id: "reader-b" };
    rerender();
    await act(async () => old.resolve(page(["late-a"])));
    act(() => previous.updateItems(() => [{ id: "obsolete" }]));
    expect(result.current.items).toEqual([]);
    await act(async () => next.resolve(page(["b"])));
    expect(result.current.items).toEqual([{ id: "b" }]);
  });
  it("waits for a pending read before refreshing a confirmed write", async () => {
    const ctx = context(),
      old = deferred<TimelinePage<Row>>();
    const fetch = vi
      .fn()
      .mockReturnValueOnce(old.promise)
      .mockResolvedValueOnce(page(["published"]));
    const { result } = renderHook(() => useSocialTimeline("posts", fetch), ctx);
    let refresh!: Promise<boolean>;
    act(() => {
      refresh = result.current.refreshAfterWrite();
    });
    expect(fetch).toHaveBeenCalledTimes(1);
    await act(async () => {
      old.resolve(page([]));
      expect(await refresh).toBe(true);
    });
    expect(result.current.items).toEqual([{ id: "published" }]);
    expect(fetch).toHaveBeenCalledTimes(2);
  });
  it("stages fresh insertions on return, updates existing fields and removes omitted rows", async () => {
    const ctx = context(),
      fetch = vi.fn().mockResolvedValueOnce(page(["a", "removed"]));
    const first = renderHook(() => useSocialTimeline("posts", fetch), ctx);
    await waitFor(() => expect(first.result.current.hasLoaded).toBe(true));
    first.unmount();
    fetch.mockResolvedValueOnce(page(["new", "a"]));
    const second = renderHook(() => useSocialTimeline("posts", fetch), ctx);
    await waitFor(() => expect(second.result.current.pendingUpdates).toBe(1));
    expect(second.result.current.items).toEqual([{ id: "a" }]);
    act(() => second.result.current.showUpdates());
    expect(second.result.current.items.map((row) => row.id)).toEqual([
      "new",
      "a",
    ]);
  });
  it.each(["invalid", "", "not a date"])(
    "does not fabricate a relative time for %j",
    (value) => {
      expect(formatActivityTime(value)).toBe("Date unavailable");
    }
  );
  it("distinguishes future clock skew from a measured recent interval", () => {
    expect(
      formatActivityTime(new Date(Date.now() + 60_000).toISOString())
    ).toBe("Recently");
    expect(
      formatActivityTime(new Date(Date.now() - 120_000).toISOString())
    ).toBe("2 minutes ago");
    expect(
      formatActivityTime(new Date(Date.now() - 28 * 86400_000).toISOString())
    ).toBe("4 weeks ago");
  });
});
