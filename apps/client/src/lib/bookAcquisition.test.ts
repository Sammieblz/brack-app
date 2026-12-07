import { beforeEach, describe, expect, it, vi } from 'vitest';
import { acquisitionKey, blankAcquisitionDraft, buildAcquisitionBook, draftFromCatalog, readAcquisitionEnvelope, writeAcquisitionEnvelope, type AcquisitionEnvelope } from './bookAcquisition';
beforeEach(() => { localStorage.clear(); vi.restoreAllMocks(); });
const value = (): AcquisitionEnvelope => ({ version: 1, owner: 'reader', id: 'draft-book', method: 'manual', draft: { ...blankAcquisitionDraft(), title: 'My book' }, attempt: null });
describe('book acquisition validation and owned recovery', () => {
  it.each(['0', '-1', '1.5', '2e2', '12pages', 'Infinity', '9007199254740992'])('rejects lossy page input %s', raw => {
    const built = buildAcquisitionBook({ ...value().draft, pages: raw }, 'reader', 'draft-book'); expect(built.errors.pages).toBeTruthy();
  });
  it.each(['pages', 'chapters', 'series_total'] as const)('supports unknown %s and requires a positive whole known count', field => {
    expect(buildAcquisitionBook({ ...value().draft, [field]: '' }, 'reader', 'id').data[field]).toBeNull();
    expect(buildAcquisitionBook({ ...value().draft, [field]: '42' }, 'reader', 'id').data[field]).toBe(42);
    expect(buildAcquisitionBook({ ...value().draft, [field]: '1.2' }, 'reader', 'id').errors[field]).toBeTruthy();
  });
  it('uses the existing half-book and zero-position rules without inventing a series limit', () => {
    expect(buildAcquisitionBook({ ...value().draft, series_position: '0' }, 'reader', 'id').errors).toEqual({});
    expect(buildAcquisitionBook({ ...value().draft, series_position: '1.5' }, 'reader', 'id').data.series_position).toBe(1.5);
    expect(buildAcquisitionBook({ ...value().draft, series_position: '1.25' }, 'reader', 'id').errors.series_position).toBeTruthy();
  });
  it('normalizes ISBN and title, retains provider/series, and never creates reading progress', () => {
    const built = buildAcquisitionBook({ ...value().draft, title: '  A book  ', isbn: '0-14-032872-6', source_id: 'source', source_provider: 'catalog', series_name: 'A series', series_position: '0.5', series_total: '3' }, 'reader', 'id');
    expect(built.errors).toEqual({}); expect(built.data).toMatchObject({ title: 'A book', isbn: '9780140328721', user_id: 'reader', id: 'id', current_page: 0, status: 'to_read', source_id: 'source', series_position: .5, series_total: 3 });
  });
  it.each(['pages', 'chapters', 'series_total', 'series_position'] as const)('rejects %s outside the existing database capacity', field => {
    const maximum = field === 'series_position' ? 999999.5 : 2147483647;
    expect(buildAcquisitionBook({ ...value().draft, [field]: String(maximum) }, 'reader', 'id').errors).toEqual({});
    expect(buildAcquisitionBook({ ...value().draft, [field]: String(maximum + 1) }, 'reader', 'id').errors[field]).toBeTruthy();
  });
  it('rejects blank title and malformed ISBN', () => { expect(buildAcquisitionBook({ ...value().draft, title: ' ', isbn: 'invalid' }, 'reader', 'id').errors).toMatchObject({ title: expect.any(String), isbn: expect.any(String) }); });
  it('restores only the reader-owned complete envelope', () => {
    expect(writeAcquisitionEnvelope(value())).toBeNull(); expect(readAcquisitionEnvelope('reader').value).toEqual(value()); expect(readAcquisitionEnvelope('other').value).toBeNull();
    localStorage.setItem(acquisitionKey('other'), JSON.stringify(value())); expect(readAcquisitionEnvelope('other').warning).toBeTruthy();
  });
  it('verifies serialized pending payload against its immutable draft and identity', () => {
    const envelope = value(); envelope.attempt = buildAcquisitionBook(envelope.draft, envelope.owner, envelope.id).data;
    writeAcquisitionEnvelope(envelope); expect(readAcquisitionEnvelope('reader').value?.attempt).toEqual(envelope.attempt);
    envelope.attempt.title = 'Different'; writeAcquisitionEnvelope(envelope); expect(readAcquisitionEnvelope('reader').value).toBeNull();
  });
  it('preserves malformed storage and reports unavailable storage', () => {
    localStorage.setItem(acquisitionKey('reader'), '{broken'); expect(readAcquisitionEnvelope('reader').warning).toBeTruthy(); expect(localStorage.getItem(acquisitionKey('reader'))).toBe('{broken');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Denied'); }); expect(writeAcquisitionEnvelope(value())).toBeTruthy();
  });
  it('preserves zero and half-book catalog metadata', () => {
    const draft = draftFromCatalog({ googleBooksId: 'book', title: 'Title', series_position: 0, series_total: null } as Parameters<typeof draftFromCatalog>[0]);
    expect(draft.series_position).toBe('0'); expect(draft.source_id).toBe('book');
  });
});
