import { type RefObject, useEffect, useState } from "react";
import { NavArrowUp } from "iconoir-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  addScrollListener,
  getScrollTop,
  type ScrollTarget,
} from "@/utils/scroll";

interface ScrollToTopProps {
  containerRef?: RefObject<HTMLElement | null>;
  threshold?: number;
  resetKey?: string;
  className?: string;
}

const getTarget = (
  containerRef?: RefObject<HTMLElement | null>
): ScrollTarget => {
  return containerRef?.current ?? window;
};

const getScrollBehavior = (): ScrollBehavior => {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return "auto";
  }

  return "smooth";
};

export const ScrollToTop = ({
  containerRef,
  threshold = 320,
  resetKey,
  className,
}: ScrollToTopProps) => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const target = getTarget(containerRef);

    const updateVisibility = () => {
      setIsVisible(getScrollTop(target) > threshold);
    };

    updateVisibility();
    const syncAfterRestore = window.setTimeout(updateVisibility, 120);
    const removeScrollListener = addScrollListener(target, updateVisibility, {
      passive: true,
    });

    return () => {
      window.clearTimeout(syncAfterRestore);
      removeScrollListener();
    };
  }, [containerRef, resetKey, threshold]);

  const scrollToTop = () => {
    const target = getTarget(containerRef);
    const behavior = getScrollBehavior();

    if (target === window) {
      window.scrollTo({
        top: 0,
        behavior,
      });
    } else {
      target.scrollTo({
        top: 0,
        behavior,
      });
    }
    const owner =
      target === window
        ? document.querySelector("main")
        : (target as HTMLElement);
    const heading = owner?.querySelector<HTMLElement>("h1, h2") ?? owner;
    if (heading instanceof HTMLElement) {
      const previous = heading.getAttribute("tabindex");
      heading.setAttribute("tabindex", "-1");
      heading.focus({ preventScroll: true });
      if (previous === null)
        heading.addEventListener(
          "blur",
          () => heading.removeAttribute("tabindex"),
          { once: true }
        );
    }
  };

  return (
    <div
      data-shell-scroll-top
      aria-hidden={!isVisible}
      style={{ visibility: isVisible ? "visible" : "hidden" }}
      className={cn("flex justify-end px-4 py-3", className)}
    >
      <Button
        type="button"
        onClick={scrollToTop}
        variant="outline"
        className="h-auto min-h-11 max-w-full gap-2 whitespace-normal rounded-md px-4 py-3 font-sans"
        aria-label="Scroll to top"
        aria-hidden={!isVisible}
        tabIndex={isVisible ? 0 : -1}
        title="Scroll to top"
      >
        <NavArrowUp aria-hidden="true" className="h-5 w-5 shrink-0" />
        Back to top
      </Button>
    </div>
  );
};
