export * from "../social-destinations/api";
export { getCurrentAuthUser } from "./data";
export { uploadPostMediaFiles } from "../responsive-composers/api";
import * as destinations from "../social-destinations/api";
import { createPost as createControlledPost } from "../responsive-composers/api";
import { controls, readAccount } from "../responsive-composers/state";
import { setAuthResolving } from "./data";
import type {
  FeedActivity,
  Post,
  CreatePostRequest,
} from "../../../apps/client/src/services/api/social";

const clone = <T>(value: T): T => structuredClone(value);
type Operation = "posts" | "activity";
type Mode = "resolve" | "reject" | "defer" | "forbidden";
const modes = new Map<string, Mode>();
const calls: Array<{
  operation: Operation;
  owner: string | null;
  cursor: string | null;
}> = [];
const pending: Array<{
  operation: Operation;
  cursor: string | null;
  settle: (ok: boolean) => void;
}> = [];
let revision = 0;
const params = new URLSearchParams(location.search);
for (const operation of ["posts", "activity"] as const) {
  const mode = params.get(operation);
  if (mode === "reject" || mode === "defer" || mode === "forbidden")
    modes.set(operation, mode);
}
const count = params.has("empty") ? 0 : params.has("many") ? 45 : 7;
const stamp = "2026-12-12T12:00:00Z";
const person = {
  id: "reader-one",
  display_name: "Taylor Lane",
  avatar_url: null,
};
const book = {
  id: "friend-book",
  title: "A Room of One's Own",
  author: "Virginia Woolf",
  cover_url: "/brack-favicon/favicon-96x96.png",
};
let posts: Post[] = Array.from({ length: count }, (_, index) => ({
  id: `feed-post-${index}`,
  user_id: person.id,
  title:
    index === 0
      ? "A passage to return to"
      : `Reading conversation ${index + 1}`,
  content:
    "I kept thinking about this chapter on my walk home. What makes a scene stay with you?",
  post_type: "text",
  visibility: "public",
  likes_count: 4,
  comments_count: 0,
  share_count: 0,
  created_at: stamp,
  updated_at: stamp,
  user: person,
  media: [],
}));
const kinds: FeedActivity["activity_type"][] = [
  "book_completed",
  "book_started",
  "book_reviewed",
  "followed_user",
  "created_list",
  "earned_badge",
  "post",
];
function activities(): FeedActivity[] {
  const rows: FeedActivity[] = Array.from({ length: count }, (_, index) => ({
    id: `feed-activity-${index}`,
    user_id: person.id,
    user: person,
    activity_type: kinds[index % kinds.length],
    book_id: index % kinds.length < 3 ? book.id : null,
    book:
      index % kinds.length < 3
        ? {
            ...book,
            cover_url:
              params.has("malformed") && index === 1
                ? "/missing-cover.png"
                : book.cover_url,
          }
        : null,
    review_id: index % kinds.length === 2 ? "review-one" : null,
    metadata: {
      rating: params.has("malformed") ? { toString: "invalid" } : 4,
      followed_user_name: "Jordan",
      list_name: "Winter reading",
      badge_title: "A thoughtful reader",
      content: `Reading milestone ${revision}`,
    },
    visibility: "public",
    created_at: params.has("malformed") && index === 0 ? "invalid" : stamp,
  }));
  if (params.has("malformed"))
    rows.push({
      id: "unknown-activity",
      user_id: "",
      user: null,
      activity_type: "__proto__" as FeedActivity["activity_type"],
      visibility: null,
      created_at: "invalid",
      metadata: { content: { unsafe: "object" }, rating: "nonsense" },
    });
  return rows;
}
async function request(operation: Operation, cursor: string | null) {
  calls.push({ operation, cursor, owner: readAccount() });
  const mode =
    modes.get(`${operation}:${cursor ?? "head"}`) ??
    modes.get(operation) ??
    "resolve";
  if (mode === "reject") throw Error(`Synthetic ${operation} read failed`);
  if (mode === "forbidden")
    throw Object.assign(Error("Synthetic access rejected"), { status: 403 });
  if (mode === "defer")
    await new Promise<void>((resolve, reject) =>
      pending.push({
        operation,
        cursor,
        settle: (ok) =>
          ok ? resolve() : reject(Error(`Synthetic ${operation} read failed`)),
      })
    );
}
function page<T>(rows: T[], cursor: string | null, limit: number) {
  const offset = cursor ? Number(cursor.split(":")[1]) : 0;
  const items = clone(rows.slice(offset, offset + limit));
  const has_more = offset + limit < rows.length;
  return {
    items,
    has_more,
    next_cursor: has_more ? `cursor:${offset + limit}` : null,
    caught_up: !has_more,
  };
}
export async function getPostsFeed(cursor: string | null = null, limit = 20) {
  const result = {
    ...page(posts, cursor, limit),
    feed_mode: "following" as const,
  };
  await request("posts", cursor);
  return result;
}
export async function getSocialFeed(limit = 20, cursor: string | null = null) {
  const result = page(activities(), cursor, limit);
  await request("activity", cursor);
  return { ...result, activities: result.items };
}
export async function getPostById(id: string) {
  const post = posts.find((row) => row.id === id);
  if (!post)
    throw Object.assign(Error("Synthetic post unavailable"), { status: 404 });
  return clone(post);
}
export async function createPost(input: CreatePostRequest) {
  const saved = await createControlledPost(input);
  posts = [saved, ...posts];
  revision++;
  return clone(saved);
}
export const fetchActiveBookById = async (id: string) => {
  if (id === book.id)
    throw Object.assign(Error("A friend's private library copy"), {
      status: 403,
    });
  return destinations.fetchActiveBookById();
};
export const feedControls = {
  configure: (operation: Operation, mode: Mode, cursor?: string) =>
    modes.set(cursor ? `${operation}:${cursor}` : operation, mode),
  settle: (operation: Operation, ok = true, cursor?: string) => {
    const index = pending.findIndex(
      (row) =>
        row.operation === operation &&
        (cursor === undefined || row.cursor === cursor)
    );
    if (index < 0) throw Error(`No pending ${operation}`);
    pending.splice(index, 1)[0].settle(ok);
  },
  prepend: () => {
    revision++;
    posts = [
      {
        ...posts[0],
        id: `new-post-${revision}`,
        title: `New conversation ${revision}`,
      },
      ...posts,
    ];
  },
  snapshot: () =>
    clone({
      calls,
      pending: pending.map(({ operation, cursor }) => ({ operation, cursor })),
      revision,
      posts,
    }),
  setAccount: controls.setAccount,
  setAuthResolving,
  configureMutation: controls.configure,
  settleMutation: controls.settle,
  mutationSnapshot: controls.snapshot,
};
