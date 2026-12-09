import { beforeEach, describe, it, expect, vi } from "vitest";
const boundary = vi.hoisted(() => ({
  from: vi.fn(),
  calls: [] as Array<{ table: string; method: string; args: unknown[] }>,
  results: {} as Record<
    string,
    { data: unknown[] | null; error: unknown; status?: number }
  >,
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: boundary.from },
}));
vi.mock("./client", () => ({ invokeFunction: vi.fn() }));
import { fetchReadingHistory, HISTORY_PAGE_SIZE } from "./activity";
beforeEach(() => {
  boundary.calls = [];
  boundary.results = {
    progress_logs: { data: [], error: null },
    journal_entries: { data: [], error: null },
  };
  boundary.from.mockImplementation((table: string) => {
    const query: Record<string, (...args: unknown[]) => unknown> = {};
    for (const method of ["select", "eq", "is", "order", "range"]) {
      query[method] = (...args) => {
        boundary.calls.push({ table, method, args });
        return method === "range"
          ? Promise.resolve(boundary.results[table])
          : query;
      };
    }
    return query;
  });
});
describe("history query outcomes", () => {
  it("carries access status from the SDK response when it is absent from the error body", async () => {
    boundary.results.progress_logs = {
      data: null,
      error: { message: "Permission denied", code: "42501" },
      status: 403,
    };
    const result = await fetchReadingHistory("reader");
    expect(result.failures?.progressLogs).toMatchObject({
      status: 403,
      code: "42501",
    });
  });
  it("scopes and pages both collections with deterministic tie ordering and journal tombstones", async () => {
    await fetchReadingHistory("reader");
    for (const table of ["progress_logs", "journal_entries"]) {
      expect(boundary.calls).toContainEqual({
        table,
        method: "eq",
        args: ["user_id", "reader"],
      });
      expect(boundary.calls).toContainEqual({
        table,
        method: "range",
        args: [0, 49],
      });
      expect(boundary.calls).toContainEqual({
        table,
        method: "order",
        args: ["id", { ascending: false }],
      });
    }
    expect(boundary.calls).toContainEqual({
      table: "journal_entries",
      method: "is",
      args: ["deleted_at", null],
    });
    expect(
      boundary.calls.find((call) => call.method === "select")?.args[0]
    ).toContain("user_id");
  });
  it("retains the successful collection when the other query fails", async () => {
    const failure = { status: 403, message: "policy" };
    boundary.results.progress_logs = { data: null, error: failure };
    boundary.results.journal_entries = {
      data: [{ id: "journal" }],
      error: null,
    };
    const result = await fetchReadingHistory("reader");
    expect(result.journalEntries).toEqual([{ id: "journal" }]);
    expect(result.failures?.progressLogs).toMatchObject(failure);
    expect(result.failures?.journalEntries).toBeUndefined();
  });
  it("reads only the requested page and treats a full page as more available, not an account total", async () => {
    boundary.results.progress_logs.data = Array.from(
      { length: HISTORY_PAGE_SIZE },
      (_, i) => ({ id: String(i) })
    );
    const result = await fetchReadingHistory("reader", {
      collection: "progressLogs",
      offset: 50,
    });
    expect(boundary.from).toHaveBeenLastCalledWith("progress_logs");
    expect(
      boundary.calls.some((call) => call.table === "journal_entries")
    ).toBe(false);
    expect(boundary.calls).toContainEqual({
      table: "progress_logs",
      method: "range",
      args: [50, 99],
    });
    expect(result.hasMore?.progressLogs).toBe(true);
  });
});
