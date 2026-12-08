import { useEffect, useRef, useState } from "react";
import { format } from "date-fns";
import type { Goal } from "@/types";
import { useGoals } from "@/hooks/useGoals";
import { useAuth } from "@/hooks/useAuth";
import { GoalEditor } from "@/components/goals/GoalEditor";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Dialog } from "@/components/ui/dialog";
import {
  AdaptiveDialogBody,
  AdaptiveDialogContent,
  AdaptiveDialogDescription,
  AdaptiveDialogHeader,
  AdaptiveDialogTitle,
} from "@/components/ui/adaptive-dialog";
import {
  LoadingError,
  LoadingRegion,
} from "@/components/loading/LoadingRegion";
import { GoalsSkeleton } from "@/components/skeletons/ReadingRouteSkeletons";
import { PremiumEmptyState } from "@/components/empty/PremiumEmptyState";
import { todayDateOnly, toLocalDate } from "@/lib/dateOnly";
import {
  goalStage,
  isGoalTarget,
  goalCountingRule,
  goalTarget,
  goalUnit,
  projectGoalProgress,
} from "@/lib/goalProgress";
import {
  clearGoalCreateRecovery,
  readGoalCreateRecovery,
  type GoalCreateRecovery,
} from "@/lib/goalDraftRecovery";
import { APP_ICONS } from "@/config/iconography";

type EditorTask = {
  goal: Goal | null;
  recovery: GoalCreateRecovery | null;
  invoker: HTMLElement | null;
};
type ActionTask = {
  kind: "complete" | "delete";
  goal: Goal;
  invoker: HTMLElement | null;
};
const actionClass = "min-h-11 h-auto max-w-full whitespace-normal py-3";
const dateLabel = (value: string | null) => {
  const date = toLocalDate(value);
  return date ? format(date, "PP") : value ? "Date needs review" : null;
};
const windowLabel = (goal: Goal) =>
  `${dateLabel(goal.start_date) ?? "Open start"} – ${
    dateLabel(goal.end_date) ?? "Open end"
  }`;
const targetLabel = (goal: Goal) =>
  `${goalTarget(goal)?.toLocaleString() ?? "Unspecified"} ${
    goalUnit(goal.goal_type) ?? "target"
  }`;

export const GoalManager = ({ userId }: { userId: string }) => {
  const data = useGoals(userId),
    { user, loading: authLoading } = useAuth();
  const [editor, setEditor] = useState<EditorTask | null>(null),
    [action, setAction] = useState<ActionTask | null>(null);
  const [pending, setPending] = useState(false),
    [actionError, setActionError] = useState<string | null>(null),
    [notice, setNotice] = useState("");
  const [recovery, setRecovery] = useState(() =>
    readGoalCreateRecovery(userId)
  );
  const [clearReview, setClearReview] = useState(false);
  const resumeRef = useRef<HTMLButtonElement>(null);
  const createRef = useRef<HTMLButtonElement>(null),
    lock = useRef(false),
    mounted = useRef(false),
    scope = useRef({ id: user?.id, loading: authLoading });
  if (scope.current.id !== user?.id || scope.current.loading !== authLoading)
    scope.current = { id: user?.id, loading: authLoading };
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const ready = !authLoading && user?.id === userId;
  const beginCreate = (invoker: HTMLElement) => {
    const saved = readGoalCreateRecovery(userId);
    setRecovery(saved);
    if (saved === "invalid") {
      setNotice(
        "A saved retry record needs review. Refresh and check your goals before clearing it."
      );
      return;
    }
    setEditor({ goal: null, recovery: saved, invoker });
  };
  const beginAction = (
    kind: ActionTask["kind"],
    goal: Goal,
    invoker: HTMLElement
  ) => {
    setActionError(null);
    setAction({ kind, goal, invoker });
  };
  const finishAction = async () => {
    if (
      !ready ||
      !action ||
      lock.current ||
      !mounted.current ||
      scope.current.id !== userId ||
      scope.current.loading
    )
      return;
    const task = action,
      owner = scope.current;
    const current = () => mounted.current && scope.current === owner;
    lock.current = true;
    setPending(true);
    setActionError(null);
    try {
      const options = { expectedUpdatedAt: task.goal.updated_at };
      const result =
        task.kind === "delete"
          ? await data.deleteGoal(task.goal.id, options)
          : await data.completeGoal(task.goal.id, options);
      if (!current()) return;
      if (result?.saved) {
        setNotice(
          task.kind === "delete"
            ? "Goal removed on this device. It will sync automatically."
            : "Goal marked complete on this device. It will sync automatically."
        );
        setAction(null);
      } else
        setActionError(
          result?.saved === false
            ? result.error
            : "This change was not confirmed. The goal has been kept for review."
        );
    } catch {
      if (current())
        setActionError(
          "This change was not confirmed. Refresh and review the goal before retrying."
        );
    } finally {
      if (current()) {
        lock.current = false;
        setPending(false);
      }
    }
  };
  const restore = (invoker: HTMLElement | null, event: Event) => {
    event.preventDefault();
    const target =
      invoker?.isConnected &&
      invoker.getClientRects().length &&
      !invoker.matches(":disabled")
        ? invoker
        : recoveryFocus();
    target?.focus();
  };
  const recoveryFocus = () =>
    [resumeRef.current, createRef.current].find(
      (node) =>
        node?.isConnected && node.getClientRects().length && !node.disabled
    ) ?? null;
  const today = todayDateOnly();
  const groups = [
    ["Active goals", "active"],
    ["Upcoming goals", "upcoming"],
    ["Past goal windows", "past"],
    ["Completed goals", "completed"],
    ["Inactive goals", "inactive"],
    ["Goals to review", "review"],
  ].map(([title, stage]) => ({
    title,
    primary: stage === "active",
    goals: data.goals.filter((goal) => goalStage(goal, today) === stage),
  }));
  const row = (goal: Goal) => {
    const stage = goalStage(goal, today);
    const target = goalTarget(goal),
      current = data.progress ? projectGoalProgress(goal, data.progress) : null;
    const targetValid = isGoalTarget(target);
    return (
      <article
        key={goal.id}
        aria-label={`${targetLabel(goal)}: ${windowLabel(goal)}`}
        className="min-w-0 space-y-4 border-b border-border py-5"
      >
        <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-[1_1_12rem]">
            <h3 className="break-words font-display text-2xl font-semibold">
              {targetLabel(goal)}
            </h3>
            <p className="mt-1 break-words text-sm capitalize">
              {goal.period_type} · {windowLabel(goal)}
            </p>
          </div>
          <p className="text-sm">
            {goal.is_completed
              ? "Marked complete"
              : stage === "upcoming"
              ? "Upcoming"
              : stage === "past"
              ? "Window ended"
              : stage === "review"
              ? "Needs review"
              : goal.is_active
              ? "Open target"
              : "Inactive"}
          </p>
        </div>
        {!goal.is_completed && (
          <div className="space-y-2">
            {data.progressLoading ? (
              <p role="status" className="text-sm">
                Reading progress saved on this device…
              </p>
            ) : current != null && targetValid ? (
              <>
                <p className="break-words text-sm">
                  Saved here:{" "}
                  <strong>
                    {current.toLocaleString()} of {target!.toLocaleString()}{" "}
                    {goalUnit(goal.goal_type)}
                  </strong>
                  . {Math.max(0, target! - current).toLocaleString()} remaining.
                </p>
                <Progress
                  value={Math.min(100, Math.max(0, (current / target!) * 100))}
                  aria-label={`${targetLabel(
                    goal
                  )} progress saved on this device`}
                  getValueLabel={() =>
                    `${current} of ${target} ${goalUnit(
                      goal.goal_type
                    )} saved on this device`
                  }
                />
              </>
            ) : (
              <p className="text-sm">
                {!targetValid
                  ? "This target needs review. Edit the goal to set a valid target."
                  : stage === "review"
                  ? "This goal’s dates need review. Edit the goal to choose a valid window."
                  : "Progress saved on this device is unavailable. Refresh to try again."}
              </p>
            )}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            className={actionClass}
            onClick={(event) =>
              setEditor({ goal, recovery: null, invoker: event.currentTarget })
            }
          >
            Edit goal
          </Button>
          {!goal.is_completed && (
            <Button
              variant="outline"
              className={actionClass}
              onClick={(event) =>
                beginAction("complete", goal, event.currentTarget)
              }
            >
              Mark complete
            </Button>
          )}
          <details className="min-w-0 max-w-full">
            <summary className="min-h-11 cursor-pointer rounded-sm px-3 py-3 text-sm font-medium">
              More options
            </summary>
            <div className="space-y-3 border-l-2 border-border px-3 py-3 text-sm">
              <p>{goalCountingRule(goal.goal_type)}</p>
              <p>
                These are records saved on this device, using their recorded
                activity dates. Other-device changes appear after sync. Marking
                a goal complete closes your target; it does not change reading
                history.
              </p>
              <Button
                variant="outline"
                className={actionClass}
                onClick={(event) =>
                  beginAction("delete", goal, event.currentTarget)
                }
              >
                Delete goal
              </Button>
            </div>
          </details>
        </div>
      </article>
    );
  };
  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 text-foreground">
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
        <div className="min-w-0 flex-[1_1_15rem]">
          <h2 className="font-display text-2xl font-semibold">
            Your reading targets
          </h2>
          <p className="mt-2 max-w-xl text-sm">
            Make room for your next chapter. Keep books, pages and reading time
            as separate targets.
          </p>
        </div>
        <Button
          ref={createRef}
          className={actionClass}
          disabled={!ready || Boolean(recovery)}
          onClick={(event) => beginCreate(event.currentTarget)}
        >
          <APP_ICONS.common.add
            className="mr-2 h-4 w-4 shrink-0"
            aria-hidden="true"
          />
          Create Goal
        </Button>
      </div>
      <p role="status" className={notice ? "text-sm" : "sr-only"}>
        {notice}
      </p>
      {recovery && (
        <section
          aria-label="Previous goal save recovery"
          className="space-y-3 border-l-2 border-primary pl-4 text-sm"
        >
          <p>
            {recovery === "invalid"
              ? "A previous goal save could not be recovered. Review your saved goals before starting again."
              : "A previous goal save still needs review. Resume it to check its status and avoid another copy."}
          </p>
          <div className="flex flex-wrap gap-2">
            {recovery !== "invalid" && (
              <Button
                ref={resumeRef}
                variant="outline"
                className={actionClass}
                onClick={(event) => beginCreate(event.currentTarget)}
              >
                Resume goal save
              </Button>
            )}
            <Button
              variant="outline"
              className={actionClass}
              onClick={() => setClearReview(true)}
            >
              Review before starting again
            </Button>
          </div>
          {clearReview && (
            <div className="space-y-3">
              <p>
                Review your saved goals before starting again. The previous goal
                may already exist; clearing this reminder does not undo that
                save.
              </p>
              <Button
                variant="outline"
                className={actionClass}
                onClick={() => {
                  try {
                    clearGoalCreateRecovery(userId);
                    setRecovery(null);
                    setClearReview(false);
                    requestAnimationFrame(() => createRef.current?.focus());
                  } catch {
                    setNotice(
                      "Could not clear this reminder. Check device storage and privacy permissions, then try again."
                    );
                  }
                }}
              >
                I reviewed my goals; start again
              </Button>
            </div>
          )}
        </section>
      )}
      <LoadingRegion
        loading={data.loading}
        refreshing={data.refreshing}
        label="Reading goals"
      >
        {data.error && (
          <LoadingError
            message={data.error}
            onRetry={() => void data.refetch()}
          />
        )}
        {data.progressError && (
          <LoadingError
            message={data.progressError}
            onRetry={() => void data.refetch()}
          />
        )}
        {data.loading ? (
          <GoalsSkeleton />
        ) : (
          (!data.error || data.hasLoaded) && (
            <div className="space-y-6">
              {data.goals.length === 0 ? (
                <PremiumEmptyState
                  asset="emptyGoals"
                  title="Choose a reading target"
                  description="Start with one clear goal. Your reading still counts when you have no goal."
                />
              ) : (
                groups.map((group) =>
                  group.primary ? (
                    <section key={group.title} aria-label={group.title}>
                      <h2 className="font-display text-lg font-semibold">
                        {group.title} ({group.goals.length})
                      </h2>
                      {group.goals.length ? (
                        group.goals.map(row)
                      ) : (
                        <p className="py-4 text-sm">
                          No current targets. Upcoming and past windows are
                          available below.
                        </p>
                      )}
                    </section>
                  ) : (
                    group.goals.length > 0 && (
                      <details
                        key={group.title}
                        className="border-b border-border"
                      >
                        <summary className="min-h-11 cursor-pointer py-3 font-display text-lg font-semibold">
                          {group.title} ({group.goals.length})
                        </summary>
                        {group.goals.map(row)}
                      </details>
                    )
                  )
                )
              )}
            </div>
          )
        )}
      </LoadingRegion>
      {data.progress && (
        <p className="text-sm">
          Device progress snapshot:{" "}
          {Number.isFinite(Date.parse(data.progress.readAt))
            ? format(new Date(data.progress.readAt), "PPp")
            : "read time unavailable"}
          .
        </p>
      )}
      <Button
        variant="outline"
        className={actionClass}
        disabled={data.refreshing || data.progressRefreshing}
        onClick={() => void data.refetch()}
      >
        {data.refreshing || data.progressRefreshing
          ? "Refreshing goals…"
          : "Refresh goals"}
      </Button>
      {ready && editor && (
        <GoalEditor
          userId={userId}
          goal={editor.goal}
          recovery={editor.recovery}
          invoker={editor.invoker}
          fallbackFocus={recoveryFocus}
          save={(payload) =>
            editor.goal
              ? data.updateGoal(editor.goal.id, payload, {
                  expectedUpdatedAt: editor.goal.updated_at,
                })
              : data.createGoal(payload)
          }
          onSaved={() => {
            setEditor(null);
            setRecovery(readGoalCreateRecovery(userId));
            setNotice(
              "Goal saved on this device. It will sync automatically. Review its current target below."
            );
          }}
          onClose={() => {
            setEditor(null);
            setRecovery(readGoalCreateRecovery(userId));
          }}
        />
      )}
      {ready && action && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open && !lock.current) setAction(null);
          }}
        >
          <AdaptiveDialogContent
            size="compact"
            onCloseAutoFocus={(event) => restore(action.invoker, event)}
          >
            <AdaptiveDialogHeader>
              <AdaptiveDialogTitle>
                {action.kind === "delete"
                  ? "Delete Goal"
                  : "Mark goal complete?"}
              </AdaptiveDialogTitle>
              <AdaptiveDialogDescription>
                {targetLabel(action.goal)} · {windowLabel(action.goal)}
              </AdaptiveDialogDescription>
            </AdaptiveDialogHeader>
            <AdaptiveDialogBody className="space-y-4">
              <p className="text-sm">
                {action.kind === "delete"
                  ? "Delete this goal on this device and sync the change automatically. Your books and reading history stay available."
                  : "Mark this goal complete when you are ready to close it. Your recorded reading progress stays separate."}
              </p>
              {actionError && (
                <div className="space-y-3">
                  <p role="alert" className="text-sm">
                    {actionError}
                  </p>
                  <Button
                    variant="outline"
                    className={actionClass}
                    onClick={() => {
                      setAction(null);
                      void data.refetch();
                    }}
                  >
                    Refresh and review goals
                  </Button>
                </div>
              )}
              {pending && (
                <p role="status">Saving this change on your device…</p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  disabled={pending}
                  className={actionClass}
                  onClick={() => setAction(null)}
                >
                  Cancel
                </Button>
                <Button
                  disabled={pending}
                  className={actionClass}
                  onClick={() => void finishAction()}
                >
                  {pending
                    ? "Saving…"
                    : action.kind === "delete"
                    ? "Delete"
                    : "Mark complete"}
                </Button>
              </div>
            </AdaptiveDialogBody>
          </AdaptiveDialogContent>
        </Dialog>
      )}
    </div>
  );
};
