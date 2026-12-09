/* eslint-disable react-refresh/only-export-components -- Standalone fixture with HMR disabled. */
import { StrictMode, Profiler, useLayoutEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { ConfirmDialogProvider } from "@/contexts/ConfirmDialogContext";
import { AppNavigationProvider } from "@/contexts/AppNavigationProvider";
import { ShellUtilitiesProvider } from "@/components/ShellUtilities";
import { TimerProvider, useTimer } from "@/contexts/TimerContext";
import {
  RewardFeedbackProvider,
  useRewardFeedback,
} from "@/contexts/RewardFeedbackContext";
import { JournalPromptHandler } from "@/components/JournalPromptHandler";
import { useAppViewportHeight } from "@/hooks/useAppViewportHeight";
import ReadingHistory from "@/screens/ReadingHistory";
import { historyControls } from "./api";
import Dashboard from "@/screens/Dashboard";
import BookDetail from "@/screens/BookDetail";
import MyBooks from "@/screens/MyBooks";
import { applyFixtureTheme } from "../library-tasks/data";
import { useAuth, authControls } from "../home/auth";
import { controls, readAccount } from "../library-tasks/state";
import { sessionControls } from "../reading-session/api";
import { nativeBridge } from "../back-ownership/adapters";
import { homeControls } from "../home/data";
import { boundaryControls } from "../home/boundary";
import "../reading-session/seed";
import "@/index.css";
applyFixtureTheme();
if (new URLSearchParams(location.search).get("text") === "200")
  document.documentElement.style.fontSize = "32px";
const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});
const commits: Array<{ phase: string; duration: number; at: number }> = [];
function FixtureRoutes() {
  useAppViewportHeight();
  const location = useLocation(),
    navigate = useNavigate(),
    timer = useTimer(),
    rewards = useRewardFeedback();
  useLayoutEffect(() => {
    window.historyFixture = historyControls;
    window.home = {
      ...homeControls,
      ...authControls,
      library: controls,
      sessions: sessionControls,
      boundary: boundaryControls,
      navigate,
      back: nativeBridge.emitBack,
      native: nativeBridge.snapshot,
      timer: () => ({
        isVisible: timer.isVisible,
        isRunning: timer.isRunning,
        bookId: timer.bookId,
        time: timer.time,
        isStarting: timer.isStarting,
        isSaving: timer.isSaving,
        saveFrozen: timer.saveFrozen,
      }),
      publishReward: () => {
        homeControls.addInk();
        rewards.publishConfirmedRewards({
          id: "fixture-home-reward",
          userId: readAccount() ?? "",
          ink: 10,
          goldLeaves: 0,
          rewardCount: 1,
        });
      },
      profile: () => structuredClone(commits),
    };
    document.documentElement.dataset.fixtureReady = "true";
    return () => {
      delete window.home;
      delete document.documentElement.dataset.fixtureReady;
    };
  }, [location, navigate, timer, rewards]);
  return (
    <>
      <Routes>
        <Route
          path="/dashboard"
          element={
            <Profiler
              id="Home"
              onRender={(_, phase, duration) =>
                commits.push({ phase, duration, at: performance.now() })
              }
            >
              <Dashboard />
            </Profiler>
          }
        />
        <Route path="/history" element={<ReadingHistory />} />
        <Route path="/book/:id" element={<BookDetail />} />
        <Route path="/my-books" element={<MyBooks />} />
        <Route
          path="*"
          element={
            <main>
              <h1>Destination outside the F13a Home fixture</h1>
            </main>
          }
        />
      </Routes>
      <JournalPromptHandler />
      <Toaster />
      <Sonner />
    </>
  );
}
function AccountBoundary() {
  const { user } = useAuth();
  return (
    <AppNavigationProvider accountScope={user?.id ?? null}>
      <ConfirmDialogProvider>
        <RewardFeedbackProvider>
          <TimerProvider>
            <ShellUtilitiesProvider>
              <FixtureRoutes />
            </ShellUtilitiesProvider>
          </TimerProvider>
        </RewardFeedbackProvider>
      </ConfirmDialogProvider>
    </AppNavigationProvider>
  );
}
type HomeAPI = typeof homeControls &
  typeof authControls & {
    library: typeof controls;
    sessions: typeof sessionControls;
    boundary: typeof boundaryControls;
    navigate: (path: string) => void;
    back: typeof nativeBridge.emitBack;
    native: typeof nativeBridge.snapshot;
    timer: () => {
      isVisible: boolean;
      isRunning: boolean;
      bookId: string | null;
      time: number;
      isStarting: boolean;
      isSaving: boolean;
      saveFrozen: boolean;
    };
    publishReward: () => void;
    profile: () => typeof commits;
  };
declare global {
  interface Window {
    home?: HomeAPI;
    historyFixture: typeof historyControls;
  }
}
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <BrowserRouter>
          <AccountBoundary />
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  </StrictMode>
);
