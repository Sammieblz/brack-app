import { beforeEach, expect, it, vi } from "vitest";
import {
  blankCoverReview,
  coverReviewKey,
  readCoverReview,
  writeCoverReview,
  removeCoverReview,
} from "./coverReview";
beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});
it("round-trips owner-scoped raw review text without storing a photo", () => {
  const value = {
    ...blankCoverReview("reader"),
    title: "百年孤独",
    author: "Gabriel García Márquez",
    rawText: "Uncertain text",
  };
  expect(writeCoverReview(value)).toBeNull();
  expect(readCoverReview("reader").value).toEqual(value);
  expect(readCoverReview("other").value).toBeNull();
  expect(
    JSON.parse(localStorage.getItem(coverReviewKey("reader"))!)
  ).not.toHaveProperty("photoUrl");
});
it("preserves intentionally blank edited fields rather than reviving older text", () => {
  writeCoverReview({ ...blankCoverReview("reader"), title: "Old title" });
  writeCoverReview(blankCoverReview("reader"));
  expect(readCoverReview("reader").value?.title).toBe("");
});
it.each([
  "{broken",
  JSON.stringify({ ...blankCoverReview("other"), title: "Private" }),
  JSON.stringify({ ...blankCoverReview("reader"), version: 2 }),
  JSON.stringify({ ...blankCoverReview("reader"), rawText: null }),
])("preserves an invalid or mismatched record and reports it", (raw) => {
  localStorage.setItem(coverReviewKey("reader"), raw);
  expect(readCoverReview("reader")).toMatchObject({
    value: null,
    warning: expect.any(String),
  });
  expect(localStorage.getItem(coverReviewKey("reader"))).toBe(raw);
});
it("reports unavailable draft storage and failed removal without deleting the current review", () => {
  const value = { ...blankCoverReview("reader"), title: "Keep me" };
  writeCoverReview(value);
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("Denied");
  });
  expect(writeCoverReview(value)).toBeTruthy();
  vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
    throw new Error("Denied");
  });
  expect(removeCoverReview("reader")).toBe(false);
  expect(readCoverReview("reader").value?.title).toBe("Keep me");
});
