const messages = {
  owner: "The reader changed. Reopen this goal before saving.",
  foreign: "This goal belongs to another reader.",
  removed:
    "This goal was removed. Refresh your goals before choosing another target.",
  version:
    "This goal changed elsewhere. Refresh goals and review the latest version.",
  unavailable:
    "This goal is not available locally yet. Refresh and review your goals.",
  authentication: "Sign in again before changing your goals.",
} as const;

/** Only controlled, actionable frontend messages are exposed as goal failures. */
export class GoalChangeError extends Error {
  constructor(kind: keyof typeof messages) {
    super(messages[kind]);
    this.name = "GoalChangeError";
  }
}
export function describeGoalChangeError(error: unknown): string {
  return error instanceof GoalChangeError
    ? error.message
    : "This goal change was not confirmed. Refresh and review its status before retrying.";
}
