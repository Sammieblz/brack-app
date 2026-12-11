import { useState } from "react";
import { Button } from "@/components/ui/button";
import { RichTextRenderer } from "@/components/rich-text/RichTextRenderer";
import { EditPencil, Trash, Book, Quote, LightBulb } from "iconoir-react";
import type { JournalEntry } from "@/hooks/useJournalEntries";
import { historyDate } from "@/lib/readingHistory";

const entryTypes = {
  note: { icon: Book, label: "Note" },
  quote: { icon: Quote, label: "Quote" },
  reflection: { icon: LightBulb, label: "Reflection" },
};
function AttachedPhoto({ url, title }: { url: string; title?: string | null }) {
  const [failed, setFailed] = useState(false);
  return (
    <figure className="notebook-photo">
      {failed ? (
        <figcaption>
          Photo preview unavailable. Edit this entry to replace it.
        </figcaption>
      ) : (
        <img
          src={url}
          alt={
            title
              ? `Photo attached to ${title}`
              : "Photo attached to this journal entry"
          }
          loading="lazy"
          onError={() => setFailed(true)}
        />
      )}
    </figure>
  );
}
export function JournalEntryCard({
  entry,
  onEdit,
  onDelete,
  register,
}: {
  entry: JournalEntry;
  onEdit: (entry: JournalEntry) => void;
  onDelete: (entry: JournalEntry, invoker: HTMLElement) => void;
  register?: (node: HTMLElement | null) => void;
}) {
  const config = entryTypes[entry.entry_type] ?? {
    ...entryTypes.note,
    label: "Journal entry",
  };
  const Icon = config.icon;
  const date = historyDate(entry.created_at);
  return (
    <article
      ref={register}
      className="notebook-entry"
      onBlur={(event) => {
        if (event.target === event.currentTarget)
          event.currentTarget.removeAttribute("tabindex");
      }}
      aria-label={entry.title || `${config.label} · ${date.full}`}
      data-journal-entry={entry.id}
    >
      <header className="notebook-entry-header">
        <div className="notebook-entry-context">
          <span className="notebook-entry-kind">
            <Icon aria-hidden="true" />
            {config.label}
          </span>
          {entry.page_reference != null && (
            <span>Page {entry.page_reference}</span>
          )}
          <time
            dateTime={
              Number.isFinite(Date.parse(entry.created_at))
                ? entry.created_at
                : undefined
            }
          >
            {date.full}
          </time>
        </div>
        <details className="notebook-entry-actions">
          <summary>Entry actions</summary>
          <div>
            <Button
              variant="ghost"
              type="button"
              aria-label="Edit journal entry"
              onClick={(event) => {
                event.currentTarget.focus();
                onEdit(entry);
              }}
            >
              <EditPencil aria-hidden="true" />
              Edit
            </Button>
            <Button
              variant="ghost"
              type="button"
              aria-label="Delete journal entry"
              onClick={(event) => {
                event.currentTarget.focus();
                onDelete(entry, event.currentTarget);
              }}
            >
              <Trash aria-hidden="true" />
              Delete
            </Button>
          </div>
        </details>
      </header>
      {entry.title && <h3 className="notebook-entry-title">{entry.title}</h3>}
      <RichTextRenderer
        content={entry.content}
        contentFormat={entry.content_format}
        contentJson={entry.content_json}
        contentHtml={entry.content_html}
        className="notebook-writing"
      />
      {entry.photo_url && (
        <AttachedPhoto
          key={entry.photo_url}
          url={entry.photo_url}
          title={entry.title}
        />
      )}
      {Boolean(entry.tags?.length) && (
        <ul className="notebook-tags" aria-label="Entry tags">
          {entry.tags!.map((tag, index) => (
            <li key={`${tag}:${index}`}>{tag}</li>
          ))}
        </ul>
      )}
    </article>
  );
}
