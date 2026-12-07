import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  user: vi.fn(),
  list: vi.fn(),
  add: vi.fn(),
  probe: vi.fn(),
  available: vi.fn(),
}));
vi.mock("@/services/api/auth", () => ({ getCurrentAuthUser: mocks.user }));
vi.mock("@/services/local", () => ({ booksRepo: { list: mocks.list } }));
vi.mock("@/services/api/books", () => ({
  addBookToLibrary: mocks.add,
  lookupBookByIsbn: vi.fn(),
  BookAlreadyExistsError: class extends Error {
    bookId?: string;
    book?: unknown;
  },
}));
vi.mock("@/services/connectivity", () => ({
  getConnectivityState: () => "online",
  isConnectivityAvailable: mocks.available,
  isRetryableConnectivityError: () => false,
  probeConnectivity: mocks.probe,
}));
vi.mock("@/services/telemetry", () => ({ trackCoreEvent: vi.fn() }));
import {
  addScannedBookToLibrary,
  toScannedLibraryBookPayload,
  type ScannedBookMatch,
} from "./scannerBookFlow";
const match: ScannedBookMatch = {
  isbn: "9780140328721",
  provider: "google_books",
  book: {
    googleBooksId: "edition",
    title: "Test title",
    author: "A. Reader",
    isbn: "9780140328721",
    genre: "Fiction",
    pages: 200,
    chapters: null,
    cover_url: null,
    description: null,
    publisher: null,
    published_date: null,
    average_rating: null,
    ratings_count: null,
    series_name: "A series",
    series_position: 0.5,
    series_total: 3,
  },
};
beforeEach(() => {
  vi.resetAllMocks();
  mocks.user.mockResolvedValue({ id: "reader" });
  mocks.list.mockResolvedValue([]);
  mocks.available.mockReturnValue(true);
  mocks.add.mockResolvedValue({
    book: { id: "saved", user_id: "reader", title: "Test title" },
    action: "created",
  });
});
describe("scanner remote add ownership", () => {
  it.each([null, { id: "other" }])(
    "rejects an absent or different authenticated reader before lookup or add",
    async (user) => {
      mocks.user.mockResolvedValue(user);
      await expect(
        addScannedBookToLibrary(match, { expectedUserId: "reader" })
      ).rejects.toThrow("Sign in");
      expect(mocks.list).not.toHaveBeenCalled();
      expect(mocks.add).not.toHaveBeenCalled();
    }
  );
  it("rejects a stale task before connectivity work", async () => {
    await expect(
      addScannedBookToLibrary(match, { isCurrent: () => false })
    ).rejects.toThrow("no longer active");
    expect(mocks.user).not.toHaveBeenCalled();
    expect(mocks.add).not.toHaveBeenCalled();
  });
  it("rechecks the reader after local duplicate lookup", async () => {
    mocks.user
      .mockResolvedValueOnce({ id: "reader" })
      .mockResolvedValueOnce({ id: "other" });
    await expect(
      addScannedBookToLibrary(match, { expectedUserId: "reader" })
    ).rejects.toThrow("active reader changed");
    expect(mocks.add).not.toHaveBeenCalled();
  });
  it("does not invoke the endpoint when ownership expires during local lookup", async () => {
    let active = true;
    mocks.list.mockImplementation(async () => {
      active = false;
      return [];
    });
    await expect(
      addScannedBookToLibrary(match, {
        expectedUserId: "reader",
        isCurrent: () => active,
      })
    ).rejects.toThrow("no longer active");
    expect(mocks.add).not.toHaveBeenCalled();
  });
  it("does not expose a late remote result to an obsolete task", async () => {
    let active = true;
    mocks.add.mockImplementation(async () => {
      active = false;
      return { book: { id: "saved", user_id: "reader" } };
    });
    await expect(
      addScannedBookToLibrary(match, { isCurrent: () => active })
    ).rejects.toThrow("no longer active");
    expect(mocks.add).toHaveBeenCalledTimes(1);
  });
  it("keeps existing local identity and progress without adding again", async () => {
    const book = {
      id: "existing",
      user_id: "reader",
      title: "Test title",
      isbn: match.isbn,
      current_page: 42,
      status: "reading",
    };
    mocks.list.mockResolvedValue([book]);
    await expect(
      addScannedBookToLibrary(match, { expectedUserId: "reader" })
    ).resolves.toMatchObject({ status: "duplicate", book });
    expect(mocks.add).not.toHaveBeenCalled();
  });
  it.each(["created", "restored"])(
    "preserves the confirmed %s endpoint result",
    async (action) => {
      mocks.add.mockResolvedValue({
        book: { id: "saved", user_id: "reader", title: "Test title" },
        action,
      });
      await expect(
        addScannedBookToLibrary(match, { expectedUserId: "reader" })
      ).resolves.toMatchObject({ status: action, bookId: "saved" });
      expect(mocks.add).toHaveBeenCalledTimes(1);
    }
  );
  it("keeps series and provider metadata while starting without reading progress", () => {
    expect(toScannedLibraryBookPayload(match)).toMatchObject({
      series_name: "A series",
      series_position: 0.5,
      series_total: 3,
      source_id: "edition",
      source_provider: "google_books",
      status: "to_read",
      current_page: 0,
      date_started: null,
      date_finished: null,
    });
  });
  it("does not expose a mismatched remote owner as a confirmed result", async () => {
    mocks.add.mockResolvedValue({ book: { id: "wrong", user_id: "other" } });
    await expect(
      addScannedBookToLibrary(match, { expectedUserId: "reader" })
    ).rejects.toThrow("another reader");
  });
});
