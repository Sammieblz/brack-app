import { useEffect, useId, useRef } from "react";
import { Dialog } from "@/components/ui/dialog";
import {
  AdaptiveDialogContent as DialogContent,
  AdaptiveDialogHeader as DialogHeader,
  AdaptiveDialogTitle as DialogTitle,
  AdaptiveDialogDescription as DialogDescription,
  AdaptiveDialogFooter as DialogFooter,
} from "@/components/ui/adaptive-dialog";
import { Button } from "@/components/ui/button";
import type { RichTextEditorHandle } from "@/components/rich-text/RichTextEditor";
import type {
  JournalEntry,
  JournalSaveResult,
} from "@/hooks/useJournalEntries";
import { useJournalEditor } from "@/hooks/useJournalEditor";
import { JournalEditorFeedback } from "@/components/journal/JournalEditorFeedback";
import { JournalComposerFields } from "@/components/journal/JournalComposerFields";

interface JournalEntryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (
    entry: Omit<JournalEntry, "id" | "user_id" | "created_at" | "updated_at">
  ) => Promise<JournalSaveResult>;
  editEntry?: JournalEntry | null;
  bookId: string;
  bookTitle?: string;
}

export const JournalEntryDialog = (props: JournalEntryDialogProps) => {
  const { open, editEntry, bookTitle } = props;
  const editor = useJournalEditor({ ...props, kind: "full" });
  const { draft, busy, discardRequested } = editor;
  const id = useId();
  const editorId = `${id}-content`;
  const returnFocus = useRef<HTMLElement | null>(null);
  const contentRef = useRef<RichTextEditorHandle>(null);
  const focusFrame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(focusFrame.current), []);

  return (
    <Dialog open={open} onOpenChange={editor.requestOpenChange}>
      <DialogContent
        size="wide"
        className="journal-composer"
        onOpenAutoFocus={(event) => {
          returnFocus.current = document.activeElement as HTMLElement | null;
          if (!busy && !discardRequested) {
            event.preventDefault();
            focusFrame.current = requestAnimationFrame(() =>
              contentRef.current?.focus()
            );
          }
        }}
        onCloseAutoFocus={(event) => {
          cancelAnimationFrame(focusFrame.current);
          if (returnFocus.current?.isConnected) {
            event.preventDefault();
            returnFocus.current.focus();
          }
        }}
      >
        <DialogHeader>
          <DialogTitle className="font-display">
            {editEntry ? "Edit" : "Add"} Journal Entry
          </DialogTitle>
          <DialogDescription className="journal-book-context">
            {bookTitle || "Keep a note, quote or reflection."}
          </DialogDescription>
        </DialogHeader>
        <form
          noValidate
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void editor.save();
          }}
        >
          <JournalComposerFields
            editor={editor}
            id={id}
            editorId={editorId}
            contentRef={contentRef}
            full
          />
          <JournalEditorFeedback
            {...editor}
            editorId={editorId}
            pageId={`${id}-page`}
            detailsId={`${id}-details`}
          />
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={
                editor.saving ||
                editor.picking ||
                editor.uploadingPhoto ||
                discardRequested
              }
              onClick={() => editor.requestOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              aria-describedby={
                editor.error && !editor.errorField
                  ? `${editorId}-error`
                  : undefined
              }
              disabled={
                busy || discardRequested || !draft.richText.content.trim()
              }
            >
              {editor.saving
                ? "Saving…"
                : `${editEntry ? "Update" : "Add"} Entry`}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
