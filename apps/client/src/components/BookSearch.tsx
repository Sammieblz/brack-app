import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Book as BookIcon, Search } from "iconoir-react";
import { searchBooks } from "@/services/api";
import type { Book } from "@/types";
import type { GoogleBookResult } from "@/types/googleBooks";
import { findExistingLibraryBook } from "@/utils/bookIdentity";
import { BrackLoader } from "@/components/animations/LogoSpinner";
import "./acquisition/catalog-search.css";

interface BookSearchProps {
  onSelectBook: (book: GoogleBookResult) => void;
  onQuickAdd?: (book: GoogleBookResult) => Promise<void>;
  initialQuery?: string;
  existingBooks?: Book[];
  onViewExisting?: (book: Book) => void;
}
function searchFailure(error: unknown): string {
  const value = error as { status?: number; statusCode?: number; context?: { status?: number }; message?: string } | null;
  const status = value?.status ?? value?.statusCode ?? value?.context?.status;
  const message = value?.message ?? "";
  if (status === 429 || /rate.limit|too many|429/i.test(message)) return "The catalog is busy. Wait a moment, then try again.";
  if (/offline|network|fetch/i.test(message)) return "Search needs a connection or a previously saved result. Reconnect and try again, or enter your book manually.";
  if (/timeout|took too long/i.test(message)) return "The catalog took too long to respond. Try again.";
  if (status === 400) return "Check the title, author or ISBN and try again.";
  return "The catalog could not be searched. Your query is still here; try again.";
}
export const BookSearch = ({ onSelectBook, onQuickAdd, initialQuery, existingBooks = [], onViewExisting }: BookSearchProps) => {
  const [query, setQuery] = useState(initialQuery || "");
  const [results, setResults] = useState<GoogleBookResult[]>([]);
  const [searched, setSearched] = useState<string | null>(null);
  const [requestQuery, setRequestQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cached, setCached] = useState(false);
  const [stale, setStale] = useState(false);
  const [canceled, setCanceled] = useState(false);
  const [adding, setAdding] = useState<number | null>(null);
  const [addError, setAddError] = useState<{ index: number; message: string } | null>(null);
  const request = useRef(0); const mounted = useRef(false); const addingLock = useRef(false);
  const pendingQuery = useRef<string | null>(null);
  const input = useRef<HTMLInputElement>(null); const id = useId();
  const invalidate = useCallback(() => { request.current++; pendingQuery.current = null; }, []);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; invalidate(); }; }, [invalidate]);
  const runSearch = useCallback(async (raw: string) => {
    if (addingLock.current) return;
    const next = raw.trim();
    if (!next) { setError("Enter a title, author or ISBN."); input.current?.focus(); return; }
    if (pendingQuery.current === next) return;
    const token = ++request.current;
    pendingQuery.current = next;
    setSearching(true); setRequestQuery(next); setError(null); setCanceled(false); setAddError(null);
    try {
      const data = await searchBooks<GoogleBookResult>({ query: next, maxResults: 20 });
      if (!mounted.current || request.current !== token) return;
      setResults(data.books || []); setSearched(next); setCached(Boolean(data.cached)); setStale(Boolean(data.stale));
    } catch (reason) {
      if (mounted.current && request.current === token) setError(searchFailure(reason));
    } finally { if (mounted.current && request.current === token) { pendingQuery.current = null; setSearching(false); } }
  }, []);
  useEffect(() => {
    if (initialQuery?.trim()) { setQuery(initialQuery); void runSearch(initialQuery); }
  }, [initialQuery, runSearch]);
  const cancel = () => { invalidate(); setSearching(false); setCanceled(true); };
  const add = async (book: GoogleBookResult, index: number) => {
    if (!onQuickAdd || addingLock.current || searching) return;
    addingLock.current = true; setAdding(index); setAddError(null);
    try { await onQuickAdd(book); }
    catch (reason) {
      if (mounted.current) setAddError({ index, message: reason instanceof Error ? reason.message : "This book could not be added. Try again." });
    } finally { addingLock.current = false; if (mounted.current) setAdding(null); }
  };
  return <section className="catalog-search" aria-label="Book catalog">
    <form role="search" aria-label="Find a book" onSubmit={event => { event.preventDefault(); void runSearch(query); }}>
      <label htmlFor={`${id}-query`}>Title, author or ISBN</label>
      <div className="catalog-search__query">
        <div><Search aria-hidden="true" /><input ref={input} id={`${id}-query`} aria-label="Search books by title, author, or ISBN"
          placeholder="Search by title, author, or ISBN..." value={query} maxLength={200} disabled={adding !== null}
          aria-invalid={Boolean(error && !query.trim())} aria-describedby={error ? `${id}-error` : undefined}
          onChange={event => setQuery(event.target.value)} /></div>
        <button type="submit" className="catalog-button catalog-button--primary" disabled={adding !== null} aria-disabled={searching && query.trim() === requestQuery}>{searching && query.trim() === requestQuery ? "Searching..." : "Search"}</button>
      </div>
    </form>
    {searching && <div className="catalog-search__wait">
      <BrackLoader variant="section" size="sm" label="Searching Brack's book catalog..." />
      <button type="button" className="catalog-button" onClick={cancel}>Cancel search</button>
    </div>}
    {error && <div className="catalog-search__feedback"><p role="alert" id={`${id}-error`}>{error}</p>
      {query.trim() && <button type="button" className="catalog-button" disabled={adding !== null || searching} onClick={() => void runSearch(query)}>Try again</button>}
    </div>}
    {canceled && <p role="status" className="catalog-search__note">Search canceled. You can change your query or try again.</p>}
    {!searched && !searching && !error && !canceled && <div className="catalog-search__empty"><BookIcon aria-hidden="true" /><h3>A book in mind?</h3><p>Find its title, author or ISBN. You can also scan a book or enter its details manually.</p></div>}
    {searched && <div aria-busy={searching} aria-label="Catalog results">
      <p role="status" className="catalog-search__note">{results.length ? `${results.length} ${results.length === 1 ? "edition" : "editions"} for` : "No editions found for"} <strong>{searched}</strong>{searching || error ? ". Previous results remain available." : "."}</p>
      {(cached || stale) && <p className="catalog-search__note">{stale ? "Saved results may be out of date." : "Showing saved catalog results."}</p>}
      {!results.length && !searching && !error && <div className="catalog-search__empty"><h3>Try another way to find it</h3><p>Check the spelling, use an ISBN, or choose Manual to enter the details you know.</p></div>}
      <ol className="catalog-results">{results.map((book, index) => {
        const existing = findExistingLibraryBook(book, existingBooks);
        const titleId = `${id}-book-${index}`;
        return <li key={`${book.source_provider || "catalog"}:${book.googleBooksId}:${index}`}><article aria-labelledby={titleId} className="catalog-book">
          <div className="catalog-book__identity">
            {book.cover_url ? <img src={book.cover_url} alt="" loading="lazy" className="catalog-book__cover" /> : <span className="catalog-book__cover catalog-book__placeholder"><BookIcon aria-hidden="true" /></span>}
            <div><h3 id={titleId}>{book.title}</h3>{book.author && <p className="catalog-book__author">{book.author}</p>}
              <p className="catalog-search__note">{[book.publisher, book.published_date, book.pages ? `${book.pages} pages` : null].filter(Boolean).join(" / ") || "Edition details unavailable"}</p>
              {existing && <p className="catalog-book__owned">In your library</p>}
            </div>
          </div>
          <div className="catalog-book__actions">
            {existing && onViewExisting ? <button type="button" className="catalog-button catalog-button--primary" disabled={adding !== null || searching} onClick={() => onViewExisting(existing)}>View book</button> : <>
              {onQuickAdd && <button type="button" className="catalog-button catalog-button--primary" disabled={Boolean(existing) || adding !== null || searching} onClick={() => void add(book, index)}>{adding === index ? "Adding..." : existing ? "In your library" : "Add book"}</button>}
              <button type="button" className="catalog-button" disabled={adding !== null || searching} onClick={() => onSelectBook(book)}>Review details</button>
            </>}
          </div>
          {addError?.index === index && <p role="alert" className="catalog-search__feedback">{addError.message}</p>}
          <details className="catalog-book__details"><summary>About this edition</summary>
            {book.description && <p>{book.description}</p>}
            <dl>{[["ISBN", book.isbn], ["Genre", book.genre], ["Chapters", book.chapters], ["Reader rating", book.average_rating ? `${book.average_rating.toFixed(1)}${book.ratings_count ? ` from ${book.ratings_count} ratings` : ""}` : null]].filter(([, value]) => value != null && value !== "").map(([label, value]) => <div key={String(label)}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
            {!book.description && !book.isbn && !book.genre && !book.chapters && !book.average_rating && <p>No additional edition details are available.</p>}
          </details>
        </article></li>;
      })}</ol>
    </div>}
  </section>;
};
