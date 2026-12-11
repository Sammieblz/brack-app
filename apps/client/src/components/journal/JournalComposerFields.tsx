import type { RefObject } from "react";
import { Camera, MediaImage, Xmark } from "iconoir-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  RichTextEditor,
  type RichTextEditorHandle,
} from "@/components/rich-text/RichTextEditor";
import type { useJournalEditor } from "@/hooks/useJournalEditor";
import "./journal-composer.css";

type JournalEditorModel = ReturnType<typeof useJournalEditor>;
interface Props {
  editor: JournalEditorModel;
  id: string;
  editorId: string;
  contentRef: RefObject<RichTextEditorHandle>;
  full?: boolean;
}

/** Presentation only. Drafts, media, validation and writes stay in useJournalEditor. */
export function JournalComposerFields({
  editor,
  id,
  editorId,
  contentRef,
  full = false,
}: Props) {
  const { draft, setField, busy, discardRequested } = editor;
  return (
    <fieldset
      disabled={busy || discardRequested}
      className="journal-composer-fields"
    >
      <legend className="sr-only">Journal entry</legend>
      <details className="journal-entry-types">
        <summary>
          Type ·{" "}
          {draft.entryType === "quote"
            ? "Quote"
            : draft.entryType === "reflection"
            ? "Reflection"
            : "Note"}
        </summary>
        <fieldset>
          <legend>Entry Type</legend>
          <div className="journal-entry-type-options">
            {(
              [
                { value: "note", label: "Note" },
                { value: "quote", label: "Quote" },
                { value: "reflection", label: "Reflection" },
              ] as const
            ).map(({ value, label }) => (
              <label key={value} className="journal-entry-type">
                <input
                  type="radio"
                  name={`${id}-type`}
                  value={value}
                  checked={draft.entryType === value}
                  onChange={() => setField("entryType", value)}
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </details>
      <div className="journal-writing-field">
        <Label id={`${id}-content-label`} htmlFor={editorId}>
          {draft.entryType === "quote"
            ? "Quote"
            : draft.entryType === "reflection"
            ? "Reflection"
            : "Note"}{" "}
          *
        </Label>
        <RichTextEditor
          ref={contentRef}
          id={editorId}
          labelledBy={`${id}-content-label`}
          disabled={busy || discardRequested}
          aria-required="true"
          aria-invalid={editor.errorField === "content"}
          aria-describedby={
            editor.errorField === "content" ? `${editorId}-error` : undefined
          }
          value={draft.richText}
          onChange={(value) => setField("richText", value)}
          presentation="journal"
          placeholder="Start writing…"
          minHeightClassName="min-h-0"
        />
      </div>
      <details id={`${id}-details`} className="journal-entry-details">
        <summary>
          Details &amp; photo
          {draft.photoPreview && (
            <span className="journal-attachment-status">Photo attached</span>
          )}
        </summary>
        <div className="journal-entry-metadata">
          <div className="space-y-2">
            <Label id={`${id}-title-label`} htmlFor={`${id}-title`}>
              Title (Optional)
            </Label>
            <Input
              id={`${id}-title`}
              aria-labelledby={`${id}-title-label`}
              placeholder="Give your entry a title"
              value={draft.title}
              onChange={(event) => setField("title", event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label id={`${id}-page-label`} htmlFor={`${id}-page`}>
              Page Reference (Optional)
            </Label>
            <Input
              id={`${id}-page`}
              aria-labelledby={`${id}-page-label`}
              aria-invalid={editor.errorField === "pageReference"}
              aria-describedby={
                editor.errorField === "pageReference"
                  ? `${editorId}-error`
                  : undefined
              }
              type="number"
              inputMode="numeric"
              min="1"
              step="1"
              placeholder="Page number"
              value={draft.pageReference}
              onChange={(event) =>
                setField("pageReference", event.target.value)
              }
            />
          </div>
          {full && (
            <div className="space-y-2">
              <Label id={`${id}-tags-label`} htmlFor={`${id}-tags`}>
                Tags (Optional)
              </Label>
              <div className="journal-tag-input">
                <Input
                  id={`${id}-tags`}
                  aria-labelledby={`${id}-tags-label`}
                  placeholder="Add a tag"
                  value={draft.tagInput}
                  onChange={(event) => setField("tagInput", event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      editor.addTag();
                    }
                  }}
                />
                <Button type="button" variant="outline" onClick={editor.addTag}>
                  Add
                </Button>
              </div>
              {draft.tags.length > 0 && (
                <ul className="journal-tags" aria-label="Entry tags">
                  {draft.tags.map((tag) => (
                    <li key={tag}>
                      <span>{tag}</span>
                      <button
                        type="button"
                        aria-label={`Remove tag ${tag}`}
                        onClick={() => editor.removeTag(tag)}
                      >
                        <Xmark aria-hidden="true" className="size-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          <div className="space-y-2">
            <p className="text-sm font-medium">Photo (Optional)</p>
            {draft.photoPreview && (
              <figure className="journal-photo-preview">
                <img
                  src={draft.photoPreview}
                  alt="Journal attachment preview"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={editor.removePhoto}
                >
                  <Xmark aria-hidden="true" className="size-4" />
                  Remove photo
                </Button>
              </figure>
            )}
            <div
              role="group"
              aria-label="Photo"
              aria-describedby={
                editor.errorField === "photo" ? `${editorId}-error` : undefined
              }
              className="journal-photo-actions"
            >
              <Button
                type="button"
                variant="outline"
                onClick={() => void editor.pickPhoto("prompt")}
              >
                <Camera aria-hidden="true" className="size-4" />
                Quick Add
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => void editor.pickPhoto("photos")}
              >
                <MediaImage aria-hidden="true" className="size-4" />
                {draft.photoPreview ? "Replace Photo" : "Choose Photo"}
              </Button>
            </div>
          </div>
        </div>
      </details>
    </fieldset>
  );
}
