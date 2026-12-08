import { useEffect, useId, useRef, useState } from "react";
import type { Goal } from "@/types";
import type { GoalMutationResult } from "@/hooks/useGoals";
import { useAuth } from "@/hooks/useAuth";
import { useAppBackGuard } from "@/hooks/useAppBackGuard";
import { Dialog } from "@/components/ui/dialog";
import {
  AdaptiveDialogBody,
  AdaptiveDialogContent,
  AdaptiveDialogDescription,
  AdaptiveDialogHeader,
  AdaptiveDialogTitle,
} from "@/components/ui/adaptive-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/components/ui/date-picker";
import { normalizeDateOnly } from "@/lib/dateOnly";
import { goalTarget, goalUnit, isGoalTarget } from "@/lib/goalProgress";
import { createLocalId } from "@/services/local";
import {
  clearGoalCreateRecovery,
  writeGoalCreateRecovery,
  type GoalCreateRecovery,
} from "@/lib/goalDraftRecovery";

interface Props {
  userId: string;
  goal: Goal | null;
  recovery: GoalCreateRecovery | null;
  invoker: HTMLElement | null;
  fallbackFocus: () => HTMLElement | null;
  save: (payload: Partial<Goal>) => Promise<GoalMutationResult>;
  onSaved: () => void;
  onClose: () => void;
}
const control =
  "min-h-11 w-full max-w-full rounded-md border border-input bg-background px-3 py-2 text-base text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring";
export function GoalEditor({
  userId,
  goal,
  recovery,
  invoker,
  fallbackFocus,
  save,
  onSaved,
  onClose,
}: Props) {
  const { user, loading } = useAuth();
  const seed = goal ?? recovery?.payload;
  const [type, setType] = useState<Goal["goal_type"]>(
    seed?.goal_type &&
      ["books_count", "pages_count", "reading_time"].includes(seed.goal_type)
      ? seed.goal_type
      : "books_count"
  );
  const [period, setPeriod] = useState<Goal["period_type"]>(
    seed?.period_type &&
      ["monthly", "quarterly", "yearly", "custom"].includes(seed.period_type)
      ? seed.period_type
      : "yearly"
  );
  const [target, setTarget] = useState(
    seed ? String(goalTarget(seed as Goal) ?? "") : ""
  );
  const [start, setStart] = useState(normalizeDateOnly(seed?.start_date));
  const [end, setEnd] = useState(normalizeDateOnly(seed?.end_date));
  const [startValid, setStartValid] = useState(true),
    [endValid, setEndValid] = useState(true);
  const dateTouched = useRef(false);
  const [submitted, setSubmitted] = useState<Partial<Goal> | null>(
    recovery?.payload ?? null
  );
  const [pending, setPending] = useState(false),
    [discard, setDiscard] = useState(false),
    [error, setError] = useState<string | null>(null);
  const lock = useRef(false),
    mounted = useRef(false),
    owner = useRef({ id: user?.id, loading });
  if (owner.current.id !== user?.id || owner.current.loading !== loading)
    owner.current = { id: user?.id, loading };
  const input = useRef<HTMLInputElement>(null),
    keep = useRef<HTMLButtonElement>(null),
    retry = useRef<HTMLButtonElement>(null);
  const id = useId();
  const baseline = useRef(JSON.stringify([type, period, target, start, end]));
  const isDirty = () =>
    Boolean(submitted) ||
    (dateTouched.current && (!startValid || !endValid)) ||
    JSON.stringify([type, period, target, start, end]) !== baseline.current;
  const frozen = Boolean(submitted);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    if (discard) keep.current?.focus();
  }, [discard]);
  const requestClose = () => {
    if (lock.current) return;
    if (isDirty()) {
      setDiscard(true);
      return;
    }
    onClose();
  };
  useAppBackGuard(true, () => {
    requestClose();
    return false;
  });
  const submit = async () => {
    if (
      lock.current ||
      !mounted.current ||
      loading ||
      user?.id !== userId ||
      owner.current.id !== userId ||
      owner.current.loading
    )
      return;
    const scope = owner.current;
    const current = () => mounted.current && owner.current === scope;
    let payload = submitted;
    if (!payload) {
      const numeric = Number(target);
      if (!target.trim() || !isGoalTarget(numeric)) {
        setError("Enter a whole-number target from 1 to 2,147,483,647.");
        input.current?.focus();
        return;
      }
      if (
        !startValid ||
        !endValid ||
        (!goal && (!start || !end)) ||
        (start && !normalizeDateOnly(start)) ||
        (end && !normalizeDateOnly(end)) ||
        (start && end && end < start)
      ) {
        setError("Choose valid dates, with the end on or after the start.");
        return;
      }
      payload = {
        goal_type: type,
        period_type: period,
        target_books: null,
        target_pages: null,
        target_minutes: null,
        [type === "books_count"
          ? "target_books"
          : type === "pages_count"
          ? "target_pages"
          : "target_minutes"]: numeric,
        start_date: start,
        end_date: end,
        ...(!goal
          ? {
              id: createLocalId(),
              created_at: new Date().toISOString(),
              is_active: true,
            }
          : {}),
      };
      if (!goal) {
        try {
          writeGoalCreateRecovery({
            userId,
            payload: payload as GoalCreateRecovery["payload"],
          });
        } catch {
          setError(
            "Could not keep a safe retry on this device. Check device storage and privacy permissions, then try again. No goal save was started."
          );
          return;
        }
      }
      setSubmitted(payload);
    }
    lock.current = true;
    setPending(true);
    setError(null);
    try {
      const result = await save(payload);
      if (!current()) return;
      if (result?.saved) {
        if (!goal) {
          try {
            clearGoalCreateRecovery(userId);
          } catch {
            /* Saved goal stays successful; the manager can retain a harmless recovery reminder. */
          }
        }
        onSaved();
      } else
        setError(
          result?.saved === false
            ? result.error
            : "The save was not confirmed. Retry the same submitted target."
        );
    } catch {
      if (current())
        setError(
          "The save was not confirmed. The submitted target is kept; retry the same save or review your goals."
        );
    } finally {
      if (current()) {
        lock.current = false;
        setPending(false);
      }
    }
  };
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) requestClose();
      }}
    >
      <AdaptiveDialogContent
        size="compact"
        onCloseAutoFocus={(event) => {
          const target =
            invoker?.isConnected &&
            invoker.getClientRects().length &&
            !invoker.matches(":disabled")
              ? invoker
              : fallbackFocus();
          if (target?.isConnected) {
            event.preventDefault();
            target.focus();
          }
        }}
      >
        <AdaptiveDialogHeader>
          <AdaptiveDialogTitle>
            {goal ? "Edit Goal" : "Create New Goal"}
          </AdaptiveDialogTitle>
          <AdaptiveDialogDescription>
            One reading target, with a clear unit and calendar window.
          </AdaptiveDialogDescription>
        </AdaptiveDialogHeader>
        <AdaptiveDialogBody>
          <form
            noValidate
            className="space-y-5"
            onInputCapture={(event) => {
              if (
                event.target instanceof HTMLInputElement &&
                event.target.id.startsWith("goal-")
              )
                dateTouched.current = true;
            }}
            onSubmit={(event) => {
              event.preventDefault();
              void submit();
            }}
          >
            <fieldset
              disabled={pending || frozen || discard}
              className="min-w-0 space-y-4"
            >
              <legend className="sr-only">Goal details</legend>
              <div className="space-y-2">
                <Label htmlFor={`${id}-type`}>Goal Type</Label>
                <select
                  id={`${id}-type`}
                  className={control}
                  value={type}
                  onChange={(event) =>
                    setType(event.target.value as Goal["goal_type"])
                  }
                >
                  <option value="books_count">Books Count</option>
                  <option value="pages_count">Pages Count</option>
                  <option value="reading_time">Reading Time (minutes)</option>
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor={id}>Target</Label>
                <Input
                  ref={input}
                  id={id}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  step={1}
                  value={target}
                  aria-describedby={error ? `${id}-error` : undefined}
                  className="min-h-11 text-base"
                  onChange={(event) => setTarget(event.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor={`${id}-period`}>Period</Label>
                <select
                  id={`${id}-period`}
                  className={control}
                  value={period}
                  onChange={(event) =>
                    setPeriod(event.target.value as Goal["period_type"])
                  }
                >
                  <option value="monthly">Monthly</option>
                  <option value="quarterly">Quarterly</option>
                  <option value="yearly">Yearly</option>
                  <option value="custom">Custom</option>
                </select>
                <p className="text-sm">
                  The dates below define the window; changing the period label
                  keeps your dates.
                </p>
              </div>
              <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
                <DatePicker
                  className="min-w-0"
                  id="goal-start-date"
                  label="Start Date"
                  value={start}
                  onChange={setStart}
                  maxDate={end}
                  showToday
                  required={!goal}
                  onValidityChange={setStartValid}
                />
                <DatePicker
                  className="min-w-0"
                  id="goal-end-date"
                  label="End Date"
                  value={end}
                  onChange={setEnd}
                  minDate={start}
                  showToday
                  required={!goal}
                  onValidityChange={setEndValid}
                />
              </div>
            </fieldset>
            <p
              className="break-words border-l-2 border-primary pl-3 text-sm"
              aria-label="Goal summary"
            >
              {target
                ? `${target} ${
                    Number(target) === 1
                      ? goalUnit(type).slice(0, -1)
                      : goalUnit(type)
                  }`
                : "Choose your target"}{" "}
              · {start || "Open start"} – {end || "Open end"}.{" "}
              {goal
                ? "Existing open dates can remain open."
                : "Both dates are required for a new goal."}
            </p>
            {pending && <p role="status">Saving this goal on your device…</p>}
            {error && (
              <p
                id={`${id}-error`}
                role="alert"
                className="break-words text-sm"
              >
                {error}
              </p>
            )}
            {frozen && !pending && (
              <p className="text-sm">
                This submitted target is locked while its outcome needs review.
                {goal
                  ? " Closing does not undo any change that may already have saved. Refresh before editing again."
                  : " Closing keeps this submitted goal available to resume on this device."}
              </p>
            )}
            {discard ? (
              <section
                aria-label="Discard goal draft confirmation"
                className="space-y-3 border-y py-4"
              >
                <p>
                  {frozen
                    ? goal
                      ? "Close this edit review? Closing does not undo any saved change. Refresh your goals before editing again."
                      : "Close this save review? You can resume this submitted goal on this device."
                    : "Discard this unsaved goal draft?"}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    ref={keep}
                    type="button"
                    variant="outline"
                    className="min-h-11 h-auto whitespace-normal"
                    onClick={() => {
                      setDiscard(false);
                      requestAnimationFrame(() =>
                        frozen ? retry.current?.focus() : input.current?.focus()
                      );
                    }}
                  >
                    {frozen ? "Keep reviewing" : "Keep editing"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-11 h-auto whitespace-normal"
                    onClick={onClose}
                  >
                    {frozen ? "Close review" : "Discard draft"}
                  </Button>
                </div>
              </section>
            ) : (
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 h-auto whitespace-normal"
                  disabled={pending}
                  onClick={requestClose}
                >
                  Cancel
                </Button>
                <Button
                  ref={retry}
                  type="submit"
                  className="min-h-11 h-auto flex-1 whitespace-normal py-3"
                  disabled={pending || (!frozen && (!startValid || !endValid))}
                >
                  {pending
                    ? "Saving…"
                    : frozen
                    ? "Retry same goal save"
                    : goal
                    ? "Save changes"
                    : "Create Goal"}
                </Button>
              </div>
            )}
          </form>
        </AdaptiveDialogBody>
      </AdaptiveDialogContent>
    </Dialog>
  );
}
