export * from '../adaptive-shell/data';
import type { GoogleBookResult } from '../../../apps/client/src/types/googleBooks';
const candidate = (id: string, title: string): GoogleBookResult => ({ googleBooksId: id, title, author: 'Ursula K. Le Guin', isbn: null, genre: 'Fiction', pages: 304, chapters: null, cover_url: null, description: 'An edition to settle into.', publisher: 'A reading press', published_date: '2020', average_rating: null, ratings_count: null });
const books = [candidate('left-hand', 'The Left Hand of Darkness'), candidate('psalm', 'A Psalm for the Wild-Built'), { ...candidate('existing', 'Reading collection 1'), author: 'Fixture author' }];
type Mode = 'results' | 'empty' | 'error' | 'defer' | 'cached' | 'stale';
let mode: Mode = 'results';
let createMode: 'resolve' | 'reject' | 'defer' = 'resolve';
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
export const bookOperations = { create: async (data: Record<string, unknown>) => {
  creates.push(data);
  if (createMode === 'reject') throw new Error('Local book save failed');
  if (createMode === 'defer') await new Promise<void>(resolve => { finishCreate = resolve; });
  return { ...data, id: 'created-book', title: String(data.title) };
}, update: async () => { throw new Error('Not part of catalog fixture'); }, delete: async () => { throw new Error('Not part of catalog fixture'); } };
export const catalog = {
  configure: (next: Mode) => { mode = next; }, configureCreate: (next: typeof createMode) => { createMode = next; },
  finishCreate: () => { finishCreate?.(); finishCreate = null; },
  settle: (id: number, outcome: Mode, title?: string) => {
    const request = pending.get(id); if (!request) throw new Error(`No pending request ${id}`); pending.delete(id);
    if (outcome === 'error') request.reject(new Error('Catalog is temporarily unavailable'));
    else request.resolve(title ? { books: [candidate(`result-${id}`, title)] } : response(outcome));
  }, snapshot: () => ({ calls: [...calls], creates: [...creates], pending: [...pending.keys()] }),
};
