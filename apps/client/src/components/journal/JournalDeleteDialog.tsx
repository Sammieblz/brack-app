import { useEffect, useRef, useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import {
  AdaptiveDialogContent,
  AdaptiveDialogHeader,
  AdaptiveDialogTitle,
  AdaptiveDialogDescription,
  AdaptiveDialogFooter,
} from "@/components/ui/adaptive-dialog";
import { Button } from "@/components/ui/button";
import type { JournalEntry } from "@/hooks/useJournalEntries";
import type { JournalDeleteResult } from "@/utils/offlineOperation";

/** One reviewed record and one pending operation; resize never replaces this task. */
export function JournalDeleteDialog({
  entry,
  bookTitle,
  onDelete,
  onClose,
  returnFocus,
}: {
  entry: JournalEntry;
  bookTitle?: string;
  onDelete: (
    entry: JournalEntry,
    isCurrent: () => boolean
  ) => Promise<JournalDeleteResult>;
  onClose: (deleted: boolean) => void;
  returnFocus: (deleted: boolean) => void;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false),
    alive = useRef(true),
    deleted = useRef(false);
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const close = () => {
    if (busy.current) return;
    alive.current = false;
    onClose(false);
  };
  const remove = async () => {
    if (busy.current || !alive.current) return;
    busy.current = true;
    setPending(true);
    setError(null);
    try {
      await onDelete(entry, () => alive.current);
      if (!alive.current) return;
      deleted.current = true;
      onClose(true);
    } catch (failure) {
      if (alive.current)
        setError(
          failure instanceof Error &&
            /^(This |Reader changed)/.test(failure.message)
            ? failure.message
            : "Deletion could not be confirmed. Try again or close this review and refresh."
        );
    } finally {
      busy.current = false;
      if (alive.current) setPending(false);
    }
  };
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <AdaptiveDialogContent
        size="compact"
        showClose={!pending}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          cancel.current?.focus();
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          returnFocus(deleted.current);
        }}
        onEscapeKeyDown={(event) => {
          if (busy.current) event.preventDefault();
        }}
        onPointerDownOutside={(event) => {
          if (busy.current) event.preventDefault();
        }}
      >
        <AdaptiveDialogHeader>
          <AdaptiveDialogTitle>Delete journal entry?</AdaptiveDialogTitle>
          <AdaptiveDialogDescription>
            Remove this entry from {bookTitle || "this book"}? Deletion saves on
            this device and syncs when available. You cannot undo it here.
          </AdaptiveDialogDescription>
        </AdaptiveDialogHeader>
        <div className="notebook-delete-preview">
          {entry.title && (
            <p className="font-serif font-semibold">{entry.title}</p>
          )}
          <p>
            {entry.content.slice(0, 200)}
            {entry.content.length > 200 ? "…" : ""}
          </p>
        </div>
        {error && <p role="alert">{error}</p>}
        <p role="status" aria-atomic="true">
          {pending ? "Deleting on this device…" : ""}
        </p>
        <AdaptiveDialogFooter>
          <Button
            ref={cancel}
            type="button"
            variant="outline"
            disabled={pending}
            onClick={close}
          >
            Keep entry
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={pending}
            onClick={() => void remove()}
          >
            {pending
              ? "Deleting…"
              : error
              ? "Try deletion again"
              : "Delete entry"}
          </Button>
        </AdaptiveDialogFooter>
      </AdaptiveDialogContent>
    </Dialog>
  );
}
