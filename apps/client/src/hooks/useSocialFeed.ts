import { useCallback } from "react";
import { getSocialFeed, type FeedActivity } from "@/services/api";
import { useSocialTimeline } from "./useSocialTimeline";
export type { FeedActivity };

export function formatActivityTime(timestamp: string) {
  const elapsed = Date.now() - new Date(timestamp).getTime();
  if (!Number.isFinite(elapsed)) return "Date unavailable";
  if (elapsed < 0) return "Recently";
  const minutes = Math.floor(elapsed / 60_000);
  if (minutes < 1) return "Just now";
  const [value, unit] =
    minutes < 60
      ? [minutes, "minute"]
      : minutes < 1440
      ? [Math.floor(minutes / 60), "hour"]
      : minutes < 10080
      ? [Math.floor(minutes / 1440), "day"]
      : minutes < 43200
      ? [Math.floor(minutes / 10080), "week"]
      : [Math.floor(minutes / 43200), "month"];
  return `${value} ${unit}${value === 1 ? "" : "s"} ago`;
}
export const useSocialFeed = (limit = 20) => {
  const fetchPage = useCallback(
    async (cursor: string | null) => {
      const result = await getSocialFeed(limit, cursor);
      return {
        items: result.activities ?? [],
        nextCursor: result.next_cursor ?? null,
        hasMore: !!result.has_more,
        caughtUp: !!result.caught_up,
      };
    },
    [limit]
  );
  const timeline = useSocialTimeline(`activity:${limit}`, fetchPage);
  return {
    ...timeline,
    activities: timeline.items,
    refetchFeed: timeline.refetch,
    refetchFeedAfterWrite: timeline.refreshAfterWrite,
    formatTimeAgo: formatActivityTime,
  };
};
