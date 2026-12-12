import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { getApiErrorStatus } from "@/services/api/client";

export interface TimelinePage<T> {
  items: T[];
  nextCursor: string | null;
  hasMore: boolean;
  caughtUp: boolean;
  mode?: string;
}
interface TimelineWindow<T> extends TimelinePage<T> {
  pages: number;
}
const unique = <T extends { id: string }>(items: T[]) => [
  ...new Map(items.map((item) => [item.id, item])).values(),
];

/** Reader-owned, memory-only read windows. This does not queue social writes. */
export function useSocialTimeline<T extends { id: string }>(
  kind: string,
  fetchPage: (cursor: string | null) => Promise<TimelinePage<T>>
) {
  const client = useQueryClient();
  const { user, loading: authLoading } = useAuth();
  const reader = authLoading ? null : user?.id ?? null;
  const identity = reader ? `${reader}:${kind}` : null;
  const scope = useRef({ identity });
  if (scope.current.identity !== identity) scope.current = { identity };
  const mounted = useRef(false);
  const sequence = useRef(0);
  const lock = useRef(false);
  const inFlight = useRef<Promise<boolean> | null>(null);
  const failed = useRef<{ append: boolean; cursor: string | null } | null>(
    null
  );
  const anchor = useRef<{ node: HTMLElement; top: number } | null>(null);
  const live = useRef<{ owner: object; window?: TimelineWindow<T> } | null>(
    null
  );
  const [state, setState] = useState<{
    owner: string | null;
    window?: TimelineWindow<T>;
    staged?: TimelineWindow<T>;
    loading: boolean;
    loadingMore: boolean;
    error: string | null;
  }>({ owner: null, loading: false, loadingMore: false, error: null });
  const key = useCallback(
    () => ["social-window", reader, kind],
    [reader, kind]
  );
  const performRead = useCallback(
    async (
      append = false,
      cursor: string | null = null,
      restoring = false
    ): Promise<boolean> => {
      if (
        !reader ||
        !mounted.current ||
        scope.current.identity !== identity ||
        lock.current
      )
        return false;
      const owner = scope.current;
      const token = ++sequence.current;
      const current = () =>
        mounted.current &&
        scope.current === owner &&
        sequence.current === token;
      const retained =
        live.current?.owner === owner
          ? live.current.window
          : client.getQueryData<TimelineWindow<T>>(key());
      lock.current = true;
      setState((previous) => ({
        ...(previous.owner === identity
          ? previous
          : { owner: identity, window: retained }),
        error: null,
        loading: !append,
        loadingMore: append,
      }));
      try {
        let next = append ? cursor : null;
        const pages = append ? 1 : Math.max(1, retained?.pages ?? 1);
        const items: T[] = [];
        let result: TimelinePage<T> | undefined;
        let loaded = 0;
        const cursors = new Set<string | null>();
        do {
          if (cursors.has(next)) throw Error("Repeated feed cursor");
          cursors.add(next);
          result = await fetchPage(next);
          if (!current()) return false;
          items.push(...result.items);
          next = result.nextCursor;
          loaded++;
        } while (loaded < pages && result.hasMore && next);
        const fresh: TimelineWindow<T> = {
          ...result!,
          items: unique(
            append ? [...(retained?.items ?? []), ...items] : items
          ),
          pages: append ? (retained?.pages ?? 0) + loaded : loaded,
        };
        const oldIds = new Set(retained?.items.map((row) => row.id));
        const inserts =
          !append &&
          !!retained &&
          fresh.items.some((row) => !oldIds.has(row.id));
        const reading =
          (document.querySelector<HTMLElement>("[data-app-scroll-container]")
            ?.scrollTop ?? 0) > 120;
        const stage = inserts && (reading || restoring);
        // Refresh existing rows/removals immediately; let the reader choose when to insert new rows.
        const byId = new Map(fresh.items.map((row) => [row.id, row]));
        if (!append && reading) {
          const container = document.querySelector<HTMLElement>(
            "[data-app-scroll-container]"
          );
          const surface = document.querySelector(
            `[data-social-timeline="${
              kind.startsWith("activity") ? "activity" : "posts"
            }"]`
          );
          const candidate = [
            ...(surface?.querySelectorAll<HTMLElement>("[data-social-item]") ??
              []),
          ].find(
            (node) =>
              byId.has(node.dataset.socialItem ?? "") &&
              node.getBoundingClientRect().bottom >
                (container?.getBoundingClientRect().top ?? 0)
          );
          if (candidate)
            anchor.current = {
              node: candidate,
              top: candidate.getBoundingClientRect().top,
            };
        }
        const displayed = stage
          ? {
              ...fresh,
              items: retained!.items.flatMap((row) =>
                byId.has(row.id) ? [byId.get(row.id)!] : []
              ),
            }
          : fresh;
        live.current = { owner, window: displayed };
        client.setQueryData(key(), displayed);
        setState({
          owner: identity,
          window: displayed,
          staged: stage ? fresh : undefined,
          loading: false,
          loadingMore: false,
          error: null,
        });
        failed.current = null;
        return true;
      } catch (error) {
        if (!current()) return false;
        failed.current = { append, cursor };
        const rejected = [401, 403, 404].includes(
          getApiErrorStatus(error) ?? 0
        );
        if (rejected) {
          live.current = { owner };
          client.removeQueries({ queryKey: key(), exact: true });
        }
        setState((previous) => ({
          ...previous,
          owner: identity,
          window: rejected ? undefined : previous.window,
          staged: undefined,
          loading: false,
          loadingMore: false,
          error: `We couldn't load ${append ? "more " : ""}${
            kind.startsWith("activity") ? "activity" : "posts"
          }. Please try again.`,
        }));
        return false;
      } finally {
        if (current()) lock.current = false;
      }
    },
    [client, fetchPage, identity, key, kind, reader]
  );
  const read = useCallback(
    (append = false, cursor: string | null = null, restoring = false) => {
      if (lock.current) return Promise.resolve(false);
      const pending = performRead(append, cursor, restoring);
      inFlight.current = pending;
      void pending.finally(() => {
        if (inFlight.current === pending) inFlight.current = null;
      });
      return pending;
    },
    [performRead]
  );
  useEffect(() => {
    mounted.current = true;
    lock.current = false;
    failed.current = null;
    if (reader) void read(false, null, true);
    return () => {
      mounted.current = false;
      // This is a request generation counter, not a captured DOM reference.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      sequence.current++;
      lock.current = false;
      anchor.current = null;
    };
  }, [read, reader]);
  const visible = state.owner === identity ? state : undefined;
  useLayoutEffect(() => {
    const retained = anchor.current;
    anchor.current = null;
    const container = document.querySelector<HTMLElement>(
      "[data-app-scroll-container]"
    );
    if (retained?.node.isConnected && container)
      container.scrollTop +=
        retained.node.getBoundingClientRect().top - retained.top;
  }, [state.window]);
  const renderScope = scope.current;
  const window = reader
    ? visible?.window ?? client.getQueryData<TimelineWindow<T>>(key())
    : undefined;
  const updateItems = (update: (items: T[]) => T[]) => {
    if (!reader || scope.current !== renderScope || !mounted.current) return;
    const saved =
      live.current?.owner === renderScope
        ? live.current.window
        : client.getQueryData<TimelineWindow<T>>(key());
    if (saved) {
      const updated = { ...saved, items: update(saved.items) };
      live.current = { owner: renderScope, window: updated };
      client.setQueryData(key(), updated);
    }
    setState((previous) =>
      previous.owner === identity
        ? {
            ...previous,
            window: previous.window
              ? { ...previous.window, items: update(previous.window.items) }
              : undefined,
            staged: previous.staged
              ? { ...previous.staged, items: update(previous.staged.items) }
              : undefined,
          }
        : previous
    );
  };
  const showUpdates = () => {
    if (!visible?.staged || !reader) return;
    live.current = { owner: renderScope, window: visible.staged };
    client.setQueryData(key(), visible.staged);
    setState({ ...visible, window: visible.staged, staged: undefined });
    document
      .querySelector<HTMLElement>("[data-app-scroll-container]")
      ?.scrollTo({ top: 0 });
  };
  return {
    items: window?.items ?? [],
    hasLoaded: !!window,
    loading: !!authLoading || (!!reader && (visible?.loading ?? !window)),
    loadingMore: visible?.loadingMore ?? false,
    error: visible?.error ?? null,
    hasMore: window?.hasMore ?? false,
    caughtUp: window?.caughtUp ?? false,
    mode: window?.mode,
    pendingUpdates:
      visible?.staged?.items.filter(
        (row) => !window?.items.some((old) => old.id === row.id)
      ).length ?? 0,
    showUpdates,
    updateItems,
    refetch: () => read(),
    refreshAfterWrite: async () => {
      const owner = scope.current;
      await inFlight.current;
      if (!mounted.current || scope.current !== owner) return false;
      return read();
    },
    loadMore: () => {
      if (window?.hasMore && window.nextCursor)
        void read(true, window.nextCursor);
    },
    retryLastRequest: () =>
      failed.current
        ? read(failed.current.append, failed.current.cursor)
        : read(),
    isCurrent: () =>
      mounted.current && scope.current === renderScope && !!reader,
  };
}
