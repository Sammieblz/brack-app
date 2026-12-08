import { useEffect, useRef, useState } from "react";
import { useRetainedReaderResource } from "@/hooks/useRetainedReaderResource";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import {
  completeGoal as completeGoalApi,
  createGoal as createGoalApi,
  deleteGoal as deleteGoalApi,
  fetchGoals as fetchGoalsApi,
  updateGoal as updateGoalApi,
  type Goal,
  type GoalMutationOptions,
} from "@/services/api";
import { invalidateDashboardHomeQueries } from "@/lib/dashboardQueries";
import { readGoalProgressSnapshot } from "@/services/goalProgress";
import { getApiErrorStatus } from "@/services/api/client";
import { GoalChangeError, describeGoalChangeError } from "@/lib/goalErrors";
export type { Goal } from "@/services/api";
export type GoalMutationResult =
  | { saved: true; goal: Goal | null }
  | { saved: false; error: string };

export const useGoals = (userId?: string) => {
  const queryClient = useQueryClient();
  const { user, loading: authLoading } = useAuth();
  const reader = !authLoading && user?.id === userId ? userId : undefined;
  const resource = useRetainedReaderResource(reader, fetchGoalsApi);
  const progress = useRetainedReaderResource(reader, readGoalProgressSnapshot);
  const mounted = useRef(false),
    scope = useRef({ reader });
  if (scope.current.reader !== reader) scope.current = { reader };
  const [receipts, setReceipts] = useState<{
    reader?: string;
    upserts: Goal[];
    removed: string[];
  }>({ upserts: [], removed: [] });
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  // fetchGoals returns the canonical local merge, including pending writes and tombstones.
  // Keep receipts while that read is pending or failed; a successful read owns the list again.
  useEffect(() => {
    if (
      !resource.data ||
      resource.loading ||
      resource.refreshing ||
      resource.error
    )
      return;
    setReceipts((previous) =>
      previous.reader === reader &&
      (previous.upserts.length || previous.removed.length)
        ? { reader, upserts: [], removed: [] }
        : previous
    );
  }, [
    reader,
    resource.data,
    resource.loading,
    resource.refreshing,
    resource.error,
  ]);
  const raw = reader ? resource.data ?? [] : [];
  const owned = raw.filter(
    (goal) => goal.user_id === reader && !goal.deleted_at
  );
  const accessRejected = [401, 403, 404].includes(
    getApiErrorStatus(resource.error) ?? 0
  );
  const overlay =
    !accessRejected && receipts.reader === reader ? receipts : null;
  const goals = overlay
    ? [
        ...overlay.upserts,
        ...owned.filter(
          (goal) => !overlay.upserts.some((saved) => saved.id === goal.id)
        ),
      ].filter((goal) => !overlay.removed.includes(goal.id))
    : owned;
  const hasConfirmed = Boolean(overlay?.upserts.length);
  const refresh = async () => {
    await Promise.all([resource.refetch(), progress.refetch()]);
  };
  const mutate = async (
    work: (options: GoalMutationOptions) => Promise<Goal | null>,
    removeId?: string
  ): Promise<GoalMutationResult> => {
    if (!reader || !mounted.current || scope.current.reader !== reader)
      return { saved: false, error: "Sign in again before changing goals." };
    const owner = scope.current;
    const isCurrent = () => mounted.current && scope.current === owner;
    try {
      const goal = await work({ expectedUserId: reader, isCurrent });
      if (!isCurrent())
        return {
          saved: false,
          error: "The reader changed. Reopen your goals.",
        };
      setReceipts((previous) => {
        const current =
          previous.reader === reader
            ? previous
            : { reader, upserts: [], removed: [] };
        return {
          reader,
          upserts: goal
            ? [goal, ...current.upserts.filter((row) => row.id !== goal.id)]
            : current.upserts.filter((row) => row.id !== removeId),
          removed: removeId ? [...current.removed, removeId] : current.removed,
        };
      });
      void refresh();
      void invalidateDashboardHomeQueries(queryClient, reader).catch(
        () => undefined
      );
      return { saved: true, goal };
    } catch (error) {
      return {
        saved: false,
        error: [401, 403].includes(getApiErrorStatus(error) ?? 0)
          ? new GoalChangeError("authentication").message
          : describeGoalChangeError(error),
      };
    }
  };
  return {
    goals,
    activeGoals: goals.filter((goal) => goal.is_active && !goal.is_completed),
    loading: resource.loading && !hasConfirmed,
    refreshing: resource.refreshing || (resource.loading && hasConfirmed),
    hasLoaded: resource.data !== undefined || hasConfirmed,
    error: resource.error
      ? accessRejected
        ? "Sign in again to read your goals."
        : "Reading goals could not be refreshed. Saved goals remain available."
      : null,
    progress: progress.data,
    progressLoading: progress.loading,
    progressRefreshing: progress.refreshing,
    progressError: progress.error
      ? "Progress saved on this device could not be read."
      : null,
    createGoal: (goal: Partial<Goal>) =>
      mutate(() => createGoalApi(reader!, goal)),
    updateGoal: (
      id: string,
      updates: Partial<Goal>,
      options: GoalMutationOptions = {}
    ) =>
      mutate((owner) => updateGoalApi(id, updates, { ...options, ...owner })),
    deleteGoal: (id: string, options: GoalMutationOptions = {}) =>
      mutate(async (owner) => {
        await deleteGoalApi(id, { ...options, ...owner });
        return null;
      }, id),
    completeGoal: (id: string, options: GoalMutationOptions = {}) =>
      mutate((owner) => completeGoalApi(id, { ...options, ...owner })),
    refetch: refresh,
  };
};
