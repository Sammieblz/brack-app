import { useSocialFeed } from "@/hooks/useSocialFeed";
import { FeedItem } from "./FeedItem";
import { Button } from "@/components/ui/button";
import {
  LoadingError,
  LoadingRegion,
} from "@/components/loading/LoadingRegion";
import { FeedSkeleton } from "@/components/skeletons/FeedSkeleton";
import { EmptyActivity } from "@/components/empty/EmptyActivity";

export const ActivityFeed = () => {
  return <ActivityFeedContent feed={useSocialFeed()} />;
};

export const ActivityFeedContent = ({
  feed,
}: {
  feed: ReturnType<typeof useSocialFeed>;
}) => {
  const {
    activities,
    loading,
    hasLoaded,
    error,
    loadingMore,
    hasMore,
    caughtUp,
    loadMore,
    formatTimeAgo,
    retryLastRequest,
  } = feed;

  if (!hasLoaded) {
    return (
      <LoadingRegion loading={loading} label="Loading activity">
        {error && <LoadingError message={error} onRetry={retryLastRequest} />}
        {loading && <FeedSkeleton />}
      </LoadingRegion>
    );
  }

  if (activities.length === 0) {
    return (
      <LoadingRegion
        loading={false}
        refreshing={loading}
        label="Loading activity"
        className="space-y-4"
      >
        {error && <LoadingError message={error} onRetry={retryLastRequest} />}
        {feed.pendingUpdates > 0 ? (
          <Button variant="outline" onClick={feed.showUpdates}>
            Show {feed.pendingUpdates} new updates
          </Button>
        ) : (
          <EmptyActivity />
        )}
        <div className="rounded-md border border-dashed border-border/70 p-4 text-center">
          <p className="font-sans text-sm text-muted-foreground">
            Activity now only shows mutual-follow friends who have reading
            activity enabled.
          </p>
        </div>
      </LoadingRegion>
    );
  }

  return (
    <LoadingRegion
      loading={false}
      refreshing={loading}
      label="Loading activity"
      className="space-y-4"
    >
      {error && <LoadingError message={error} onRetry={retryLastRequest} />}
      <div className="activity-stream">
        {activities.map((activity) => (
          <FeedItem
            key={activity.id}
            activity={activity}
            formatTimeAgo={formatTimeAgo}
          />
        ))}
      </div>

      {feed.pendingUpdates > 0 && (
        <Button variant="outline" onClick={feed.showUpdates}>
          Show {feed.pendingUpdates} new updates
        </Button>
      )}
      {hasMore && (
        <div className="flex justify-center pt-6">
          <Button
            variant="outline"
            onClick={loadMore}
            disabled={loading || loadingMore || feed.pendingUpdates > 0}
          >
            {loadingMore ? <>Loading...</> : "Load more activity"}
          </Button>
        </div>
      )}

      {!hasMore && caughtUp && (
        <div className="rounded-md border border-dashed border-border/70 p-4 text-center">
          <p className="font-sans text-sm text-muted-foreground">
            You're caught up with friend activity.
          </p>
        </div>
      )}
    </LoadingRegion>
  );
};
