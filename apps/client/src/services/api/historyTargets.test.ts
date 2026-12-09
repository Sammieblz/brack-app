import { beforeEach, it, expect, vi } from "vitest";
const boundary = vi.hoisted(() => ({
  row: null as Record<string, unknown> | null,
  error: null as { message: string; code?: string } | null,
  status: 200,
  calls: [] as Array<{ table: string; method: string; args: unknown[] }>,
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      const query: Record<string, (...args: unknown[]) => unknown> = {};
      for (const method of ["select", "eq", "is", "maybeSingle"]) {
        query[method] = (...args) => {
          boundary.calls.push({ table, method, args });
          return method === "maybeSingle"
            ? Promise.resolve({
                data: boundary.row,
                error: boundary.error,
                status: boundary.status,
              })
            : query;
        };
      }
      return query;
    },
  },
}));
import { fetchProgressLogById } from "./progress";
import { fetchJournalEntryById } from "./journal";
beforeEach(() => {
  boundary.row = null;
  boundary.error = null;
  boundary.status = 200;
  boundary.calls = [];
});
it("scopes exact full-record reads to reader, book and record, without reviving deleted journal entries", async () => {
  await fetchProgressLogById("reader", "book", "log");
  await fetchJournalEntryById("reader", "book", "entry");
  for (const table of ["progress_logs", "journal_entries"]) {
    for (const [key, value] of [
      ["user_id", "reader"],
      ["book_id", "book"],
      ["id", table === "progress_logs" ? "log" : "entry"],
    ])
      expect(boundary.calls).toContainEqual({
        table,
        method: "eq",
        args: [key, value],
      });
    expect(boundary.calls).toContainEqual({
      table,
      method: "select",
      args: ["*"],
    });
  }
  expect(boundary.calls).toContainEqual({
    table: "journal_entries",
    method: "is",
    args: ["deleted_at", null],
  });
});
it("keeps rich document and media fields in a selected journal instead of its history projection", async () => {
  boundary.row = {
    id: "entry",
    entry_type: "quote",
    content: "Words",
    content_format: "tiptap",
    content_json: { type: "doc", content: [{ type: "paragraph" }] },
    content_html: "<p>Words</p>",
    photo_url: "photo",
  };
  expect(await fetchJournalEntryById("reader", "book", "entry")).toMatchObject(
    boundary.row
  );
});
it("preserves HTTP access status even when the SDK error body has no status property", async () => {
  boundary.error = { message: "Permission denied", code: "42501" };
  boundary.status = 403;
  await expect(
    fetchProgressLogById("reader", "book", "log")
  ).rejects.toMatchObject({ status: 403, code: "42501" });
  await expect(
    fetchJournalEntryById("reader", "book", "entry")
  ).rejects.toMatchObject({ status: 403, code: "42501" });
});
