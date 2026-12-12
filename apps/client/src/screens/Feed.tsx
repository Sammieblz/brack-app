import { useRef, useState } from "react";
import { ActivityFeedContent } from "@/components/social/ActivityFeed";
import {
  CreatePostDialog,
  CreatePostDialogTrigger,
} from "@/components/social/CreatePostDialog";
import { MobileHeader } from "@/components/MobileHeader";
import { MobileLayout } from "@/components/MobileLayout";
import { NativeHeader } from "@/components/NativeHeader";
import { PostCard } from "@/components/social/PostCard";
import { PostCardSkeleton } from "@/components/skeletons/PostCardSkeleton";
import { PullToRefresh } from "@/components/PullToRefresh";
import { Button } from "@/components/ui/button";
import { PremiumEmptyState } from "@/components/empty/PremiumEmptyState";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useIsMobile } from "@/hooks/use-mobile";
import { usePosts } from "@/hooks/usePosts";
import { useSocialFeed } from "@/hooks/useSocialFeed";
import { useAuth } from "@/hooks/useAuth";
import { useQueryClient } from "@tanstack/react-query";
import "@/components/social/social-feed.css";
import {
  LoadingError,
  LoadingRegion,
} from "@/components/loading/LoadingRegion";

const Feed = () => {
  const client = useQueryClient();
  const { user, loading: authLoading } = useAuth();
  const reader = authLoading ? null : user?.id ?? null;
  const viewKey = ["feed-view", reader];
  const [selection, setSelection] = useState<{
    reader: string | null;
    tab: string;
  }>({ reader, tab: client.getQueryData<string>(viewKey) ?? "posts" });
  const activeTab =
    selection.reader === reader
      ? selection.tab
      : client.getQueryData<string>(viewKey) ?? "posts";
  const setActiveTab = (tab: string) => {
    client.setQueryData(viewKey, tab);
    setSelection({ reader, tab });
  };
  const [createOpen, setCreateOpen] = useState(false);
  const createTriggerRef = useRef<HTMLButtonElement>(null);
  const isMobile = useIsMobile();
  const activityFeed = useSocialFeed();
  const { refetchFeed, refetchFeedAfterWrite } = activityFeed;
  const {
    posts,
    loading: postsLoading,
    hasLoaded: postsLoaded,
    error: postsError,
    loadingMore: postsLoadingMore,
    hasMore: postsHasMore,
    caughtUp,
    feedMode,
    refetchPosts,
    refetchPostsAfterWrite,
    retryLastRequest,
    loadMore,
    toggleLike,
    pendingUpdates,
    showUpdates,
  } = usePosts();

  const handleRefresh = async () => {
    return activeTab === "activity" ? refetchFeed() : refetchPosts();
  };

  const createAction = (
    <CreatePostDialogTrigger
      ref={createTriggerRef}
      compact={isMobile}
      onClick={() => setCreateOpen(true)}
    />
  );

  return (
    <MobileLayout
      scrollRestoration={{
        key: `/feed:${reader ?? "resolving"}:${activeTab}`,
        ready: activeTab === "activity" ? activityFeed.hasLoaded : postsLoaded,
      }}
    >
      {isMobile ? (
        <MobileHeader title="Feed" action={createAction} />
      ) : (
        <NativeHeader
          title="Feed"
          subtitle="Posts and reading updates from your community"
          action={createAction}
          showUtilityActions
        />
      )}
      <CreatePostDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        trigger={null}
        returnFocusRef={createTriggerRef}
        onPostCreated={() => {
          void refetchFeedAfterWrite();
          void refetchPostsAfterWrite();
        }}
      />

      <PullToRefresh onRefresh={handleRefresh}>
        <div className="app-page feed-page">
          <section className="feed-frame" aria-label="Community feed">
            <Tabs
              value={activeTab}
              onValueChange={setActiveTab}
              className="w-full"
            >
              <div className="feed-controls">
                <TabsList className="feed-tabs" aria-label="Feed views">
                  <TabsTrigger value="posts">Posts</TabsTrigger>
                  <TabsTrigger value="activity">Activity</TabsTrigger>
                </TabsList>
                <Button
                  variant="ghost"
                  disabled={
                    activeTab === "activity"
                      ? activityFeed.loading
                      : postsLoading
                  }
                  onClick={() => {
                    void handleRefresh();
                  }}
                >
                  Refresh
                </Button>
              </div>
              <p className="feed-scope">
                {activeTab === "activity"
                  ? "Friends' reading updates."
                  : feedMode === "discovery"
                  ? "Discover conversations from other readers."
                  : "Conversations from you and the readers you follow."}
              </p>

              <TabsContent
                value="posts"
                data-social-timeline="posts"
                forceMount
                hidden={activeTab !== "posts"}
                className="mt-4 space-y-3"
              >
                <LoadingRegion
                  loading={postsLoading && !postsLoaded}
                  refreshing={postsLoading && postsLoaded}
                  label="Loading posts"
                  className="space-y-3"
                >
                  {postsError && (
                    <LoadingError
                      message={postsError}
                      onRetry={retryLastRequest}
                    />
                  )}
                  {postsLoading && !postsLoaded ? (
                    <>
                      <PostCardSkeleton />
                      <PostCardSkeleton />
                    </>
                  ) : !postsLoaded ? null : posts.length === 0 ? (
                    pendingUpdates > 0 ? null : (
                      <EmptyFeedState />
                    )
                  ) : (
                    posts.map((post) => (
                      <div key={post.id} data-social-item={post.id}>
                        <PostCard
                          post={post}
                          active={activeTab === "posts"}
                          onLike={toggleLike}
                          onDelete={refetchPosts}
                          onBlocked={refetchPosts}
                        />
                      </div>
                    ))
                  )}

                  {pendingUpdates > 0 && (
                    <>
                      <p role="status" className="sr-only">
                        {pendingUpdates} new posts available.
                      </p>
                      <Button variant="outline" onClick={showUpdates}>
                        Show {pendingUpdates} new{" "}
                        {pendingUpdates === 1 ? "post" : "posts"}
                      </Button>
                    </>
                  )}
                  {postsLoaded && posts.length > 0 && (
                    <FeedPaginationState
                      hasMore={postsHasMore}
                      loading={
                        postsLoadingMore || postsLoading || pendingUpdates > 0
                      }
                      caughtUp={caughtUp}
                      feedMode={feedMode}
                      onLoadMore={loadMore}
                    />
                  )}
                </LoadingRegion>
              </TabsContent>

              <TabsContent
                value="activity"
                className="mt-4"
                data-social-timeline="activity"
              >
                <ActivityFeedContent feed={activityFeed} />
              </TabsContent>
            </Tabs>
            <details className="feed-help">
              <summary>About your feed</summary>
              <p>
                Posts start with the readers you follow; discovery appears when
                there is more to explore. Reading activity is shared by
                mutual-follow friends with activity sharing enabled.
              </p>
              <p>
                Share a passage, a reading update, or a question with other
                readers.
              </p>
            </details>
          </section>
        </div>
      </PullToRefresh>
    </MobileLayout>
  );
};

const FeedPaginationState = ({
  hasMore,
  loading,
  caughtUp,
  feedMode,
  onLoadMore,
}: {
  hasMore: boolean;
  loading: boolean;
  caughtUp: boolean;
  feedMode: string;
  onLoadMore: () => void;
}) => {
  if (hasMore) {
    return (
      <div className="flex justify-center py-4">
        <Button variant="outline" onClick={onLoadMore} disabled={loading}>
          {loading ? "Loading..." : "Load more posts"}
        </Button>
      </div>
    );
  }

  if (!caughtUp) return null;

  return (
    <PremiumEmptyState
      asset="syncReviewClear"
      title="You're caught up"
      description={
        <>
          {feedMode === "discovery"
            ? "You've reached the end of current discovery posts. Follow more readers or start a new conversation."
            : "No more posts from your network right now. Brack will surface discovery posts when there is more to explore."}
        </>
      }
      size="compact"
      className="border-dashed"
    />
  );
};

const EmptyFeedState = () => (
  <PremiumEmptyState
    asset="emptyFeed"
    title="No posts yet"
    description="Start the community feed with a reading update, recommendation, or thought from your current book."
  />
);

export default Feed;
