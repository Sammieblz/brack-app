import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { BrowserRouter } from "react-router-dom";
import { afterEach, beforeEach, it, expect, vi } from "vitest";
import { usePersistentScrollPosition } from "./useScrollPosition";
function Harness({
  ready = true,
  scope = "/history:reader",
}: {
  ready?: boolean;
  scope?: string;
}) {
  const ref = usePersistentScrollPosition(scope, ready);
  return (
    <div ref={ref as React.RefObject<HTMLDivElement>} data-testid="owner" />
  );
}
beforeEach(() => {
  vi.useFakeTimers();
  sessionStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
it("waits for the actual content owner and keeps readers' scroll positions separate", () => {
  sessionStorage.setItem("scroll_/history:reader", "800");
  sessionStorage.setItem("scroll_/history:other", "200");
  const { getByTestId, rerender } = render(
    <BrowserRouter>
      <Harness ready={false} />
    </BrowserRouter>
  );
  const owner = getByTestId("owner");
  act(() => vi.runAllTimers());
  expect(owner.scrollTop).toBe(0);
  rerender(
    <BrowserRouter>
      <Harness />
    </BrowserRouter>
  );
  act(() => vi.runAllTimers());
  expect(owner.scrollTop).toBe(800);
  owner.scrollTop = 845;
  fireEvent.scroll(owner);
  expect(sessionStorage.getItem("scroll_/history:reader")).toBe("845");
  rerender(
    <BrowserRouter>
      <Harness scope="/history:other" />
    </BrowserRouter>
  );
  act(() => vi.runAllTimers());
  expect(owner.scrollTop).toBe(200);
});
it("cancels a pending old-owner restore and still scrolls when session storage is unavailable", () => {
  sessionStorage.setItem("scroll_/history:reader", "800");
  const { getByTestId, rerender } = render(
    <BrowserRouter>
      <Harness />
    </BrowserRouter>
  );
  const owner = getByTestId("owner");
  rerender(
    <BrowserRouter>
      <Harness ready={false} />
    </BrowserRouter>
  );
  act(() => vi.runAllTimers());
  expect(owner.scrollTop).toBe(0);
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw Error("Storage blocked");
  });
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw Error("Storage blocked");
  });
  expect(() =>
    rerender(
      <BrowserRouter>
        <Harness scope="other" />
      </BrowserRouter>
    )
  ).not.toThrow();
  owner.scrollTop = 50;
  expect(() => fireEvent.scroll(owner)).not.toThrow();
});
