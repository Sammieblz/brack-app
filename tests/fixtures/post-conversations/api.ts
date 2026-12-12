export * from "../social-destinations/api";
export { getCurrentAuthUser } from "../social-feed/data";
import { readAccount, controls } from "../responsive-composers/state";
import { setAuthResolving } from "../social-feed/data";
import type { Post } from "../../../apps/client/src/services/api/social";
const clone = <T>(value: T): T => structuredClone(value);
type Operation =
  | "feed"
  | "detail"
  | "profile"
  | "like"
  | "share"
  | "delete"
  | "block"
  | "clipboard"
  | "support-open";
type Mode = "resolve" | "reject" | "defer" | "forbidden";
const modes = new Map<Operation, Mode>();
const calls: Array<{
  operation: Operation;
  reader: string | null;
  id?: string;
  target?: string;
}> = [];
const pending: Array<{
  operation: Operation;
  resolve: () => void;
  reject: () => void;
}> = [];
const params = new URLSearchParams(location.search);
const stamp = "2026-12-12T12:00:00Z";
const person = {
  id: "reader-one",
  display_name: "Taylor Lane",
  avatar_url: null,
};
const book = {
  id: "friend-copy",
  title: "A Room of One's Own",
  author: "Virginia Woolf",
  cover_url: "/brack-favicon/favicon-96x96.png",
};
const posts: Post[] = [
  {
    id: "post-reading",
    user_id: person.id,
    user: person,
    title: "A passage to return to",
    content:
      "I kept thinking about this chapter on my walk home. What makes a scene stay with you?",
    post_type: "book",
    book_id: book.id,
    book,
    visibility: "public",
    likes_count: 4,
    user_has_liked: true,
    comments_count: 1,
    share_count: 2,
    created_at: stamp,
    updated_at: stamp,
    share_url: "https://brack-app.com/posts/post-reading",
    media: [
      {
        id: "media-landscape",
        storage_path: "reader-one/landscape.svg",
        signed_url: params.has("broken")
          ? "/missing-post-image.png"
          : "/public/post-landscape.svg",
        media_type: "image",
        mime_type: "image/svg+xml",
        size_bytes: 800,
        width: 1200,
        height: 800,
      },
    ],
  },
  {
    id: "post-club",
    user_id: person.id,
    user: person,
    title: "Read together",
    content: "What would you like to read with the Chapter Circle next?",
    post_type: "club",
    club_id: "club-one",
    club: {
      id: "club-one",
      name: "The Chapter Circle",
      description: "A reading group",
    },
    visibility: "followers",
    likes_count: 0,
    user_has_liked: false,
    comments_count: 0,
    share_count: 0,
    created_at: stamp,
    updated_at: stamp,
    media: [],
  },
];
const liked = new Map<string, Set<string>>([
  ["shell-reader", new Set(["post-reading"])],
]);
const blocked = new Map<string, Set<string>>();
async function request(operation: Operation, id?: string, target?: string) {
  const reader = readAccount();
  calls.push({ operation, reader, id, target });
  const mode = modes.get(operation) ?? "resolve";
  if (mode === "reject") throw Error(`Synthetic ${operation} failed`);
  if (mode === "forbidden")
    throw Object.assign(Error("Synthetic access rejected"), { status: 403 });
  if (mode === "defer")
    await new Promise<void>((resolve, reject) =>
      pending.push({
        operation,
        resolve,
        reject: () => reject(Error(`Synthetic ${operation} failed`)),
      })
    );
  return reader;
}
const visible = (reader: string | null) =>
  posts.filter(
    (row) => !row.deleted_at && !blocked.get(reader ?? "")?.has(row.user_id)
  );
const forReader = (post: Post, reader: string | null) => ({
  ...clone(post),
  user_has_liked: liked.get(reader ?? "")?.has(post.id) ?? false,
});
export async function getPostsFeed() {
  const reader = await request("feed");
  return {
    items: visible(reader).map((row) => forReader(row, reader)),
    next_cursor: null,
    has_more: false,
    caught_up: true,
    feed_mode: "following" as const,
  };
}
export async function getPostById(id: string) {
  const reader = await request("detail", id);
  const post = visible(reader).find((row) => row.id === id);
  if (!post)
    throw Object.assign(Error("Synthetic post unavailable"), { status: 404 });
  return forReader(post, reader);
}
export async function fetchUserProfileTabData(id: string) {
  const reader = await request("profile", id);
  return {
    books: [],
    clubs: [],
    posts: visible(reader)
      .filter((row) => row.user_id === id)
      .map((row) => {
        // Match profiles.ts's table projection, rather than silently giving the
        // profile the richer signed-media/current-reaction detail response.
        const projection = clone(row);
        delete projection.media;
        delete projection.user_has_liked;
        delete projection.share_url;
        delete projection.club;
        return { ...projection, profiles: row.user, books: row.book };
      }),
  };
}
export async function togglePostLike(id: string) {
  const reader = await request("like", id);
  if (!reader) throw Error("Synthetic sign-in required");
  const post = posts.find((row) => row.id === id && !row.deleted_at);
  if (!post) throw Error("Synthetic post unavailable");
  const set = liked.get(reader) ?? new Set<string>();
  const wasLiked = set.has(id);
  if (wasLiked) set.delete(id);
  else set.add(id);
  liked.set(reader, set);
  post.likes_count = Math.max(0, post.likes_count + (wasLiked ? -1 : 1));
  return { liked: !wasLiked, likes_count: post.likes_count };
}
export async function sharePost(id: string, target?: string) {
  await request("share", id, target);
  const post = posts.find((row) => row.id === id)!;
  post.share_count++;
  return {
    share_url: `https://brack-app.com/posts/${id}`,
    share_count: post.share_count,
  };
}
export async function deletePost(id: string) {
  await request("delete", id);
  const post = posts.find((row) => row.id === id);
  if (post) post.deleted_at = stamp;
}
export async function blockUser(id: string) {
  const reader = await request("block", id);
  const set = blocked.get(reader ?? "") ?? new Set<string>();
  set.add(id);
  blocked.set(reader ?? "", set);
}
export const fetchActiveBookById = async (id: string) => {
  if (id !== book.id || readAccount() !== person.id)
    throw Object.assign(Error("Synthetic private library copy"), {
      status: 403,
    });
  return {
    ...book,
    user_id: person.id,
    status: "reading",
    current_page: 40,
    pages: 240,
    created_at: stamp,
    updated_at: stamp,
  };
};
export const postControls = {
  external: (operation: "clipboard" | "support-open", value: string) =>
    request(operation, value),
  configure: (operation: Operation, mode: Mode) => modes.set(operation, mode),
  settle: (operation: Operation, ok = true) => {
    const index = pending.findIndex((row) => row.operation === operation);
    if (index < 0) throw Error(`No pending ${operation}`);
    const [row] = pending.splice(index, 1);
    if (ok) row.resolve();
    else row.reject();
  },
  snapshot: () =>
    clone({
      calls,
      pending: pending.map((row) => row.operation),
      posts,
      liked: [...liked.entries()].map(([reader, ids]) => ({
        reader,
        ids: [...ids],
      })),
    }),
  setAccount: controls.setAccount,
  setAuthResolving,
};
