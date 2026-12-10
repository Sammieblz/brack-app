import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useLocation } from "react-router-dom";
import { MobileBottomNav } from "./MobileBottomNav";
import { AppSidebar } from "@/components/AppSidebar";
import { SidebarProvider } from "./ui/sidebar";
import { ScrollToTop } from "./ScrollToTop";
import { ShellUtilitiesSlot } from "./ShellUtilities";
import { ShellNavigationProvider } from "./ShellNavigation";
import { usePersistentScrollPosition } from "@/hooks/useScrollPosition";
import { useUIEnvironment } from "@/hooks/useUIEnvironment";
import { useOverlayViewport } from "@/hooks/useOverlayViewport";
import {
  getShellNavigation,
  isShellEditingTarget,
  APP_HEADER_LAYOUT_EVENT,
} from "@/lib/shellPresentation";

interface MobileLayoutProps {
  children: ReactNode;
  showBottomNav?: boolean;
  showTopNav?: boolean;
  scrollRestoration?: { key: string; ready: boolean };
}

export const MobileLayout = ({
  children,
  showBottomNav = true,
  showTopNav = true,
  scrollRestoration,
}: MobileLayoutProps) => {
  const environment = useUIEnvironment();
  const viewport = useOverlayViewport();
  const navigation = showTopNav ? getShellNavigation(environment) : "none";
  const location = useLocation();
  const scrollRef = usePersistentScrollPosition(
    scrollRestoration?.key ?? location.pathname,
    scrollRestoration?.ready ?? true
  );
  const footerRef = useRef<HTMLDivElement>(null);
  const [footerHeight, setFooterHeight] = useState(0);
  const [editing, setEditing] = useState(false);
  const contactPointers = useRef(new Set<number>());
  const showTabs = navigation === "tabs" && showBottomNav;

  useEffect(() => {
    let frame = 0;
    const contacts = contactPointers.current;
    const update = () => {
      // Focusing an action blurs the editor during pointerdown. Restoring the
      // footer here can cover that same action before pointerup/click arrives.
      if (contacts.size > 0) return;
      setEditing(
        Boolean(scrollRef.current?.contains(document.activeElement)) &&
          isShellEditingTarget(document.activeElement)
      );
    };
    const afterFocus = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    const pointerDown = (event: PointerEvent) => {
      contacts.add(event.pointerId);
    };
    const pointerEnd = (event: PointerEvent) => {
      contacts.delete(event.pointerId);
      afterFocus();
    };
    const blur = () => {
      contacts.clear();
      afterFocus();
    };
    document.addEventListener("pointerdown", pointerDown, true);
    window.addEventListener("pointerup", pointerEnd, true);
    window.addEventListener("pointercancel", pointerEnd, true);
    window.addEventListener("blur", blur);
    document.addEventListener("focusin", update);
    document.addEventListener("focusout", afterFocus);
    update();
    return () => {
      cancelAnimationFrame(frame);
      contacts.clear();
      document.removeEventListener("focusin", update);
      document.removeEventListener("focusout", afterFocus);
      document.removeEventListener("pointerdown", pointerDown, true);
      window.removeEventListener("pointerup", pointerEnd, true);
      window.removeEventListener("pointercancel", pointerEnd, true);
      window.removeEventListener("blur", blur);
    };
  }, [scrollRef]);

  useLayoutEffect(() => {
    const footer = footerRef.current;
    if (!footer) return;
    const measure = () =>
      setFooterHeight(footer.getBoundingClientRect().height);
    measure();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(footer);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const owner = scrollRef.current;
    if (environment.visualScale !== 1 || !owner) return;
    let geometryFrame = 0;
    const reveal = () => {
      if (contactPointers.current.size > 0) return;
      const focused = document.activeElement;
      if (
        !(focused instanceof HTMLElement) ||
        !owner.contains(focused) ||
        owner.querySelector("header")?.contains(focused)
      )
        return;
      // Safari can focus a tab panel between touchend and click. Revealing the
      // entire task then moves the tapped control before its click is dispatched.
      // Leave container focus to the browser; reveal its individual fields/actions.
      if (focused.getAttribute("role") === "tabpanel") return;
      const bounds = owner.getBoundingClientRect();
      const field = focused.getBoundingClientRect();
      const styles = getComputedStyle(owner);
      const topClearance = parseFloat(styles.scrollPaddingTop) || 0;
      const bottomClearance = parseFloat(styles.scrollPaddingBottom) || 0;
      if (
        field.bottom > bounds.bottom - bottomClearance ||
        field.top < bounds.top + topClearance
      ) {
        focused.scrollIntoView({
          block: "nearest",
          inline: "nearest",
          behavior: "instant",
        });
      }
    };
    reveal();
    // Keyboard/programmatic return needs the same clearance as resizing.
    // A pointer contact must keep its target still through activation; it also
    // lets readers intentionally scroll a focused field without snapping back.
    const afterHeaderLayout = () => {
      cancelAnimationFrame(geometryFrame);
      // Read the published mode/clearance after all layout observers settle.
      // A held pointer wins; do not snap back after intentional touch scrolling.
      geometryFrame = requestAnimationFrame(reveal);
    };
    owner.addEventListener("focusin", reveal);
    owner.addEventListener(APP_HEADER_LAYOUT_EVENT, afterHeaderLayout);
    // Preserve the previous resize contract for custom, unmanaged headers.
    const firstHeader = owner.querySelector("header");
    const legacyObserver =
      firstHeader &&
      !firstHeader.hasAttribute("data-app-header-flow") &&
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(afterHeaderLayout)
        : null;
    if (firstHeader && legacyObserver) legacyObserver.observe(firstHeader);
    return () => {
      cancelAnimationFrame(geometryFrame);
      owner.removeEventListener("focusin", reveal);
      owner.removeEventListener(APP_HEADER_LAYOUT_EVENT, afterHeaderLayout);
      legacyObserver?.disconnect();
    };
  }, [
    environment.layoutWidth,
    viewport.height,
    viewport.top,
    footerHeight,
    environment.visualScale,
    scrollRef,
  ]);

  // Preserve the complete ancestor chain and main node while changing chrome.
  // Safe bottom belongs to this footer once; main needs no guessed tab padding.
  return (
    <ShellNavigationProvider>
      <SidebarProvider
        defaultOpen
        keyboardShortcutEnabled={navigation === "sidebar"}
        className="app-shell min-h-0 overflow-hidden"
        data-shell-navigation={navigation}
        data-shell-editing={editing}
        style={
          {
            height: viewport.height || "100dvh",
            marginTop: viewport.top,
            "--app-shell-bottom-height": `${footerHeight}px`,
            "--app-shell-viewport-bottom": `${Math.max(
              0,
              environment.layoutHeight - viewport.height - viewport.top
            )}px`,
          } as CSSProperties
        }
      >
        {navigation === "sidebar" && <AppSidebar />}
        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col bg-background">
          <main
            ref={scrollRef}
            data-app-scroll-container="true"
            className="app-scroll-container min-w-0 flex-1"
          >
            {children}
            <ScrollToTop
              containerRef={scrollRef}
              resetKey={location.pathname}
            />
          </main>
          <div
            ref={footerRef}
            data-shell-footer
            className="app-shell-footer"
            hidden={editing}
          >
            <ShellUtilitiesSlot />
            {showTabs && <MobileBottomNav />}
          </div>
        </div>
      </SidebarProvider>
    </ShellNavigationProvider>
  );
};
