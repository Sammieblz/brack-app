import { supabase } from "@/integrations/supabase/client";
import { createLocalId, goalsRepo } from "@/services/local";
import { getCurrentAuthUser } from "./auth";
import { isConnectivityAvailable } from "@/services/connectivity";
import { readingCoreSync } from "@/services/sync/engine";
import type { Goal } from "@/types";
import { GoalChangeError } from "@/lib/goalErrors";

const syncGoals = (userId: string) => {
  if (!isConnectivityAvailable()) return;
  void readingCoreSync.syncUser(userId).catch(console.error);
};

export type { Goal } from "@/types";
const visibleGoals = (userId: string, rows: Goal[]) =>
  rows
    .filter((goal) => goal.user_id === userId && !goal.deleted_at)
    .sort(
      (left, right) =>
        (Date.parse(right.created_at) || 0) -
          (Date.parse(left.created_at) || 0) || left.id.localeCompare(right.id)
    );

export const fetchGoals = async (userId: string): Promise<Goal[]> => {
  const localGoals = await goalsRepo.list(userId);
  if (!isConnectivityAvailable()) return visibleGoals(userId, localGoals);

  const { data, error, status } = await supabase
    .from("goals")
    .select("*")
    .eq("user_id", userId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  if (error)
    throw Object.assign(new Error(error.message), error, {
      status: status ?? (error as { status?: number }).status,
    });
  await goalsRepo.upsertRemoteManyPreservingLocal(
    userId,
    ((data as Goal[]) || []).filter((goal) => goal.user_id === userId)
  );
  return visibleGoals(userId, await goalsRepo.list(userId));
};

export const fetchLatestGoal = async (userId: string): Promise<Goal | null> => {
  if (!isConnectivityAvailable()) {
    const goals = await goalsRepo.list(userId);
    return (goals[0] as Goal | undefined) ?? null;
  }

  const { data, error } = await supabase
    .from("goals")
    .select("*")
    .eq("user_id", userId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .maybeSingle();

  if (error && error.code !== "PGRST116") throw error;
  return (data as Goal | null) ?? null;
};

export const createGoal = async (
  userId: string,
  goal: Partial<Goal>
): Promise<Goal> => {
  // A caller-owned identity permits canonical readback after a lost response.
  if (goal.id) {
    const existing = await goalsRepo.get(goal.id);
    if (existing) {
      if (existing.user_id !== userId) throw new GoalChangeError("foreign");
      if (existing.deleted_at) throw new GoalChangeError("removed");
      return existing;
    }
  }
  const timestamp = new Date().toISOString();
  const localGoal = {
    id: goal.id || createLocalId(),
    user_id: userId,
    target_books: goal.target_books ?? null,
    target_pages: goal.target_pages ?? null,
    target_minutes: goal.target_minutes ?? null,
    start_date: goal.start_date ?? null,
    end_date: goal.end_date ?? null,
    reminder_time: goal.reminder_time ?? null,
    created_at: goal.created_at ?? timestamp,
    is_completed: goal.is_completed ?? false,
    goal_type: goal.goal_type ?? "books_count",
    period_type: goal.period_type ?? "yearly",
    is_active: goal.is_active ?? true,
    completed_at: goal.completed_at ?? null,
    updated_at: timestamp,
    deleted_at: null,
  } as Goal;
  await goalsRepo.upsertLocal(userId, localGoal, "create");
  syncGoals(userId);
  return localGoal;
};

export const updateGoal = async (
  goalId: string,
  updates: Partial<Goal>,
  options: GoalMutationOptions = {}
): Promise<Goal> => {
  const user = await getCurrentAuthUser();
  if (!user) throw new GoalChangeError("authentication");

  const existing = await goalsRepo.get(goalId);
  if (!existing) throw new GoalChangeError("unavailable");
  checkGoalOwner(existing, user.id, options);
  if (existing.deleted_at) throw new GoalChangeError("removed");
  if (
    Object.entries(updates).every(
      ([key, value]) => existing[key as keyof Goal] === value
    )
  )
    return existing;
  checkGoalVersion(existing, options);
  const savedGoal = {
    ...existing,
    ...updates,
    id: existing.id,
    user_id: existing.user_id,
    updated_at: new Date().toISOString(),
  } as Goal;
  await goalsRepo.upsertLocal(user.id, savedGoal, "update");
  syncGoals(user.id);
  return savedGoal;
};

export const deleteGoal = async (
  goalId: string,
  options: GoalMutationOptions = {}
): Promise<void> => {
  const user = await getCurrentAuthUser();
  if (!user) throw new GoalChangeError("authentication");

  const existing = await goalsRepo.get(goalId);
  if (!existing) throw new GoalChangeError("unavailable");
  checkGoalOwner(existing, user.id, options);
  if (existing.deleted_at) return;
  checkGoalVersion(existing, options);
  await goalsRepo.softDeleteLocal(user.id, { ...existing, is_active: false });
  syncGoals(user.id);
};

export const completeGoal = async (
  goalId: string,
  options: GoalMutationOptions = {}
): Promise<Goal> => {
  const user = await getCurrentAuthUser();
  if (!user) throw new GoalChangeError("authentication");
  const updates = {
    is_completed: true,
    completed_at: new Date().toISOString(),
    is_active: false,
    updated_at: new Date().toISOString(),
  };

  const existing = await goalsRepo.get(goalId);
  if (!existing) throw new GoalChangeError("unavailable");
  checkGoalOwner(existing, user.id, options);
  if (existing.deleted_at) throw new GoalChangeError("removed");
  if (existing.is_completed) return existing;
  checkGoalVersion(existing, options);
  const savedGoal = { ...existing, ...updates } as Goal;
  await goalsRepo.upsertLocal(user.id, savedGoal, "update");
  syncGoals(user.id);
  return savedGoal;
};

export interface GoalMutationOptions {
  expectedUserId?: string;
  expectedUpdatedAt?: string | null;
  isCurrent?: () => boolean;
}
function checkGoalOwner(
  goal: Goal,
  userId: string,
  options: GoalMutationOptions
) {
  if (
    goal.user_id !== userId ||
    (options.expectedUserId && options.expectedUserId !== userId) ||
    options.isCurrent?.() === false
  )
    throw new GoalChangeError("owner");
}
function checkGoalVersion(goal: Goal, options: GoalMutationOptions) {
  if (
    "expectedUpdatedAt" in options &&
    goal.updated_at !== options.expectedUpdatedAt
  )
    throw new GoalChangeError("version");
}
