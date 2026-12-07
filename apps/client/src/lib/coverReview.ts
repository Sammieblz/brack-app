export interface CoverReview {
  version: 1;
  owner: string;
  title: string;
  author: string;
  rawText: string;
}
export const blankCoverReview = (owner: string): CoverReview => ({
  version: 1,
  owner,
  title: "",
  author: "",
  rawText: "",
});
export const hasCoverReview = (value: CoverReview) =>
  Boolean(value.title.trim() || value.author.trim() || value.rawText.trim());
export const coverReviewKey = (owner: string) =>
  `brack:cover-review:v1:${owner}`;
export function readCoverReview(owner: string): {
  value: CoverReview | null;
  warning: string | null;
} {
  try {
    const raw = localStorage.getItem(coverReviewKey(owner));
    if (!raw) return { value: null, warning: null };
    const value = JSON.parse(raw) as CoverReview;
    if (
      value.version !== 1 ||
      value.owner !== owner ||
      !["title", "author", "rawText"].every(
        (field) => typeof value[field as keyof CoverReview] === "string"
      )
    )
      throw new Error("Invalid cover review");
    return { value, warning: null };
  } catch {
    return {
      value: null,
      warning:
        "The saved cover text could not be read. It is kept until you explicitly clear it.",
    };
  }
}
export function writeCoverReview(value: CoverReview): string | null {
  try {
    localStorage.setItem(coverReviewKey(value.owner), JSON.stringify(value));
    return null;
  } catch {
    return "These cover edits could not be kept on this device. Keep this page open until you search or copy them.";
  }
}
export function removeCoverReview(owner: string) {
  try {
    localStorage.removeItem(coverReviewKey(owner));
    return true;
  } catch {
    return false;
  }
}
