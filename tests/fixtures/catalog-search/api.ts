export * from '../adaptive-shell/data';
import { useMemo, useSyncExternalStore } from 'react';
import { useBooks as readCollection } from '../shell-scroll/data';
import type { Book } from '../../../apps/client/src/types';
import { BookCreateUncertainError } from '../../../apps/client/src/lib/bookAcquisition';
import type { GoogleBookResult } from '../../../apps/client/src/types/googleBooks';
const candidate = (id: string, title: string): GoogleBookResult => ({ googleBooksId: id, title, author: 'Ursula K. Le Guin', isbn: null, genre: 'Fiction', pages: 304, chapters: null, cover_url: null, description: 'An edition to settle into.', publisher: 'A reading press', published_date: '2020', average_rating: null, ratings_count: null });
const books = [candidate('left-hand', 'The Left Hand of Darkness'), candidate('psalm', 'A Psalm for the Wild-Built'), { ...candidate('existing', 'Reading collection 1'), author: 'Fixture author' }];
type Mode = 'results' | 'empty' | 'error' | 'defer' | 'cached' | 'stale';
let mode: Mode = 'results';
let createMode: 'resolve' | 'reject' | 'defer' | 'uncertain' | 'commit-reject' | 'read-error' = 'resolve';
const calls: string[] = []; const creates: unknown[] = [];
const pending = new Map<number, { resolve: (value: unknown) => void; reject: (reason: Error) => void }>();
let finishCreate: (() => void) | null = null;
function response(outcome: Mode) { return { books: outcome === 'empty' ? [] : books, cached: outcome === 'cached' || outcome === 'stale', stale: outcome === 'stale' }; }
export async function searchBooks<T>({ query }: { query: string; maxResults?: number }): Promise<{ books: T[]; cached?: boolean; stale?: boolean }> {
  const id = calls.push(query) - 1;
  if (mode === 'error') throw new Error('Catalog is temporarily unavailable');
  if (mode === 'defer') return new Promise((resolve, reject) => pending.set(id, { resolve: resolve as (value: unknown) => void, reject }));
  return response(mode) as unknown as { books: T[]; cached?: boolean; stale?: boolean };
}
type AuthSnapshot = { user: { id: string; email: string; user_metadata: { full_name: string } } | null; loading: boolean };
const reader = (id: string) => ({ id, email: 'reader@example.invalid', user_metadata: { full_name: 'Alex Reader' } });
let auth: AuthSnapshot = { user: reader('shell-reader'), loading: false };
const listeners = new Set<() => void>();
export const useAuth = () => ({ ...useSyncExternalStore(callback => { listeners.add(callback); return () => { listeners.delete(callback); }; }, () => auth), signOut: async () => undefined });
export const getCurrentAuthUser = async () => auth.user;
export const isBookAlreadyExistsError = (reason: unknown): reason is Error & { bookId?: string } => (reason as { code?: string } | null)?.code === 'book_exists';
const storageKey = 'fixture:catalog-created-books';
const restored = JSON.parse(sessionStorage.getItem(storageKey) || '{"books":[],"outbox":0}') as { books: Book[]; outbox: number };
const saved = new Map(restored.books.map(book => [book.id, book])); let outbox = restored.outbox;
let savedSnapshot = [...saved.values()];
const persist = () => { savedSnapshot = [...saved.values()]; sessionStorage.setItem(storageKey, JSON.stringify({ books: savedSnapshot, outbox })); };
export function useBooks() {
  const snapshot = useAuth(); const collection = readCollection();
  const local = useSyncExternalStore(callback => { listeners.add(callback); return () => { listeners.delete(callback); }; }, () => savedSnapshot);
  const owner = snapshot.user?.id;
  const owned = useMemo(() => owner ? [...collection.books.map(book => ({ ...book, user_id: owner })), ...local.filter(book => book.user_id === owner)] : [], [collection.books, owner, local]);
  return { ...collection, books: owned };
}
export const bookOperations = { create: async (data: Record<string, unknown>, options?: { isCurrent?: () => boolean; expectedUserId?: string }) => {
  creates.push(data);
  if (!auth.user || data.user_id !== auth.user.id || (options?.expectedUserId && options.expectedUserId !== auth.user.id)) throw new Error('This draft belongs to another reader');
  if (options?.isCurrent && !options.isCurrent()) throw new Error('Obsolete book entry');
  const existing = saved.get(String(data.id));
  if (existing) { if (createMode === 'read-error') throw new BookCreateUncertainError(); return existing; }
  if (createMode === 'reject') throw Object.assign(new Error('Local book save failed'), { code: 'book_not_saved' });
  if (createMode === 'defer') await new Promise<void>(resolve => { finishCreate = resolve; });
  const book = { ...readCollection().books[0], ...data, id: typeof data.id === 'string' ? data.id : 'created-book', title: String(data.title) } as Book;
  saved.set(book.id, book); outbox++; persist(); listeners.forEach(callback => callback());
  if (options?.isCurrent && !options.isCurrent()) throw new Error('Obsolete book entry');
  if (createMode === 'uncertain') throw new BookCreateUncertainError();
  return book;
}, update: async () => { throw new Error('Not part of catalog fixture'); }, delete: async () => { throw new Error('Not part of catalog fixture'); } };
export const catalog = {
  setAccount: (id: string | null, loading = false) => { auth = { user: id ? reader(id) : null, loading }; listeners.forEach(callback => callback()); },
  configure: (next: Mode) => { mode = next; }, configureCreate: (next: typeof createMode) => { createMode = next; },
  finishCreate: () => { finishCreate?.(); finishCreate = null; },
  settle: (id: number, outcome: Mode, title?: string) => {
    const request = pending.get(id); if (!request) throw new Error(`No pending request ${id}`); pending.delete(id);
    if (outcome === 'error') request.reject(new Error('Catalog is temporarily unavailable'));
    else request.resolve(title ? { books: [candidate(`result-${id}`, title)] } : response(outcome));
  }, snapshot: () => ({ calls: [...calls], creates: [...creates], pending: [...pending.keys()], saved: [...saved.values()], outbox }),
};
