import { beforeEach, describe, it, expect } from "vitest";
import {
  readGoalCreateRecovery,
  writeGoalCreateRecovery,
  clearGoalCreateRecovery,
  type GoalCreateRecovery,
} from "./goalDraftRecovery";
const value: GoalCreateRecovery = {
  userId: "reader",
  payload: {
    id: "stable-goal",
    goal_type: "books_count",
    period_type: "custom",
    target_books: 24,
    target_pages: null,
    target_minutes: null,
    start_date: "1999-02-05",
    end_date: "1999-02-05",
    is_active: true,
  },
};
beforeEach(() => localStorage.clear());
describe("submitted goal identity recovery", () => {
  it("retains the same submitted identity/window through readback and isolates the reader key", () => {
    writeGoalCreateRecovery(value);
    expect(readGoalCreateRecovery("reader")).toEqual(value);
    expect(readGoalCreateRecovery("another")).toBeNull();
    clearGoalCreateRecovery("another");
    expect(readGoalCreateRecovery("reader")).toEqual(value);
    clearGoalCreateRecovery("reader");
    expect(readGoalCreateRecovery("reader")).toBeNull();
  });
  it.each([0, 1.5, Infinity, 2147483648])(
    "does not treat malformed target %s as a fresh editable submission",
    (target) => {
      writeGoalCreateRecovery({
        ...value,
        payload: { ...value.payload, target_books: target },
      });
      expect(readGoalCreateRecovery("reader")).toBe("invalid");
    }
  );
  it("keeps corrupt or wrong-owner recovery explicit instead of silently clearing it", () => {
    localStorage.setItem("brack:goal-create-recovery:reader", "{");
    expect(readGoalCreateRecovery("reader")).toBe("invalid");
    localStorage.setItem(
      "brack:goal-create-recovery:reader",
      JSON.stringify({ ...value, userId: "another" })
    );
    expect(readGoalCreateRecovery("reader")).toBe("invalid");
    expect(
      localStorage.getItem("brack:goal-create-recovery:reader")
    ).not.toBeNull();
  });
});
