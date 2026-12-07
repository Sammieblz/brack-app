import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Book } from '@/types';
import { blankAcquisitionDraft, buildAcquisitionBook } from '@/lib/bookAcquisition';
const mocks = vi.hoisted(() => ({ auth: vi.fn(), resolve: vi.fn(), get: vi.fn(), list: vi.fn(), records: vi.fn(), commit: vi.fn(), emit: vi.fn(), invalidate: vi.fn(), sync: vi.fn(), online: vi.fn() }));
vi.mock('@/services/api', () => ({ getCurrentAuthUser: mocks.auth, emitBooksChanged: mocks.emit, invalidateBooksCache: mocks.invalidate }));
vi.mock('@/services/local', () => ({ booksRepo: { resolveIdentity: mocks.resolve, get: mocks.get, list: mocks.list, listRecords: mocks.records, upsertLocal: mocks.commit }, journalRepo: {}, createLocalId: () => 'stable-id' }));
vi.mock('@/services/sync/engine', () => ({ readingCoreSync: { syncUser: mocks.sync } }));
vi.mock('@/services/connectivity', () => ({ isConnectivityAvailable: mocks.online }));
vi.mock('@/services/telemetry', () => ({ trackCoreEvent: vi.fn() }));
vi.mock('sonner', () => ({ toast: { info: vi.fn() } }));
import { bookOperations } from './offlineOperation';
const payload = buildAcquisitionBook({ ...blankAcquisitionDraft(), title: 'A book', series_position: '1.5', series_total: '3', series_name: 'A series' }, 'reader', 'stable-id').data;
let saved: Book | null;
beforeEach(() => {
  vi.resetAllMocks(); saved = null; mocks.auth.mockResolvedValue({ id: 'reader' }); mocks.resolve.mockImplementation(async (_owner, id) => id);
  mocks.get.mockImplementation(async () => saved); mocks.list.mockResolvedValue([]); mocks.records.mockResolvedValue([]); mocks.online.mockReturnValue(true); mocks.sync.mockResolvedValue(undefined);
  mocks.commit.mockImplementation(async (_owner, book) => { saved = book; });
});
describe('owned local book create and readback', () => {
  it('preserves series values and creates one row/outbox through the existing repository', async () => {
    const book = await bookOperations.create(payload, { expectedUserId: 'reader' });
    expect(book).toMatchObject({ id: 'stable-id', user_id: 'reader', series_name: 'A series', series_position: 1.5, series_total: 3 }); expect(mocks.commit).toHaveBeenCalledOnce();
  });
  it.each([null, { id: 'other' }])('rejects missing or replacement auth %s before local reads/writes', async user => {
    mocks.auth.mockResolvedValue(user); await expect(bookOperations.create(payload)).rejects.toThrow(); expect(mocks.get).not.toHaveBeenCalled(); expect(mocks.commit).not.toHaveBeenCalled();
  });
  it.each(['auth', 'resolve', 'get', 'list'] as const)('invalidates the departing owner after %s resolves', async boundary => {
    let active = true; mocks[boundary].mockImplementation(async () => { active = false; return boundary === 'auth' ? { id: 'reader' } : boundary === 'resolve' ? 'stable-id' : boundary === 'list' ? [] : null; });
    await expect(bookOperations.create(payload, { isCurrent: () => active })).rejects.toThrow('no longer active'); expect(mocks.commit).not.toHaveBeenCalled();
  });
  it('recognizes a lost commit response without enqueuing a second create', async () => {
    mocks.commit.mockImplementationOnce(async (_owner, book) => { saved = book; throw new Error('Lost response'); });
    await expect(bookOperations.create(payload)).resolves.toMatchObject({ id: 'stable-id' }); expect(mocks.commit).toHaveBeenCalledOnce();
    await expect(bookOperations.create(payload, { recovering: true })).resolves.toMatchObject({ id: 'stable-id' }); expect(mocks.commit).toHaveBeenCalledOnce();
  });
  it('keeps an unverifiable save frozen, then readbacks its canonical row', async () => {
    mocks.commit.mockImplementationOnce(async (_owner, book) => { saved = { ...book, id: 'canonical' }; mocks.get.mockRejectedValueOnce(new Error('Read failed')); throw new Error('Lost response'); });
    await expect(bookOperations.create(payload)).rejects.toMatchObject({ code: 'book_create_uncertain' });
    mocks.resolve.mockResolvedValue('canonical'); await expect(bookOperations.create(payload, { recovering: true })).resolves.toMatchObject({ id: 'canonical' }); expect(mocks.commit).toHaveBeenCalledOnce();
  });
  it('leaves a confirmed absent failed write editable and retryable', async () => {
    mocks.commit.mockRejectedValueOnce(new Error('No local write')); await expect(bookOperations.create(payload)).rejects.toThrow('No local write');
    await expect(bookOperations.create(payload)).resolves.toMatchObject({ title: 'A book' }); expect(mocks.commit).toHaveBeenCalledTimes(2);
  });
  it('does not mistake a coded driver read failure for a verified conflict after commit', async () => {
    mocks.commit.mockImplementationOnce(async (_owner, book) => { saved = book; mocks.get.mockRejectedValueOnce(Object.assign(new Error('Driver closed'), { code: 'driver_closed' })); throw new Error('Lost response'); });
    await expect(bookOperations.create(payload)).rejects.toMatchObject({ code: 'book_create_uncertain' }); expect(mocks.commit).toHaveBeenCalledOnce();
  });
  it.each(['data', 'wrapper'])("never re-creates a deleted saved identity (%s)", async kind => {
    saved = { ...payload, deleted_at: kind === 'data' ? '2026-12-07' : null } as unknown as Book;
    if (kind === 'wrapper') mocks.records.mockResolvedValue([{ id: 'stable-id', status: 'deleted' }]);
    await expect(bookOperations.create(payload, { recovering: true })).rejects.toMatchObject({ code: 'book_unavailable' }); expect(mocks.commit).not.toHaveBeenCalled();
  });
  it('does not overwrite different metadata at the same saved identity', async () => {
    saved = { ...payload, description: 'A newer correction' } as unknown as Book;
    await expect(bookOperations.create(payload, { recovering: true })).rejects.toMatchObject({ code: 'book_exists', bookId: 'stable-id' }); expect(mocks.commit).not.toHaveBeenCalled();
  });
  it('does not reject a committed create because ancillary cache/event/sync work throws', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    mocks.invalidate.mockImplementation(() => { throw new Error('Cache'); }); mocks.emit.mockImplementation(() => { throw new Error('Event'); }); mocks.sync.mockImplementation(() => { throw new Error('Sync'); });
    try { await expect(bookOperations.create(payload)).resolves.toMatchObject({ id: 'stable-id' }); expect(mocks.commit).toHaveBeenCalledOnce(); expect(log).toHaveBeenCalledTimes(3); } finally { log.mockRestore(); }
  });
  it('suppresses later stages and presentation after an already-issued old-owner commit', async () => {
    let active = true; mocks.commit.mockImplementation(async (_owner, book) => { saved = book; active = false; });
    await expect(bookOperations.create(payload, { isCurrent: () => active })).rejects.toThrow('no longer active'); expect(saved).toMatchObject({ user_id: 'reader' }); expect(mocks.emit).not.toHaveBeenCalled();
  });
  it('serializes the same restored identity behind an old in-flight owner operation', async () => {
    let release!: () => void; let active = true;
    const committing = new Promise<void>(resolve => { release = resolve; });
    mocks.commit.mockImplementation(async (_owner, book) => { await committing; saved = book; active = false; });
    const old = bookOperations.create(payload, { expectedUserId: 'reader', isCurrent: () => active }).catch(reason => reason as Error);
    await vi.waitFor(() => expect(mocks.commit).toHaveBeenCalledOnce());
    const restored = bookOperations.create(payload, { expectedUserId: 'reader', recovering: true, isCurrent: () => true });
    release(); await expect(old).resolves.toBeInstanceOf(Error); await expect(restored).resolves.toMatchObject({ id: 'stable-id' });
    expect(mocks.commit).toHaveBeenCalledOnce();
  });
  it('preserves newer reading place when verifying a completed create', async () => {
    saved = { ...payload, current_page: 81, status: 'reading', date_started: '2026-12-01' } as unknown as Book;
    await expect(bookOperations.create(payload, { recovering: true })).resolves.toMatchObject({ current_page: 81, status: 'reading' }); expect(mocks.commit).not.toHaveBeenCalled();
  });

});
