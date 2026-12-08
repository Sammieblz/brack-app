export * from "../home/api";
import type { Goal } from "@/types";
import type { GoalProgressSnapshot } from "@/lib/goalProgress";
import { booksRepo } from "../home/api";
import { readAccount } from "../library-tasks/state";
type Operation =
  | "read"
  | "progress"
  | "create"
  | "update"
  | "complete"
  | "delete";
type Mode = "resolve" | "reject" | "defer" | "commit-reject";
const modes: Partial<Record<Operation, Mode>> = {};
const calls: Array<{
  operation: Operation;
  owner: string;
  id?: string;
  payload?: Partial<Goal>;
}> = [];
const pending: Array<{
  operation: Operation;
  owner: string;
  settle: (success: boolean) => void;
}> = [];
const records = new Map<string, Goal[]>();
const base = (user_id: string): Goal => ({
  id: "goal-books",
  user_id,
  goal_type: "books_count",
  period_type: "yearly",
  target_books: 24,
  target_pages: null,
  target_minutes: null,
  start_date: "2026-01-01",
  end_date: "2026-12-31",
  reminder_time: null,
  is_active: true,
  is_completed: false,
  completed_at: null,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
  deleted_at: null,
});
const params = new URLSearchParams(location.search);
const scene = params.get("goalScene");
if (scene === "read-error") modes.read = "reject";
if (scene === "read-loading") modes.read = "defer";
if (scene === "progress-error") modes.progress = "reject";
if (scene === "progress-loading") modes.progress = "defer";
function rows(owner: string): Goal[] {
  if (!records.has(owner)) {
    const stored = sessionStorage.getItem("goals-fixture:" + owner);
    const initial: Goal[] = params.has("emptyGoals")
      ? []
      : [
          {
            ...base(owner),
            ...(params.has("openDates")
              ? { start_date: null, end_date: null }
              : {}),
          },
          {
            ...base(owner),
            id: "goal-pages",
            goal_type: "pages_count",
            target_books: null,
            target_pages: params.has("largeTarget") ? 2147483647 : 500,
            period_type: "monthly",
            start_date: "2026-12-01",
          },
          {
            ...base(owner),
            id: "goal-done",
            target_books: 4,
            is_active: false,
            is_completed: true,
            completed_at: "2026-10-10T12:00:00Z",
          },
        ];
    if (params.has("states"))
      initial.push(
        {
          ...base(owner),
          id: "goal-upcoming",
          target_books: 36,
          start_date: "2099-01-01",
          end_date: "2099-12-31",
        },
        {
          ...base(owner),
          id: "goal-past",
          target_books: 8,
          start_date: "1999-01-01",
          end_date: "1999-12-31",
        },
        {
          ...base(owner),
          id: "goal-inactive",
          target_books: 99,
          is_active: false,
        },
        {
          ...base(owner),
          id: "goal-review",
          target_books: 7,
          start_date: "2099-01-01",
          end_date: "1999-01-01",
        },
        {
          ...base(owner),
          id: "goal-fractional",
          target_books: 2.5,
        }
      );
    records.set(owner, stored ? JSON.parse(stored) : initial);
  }
  return records.get(owner)!;
}
function persist(owner: string, value: Goal[]) {
  records.set(owner, value);
  sessionStorage.setItem("goals-fixture:" + owner, JSON.stringify(value));
}
async function run<T>(
  operation: Operation,
  owner: string,
  work: () => T,
  id?: string,
  payload?: Partial<Goal>
): Promise<T> {
  calls.push({
    operation,
    owner,
    id,
    payload: payload && structuredClone(payload),
  });
  const mode = modes[operation] ?? "resolve";
  if (mode === "defer")
    await new Promise<void>((resolve, reject) =>
      pending.push({
        operation,
        owner,
        settle: (ok) =>
          ok ? resolve() : reject(Error(`Fixture ${operation} failed`)),
      })
    );
  if (mode === "reject") throw Error(`Fixture ${operation} failed`);
  const result = work();
  if (mode === "commit-reject")
    throw Error(`Fixture ${operation} response lost`);
  return structuredClone(result);
}
export const fetchGoals = (owner: string) =>
  run("read", owner, () => rows(owner));
export const createGoal = (owner: string, payload: Partial<Goal>) =>
  run(
    "create",
    owner,
    () => {
      const existing = rows(owner).find((g) => g.id === payload.id);
      if (existing) return existing;
      const goal = {
        ...base(owner),
        ...payload,
        id: payload.id ?? `created-${calls.length}`,
        user_id: owner,
        updated_at: new Date().toISOString(),
      };
      persist(owner, [goal, ...rows(owner)]);
      return goal;
    },
    payload.id,
    payload
  );
export const updateGoal = (id: string, payload: Partial<Goal>) => {
  const owner = readAccount()!;
  return run(
    "update",
    owner,
    () => {
      const saved = {
        ...rows(owner).find((g) => g.id === id)!,
        ...payload,
        updated_at: new Date().toISOString(),
      };
      persist(
        owner,
        rows(owner).map((g) => (g.id === id ? saved : g))
      );
      return saved;
    },
    id,
    payload
  );
};
export const completeGoal = (id: string) => {
  const owner = readAccount()!;
  return run(
    "complete",
    owner,
    () => {
      const saved = {
        ...rows(owner).find((g) => g.id === id)!,
        is_active: false,
        is_completed: true,
        completed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      persist(
        owner,
        rows(owner).map((g) => (g.id === id ? saved : g))
      );
      return saved;
    },
    id
  );
};
export const deleteGoal = (id: string) => {
  const owner = readAccount()!;
  return run(
    "delete",
    owner,
    () => {
      persist(
        owner,
        rows(owner).filter((g) => g.id !== id)
      );
    },
    id
  );
};
export const readGoalProgressSnapshot = async (
  owner: string
): Promise<GoalProgressSnapshot> => {
  const books = await booksRepo.list(owner);
  return run("progress", owner, () => ({
    books: [
      {
        ...books[0],
        user_id: owner,
        status: "completed",
        date_finished: "2026-12-05",
        current_page: 300,
        updated_at: "2026-12-05T10:00:00Z",
      },
      {
        ...books[0],
        user_id: owner,
        id: "goal-reading",
        status: "reading",
        date_finished: null,
        current_page: 80,
        updated_at: "2026-12-06T10:00:00Z",
      },
    ],
    sessions: [
      {
        id: "goal-session",
        user_id: owner,
        book_id: "goal-reading",
        duration: 20,
        start_time: "2026-12-06T09:00:00Z",
        end_time: "2026-12-06T09:20:00Z",
        created_at: "2026-12-06T09:20:00Z",
        client_session_id: "goal-session",
      },
    ],
    logs: [
      {
        id: "goal-log",
        user_id: owner,
        book_id: "goal-reading",
        page_number: 80,
        time_spent_minutes: 10,
        logged_at: "2026-12-06T10:00:00Z",
      },
    ],
    readAt: new Date().toISOString(),
  }));
};
export const goalControls = {
  configure: (operation: Operation, mode: Mode) => {
    modes[operation] = mode;
  },
  settle: (operation: Operation, success = true) => {
    const index = pending.findIndex((p) => p.operation === operation);
    if (index >= 0) pending.splice(index, 1)[0].settle(success);
  },
  snapshot: () => ({
    calls: structuredClone(calls),
    pending: pending.map(({ operation, owner }) => ({ operation, owner })),
    goals: structuredClone(rows(readAccount()!)),
  }),
};
