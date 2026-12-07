import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Book, Goal } from "../../../apps/client/src/types";
import type {
  DashboardBookCandidate,
  DashboardHomeResponse,
  DashboardJourneySummary,
} from "../../../apps/client/src/services/api/dashboard";
import { booksRepo } from "../reading-session/api";
import { protectedDate as readProtection, refreshBoundary } from "./boundary";
import { recordDashboardFetchObservation } from "../../../apps/client/src/lib/dashboardQueries";
export type Scene =
  | "normal"
  | "loading"
  | "empty"
  | "no-current"
  | "journey-error"
  | "expired"
  | "cached"
  | "provisional"
  | "error"
  | "refresh-error"
  | "refreshing"
  | "unknown-pages";
const params = new URLSearchParams(location.search);
let scene = (params.get("scene") ?? "normal") as Scene;
let ink = 40;
let coverSource: string | undefined;
const subscribers = new Set<() => void>();
const subscribe = (f: () => void) => {
  subscribers.add(f);
  return () => {
    subscribers.delete(f);
  };
};
const notify = () => subscribers.forEach((f) => f());
const read = () => `${scene}:${ink}:${coverSource}`;
const calls: Array<{ owner: string | undefined; kind: string }> = [];
const stamp = new Date().toISOString(),
  today = stamp.slice(0, 10);
const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
export const homeControls = {
  setCover: (source: string | undefined) => {
    coverSource = source;
    notify();
  },
  scene: (value: Scene) => {
    scene = value;
    notify();
  },
  addInk: () => {
    ink += 10;
    notify();
  },
  snapshot: () => ({ scene, ink, calls: structuredClone(calls) }),
};
const goal = (owner: string): Goal => ({
  id: "home-goal",
  user_id: owner,
  target_books: 24,
  target_pages: null,
  target_minutes: null,
  start_date: `${today.slice(0, 4)}-01-01`,
  end_date: `${today.slice(0, 4)}-12-31`,
  reminder_time: null,
  created_at: stamp,
  is_completed: false,
  goal_type: "books_count",
  period_type: "yearly",
  is_active: true,
  completed_at: null,
  updated_at: stamp,
  deleted_at: null,
});
const journey = (owner: string): DashboardJourneySummary => ({
  account: {
    user_id: owner,
    lifetime_ink: ink,
    gold_leaves: 2,
    current_level: 1,
    level_title: "Reader",
    level_threshold: 0,
    next_level: { level: 2, title: "Book explorer", ink_threshold: 100 },
    leaderboard_opt_in: false,
    leaderboard_eligible_from: null,
    gamification_profile_visible: false,
  },
  quests: [
    {
      id: "home-quest",
      title: "A few more pages",
      description: "Log your next reading progress.",
      cadence: "daily",
      metric: "pages_read",
      target_value: 20,
      progress_value: 4,
      reward_ink: 10,
      reward_gold_leaves: 0,
      status: "active",
      period_start: today,
      period_end: today,
      completed_at: null,
    },
  ],
  league: null,
  week: {
    id: "home-week",
    week_start: today,
    week_end: today,
    scoring_closes_at: `${today}T23:59:59Z`,
    status: "active",
    finalized_at: null,
  },
  server_time: stamp,
  timezone: "UTC",
  streak_freeze: params.has("freeze")
    ? {
        code: "reading_streak_freeze",
        display_name: "Streak Freeze",
        description: "Protect an eligible reading day",
        gold_leaves_cost: 2,
        max_inventory: 3,
        quantity: 1,
        can_purchase: false,
      }
    : null,
  latest_milestone: null,
  recent_rewards: [],
});
export function useDashboardHomeData(userId?: string, includeJourney = false) {
  useSyncExternalStore(subscribe, read);
  const [books, setBooks] = useState<Book[]>([]);
  const [fetching, setFetching] = useState(false);
  const [protection, setProtection] = useState<{
    owner: string;
    date: string | null;
  } | null>(null);
  const owner = useRef(userId);
  owner.current = userId;
  useEffect(() => {
    let active = true;
    setBooks([]);
    if (userId)
      void Promise.all(
        ["book-1", "book-2", "book-3"].map((id) => booksRepo.get(id))
      ).then((values) => {
        if (active) {
          setBooks(
            values.filter((b): b is Book => Boolean(b && b.user_id === userId))
          );
          setProtection({ owner: userId, date: readProtection(userId) });
          recordDashboardFetchObservation(userId, "live");
        }
      });
    return () => {
      active = false;
    };
  }, [userId]);
  const owned = books
    .filter((b) => b.user_id === userId)
    .sort(
      (a, b) =>
        Number(b.id === params.get("primary")) -
        Number(a.id === params.get("primary"))
    );
  const unavailable = scene === "error" || scene === "loading";
  const current =
    unavailable || scene === "empty" || scene === "no-current"
      ? []
      : owned.map(
          (book, index): DashboardBookCandidate => ({
            book: {
              ...book,
              ...(scene === "unknown-pages" ? { pages: null } : {}),
              ...(index === 0 && coverSource !== undefined
                ? { cover_url: coverSource }
                : {}),
            },
            progressPercent: Math.round(
              ((book.current_page ?? 0) / (book.pages || 300)) * 100
            ),
            lastActivityAt: stamp,
            lastActivityType: "progress_log",
            ctaLabel: index === 0 ? "Continue reading" : "Open book",
          })
        );
  const j =
    includeJourney && userId && scene !== "journey-error" && !unavailable
      ? journey(userId)
      : null;
  const protectedDay = protection?.owner === userId ? protection.date : null;
  if (j?.streak_freeze && protectedDay) j.streak_freeze.quantity = 0;
  const data: DashboardHomeResponse | null =
    unavailable || !userId
      ? null
      : {
          continueBooks: current,
          activeGoal: params.has("noGoal") ? null : goal(userId),
          today: {
            minutes: scene === "empty" ? 0 : 15,
            sessionCount: scene === "empty" ? 0 : 1,
            progressLogCount: scene === "empty" ? 0 : 1,
          },
          streak: {
            currentStreak: 3,
            longestStreak: 7,
            lastReadingDate: yesterday,
            freezeUsedAt: protectedDay,
          },
          stats: {
            totalBooks: scene === "empty" ? 0 : 15,
            completedBooks: scene === "empty" ? 0 : 12,
            readingBooks: current.length,
            toReadBooks: scene === "no-current" ? 3 : 0,
            pagesRead: scene === "empty" ? 0 : 142,
            readingMinutes: scene === "empty" ? 0 : 95,
          },
          recentActivity:
            scene === "empty"
              ? []
              : [
                  {
                    id: "home-progress",
                    type: "progress_logged",
                    timestamp: stamp,
                    details: {
                      title: owned[0]?.title ?? "A current book",
                      page_number: owned[0]?.current_page ?? 42,
                    },
                  },
                  {
                    id: "home-session",
                    type: "reading_session",
                    timestamp: stamp,
                    details: {
                      title: owned[0]?.title ?? "A current book",
                      duration: 15,
                    },
                  },
                ],
          achievements: [],
          journey: j,
        };
  return {
    dashboardHome: data,
    journey: j,
    primaryBook: current[0] ?? null,
    secondaryBooks: current.slice(1),
    loading:
      scene === "loading" ||
      (Boolean(userId) &&
        !owned.length &&
        scene !== "empty" &&
        scene !== "no-current"),
    fetching: fetching || scene === "refreshing",
    error:
      scene === "error" || scene === "refresh-error"
        ? "Fixture dashboard refresh failed"
        : null,
    journeyError:
      scene === "journey-error"
        ? "Reader Journey is temporarily unavailable"
        : null,
    source:
      scene === "cached" || scene === "expired"
        ? ("cached" as const)
        : ("live" as const),
    cachedAt: stamp,
    journeyFreshness:
      scene === "expired"
        ? ("expired" as const)
        : scene === "cached"
        ? ("cached" as const)
        : scene === "journey-error"
        ? ("unavailable" as const)
        : ("live" as const),
    hasCurrentSessionLiveResponse: scene === "normal",
    canMutateEconomy: params.has("freeze") && scene === "normal",
    provisional: scene === "provisional",
    refetch: async () => {
      calls.push({ owner: userId, kind: "dashboard-refresh" });
      setFetching(true);
      try {
        if (userId && (await refreshBoundary(userId)) === "no-fetch") return;
        const next = await Promise.all(
          ["book-1", "book-2", "book-3"].map((id) => booksRepo.get(id))
        );
        if (owner.current === userId) {
          if (userId) {
            setProtection({ owner: userId, date: readProtection(userId) });
            recordDashboardFetchObservation(userId, "live");
          }
          setBooks(
            next.filter((b): b is Book => Boolean(b && b.user_id === userId))
          );
          scene = "normal";
          notify();
        }
      } catch (cause) {
        if (userId && owner.current === userId) {
          recordDashboardFetchObservation(userId, "error");
          scene = "refresh-error";
          notify();
        }
        throw cause;
      } finally {
        if (owner.current === userId) setFetching(false);
      }
    },
  };
}
export const useFeatureFlags = () => ({
  gamificationEnabled: params.get("gamification") !== "off",
  socialEnabled: true,
  leaderboardsEnabled: false,
});
export const useOnboardingStatus = () => ({
  status: {
    onboarding_status: params.has("setup") ? "in_progress" : "completed",
  },
});
export function useGoals(userId?: string) {
  return {
    goals: userId ? [goal(userId)] : [],
    activeGoals: userId ? [goal(userId)] : [],
    loading: false,
    refreshing: false,
    hasLoaded: true,
    error: null,
    refetch: async () => undefined,
    createGoal: async () => {
      throw new Error("Goal writes are outside the F13a Home fixture");
    },
    completeGoal: async () => {
      throw new Error("Goal writes are outside the F13a Home fixture");
    },
    deleteGoal: async () => {
      throw new Error("Goal writes are outside the F13a Home fixture");
    },
  };
}
