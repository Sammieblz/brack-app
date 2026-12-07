import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  collectReadingBackup,
  commitReadingImport,
  encryptBackup,
  parseReadingImport,
  previewReadingImport,
  saveExportFile,
  type ParsedReadingImport,
} from "@/services/dataPortability";
import type { ImportCommitResult, ImportPreview } from "@/types";
import { APP_ICONS } from "@/config/iconography";
import { AppIcon } from "@/components/ui/app-icon";
import { useSettingsTask } from "@/contexts/SettingsTaskContext";

interface DataBackupSettingsProps {
  user: { id: string };
}
type Outcome =
  | { kind: "finished"; result: ImportCommitResult }
  | { kind: "uncertain"; message: string };
const actionNames = {
  create: "Add",
  merge: "Merge with library",
  skip: "Skip",
  invalid: "Cannot import",
};
const buttonClass = "min-h-11 h-auto max-w-full whitespace-normal py-3";

const DataBackupSettingsContent = ({ user }: DataBackupSettingsProps) => {
  const id = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const [includeMedia, setIncludeMedia] = useState(true);
  const [encrypt, setEncrypt] = useState(false);
  const [passphrase, setPassphrase] = useState("");
  const [importPassphrase, setImportPassphrase] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [parsedImport, setParsedImport] = useState<ParsedReadingImport | null>(
    null
  );
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [visibleBooks, setVisibleBooks] = useState(10);
  const [operation, setOperation] = useState<
    "export" | "preview" | "import" | null
  >(null);
  const [error, setError] = useState<string | null>(null);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const pending = useRef(false);
  const mounted = useRef(false);
  const working = operation !== null;
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    if (preview) reviewHeading.current?.focus();
  }, [preview]);
  useEffect(() => {
    if (outcome) resultHeading.current?.focus();
  }, [outcome]);
  useSettingsTask({
    dirty: Boolean(selectedFile || passphrase || importPassphrase),
    pending: working,
    leaveDescription: outcome
      ? "Any records already imported will remain in your library. Leaving discards this file selection and review, not saved records. Keep editing to review the import again."
      : "Leaving discards this file selection and backup passphrases. Select the original file again after returning; nothing is imported until you confirm a preview.",
  });

  const begin = (next: NonNullable<typeof operation>) => {
    if (pending.current || !mounted.current) return false;
    pending.current = true;
    setOperation(next);
    setError(null);
    return true;
  };
  const finish = () => {
    if (mounted.current) {
      pending.current = false;
      setOperation(null);
    }
  };
  const clearFile = () => {
    if (pending.current) return;
    setSelectedFile(null);
    setParsedImport(null);
    setPreview(null);
    setOutcome(null);
    setImportPassphrase("");
    setError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
      fileInputRef.current.focus();
    }
  };
  const exportDate = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const handleExport = async (format: "archive" | "csv") => {
    if (
      (format === "archive" && encrypt && passphrase.length < 8) ||
      !begin("export")
    )
      return;
    setExportStatus(null);
    try {
      const backup = await collectReadingBackup(user.id, { includeMedia });
      if (!mounted.current) return;
      const bytes =
        format === "csv"
          ? new TextEncoder().encode(backup.csv)
          : encrypt
          ? await encryptBackup(backup.archive, passphrase)
          : backup.archive;
      if (!mounted.current) return;
      await saveExportFile(
        bytes,
        format === "csv"
          ? `brack-library-${exportDate}.csv`
          : `brack-reading-backup-${exportDate}.${encrypt ? "brack" : "zip"}`,
        format === "csv"
          ? "text/csv"
          : encrypt
          ? "application/octet-stream"
          : "application/zip"
      );
      if (!mounted.current) return;
      setExportStatus(
        "Export prepared. Check your browser downloads or finish saving in the device share sheet."
      );
      setPassphrase("");
    } catch (cause) {
      if (mounted.current)
        setError(
          `Export was not confirmed. ${
            cause instanceof Error ? cause.message : "Try preparing it again."
          }`
        );
    } finally {
      finish();
    }
  };
  const handlePreview = async () => {
    if (!selectedFile || !begin("preview")) return;
    setPreview(null);
    try {
      const parsed =
        parsedImport ??
        (await parseReadingImport(selectedFile, importPassphrase || undefined));
      if (!mounted.current) return;
      const next = await previewReadingImport(user.id, parsed);
      if (!mounted.current) return;
      setParsedImport(parsed);
      setPreview(next);
      setVisibleBooks(10);
    } catch (cause) {
      if (mounted.current) {
        setParsedImport(null);
        setError(
          cause instanceof Error
            ? cause.message
            : "The file could not be read. Check the format and passphrase, then preview again."
        );
      }
    } finally {
      finish();
    }
  };
  // Lists, goals and preferences can be imported independently of books. Related
  // progress/journal/session/item records require a successfully mapped book.
  const related = parsedImport
    ? ([
        ["Lists", parsedImport.payload.book_lists?.length ?? 0],
        ["List entries", parsedImport.payload.book_list_items?.length ?? 0],
        ["Progress logs", parsedImport.payload.progress_logs?.length ?? 0],
        [
          "Reading sessions",
          parsedImport.payload.reading_sessions?.length ?? 0,
        ],
        ["Journal entries", parsedImport.payload.journal_entries?.length ?? 0],
        ["Goals", parsedImport.payload.goals?.length ?? 0],
        ["Preferences", parsedImport.payload.preferences ? 1 : 0],
      ] as const)
    : [];
  const actionable = Boolean(
    preview &&
      parsedImport &&
      (preview.valid > 0 ||
        parsedImport.payload.book_lists?.length ||
        parsedImport.payload.goals?.length ||
        parsedImport.payload.preferences)
  );
  const handleCommit = async () => {
    if (!parsedImport || !preview || !actionable || !begin("import")) return;
    const checked = preview;
    setPreview(null); // Never permit this snapshot to be submitted twice.
    try {
      const result = await commitReadingImport(user.id, parsedImport, checked);
      if (!mounted.current) return;
      setOutcome({ kind: "finished", result });
      if (result.failed === 0) {
        setSelectedFile(null);
        setParsedImport(null);
        setImportPassphrase("");
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
    } catch (cause) {
      if (mounted.current)
        setOutcome({
          kind: "uncertain",
          message:
            cause instanceof Error
              ? cause.message
              : "The import could not finish.",
        });
    } finally {
      finish();
    }
  };

  return (
    <div className="min-w-0 space-y-6" aria-busy={working}>
      <header>
        <p className="mt-2 text-sm text-muted-foreground">
          Bring your reading life into Brack, or keep a copy to take with you.
        </p>
      </header>
      <fieldset disabled={working} className="min-w-0 space-y-6">
        <legend className="sr-only">Reading data backup and import</legend>
        <section aria-labelledby={`${id}-import`} className="min-w-0 space-y-4">
          <div className="border-l-2 border-primary pl-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Your library, together
            </p>
            <h3 id={`${id}-import`} className="mt-1 font-display text-xl">
              Import and merge
            </h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Choose a Brack backup, JSON, CSV or Goodreads export. Review
              additions and merges before saving. Import does not delete your
              current library.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor={`${id}-file`}>Import backup file</Label>
            <input
              id={`${id}-file`}
              ref={fileInputRef}
              type="file"
              className="block min-h-11 w-full min-w-0 max-w-full rounded-md border border-input bg-background p-2 text-sm file:mr-2 file:min-h-11 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:text-secondary-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
              accept=".zip,.brack,.json,.csv,application/zip,application/json,text/csv"
              aria-describedby={`${id}-file-help`}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (pending.current || !file) return; // Canceling a picker does not discard the task.
                setSelectedFile(file);
                setPreview(null);
                setParsedImport(null);
                setOutcome(null);
                setImportPassphrase("");
                setError(null);
              }}
            />
            <p id={`${id}-file-help`} className="text-xs text-muted-foreground">
              File contents and passphrases stay in this open task. After a
              reload, select the original file again.
            </p>
          </div>
          {selectedFile && (
            <div className="grid min-w-0 gap-1 text-sm sm:flex sm:items-center sm:gap-3">
              <p className="min-w-0 flex-1 break-all">
                Selected: <strong>{selectedFile.name}</strong>
              </p>
              <Button
                variant="ghost"
                className={`${buttonClass} justify-self-start`}
                onClick={clearFile}
              >
                Clear selected file
              </Button>
            </div>
          )}
          {selectedFile?.name.toLowerCase().endsWith(".brack") && (
            <div className="space-y-2">
              <Label htmlFor={`${id}-import-passphrase`}>
                Backup passphrase
              </Label>
              <Input
                id={`${id}-import-passphrase`}
                type="password"
                value={importPassphrase}
                autoComplete="off"
                onChange={(event) => {
                  setImportPassphrase(event.target.value);
                  setParsedImport(null);
                  setPreview(null);
                }}
              />
            </div>
          )}
          <Button
            variant="outline"
            className={buttonClass}
            onClick={() => void handlePreview()}
            disabled={!selectedFile || working}
          >
            Preview import
          </Button>
          {preview && (
            <section
              aria-labelledby={`${id}-preview`}
              className="space-y-4 border-y border-border py-5"
            >
              <h3
                id={`${id}-preview`}
                ref={reviewHeading}
                tabIndex={-1}
                className="font-display text-xl focus-visible:outline focus-visible:outline-ring"
              >
                Import preview
              </h3>
              <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                {[
                  [
                    "New books",
                    preview.books.filter((item) => item.action === "create")
                      .length,
                  ],
                  ["Books to merge", preview.mergeable],
                  ["Invalid books", preview.invalid],
                  ["Skipped books", preview.skipped],
                ].map(([label, count]) => (
                  <div key={label}>
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className="mt-1 text-xl font-semibold tabular-nums">
                      {count}
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="text-sm text-muted-foreground">
                Merges keep existing book identity and the furthest reading
                progress. Related records require a matching imported book;
                records without one are skipped.
              </p>
              {related.some(([, count]) => count > 0) && (
                <details className="text-sm">
                  <summary className="min-h-11 cursor-pointer py-3 font-medium">
                    Other data in this file
                  </summary>
                  <dl className="grid grid-cols-2 gap-3 py-2">
                    {related
                      .filter(([, count]) => count > 0)
                      .map(([label, count]) => (
                        <div key={label}>
                          <dt className="text-muted-foreground">{label}</dt>
                          <dd>{count}</dd>
                        </div>
                      ))}
                  </dl>
                  <p className="text-muted-foreground">
                    These are file counts, not validated success totals. Lists,
                    goals and preferences may import without books. Imported
                    preferences can change your settings.
                  </p>
                </details>
              )}
              <ol
                className="divide-y divide-border"
                aria-label="Proposed book changes"
              >
                {preview.books.slice(0, visibleBooks).map((item) => (
                  <li key={item.source_index} className="py-3 text-sm">
                    <p className="text-xs font-medium text-muted-foreground">
                      Row {item.source_index + 1} · {actionNames[item.action]}
                    </p>
                    <p className="mt-1 break-words font-serif text-base">
                      {item.book.title || "Untitled book"}
                    </p>
                    {item.book.author && (
                      <p className="break-words text-muted-foreground">
                        {item.book.author}
                      </p>
                    )}
                    {item.book.isbn && (
                      <p className="mt-1 break-all text-xs text-muted-foreground">
                        ISBN {item.book.isbn}
                      </p>
                    )}
                    {item.warnings.map((warning, index) => (
                      <p key={index} className="mt-1 text-destructive">
                        {warning}
                      </p>
                    ))}
                  </li>
                ))}
              </ol>
              {preview.books.length > visibleBooks && (
                <Button
                  className={buttonClass}
                  variant="outline"
                  onClick={() => setVisibleBooks((count) => count + 10)}
                >
                  Show more books ({preview.books.length - visibleBooks}{" "}
                  remaining)
                </Button>
              )}
              {preview.issues.length > 0 && (
                <details className="text-sm">
                  <summary className="min-h-11 cursor-pointer py-3 font-medium">
                    Review {preview.issues.length} file issues
                  </summary>
                  <ul className="space-y-2">
                    {preview.issues.map((issue, index) => (
                      <li key={index}>
                        {issue.row !== null && `Row ${issue.row}: `}
                        {issue.message}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
              {!actionable && (
                <p role="status" className="text-sm">
                  Nothing in this preview can be imported. Choose a file with
                  valid books, lists, goals or preferences.
                </p>
              )}
              <Button
                className={buttonClass}
                onClick={() => void handleCommit()}
                disabled={!actionable || working}
              >
                {preview.valid > 0
                  ? `Import ${preview.valid} ${
                      preview.valid === 1 ? "book" : "books"
                    }`
                  : "Import reading data"}
              </Button>
            </section>
          )}
          {outcome && (
            <section
              aria-labelledby={`${id}-result`}
              className="space-y-3 border-l-2 border-primary bg-primary/5 p-4"
            >
              <h3
                id={`${id}-result`}
                ref={resultHeading}
                tabIndex={-1}
                className="font-display text-xl focus-visible:outline focus-visible:outline-ring"
              >
                {outcome.kind === "uncertain"
                  ? "Import needs review"
                  : outcome.result.failed > 0
                  ? "Some data needs attention"
                  : "Import finished"}
              </h3>
              {outcome.kind === "finished" ? (
                <>
                  <p className="text-sm">
                    {outcome.result.created}{" "}
                    {outcome.result.created === 1 ? "book" : "books"} added ·{" "}
                    {outcome.result.merged} merged · {outcome.result.skipped}{" "}
                    skipped
                  </p>
                  <p className="text-sm">
                    {outcome.result.failed > 0
                      ? `${outcome.result.failed} record ${
                          outcome.result.failed === 1 ? "issue" : "issues"
                        }. Saved records remain in your library.`
                      : "No import errors reported. Related records without a matching book were skipped."}
                  </p>
                  {outcome.result.errors.length > 0 && (
                    <ul
                      aria-label="Import result issues"
                      className="space-y-2 text-sm"
                    >
                      {outcome.result.errors.map((issue, index) => (
                        <li key={index} className="break-words">
                          <strong>
                            {issue.code
                              .replace(/_import_failed$/, "")
                              .replace(/_/g, " ")}
                            {issue.row !== null ? `, row ${issue.row}` : ""}:
                          </strong>{" "}
                          {issue.message}
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              ) : (
                <p role="alert" className="text-sm">
                  {outcome.message} Some records may already have been saved.
                  Your file is still selected.
                </p>
              )}
              {(outcome.kind === "uncertain" || outcome.result.failed > 0) && (
                <div className="space-y-3">
                  <p className="text-sm">
                    Preview import again before another attempt. Brack will
                    recheck your current library for merges; this does not undo
                    records already saved.
                  </p>
                  {!preview && (
                    <Button
                      className={buttonClass}
                      variant="outline"
                      onClick={() => void handlePreview()}
                    >
                      Review import again
                    </Button>
                  )}
                </div>
              )}
            </section>
          )}
        </section>
        <details className="border-t border-border pt-2">
          <summary className="min-h-11 cursor-pointer py-3 font-display text-xl">
            Keep a backup
          </summary>
          <div className="space-y-4 pb-2 pt-2">
            <p className="text-sm text-muted-foreground">
              A full backup includes reading history, lists, goals and
              preferences. Library CSV contains books only and is not a complete
              backup.
            </p>
            <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2">
              <input
                type="checkbox"
                className="mt-1 h-5 w-5 shrink-0 accent-primary"
                checked={includeMedia}
                onChange={(event) => setIncludeMedia(event.target.checked)}
              />
              <span className="text-sm">
                Include owned journal and progress media
                <span className="mt-1 block text-xs text-muted-foreground">
                  Full backup only. External book cover URLs remain links.
                </span>
              </span>
            </label>
            <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2">
              <input
                type="checkbox"
                className="mt-1 h-5 w-5 shrink-0 accent-primary"
                checked={encrypt}
                onChange={(event) => setEncrypt(event.target.checked)}
              />
              <span className="text-sm">
                Encrypt with a passphrase
                <span className="mt-1 block text-xs text-muted-foreground">
                  Full backup only. Keep this passphrase safe; you will need it
                  to import the .brack file.
                </span>
              </span>
            </label>
            {encrypt && (
              <div className="space-y-2">
                <Label htmlFor={`${id}-export-passphrase`}>
                  Export backup passphrase
                </Label>
                <Input
                  id={`${id}-export-passphrase`}
                  type="password"
                  value={passphrase}
                  minLength={8}
                  autoComplete="new-password"
                  aria-describedby={`${id}-passphrase-help`}
                  onChange={(event) => setPassphrase(event.target.value)}
                />
                <p
                  id={`${id}-passphrase-help`}
                  className="text-xs text-muted-foreground"
                >
                  Use at least 8 characters. This protects your backup,
                  separately from your account password.
                </p>
              </div>
            )}
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              <Button
                className={buttonClass}
                onClick={() => void handleExport("archive")}
                disabled={working || (encrypt && passphrase.length < 8)}
              >
                <AppIcon
                  icon={APP_ICONS.common.download}
                  variant="action"
                  className="mr-2 shrink-0"
                />
                Export full backup
              </Button>
              <Button
                className={buttonClass}
                variant="outline"
                onClick={() => void handleExport("csv")}
              >
                Export library CSV
              </Button>
            </div>
            {exportStatus && (
              <p role="status" className="text-sm">
                {exportStatus}
              </p>
            )}
          </div>
        </details>
      </fieldset>
      {working && (
        <p role="status" className="text-sm text-muted-foreground">
          {operation === "export"
            ? "Preparing your export…"
            : operation === "preview"
            ? "Preparing your import preview…"
            : "Importing your reading data…"}
        </p>
      )}
      {error && (
        <p role="alert" className="break-words text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
};
export const DataBackupSettings = ({ user }: DataBackupSettingsProps) => (
  <DataBackupSettingsContent key={user.id} user={user} />
);
