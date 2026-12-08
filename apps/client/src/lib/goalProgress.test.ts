import { describe, it, expect } from "vitest";
import type { Book, Goal, ReadingSession } from "@/types";
import {
  goalStage,
  goalTarget,
  projectGoalProgress,
  type GoalProgressSnapshot,
} from "./goalProgress";
const goal: Goal = {
  id: "g",
  user_id: "reader",
  goal_type: "books_count",
  period_type: "custom",
  target_books: 12,
  target_pages: null,
  target_minutes: null,
  start_date: "2026-02-01",
  end_date: "2026-02-28",
  reminder_time: null,
  is_active: true,
  is_completed: false,
  completed_at: null,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: null,
  deleted_at: null,
};
const book = (patch: Partial<Book> = {}) =>
  ({
    id: "b",
    user_id: "reader",
    status: "completed",
    date_finished: "2026-02-01",
    current_page: 100,
    created_at: "2025-01-01T00:00:00Z",
    updated_at: "2026-02-01T12:00:00Z",
    deleted_at: null,
    ...patch,
  } as Book);
const snapshot = (
  patch: Partial<GoalProgressSnapshot> = {}
): GoalProgressSnapshot => ({
  books: [],
  logs: [],
  sessions: [],
  readAt: "2026-03-01T00:00:00Z",
  ...patch,
});
describe("recorded local goal progress", () => {
  it("counts inclusive finish dates, without all-time, unfinished, deleted or another reader books", () => {
    const records = [
      book(),
      book({ id: "last", date_finished: "2026-02-28" }),
      book({ id: "before", date_finished: "2026-01-31" }),
      book({ id: "after", date_finished: "2026-03-01" }),
      book({ id: "missing", date_finished: null }),
      book({ id: "reading", status: "reading" }),
      book({ id: "deleted", deleted_at: "2026-02-05T00:00:00Z" }),
      book({ id: "other", user_id: "other" }),
    ];
    expect(projectGoalProgress(goal, snapshot({ books: records }))).toBe(2);
  });
  it("keeps date-only legacy recorded civil dates rather than shifting an offset into another day", () => {
    expect(
      projectGoalProgress(
        { ...goal, start_date: "1999-02-05", end_date: "1999-02-05" },
        snapshot({
          books: [book({ date_finished: "1999-02-05T23:30:00-08:00" })],
        })
      )
    ).toBe(1);
  });
  it("uses existing page-position semantics for books updated in the window, not deltas or lifetime totals", () => {
    const pages = {
      ...goal,
      goal_type: "pages_count" as const,
      target_pages: 600,
    };
    expect(
      projectGoalProgress(
        pages,
        snapshot({
          books: [
            book({ current_page: 300 }),
            book({
              id: "second",
              status: "reading",
              current_page: 80,
              updated_at: "2026-02-28T12:00:00Z",
            }),
            book({
              id: "old",
              current_page: 900,
              updated_at: "2025-12-31T00:00:00Z",
            }),
          ],
        })
      )
    ).toBe(380);
    expect(goalTarget(pages)).toBe(600);
  });
  it("preserves the existing union of session and log minutes while excluding other periods/readers", () => {
    const session = (patch: Partial<ReadingSession> = {}) =>
      ({
        id: "s",
        user_id: "reader",
        book_id: "b",
        start_time: "2026-02-01T12:00:00Z",
        created_at: "2026-02-01T12:00:00Z",
        duration: 20,
        ...patch,
      } as ReadingSession);
    const value = projectGoalProgress(
      { ...goal, goal_type: "reading_time" },
      snapshot({
        sessions: [
          session(),
          session({ id: "outside", start_time: "2026-03-01T00:00:00Z" }),
          session({ id: "other", user_id: "other" }),
        ],
        logs: [
          {
            user_id: "reader",
            book_id: "b",
            page_number: 20,
            time_spent_minutes: 15,
            logged_at: "2026-02-28T23:59:59Z",
          },
          {
            user_id: "other",
            book_id: "b",
            page_number: 20,
            time_spent_minutes: 50,
            logged_at: "2026-02-02",
          },
        ],
      })
    );
    expect(value).toBe(35);
  });
  it("distinguishes an empty known snapshot from invalid records and invalid windows", () => {
    expect(projectGoalProgress(goal, snapshot())).toBe(0);
    expect(
      projectGoalProgress({ ...goal, start_date: "2026-03-01" }, snapshot())
    ).toBeNull();
    expect(
      projectGoalProgress(
        { ...goal, goal_type: "pages_count" },
        snapshot({ books: [book({ current_page: -1 })] })
      )
    ).toBeNull();
    expect(
      projectGoalProgress(
        { ...goal, goal_type: "reading_time" },
        snapshot({
          logs: [
            {
              user_id: "reader",
              book_id: "b",
              page_number: 1,
              time_spent_minutes: 5,
              logged_at: "not-a-day",
            },
          ],
        })
      )
    ).toBeNull();
  });
  it("puts each goal in exactly one meaningful stage and keeps invalid windows out of upcoming/past", () => {
    expect(goalStage(goal, "2026-02-01")).toBe("active");
    expect(goalStage(goal, "2026-02-28")).toBe("active");
    expect(goalStage(goal, "2026-01-31")).toBe("upcoming");
    expect(goalStage(goal, "2026-03-01")).toBe("past");
    expect(
      goalStage(
        { ...goal, start_date: "2027-01-01", end_date: "2025-01-01" },
        "2026-01-01"
      )
    ).toBe("review");
    expect(goalStage({ ...goal, is_completed: true }, "2027-01-01")).toBe(
      "completed"
    );
    expect(goalStage({ ...goal, is_active: false }, "2026-01-01")).toBe(
      "inactive"
    );
    expect(goalStage({ ...goal, target_books: null }, "2026-02-01")).toBe(
      "review"
    );
    expect(goalStage({ ...goal, target_books: 2.5 }, "2026-02-01")).toBe(
      "review"
    );
  });
});
