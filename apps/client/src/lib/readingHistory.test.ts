import { describe, it, expect } from "vitest";
import {
  historyDate,
  historyItems,
  historyDestination,
  matchesHistory,
  mergeHistory,
  type HistoryItem,
  type LocalHistory,
} from "./readingHistory";
const item = (id = "one", at = "2026-12-07T12:00:00Z"): HistoryItem => ({
  id,
  bookId: "book",
  book: { title: "A book", author: "A reader", cover_url: null },
  collection: "progressLogs",
  type: "manual",
  at,
  title: null,
  text: "A remembered phrase",
  page: 10,
  minutes: 15,
  chapter: null,
  paragraph: null,
  tags: ["Été"],
  source: "online",
});
const local = (items: HistoryItem[] = []): LocalHistory => ({
  items,
  pending: new Set(),
  removed: new Set(),
  removedBooks: new Set(),
  metadataUnavailable: false,
});
describe("reading history projections", () => {
  it("preserves pending words and tombstones against stale remote rows without duplicates", () => {
    const saved = {
      ...item(),
      text: "New pending words",
      source: "device" as const,
    };
    const snapshot = local([saved]);
    snapshot.pending.add(saved.id);
    snapshot.removed.add("removed");
    const merged = mergeHistory(snapshot, [
      item(),
      item("removed"),
      item("new"),
      item("new"),
    ]);
    expect(merged).toHaveLength(2);
    expect(merged.find((row) => row.id === "one")).toEqual(saved);
    expect(merged.some((row) => row.id === "removed")).toBe(false);
  });
  it("retains available cached rows and masks a locally removed book's stale online metadata", () => {
    const snapshot = local([item("cached")]);
    snapshot.removedBooks.add("book");
    const result = mergeHistory(snapshot, [item("online")]);
    expect(result.map((row) => row.id).sort()).toEqual(["cached", "online"]);
    expect(result.every((row) => row.book === null)).toBe(true);
  });
  it("orders valid instants and keeps invalid dates explicitly unknown, never today", () => {
    expect(
      mergeHistory(null, [
        item("unknown", "bad"),
        item("old", "2020-01-01T00:00:00Z"),
        item("new"),
      ]).map((row) => row.id)
    ).toEqual(["new", "old", "unknown"]);
    for (const bad of [
      "",
      "bad",
      "2026-02-30T12:00:00Z",
      "2026-13-04",
      "2026-01",
    ])
      expect(historyDate(bad).day).toBe("unknown");
    expect(historyDate("2026-12-07")).toMatchObject({
      day: "2026-12-07",
      time: null,
    });
  });
  it("searches author words and all tags and applies the actual record type", () => {
    expect(matchesHistory(item(), "a READER", "all")).toBe(true);
    expect(matchesHistory(item(), "été", "manual")).toBe(true);
    expect(matchesHistory(item(), "phrase", "timer_based")).toBe(false);
  });
  it("keeps malformed legacy log timestamps as logs and excludes a foreign payload", () => {
    const row = {
      id: "legacy",
      user_id: "reader",
      book_id: "book",
      page_number: 9,
      notes: "Legacy saved words",
      books: null,
    };
    const result = historyItems(
      {
        progressLogs: [row, { ...row, id: "foreign", user_id: "other" }],
        journalEntries: [],
      } as never,
      "progressLogs",
      "reader"
    );
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      collection: "progressLogs",
      type: "unknown",
      at: "",
      page: 9,
      text: "Legacy saved words",
    });
  });
  it("encodes the actual book/tab/record destination without putting private text into the URL", () => {
    const result = historyDestination({ ...item("a/b?"), bookId: "book/one" });
    expect(result).toBe("/book/book%2Fone?tab=logs&record=a%2Fb%3F");
    expect(result).not.toContain("remembered");
  });
});
