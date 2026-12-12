import { useState } from "react";
import { Link } from "react-router-dom";
import { Book, Star, UserPlus, List, Trophy } from "iconoir-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAuth } from "@/hooks/useAuth";
import type { FeedActivity } from "@/hooks/useSocialFeed";
import "./social-feed.css";

interface FeedItemProps {
  activity: FeedActivity;
  formatTimeAgo: (timestamp: string) => string;
}
const text = (value: unknown) =>
  typeof value === "string" && value.trim() ? value.trim() : null;
const id = (value: unknown) =>
  text(value) ? encodeURIComponent(text(value)!) : null;

export const FeedItem = ({ activity, formatTimeAgo }: FeedItemProps) => {
  const { user } = useAuth();
  const [failedCover, setFailedCover] = useState<string | null>(null);
  const name = text(activity.user?.display_name) ?? "A reader";
  const profile = id(activity.user_id);
  const title = text(activity.book?.title);
  const author = text(activity.book?.author);
  const cover = text(activity.book?.cover_url);
  const metadata = (key: string) => text(activity.metadata?.[key]);
  const rawRating = activity.metadata?.rating;
  const rating =
    typeof rawRating === "number" || typeof rawRating === "string"
      ? Number(rawRating)
      : NaN;
  const validRating =
    activity.metadata?.rating !== null &&
    activity.metadata?.rating !== "" &&
    Number.isFinite(rating) &&
    rating >= 0 &&
    rating <= 5;
  const bookId = id(activity.book_id);
  const ownBook = !!bookId && activity.user_id === user?.id;
  const bookHref = ownBook
    ? `/book/${bookId}`
    : title
    ? `/add-book?query=${encodeURIComponent(
        [title, author].filter(Boolean).join(" ")
      )}`
    : null;
  const review =
    activity.activity_type === "book_reviewed" ? id(activity.review_id) : null;
  const kinds = {
    book_started: [Book, "Started reading"],
    book_completed: [Book, "Finished reading"],
    book_reviewed: [Star, "Reviewed a book"],
    followed_user: [UserPlus, "Started following a reader"],
    created_list: [List, "Created a reading list"],
    earned_badge: [Trophy, "Earned a badge"],
    post: [Book, "Shared an update"],
  } as const;
  const [Icon, action] = (Object.prototype.hasOwnProperty.call(
    kinds,
    activity.activity_type
  )
    ? kinds[activity.activity_type]
    : undefined) ?? [Book, "Shared reading activity"];
  const details =
    activity.activity_type === "followed_user"
      ? metadata("followed_user_name")
      : activity.activity_type === "created_list"
      ? metadata("list_name")
      : activity.activity_type === "earned_badge"
      ? metadata("badge_title")
      : null;
  const date = new Date(activity.created_at);
  const initials = name
    .split(/\s+/)
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const person = (
    <>
      <Avatar data-avatar="true" aria-hidden="true">
        <AvatarImage
          src={text(activity.user?.avatar_url) ?? undefined}
          alt=""
        />
        <AvatarFallback className="activity-avatar-fallback">
          {initials}
        </AvatarFallback>
      </Avatar>
      <span className="activity-name">{name}</span>
    </>
  );
  return (
    <article
      className="activity-entry"
      data-social-item={activity.id}
      aria-label={`${name}: ${action}`}
    >
      <header className="activity-entry-header">
        {profile ? (
          <Link className="activity-person" to={`/users/${profile}`}>
            {person}
          </Link>
        ) : (
          <div className="activity-person">{person}</div>
        )}
      </header>
      <div className="activity-entry-body">
        <p>
          <Icon className="activity-kind" aria-hidden="true" />{" "}
          {action}
          {details ? `: ${details}` : ""}
          {activity.activity_type === "book_reviewed" && validRating
            ? ` · ${rating} out of 5`
            : ""}
        </p>
        {title && (
          <div className="activity-book">
            {cover && failedCover !== cover && (
              <img
                className="activity-cover"
                src={cover}
                alt=""
                loading="lazy"
                onError={() => setFailedCover(cover)}
              />
            )}
            <div className="activity-book-text">
              <div className="activity-book-title">{title}</div>
              {author && <div className="activity-book-author">{author}</div>}
            </div>
          </div>
        )}
        {activity.activity_type === "post" && metadata("content") && (
          <p className="activity-post">{metadata("content")}</p>
        )}
        <div className="activity-destinations">
          {bookHref && (
            <Link
              to={bookHref}
              aria-label={`${ownBook ? "Open" : "Find"} ${title ?? "book"}`}
            >
              {ownBook ? "Open book" : "Find book"}
            </Link>
          )}
          {review && <Link to={`/reviews/${review}`}>Read review</Link>}
        </div>
        {Number.isFinite(date.getTime()) ? (
          <time dateTime={date.toISOString()} title={date.toLocaleString()}>
            {formatTimeAgo(activity.created_at)}
          </time>
        ) : (
          <span className="activity-time">Date unavailable</span>
        )}
      </div>
    </article>
  );
};
