import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import type { Goal } from "@/types";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  auth: { user: { id: "reader" }, loading: false },
  read: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  complete: vi.fn(),
  remove: vi.fn(),
  progress: vi.fn(),
}));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => mocks.auth }));
vi.mock("@/services/api", () => ({
  fetchGoals: mocks.read,
  createGoal: mocks.create,
  updateGoal: mocks.update,
  completeGoal: mocks.complete,
  deleteGoal: mocks.remove,
}));
vi.mock("@/services/api/client", () => ({
  getApiErrorStatus: (error: unknown) =>
    error && typeof error === "object" && "status" in error
      ? Number(error.status)
      : null,
}));
vi.mock("@/services/goalProgress", () => ({
  readGoalProgressSnapshot: mocks.progress,
}));
import { useGoals } from "./useGoals";
import { GoalChangeError } from "@/lib/goalErrors";
const goal = (user_id = "reader", id = "g"): Goal => ({
  id,
  user_id,
  target_books: 24,
  target_pages: null,
  target_minutes: null,
  goal_type: "books_count",
  period_type: "yearly",
  start_date: "2026-01-01",
  end_date: "2026-12-31",
  reminder_time: null,
  is_active: true,
  is_completed: false,
  completed_at: null,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-12-07T12:00:00Z",
  deleted_at: null,
});
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((next) => {
    resolve = next;
  });
  return { promise, resolve };
}
let client: QueryClient;
const Wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);
beforeEach(() => {
  vi.clearAllMocks();
  mocks.auth = { user: { id: "reader" }, loading: false };
  mocks.read.mockResolvedValue([goal()]);
  mocks.progress.mockResolvedValue({
    books: [],
    sessions: [],
    logs: [],
    readAt: "2026-12-07T12:00:00Z",
  });
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});
afterEach(() => {
  cleanup();
  client.clear();
});
describe("goal mutation ownership and confirmed local outcomes", () => {
  it("returns confirmed create immediately and keeps its receipt when the subsequent read fails", async () => {
    const { result } = renderHook(() => useGoals("reader"), {
      wrapper: Wrapper,
    });
    await waitFor(() => expect(result.current.goals).toHaveLength(1));
    const saved = goal("reader", "created");
    mocks.create.mockResolvedValue(saved);
    mocks.read.mockRejectedValue(Error("Refresh failed"));
    let outcome;
    await act(async () => {
      outcome = await result.current.createGoal({
        id: "created",
        target_books: 24,
      });
    });
    expect(outcome).toEqual({ saved: true, goal: saved });
    await waitFor(() =>
      expect(result.current.error).toContain("could not be refreshed")
    );
    expect(result.current.goals.map((row) => row.id)).toEqual(["created", "g"]);
  });
  it("shows a confirmed local create even when no initial list read has succeeded", async () => {
    mocks.read.mockRejectedValue(Error("No initial read"));
    const { result } = renderHook(() => useGoals("reader"), {
      wrapper: Wrapper,
    });
    await waitFor(() => expect(result.current.error).toBeTruthy());
    mocks.create.mockResolvedValue(goal("reader", "new"));
    await act(async () => {
      await result.current.createGoal({ id: "new" });
    });
    expect(result.current.hasLoaded).toBe(true);
    expect(result.current.goals.map((row) => row.id)).toEqual(["new"]);
  });
  it("never turns failed complete/delete into confirmed outcomes or removes the saved row", async () => {
    const { result } = renderHook(() => useGoals("reader"), {
      wrapper: Wrapper,
    });
    await waitFor(() => expect(result.current.goals).toHaveLength(1));
    mocks.complete.mockRejectedValue(Error("Completion rejected"));
    mocks.remove.mockRejectedValue(Error("Delete rejected"));
    let complete, remove;
    await act(async () => {
      complete = await result.current.completeGoal("g");
      remove = await result.current.deleteGoal("g");
    });
    expect(complete).toMatchObject({
      saved: false,
      error: expect.stringContaining("not confirmed"),
    });
    expect(remove).toMatchObject({
      saved: false,
      error: expect.stringContaining("not confirmed"),
    });
    expect(JSON.stringify([complete, remove])).not.toMatch(
      /Completion rejected|Delete rejected/
    );
    expect(result.current.goals[0].is_completed).toBe(false);
  });
  it("keeps actionable version and authentication errors while hiding service details", async () => {
    const { result } = renderHook(() => useGoals("reader"), {
      wrapper: Wrapper,
    });
    await waitFor(() => expect(result.current.goals).toHaveLength(1));
    mocks.complete.mockRejectedValue(new GoalChangeError("version"));
    mocks.remove.mockRejectedValue({
      status: 403,
      message: "internal policy table",
    });
    let complete, remove;
    await act(async () => {
      complete = await result.current.completeGoal("g");
      remove = await result.current.deleteGoal("g");
    });
    expect(complete).toMatchObject({
      saved: false,
      error: expect.stringContaining("changed elsewhere"),
    });
    expect(remove).toMatchObject({
      saved: false,
      error: expect.stringContaining("Sign in again"),
    });
    expect(JSON.stringify([complete, remove])).not.toContain("internal policy");
  });
  it("rejects old callbacks and late mutation feedback after auth/account replacement", async () => {
    const pending = deferred<Goal>();
    mocks.create.mockReturnValue(pending.promise);
    const { result, rerender } = renderHook(({ id }) => useGoals(id), {
      initialProps: { id: "reader" },
      wrapper: Wrapper,
    });
    await waitFor(() => expect(result.current.goals).toHaveLength(1));
    const previous = result.current;
    let operation!: ReturnType<typeof previous.createGoal>;
    act(() => {
      operation = previous.createGoal({ id: "old-write" });
    });
    mocks.auth = { user: { id: "other" }, loading: false };
    mocks.read.mockResolvedValue([goal("other", "other-goal")]);
    rerender({ id: "other" });
    await waitFor(() => expect(result.current.goals[0]?.id).toBe("other-goal"));
    let rejected;
    await act(async () => {
      rejected = await previous.createGoal({ id: "obsolete-callback" });
    });
    expect(rejected).toMatchObject({ saved: false });
    expect(mocks.create).toHaveBeenCalledTimes(1);
    let outcome;
    await act(async () => {
      pending.resolve(goal("reader", "old-write"));
      outcome = await operation;
    });
    expect(outcome).toMatchObject({ saved: false });
    expect(result.current.goals.map((row) => row.id)).toEqual(["other-goal"]);
    mocks.auth = { user: { id: "other" }, loading: true };
    rerender({ id: "other" });
    expect(result.current.goals).toEqual([]);
    expect(result.current.progress).toBeUndefined();
  });
  it("retires an acknowledged receipt so a later canonical removal is visible", async () => {
    const { result } = renderHook(() => useGoals("reader"), {
      wrapper: Wrapper,
    });
    await waitFor(() => expect(result.current.goals).toHaveLength(1));
    const saved = goal("reader", "new");
    mocks.create.mockResolvedValue(saved);
    mocks.read.mockResolvedValue([saved]);
    await act(async () => {
      await result.current.createGoal({ id: "new" });
    });
    await waitFor(() => expect(result.current.refreshing).toBe(false));
    mocks.read.mockResolvedValue([]);
    await act(async () => {
      await result.current.refetch();
    });
    expect(result.current.goals).toEqual([]);
  });
  it("does not expose a retained receipt after an access-rejected read", async () => {
    const { result } = renderHook(() => useGoals("reader"), {
      wrapper: Wrapper,
    });
    await waitFor(() => expect(result.current.goals).toHaveLength(1));
    mocks.create.mockResolvedValue(goal("reader", "new"));
    mocks.read.mockRejectedValue(
      Object.assign(Error("Access rejected"), { status: 403 })
    );
    await act(async () => {
      await result.current.createGoal({ id: "new" });
    });
    await waitFor(() =>
      expect(result.current.error).toContain("Sign in again")
    );
    expect(result.current.goals).toEqual([]);
    expect(result.current.hasLoaded).toBe(false);
  });
});
