/* eslint-disable react-refresh/only-export-components -- Isolated fixture entry; HMR disabled. */
import { useLayoutEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TooltipProvider } from '@/components/ui/tooltip';
import { ConfirmDialogProvider } from '@/contexts/ConfirmDialogContext';
import { AppNavigationProvider } from '@/contexts/AppNavigationProvider';
import { ShellUtilitiesProvider } from '@/components/ShellUtilities';
import { Toaster } from '@/components/ui/sonner';
import AddBook from '@/screens/AddBook';
import MyBooks from '@/screens/MyBooks';
import { useAppViewportHeight } from '@/hooks/useAppViewportHeight';
import { applyFixtureTheme } from '../adaptive-shell/data';
import { catalog, useAuth } from './api';
import '@/index.css';
applyFixtureTheme();
if (new URLSearchParams(location.search).get('text') === '200') document.documentElement.style.fontSize = '32px';
function Fixture() {
  useAppViewportHeight(); const location = useLocation();
  useLayoutEffect(() => { window.catalog = catalog; document.documentElement.dataset.fixtureReady = 'true'; }, []);
  return <><Routes><Route path="/add-book" element={<AddBook />} /><Route path="/my-books" element={<MyBooks />} /><Route path="*" element={<main><h1>Fixture destination</h1><p>{location.pathname}</p></main>} /></Routes><Toaster /></>;
}
declare global { interface Window { catalog: typeof catalog } }
function AccountBoundary() {
  const { user, loading } = useAuth();
  return <AppNavigationProvider accountScope={loading ? undefined : user?.id ?? null}><ConfirmDialogProvider><ShellUtilitiesProvider><Fixture /></ShellUtilitiesProvider></ConfirmDialogProvider></AppNavigationProvider>;
}
createRoot(document.getElementById('root')!).render(<QueryClientProvider client={new QueryClient()}><TooltipProvider><BrowserRouter><AccountBoundary /></BrowserRouter></TooltipProvider></QueryClientProvider>);
