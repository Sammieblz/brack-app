import type { Book, Goal, ReadingSession } from "@/types";
import type { ProgressLogPayload } from "@/services/sync/types";
import { normalizeDateOnly } from "@/lib/dateOnly";

export interface GoalProgressSnapshot {
  books: Book[];
  sessions: ReadingSession[];
  logs: ProgressLogPayload[];
  readAt: string;
}
export const goalUnit = (type: Goal["goal_type"]) =>
  ({ books_count: "books", pages_count: "pages", reading_time: "minutes" }[
    type
  ]);
export const goalTarget = (goal: Goal) =>
  goal.goal_type === "books_count"
    ? goal.target_books
    : goal.goal_type === "pages_count"
    ? goal.target_pages
    : goal.goal_type === "reading_time"
    ? goal.target_minutes
    : null;
/** Targets are stored in the existing SQL INTEGER columns. */
export const isGoalTarget = (value: unknown): value is number =>
  typeof value === "number" &&
  Number.isSafeInteger(value) &&
  value > 0 &&
  value <= 2147483647;
export function goalStage(
  goal: Goal,
  today: string
): "active" | "upcoming" | "past" | "completed" | "inactive" | "review" {
  if (goal.is_completed) return "completed";
  if (!goal.is_active) return "inactive";
  const start = normalizeDateOnly(goal.start_date),
    end = normalizeDateOnly(goal.end_date),
    target = goalTarget(goal);
  if (
    (goal.start_date && !start) ||
    (goal.end_date && !end) ||
    (start && end && start > end) ||
    !isGoalTarget(target)
  )
    return "review";
  if (start && start > today) return "upcoming";
  if (end && end < today) return "past";
  return "active";
}
export const goalCountingRule = (type: Goal["goal_type"]) =>
  ({
    books_count: "Completed books whose finish date is in this window.",
    pages_count:
      "Saved page positions of books updated in this window. This is not a count of page changes.",
    reading_time:
      "Saved session minutes plus time entered in progress logs in this window.",
  }[type]);

/** Read-only local projection of the existing goal transaction's rules. Never completes a goal or awards a reward. */
export function projectGoalProgress(
  goal: Goal,
  snapshot: GoalProgressSnapshot
): number | null {
  const start = normalizeDateOnly(goal.start_date),
    end = normalizeDateOnly(goal.end_date);
  if (
    (goal.start_date && !start) ||
    (goal.end_date && !end) ||
    (start && end && start > end)
  )
    return null;
  let invalid = false;
  const inWindow = (value: string | null | undefined) => {
    const day = normalizeDateOnly(value);
    if (!day) {
      invalid = true;
      return false;
    }
    return (!start || day >= start) && (!end || day <= end);
  };
  const amount = (value: number | null | undefined) => {
    if (value == null) return 0;
    if (!Number.isFinite(value) || value < 0) {
      invalid = true;
      return 0;
    }
    return value;
  };
  let current = 0;
  if (goal.goal_type === "books_count") {
    current = snapshot.books.filter(
      (book) =>
        book.user_id === goal.user_id &&
        !book.deleted_at &&
        book.status === "completed" &&
        book.date_finished &&
        inWindow(book.date_finished)
    ).length;
  } else if (goal.goal_type === "pages_count") {
    current = snapshot.books
      .filter(
        (book) =>
          book.user_id === goal.user_id &&
          !book.deleted_at &&
          inWindow(book.updated_at || book.created_at)
      )
      .reduce((sum, book) => sum + amount(book.current_page), 0);
  } else if (goal.goal_type === "reading_time") {
    current =
      snapshot.sessions
        .filter(
          (row) =>
            row.user_id === goal.user_id &&
            inWindow(row.start_time || row.created_at)
        )
        .reduce((sum, row) => sum + amount(row.duration), 0) +
      snapshot.logs
        .filter(
          (row) => row.user_id === goal.user_id && inWindow(row.logged_at)
        )
        .reduce((sum, row) => sum + amount(row.time_spent_minutes), 0);
  } else return null;
  return invalid || !Number.isFinite(current) ? null : current;
}
