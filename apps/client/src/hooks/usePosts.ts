import { useCallback, useRef } from "react";
import { toast } from "sonner";
import {
  getPostsFeed,
  togglePostLike as togglePostLikeApi,
} from "@/services/api";
import { useSocialTimeline } from "./useSocialTimeline";
export type { Post } from "@/services/api";

export const usePosts = () => {
  const fetchPage = useCallback(async (cursor: string | null) => {
    const result = await getPostsFeed(cursor, 20);
    return {
      items: result.items ?? [],
      nextCursor: result.next_cursor ?? null,
      hasMore: !!result.has_more,
      caughtUp: !!result.caught_up,
      mode: result.feed_mode,
    };
  }, []);
  const timeline = useSocialTimeline("posts", fetchPage);
  const pending = useRef(new Map<string, () => boolean>());
  const toggleLike = async (postId: string) => {
    const post = timeline.items.find((row) => row.id === postId);
    if (!post || pending.current.get(postId)?.() || !timeline.isCurrent())
      return;
    pending.current.set(postId, timeline.isCurrent);
    timeline.updateItems((rows) =>
      rows.map((row) =>
        row.id === postId
          ? {
              ...row,
              user_has_liked: !row.user_has_liked,
              likes_count: Math.max(
                0,
                (row.likes_count || 0) + (row.user_has_liked ? -1 : 1)
              ),
            }
          : row
      )
    );
    try {
      const result = await togglePostLikeApi(postId);
      if (!timeline.isCurrent()) return;
      timeline.updateItems((rows) =>
        rows.map((row) =>
          row.id === postId
            ? {
                ...row,
                user_has_liked: result.liked,
                likes_count: result.likes_count,
              }
            : row
        )
      );
    } catch {
      if (!timeline.isCurrent()) return;
      timeline.updateItems((rows) =>
        rows.map((row) => (row.id === postId ? post : row))
      );
      toast.error("Failed to update like");
    } finally {
      if (pending.current.get(postId) === timeline.isCurrent)
        pending.current.delete(postId);
    }
  };
  return {
    ...timeline,
    posts: timeline.items,
    feedMode: timeline.mode ?? "following",
    refetchPosts: timeline.refetch,
    refetchPostsAfterWrite: timeline.refreshAfterWrite,
    toggleLike,
  };
};
