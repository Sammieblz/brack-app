import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RichTextRenderer } from "@/components/rich-text/RichTextRenderer";
import { EditPencil, Trash, Book, Quote, LightBulb } from "iconoir-react";
import { JournalEntry } from "@/hooks/useJournalEntries";
import { historyDate } from "@/lib/readingHistory";

interface JournalEntryCardProps {
  entry: JournalEntry;
  onEdit: (entry: JournalEntry) => void;
  onDelete: (id: string) => void;
}

const entryTypeConfig = {
  note: {
    icon: Book,
    label: "Note",
    color: "bg-blue-500/10 text-blue-500 border-blue-500/20",
  },
  quote: {
    icon: Quote,
    label: "Quote",
    color: "bg-purple-500/10 text-purple-500 border-purple-500/20",
  },
  reflection: {
    icon: LightBulb,
    label: "Reflection",
    color: "bg-amber-500/10 text-amber-500 border-amber-500/20",
  },
};

export const JournalEntryCard = ({
  entry,
  onEdit,
  onDelete,
}: JournalEntryCardProps) => {
  const config = entryTypeConfig[entry.entry_type] ?? {
    ...entryTypeConfig.note,
    label: "Journal entry",
  };
  const Icon = config.icon;

  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardHeader className="p-[12px] sm:p-6">
        <div className="flex min-w-0 flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 flex-[1_1_10rem] flex-wrap items-center gap-2">
            <Badge variant="outline" className={config.color}>
              <Icon className="w-3 h-3 mr-1" />
              {config.label}
            </Badge>
            {entry.page_reference && (
              <Badge variant="secondary" className="text-xs">
                Page {entry.page_reference}
              </Badge>
            )}
          </div>
          <div className="flex shrink-0 gap-1">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Edit journal entry"
              className="h-11 w-11"
              onClick={(event) => {
                event.currentTarget.focus();
                onEdit(entry);
              }}
            >
              <EditPencil className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Delete journal entry"
              className="h-11 w-11 text-destructive hover:text-destructive"
              onClick={() => onDelete(entry.id)}
            >
              <Trash className="h-4 w-4" />
            </Button>
          </div>
        </div>
        {entry.title && (
          <h3 className="break-words font-serif font-semibold text-lg mt-2">
            {entry.title}
          </h3>
        )}
      </CardHeader>
      <CardContent className="p-[12px] pt-0 sm:p-6 sm:pt-0">
        {entry.photo_url && (
          <div className="mb-3">
            <img
              src={entry.photo_url}
              alt={entry.title || "Journal entry photo"}
              className="w-full h-48 object-cover rounded-lg border"
            />
          </div>
        )}
        <RichTextRenderer
          content={entry.content}
          contentFormat={entry.content_format}
          contentJson={entry.content_json}
          contentHtml={entry.content_html}
          className="mb-3 font-serif text-muted-foreground"
        />
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex min-w-0 max-w-full gap-1 flex-wrap">
            {entry.tags?.map((tag, index) => (
              <Badge
                key={index}
                variant="outline"
                className="max-w-full whitespace-normal break-all text-xs"
              >
                {tag}
              </Badge>
            ))}
          </div>
          <span className="font-sans text-xs text-muted-foreground">
            {historyDate(entry.created_at).full}
          </span>
        </div>
      </CardContent>
    </Card>
  );
};
