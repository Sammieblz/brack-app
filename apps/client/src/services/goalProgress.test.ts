import { afterEach, describe, expect, it, vi } from "vitest";
import type { Book, ReadingSession } from "@/types";
import {
  booksRepo,
  progressRepo,
  sessionsRepo,
  localDriver,
} from "@/services/local";
import { readGoalProgressSnapshot } from "./goalProgress";
afterEach(() => vi.restoreAllMocks());
describe("local goal progress snapshot", () => {
  it("keeps wrapper ownership and tombstones, including legacy progress payloads without an owner", async () => {
    const user = crypto.randomUUID(),
      stamp = "2026-02-01T12:00:00Z";
    const book = {
      id: crypto.randomUUID(),
      user_id: user,
      current_page: 80,
      status: "reading",
      created_at: stamp,
      updated_at: stamp,
      deleted_at: null,
    } as Book;
    await booksRepo.upsertLocal(user, book, "create");
    await localDriver.upsertRecord("books", {
      id: crypto.randomUUID(),
      user_id: user,
      status: "synced",
      updated_at: stamp,
      deleted_at: null,
      data: { ...book, id: crypto.randomUUID(), user_id: "other" },
    });
    await localDriver.upsertRecord("books", {
      id: crypto.randomUUID(),
      user_id: user,
      status: "deleted",
      updated_at: stamp,
      deleted_at: null,
      data: { ...book, id: crypto.randomUUID() },
    });
    const session = {
      id: crypto.randomUUID(),
      user_id: user,
      book_id: book.id,
      start_time: stamp,
      end_time: stamp,
      duration: 20,
      created_at: stamp,
      client_session_id: null,
    } as ReadingSession;
    await sessionsRepo.createPending(user, session);
    await progressRepo.createPending(user, {
      id: crypto.randomUUID(),
      book_id: book.id,
      page_number: 80,
      time_spent_minutes: 10,
      logged_at: stamp,
    });
    const data = await readGoalProgressSnapshot(user);
    expect(data.books).toEqual([book]);
    expect(data.sessions).toHaveLength(1);
    expect(data.sessions[0]).toMatchObject(session);
    expect(data.logs).toHaveLength(1);
    expect(data.logs[0]).toMatchObject({
      user_id: user,
      time_spent_minutes: 10,
    });
    expect(Number.isFinite(Date.parse(data.readAt))).toBe(true);
  });
  it("reports failed local reads instead of returning fabricated empty progress", async () => {
    vi.spyOn(progressRepo, "listRecords").mockRejectedValueOnce(
      Error("Local read unavailable")
    );
    await expect(readGoalProgressSnapshot(crypto.randomUUID())).rejects.toThrow(
      "Local read unavailable"
    );
  });
});
