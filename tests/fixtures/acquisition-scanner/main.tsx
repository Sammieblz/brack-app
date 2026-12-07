/* eslint-disable react-refresh/only-export-components -- Isolated fixture with HMR disabled. */
import { useLayoutEffect } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ConfirmDialogProvider } from "@/contexts/ConfirmDialogContext";
import { AppNavigationProvider } from "@/contexts/AppNavigationProvider";
import { ShellUtilitiesProvider } from "@/components/ShellUtilities";
import { Toaster } from "@/components/ui/sonner";
import AddBook from "@/screens/AddBook";
import MyBooks from "@/screens/MyBooks";
import ScanBarcode from "@/screens/ScanBarcode";
import ScanCover from "@/screens/ScanCover";
import { useAppViewportHeight } from "@/hooks/useAppViewportHeight";
import { applyFixtureTheme } from "../adaptive-shell/data";
import { catalog, useAuth } from "../catalog-search/api";
import { scanner } from "./scanner";
import { installMedia } from "./web-driver";
import { cover } from "./cover-plugin";
import "@/index.css";
applyFixtureTheme();
installMedia();
if (new URLSearchParams(location.search).get("text") === "200")
  document.documentElement.style.fontSize = "32px";
function Fixture() {
  useAppViewportHeight();
  const location = useLocation();
  useLayoutEffect(() => {
    window.catalog = catalog;
    window.scanner = scanner;
    window.cover = cover;
    document.documentElement.dataset.fixtureReady = "true";
  }, []);
  return (
    <>
      <Routes>
        <Route path="/scan-cover" element={<ScanCover />} />
        <Route path="/scan" element={<ScanBarcode />} />
        <Route path="/scan-barcode" element={<ScanBarcode />} />
        <Route path="/add-book" element={<AddBook />} />
        <Route path="/my-books" element={<MyBooks />} />
        <Route
          path="*"
          element={
            <main>
              <h1>Fixture destination</h1>
              <p>{location.pathname}</p>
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
    <AppNavigationProvider
      accountScope={loading ? undefined : user?.id ?? null}
    >
      <ConfirmDialogProvider>
        <ShellUtilitiesProvider>
          <Fixture />
        </ShellUtilitiesProvider>
      </ConfirmDialogProvider>
    </AppNavigationProvider>
  );
}
declare global {
  interface Window {
    scanner: typeof scanner;
    cover: typeof cover;
  }
}
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={new QueryClient()}>
    <TooltipProvider>
      <BrowserRouter>
        <AccountBoundary />
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);
