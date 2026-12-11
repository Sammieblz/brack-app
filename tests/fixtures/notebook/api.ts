export * from "../writing/api";
import * as base from "../writing/api";
import { readAccount } from "../library-tasks/state";
import { journalOperations as actual } from "../../../apps/client/src/utils/offlineOperation";
import type { JournalEntry } from "../../../apps/client/src/services/api/journal";
import type { LocalRecord } from "../../../apps/client/src/services/sync/types";

// Real BookDetail/list/hook/delete adapter over a synthetic repository only.
const records = new Map<string, LocalRecord<JournalEntry>>();
const clone = <T>(value: T): T => structuredClone(value);
type Mode = "resolve" | "reject" | "defer" | "commit-reject";
let deletion: Mode = "resolve",
  read: Mode = "resolve",
  remote: Mode = "resolve";
const pending: { operation: string; settle: (ok: boolean) => void }[] = [];
const calls: Array<{ operation: string; owner: string; id?: string }> = [];
async function gate(operation: string, mode: Mode) {
  if (mode === "reject") throw Error(`Synthetic ${operation} rejected`);
  if (mode === "defer")
    await new Promise<void>((resolve, reject) =>
      pending.push({
        operation,
        settle: (ok) =>
          ok ? resolve() : reject(Error(`Synthetic ${operation} rejected`)),
      })
    );
}
export const journalRepo = {
  ...base.journalRepo,
  get: async (id: string) => clone(records.get(id)?.data ?? null),
  upsertLocal: async (
    owner: string,
    entry: JournalEntry,
    operation: string
  ) => {
    calls.push({ operation, owner, id: entry.id });
    records.set(entry.id, {
      id: entry.id,
      user_id: owner,
      data: clone(entry),
      updated_at: entry.updated_at,
      status: "pending",
    });
    return clone(entry);
  },
  listRecords: async (
    owner: string,
    options?: { includeDeleted?: boolean }
  ) => {
    calls.push({ operation: "read", owner });
    await gate("read", read);
    const rows = new Map(
      (await base.journalRepo.listRecords(owner)).map((r) => [r.id, r])
    );
    for (const row of records.values())
      if (row.user_id === owner) rows.set(row.id, row);
    return clone(
      [...rows.values()].filter(
        (r) =>
          options?.includeDeleted !== false ||
          (!r.deleted_at && r.status !== "deleted")
      )
    );
  },
  softDeleteLocal: async (owner: string, entry: JournalEntry) => {
    calls.push({ operation: "delete", owner, id: entry.id });
    await gate("delete", deletion);
    const stamp = new Date().toISOString();
    records.set(entry.id, {
      id: entry.id,
      user_id: owner,
      data: { ...entry, updated_at: stamp, deleted_at: stamp },
      updated_at: stamp,
      deleted_at: stamp,
      status: "deleted",
    });
    if (deletion === "commit-reject")
      throw Error("Synthetic response rejected after commit");
  },
};
export const journalOperations = {
  ...base.journalOperations,
  create: actual.create,
  update: actual.update,
  delete: actual.delete,
};
export const fetchJournalEntries = async () => {
  await gate("remote", remote);
  return [];
};
export const fetchJournalEntryById = async (
  owner: string,
  bookId: string,
  id: string
) => {
  const row = records.get(id);
  return row &&
    row.user_id === owner &&
    row.data.user_id === owner &&
    row.data.book_id === bookId &&
    row.status !== "deleted" &&
    !row.deleted_at &&
    !row.data.deleted_at
    ? clone(row.data)
    : null;
};
const stamp = "2026-12-10T14:00:00Z";
const photo = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="240"><rect width="600" height="240" fill="#dac7a8"/><text x="40" y="140" font-size="40">A remembered page</text></svg>'
)}`;
function seed() {
  records.clear();
  if (new URLSearchParams(location.search).has("emptyNotebook")) return;
  const entries: JournalEntry[] = [
    {
      id: "notebook-note",
      user_id: "shell-reader",
      book_id: "book-1",
      entry_type: "note",
      title: "The quiet details",
      content:
        "Small gestures carry the story.\nReturn to the conversation on the ice.",
      page_reference: 43,
      tags: ["reread", "friendship"],
      created_at: stamp,
      updated_at: stamp,
    },
    {
      id: "notebook-quote",
      user_id: "shell-reader",
      book_id: "book-1",
      entry_type: "quote",
      title: "A passage to keep",
      content: "A passage worth keeping.\nRead slowly.\nFollow the journey.",
      content_format: "tiptap",
      content_html:
        '<blockquote><p>A passage worth keeping.</p></blockquote><ul><li><p>Read slowly.</p></li></ul><p><a href="https://example.invalid/book">Follow the journey.</a></p>',
      photo_url: photo,
      tags: ["passage"],
      created_at: "2026-12-09T14:00:00Z",
      updated_at: stamp,
    },
    {
      id: "notebook-reflection",
      user_id: "shell-reader",
      book_id: "book-1",
      entry_type: "reflection",
      content:
        "What changes when we listen before judging? " +
        "A long word " +
        "remember".repeat(25),
      tags: ["perspective"],
      created_at: "invalid",
      updated_at: stamp,
    },
  ];
  for (const entry of entries)
    records.set(entry.id, {
      id: entry.id,
      user_id: entry.user_id,
      data: entry,
      updated_at: entry.updated_at,
      status: "pending",
    });
}
seed();
const initial = new URLSearchParams(location.search);
if (initial.has("readReject")) read = "reject";
if (initial.has("remoteDefer")) remote = "defer";
if (initial.has("badPhoto")) {
  const row = records.get("notebook-quote")!;
  row.data.photo_url = "/missing-notebook-photo.png";
}
export const notebookControls = {
  configure: (operation: "delete" | "read" | "remote", mode: Mode) => {
    if (operation === "delete") deletion = mode;
    else if (operation === "read") read = mode;
    else remote = mode;
  },
  settle: (operation: string, ok = true) => {
    const index = pending.findIndex((p) => p.operation === operation);
    if (index < 0) throw Error(`No pending ${operation}`);
    pending.splice(index, 1)[0].settle(ok);
  },
  change: (
    id: string,
    patch: Partial<JournalEntry>,
    wrapper?: Partial<LocalRecord<JournalEntry>>
  ) => {
    const row = records.get(id);
    if (!row) throw Error("Missing record");
    records.set(id, { ...row, ...wrapper, data: { ...row.data, ...patch } });
  },
  snapshot: () =>
    clone({
      records: [...records.values()],
      calls,
      pending: pending.map((p) => p.operation),
      owner: readAccount(),
    }),
};
