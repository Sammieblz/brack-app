import { useEffect, useId, useRef } from "react";
import { Dialog } from "@/components/ui/dialog";
import {
  AdaptiveDialogContent as DialogContent,
  AdaptiveDialogHeader as DialogHeader,
  AdaptiveDialogTitle as DialogTitle,
  AdaptiveDialogDescription as DialogDescription,
  AdaptiveDialogFooter,
} from "@/components/ui/adaptive-dialog";
import { Button } from "@/components/ui/button";
import type { RichTextEditorHandle } from "@/components/rich-text/RichTextEditor";
import { useJournalEntries } from "@/hooks/useJournalEntries";
import { useJournalEditor } from "@/hooks/useJournalEditor";
import { useAuth } from "@/hooks/useAuth";
import { JournalEditorFeedback } from "@/components/journal/JournalEditorFeedback";
import { JournalComposerFields } from "@/components/journal/JournalComposerFields";

interface QuickJournalEntryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  bookId: string;
  bookTitle: string;
  readingTimeMinutes?: number;
  queuedPromptCount?: number;
}

export const QuickJournalEntryDialog = (
  props: QuickJournalEntryDialogProps
) => {
  const {
    open,
    bookId,
    bookTitle,
    readingTimeMinutes,
    queuedPromptCount = 0,
  } = props;
  const { user } = useAuth();
  const { addEntry } = useJournalEntries(bookId, user?.id);
  const editor = useJournalEditor({
    ...props,
    onSave: addEntry,
    kind: "quick",
  });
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
          const activeDialog = document.activeElement?.closest(
            '[role="dialog"], [role="alertdialog"]'
          );
          if (
            activeDialog &&
            activeDialog !== event.target &&
            activeDialog.getAttribute("data-state") !== "closed"
          ) {
            event.preventDefault();
            return;
          }
          if (
            returnFocus.current?.isConnected &&
            returnFocus.current !== document.body &&
            returnFocus.current !== document.documentElement &&
            returnFocus.current.getClientRects().length > 0
          ) {
            event.preventDefault();
            returnFocus.current.focus();
          } else {
            const target = [
              ...document.querySelectorAll<HTMLElement>(
                "[data-start-reading-timer], [data-app-scroll-container] h1"
              ),
            ].find((element) => element.getClientRects().length > 0);
            if (target) {
              event.preventDefault();
              if (!target.hasAttribute("tabindex")) target.tabIndex = -1;
              target.focus();
            }
          }
        }}
      >
        <DialogHeader>
          <DialogTitle className="font-display">Add Journal Entry</DialogTitle>
          <DialogDescription className="journal-book-context">
            {bookTitle}{" "}
            {readingTimeMinutes != null && readingTimeMinutes > 0 && (
              <span className="journal-session-confirmation">
                Reading session saved on this device ·{" "}
                {Math.round(readingTimeMinutes)} min read
              </span>
            )}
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
          />
          <p
            role="status"
            aria-atomic="true"
            className={
              queuedPromptCount > 0 ? "journal-session-confirmation" : "sr-only"
            }
          >
            {queuedPromptCount > 0
              ? `${queuedPromptCount} more saved ${
                  queuedPromptCount === 1 ? "session is" : "sessions are"
                } waiting for a journal entry. Your current draft stays here.`
              : ""}
          </p>
          <JournalEditorFeedback
            {...editor}
            editorId={editorId}
            pageId={`${id}-page`}
            detailsId={`${id}-details`}
          />
          <AdaptiveDialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => editor.requestOpenChange(false)}
              disabled={
                editor.saving ||
                editor.picking ||
                editor.uploadingPhoto ||
                discardRequested
              }
            >
              Skip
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
              {editor.saving ? "Saving…" : "Save Entry"}
            </Button>
          </AdaptiveDialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
