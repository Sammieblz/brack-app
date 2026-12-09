import { format, parseISO } from "date-fns";
import type {
  ReadingHistoryCollection,
  ReadingHistoryData,
  ReadingHistoryProgressLog,
  ReadingHistoryJournalEntry,
} from "@/services/api/activity";

export interface HistoryItem {
  id: string;
  bookId: string;
  book: {
    title: string;
    author: string | null;
    cover_url: string | null;
  } | null;
  collection: ReadingHistoryCollection;
  type: string;
  at: string;
  title: string | null;
  text: string;
  page: number | null;
  minutes: number | null;
  chapter: number | null;
  paragraph: number | null;
  tags: string[];
  source: "device" | "online";
}
export interface LocalHistory {
  items: HistoryItem[];
  pending: Set<string>;
  removed: Set<string>;
  removedBooks: Set<string>;
  metadataUnavailable: boolean;
}
export function historyItems(
  data: ReadingHistoryData,
  collection: ReadingHistoryCollection,
  userId: string
): HistoryItem[] {
  return data[collection]
    .filter((row) => !row.user_id || row.user_id === userId)
    .map((row) => {
      const log = collection === "progressLogs";
      const progress = row as ReadingHistoryProgressLog,
        journal = row as ReadingHistoryJournalEntry;
      return {
        id: row.id,
        bookId: typeof row.book_id === "string" ? row.book_id : "",
        book: row.books,
        collection,
        type: (log ? progress.log_type : journal.entry_type) ?? "unknown",
        at: (log ? progress.logged_at : journal.created_at) ?? "",
        title: log ? null : journal.title ?? null,
        text: (log ? progress.notes : journal.content) ?? "",
        page: (log ? progress.page_number : journal.page_reference) ?? null,
        minutes: log ? progress.time_spent_minutes ?? null : null,
        chapter: log ? progress.chapter_number ?? null : null,
        paragraph: log ? progress.paragraph_number ?? null : null,
        tags: log
          ? []
          : (Array.isArray(journal.tags) ? journal.tags : []).filter(
              (tag) => typeof tag === "string"
            ),
        source: "online",
      };
    });
}
export function historyTimestamp(value: string): number | null {
  const stamp =
    typeof value === "string" && /^\d{4}-\d{2}-\d{2}(?:[T ].*)?$/.test(value)
      ? parseISO(value).getTime()
      : NaN;
  return Number.isFinite(stamp) ? stamp : null;
}
export function historyDate(value: string) {
  const stamp = historyTimestamp(value);
  return stamp === null
    ? {
        day: "unknown",
        label: "Date unavailable",
        full: "date unavailable",
        time: null,
      }
    : {
        day: format(stamp, "yyyy-MM-dd"),
        label: format(stamp, "EEEE, MMMM d, yyyy"),
        full: format(stamp, /^\d{4}-\d{2}-\d{2}$/.test(value) ? "PP" : "PPp"),
        time: /^\d{4}-\d{2}-\d{2}$/.test(value) ? null : format(stamp, "p"),
      };
}
export function mergeHistory(
  local: LocalHistory | null,
  online: HistoryItem[]
): HistoryItem[] {
  const items = new Map((local?.items ?? []).map((item) => [item.id, item]));
  for (const item of online)
    if (!local?.pending.has(item.id)) items.set(item.id, item);
  return [...items.values()]
    .filter((item) => !local?.removed.has(item.id))
    .map((item) =>
      local?.removedBooks.has(item.bookId) ? { ...item, book: null } : item
    )
    .sort(
      (a, b) =>
        (historyTimestamp(b.at) ?? -Infinity) -
          (historyTimestamp(a.at) ?? -Infinity) || b.id.localeCompare(a.id)
    );
}
export function matchesHistory(
  item: HistoryItem,
  search: string,
  type: string
) {
  const query = search.trim().toLocaleLowerCase();
  return (
    (type === "all" || item.type === type) &&
    (!query ||
      [
        item.book?.title,
        item.book?.author,
        item.title,
        item.text,
        ...item.tags,
      ].some((value) => value?.toLocaleLowerCase().includes(query)))
  );
}
export function historyDestination(
  item: Pick<HistoryItem, "bookId" | "collection" | "id">
) {
  const params = new URLSearchParams({
    tab: item.collection === "progressLogs" ? "logs" : "journal",
    record: item.id,
  });
  return `/book/${encodeURIComponent(item.bookId)}?${params}`;
}
