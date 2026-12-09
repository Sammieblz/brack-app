import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Goal } from "@/types";
const boundary = vi.hoisted(() => ({
  reader: "",
  online: false,
  remote: [] as Goal[],
  error: null as { message: string; code: string } | null,
  status: 200,
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => {
      const query = {
        select: () => query,
        eq: () => query,
        is: () => query,
        order: async () => ({
          data: boundary.remote,
          error: boundary.error,
          status: boundary.status,
        }),
      };
      return query;
    },
  },
}));
vi.mock("./auth", () => ({
  getCurrentAuthUser: async () => ({ id: boundary.reader }),
}));
vi.mock("@/services/connectivity", () => ({
  isConnectivityAvailable: () => boundary.online,
}));
vi.mock("@/services/sync/engine", () => ({
  readingCoreSync: { syncUser: vi.fn().mockResolvedValue(undefined) },
}));
import {
  createGoal,
  updateGoal,
  deleteGoal,
  completeGoal,
  fetchGoals,
} from "./goals";
import { goalsRepo, syncRepo } from "@/services/local";
beforeEach(() => {
  boundary.reader = crypto.randomUUID();
  boundary.online = false;
  boundary.remote = [];
  boundary.error = null;
  boundary.status = 200;
});
afterEach(() => vi.restoreAllMocks());
const create = () =>
  createGoal(boundary.reader, {
    id: crypto.randomUUID(),
    target_books: 24,
    start_date: "2026-01-01",
    end_date: "2026-12-31",
  });
describe("goal local mutation and stale-read outcomes", () => {
  it("retains the SDK response access status for the frontend ownership gate", async () => {
    boundary.online = true;
    boundary.error = { message: "Permission denied", code: "42501" };
    boundary.status = 403;
    await expect(fetchGoals(boundary.reader)).rejects.toMatchObject({
      status: 403,
      code: "42501",
    });
  });
  it("retains the existing newest-first order after merging local and remote records", async () => {
    const older = await createGoal(boundary.reader, {
      id: crypto.randomUUID(),
      target_books: 12,
      created_at: "2020-01-01T00:00:00Z",
    });
    const newer = await createGoal(boundary.reader, {
      id: crypto.randomUUID(),
      target_books: 24,
      created_at: "2026-01-01T00:00:00Z",
    });
    expect((await fetchGoals(boundary.reader)).map((goal) => goal.id)).toEqual([
      newer.id,
      older.id,
    ]);
    boundary.online = true;
    boundary.remote = [older];
    expect((await fetchGoals(boundary.reader)).map((goal) => goal.id)).toEqual([
      newer.id,
      older.id,
    ]);
  });
  it("keeps a pending create visible when remote hydration is empty or stale", async () => {
    const saved = await create();
    boundary.online = true;
    expect(await fetchGoals(boundary.reader)).toEqual([saved]);
    boundary.remote = [
      { ...saved, target_books: 12, updated_at: "2020-01-01T00:00:00Z" },
    ];
    expect((await fetchGoals(boundary.reader))[0].target_books).toBe(24);
    expect(await syncRepo.listPending(boundary.reader)).toHaveLength(1);
  });
  it("does not reopen a completed pending goal from an older active remote row", async () => {
    const saved = await create();
    await completeGoal(saved.id, {
      expectedUserId: boundary.reader,
      expectedUpdatedAt: saved.updated_at,
    });
    boundary.online = true;
    boundary.remote = [saved];
    expect((await fetchGoals(boundary.reader))[0]).toMatchObject({
      is_completed: true,
      is_active: false,
    });
  });
  it("does not resurrect a local deletion from a remote row and repeated delete queues once", async () => {
    const saved = await create();
    await deleteGoal(saved.id, { expectedUserId: boundary.reader });
    const pending = (await syncRepo.listPending(boundary.reader)).length;
    await deleteGoal(saved.id, { expectedUpdatedAt: "1999-01-01" });
    expect(await syncRepo.listPending(boundary.reader)).toHaveLength(pending);
    boundary.online = true;
    boundary.remote = [saved];
    expect(await fetchGoals(boundary.reader)).toEqual([]);
  });
  it("reads a committed stable create identity after a lost response without a second outbox create", async () => {
    const owner = boundary.reader,
      id = crypto.randomUUID(),
      commit = goalsRepo.upsertLocal;
    vi.spyOn(goalsRepo, "upsertLocal").mockImplementationOnce(
      async (...args) => {
        await commit(...args);
        throw Error("Receipt lost after commit");
      }
    );
    const payload = { id, target_books: 24 };
    await expect(createGoal(owner, payload)).rejects.toThrow("Receipt lost");
    expect(await syncRepo.listPending(owner)).toHaveLength(1);
    const recovered = await createGoal(owner, payload);
    expect(recovered.id).toBe(id);
    expect(await syncRepo.listPending(owner)).toHaveLength(1);
    await updateGoal(id, { target_books: 40 });
    expect((await createGoal(owner, payload)).target_books).toBe(40);
    expect(
      (await syncRepo.listPending(owner)).filter(
        (row) => row.operation === "create"
      )
    ).toHaveLength(1);
  });
  it("rejects foreign identity reuse and edit/complete/delete against another reader", async () => {
    const saved = await create();
    boundary.reader = crypto.randomUUID();
    await expect(
      createGoal(boundary.reader, { id: saved.id, target_books: 12 })
    ).rejects.toThrow("another reader");
    await expect(updateGoal(saved.id, { target_books: 12 })).rejects.toThrow(
      "reader changed"
    );
    await expect(completeGoal(saved.id)).rejects.toThrow("reader changed");
    await expect(deleteGoal(saved.id)).rejects.toThrow("reader changed");
    expect((await goalsRepo.get(saved.id))?.target_books).toBe(24);
    expect(await syncRepo.listPending(boundary.reader)).toHaveLength(0);
  });
  it("rejects stale editing/confirmation versions but acknowledges an already applied target or completion", async () => {
    const saved = await create();
    await expect(
      updateGoal(
        saved.id,
        { target_books: 40 },
        { expectedUpdatedAt: "1999-01-01" }
      )
    ).rejects.toThrow("changed elsewhere");
    await expect(
      completeGoal(saved.id, { expectedUpdatedAt: "1999-01-01" })
    ).rejects.toThrow("changed elsewhere");
    await expect(
      deleteGoal(saved.id, { expectedUpdatedAt: "1999-01-01" })
    ).rejects.toThrow("changed elsewhere");
    await updateGoal(
      saved.id,
      { target_books: 24 },
      { expectedUpdatedAt: "1999-01-01" }
    );
    await completeGoal(saved.id);
    const count = (await syncRepo.listPending(boundary.reader)).length;
    await completeGoal(saved.id, { expectedUpdatedAt: "1999-01-01" });
    expect(await syncRepo.listPending(boundary.reader)).toHaveLength(count);
  });
  it("checks continuation ownership after a delayed local read before starting a write", async () => {
    const saved = await create();
    let current = true;
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const read = goalsRepo.get;
    vi.spyOn(goalsRepo, "get").mockImplementationOnce(async (id) => {
      const goal = await read(id);
      await gate;
      return goal;
    });
    const operation = updateGoal(
      saved.id,
      { target_books: 50 },
      { expectedUserId: boundary.reader, isCurrent: () => current }
    );
    current = false;
    release();
    await expect(operation).rejects.toThrow("reader changed");
    expect((await goalsRepo.get(saved.id))?.target_books).toBe(24);
  });
});
