import { booksRepo, progressRepo, sessionsRepo } from "@/services/local";
import type { GoalProgressSnapshot } from "@/lib/goalProgress";
import type { LocalRecord } from "@/services/sync/types";

export async function readGoalProgressSnapshot(
  userId: string
): Promise<GoalProgressSnapshot> {
  const [books, sessions, logs] = await Promise.all([
    booksRepo.listRecords(userId, { includeDeleted: true }),
    sessionsRepo.listRecords(userId, { includeDeleted: true }),
    progressRepo.listRecords(userId, { includeDeleted: true }),
  ]);
  const visible = <T extends { user_id?: string; deleted_at?: string | null }>(
    records: LocalRecord<T>[]
  ) =>
    records
      .filter(
        (row) =>
          row.user_id === userId &&
          (!row.data.user_id || row.data.user_id === userId) &&
          row.status !== "deleted" &&
          !row.deleted_at &&
          !row.data.deleted_at
      )
      .map((row) => ({ ...row.data, user_id: userId }));
  return {
    books: visible(books),
    sessions: visible(sessions),
    logs: visible(logs),
    readAt: new Date().toISOString(),
  };
}
