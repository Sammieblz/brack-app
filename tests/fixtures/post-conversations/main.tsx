/* eslint-disable react-refresh/only-export-components -- Isolated actual-screen fixture; HMR disabled. */
import { StrictMode, useLayoutEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Routes,
  Route,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { ConfirmDialogProvider } from "@/contexts/ConfirmDialogContext";
import { AppNavigationProvider } from "@/contexts/AppNavigationProvider";
import { ShellUtilitiesProvider } from "@/components/ShellUtilities";
import { FeatureGate } from "@/components/FeatureGate";
import { useAppViewportHeight } from "@/hooks/useAppViewportHeight";
import Feed from "@/screens/Feed";
import PostDetail from "@/screens/PostDetail";
import UserProfile from "@/screens/UserProfile";
import BookDetail from "@/screens/BookDetail";
import ReviewDetail from "@/screens/ReviewDetail";
import { useAuth, applyFixtureTheme } from "../social-feed/data";
import { postControls } from "./api";
import { nativeBridge } from "../back-ownership/adapters";
import "@/index.css";
applyFixtureTheme();
if (new URLSearchParams(location.search).get("text") === "200")
  document.documentElement.style.fontSize = "32px";
const client = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});
Object.defineProperty(navigator, "clipboard", {
  configurable: true,
  value: {
    writeText: async (value: string) => {
      await postControls.external("clipboard", value);
    },
  },
});
function Fixture() {
  useAppViewportHeight();
  const location = useLocation(),
    navigate = useNavigate();
  useLayoutEffect(() => {
    document.documentElement.dataset.fixtureReady = "true";
    window.postFixture = {
      ...postControls,
      back: nativeBridge.emitBack,
      native: nativeBridge.snapshot,
      navigate,
    };
  }, [location, navigate]);
  return (
    <>
      <Routes>
        <Route
          path="/feed"
          element={
            <FeatureGate feature="social">
              <Feed />
            </FeatureGate>
          }
        />
        <Route
          path="/posts/:postId"
          element={
            <FeatureGate feature="social">
              <PostDetail />
            </FeatureGate>
          }
        />
        <Route
          path="/users/:userId"
          element={
            <FeatureGate feature="social">
              <UserProfile />
            </FeatureGate>
          }
        />
        <Route
          path="/reviews/:reviewId"
          element={
            <FeatureGate feature="social">
              <ReviewDetail />
            </FeatureGate>
          }
        />
        <Route path="/book/:id" element={<BookDetail />} />
        <Route
          path="/add-book"
          element={
            <main>
              <h1>Catalog intent outside this fixture</h1>
              <p>{location.search}</p>
            </main>
          }
        />
        <Route
          path="/support"
          element={
            <main>
              <h1>Support destination outside this fixture</h1>
            </main>
          }
        />
        <Route
          path="/dashboard"
          element={
            <main>
              <h1>Dashboard outside this fixture</h1>
            </main>
          }
        />
        <Route
          path="*"
          element={
            <main>
              <h1>Outside feed fixture</h1>
            </main>
          }
        />
      </Routes>
      <Toaster />
    </>
  );
}
function AccountBoundary() {
  const { user, loading } = useAuth();
  return (
    <AppNavigationProvider accountScope={loading ? null : user?.id ?? null}>
      <ConfirmDialogProvider>
        <ShellUtilitiesProvider>
          <Fixture />
        </ShellUtilitiesProvider>
      </ConfirmDialogProvider>
    </AppNavigationProvider>
  );
}
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <BrowserRouter>
          <AccountBoundary />
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  </StrictMode>
);
declare global {
  interface Window {
    postFixture: typeof postControls & {
      back: typeof nativeBridge.emitBack;
      native: typeof nativeBridge.snapshot;
      navigate: (path: string) => void;
    };
  }
}
