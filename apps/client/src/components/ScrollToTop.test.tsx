import { createRef } from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ScrollToTop } from "./ScrollToTop";
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
function setup(resetKey = "first") {
  const ref = createRef<HTMLElement>();
  const view = render(
    <main ref={ref}>
      <h1>Library</h1>
      <p>Reading content</p>
      <ScrollToTop containerRef={ref} resetKey={resetKey} />
    </main>
  );
  const owner = ref.current!;
  const scroll = vi.fn((options?: ScrollToOptions | number, y?: number) => {
    owner.scrollTop = typeof options === "number" ? y ?? 0 : options?.top ?? 0;
    owner.dispatchEvent(new Event("scroll"));
  });
  owner.scrollTo = scroll;
  return { ...view, owner, scroll, ref };
}
describe("inline scroll return", () => {
  it.each([false, true])(
    "returns focus to the page heading when the control hides, reduced motion=%s",
    (reduced) => {
      vi.spyOn(window, "matchMedia").mockReturnValue({
        matches: reduced,
      } as MediaQueryList);
      const { owner, scroll } = setup();
      act(() => {
        owner.scrollTop = 400;
        owner.dispatchEvent(new Event("scroll"));
      });
      const button = screen.getByRole("button", { name: "Scroll to top" });
      button.focus();
      fireEvent.click(button);
      expect(scroll).toHaveBeenCalledWith({
        top: 0,
        behavior: reduced ? "auto" : "smooth",
      });
      expect(screen.getByRole("heading", { name: "Library" })).toHaveFocus();
      expect(button).not.toBeVisible();
      fireEvent.blur(screen.getByRole("heading"));
      expect(screen.getByRole("heading")).not.toHaveAttribute("tabindex");
    }
  );
  it("reserves normal-flow space while hidden and exposes the readable action only past the threshold", () => {
    const { owner } = setup();
    const wrapper = owner.querySelector("[data-shell-scroll-top]")!;
    expect(wrapper).not.toHaveAttribute("hidden");
    expect(wrapper).toHaveStyle({ visibility: "hidden" });
    expect(owner.querySelector("[data-shell-float]")).toBeNull();
    act(() => {
      owner.scrollTop = 321;
      owner.dispatchEvent(new Event("scroll"));
    });
    expect(
      screen.getByRole("button", { name: "Scroll to top" })
    ).toHaveTextContent("Back to top");
  });
  it("removes its scroll listener when the owner unmounts", () => {
    const { owner, unmount } = setup();
    const remove = vi.spyOn(owner, "removeEventListener");
    unmount();
    expect(remove).toHaveBeenCalledWith("scroll", expect.any(Function), {
      passive: true,
    });
  });
});
