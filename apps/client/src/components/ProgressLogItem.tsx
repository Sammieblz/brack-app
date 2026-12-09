import { historyDate } from "@/lib/readingHistory";
import { APP_ICONS } from "@/config/iconography";
interface ProgressLog {
  id: string;
  page_number: number;
  chapter_number?: number | null;
  paragraph_number?: number | null;
  notes?: string | null;
  logged_at: string;
  log_type: "manual" | "timer_based" | "automatic";
  time_spent_minutes?: number | null;
}
const labels = {
  manual: "Manual reading log",
  timer_based: "Timer reading log",
  automatic: "Automatic reading log",
};
export const ProgressLogItem = ({ log }: { log: ProgressLog }) => {
  const date = historyDate(log.logged_at);
  return (
    <article
      className="min-w-0 space-y-3 border-b border-border py-4"
      aria-label={`${labels[log.log_type] || "Reading log"}, ${date.full}`}
    >
      <div className="flex flex-wrap justify-between gap-2 text-sm">
        <span>{labels[log.log_type] || "Reading log"}</span>
        <span>{date.full}</span>
      </div>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <APP_ICONS.stats.pagesRead
          className="size-4 shrink-0"
          aria-hidden="true"
        />
        <strong>
          {Number.isFinite(log.page_number) && log.page_number >= 0
            ? `Page ${log.page_number.toLocaleString()}`
            : "Page not recorded"}
        </strong>
        {Number.isFinite(log.chapter_number) && log.chapter_number! > 0 ? (
          <span>Chapter {log.chapter_number}</span>
        ) : null}
        {Number.isFinite(log.paragraph_number) && log.paragraph_number! > 0 ? (
          <span>Paragraph {log.paragraph_number}</span>
        ) : null}
        {Number.isFinite(log.time_spent_minutes) &&
        log.time_spent_minutes! > 0 ? (
          <span>{log.time_spent_minutes} min</span>
        ) : null}
      </p>
      {log.notes && (
        <p className="whitespace-pre-wrap break-words font-serif leading-relaxed">
          {log.notes}
        </p>
      )}
    </article>
  );
};
