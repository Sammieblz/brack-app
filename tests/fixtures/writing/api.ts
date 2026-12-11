export * from "../reading-session/api";
import * as base from "../reading-session/api";
import { readAccount } from "../library-tasks/state";
import type { JournalEntry } from "../../../apps/client/src/services/api/journal";
import type { LocalRecord } from "../../../apps/client/src/services/sync/types";

// A synthetic edit boundary only. The actual BookDetail/list/editor/hooks,
// timer provider and prompt handler are inherited from the session fixture.
const edits = new Map<string, LocalRecord<JournalEntry>>();
const calls: Array<{
  id: string;
  owner: string | null;
  updates: Partial<JournalEntry>;
}> = [];
let mode: "resolve" | "reject" | "defer" = "resolve";
const pending: Array<(ok: boolean) => void> = [];
const clone = <T>(value: T): T => structuredClone(value);
export const journalRepo = {
  ...base.journalRepo,
  listRecords: async (owner: string) => {
    const rows = new Map(
      (await base.journalRepo.listRecords(owner)).map((record) => [
        record.id,
        record,
      ])
    );
    for (const record of edits.values())
      if (record.user_id === owner) rows.set(record.id, record);
    return clone([...rows.values()]);
  },
};
export const journalOperations = {
  ...base.journalOperations,
  update: async (id: string, updates: Partial<JournalEntry>) => {
    const owner = readAccount();
    calls.push({ id, owner, updates: clone(updates) });
    if (mode === "reject") throw Error("Synthetic edit rejected");
    if (mode === "defer")
      await new Promise<void>((resolve, reject) =>
        pending.push((ok) =>
          ok ? resolve() : reject(Error("Synthetic edit rejected"))
        )
      );
    if (!owner || owner !== readAccount()) throw Error("Reader changed");
    const current = (await journalRepo.listRecords(owner)).find(
      (record) => record.id === id
    );
    if (
      !current ||
      current.user_id !== owner ||
      current.deleted_at ||
      current.data.deleted_at
    )
      throw Error("Entry unavailable");
    const stamp = new Date().toISOString();
    const data = {
      ...current.data,
      ...updates,
      id,
      user_id: owner,
      book_id: current.data.book_id,
      updated_at: stamp,
    };
    edits.set(`${owner}:${id}`, {
      ...current,
      data,
      status: "pending",
      updated_at: stamp,
    });
    return clone(data);
  },
};
export const writingControls = {
  configureUpdate: (next: typeof mode) => {
    mode = next;
  },
  settleUpdate: (ok = true) => {
    const settle = pending.shift();
    if (!settle) throw Error("No pending edit");
    settle(ok);
  },
  snapshot: async () => ({
    records: readAccount() ? await journalRepo.listRecords(readAccount()!) : [],
    edits: clone(calls),
    pendingEdits: pending.length,
  }),
};
