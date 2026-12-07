import type { GoogleBookResult } from "@/types/googleBooks";
import { canonicalizeIsbn } from "@/utils/isbn";
import { normalizeGenre } from "@/utils/genres";

export const acquisitionFields = ["title", "author", "isbn", "genre", "pages", "chapters", "cover_url", "description", "series_name", "series_position", "series_total", "source_provider", "source_id"] as const;
export type AcquisitionField = (typeof acquisitionFields)[number];
export type AcquisitionDraft = Record<AcquisitionField, string>;
export type AcquisitionMethod = "search" | "manual" | "scan";
export interface AcquisitionEnvelope {
  version: 1; owner: string; id: string; draft: AcquisitionDraft; method: AcquisitionMethod;
  attempt: Record<string, unknown> | null;
}
export const blankAcquisitionDraft = (): AcquisitionDraft => Object.fromEntries(acquisitionFields.map(field => [field, ""])) as AcquisitionDraft;
export const hasAcquisitionDraft = (draft: AcquisitionDraft) => acquisitionFields.some(field => draft[field].trim());
export const acquisitionKey = (owner: string) => `brack:book-acquisition:v1:${owner}`;
export class BookCreateUncertainError extends Error {
  code = "book_create_uncertain";
  constructor() { super("This save could not be verified. Retry the original details to check whether the book was saved."); }
}
export function draftFromCatalog(book: GoogleBookResult): AcquisitionDraft {
  return { title: book.title, author: book.author ?? "", isbn: book.isbn ?? "", genre: book.genre ?? "", pages: book.pages?.toString() ?? "",
    chapters: book.chapters?.toString() ?? "", cover_url: book.cover_url ?? "", description: book.description ?? "",
    series_name: book.series_name ?? "", series_position: book.series_position?.toString() ?? "", series_total: book.series_total?.toString() ?? "",
    source_provider: book.source_provider || "google_books", source_id: book.source_id || book.googleBooksId };
}
export function buildAcquisitionBook(draft: AcquisitionDraft, owner: string, id: string) {
  const errors: Partial<Record<AcquisitionField, string>> = {};
  if (!draft.title.trim()) errors.title = "Enter a title.";
  const isbn = draft.isbn.trim() ? canonicalizeIsbn(draft.isbn) : null;
  if (draft.isbn.trim() && !isbn) errors.isbn = "Enter a valid ISBN-10 or ISBN-13.";
  const numbers: Record<string, number | null> = {};
  for (const field of ["pages", "chapters", "series_position", "series_total"] as const) {
    const raw = draft[field].trim(); const value = raw ? Number(raw) : null; const half = field === "series_position";
    // Existing books schema: INTEGER counts; series_position NUMERIC(8,2).
    const maximum = half ? 999999.5 : 2147483647;
    if (value !== null && (!(half ? /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw) : /^\d+$/.test(raw)) ||
      !Number.isFinite(value) || !Number.isSafeInteger(half ? value * 2 : value) || value < (half ? 0 : 1))) {
      errors[field] = half ? "Use a non-negative number in half-book steps, such as 1 or 1.5." : "Use a whole number of at least 1, or leave this blank.";
    }
    if (value !== null && value > maximum) errors[field] = `Use a number no greater than ${maximum.toLocaleString("en-US")}.`;
    numbers[field] = value;
  }
  const data: Record<string, unknown> = { id, user_id: owner, title: draft.title.trim(), author: draft.author.trim() || null,
    isbn, genre: normalizeGenre(draft.genre), ...numbers, cover_url: draft.cover_url.trim() || null,
    description: draft.description.trim() || null, series_name: draft.series_name.trim() || null,
    source_provider: draft.source_provider || null, source_id: draft.source_id || null,
    status: "to_read", current_page: 0, tags: null, metadata: null, date_started: null, date_finished: null, rating: null, notes: null };
  return { data, errors };
}
/** Draft storage is account-scoped presentation recovery, not an authorization boundary. */
export function readAcquisitionEnvelope(owner: string): { value: AcquisitionEnvelope | null; warning: string | null } {
  try {
    const raw = localStorage.getItem(acquisitionKey(owner)); if (!raw) return { value: null, warning: null };
    const value = JSON.parse(raw) as AcquisitionEnvelope;
    if (value.version !== 1 || value.owner !== owner || typeof value.id !== "string" || !value.id || !value.draft ||
      !acquisitionFields.every(field => typeof value.draft[field] === "string") || !["search", "manual", "scan"].includes(value.method)) throw new Error("Invalid draft");
    if (value.attempt) {
      if (value.attempt.id !== value.id || value.attempt.user_id !== owner) throw new Error("Invalid save identity");
      const built = buildAcquisitionBook(value.draft, owner, value.id);
      if (Object.keys(built.errors).length || Object.keys(built.data).some(key => JSON.stringify(built.data[key]) !== JSON.stringify(value.attempt![key]))) throw new Error("Invalid save details");
    }
    return { value, warning: null };
  } catch { return { value: null, warning: "The saved draft could not be read. Keep this page open until you save, or discard the unreadable draft to start again." }; }
}
export function writeAcquisitionEnvelope(value: AcquisitionEnvelope): string | null {
  try { localStorage.setItem(acquisitionKey(value.owner), JSON.stringify(value)); return null; }
  catch { return "This draft could not be kept on this device. Keep this page open until you save."; }
}
export function removeAcquisitionEnvelope(owner: string): boolean {
  try { localStorage.removeItem(acquisitionKey(owner)); return true; } catch { return false; }
}
