import { useLayoutEffect, useRef } from "react";
import { APP_HEADER_LAYOUT_EVENT } from "@/lib/shellPresentation";

/** Keep an oversized header in flow so it cannot pin over the reading area.
 * Measure the existing owner; never collapse its box in response to scroll. */
export const useAppHeader = () => {
  const headerRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const header = headerRef.current;
    const owner = header?.closest<HTMLElement>(
      '[data-app-scroll-container="true"]'
    );
    if (!header || !owner) return;

    const previousHeight = owner.style.getPropertyValue("--app-header-height");
    const previousFlow = header.getAttribute("data-app-header-flow");
    let height = header.getBoundingClientRect().height;
    let flowing = false;
    let lastHeight = -1;
    let lastOwnerHeight = -1;
    let lastClearance = -1;
    let disposed = false;
    const publish = () => {
      const ownerHeight = owner.clientHeight;
      // Retain the current mode through zero-sized/transient layout.
      if (ownerHeight > 0 && height > 0) flowing = height > ownerHeight / 2;
      const clearance = flowing ? 0 : height;
      if (clearance !== lastClearance) {
        lastClearance = clearance;
        owner.style.setProperty("--app-header-height", `${clearance}px`);
      }
      const mode = flowing ? "scroll" : "sticky";
      if (header.getAttribute("data-app-header-flow") !== mode)
        header.setAttribute("data-app-header-flow", mode);
      if (height !== lastHeight || ownerHeight !== lastOwnerHeight) {
        lastHeight = height;
        lastOwnerHeight = ownerHeight;
        owner.dispatchEvent(new Event(APP_HEADER_LAYOUT_EVENT));
      }
    };

    publish();
    const observer = new ResizeObserver((entries) => {
      if (
        disposed ||
        !entries.some(
          (entry) => entry.target === header || entry.target === owner
        )
      )
        return;
      const entry = entries.find((entry) => entry.target === header);
      if (entry)
        height =
          entry.borderBoxSize?.[0]?.blockSize ??
          header.getBoundingClientRect().height;
      publish();
    });
    observer.observe(header, { box: "border-box" });
    observer.observe(owner, { box: "border-box" });

    return () => {
      disposed = true;
      observer.disconnect();
      if (previousHeight)
        owner.style.setProperty("--app-header-height", previousHeight);
      else owner.style.removeProperty("--app-header-height");
      if (previousFlow === null) header.removeAttribute("data-app-header-flow");
      else header.setAttribute("data-app-header-flow", previousFlow);
      owner.dispatchEvent(new Event(APP_HEADER_LAYOUT_EVENT));
    };
  }, []);

  return headerRef;
};
