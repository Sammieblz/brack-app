import { useLayoutEffect, useRef, type ReactNode } from "react";

/** Focus only a deliberately linked record, once; passive refreshes never steal focus. */
export function ReadingRecordTarget({
  target,
  owner,
  children,
  label = "Selected reading record",
}: {
  target: boolean;
  owner: string;
  children: ReactNode;
  label?: string;
}) {
  const node = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!target) return;
    const frame = requestAnimationFrame(() => {
      if (document.querySelector('[role="dialog"][data-state="open"]')) return;
      const current = node.current;
      if (!current?.isConnected || !current.getClientRects().length) return;
      const active = document.activeElement;
      if (
        active instanceof HTMLElement &&
        active !== document.body &&
        active !== document.documentElement &&
        active !== current &&
        active.closest(
          'a,button,input,textarea,select,[contenteditable="true"],[role="combobox"]'
        )
      )
        return;
      current.focus({ preventScroll: true });
      current.scrollIntoView({ block: "center", behavior: "instant" });
    });
    return () => cancelAnimationFrame(frame);
  }, [target, owner]);
  return (
    <div
      ref={node}
      tabIndex={target ? -1 : undefined}
      data-history-record={target ? "selected" : undefined}
      role={target ? "region" : undefined}
      aria-label={target ? label : undefined}
      className={
        target
          ? "scroll-mt-24 rounded-md focus:outline focus:outline-2 focus:outline-ring focus:outline-offset-4"
          : undefined
      }
    >
      {children}
    </div>
  );
}
