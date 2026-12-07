import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Camera, Search, EditPencil } from "iconoir-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BarcodeScannerFlow } from "@/components/BarcodeScannerFlow";
import { BookSearch } from "@/components/BookSearch";
import { MobileLayout } from "@/components/MobileLayout";
import { MobileHeader } from "@/components/MobileHeader";
import { AppBackButton } from "@/components/AppBackButton";
import { useUIEnvironmentValue } from "@/hooks/useUIEnvironment";
import { useAuth } from "@/hooks/useAuth";
import { useBooks } from "@/hooks/useBooks";
import { useAppBackGuard } from "@/hooks/useAppBackGuard";
import { useConfirmDialog } from "@/contexts/ConfirmDialogContext";
import { isBookAlreadyExistsError } from "@/services/api";
import { bookOperations } from "@/utils/offlineOperation";
import { createLocalId } from "@/services/local";
import { findExistingLibraryBook } from "@/utils/bookIdentity";
import { GENRES } from "@/constants";
import type { GoogleBookResult } from "@/types/googleBooks";
import { toast } from "sonner";
import { blankAcquisitionDraft, buildAcquisitionBook, draftFromCatalog, hasAcquisitionDraft,
  readAcquisitionEnvelope, writeAcquisitionEnvelope, removeAcquisitionEnvelope,
  type AcquisitionDraft, type AcquisitionEnvelope, type AcquisitionField, type AcquisitionMethod } from "@/lib/bookAcquisition";
import "@/components/acquisition/catalog-search.css";
import "@/components/acquisition/manual-entry.css";

function AcquisitionFrame({ children }: { children: ReactNode }) {
  const compact = useUIEnvironmentValue(environment => environment.windowClass !== "expanded");
  return <MobileLayout>{compact && <MobileHeader title="Add Book" back={{ label: "Back", ariaLabel: "Go back", fallbackPath: "/my-books" }} />}
    <div className="app-page-form">{!compact && <AppBackButton label="Back" ariaLabel="Go back" fallbackPath="/my-books" showLabel variant="outline" className="mb-4" />}
      <section className="acquisition-page"><header className="acquisition-page__heading"><h2>Add a book</h2></header>{children}</section>
    </div></MobileLayout>;
}
export default function AddBook() {
  const { user, loading } = useAuth();
  if (loading || !user) return <AcquisitionFrame><p role="status">{loading ? "Loading your book entry..." : "Sign in to add a book."}</p>{!loading && <Link to="/auth">Sign in</Link>}</AcquisitionFrame>;
  return <OwnedBookEntry key={user.id} owner={user.id} />;
}
function OwnedBookEntry({ owner }: { owner: string }) {
  const [initial] = useState(() => readAcquisitionEnvelope(owner));
  const [params] = useSearchParams(); const location = useLocation(); const navigate = useNavigate(); const confirm = useConfirmDialog();
  const { books } = useBooks(owner);
  const ownedBooks = books.filter(book => book.user_id === owner && !book.deleted_at);
  const isbnSource = params.get("isbn") || "";
  const searchSource = params.get("search") || params.get("query") || "";
  const manualSource = params.get("method") === "manual";
  const scanned = (location.state as { scannedBook?: GoogleBookResult } | null)?.scannedBook;
  const textSource = (location.state as { recognizedBook?: { owner?: unknown; title?: unknown; author?: unknown } } | null)?.recognizedBook;
  const recognized = textSource?.owner === owner && typeof textSource.title === "string" && typeof textSource.author === "string"
    ? { ...blankAcquisitionDraft(), title: textSource.title, author: textSource.author } : null;
  const sourceKey = `${isbnSource}:${JSON.stringify(scanned)}:${JSON.stringify(recognized)}`;
  const hasSource = Boolean(isbnSource || scanned || recognized);
  const [envelope, setEnvelope] = useState<AcquisitionEnvelope>(() => {
    const saved = initial.value;
    if (saved) return { ...saved, method: saved.attempt || manualSource ? "manual" : searchSource || params.get("method") === "search" ? "search" : saved.method === "scan" ? "manual" : saved.method };
    const draft = scanned ? draftFromCatalog(scanned) : recognized ?? { ...blankAcquisitionDraft(), isbn: isbnSource };
    return { version: 1, owner, id: createLocalId(), draft, method: scanned || recognized || isbnSource || manualSource ? "manual" : "search", attempt: null };
  });
  const [warning, setWarning] = useState(initial.warning);
  const [errors, setErrors] = useState<Partial<Record<AcquisitionField, string>>>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [duplicate, setDuplicate] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [editionOpen, setEditionOpen] = useState(false);
  const [coverOpen, setCoverOpen] = useState(false);
  const [incoming, setIncoming] = useState(Boolean(initial.value && (scanned || recognized || (isbnSource && initial.value.draft.isbn !== isbnSource))));
  const touched = useRef(Boolean(initial.value));
  const canPersist = useRef(!initial.warning); const completed = useRef(false); const epoch = useRef(0); const lock = useRef(false); const reviewLock = useRef(false);
  const form = useRef<HTMLFormElement>(null); const current = useRef(envelope); current.current = envelope;
  const route = useRef(location.key); route.current = location.key;
  const lastSource = useRef(sourceKey);
  useLayoutEffect(() => { const generation = ++epoch.current; return () => { epoch.current = generation + 1; }; }, []);
  const dirty = Boolean(hasAcquisitionDraft(envelope.draft) || envelope.attempt);
  useEffect(() => {
    if (canPersist.current && !completed.current && (touched.current || hasAcquisitionDraft(envelope.draft) || envelope.attempt)) setWarning(writeAcquisitionEnvelope(envelope));
  }, [envelope]);
  useEffect(() => {
    if (sourceKey !== lastSource.current && hasSource) setIncoming(true);
    lastSource.current = sourceKey;
  }, [sourceKey, hasSource]);
  useAppBackGuard(dirty || pending, () => {
    if (lock.current) return false;
    return confirm({ title: "Leave book entry?", description: warning ? "This draft could not be kept on this device. Leaving may lose it." : "Your draft stays on this device so you can return to it.", confirmText: "Leave", cancelText: "Keep editing" });
  });
  const replace = (value: AcquisitionEnvelope) => { current.current = value; setEnvelope(value); };
  const change = (field: AcquisitionField, value: string) => {
    if (lock.current || current.current.attempt) return;
    touched.current = true;
    setEnvelope(previous => ({ ...previous, draft: { ...previous.draft, [field]: value } }));
    setErrors(previous => ({ ...previous, [field]: undefined })); setSaveError(null); setDuplicate(null);
  };
  const reviewDraft = async (draft: AcquisitionDraft, source: 'edition' | 'cover' = 'edition') => {
    if (lock.current || reviewLock.current || current.current.attempt) return;
    reviewLock.current = true;
    const generation = epoch.current; const fromRoute = route.current;
    try {
      if (hasAcquisitionDraft(current.current.draft) && JSON.stringify(current.current.draft) !== JSON.stringify(draft)) {
        const accepted = await confirm({ title: source === 'cover' ? 'Use this cover text?' : "Replace these draft details?", description: source === 'cover' ? 'These unverified title and author details will replace the current draft.' : "The selected edition will replace the details in this draft.", confirmText: source === 'cover' ? 'Use cover text' : "Use this edition", cancelText: "Keep my draft" });
        if (!accepted || epoch.current !== generation || route.current !== fromRoute) return;
      }
      replace({ ...current.current, id: createLocalId(), draft, method: "manual", attempt: null });
      setErrors({}); setSaveError(null); setDuplicate(null); setIncoming(false);
    } finally { reviewLock.current = false; }
  };
  const review = (book: GoogleBookResult) => reviewDraft(draftFromCatalog(book));
  const discard = async () => {
    if (lock.current || reviewLock.current) return;
    const generation = epoch.current; const fromRoute = route.current;
    const accepted = await confirm({ title: envelope.attempt ? "Close this incomplete save?" : "Discard this book draft?", description: envelope.attempt ? "A book may already be saved. Closing the draft does not delete any saved book. Check your Library before adding it again." : "This removes the draft from this device. Saved books are unchanged.", confirmText: "Discard draft", cancelText: "Keep draft", variant: "destructive" });
    if (!accepted || generation !== epoch.current || route.current !== fromRoute) return;
    if (!removeAcquisitionEnvelope(owner)) { setWarning("This draft could not be removed from this device. Try again."); return; }
    canPersist.current = true; touched.current = false; setWarning(null); setErrors({}); setSaveError(null); setDuplicate(null); setIncoming(false);
    replace({ version: 1, owner, id: createLocalId(), draft: blankAcquisitionDraft(), method: "manual", attempt: null });
  };
  const showErrors = (next: Partial<Record<AcquisitionField, string>>) => {
    setErrors(next);
    if (next.chapters || next.series_name || next.series_position || next.series_total || next.genre || next.description) setEditionOpen(true);
    if (next.cover_url) setCoverOpen(true);
    const generation = epoch.current;
    requestAnimationFrame(() => { if (generation === epoch.current) form.current?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus(); });
  };
  const save = async (draft: AcquisitionDraft, quick = false) => {
    if (lock.current || reviewLock.current) return;
    const previous = current.current;
    const built = buildAcquisitionBook(draft, owner, previous.id);
    if (Object.keys(built.errors).length) {
      replace({ ...previous, draft, method: "manual" }); showErrors(built.errors);
      if (quick) throw new Error("Review this edition's details before saving.");
      return;
    }
    const known = findExistingLibraryBook({ title: String(built.data.title), author: built.data.author as string | null, isbn: built.data.isbn as string | null }, ownedBooks);
    if (known && !previous.attempt) { setDuplicate(known.id); setSaveError(null); return; }
    lock.current = true; setPending(true); setSaveError(null); setErrors({}); setDuplicate(null);
    const generation = epoch.current; const active = () => generation === epoch.current;
    const attempt = previous.attempt ?? built.data;
    const savingEnvelope = { ...previous, draft, attempt };
    replace(savingEnvelope);
    if (canPersist.current) setWarning(writeAcquisitionEnvelope(savingEnvelope));
    try {
      const book = await bookOperations.create(attempt, { expectedUserId: owner, isCurrent: active, recovering: Boolean(previous.attempt) });
      if (!active()) return;
      completed.current = true;
      const removed = removeAcquisitionEnvelope(owner);
      toast.success(`${book.title} added to your library`, { description: removed ? "Saved on this device. It will sync automatically." : "Saved on this device. The old draft could not be cleared; check Library before adding again." });
      navigate("/my-books", { state: { highlightBookId: book.id } });
    } catch (reason) {
      if (!active()) return;
      const code = (reason as { code?: string } | null)?.code;
      const uncertain = code === "book_create_uncertain" || (Boolean(previous.attempt) && code !== "book_not_saved" && code !== "book_unavailable" && !isBookAlreadyExistsError(reason));
      if (!uncertain) replace({ ...savingEnvelope, attempt: null });
      else replace({ ...savingEnvelope, method: "manual" });
      if (isBookAlreadyExistsError(reason)) {
        setDuplicate(reason.bookId || null); setSaveError(reason.bookId ? null : "This book is already in your Library. Check your saved books before adding it again.");
        return;
      } else {
        const message = reason instanceof Error ? reason.message : "This book could not be saved. Your draft is still here.";
        if (!quick || uncertain) setSaveError(message);
      }
      if (quick && !uncertain) throw reason;
    } finally { if (active()) { lock.current = false; setPending(false); } }
  };
  const quickSave = async (book: GoogleBookResult) => {
    if (lock.current || reviewLock.current || current.current.attempt) return;
    const draft = draftFromCatalog(book);
    if (hasAcquisitionDraft(current.current.draft) && JSON.stringify(current.current.draft) !== JSON.stringify(draft)) {
      reviewLock.current = true;
      const generation = epoch.current; const fromRoute = route.current;
      let accepted = false;
      try { accepted = await confirm({ title: "Replace this draft and add the edition?", description: "Your current draft details will be replaced by this edition before saving.", confirmText: "Use edition and add", cancelText: "Keep my draft" }); }
      finally { reviewLock.current = false; }
      if (!accepted || generation !== epoch.current || route.current !== fromRoute) return;
    }
    await save(draft, true);
  };
  const submit = (event: FormEvent) => { event.preventDefault(); void save(current.current.draft); };
  const draft = envelope.draft; const frozen = Boolean(envelope.attempt);
  const field = (name: AcquisitionField, label: string, options: { numeric?: boolean; half?: boolean; required?: boolean } = {}) => <div className="acquisition-field">
    <label htmlFor={`acquisition-${name}`}>{label}</label>
    <input id={`acquisition-${name}`} value={draft[name]} required={options.required} aria-required={options.required || undefined}
      inputMode={options.numeric ? options.half ? "decimal" : "numeric" : undefined} aria-invalid={Boolean(errors[name])}
      aria-describedby={errors[name] ? `acquisition-${name}-error` : undefined} onChange={event => change(name, event.target.value)} />
    {errors[name] && <p id={`acquisition-${name}-error`} className="acquisition-error">{errors[name]}</p>}
  </div>;
  return <AcquisitionFrame>
    {warning && <p role="status" className="acquisition-error">{warning}</p>}
    {!warning && dirty && <p className="catalog-search__note">Draft kept on this device for your account.</p>}
    {incoming && !frozen && <div className="acquisition-notice"><p>New book details are available. Your current draft is kept until you choose to use them.</p>
      <button type="button" className="catalog-button" disabled={pending} onClick={() => {
        if (scanned) void review(scanned);
        else if (recognized) void reviewDraft(recognized, 'cover');
        else { change("isbn", isbnSource); setEnvelope(previous => ({ ...previous, method: "manual" })); setIncoming(false); }
      }}>Use incoming details</button><button type="button" className="catalog-button" onClick={() => setIncoming(false)}>Keep my draft</button></div>}
    {saveError && <p role="alert" className="acquisition-error" id="acquisition-save-error">{saveError}</p>}
    {duplicate && <div className="acquisition-notice"><p>Already in your Library.</p><button type="button" className="catalog-button" disabled={pending} onClick={() => navigate(`/book/${duplicate}`)}>View book</button></div>}
    {frozen && !pending && <p role="status" className="acquisition-notice">An earlier save needs checking. Retry the original details to verify the saved book before editing further.</p>}
    <fieldset disabled={pending || frozen} className="acquisition-fields">
      <Tabs value={envelope.method} onValueChange={method => { if (!lock.current && !current.current.attempt) setEnvelope(previous => ({ ...previous, method: method as AcquisitionMethod })); }}>
        <TabsList className="acquisition-methods w-full grid grid-cols-3 mb-6">
          <TabsTrigger value="search"><Search aria-hidden="true" className="size-4" />Search</TabsTrigger>
          <TabsTrigger value="manual"><EditPencil aria-hidden="true" className="size-4" />Manual</TabsTrigger>
          <TabsTrigger value="scan"><Camera aria-hidden="true" className="size-4" />Scan</TabsTrigger>
        </TabsList>
        <TabsContent value="search" forceMount hidden={envelope.method !== "search"}>
          <BookSearch onSelectBook={book => void review(book)} onQuickAdd={quickSave} initialQuery={searchSource}
            existingBooks={ownedBooks} onViewExisting={book => navigate(`/book/${book.id}`)} />
        </TabsContent>
        <TabsContent value="manual">
          <form id="add-book-form" ref={form} noValidate onSubmit={submit} aria-label="New book details" className="acquisition-form">
            <section className="acquisition-group"><h3>Book essentials</h3><p className="catalog-search__note">Only the title is required. Leave unknown details blank.</p>
              {field("title", "Title", { required: true })}{field("author", "Author")}
              <div className="acquisition-field"><label htmlFor="acquisition-isbn">ISBN</label><div className="acquisition-isbn">
                <input id="acquisition-isbn" value={draft.isbn} aria-invalid={Boolean(errors.isbn)} aria-describedby={errors.isbn ? "acquisition-isbn-error" : undefined} onChange={event => change("isbn", event.target.value)} />
                <button type="button" className="catalog-button" aria-label="Scan ISBN" onClick={() => setEnvelope(previous => ({ ...previous, method: "scan" }))}><Camera aria-hidden="true" /></button></div>
                {errors.isbn && <p id="acquisition-isbn-error" className="acquisition-error">{errors.isbn}</p>}</div>
              {field("pages", "Page Count", { numeric: true })}
            </section>
            <details className="acquisition-details" open={editionOpen} onToggle={event => setEditionOpen(event.currentTarget.open)}><summary>Edition and series <span>Optional</span></summary><div className="acquisition-group">
              <div className="acquisition-field"><label htmlFor="acquisition-genre">Genre</label><select id="acquisition-genre" value={draft.genre} onChange={event => change("genre", event.target.value)}><option value="">No genre</option>{draft.genre && !(GENRES as readonly string[]).includes(draft.genre) && <option>{draft.genre}</option>}{GENRES.map(genre => <option key={genre}>{genre}</option>)}</select></div>
              {field("chapters", "Chapter Count", { numeric: true })}{field("series_name", "Series")}
              <div className="acquisition-row">{field("series_position", "Book #", { numeric: true, half: true })}{field("series_total", "Series Total", { numeric: true })}</div>
              <div className="acquisition-field"><label htmlFor="acquisition-description">Description</label><textarea id="acquisition-description" value={draft.description} onChange={event => change("description", event.target.value)} rows={5} /></div>
            </div></details>
            <details className="acquisition-details" open={coverOpen} onToggle={event => setCoverOpen(event.currentTarget.open)}><summary>Cover image <span>Optional</span></summary><div className="acquisition-group">
              {draft.cover_url && <img src={draft.cover_url} alt="Selected cover preview" className="acquisition-cover" />}{field("cover_url", "Cover image URL")}
              {draft.cover_url && <button type="button" className="catalog-button" onClick={() => change("cover_url", "")}>Remove cover</button>}
            </div></details>
          </form>
        </TabsContent>
        <TabsContent value="scan"><h3 className="font-display text-xl">Scan ISBN barcode</h3><p className="catalog-search__note">Find the exact edition, review it, then choose whether to add it.</p>
          <BarcodeScannerFlow onManualEntry={isbn => { if (isbn) change("isbn", isbn); setEnvelope(previous => ({ ...previous, method: "manual" })); }}
            onEditDetails={match => void review(match.book)} onViewBook={id => navigate(`/book/${id}`)} onGoToLibrary={() => navigate("/my-books")} />
        </TabsContent>
      </Tabs>
    </fieldset>
    {(envelope.method === "manual" || frozen) && <div className="acquisition-actions">
      <button type="submit" form="add-book-form" className="catalog-button catalog-button--primary" disabled={pending} aria-describedby={saveError ? "acquisition-save-error" : undefined}>{pending ? "Saving book..." : frozen ? "Retry save" : "Save Book"}</button>
      <button type="button" className="catalog-button" disabled={pending} onClick={() => void discard()}>Discard draft</button>
      <p role="status" className="catalog-search__note">{pending ? "Saving this book on your device..." : "Books save on this device first. Reading progress starts at page zero."}</p>
    </div>}
    {envelope.method !== "manual" && !frozen && (dirty || warning) && <button type="button" className="catalog-button" disabled={pending} onClick={() => void discard()}>Discard draft</button>}
  </AcquisitionFrame>;
}
