import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BookSearch } from './BookSearch';
const mocks = vi.hoisted(() => ({ search: vi.fn() }));
vi.mock('@/services/api', () => ({ searchBooks: mocks.search }));
const book = (id: string) => ({ googleBooksId: id, title: id, author: 'A reader' });
function deferred<T>() { let resolve!: (value: T) => void; let reject!: (reason: unknown) => void; const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; }); return { resolve, reject, promise }; }
const submit = (value: string) => { fireEvent.change(screen.getByRole('textbox'), { target: { value } }); fireEvent.submit(screen.getByRole('search')); };
beforeEach(() => { mocks.search.mockReset(); });
afterEach(cleanup);
describe('catalog request and row ownership', () => {
  it('rejects an older response after a newer search resolves', async () => {
    const older = deferred<unknown>(), newer = deferred<unknown>(); mocks.search.mockReturnValueOnce(older.promise).mockReturnValueOnce(newer.promise);
    render(<BookSearch onSelectBook={vi.fn()} />); submit('older'); submit('newer');
    await act(async () => newer.resolve({ books: [book('newest')] }));
    await act(async () => older.resolve({ books: [book('obsolete')] }));
    expect(screen.getByRole('heading', { name: 'newest' })).toBeInTheDocument(); expect(screen.queryByRole('heading', { name: 'obsolete' })).not.toBeInTheDocument();
  });
  it('blocks a repeated pending query without disabling the focused Search control', async () => {
    const pending = deferred<unknown>(); mocks.search.mockReturnValue(pending.promise);
    render(<BookSearch onSelectBook={vi.fn()} />); submit('same');
    const button = screen.getByRole('button', { name: 'Searching...' }); button.focus();
    fireEvent.submit(screen.getByRole('search')); expect(mocks.search).toHaveBeenCalledOnce();
    expect(button).toHaveFocus(); expect(button).toHaveAttribute('aria-disabled', 'true'); expect(button).not.toBeDisabled();
    await act(async () => pending.resolve({ books: [] })); expect(button).toHaveFocus();
  });
  it('cancels presentation without pretending to abort the service request', async () => {
    const pending = deferred<unknown>(); mocks.search.mockReturnValue(pending.promise);
    render(<BookSearch onSelectBook={vi.fn()} />); submit('retained query'); fireEvent.click(screen.getByRole('button', { name: 'Cancel search' }));
    await act(async () => pending.reject(new Error('late failure')));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument(); expect(screen.getByRole('textbox')).toHaveValue('retained query');
  });
  it('ignores a late rejection after unmount', async () => {
    const pending = deferred<unknown>(); mocks.search.mockReturnValue(pending.promise);
    const view = render(<BookSearch onSelectBook={vi.fn()} />); submit('leaving'); view.unmount();
    await act(async () => pending.reject(new Error('obsolete'))); expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
  it('updates the visible query for a new incoming initial query and invalidates the old response', async () => {
    const older = deferred<unknown>(); mocks.search.mockReturnValueOnce(older.promise).mockResolvedValueOnce({ books: [book('latest')] });
    const select = vi.fn(); const view = render(<BookSearch onSelectBook={select} initialQuery="original" />);
    view.rerender(<BookSearch onSelectBook={select} initialQuery="replacement" />);
    expect(await screen.findByRole('heading', { name: 'latest' })).toBeInTheDocument();
    await act(async () => older.resolve({ books: [book('obsolete')] }));
    expect(screen.getByRole('textbox')).toHaveValue('replacement'); expect(screen.queryByRole('heading', { name: 'obsolete' })).not.toBeInTheDocument();
  });
  it('serializes row adds across different editions and keeps a rejected edition retryable', async () => {
    mocks.search.mockResolvedValue({ books: [book('one'), book('two')] }); const pending = deferred<void>(); const add = vi.fn().mockReturnValueOnce(pending.promise).mockResolvedValue(undefined);
    render(<BookSearch onSelectBook={vi.fn()} onQuickAdd={add} />); submit('books'); await screen.findByRole('heading', { name: 'one' });
    const one = within(screen.getByRole('article', { name: 'one' })), two = within(screen.getByRole('article', { name: 'two' }));
    fireEvent.click(one.getByRole('button', { name: 'Add book' })); fireEvent.click(two.getByRole('button', { name: 'Add book' })); expect(add).toHaveBeenCalledOnce();
    expect(one.getByRole('button', { name: 'Adding...' })).toBeDisabled(); expect(two.getByRole('button', { name: 'Review details' })).toBeDisabled();
    await act(async () => pending.reject(new Error('Save unavailable'))); expect(one.getByRole('alert')).toHaveTextContent('Save unavailable');
    fireEvent.click(one.getByRole('button', { name: 'Add book' })); expect(add).toHaveBeenCalledTimes(2);
  });
  it.each([
    [{ status: 429 }, 'catalog is busy'], [{ status: 400 }, 'Check the title'], [new Error('offline'), 'Search needs a connection'],
  ])('offers useful recovery for %s', async (reason, copy) => {
    mocks.search.mockRejectedValue(reason); render(<BookSearch onSelectBook={vi.fn()} />); submit('retained');
    expect(await screen.findByRole('alert')).toHaveTextContent(copy); expect(screen.getByRole('textbox')).toHaveValue('retained'); expect(screen.getByRole('button', { name: 'Try again' })).toBeEnabled();
  });
});
