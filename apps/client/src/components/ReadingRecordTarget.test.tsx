import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, it, expect, vi } from "vitest";
import { ReadingRecordTarget } from "./ReadingRecordTarget";
const originalScroll = Object.getOwnPropertyDescriptor(
  HTMLElement.prototype,
  "scrollIntoView"
);
beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(HTMLElement.prototype, "getClientRects").mockReturnValue([
    new DOMRect(0, 0, 200, 100),
  ] as unknown as DOMRectList);
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
    configurable: true,
    writable: true,
    value: vi.fn(),
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  if (originalScroll)
    Object.defineProperty(
      HTMLElement.prototype,
      "scrollIntoView",
      originalScroll
    );
  else
    delete (HTMLElement.prototype as { scrollIntoView?: unknown })
      .scrollIntoView;
  vi.useRealTimers();
});
it("names and focuses a deliberately linked record once, without replay on content refresh", () => {
  const { rerender } = render(
    <ReadingRecordTarget target owner="reader:record" label="Selected log">
      Original words
    </ReadingRecordTarget>
  );
  act(() => vi.runAllTimers());
  const target = screen.getByRole("region", { name: "Selected log" });
  expect(target).toHaveFocus();
  expect(target.scrollIntoView).toHaveBeenCalledTimes(1);
  rerender(
    <ReadingRecordTarget target owner="reader:record" label="Selected log">
      Refreshed words
    </ReadingRecordTarget>
  );
  act(() => vi.runAllTimers());
  expect(target.scrollIntoView).toHaveBeenCalledTimes(1);
});
it("does not steal focus from input while a linked record arrives or an overlay is open", () => {
  const { rerender } = render(
    <>
      <input aria-label="Writing" />
      <ReadingRecordTarget target={false} owner="reader:record">
        Words
      </ReadingRecordTarget>
    </>
  );
  const field = screen.getByRole("textbox", { name: "Writing" });
  field.focus();
  rerender(
    <>
      <input aria-label="Writing" />
      <ReadingRecordTarget target owner="reader:record">
        Words
      </ReadingRecordTarget>
    </>
  );
  act(() => vi.runAllTimers());
  expect(field).toHaveFocus();
  field.blur();
  rerender(
    <>
      <div role="dialog" data-state="open" aria-label="Open task" />
      <ReadingRecordTarget target owner="reader:other">
        Other words
      </ReadingRecordTarget>
    </>
  );
  act(() => vi.runAllTimers());
  expect(
    screen.getByRole("region", { name: "Selected reading record" })
  ).not.toHaveFocus();
});
