import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GoalsSheet } from "./GoalsSheet";
import { requestOverlayBack } from "@/lib/backLayers";

const auth = vi.hoisted(()=>({user:{id:'reader'},loading:false}));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => auth }));
vi.mock("@/hooks/useHapticFeedback", () => ({ useHapticFeedback: () => ({ triggerHaptic: vi.fn() }) }));
vi.mock("@/hooks/useGoals", () => ({ useGoals: () => ({
  goals: [], activeGoals: [], loading: false, refreshing: false, hasLoaded: true, error: null,
  refetch: vi.fn(), createGoal: vi.fn(), deleteGoal: vi.fn(), completeGoal: vi.fn(),
}) }));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));

const resize = (width: number) => {
  Object.defineProperty(window, "innerWidth", { configurable: true, value: width });
  fireEvent(window, new Event("resize"));
};
beforeEach(() => { auth.user={id:'reader'};auth.loading=false;resize(390); });
afterEach(() => { cleanup(); resize(1024); });

describe("GoalsSheet dismissal ownership", () => {
  it('masks and closes an uncontrolled previous-reader task through auth loading and replacement',async()=>{
    const {rerender}=render(<GoalsSheet/>);fireEvent.click(screen.getByRole('button',{name:'Goals'}));fireEvent.click(screen.getByRole('button',{name:'Create Goal'}));
    fireEvent.change(screen.getByRole('spinbutton',{name:'Target'}),{target:{value:'52'}});
    auth.loading=true;rerender(<GoalsSheet/>);expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    auth.user={id:'next-reader'};auth.loading=false;rerender(<GoalsSheet/>);expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'Goals'}));fireEvent.click(screen.getByRole('button',{name:'Create Goal'}));
    expect(screen.getByRole('spinbutton',{name:'Target'})).toHaveValue(null);
  });
  it.each([390, 1280])("keeps app Back, Escape and visible Close on the controlled owner (width=%s)", async (width) => {
    resize(width);
    render(<GoalsSheet />);
    const trigger = screen.getByRole("button", { name: "Goals" });
    for (const dismissal of ["app-back", "escape", "close"]) {
      trigger.focus();
      fireEvent.click(trigger);
      expect(screen.getByRole("dialog", { name: "Reading Goals" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Create Goal" })).toBeInTheDocument();
      if (dismissal === "app-back") act(() => { expect(requestOverlayBack()).toBe(true); });
      if (dismissal === "escape") fireEvent.keyDown(document, { key: "Escape" });
      if (dismissal === "close") fireEvent.click(screen.getByRole("button", { name: "Close" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
      await waitFor(() => expect(trigger).toHaveFocus());
      expect(requestOverlayBack()).toBe(false);
    }
  });

  it("retains the real nested goal draft, date text and focus when presentation changes", async () => {
    render(<GoalsSheet />);
    fireEvent.click(screen.getByRole("button", { name: "Goals" }));
    const parent = screen.getByRole("dialog", { name: "Reading Goals" });
    const invoker = screen.getByRole("button", { name: "Create Goal" });
    // jsdom has no layout; the browser matrix verifies actual visible geometry.
    vi.spyOn(invoker, "getClientRects").mockReturnValue([new DOMRect(0, 0, 120, 44)] as unknown as DOMRectList);
    fireEvent.click(invoker);
    const create = screen.getByRole("dialog", { name: "Create New Goal" });
    const target = screen.getByRole("spinbutton", { name: "Target" });
    const date = screen.getByRole("textbox", { name: "Start Date" });
    fireEvent.change(target, { target: { value: "24" } });
    fireEvent.change(date, { target: { value: "02/" } });
    date.focus();
    for (const width of [834, 1280, 390]) {
      act(() => resize(width));
      expect(screen.getByRole("dialog", { name: "Create New Goal" })).toBe(create);
      expect(parent.isConnected).toBe(true);
      expect(target).toHaveValue(24);
      expect(date).toHaveValue("02/");
      expect(date).toHaveFocus();
      expect(create).toHaveAttribute("data-presentation", width === 390 ? "sheet" : "center");
    }
    act(() => { expect(requestOverlayBack()).toBe(true); });
    expect(screen.getByRole('region', { name: 'Discard goal draft confirmation' })).toBeInTheDocument();
    expect(target).toHaveValue(24);
    fireEvent.click(screen.getByRole('button', { name: 'Discard draft' }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Create New Goal" })).not.toBeInTheDocument());
    expect(screen.getByRole("dialog", { name: "Reading Goals" })).toBe(parent);
    await waitFor(() => expect(screen.getByRole("button", { name: "Create Goal" })).toHaveFocus());
  });
});
