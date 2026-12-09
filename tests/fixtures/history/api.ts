export * from "../home/api";
import * as base from "../home/api";
import { readAccount } from "../library-tasks/state";
import type {
  ReadingHistoryData,
  ReadingHistoryCollection,
} from "../../../apps/client/src/services/api/activity";
import type { JournalEntry } from "../../../apps/client/src/services/api/journal";
import type {
  LocalRecord,
  ProgressLogPayload,
} from "../../../apps/client/src/services/sync/types";
const params = new URLSearchParams(location.search);
export const HISTORY_PAGE_SIZE = 50;
export const getApiErrorStatus = (error: unknown) =>
  error && typeof error === "object" && "status" in error
    ? Number(error.status)
    : null;
type Operation =
  | "remoteLogs"
  | "remoteJournals"
  | "localLogs"
  | "localJournals"
  | "books"
  | "journalSave";
type Mode = "resolve" | "reject" | "defer" | "access";
const modes = new Map<Operation, Mode>();
const calls: Array<{ operation: Operation; owner: string; offset?: number }> =
  [];
const pending: Array<{
  operation: Operation;
  owner: string;
  settle: (success: boolean) => void;
}> = [];
for (const operation of [
  "remoteLogs",
  "remoteJournals",
  "localLogs",
  "localJournals",
  "books",
] as const) {
  const mode = params.get(operation);
  if (["reject", "defer", "access"].includes(mode ?? ""))
    modes.set(operation, mode as Mode);
}
let connected = !params.has("offline");
const clone = <T>(value: T): T => structuredClone(value);
async function request(operation: Operation, owner: string, offset?: number) {
  calls.push({ operation, owner, offset });
  const mode = modes.get(operation) ?? "resolve";
  if (mode === "defer")
    await new Promise<void>((resolve, reject) =>
      pending.push({
        operation,
        owner,
        settle: (ok) =>
          ok ? resolve() : reject(Error("Internal fixture read failed")),
      })
    );
  if (mode === "reject") throw Error("Internal fixture table read failed");
  if (mode === "access")
    throw Object.assign(Error("Internal policy details"), { status: 403 });
}
const book = {
  title: params.has("long")
    ? "The Left Hand of Darkness: A Journey Through Ice, Friendship, and the Stories We Carry Home Across Generations"
    : "The Left Hand of Darkness",
  author: "Ursula K. Le Guin",
  cover_url: params.has("brokenCover") ? "/missing-cover.png" : null,
};
function data(owner: string): ReadingHistoryData {
  const ownerBook =
    owner === "shell-reader"
      ? book
      : { ...book, title: "Another reader’s book" };
  const count = params.has("empty") ? 0 : params.has("many") ? 120 : 8;
  const rows: ReadingHistoryData = {
    progressLogs: Array.from({ length: count }, (_, index) => ({
      id: `history-log-${index}`,
      user_id: owner,
      book_id: "book-1",
      page_number: 120 - index,
      chapter_number: index === 0 ? 3 : null,
      paragraph_number: index === 0 ? 2 : null,
      notes:
        index === 0
          ? "Following the journey across the ice, and keeping the small details that change how this chapter feels."
          : `Reading note ${index}`,
      logged_at: new Date(
        Date.UTC(2026, 11, 7 - Math.floor(index / 2), 12, index % 2)
      ).toISOString(),
      log_type:
        index % 3 === 1
          ? "timer_based"
          : index % 3 === 2
          ? "automatic"
          : "manual",
      time_spent_minutes: 15,
      books: ownerBook,
    })),
    journalEntries: Array.from(
      { length: params.has("empty") ? 0 : params.has("many") ? 120 : 5 },
      (_, index) => ({
        id: `history-journal-${index}`,
        user_id: owner,
        book_id: "book-1",
        entry_type:
          index % 3 === 1 ? "quote" : index % 3 === 2 ? "reflection" : "note",
        title: index === 0 ? "What we carry through winter" : null,
        content:
          "The story becomes a conversation about trust, distance, and the things a reader brings back to ordinary life.",
        page_reference: 43 + index,
        tags: ["Reread", "Places and people"],
        created_at: new Date(Date.UTC(2026, 11, 7 - index, 15)).toISOString(),
        books: ownerBook,
      })
    ),
  };
  if (params.has("malformed")) {
    rows.progressLogs[0] = {
      ...rows.progressLogs[0],
      logged_at: "not-a-date",
      page_number: NaN,
      books: null,
    };
    rows.journalEntries[0] = {
      ...rows.journalEntries[0],
      created_at: "",
      books: null,
      tags: [
        "A-tag-that-is-long-enough-to-need-wrapping-without-being-truncated",
      ],
    };
    rows.progressLogs[1] = {
      ...rows.progressLogs[1],
      book_id: "",
      books: null,
    };
  }
  return rows;
}
export const fetchReadingHistory = async (
  owner: string,
  options: { collection?: ReadingHistoryCollection; offset?: number } = {}
): Promise<ReadingHistoryData> => {
  const all = data(owner),
    offset = options.offset ?? 0;
  const result: ReadingHistoryData = {
    progressLogs: [],
    journalEntries: [],
    failures: {},
    hasMore: {},
  };
  await Promise.all(
    (["progressLogs", "journalEntries"] as const).map(async (collection) => {
      if (options.collection && collection !== options.collection) return;
      try {
        await request(
          collection === "progressLogs" ? "remoteLogs" : "remoteJournals",
          owner,
          offset
        );
        const rows = all[collection].slice(offset, offset + HISTORY_PAGE_SIZE);
        if (collection === "progressLogs")
          result.progressLogs = rows as ReadingHistoryData["progressLogs"];
        else
          result.journalEntries = rows as ReadingHistoryData["journalEntries"];
        result.hasMore![collection] = rows.length === HISTORY_PAGE_SIZE;
      } catch (error) {
        result.failures![collection] = error;
      }
    })
  );
  return result;
};
type StoredLog = ProgressLogPayload & { id: string };
const localLogs = new Map<string, LocalRecord<StoredLog>[]>(),
  localJournals = new Map<string, LocalRecord<JournalEntry>[]>();
const seeded = new Set<string>();
function record<T extends { id: string }>(
  owner: string,
  item: T,
  status: LocalRecord<T>["status"]
): LocalRecord<T> {
  return {
    id: item.id,
    user_id: owner,
    data: item,
    status,
    updated_at: "2026-12-07T17:00:00Z",
    deleted_at: status === "deleted" ? "2026-12-07T17:00:00Z" : null,
    last_synced_at: null,
  };
}
function seed(owner: string) {
  if (seeded.has(owner)) return;
  seeded.add(owner);
  if (params.has("local")) addLocal(owner, "local-history-log");
  if (params.has("tombstone")) {
    const row = data(owner).progressLogs[0];
    localLogs.set(owner, [
      ...(localLogs.get(owner) ?? []),
      record(owner, { ...row, created_at: row.logged_at }, "deleted"),
    ]);
  }
}
function addLocal(owner: string, id = "history-log-0") {
  const row = data(owner).progressLogs[0];
  localLogs.set(owner, [
    ...(localLogs.get(owner) ?? []).filter((r) => r.id !== id),
    record(
      owner,
      {
        ...row,
        id,
        user_id: owner,
        notes: "Saved offline on this device",
        logged_at: "2026-12-07T16:30:00Z",
        created_at: "2026-12-07T16:30:00Z",
      },
      "pending"
    ),
  ]);
}
function merged<T extends { id: string }>(
  baseRows: LocalRecord<T>[],
  overrides: LocalRecord<T>[]
) {
  const rows = new Map(baseRows.map((row) => [row.id, row]));
  for (const row of overrides) rows.set(row.id, row);
  return [...rows.values()];
}
export const booksRepo = {
  ...base.booksRepo,
  listRecords: async (owner: string) => {
    await request("books", owner);
    return base.booksRepo.listRecords(owner);
  },
};
export const progressRepo = {
  ...base.progressRepo,
  listRecords: async (owner: string) => {
    await request("localLogs", owner);
    seed(owner);
    return merged(
      (await base.progressRepo.listRecords(owner)).filter(
        (row) =>
          row.id.startsWith("history-") || row.id.startsWith("local-history")
      ),
      localLogs.get(owner) ?? []
    );
  },
};
export const journalRepo = {
  ...base.journalRepo,
  listRecords: async (owner: string) => {
    await request("localJournals", owner);
    seed(owner);
    return merged(
      await base.journalRepo.listRecords(owner),
      localJournals.get(owner) ?? []
    );
  },
};
export const fetchProgressLogs = async (bookId: string) =>
  data(readAccount()!)
    .progressLogs.filter((row) => row.book_id === bookId)
    .slice(0, params.has("shortBookWindow") ? 2 : undefined)
    .map((row) => ({
      ...row,
      user_id: readAccount()!,
      created_at: row.logged_at,
    }));
export const fetchJournalEntries = async (
  bookId: string
): Promise<JournalEntry[]> =>
  data(readAccount()!)
    .journalEntries.filter((row) => row.book_id === bookId)
    .slice(0, params.has("shortBookWindow") ? 2 : undefined)
    .map(({ books: _, ...row }) => ({
      ...row,
      user_id: readAccount()!,
      updated_at: row.created_at,
      content_format: "plain",
    }));
export const isConnectivityAvailable = () => connected;
export const fetchProgressLogById = async (
  owner: string,
  bookId: string,
  id: string
) => {
  const row = data(owner).progressLogs.find(
    (row) => row.id === id && row.book_id === bookId
  );
  return row ? { ...row, user_id: owner, created_at: row.logged_at } : null;
};
export const fetchJournalEntryById = async (
  owner: string,
  bookId: string,
  id: string
): Promise<JournalEntry | null> => {
  const row = data(owner).journalEntries.find(
    (row) => row.id === id && row.book_id === bookId
  );
  if (!row) return null;
  const { books: _, ...entry } = row;
  return {
    ...entry,
    user_id: owner,
    updated_at: entry.created_at,
    content_format: "plain",
  };
};
export const historyControls = {
  configure: (operation: Operation, mode: Mode) => modes.set(operation, mode),
  settle: (operation: Operation, ok = true) => {
    const index = pending.findIndex((p) => p.operation === operation);
    if (index < 0) throw Error("No pending read");
    pending.splice(index, 1)[0].settle(ok);
  },
  addLocal: (id?: string) => addLocal(readAccount()!, id),
  setConnected: (value: boolean) => {
    connected = value;
  },
  snapshot: () => ({
    calls: clone(calls),
    pending: pending.map(({ operation, owner }) => ({ operation, owner })),
  }),
};
