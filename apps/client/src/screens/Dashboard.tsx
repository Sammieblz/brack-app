import { useEffect, useMemo, useRef, useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Clock, Medal1st, NavArrowRight } from "iconoir-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ContinueReading } from "@/components/dashboard/ContinueReading";
import { ProgressLogger } from "@/components/ProgressLogger";
import { PullToRefresh } from "@/components/PullToRefresh";
import { PremiumEmptyState } from "@/components/empty/PremiumEmptyState";
import { MobileLayout } from "@/components/MobileLayout";
import { MobileHeader } from "@/components/MobileHeader";
import { NativeHeader } from "@/components/NativeHeader";
import { NativeScrollView } from "@/components/NativeScrollView";
import { GoalsSheet, GoalsSheetTrigger } from "@/components/GoalsSheet";
import { AppIcon } from "@/components/ui/app-icon";
import { ReaderHud } from "@/components/ReaderHud";
import { DailyFocusCard } from "@/components/DailyFocusCard";
import { DashboardStreakCard } from "@/components/dashboard/DashboardStreakCard";
import { StreakCelebrationOverlay } from "@/components/StreakCelebrationOverlay";
import { CurrencyIcon } from "@/components/CurrencyIcon";
import {
  DashboardCardSkeleton,
  DashboardSummarySkeleton,
  DailyFocusSkeleton,
} from "@/components/skeletons/DashboardCardSkeleton";
import { ActivityItemSkeleton } from "@/components/skeletons/ActivityItemSkeleton";
import { LoadingRegion } from "@/components/loading/LoadingRegion";
import { useAuth } from "@/hooks/useAuth";
import { useIsMobile } from "@/hooks/use-mobile";
import { useDashboardHomeData } from "@/hooks/useDashboardHomeData";
import { useOnboardingStatus } from "@/hooks/useOnboardingStatus";
import { useFeatureFlags } from "@/hooks/useFeatureFlags";
import { useConfirmedRewardFeedback } from "@/hooks/useConfirmedRewardFeedback";
import { useStreakCelebration } from "@/hooks/useStreakCelebration";
import { useProfileContext } from "@/contexts/ProfileContext";
import { useTimer } from "@/contexts/TimerContext";
import type { Book as BookType, OnboardingStatus } from "@/types";
import type {
  DashboardJourneyFreshness,
  DashboardMilestone,
  DashboardRecentActivity,
} from "@/services/api/dashboard";
import type { QuestAssignment } from "@/services/api/gamification";
import { applyReadingStreakFreeze } from "@/services/api";
import { needsSetupPrompt } from "@/services/onboarding";
import { trackCoreEvent } from "@/services/telemetry";
import {
  getDateKeyInTimeZone,
  getRecentActivityInsight,
  selectDailyFocusQuest,
  type DailyFocusAction,
} from "@/lib/dashboardGamification";
import { getDashboardStreakPresentation } from "@/lib/dashboardStreak";
import { APP_ICONS } from "@/config/iconography";
import { toLocalDate } from "@/lib/dateOnly";
import { format } from "date-fns";
import { getDashboardFetchObservation } from "@/lib/dashboardQueries";

const Dashboard = () => {
  const { user, loading: authLoading } = useAuth();
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const location = useLocation();
  const { profile } = useProfileContext();
  const { status: onboardingStatus } = useOnboardingStatus(user?.id);
  const { gamificationEnabled } = useFeatureFlags();
  const timer = useTimer();
  const {
    startTimer,
    isSaving: timerSaving,
    isStarting: timerStarting,
    saveFrozen: timerSaveFrozen,
  } = timer;
  const {
    dashboardHome,
    journey,
    primaryBook,
    secondaryBooks,
    loading,
    fetching,
    error,
    journeyError,
    source,
    cachedAt,
    journeyFreshness,
    hasCurrentSessionLiveResponse,
    canMutateEconomy,
    provisional,
    refetch,
  } = useDashboardHomeData(user?.id, gamificationEnabled);
  const [progressBook, setProgressBook] = useState<BookType | null>(null);
  const progressTriggerRef = useRef<HTMLElement | null>(null);
  const [goalsOpen, setGoalsOpen] = useState(false);
  const [goalsOwner, setGoalsOwner] = useState<string | null>(null);
  const goalsVisible = goalsOpen && goalsOwner === user?.id && !authLoading;
  const goalsTriggerRef = useRef<HTMLButtonElement>(null);
  const [usingFreeze, setUsingFreeze] = useState(false);
  const [freezeRefreshing, setFreezeRefreshing] = useState(false);
  const [freezeReceipt, setFreezeReceipt] = useState<{
    userId: string;
    date: string;
    generation: number;
    snapshot: typeof dashboardHome;
  } | null>(null);
  const [freezeIssue, setFreezeIssue] = useState<{
    generation: number;
    snapshot: typeof dashboardHome;
    message: string;
  } | null>(null);
  const [freezeNotice, setFreezeNotice] = useState<string | null>(null);
  const freezePending = useRef(false);
  const refreshPending = useRef(false);
  const [homeRefreshing, setHomeRefreshing] = useState(false);
  const [homeRefreshIssue, setHomeRefreshIssue] = useState<{
    userId: string;
    message: string;
  } | null>(null);
  const latestHome = useRef({ data: dashboardHome, source });
  latestHome.current = { data: dashboardHome, source };
  const mounted = useRef(false);
  const mutationScope = useRef({
    userId: user?.id ?? null,
    loading: authLoading,
  });
  if (
    mutationScope.current.userId !== (user?.id ?? null) ||
    mutationScope.current.loading !== authLoading
  ) {
    mutationScope.current = { userId: user?.id ?? null, loading: authLoading };
    freezePending.current = false;
    refreshPending.current = false;
  }
  const savedGroups = location.state?.brackHome;
  const groups: Partial<
    Record<"books" | "journey" | "insights" | "activity", boolean>
  > =
    savedGroups?.owner === user?.id &&
    savedGroups?.groups &&
    typeof savedGroups.groups === "object"
      ? savedGroups.groups
      : {};
  const journeyDetailsOpen = Boolean(groups.journey);
  const setGroup = (key: keyof typeof groups, open: boolean) => {
    if (Boolean(groups[key]) === open) return;
    navigate(
      {
        pathname: location.pathname,
        search: location.search,
        hash: location.hash,
      },
      {
        replace: true,
        state: {
          ...location.state,
          brackHome: { owner: user?.id, groups: { ...groups, [key]: open } },
        },
      }
    );
  };
  const [streakClock, setStreakClock] = useState(Date.now);

  useEffect(() => {
    mounted.current = true;
    setProgressBook(null);
    progressTriggerRef.current = null;
    setGoalsOpen(false);
    setGoalsOwner(null);
    setHomeRefreshing(false);
    setHomeRefreshIssue(null);
    setUsingFreeze(false);
    setFreezeRefreshing(false);
    setFreezeReceipt(null);
    setFreezeIssue(null);
    setFreezeNotice(null);
    return () => {
      mounted.current = false;
    };
  }, [authLoading, user?.id]);

  const openProgressLogger = (book: BookType, invoker?: HTMLElement) => {
    if (authLoading || !user || book.user_id !== user.id) return;
    progressTriggerRef.current =
      invoker ??
      (document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null);
    setProgressBook(book);
  };

  useEffect(() => {
    const timer = window.setInterval(() => setStreakClock(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!authLoading && !user) navigate("/auth");
  }, [authLoading, navigate, user]);

  const dailyFocus = useMemo(
    () => selectDailyFocusQuest(journey?.quests),
    [journey?.quests]
  );
  const recentActivityInsight = useMemo(
    () => getRecentActivityInsight(dashboardHome?.recentActivity),
    [dashboardHome?.recentActivity]
  );
  const timezone = journey?.timezone || profile?.timezone || "UTC";
  const journeyPeriodIsCurrent = journeyFreshness !== "expired";
  const effectiveStreak = useMemo(() => {
    const streak = dashboardHome?.streak;
    return streak &&
      freezeReceipt?.userId === user?.id &&
      freezeReceipt?.date ===
        getDateKeyInTimeZone(new Date(streakClock), timezone)
      ? { ...streak, freezeUsedAt: freezeReceipt.date }
      : streak;
  }, [dashboardHome?.streak, freezeReceipt, user?.id, streakClock, timezone]);
  const freezeObservation = getDashboardFetchObservation(user?.id);
  const protectionInventoryRefreshed = Boolean(
    freezeReceipt?.userId === user?.id &&
      freezeReceipt &&
      dashboardHome !== freezeReceipt.snapshot &&
      source === "live" &&
      freezeObservation.generation > freezeReceipt.generation &&
      freezeObservation.source === "live" &&
      canMutateEconomy &&
      journeyFreshness === "live"
  );
  const freezeNeedsReview = Boolean(
    freezeIssue &&
      !(
        dashboardHome !== freezeIssue.snapshot &&
        source === "live" &&
        freezeObservation.generation > freezeIssue.generation &&
        freezeObservation.source === "live" &&
        canMutateEconomy &&
        journeyFreshness === "live"
      )
  );
  const streakPresentation = useMemo(
    () =>
      effectiveStreak
        ? getDashboardStreakPresentation(effectiveStreak, {
            timezone,
            serverTime: journey?.server_time,
            receivedAt: cachedAt,
            nowMs: streakClock,
          })
        : null,
    [cachedAt, effectiveStreak, journey?.server_time, streakClock, timezone]
  );
  const streakCelebration = useStreakCelebration({
    userId: user?.id,
    ready: Boolean(dashboardHome) && source === "live" && !provisional,
    completedToday: Boolean(streakPresentation?.readToday),
    currentStreak: streakPresentation?.currentStreak ?? 0,
    completionKey: dashboardHome?.streak.lastReadingDate,
  });

  useConfirmedRewardFeedback({
    userId: user?.id,
    rewards: journey?.recent_rewards,
    fallbackReward:
      journey?.latest_milestone?.kind === "reward"
        ? {
            id: journey.latest_milestone.id,
            ink_delta: journey.latest_milestone.ink_delta,
            gold_leaves_delta: journey.latest_milestone.gold_leaves_delta,
          }
        : null,
    source,
    provisional,
    freshness: journeyFreshness,
    hasCurrentSessionLiveResponse,
    blocked: streakCelebration.isOpen,
  });

  const telemetryFreshness = toTelemetryFreshness(
    journeyFreshness,
    provisional
  );
  const handleFocusAction = (
    action: DailyFocusAction,
    quest: QuestAssignment,
    invoker?: HTMLElement
  ) => {
    const telemetryMetric = toTelemetryQuestMetric(quest.metric);
    if (telemetryMetric) {
      trackCoreEvent("daily_focus_started", {
        source: "dashboard_daily_focus",
        quest_metric: telemetryMetric,
        ...(telemetryFreshness ? { freshness: telemetryFreshness } : {}),
      });
    }

    if (action === "timer" && primaryBook) {
      if (timerSaving || timerStarting || timerSaveFrozen) {
        toast.info(
          timerSaving
            ? "Your reading session is being saved."
            : timerStarting
            ? "Your timer is starting."
            : "Open Session details to finish saving your paused reading session."
        );
        return;
      }
      startTimer(primaryBook.book.id, primaryBook.book.title);
      return;
    }
    if (action === "progress" && primaryBook) {
      openProgressLogger(primaryBook.book, invoker);
      return;
    }
    navigate("/my-books");
  };

  const handleUseFreeze = async () => {
    if (
      authLoading ||
      !user ||
      freezePending.current ||
      freezeNeedsReview ||
      (freezeReceipt?.userId === user.id &&
        freezeReceipt.date === getDateKeyInTimeZone(new Date(), timezone))
    )
      return;
    if (
      !user ||
      !journey?.streak_freeze ||
      journey.streak_freeze.quantity <= 0
    ) {
      navigate("/achievements?tab=shop");
      return;
    }
    if (!canMutateEconomy || journeyFreshness !== "live") {
      toast.error("Reconnect before using a Streak Freeze.");
      return;
    }

    const scope = mutationScope.current;
    const owner = user.id;
    const activityDate = getDateKeyInTimeZone(new Date(), timezone);
    const current = () => mounted.current && mutationScope.current === scope;
    freezePending.current = true;
    setUsingFreeze(true);
    setFreezeIssue(null);
    setFreezeNotice(null);
    try {
      await applyReadingStreakFreeze(owner, activityDate);
      if (!current()) return;
      setFreezeReceipt({
        userId: owner,
        date: activityDate,
        generation: getDashboardFetchObservation(owner).generation,
        snapshot: dashboardHome,
      });
      setFreezeNotice(
        "Streak protection confirmed. Your inventory will update when Home refreshes."
      );
      toast.success("Streak protected", {
        description:
          "One Streak Freeze protected your current local reading day.",
      });
      try {
        await refetch({ forceRefresh: true });
      } catch {
        if (current())
          setFreezeNotice(
            "Your streak protection is confirmed. We couldn’t refresh the inventory; refresh status when connected."
          );
      }
    } catch (freezeError) {
      if (!current()) return;
      console.error("Unable to confirm Streak Freeze", freezeError);
      setFreezeIssue({
        generation: getDashboardFetchObservation(owner).generation,
        snapshot: dashboardHome,
        message:
          "Streak protection wasn’t confirmed. It may already have been applied. Refresh status before choosing whether to try again.",
      });
    } finally {
      if (current()) {
        freezePending.current = false;
        setUsingFreeze(false);
      }
    }
  };

  const refreshFreezeStatus = async () => {
    if (authLoading || !user || freezePending.current) return;
    const scope = mutationScope.current;
    const current = () => mounted.current && mutationScope.current === scope;
    freezePending.current = true;
    setFreezeRefreshing(true);
    try {
      await refetch({ forceRefresh: true });
    } catch {
      if (current())
        setFreezeNotice(
          freezeReceipt
            ? "Your protection is confirmed. We couldn’t refresh status yet."
            : "We couldn’t refresh protection. Your saved snapshot remains; try Refresh status again when connected."
        );
    } finally {
      if (current()) {
        freezePending.current = false;
        setFreezeRefreshing(false);
      }
    }
  };

  const handleStreakRead = () => {
    if (timerSaving || timerStarting || timerSaveFrozen) {
      toast.info(
        timerSaving
          ? "Your reading session is being saved."
          : timerStarting
          ? "Your timer is starting."
          : "Open Session details to finish saving your paused reading session."
      );
      return;
    }
    if (!primaryBook) {
      navigate("/my-books");
      return;
    }

    startTimer(primaryBook.book.id, primaryBook.book.title);
  };

  const handleRefresh = async () => {
    if (authLoading || !user || refreshPending.current) return false;
    const scope = mutationScope.current;
    const current = () => mounted.current && mutationScope.current === scope;
    const before = getDashboardFetchObservation(user.id).generation;
    const snapshot = dashboardHome;
    refreshPending.current = true;
    setHomeRefreshing(true);
    setHomeRefreshIssue(null);
    try {
      await refetch({ forceRefresh: true });
      const observation = getDashboardFetchObservation(user.id);
      return (
        current() &&
        latestHome.current.data !== snapshot &&
        latestHome.current.source === "live" &&
        observation.generation > before &&
        observation.source === "live"
      );
    } catch {
      if (current())
        setHomeRefreshIssue({
          userId: user.id,
          message: snapshot
            ? "We couldn’t refresh Home. Your last loaded reading stays available."
            : "We couldn’t load Home. Try again when connected.",
        });
      return false;
    } finally {
      if (current()) {
        refreshPending.current = false;
        setHomeRefreshing(false);
      }
    }
  };

  const handleProgressSuccess = async () => {
    setProgressBook(null);
    await refetch({ forceRefresh: true });
  };

  if (authLoading) {
    return (
      <MobileLayout>
        <MobileHeader title="Home" showNotifications={false} />
        <div className="app-page">
          <LoadingRegion
            loading
            label="Loading your reading dashboard"
            className="space-y-4"
          >
            <DashboardCardSkeleton />
            {gamificationEnabled && <DailyFocusSkeleton />}
            <div
              className="grid gap-4"
              style={{
                gridTemplateColumns:
                  "repeat(auto-fit, minmax(min(100%, 28rem), 1fr))",
              }}
            >
              <DashboardSummarySkeleton showJourney={gamificationEnabled} />
            </div>
          </LoadingRegion>
        </div>
      </MobileLayout>
    );
  }

  const readerHud = gamificationEnabled ? (
    <ReaderHud
      account={journey?.account}
      currentStreak={streakPresentation?.currentStreak}
      freeze={journey?.streak_freeze}
      freshness={journeyFreshness}
      cachedAt={cachedAt}
      provisional={provisional}
      loading={loading}
      error={journeyError || error}
      onRetry={() => void handleRefresh()}
    />
  ) : undefined;

  const hasAnyBooks = (dashboardHome?.stats.totalBooks ?? 0) > 0;
  const activeGoal = dashboardHome?.activeGoal;
  const target =
    activeGoal?.goal_type === "pages_count"
      ? activeGoal.target_pages
      : activeGoal?.goal_type === "reading_time"
      ? activeGoal.target_minutes
      : activeGoal?.target_books;
  const unit =
    activeGoal?.goal_type === "pages_count"
      ? "pages"
      : activeGoal?.goal_type === "reading_time"
      ? "minutes"
      : "books";
  const goalStart = toLocalDate(activeGoal?.start_date);
  const goalEnd = toLocalDate(activeGoal?.end_date);
  const goalsAction = (
    <GoalsSheetTrigger
      ref={goalsTriggerRef}
      aria-haspopup="dialog"
      aria-expanded={goalsVisible}
      onClick={() => {
        setGoalsOwner(user?.id ?? null);
        setGoalsOpen(true);
      }}
    />
  );

  return (
    <MobileLayout>
      <GoalsSheet
        open={goalsVisible}
        onOpenChange={setGoalsOpen}
        trigger={null}
        returnFocusRef={goalsTriggerRef}
      />
      <PullToRefresh key={user?.id ?? "anonymous"} onRefresh={handleRefresh}>
        {isMobile ? (
          <MobileHeader title="Home" />
        ) : (
          <NativeHeader title="Home" showTimerAction={false} />
        )}

        <NativeScrollView
          id="dashboard-scroll"
          className="app-page space-y-5 md:space-y-6"
        >
          <div
            className="grid items-start gap-6"
            style={{
              gridTemplateColumns:
                "repeat(auto-fit,minmax(min(100%,24rem),1fr))",
            }}
          >
            <div className="min-w-0 space-y-5">
              {" "}
              <ContinueReading
                booksOpen={Boolean(groups.books)}
                onBooksOpen={(open) => setGroup("books", open)}
                loading={loading}
                refreshing={(fetching || homeRefreshing) && !loading}
                hasLoaded={Boolean(dashboardHome)}
                onRetry={() => void handleRefresh()}
                error={error}
                primaryBook={primaryBook}
                secondaryBooks={secondaryBooks}
                hasAnyBooks={hasAnyBooks}
                onAddBook={() => navigate("/add-book")}
                onScanBook={() => navigate("/scan-barcode")}
                onLogProgress={openProgressLogger}
                onViewLibrary={() => navigate("/my-books")}
                session={{
                  visible: Boolean(timer.isVisible),
                  running: Boolean(timer.isRunning),
                  bookId: timer.bookId,
                  bookTitle: timer.bookTitle,
                  starting: Boolean(timerStarting),
                  saving: Boolean(timerSaving),
                  frozen: Boolean(timerSaveFrozen),
                }}
                onStart={(book) => {
                  if (
                    !authLoading &&
                    user &&
                    book.user_id === user.id &&
                    !timer.isVisible
                  )
                    startTimer(book.id, book.title);
                }}
                onToggleSession={() =>
                  timer.isRunning ? timer.pauseTimer() : timer.resumeTimer()
                }
              />
              {needsSetupPrompt(onboardingStatus?.onboarding_status) && (
                <SetupPromptCard
                  status={onboardingStatus?.onboarding_status}
                  onResume={() => navigate("/onboarding?from=dashboard")}
                />
              )}
            </div>
            <div className="min-w-0 space-y-4">
              {" "}
              <section
                aria-label="Reading progress and goals"
                className="min-w-0 space-y-4 border-b border-border pb-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex-[1_1_12rem]">
                    <h2 className="font-display text-lg font-semibold">
                      Reading goal
                    </h2>
                    {loading && !dashboardHome ? (
                      <p className="text-sm text-foreground">
                        Loading your goal…
                      </p>
                    ) : (
                      <>
                        <p className="mt-1 text-sm">
                          {activeGoal && target != null ? (
                            <>
                              Target:{" "}
                              <strong>
                                {target.toLocaleString()} {unit}
                              </strong>
                            </>
                          ) : (
                            "Give your reading a longer arc when you’re ready."
                          )}
                        </p>
                        {activeGoal && (goalStart || goalEnd) && (
                          <p className="mt-1 text-xs text-foreground">
                            {goalStart ? format(goalStart, "PP") : "Open start"}{" "}
                            – {goalEnd ? format(goalEnd, "PP") : "No end date"}
                          </p>
                        )}
                        <Link
                          to="/goals-management"
                          className="mt-1 inline-flex min-h-11 items-center rounded-sm text-sm text-foreground underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
                        >
                          Manage goals
                        </Link>
                      </>
                    )}
                  </div>
                  {goalsAction}
                </div>
                {readerHud}
              </section>
              {gamificationEnabled && (
                <details
                  open={journeyDetailsOpen}
                  onToggle={(event) =>
                    setGroup("journey", event.currentTarget.open)
                  }
                  className="min-w-0 border-b border-border pb-2"
                >
                  <summary className="min-h-11 cursor-pointer py-3 font-display text-lg font-semibold">
                    Journey details
                  </summary>
                  {journeyDetailsOpen && (
                    <div className="space-y-4 pb-3 pt-2">
                      {loading && (
                        <LoadingRegion loading label="Loading Daily Focus">
                          <DailyFocusSkeleton />
                        </LoadingRegion>
                      )}
                      {journey && journeyPeriodIsCurrent && (
                        <DailyFocusCard
                          quest={dailyFocus}
                          serverTime={journey.server_time}
                          timezone={journey.timezone}
                          receivedAt={cachedAt}
                          freshness={journeyFreshness}
                          provisional={provisional}
                          hasCurrentBook={Boolean(primaryBook)}
                          onAction={handleFocusAction}
                        />
                      )}
                      {journey && !journeyPeriodIsCurrent && (
                        <ExpiredJourneyCard
                          onRetry={() => void handleRefresh()}
                        />
                      )}
                      {!journey && !loading && (
                        <JourneyUnavailableCard
                          message={journeyError}
                          onRetry={() => void handleRefresh()}
                        />
                      )}
                      {dashboardHome && (
                        <DashboardStreakCard
                          streak={effectiveStreak ?? dashboardHome.streak}
                          timezone={timezone}
                          serverTime={journey?.server_time}
                          receivedAt={cachedAt}
                          nowMs={streakClock}
                          source={source}
                          provisional={provisional}
                          hasCurrentBook={Boolean(primaryBook)}
                          showJourney={gamificationEnabled}
                          league={
                            journeyPeriodIsCurrent
                              ? journey?.league ?? null
                              : null
                          }
                          leagueCutoff={
                            journeyPeriodIsCurrent
                              ? journey?.week.scoring_closes_at ?? null
                              : null
                          }
                          freeze={journey?.streak_freeze ?? null}
                          canMutateFreeze={
                            canMutateEconomy &&
                            !freezeNeedsReview &&
                            !freezeRefreshing
                          }
                          usingFreeze={usingFreeze}
                          onRead={handleStreakRead}
                          onUseFreeze={() => void handleUseFreeze()}
                          onOpenShop={() => navigate("/achievements?tab=shop")}
                        />
                      )}
                      {(freezeNotice || freezeIssue) && (
                        <div className="space-y-2 border-l-2 border-primary py-2 pl-4">
                          {freezeNotice && (
                            <p role="status" className="text-sm">
                              {protectionInventoryRefreshed
                                ? "Your streak protection is confirmed. Your latest inventory is shown above."
                                : freezeNotice}
                            </p>
                          )}
                          {freezeIssue && (
                            <p
                              role={freezeNeedsReview ? "alert" : "status"}
                              className="text-sm"
                            >
                              {freezeNeedsReview
                                ? freezeIssue.message
                                : "Live status refreshed. Check protection above before choosing whether to try again."}
                            </p>
                          )}
                          <Button
                            className="min-h-11 h-auto whitespace-normal"
                            variant="outline"
                            disabled={usingFreeze || freezeRefreshing}
                            onClick={() => void refreshFreezeStatus()}
                          >
                            {freezeRefreshing
                              ? "Refreshing status…"
                              : "Refresh status"}
                          </Button>
                        </div>
                      )}
                    </div>
                  )}
                </details>
              )}
              {dashboardHome && (
                <details
                  open={Boolean(groups.insights)}
                  onToggle={(event) =>
                    setGroup("insights", event.currentTarget.open)
                  }
                  className="min-w-0 border-b border-border pb-2"
                >
                  <summary className="min-h-11 cursor-pointer py-3 font-display text-lg font-semibold">
                    Reading insights
                  </summary>
                  <div className="py-3">
                    <HomeInsights
                      recentActivityCount={recentActivityInsight.activityCount}
                      recentSessionMinutes={
                        recentActivityInsight.sessionMinutes
                      }
                      milestone={journey?.latest_milestone ?? null}
                    />
                  </div>
                </details>
              )}
              <details
                open={Boolean(groups.activity)}
                onToggle={(event) =>
                  setGroup("activity", event.currentTarget.open)
                }
                className="min-w-0 border-b border-border pb-2"
              >
                <summary className="min-h-11 cursor-pointer py-3 font-display text-lg font-semibold">
                  Recent activity
                </summary>
                <RecentActivitySummary
                  activities={dashboardHome?.recentActivity ?? []}
                  loading={loading}
                  refreshing={fetching && !loading}
                  failed={Boolean(error) && !dashboardHome}
                  onViewHistory={() => navigate("/history")}
                />
              </details>
            </div>
          </div>
          <nav
            aria-label="More reading tools"
            className="flex flex-wrap gap-x-6 gap-y-1 text-sm"
          >
            {[
              ["/book-lists", "Reading lists"],
              ["/history", "History"],
              ["/analytics", "Analytics"],
            ].map(([to, label]) => (
              <Link
                key={to}
                to={to}
                className="inline-flex min-h-11 items-center rounded-sm text-foreground underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
              >
                {label}
              </Link>
            ))}
            <Button
              variant="ghost"
              className="min-h-11 h-auto whitespace-normal px-0 text-foreground"
              disabled={homeRefreshing || fetching}
              onClick={() => void handleRefresh()}
            >
              {homeRefreshing ? "Refreshing Home…" : "Refresh Home"}
            </Button>
          </nav>
          {homeRefreshIssue?.userId === user?.id && !error && (
            <p role="alert" className="text-sm text-destructive">
              {homeRefreshIssue?.message}
            </p>
          )}
        </NativeScrollView>
      </PullToRefresh>

      {!authLoading && user && progressBook?.user_id === user.id && (
        <ProgressLogger
          bookId={progressBook.id}
          bookTitle={progressBook.title}
          currentPage={progressBook.current_page || 0}
          totalPages={progressBook.pages}
          open
          onOpenChange={(open) => {
            if (!open) setProgressBook(null);
          }}
          onSuccess={handleProgressSuccess}
          returnFocusRef={progressTriggerRef}
        />
      )}

      <StreakCelebrationOverlay
        open={streakCelebration.isOpen}
        streak={streakCelebration.streak}
        onDismiss={streakCelebration.dismiss}
      />
    </MobileLayout>
  );
};

interface SetupPromptCardProps {
  status?: OnboardingStatus;
  onResume: () => void;
}

const SetupPromptCard = ({ status, onResume }: SetupPromptCardProps) => {
  const isSkipped = status === "skipped";
  return (
    <Card className="overflow-hidden border-primary/35 bg-primary/[0.08]">
      <CardContent className="flex items-center justify-between gap-4 p-4">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-semibold">
            {isSkipped ? "Finish your reading profile" : "Complete your setup"}
          </h2>
          <p className="mt-1 font-sans text-sm text-muted-foreground">
            Add your taste, pace, and goals so Brack can personalize this daily
            reading loop.
          </p>
        </div>
        <Button size="sm" onClick={onResume} className="shrink-0">
          {isSkipped ? "Finish" : "Resume"}
          <NavArrowRight className="h-4 w-4" />
        </Button>
      </CardContent>
    </Card>
  );
};

const JourneyUnavailableCard = ({
  message,
  onRetry,
}: {
  message: string | null;
  onRetry: () => void;
}) => (
  <Card className="border-dashed border-border/80">
    <CardContent className="flex items-center justify-between gap-4 p-4">
      <div>
        <h2 className="font-display text-lg font-semibold">
          Daily Focus is taking a pause
        </h2>
        <p className="font-sans text-sm text-muted-foreground">
          {message || "Your books and reading progress are still available."}
        </p>
      </div>
      <Button variant="outline" size="sm" onClick={onRetry}>
        Retry
      </Button>
    </CardContent>
  </Card>
);

const ExpiredJourneyCard = ({ onRetry }: { onRetry: () => void }) => (
  <Card className="border-dashed border-border/80">
    <CardContent className="flex items-center justify-between gap-4 p-4">
      <div>
        <h2 className="font-display text-lg font-semibold">
          Reconnect for today&apos;s Daily Focus
        </h2>
        <p className="font-sans text-sm text-muted-foreground">
          Your level and wallet are saved, but the cached quest and league
          period has ended.
        </p>
      </div>
      <Button variant="outline" size="sm" onClick={onRetry}>
        Refresh
      </Button>
    </CardContent>
  </Card>
);

const HomeInsights = ({
  recentActivityCount,
  recentSessionMinutes,
  milestone,
}: {
  recentActivityCount: number;
  recentSessionMinutes: number;
  milestone: DashboardMilestone | null;
}) => (
  <Card className="h-full overflow-hidden">
    <CardHeader className="border-b border-border/60 pb-3">
      <div className="flex items-center justify-between gap-3">
        <CardTitle className="font-display text-lg">Progress pulse</CardTitle>
        <Button asChild variant="ghost" size="sm">
          <Link to="/analytics">
            Analytics <NavArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      </div>
    </CardHeader>
    <CardContent className="space-y-4 p-4">
      <p className="font-sans text-xs text-muted-foreground">
        A snapshot of the latest {recentActivityCount}{" "}
        {recentActivityCount === 1 ? "update" : "updates"} loaded on Home.
      </p>
      <div className="grid grid-cols-2 gap-3">
        <Metric value={recentActivityCount} label="recent updates" primary />
        <Metric value={recentSessionMinutes} label="session min in sample" />
      </div>

      {milestone && (
        <Link
          to="/achievements"
          className="flex min-h-16 items-center gap-3 rounded-lg border border-primary/20 bg-primary/[0.06] p-3 transition-colors hover:bg-primary/[0.1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/[0.12] text-primary">
            {milestone.kind === "badge" ? (
              <Medal1st className="h-5 w-5" />
            ) : (
              <CurrencyIcon currency="ink" className="h-7 w-7" />
            )}
          </span>
          <span className="min-w-0">
            <span className="block font-sans text-[10px] font-semibold uppercase tracking-[0.14em] text-primary">
              Latest {milestone.kind === "badge" ? "achievement" : "reward"}
            </span>
            <span className="block truncate font-display text-sm font-semibold">
              {milestone.title}
            </span>
          </span>
          <NavArrowRight className="ml-auto h-4 w-4 shrink-0" />
        </Link>
      )}
    </CardContent>
  </Card>
);

const Metric = ({
  value,
  label,
  primary = false,
}: {
  value: number;
  label: string;
  primary?: boolean;
}) => (
  <div className="min-w-0 rounded-lg border border-border/60 bg-muted/[0.25] p-3">
    <div
      className={`truncate font-display text-2xl font-bold tabular-nums ${
        primary ? "text-primary" : "text-foreground"
      }`}
    >
      {value.toLocaleString()}
    </div>
    <p className="truncate font-sans text-xs text-muted-foreground">{label}</p>
  </div>
);

const RecentActivitySummary = ({
  activities,
  loading,
  refreshing,
  failed,
  onViewHistory,
}: {
  activities: DashboardRecentActivity[];
  loading: boolean;
  refreshing: boolean;
  failed: boolean;
  onViewHistory: () => void;
}) => {
  const visibleActivities = activities.slice(0, 5);
  return (
    <Card className="h-full overflow-hidden">
      <CardHeader className="border-b border-border/60 pb-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <CardTitle className="font-display text-lg">
              Recent activity
            </CardTitle>
            <p className="font-sans text-sm text-muted-foreground">
              Your latest reading trail
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={onViewHistory}>
            History
          </Button>
        </div>
      </CardHeader>
      <CardContent className="p-4">
        <LoadingRegion
          loading={loading}
          refreshing={refreshing}
          label={
            loading ? "Loading recent activity" : "Refreshing recent activity"
          }
        >
          {loading ? (
            <div className="space-y-1">
              {Array.from({ length: 5 }, (_, index) => (
                <ActivityItemSkeleton key={index} />
              ))}
            </div>
          ) : failed ? (
            <p className="text-sm text-muted-foreground">
              Recent activity is unavailable until the dashboard can be
              refreshed.
            </p>
          ) : visibleActivities.length === 0 ? (
            <PremiumEmptyState
              asset="emptyProgress"
              title="No activity yet"
              description="Start reading to see your progress here."
              size="compact"
              className="border-dashed bg-background/45"
            />
          ) : (
            <ol className="space-y-1">
              {visibleActivities.map((activity) => {
                const description = getActivityDescription(activity);
                return (
                  <li
                    key={activity.id}
                    className="flex min-h-14 gap-3 rounded-lg p-2"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/[0.1] text-primary">
                      <ActivityIcon type={activity.type} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-sans text-sm">
                        {description.label}
                      </span>
                      {description.bookTitle && (
                        <span className="block truncate font-serif text-xs text-muted-foreground">
                          {description.bookTitle}
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 font-sans text-[11px] text-muted-foreground">
                      {formatTimeAgo(activity.timestamp)}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
        </LoadingRegion>
      </CardContent>
    </Card>
  );
};

const getActivityDescription = (activity: DashboardRecentActivity) => {
  const title =
    typeof activity.details.title === "string" ? activity.details.title : null;
  if (activity.type === "reading_session") {
    const minutes = Number(activity.details.duration ?? 0);
    return {
      label:
        minutes > 0
          ? `Read for ${minutes} minutes`
          : "Finished a reading session",
      bookTitle: title,
    };
  }
  if (activity.type === "progress_logged") {
    const page = Number(activity.details.page_number ?? 0);
    return {
      label:
        page > 0
          ? `Logged progress to page ${page}`
          : "Logged reading progress",
      bookTitle: title,
    };
  }
  return { label: "Updated reading activity", bookTitle: title };
};

const ActivityIcon = ({ type }: { type?: string }) => {
  const Icon =
    type === "reading_session"
      ? APP_ICONS.dashboard.continueReading
      : type === "progress_logged"
      ? APP_ICONS.bookDetail.logProgress
      : APP_ICONS.dashboard.recentActivity;
  return <Icon className="h-4 w-4" aria-hidden="true" />;
};

const formatTimeAgo = (timestamp: string) => {
  const parsed = new Date(timestamp);
  return Number.isNaN(parsed.getTime())
    ? "recently"
    : formatDistanceToNow(parsed, { addSuffix: true });
};

const toTelemetryFreshness = (
  freshness: DashboardJourneyFreshness,
  provisional: boolean
) => {
  if (provisional) return "provisional";
  return freshness === "not_requested" ? undefined : freshness;
};

const toTelemetryQuestMetric = (metric: string) => {
  const aliases: Record<string, string> = {
    minutes_read: "reading_minutes",
    reading_sessions: "sessions",
    reading_velocity: "velocity",
  };
  const normalized = aliases[metric] ?? metric;
  return [
    "reading_minutes",
    "pages_read",
    "reading_days",
    "sessions",
    "books_completed",
    "velocity",
    "series_books_completed",
  ].includes(normalized)
    ? normalized
    : null;
};

export default Dashboard;
