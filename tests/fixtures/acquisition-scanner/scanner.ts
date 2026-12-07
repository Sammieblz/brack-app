import type { Book } from "../../../apps/client/src/types";
import type {
  ScannedBookMatch,
  ScannedBookAddResult,
} from "../../../apps/client/src/services/scannerBookFlow";
import { webCamera } from "./web-driver";
const isbn = "9780140328721";
const match: ScannedBookMatch = {
  isbn,
  provider: "google_books",
  book: {
    googleBooksId: "scan-edition",
    title: "A book found by its barcode",
    author: "A. Reader",
    isbn,
    genre: "Fiction",
    pages: 304,
    chapters: null,
    cover_url: null,
    description: "An exact edition to review before adding.",
    publisher: null,
    published_date: null,
    average_rating: null,
    ratings_count: null,
  },
};
export class ScannedBookNoMatchError extends Error {}
export class ScannerConnectivityError extends Error {}
type Mode =
  | "success"
  | "error"
  | "offline"
  | "no_match"
  | "defer"
  | "cached"
  | "stale"
  | "duplicate"
  | "restored";
let lookupMode: Mode = "success",
  addMode: Mode = "success";
let scans = 0,
  lookups = 0,
  adds = 0;
let scanResult: ((value: { ScanResult: string }) => void) | null = null;
let scanFailure: ((reason: Error) => void) | null = null;
let lookupResult: ((value: ScannedBookMatch) => void) | null = null;
let addResult: ((value: ScannedBookAddResult) => void) | null = null;
export const nativeScan = () => {
  scans++;
  return new Promise<{ ScanResult: string }>((resolve, reject) => {
    scanResult = resolve;
    scanFailure = reject;
  });
};
export async function resolveScannedBook(
  value: string
): Promise<ScannedBookMatch> {
  lookups++;
  if (value !== isbn) throw new ScannedBookNoMatchError("No exact match");
  if (lookupMode === "defer")
    return new Promise((resolve) => {
      lookupResult = resolve;
    });
  if (lookupMode === "offline")
    throw new ScannerConnectivityError("Connect to look up this ISBN");
  if (lookupMode === "no_match")
    throw new ScannedBookNoMatchError("No exact match");
  if (lookupMode === "error") throw new Error("Provider lookup failed");
  return {
    ...match,
    cached: ["cached", "stale"].includes(lookupMode),
    stale: lookupMode === "stale",
  };
}
export async function addScannedBookToLibrary(): Promise<ScannedBookAddResult> {
  adds++;
  if (addMode === "defer")
    return new Promise((resolve) => {
      addResult = resolve;
    });
  if (addMode === "offline")
    throw new ScannerConnectivityError("Reconnect before adding this book");
  if (addMode === "error") throw new Error("The remote add failed");
  return {
    status:
      addMode === "duplicate"
        ? "duplicate"
        : addMode === "restored"
        ? "restored"
        : "created",
    book: {
      id: "scanned-book",
      title: match.book.title,
      user_id: "shell-reader",
    } as Book,
    bookId: "scanned-book",
  };
}
export const scanner = {
  camera: webCamera,
  configure: (lookup: Mode, add: Mode = "success") => {
    lookupMode = lookup;
    addMode = add;
  },
  finishScan: (value = isbn) => {
    scanResult?.({ ScanResult: value });
    scanResult = null;
  },
  failScan: (message = "Camera permission denied") => {
    scanFailure?.(new Error(message));
    scanFailure = null;
  },
  finishLookup: () => {
    lookupResult?.(match);
    lookupResult = null;
  },
  finishAdd: () => {
    addResult?.({
      status: "created",
      bookId: "scanned-book",
      book: {
        id: "scanned-book",
        title: match.book.title,
        user_id: "shell-reader",
      } as Book,
    });
    addResult = null;
  },
  snapshot: () => ({ scans, lookups, adds }),
};
