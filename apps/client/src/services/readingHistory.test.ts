import { afterEach, describe, it, expect, vi } from "vitest";
import {
  booksRepo,
  progressRepo,
  journalRepo,
  localDriver,
} from "@/services/local";
import type { Book } from "@/types";
import type { JournalEntry } from "@/services/api/journal";
import { readLocalHistory } from "./readingHistory";
afterEach(() => vi.restoreAllMocks());
const stamp = "2026-12-07T12:00:00Z";
describe("history local driver projections", () => {
  it("keeps wrapper/payload ownership, pending captures and tombstones including legacy logs", async () => {
    const owner = crypto.randomUUID(),
      bookId = crypto.randomUUID();
    await booksRepo.upsertLocal(
      owner,
      {
        id: bookId,
        user_id: owner,
        title: "Owned book",
        author: "Reader",
        created_at: stamp,
        updated_at: stamp,
      } as Book,
      "create"
    );
    const log = {
      id: crypto.randomUUID(),
      book_id: bookId,
      page_number: 27,
      notes: "Local words",
      logged_at: stamp,
    };
    await progressRepo.createPending(owner, log);
    const removedId = crypto.randomUUID();
    await localDriver.upsertRecord("progress_logs", {
      id: removedId,
      user_id: owner,
      status: "deleted",
      updated_at: stamp,
      data: { ...log, id: removedId },
    });
    const foreign = crypto.randomUUID();
    await localDriver.upsertRecord("progress_logs", {
      id: foreign,
      user_id: owner,
      status: "synced",
      updated_at: stamp,
      data: { ...log, id: foreign, user_id: "other" },
    });
    const snapshot = await readLocalHistory(owner, "progressLogs");
    expect(snapshot.items).toHaveLength(1);
    expect(snapshot.items[0]).toMatchObject({
      id: log.id,
      page: 27,
      text: "Local words",
      book: { title: "Owned book" },
      source: "device",
    });
    expect(snapshot.pending.has(log.id)).toBe(true);
    expect(snapshot.removed.has(removedId)).toBe(true);
  });
  it("never replaces a rich journal with its abbreviated read projection", async () => {
    const owner = crypto.randomUUID();
    const entry = {
      id: crypto.randomUUID(),
      user_id: owner,
      book_id: crypto.randomUUID(),
      entry_type: "reflection",
      content: "Full plain words",
      content_format: "tiptap",
      content_json: {
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [{ type: "text", text: "Full plain words" }],
          },
        ],
      },
      content_html: "<p>Full plain words</p>",
      photo_url: "owned-photo",
      created_at: stamp,
      updated_at: stamp,
    } as JournalEntry;
    await journalRepo.upsertLocal(owner, entry, "create");
    const before = await journalRepo.get(entry.id);
    const result = await readLocalHistory(owner, "journalEntries");
    expect(result.items[0]).toMatchObject({
      text: "Full plain words",
      book: null,
      type: "reflection",
    });
    expect(await journalRepo.get(entry.id)).toEqual(before);
  });
  it("keeps a failed collection unknown and failed book metadata distinct from deleted entries", async () => {
    const owner = crypto.randomUUID();
    await progressRepo.createPending(owner, {
      id: crypto.randomUUID(),
      book_id: "missing",
      page_number: 3,
      logged_at: stamp,
    });
    vi.spyOn(booksRepo, "listRecords").mockRejectedValue(
      Error("metadata unavailable")
    );
    const result = await readLocalHistory(owner, "progressLogs");
    expect(result.metadataUnavailable).toBe(true);
    expect(result.items).toHaveLength(1);
    expect(result.items[0].book).toBeNull();
    vi.spyOn(progressRepo, "listRecords").mockRejectedValue(
      Error("device unavailable")
    );
    await expect(readLocalHistory(owner, "progressLogs")).rejects.toThrow(
      "device unavailable"
    );
  });
});
