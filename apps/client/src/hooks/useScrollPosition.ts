import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

const scrollPositions = new Map<string, number>();

export const useScrollPosition = (key?: string) => {
  const location = useLocation();
  const containerRef = useRef<HTMLElement | null>(null);

  // Use provided key or default to pathname
  const storageKey = key || location.pathname;

  useEffect(() => {
    const container = containerRef.current || window;
    const savedPosition = scrollPositions.get(storageKey) || 0;

    // Restore scroll position
    const restoreScroll = () => {
      if (containerRef.current) {
        containerRef.current.scrollTop = savedPosition;
      } else {
        window.scrollTo(0, savedPosition);
      }
    };

    // Small delay to ensure DOM is ready
    const timeoutId = setTimeout(restoreScroll, 0);

    // Save scroll position on unmount
    return () => {
      clearTimeout(timeoutId);

      const currentPosition = container instanceof HTMLElement
        ? container.scrollTop
        : window.scrollY || document.documentElement.scrollTop;

      scrollPositions.set(storageKey, currentPosition);
    };
  }, [storageKey]);

  useEffect(() => {
    const container = containerRef.current || window;

    const handleScroll = () => {
      const scrollTop = containerRef.current
        ? containerRef.current.scrollTop
        : window.scrollY || document.documentElement.scrollTop;

      scrollPositions.set(storageKey, scrollTop);
    };

    if (containerRef.current) {
      containerRef.current.addEventListener("scroll", handleScroll, {
        passive: true,
      });
    } else {
      window.addEventListener("scroll", handleScroll, { passive: true });
    }

    return () => {
      container.removeEventListener("scroll",handleScroll);
    };
  }, [storageKey]);

  return containerRef;
};

// Hook for persisting scroll position in sessionStorage (survives page refresh)
export const usePersistentScrollPosition = (key?: string, ready = true) => {
  const location = useLocation();
  const containerRef = useRef<HTMLElement | null>(null);
  const storageKey = `scroll_${key || location.pathname}`;
  useEffect(() => {
    const container = containerRef.current;
    if (!ready || !container) return;
    let stored: string | null = null;
    try {
      stored = sessionStorage.getItem(storageKey);
    } catch {
      /* Storage is optional for navigation. */
    }
    const position = stored === null ? null : Number(stored);
    const timeout =
      position !== null && Number.isFinite(position) && position >= 0
        ? setTimeout(() => {
            if (container.isConnected) container.scrollTop = position;
          }, 0)
        : undefined;
    const save = () => {
      try {
        sessionStorage.setItem(storageKey, String(container.scrollTop));
      } catch {
        /* Keep scrolling without storage. */
      }
    };
    container.addEventListener("scroll", save, { passive: true });
    return () => {
      clearTimeout(timeout);
      container.removeEventListener("scroll", save);
    };
  }, [storageKey, ready]);
  return containerRef;
};
