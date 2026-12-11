import {
  emitBooksChanged,
  getCurrentAuthUser,
  invalidateBooksCache,
} from "@/services/api";
import { booksRepo, createLocalId, journalRepo } from "@/services/local";
import { toast } from "sonner";
import type { Book } from "@/types";
import type { JournalEntry } from "@/services/api/journal";
import type { LocalRecord } from "@/services/sync/types";
import { readingCoreSync } from "@/services/sync/engine";
import { isConnectivityAvailable } from "@/services/connectivity";
import { findExistingLibraryBook } from "@/utils/bookIdentity";
import { trackCoreEvent } from "@/services/telemetry";
import { BookEditorValidationError, validateEditedBook } from "@/lib/bookEditor";
import { BookCreateUncertainError } from "@/lib/bookAcquisition";

interface BookUpdateOptions {
  expectedUserId?: string;
  isCurrent?: () => boolean;
}

/**
 * Legacy compatibility wrapper for simple network-only operations.
 * Prefer the domain operations below for durable offline sync.
 */
export async function executeWithOfflineQueue<T>(
  operation: () => Promise<T>,
  queueAction?: unknown
): Promise<T> {
  // If online, execute directly
  if (isConnectivityAvailable()) {
    return await operation();
  }

  // Legacy callers may still pass a queue descriptor; durable sync is handled
  // by the domain repositories below, not by this wrapper.
  if (queueAction) {
    toast.info("You're offline. This action will sync when you're back online.");
    return Promise.resolve() as T;
  }

  // If offline but no queue action, throw error
  throw new Error("Operation requires network connection");
}

const asBook = (bookData: Record<string, unknown>, userId: string): Book => {
  const timestamp = new Date().toISOString();
  return {
    id: typeof bookData.id === "string" ? bookData.id : createLocalId(),
    user_id: userId,
    title: String(bookData.title || "Untitled book"),
    author: (bookData.author as string | null) ?? null,
    isbn: (bookData.isbn as string | null) ?? null,
    genre: (bookData.genre as string | null) ?? null,
    pages: (bookData.pages as number | null) ?? null,
    chapters: (bookData.chapters as number | null) ?? null,
    cover_url: (bookData.cover_url as string | null) ?? null,
    description: (bookData.description as string | null) ?? null,
    status: String(bookData.status || "to_read"),
    tags: (bookData.tags as string[] | null) ?? null,
    metadata: (bookData.metadata as Record<string, unknown> | null) ?? null,
    current_page: (bookData.current_page as number | null) ?? 0,
    date_started: (bookData.date_started as string | null) ?? null,
    date_finished: (bookData.date_finished as string | null) ?? null,
    rating: (bookData.rating as number | null) ?? null,
    notes: (bookData.notes as string | null) ?? null,
    source_provider: (bookData.source_provider as string | null) ?? null,
    source_id: (bookData.source_id as string | null) ?? null,
    shelf_position: (bookData.shelf_position as number | null) ?? null,
    series_name: (bookData.series_name as string | null) ?? null,
    series_position: (bookData.series_position as number | null) ?? null,
    series_total: (bookData.series_total as number | null) ?? null,
    created_at: (bookData.created_at as string | null) ?? timestamp,
    updated_at: (bookData.updated_at as string | null) ?? timestamp,
    deleted_at: (bookData.deleted_at as string | null) ?? null,
  };
};

const syncInBackground = (userId: string) => {
  if (!isConnectivityAvailable()) return;
  void readingCoreSync.syncUser(userId).catch(console.error);
};

const pendingBookCreates = new Map<string, Promise<Book>>();
async function persistCreatedBook(bookData: Record<string, unknown>, options: BookUpdateOptions & { recovering?: boolean }): Promise<Book> {
    const assertCurrent = () => { if (options.isCurrent && !options.isCurrent()) throw new Error("This book entry is no longer active"); };
    assertCurrent();
    const user = await getCurrentAuthUser();
    assertCurrent();
    if (!user) throw new Error("Not authenticated");
    const userId = user.id;
    if ((bookData.user_id && bookData.user_id !== userId) || (options.expectedUserId && options.expectedUserId !== userId)) throw new Error("This book draft belongs to another reader");
    const localBook = asBook({ ...bookData, user_id: userId }, userId);
    const readCommitted = async () => {
      const canonicalId = await booksRepo.resolveIdentity(userId, localBook.id);
      assertCurrent();
      const saved = await booksRepo.get(canonicalId);
      assertCurrent();
      if (!saved) return null;
      const records = await booksRepo.listRecords(userId, { includeDeleted: true });
      assertCurrent();
      const deleted = records.some(record => record.id === canonicalId && (record.status === "deleted" || record.deleted_at));
      if (saved.user_id !== userId || saved.deleted_at || deleted) {
        const error = new Error("The earlier book save is no longer available for this reader.") as Error & { code: string };
        error.code = "book_unavailable"; throw error;
      }
      const fields = ["title", "author", "isbn", "genre", "pages", "chapters", "cover_url", "description", "series_name", "series_position", "series_total", "source_provider", "source_id"] as const;
      if (!findExistingLibraryBook(localBook, [saved]) || fields.some(field => (saved[field] ?? null) !== (localBook[field] ?? null))) {
        const error = new Error("The earlier save has different details. View the saved book or keep this draft.") as Error & { code: string; bookId: string };
        error.code = "book_exists"; error.bookId = saved.id; throw error;
      }
      return saved;
    };
    const notifySaved = (savedBook: Book) => {
      for (const notify of [() => invalidateBooksCache(userId), () => emitBooksChanged({ type: "upsert", userId, book: savedBook }),
        () => syncInBackground(userId), () => { if (!isConnectivityAvailable()) toast.info("Book saved offline. It will sync when you're back online."); }]) {
        try { notify(); } catch (error) { console.error(error); }
      }
    };
    let committed: Book | null;
    try { committed = await readCommitted(); }
    catch (error) { assertCurrent(); if (options.recovering && !["book_exists", "book_unavailable"].includes((error as { code?: string } | null)?.code ?? "")) throw new BookCreateUncertainError(); throw error; }
    if (committed) { notifySaved(committed); return committed; }

    const existingBooks = await booksRepo.list(userId);
    assertCurrent();
    const duplicate = findExistingLibraryBook(
      {
        title: String(bookData.title || ""),
        author: (bookData.author as string | null) ?? null,
        isbn: (bookData.isbn as string | null) ?? null,
      },
      existingBooks
    );
    if (duplicate) {
      trackCoreEvent("duplicate_prevented", { source: "local_library" });
      const error = new Error("Book already exists in your library") as Error & {
        code?: string;
        bookId?: string;
      };
      error.code = "book_exists";
      error.bookId = duplicate.id;
      throw error;
    }

    try { await booksRepo.upsertLocal(userId, localBook, "create"); }
    catch (error) {
      assertCurrent();
      try { committed = await readCommitted(); }
      catch (readError) { assertCurrent(); if (["book_exists", "book_unavailable"].includes((readError as { code?: string } | null)?.code ?? "")) throw readError; throw new BookCreateUncertainError(); }
      if (!committed) throw Object.assign(new Error(error instanceof Error ? error.message : "This book could not be saved locally."), { code: "book_not_saved" });
    }
    assertCurrent();
    const savedBook = committed ?? localBook;
    notifySaved(savedBook);
    return savedBook;
  }

/**
 * Book operations with durable local repository + outbox support.
 */
export const bookOperations = {
  async create(bookData: Record<string, unknown>, options: BookUpdateOptions & { recovering?: boolean } = {}) {
    const id = typeof bookData.id === "string" ? bookData.id : createLocalId();
    const key = `${options.expectedUserId || bookData.user_id || "current"}:${id}`;
    const previous = pendingBookCreates.get(key);
    const task = (async () => {
      if (previous) await previous.catch(() => undefined);
      return persistCreatedBook({ ...bookData, id }, options);
    })();
    pendingBookCreates.set(key, task);
    try { return await task; }
    finally { if (pendingBookCreates.get(key) === task) pendingBookCreates.delete(key); }
  },

  async update(bookId: string, updates: Record<string, unknown>, options: BookUpdateOptions = {}) {
    const assertCurrent = () => {
      if (options.isCurrent && !options.isCurrent()) throw new Error("This book editor is no longer active");
    };
    assertCurrent();
    const user = await getCurrentAuthUser();
    assertCurrent();
    if (!user) throw new Error("Not authenticated");
    if (options.expectedUserId && user.id !== options.expectedUserId) throw new Error("This book belongs to another reader");

    const existing = await booksRepo.get(bookId);
    assertCurrent();
    if (!existing) throw new Error("This book is not available locally yet");
    if (existing.user_id !== user.id || (updates.user_id !== undefined && updates.user_id !== user.id)) {
      throw new Error("This book belongs to another reader");
    }
    if (existing.deleted_at) throw new Error("This book has been removed from your library");
    if ((updates.id !== undefined && updates.id !== bookId) || existing.id !== bookId) throw new Error("This book could not be verified");
    const updatedBook = {
      ...existing,
      ...updates,
      id: existing.id,
      user_id: user.id,
      updated_at: new Date().toISOString(),
    } as Book;
    // The editor sends a changed-field patch; validate it against the latest
    // local reading place and dates, not only its opening snapshot.
    if (options.expectedUserId) {
      const fields = validateEditedBook(updatedBook);
      if (Object.keys(fields).length) throw new BookEditorValidationError(fields, existing);
    }
    assertCurrent();
    await booksRepo.upsertLocal(user.id, updatedBook, "update");
    // Durability is already confirmed. Ancillary notification/sync failures
    // cannot invite a second metadata write by making this save reject.
    for (const afterCommit of [
      () => invalidateBooksCache(user.id),
      () => emitBooksChanged({ type: "upsert", userId: user.id, book: updatedBook }),
      () => syncInBackground(user.id),
      () => { if (!options.expectedUserId && !isConnectivityAvailable()) toast.info("Book update saved offline."); },
    ]) {
      try { afterCommit(); } catch (error) { console.error(error); }
    }
  },

  async delete(bookId: string) {
    const user = await getCurrentAuthUser();
    if (!user) throw new Error("Not authenticated");

    const existing = await booksRepo.get(bookId);
    if (!existing) throw new Error("This book is not available locally yet");
    await booksRepo.softDeleteLocal(user.id, existing);
    invalidateBooksCache(user.id);
    emitBooksChanged({ type: "remove", userId: user.id, bookId });
    syncInBackground(user.id);
    if (!isConnectivityAvailable()) {
      toast.info("Book removed offline. The deletion will sync when you're back online.");
    }
  },
};

const asJournalEntry = (
  entryData: Record<string, unknown>,
  userId: string
): JournalEntry => {
  const timestamp = new Date().toISOString();
  return {
    id: typeof entryData.id === "string" ? entryData.id : createLocalId(),
    user_id: userId,
    book_id: String(entryData.book_id),
    entry_type: (entryData.entry_type as JournalEntry["entry_type"]) || "note",
    title: (entryData.title as string | null) ?? null,
    content: String(entryData.content || ""),
    content_format: (entryData.content_format as JournalEntry["content_format"]) ?? "plain",
    content_json: (entryData.content_json as JournalEntry["content_json"]) ?? null,
    content_html: (entryData.content_html as string | null) ?? null,
    page_reference: (entryData.page_reference as number | null) ?? null,
    tags: (entryData.tags as string[] | null) ?? null,
    photo_url: (entryData.photo_url as string | null) ?? null,
    created_at: (entryData.created_at as string | null) ?? timestamp,
    updated_at: (entryData.updated_at as string | null) ?? timestamp,
  };
};

const syncJournalAfterCommit = (userId: string) => {
  try {
    syncInBackground(userId);
  } catch (error) {
    // Sync startup is ancillary: retrying an already committed create duplicates it.
    console.error("Journal saved locally, but synchronization could not start:", error);
  }
};

export interface JournalDeleteOptions {
  expectedUserId: string;
  bookId: string;
  expectedUpdatedAt: string;
  isCurrent: () => boolean;
}
export interface JournalDeleteResult {
  entryId: string;
  deletedLocally: true;
}
const journalDeletions = new Map<string, Promise<JournalDeleteResult>>();
async function persistJournalDeletion(
  entryId: string,
  options: JournalDeleteOptions
): Promise<JournalDeleteResult> {
  const assertCurrent = () => {
    if (!options.expectedUserId || !options.isCurrent())
      throw Error("This deletion review is no longer current. Reopen the entry.");
  };
  const readCanonical = async () => {
    const records = await journalRepo.listRecords(options.expectedUserId, { includeDeleted: true });
    const record = records.find(row => row.id === entryId);
    if (!record || record.user_id !== options.expectedUserId ||
        record.data.id !== entryId || record.data.user_id !== options.expectedUserId ||
        record.data.book_id !== options.bookId)
      throw Error("This journal entry is unavailable for this reader and book. Close this review and refresh.");
    return record;
  };
  const isDeleted = (record: LocalRecord<JournalEntry>) =>
    record.status === "deleted" || Boolean(record.deleted_at || record.data.deleted_at);
  const confirmed: JournalDeleteResult = { entryId, deletedLocally: true };
  assertCurrent();
  const user = await getCurrentAuthUser();
  assertCurrent();
  if (user?.id !== options.expectedUserId) throw Error("Reader changed. Reopen this notebook.");
  const record = await readCanonical();
  assertCurrent();
  if (!isDeleted(record)) {
    if (record.data.updated_at !== options.expectedUpdatedAt)
      throw Error("This entry changed. Close this review and refresh before deleting it.");
    const currentUser = await getCurrentAuthUser();
    assertCurrent();
    if (currentUser?.id !== options.expectedUserId) throw Error("Reader changed. Reopen this notebook.");
    try {
      await journalRepo.softDeleteLocal(options.expectedUserId, record.data);
    } catch (error) {
      // A response can fail after a local commit. A matching canonical tombstone
      // confirms it; otherwise preserve the failure and let retry reread first.
      try { if (!isDeleted(await readCanonical())) throw error; }
      catch { throw error; }
    }
  }
  syncJournalAfterCommit(options.expectedUserId);
  return confirmed;
}

/**
 * Journal operations with durable local repository + outbox support.
 */
export const journalOperations = {
  async create(entryData: Record<string, unknown>) {
    const user = await getCurrentAuthUser();
    if (!user) throw new Error("Not authenticated");
    if (entryData.user_id !== undefined && entryData.user_id !== user.id) {
      throw new Error("Journal entry belongs to another reader");
    }
    const userId = user.id;

    const localEntry = asJournalEntry({ ...entryData, user_id: userId }, userId);
    await journalRepo.upsertLocal(userId, localEntry, "create");
    syncJournalAfterCommit(userId);
    return localEntry;
  },

  async update(entryId: string, updates: Record<string, unknown>) {
    const user = await getCurrentAuthUser();
    if (!user) throw new Error("Not authenticated");

    const existing = await journalRepo.get(entryId);
    if (!existing) throw new Error("This journal entry is not available locally yet");
    if (existing.user_id !== user.id ||
        (updates.user_id !== undefined && updates.user_id !== user.id)) {
      throw new Error("Journal entry belongs to another reader");
    }
    await journalRepo.upsertLocal(user.id, {
      ...existing,
      ...updates,
      id: existing.id,
      user_id: user.id,
      updated_at: new Date().toISOString(),
    } as JournalEntry, "update");
    syncJournalAfterCommit(user.id);
  },

  delete(entryId: string, options: JournalDeleteOptions): Promise<JournalDeleteResult> {
    const key = JSON.stringify([options.expectedUserId, options.bookId, entryId, options.expectedUpdatedAt]);
    const existing = journalDeletions.get(key);
    if (existing) return existing;
    const operation = persistJournalDeletion(entryId, options);
    journalDeletions.set(key, operation);
    void operation.finally(() => {
      if (journalDeletions.get(key) === operation) journalDeletions.delete(key);
    }).catch(() => undefined);
    return operation;
  },
};
