import { booksRepo, progressRepo, journalRepo } from "@/services/local";
import type {
  ReadingHistoryCollection,
  ReadingHistoryData,
} from "@/services/api/activity";
import type { LocalHistory } from "@/lib/readingHistory";
import { historyItems } from "@/lib/readingHistory";

/** Read-only projections. Never hydrate abbreviated history rows into rich journal records. */
export async function readLocalHistory(
  userId: string,
  collection: ReadingHistoryCollection
): Promise<LocalHistory> {
  const [records, books] = await Promise.all([
    collection === "progressLogs"
      ? progressRepo.listRecords(userId, { includeDeleted: true })
      : journalRepo.listRecords(userId, { includeDeleted: true }),
    booksRepo.listRecords(userId, { includeDeleted: true }).then(
      (rows) => ({ rows, error: false }),
      () => ({ rows: [], error: true })
    ),
  ]);
  const ownedBooks = books.rows.filter(
    (row) => row.user_id === userId && row.data.user_id === userId
  );
  const removedBooks = new Set(
    ownedBooks
      .filter(
        (row) =>
          row.status === "deleted" || row.deleted_at || row.data.deleted_at
      )
      .map((row) => row.id)
  );
  const bookMap = new Map(
    ownedBooks
      .filter((row) => !removedBooks.has(row.id))
      .map((row) => [row.id, row.data])
  );
  const owned = records.filter(
    (row) =>
      row.user_id === userId &&
      (!row.data.user_id || row.data.user_id === userId)
  );
  const removed = new Set(
    owned
      .filter(
        (row) =>
          row.status === "deleted" ||
          row.deleted_at ||
          ("deleted_at" in row.data && row.data.deleted_at)
      )
      .map((row) => row.id)
  );
  const visible = owned.filter((row) => !removed.has(row.id));
  const projected = visible.map((row) => {
    const book = bookMap.get(row.data.book_id);
    return {
      ...row.data,
      id: row.id,
      user_id: userId,
      books: book
        ? {
            title: book.title,
            author: book.author ?? null,
            cover_url: book.cover_url ?? null,
          }
        : null,
    };
  });
  const data = {
    progressLogs: [],
    journalEntries: [],
    [collection]: projected,
  } as ReadingHistoryData;
  return {
    items: historyItems(data, collection, userId).map((item) => ({
      ...item,
      source: "device",
    })),
    pending: new Set(
      visible.filter((row) => row.status !== "synced").map((row) => row.id)
    ),
    removed,
    removedBooks,
    metadataUnavailable: books.error,
  };
}
