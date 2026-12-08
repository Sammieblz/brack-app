import type { Goal } from "@/types";
import { normalizeDateOnly } from "@/lib/dateOnly";
import { goalTarget, isGoalTarget } from "@/lib/goalProgress";

export interface GoalCreateRecovery {
  userId: string;
  payload: Partial<Goal> & { id: string };
}
const key = (userId: string) => `brack:goal-create-recovery:${userId}`;
export function readGoalCreateRecovery(
  userId: string
): GoalCreateRecovery | null | "invalid" {
  try {
    const raw = localStorage.getItem(key(userId));
    if (!raw) return null;
    const value = JSON.parse(raw) as GoalCreateRecovery;
    const p = value?.payload;
    if (
      value.userId !== userId ||
      !p ||
      typeof p.id !== "string" ||
      !p.id ||
      !["books_count", "pages_count", "reading_time"].includes(
        p.goal_type ?? ""
      ) ||
      !["monthly", "quarterly", "yearly", "custom"].includes(
        p.period_type ?? ""
      )
    )
      return "invalid";
    const target = goalTarget(p as Goal);
    if (
      !isGoalTarget(target) ||
      !normalizeDateOnly(p.start_date) ||
      !normalizeDateOnly(p.end_date) ||
      p.end_date! < p.start_date! ||
      p.start_date !== normalizeDateOnly(p.start_date) ||
      p.end_date !== normalizeDateOnly(p.end_date) ||
      p.is_active !== true ||
      p.is_completed === true ||
      p.deleted_at != null ||
      (p.created_at != null &&
        (typeof p.created_at !== "string" ||
          !Number.isFinite(Date.parse(p.created_at)))) ||
      (p.goal_type !== "books_count" && p.target_books != null) ||
      (p.goal_type !== "pages_count" && p.target_pages != null) ||
      (p.goal_type !== "reading_time" && p.target_minutes != null)
    )
      return "invalid";
    return {
      userId,
      payload: {
        id: p.id,
        goal_type: p.goal_type,
        period_type: p.period_type,
        target_books: p.target_books ?? null,
        target_pages: p.target_pages ?? null,
        target_minutes: p.target_minutes ?? null,
        start_date: p.start_date,
        end_date: p.end_date,
        is_active: true,
        ...(p.created_at ? { created_at: p.created_at } : {}),
      },
    };
  } catch {
    return "invalid";
  }
}
export function writeGoalCreateRecovery(value: GoalCreateRecovery) {
  localStorage.setItem(key(value.userId), JSON.stringify(value));
}
export function clearGoalCreateRecovery(userId: string) {
  localStorage.removeItem(key(userId));
}
