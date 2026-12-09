import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import {
  fetchReadingHistory,
  HISTORY_PAGE_SIZE,
  type ReadingHistoryCollection,
} from "@/services/api";
import { getApiErrorStatus } from "@/services/api/client";
import { readLocalHistory } from "@/services/readingHistory";
import { isConnectivityAvailable } from "@/services/connectivity";
import {
  historyItems,
  mergeHistory,
  type HistoryItem,
  type LocalHistory,
} from "@/lib/readingHistory";

interface HistoryState {
  owner?: string;
  items: HistoryItem[];
  loaded: boolean;
  pending: boolean;
  hasMore: boolean;
  error: string | null;
  deviceLoaded: boolean;
  onlineLoaded: boolean;
  offline: boolean;
}
const empty: HistoryState = {
  items: [],
  loaded: false,
  pending: false,
  hasMore: false,
  error: null,
  deviceLoaded: false,
  onlineLoaded: false,
  offline: false,
};
interface HistoryWindow {
  items: HistoryItem[];
  offset: number;
  hasMore: boolean;
  rejected?: boolean;
}
/** Each collection owns its read/error/paging lifecycle; a journal failure cannot erase logs. */
export function useReadingHistory(collection: ReadingHistoryCollection) {
  const queryClient = useQueryClient();
  const { user, loading } = useAuth();
  const reader = loading ? undefined : user?.id;
  const identity = reader ? `${reader}:${collection}` : undefined;
  const scope = useRef({ identity });
  if (scope.current.identity !== identity) scope.current = { identity };
  const mounted = useRef(false),
    request = useRef(0),
    lock = useRef(false);
  const cache = useRef<{
    owner?: string;
    online: HistoryItem[];
    local: LocalHistory | null;
    offset: number;
    rejected: boolean;
    hasMore: boolean;
  }>({ online: [], local: null, offset: 0, rejected: false, hasMore: false });
  const [state, setState] = useState<HistoryState>(empty);
  const read = useCallback(
    async (append = false) => {
      if (
        !reader ||
        !identity ||
        !mounted.current ||
        scope.current.identity !== identity ||
        lock.current
      )
        return;
      const queryKey = ["reading-history-window", reader, collection] as const;
      const retained = queryClient.getQueryData<HistoryWindow>(queryKey);
      if (cache.current.owner !== identity)
        cache.current = {
          owner: identity,
          online: retained?.items ?? [],
          local: null,
          offset: retained?.offset ?? 0,
          rejected:retained?.rejected ?? false,
          hasMore: retained?.hasMore ?? false,
        };
      const owner = scope.current;
      request.current += 1;
      const token = request.current;
      const current = () =>
        mounted.current && scope.current === owner && request.current === token;
      lock.current = true;
      setState((previous) => ({
        ...(previous.owner === identity
          ? previous
          : {
              ...empty,
              onlineLoaded: !!retained,
              hasMore: cache.current.hasMore,
            }),
        owner: identity,
        pending: true,
        error: null,
      }));
      let localError = false;
      const publish = (patch: Partial<HistoryState> = {}) => {
        if (!current()) return;
        setState((previous) => ({
          ...(previous.owner === identity ? previous : empty),
          owner: identity,
          items: mergeHistory(cache.current.local, cache.current.online),
          ...patch,
        }));
      };
      try {
        try {
          const local = await readLocalHistory(reader, collection);
          if (!current()) return;
          cache.current.local = local;
          if (!cache.current.rejected)
            publish({ loaded: true, deviceLoaded: true });
        } catch {
          localError = true;
        }
        if (!current()) return;
        if (!isConnectivityAvailable()) {
          if (cache.current.rejected) {
            setState({
              ...empty,
              owner: identity,
              error: "Sign in again before reading this history.",
            });
            return;
          }
          publish({
            pending: false,
            offline: true,
            error: localError
              ? "History saved on this device could not be read. Retry when available."
              : cache.current.local?.metadataUnavailable
              ? "Some saved book details could not be read."
              : null,
          });
          return;
        }
        let offset = append ? cache.current.offset : 0;
        const pages = append
          ? 1
          : Math.max(1, Math.ceil(cache.current.offset / HISTORY_PAGE_SIZE));
        const incoming: HistoryItem[] = [];
        let hasMore = false;
        for (let page = 0; page < pages; page++) {
          const response = await fetchReadingHistory(reader, {
            collection,
            offset,
          });
          if (!current()) return;
          if (response.failures?.[collection])
            throw response.failures[collection];
          incoming.push(...historyItems(response, collection, reader));
          offset += HISTORY_PAGE_SIZE;
          hasMore = !!response.hasMore?.[collection];
          if (!hasMore) break;
        }
        // Re-read after the request: captures/tombstones saved while it waited win.
        try {
          const latest = await readLocalHistory(reader, collection);
          if (!current()) return;
          cache.current.local = latest;
          localError = false;
        } catch {
          localError = true;
        }
        if (!current()) return;
        cache.current.online = [
          ...new Map(
            (append ? [...cache.current.online, ...incoming] : incoming).map(
              (item) => [item.id, item]
            )
          ).values(),
        ];
        cache.current.offset = offset;
        cache.current.hasMore = hasMore;
        cache.current.rejected = false;
        queryClient.setQueryData<HistoryWindow>(queryKey, {
          items: cache.current.online,
          offset,
          hasMore,
        });
        publish({
          loaded: true,
          pending: false,
          offline: false,
          deviceLoaded: !!cache.current.local,
          onlineLoaded: true,
          hasMore,
          error: localError
            ? "Online history loaded. Some entries saved on this device could not be read."
            : cache.current.local?.metadataUnavailable
            ? "Some saved book details could not be read."
            : null,
        });
      } catch (error) {
        if (!current()) return;
        if ([401, 403, 404].includes(getApiErrorStatus(error) ?? 0)) {
          cache.current.rejected = true;
          cache.current.online = [];
          queryClient.setQueryData<HistoryWindow>(queryKey,{items:[],offset:0,hasMore:false,rejected:true});
          setState({
            ...empty,
            owner: identity,
            error: "Sign in again before reading this history.",
          });
        } else
          publish({
            pending: false,
            error:
              "Online history could not be refreshed. Available entries remain below; retry this read.",
          });
      } finally {
        if (current()) lock.current = false;
      }
    },
    [collection, identity, reader, queryClient]
  );
  useEffect(() => {
    mounted.current = true;
    lock.current = false;
    void read();
    return () => {
      mounted.current = false;
      request.current += 1;
      lock.current = false;
    };
  }, [read]);
  const current = reader && state.owner === identity;
  const visible = current ? state : empty;
  return {
    ...visible,
    loading: !!reader && (!current || (visible.pending && !visible.loaded)),
    refreshing: visible.pending && visible.loaded,
    refetch: () => read(),
    loadMore: () => read(true),
  };
}
