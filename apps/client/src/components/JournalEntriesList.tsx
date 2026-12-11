import { useState, useEffect, useId, useRef } from "react";
import { ReadingRecordTarget } from "./ReadingRecordTarget";
import { Button } from "@/components/ui/button";
import { Plus } from "iconoir-react";
import { JournalEntryCard } from "./JournalEntryCard";
import { JournalEntryDialog } from "./JournalEntryDialog";
import { JournalDeleteDialog } from "./journal/JournalDeleteDialog";
import {
  useJournalEntries,
  type JournalEntry,
} from "@/hooks/useJournalEntries";
import {
  LoadingError,
  LoadingRegion,
} from "@/components/loading/LoadingRegion";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/useAuth";
import { Input } from "@/components/ui/input";
import "./journal/journal-notebook.css";

interface JournalEntriesListProps {
  bookId: string;
  bookTitle?: string;
  targetEntryId?: string | null;
}
export function JournalEntriesList(props: JournalEntriesListProps) {
  const { user, loading } = useAuth();
  if (loading) return <p role="status">Loading your notebook…</p>;
  if (!user) return <p>Sign in to view your notebook.</p>;
  return (
    <JournalNotebook
      key={`${user.id}:${props.bookId}`}
      {...props}
      userId={user.id}
    />
  );
}
function JournalNotebook({
  bookId,
  bookTitle,
  targetEntryId,
  userId,
}: JournalEntriesListProps & { userId: string }) {
  const {
    entries,
    loading,
    refreshing,
    hasLoaded,
    error,
    refetchEntries,
    addEntry,
    updateEntry,
    deleteEntry,
  } = useJournalEntries(bookId, userId, targetEntryId);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<JournalEntry | null>(null);
  const [deletingEntry, setDeletingEntry] = useState<JournalEntry | null>(null);
  const [filterType, setFilterType] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [notice, setNotice] = useState("");
  const [confirmedDeletions, setConfirmedDeletions] = useState<Set<string>>(
    () => new Set()
  );
  const id = useId();
  const addButton = useRef<HTMLButtonElement>(null);
  const rowNodes = useRef(new Map<string, HTMLElement>());
  const returnPlan = useRef<{
    invoker: HTMLElement;
    candidates: string[];
  } | null>(null);
  const focusFrame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(focusFrame.current), []);
  useEffect(() => {
    setDeletingEntry(null);
    if (targetEntryId) {
      setFilterType("all");
      setSearchQuery("");
    }
  }, [targetEntryId]);
  const handleEdit = (entry: JournalEntry) => {
    setEditingEntry(entry);
    setDialogOpen(true);
  };
  const handleSave = (
    entry: Omit<JournalEntry, "id" | "user_id" | "created_at" | "updated_at">
  ) => (editingEntry ? updateEntry(editingEntry.id, entry) : addEntry(entry));
  const query = searchQuery.trim().toLocaleLowerCase();
  const filteredEntries = entries
    .filter(
      (entry) =>
        (filterType === "all" || entry.entry_type === filterType) &&
        (!query ||
          [entry.content, entry.title, ...(entry.tags ?? [])].some((value) =>
            value?.toLocaleLowerCase().includes(query)
          ))
    )
    .sort(
      (a, b) =>
        (Date.parse(b.created_at) || 0) - (Date.parse(a.created_at) || 0)
    );
  const filtered = Boolean(searchQuery || filterType !== "all");
  const clearFilters = () => {
    setFilterType("all");
    setSearchQuery("");
  };
  const openNew = (button: HTMLButtonElement) => {
    cancelAnimationFrame(focusFrame.current);
    button.focus();
    setEditingEntry(null);
    setDialogOpen(true);
  };
  const requestDeletion = (entry: JournalEntry, invoker: HTMLElement) => {
    cancelAnimationFrame(focusFrame.current);
    const index = filteredEntries.findIndex((row) => row.id === entry.id);
    returnPlan.current = {
      invoker,
      candidates: [
        ...filteredEntries.slice(index + 1),
        ...filteredEntries.slice(0, index).reverse(),
      ].map((row) => row.id),
    };
    setNotice("");
    setDeletingEntry(entry);
  };
  const restoreDeletionFocus = (deleted: boolean) => {
    const plan = returnPlan.current;
    focusFrame.current = requestAnimationFrame(() => {
      const target =
        !deleted && plan?.invoker.isConnected
          ? plan.invoker
          : plan?.candidates
              .map((key) => rowNodes.current.get(key))
              .find((node) => node?.isConnected) ?? addButton.current;
      if (target?.isConnected) {
        // A permanent tabindex on an article lets Safari focus the whole
        // container between touchend and click, moving its tapped action.
        // Make the return destination focusable only for this restoration.
        if (target.hasAttribute("data-journal-entry")) target.tabIndex = -1;
        target.focus();
        target.scrollIntoView({ block: "nearest", behavior: "instant" });
      }
    });
  };
  return (
    <section className="book-notebook" aria-labelledby={`${id}-title`}>
      <header className="notebook-heading">
        <div>
          <h2 id={`${id}-title`}>Notebook</h2>
          {hasLoaded && entries.length > 0 && (
            <p className="notebook-count" role="status">
              {filtered
                ? `${filteredEntries.length} of ${entries.length}`
                : entries.length}{" "}
              {entries.length === 1 && !filtered ? "entry" : "entries"}
            </p>
          )}
        </div>
        <Button
          ref={addButton}
          onClick={(event) => openNew(event.currentTarget)}
        >
          <Plus aria-hidden="true" />
          Add Entry
        </Button>
      </header>
      <details className="notebook-tools">
        <summary>Search &amp; filter{filtered ? " · Active" : ""}</summary>
        <div className="notebook-tool-fields">
          <div>
            <label htmlFor={`${id}-search`}>Search entries</label>
            <Input
              id={`${id}-search`}
              type="search"
              placeholder="Search entries..."
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />
          </div>
          <div>
            <label htmlFor={`${id}-type`}>Entry type</label>
            <select
              id={`${id}-type`}
              aria-label="Entry type filter"
              value={filterType}
              onChange={(event) => setFilterType(event.target.value)}
            >
              <option value="all">All entries</option>
              <option value="note">Notes</option>
              <option value="quote">Quotes</option>
              <option value="reflection">Reflections</option>
            </select>
          </div>
          <div className="notebook-tool-actions">
            {filtered && filteredEntries.length > 0 && (
              <Button variant="outline" onClick={clearFilters}>
                Clear search and filters
              </Button>
            )}
            <Button
              variant="ghost"
              disabled={loading || refreshing}
              onClick={() => void refetchEntries()}
            >
              Refresh notebook
            </Button>
          </div>
        </div>
      </details>
      <p
        role="status"
        aria-atomic="true"
        className={notice ? "notebook-notice" : "sr-only"}
      >
        {notice}
      </p>
      <LoadingRegion
        loading={loading}
        refreshing={refreshing}
        label="Loading journal entries"
      >
        {error && (
          <LoadingError
            message={
              hasLoaded
                ? "Couldn't refresh this notebook. Showing available entries."
                : "Journal entries could not be loaded."
            }
            onRetry={() => void refetchEntries()}
          />
        )}
        {targetEntryId &&
          !confirmedDeletions.has(targetEntryId) &&
          !loading &&
          !entries.some((entry) => entry.id === targetEntryId) && (
            <p role="status">
              This entry is not in the loaded records. Refresh or check your
              connection before adding another.
            </p>
          )}
        {loading ? (
          <div data-loading-contract="journal-entries" aria-hidden="true">
            {[0, 1].map((index) => (
              <div key={index} className="notebook-loading-entry">
                <Skeleton className="h-5 w-24" />
                <Skeleton className="h-7 w-1/2" />
                <Skeleton className="h-20 w-full" />
              </div>
            ))}
          </div>
        ) : error && !hasLoaded ? null : filteredEntries.length === 0 ? (
          <div className="notebook-empty">
            <h3>
              {filtered
                ? "No matching journal entries"
                : "No journal entries yet"}
            </h3>
            <p>
              {filtered
                ? "Try another search or entry type."
                : "Save a passage, a question, or a thought from this book."}
            </p>
            {filtered ? (
              <Button variant="outline" onClick={clearFilters}>
                Clear search and filters
              </Button>
            ) : (
              <Button onClick={(event) => openNew(event.currentTarget)}>
                <Plus aria-hidden="true" />
                Add Your First Entry
              </Button>
            )}
          </div>
        ) : (
          <>
            <div>
              {filteredEntries.map((entry) => (
                <ReadingRecordTarget
                  key={entry.id}
                  target={targetEntryId === entry.id}
                  owner={`${userId}:${bookId}:${entry.id}`}
                >
                  <JournalEntryCard
                    entry={entry}
                    onEdit={handleEdit}
                    onDelete={requestDeletion}
                    register={(node) => {
                      if (node) rowNodes.current.set(entry.id, node);
                      else rowNodes.current.delete(entry.id);
                    }}
                  />
                </ReadingRecordTarget>
              ))}
            </div>
          </>
        )}
      </LoadingRegion>
      <JournalEntryDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setEditingEntry(null);
        }}
        onSave={handleSave}
        editEntry={editingEntry}
        bookId={bookId}
        bookTitle={bookTitle}
      />
      {deletingEntry && (
        <JournalDeleteDialog
          key={deletingEntry.id}
          entry={deletingEntry}
          bookTitle={bookTitle}
          onDelete={deleteEntry}
          onClose={(deleted) => {
            setDeletingEntry(null);
            if (deleted) {
              setConfirmedDeletions(
                (previous) => new Set([...previous, deletingEntry.id])
              );
              setNotice(
                "Entry deleted on this device. It will sync when available."
              );
            }
          }}
          returnFocus={restoreDeletionFocus}
        />
      )}
    </section>
  );
}
