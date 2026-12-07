# Book Acquisition, Search, And Barcode Scanning

Source date: 2026-06-19  
Scope: book search, manual add, barcode-to-library flow, provider gateway, and duplicate handling.

## F12a catalog presentation (2026-12-07)

The frontend reconstruction is recorded in [checkpoint34](../frontend-renewal/34-catalog-search.md). BookSearch renders a semantic edition list in the page's main scroll flow. Each row identifies cover/title/author and edition metadata, with Add book, Review details or an existing-book View book action. Secondary description/ISBN/genre/rating data is disclosed under About this edition. Themes, typefaces, Iconoir and the existing API/cache/identity contracts remain authoritative.

Initial search accepts both `/add-book?query=...` (review links) and `?search=...` (cover recognition). Only the search tab remains mounted while changing methods, preserving typed query, results and the pending request. Scanner tabs keep ordinary mount/cleanup behavior. Catalog results remain process-memory state; F12b adds separate durable manual draft recovery below.

Catalog presentation distinguishes idle, loading, empty success, error with retry, retained previous results and cached/stale results. A request generation ignores obsolete responses and unmounted tasks. Cancel search stops applying its response; the transport itself exposes no AbortSignal and is not claimed to be aborted. A repeated pending query is synchronously rejected while an aria-disabled Search control retains keyboard focus. A new query may supersede it. Row adds are serialized with retained query/edition feedback after rejection; the actual create outcome remains parent/service-owned.

F12c owns scanner/OCR hardware and route recovery; F12d owns import presentation via Settings. Their behavior is not certified by a search fixture. Existing ordinary-add success navigation is immediate and remains documented in the action-feedback contract.

## F12b manual and reviewed entry (2026-12-07)

[Checkpoint35](../frontend-renewal/35-manual-book-entry.md) records the actual implementation and evidence. AddBook observes useAuth and mounts a reader-keyed entry owner. Loading/sign-out masks the previous reader's fields; generation guards prevent late save/review/confirmation work from navigating or changing the next reader's draft. An already-issued old-reader repository operation may still complete for that reader.

The form exposes title/author/ISBN/pages first, with optional Edition and series and Cover image disclosures. Native labeled text inputs retain raw numeric strings and keyboard hints. Submission opens the relevant group, associates errors and focuses the first invalid field. Counts are nullable positive whole numbers; series position accepts zero and half-book steps. Existing INTEGER and NUMERIC(8,2) schema capacities constrain values; no position-versus-total ordering rule is invented. Creation starts at page zero/to_read and does not fabricate reading logs, dates or rewards. Provider and series fields survive local serialization.

Significant drafts use `brack:book-acquisition:v1:<reader>` localStorage envelopes containing version, owner, stable local ID, raw fields, method and any submitted attempt. Restore validates the envelope and frozen attempt against rebuilt details. Invalid records are preserved with a warning until explicit discard; denied storage is visible. Camera access is never automatically restarted by draft restoration. Incoming scan/catalog details require replacement confirmation when a draft exists. App Back offers Leave/Keep editing and explains draft retention; browser history remains browser-owned.

Save is local and localized: pending locks repeated intent and app Back, without a full-page loader. Confirmed local create clears the draft and opens Library immediately. Errors retain editable fields when no write is confirmed. An ambiguous local response freezes the submitted details and exposes Retry save, including after reload or catalog quick-add. `bookOperations.create` verifies the authenticated owner and serializes same-owner/ID calls within this JavaScript process. Canonical readback checks tombstones and original bibliographic details; it preserves newer reading progress, rejects conflicting metadata and does not enqueue another create for a confirmed row. Duplicate results offer an explicit View book action and keep the draft. Ancillary cache/event/sync failures cannot reject a confirmed local save.

This is frontend recovery, not encryption, cross-window exclusion or atomic coordination across processes. Auth still uses the existing verified-user helper; offline availability depends on that helper's existing auth cache/verification policy. The local saved outcome is not a remote sync acknowledgement. Camera/OCR and import have separate service owners. Browser repository fixtures do not prove physical native persistence, server sync, screen reader traversal or legal conformance.

## Surfaces

Brack has three acquisition paths:

- `Search` tab in `apps/client/src/screens/AddBook.tsx`: user searches provider metadata, previews a result, then adds it.
- `Manual` tab in `apps/client/src/screens/AddBook.tsx`: user enters book details directly. The ISBN field includes a camera control that opens scanner-assisted ISBN entry.
- `Scan` tab and `/scan-barcode`: user scans an ISBN barcode, Brack resolves the exact book, shows a confirmation preview, then adds it directly to the library.

The direct scanner flow is implemented by `apps/client/src/components/BarcodeScannerFlow.tsx` and is reused by both the Add Book scan tab and `apps/client/src/screens/ScanBarcode.tsx`.

Current manual/search quick-add feedback is documented in the [action-feedback contract](../ui-action-feedback.md). A resolved local create opens the library immediately with its highlight identity; no first-book query or decorative timeout holds navigation. This frontend change does not alter the separate scanner service or synchronization rules.

## Direct Barcode Flow

The release target flow is:

```text
Scan ISBN -> normalize/validate ISBN -> exact metadata lookup -> preview -> confirm -> add to library
```

Implementation path:

1. `BarcodeScannerFlow` starts `useBarcodeScanner({ videoRef })`.
2. `useBarcodeScanner` returns a validated ISBN string or `null`.
3. `resolveScannedBook(isbn)` canonicalizes the ISBN to ISBN-13 where possible and rejects invalid payloads.
4. `lookupBookByIsbn(isbn)` calls `searchBooks({ query: "isbn:<canonical-isbn>" })`.
5. `findExactScannedBookMatch` accepts only a provider result whose normalized ISBN matches the scanned ISBN.
6. The UI shows an in-place preview with cover, title, author, ISBN, pages, genre, provider, and cached/stale state.
7. `addScannedBookToLibrary(match)` checks local library duplicates, then calls `addBookToLibrary`.
8. `addBookToLibrary` invokes the protected `add-book` Edge Function and upserts the returned book into the local repository.

The scanner does not silently create books. A user confirms the matched result first. If no exact metadata match exists, the UI sends the user to manual entry with the scanned ISBN prefilled.

## Scanner Implementation

`apps/client/src/hooks/useBarcodeScanner.ts` owns platform scanner access.

### Native iOS and Android

Native builds use `@capacitor/barcode-scanner`.

Behavior:

- opens the native scanner camera surface;
- uses the back camera when available;
- uses adaptive orientation and Android ML Kit scanning options;
- accepts ISBN barcodes and book QR codes only when the scanned value can be reduced to a valid ISBN;
- reports success/failure through core telemetry events.

Native camera permissions must be validated on physical Android and iOS devices before release.

F12c1 reconstructs both live barcode owners; see [checkpoint36](../frontend-renewal/36-barcode-acquisition.md). Installed barcode-scanner2.2.6 exposes only scanBarcode, so the app describes the native camera window's own close/Back control and does not present a fake native Cancel. A process-local outstanding-call gate prevents reopening another native overlay before that call settles, including after an account remount. Unmount invalidates the old UI result; it cannot close the native overlay programmatically. Scan feedback belongs to the hook once, while confirmed remote create/restore feedback belongs to the flow; duplicate results do not celebrate a second add.

### Web and Desktop

Web and desktop builds use `navigator.mediaDevices.getUserMedia` plus `@zxing/library`.

Behavior:

- requires a secure context, meaning HTTPS or `localhost`;
- enumerates video inputs and prefers rear/environment/world cameras by label when available;
- renders the live stream into the visible `videoRef` passed by `BarcodeScannerFlow`;
- explicitly obtains the selected/environment stream, then passes that same stream and visible video element to `BrowserMultiFormatReader.decodeFromStream`;
- times out after 45 seconds;
- ignores transient ZXing `NotFoundException` frames while continuing to scan;
- stops media tracks and resets the video element on cleanup.

The user should always see the camera preview and viewfinder while scanning. A placeholder-only scanner means the video element is not receiving a stream and should be treated as a release blocker.

Browser Stop camera resolves the active UI scan and releases its decoder/tracks. A pending browser permission prompt cannot be aborted; a late grant releases its own tracks without attaching a preview or displacing a newer scan. Generation checks also cover dynamic decoder import, device discovery, timeout and decode callbacks. Permission/unsupported/invalid-code errors are inline with typed-ISBN and manual-book alternatives, without duplicate hook/flow toasts. Native scanning shows native-close instructions rather than a blank browser preview.

The custom barcode task has a compact idle state, optional typed ISBN, localized lookup/add status, exact-edition preview, freshness disclosure and explicit Add/Review/View/Library/Scan another actions. Cancel lookup invalidates presentation; the provider transport still runs. Pending remote add blocks repeated intent and app Back. Both actual scanner parents observe reader ownership and suppress stale lookup/add effects after loading, sign-out, account switch or unmount. The service rechecks authenticated ownership before the protected add call and validates the returned owner. Already-issued remote work may still finish; this is not transaction cancellation. Remote duplicate/restore identity rules remain unchanged, and scanner series/provider fields are retained.

Manual fallback uses `/add-book?method=manual` and optional ISBN, so a denied camera without a recognized ISBN still opens the actual manual form. Existing reader-scoped drafts remain intact until explicit replacement/save/discard. Cover OCR has its own F12c2 implementation/evidence below; barcode verification does not certify that lifecycle.

## F12c2 cover recognition and review (2026-12-07)

[Checkpoint38](../frontend-renewal/38-cover-recognition.md) owns this separate implementation and its verification. ScanCover observes auth and mounts a reader-keyed review owner. It requests a native Camera photo or browser Photos input only on explicit intent. Cancel/Back belongs to the photo window while that request is pending; the installed Camera API provides no programmatic close. A process-local outstanding-photo gate prevents another cover photo window after a task/account remount until the original request settles. Native process-death/App-restored photo routing remains a distinct unresolved integration/device gate.

The hook distinguishes choosing, preparing, starting the reader and recognizing. It lazily imports Tesseract7, uses the existing real preprocessing/parser and English recognition data, and reports only actual recognition-stage progress. It does not label a heuristic confidence score as accuracy or invent end-to-end percentages. Stop invalidates this job, terminates an owned returned worker and ignores late progress/results; preprocessing/reader setup may finish in the background before a handle is available to dispose. Cleanup is attempted on every returned-worker success/failure/cancel/unmount path. Cleanup failure is logged separately from recognized text. Neither cancellation nor a failed replacement clears the prior review.

The screen uses a custom compact photo intent/status/review composition. Recognized title/author are editable, with optional readonly raw text/photo disclosure and explicit Search/Manual/Choose another/Clear actions. Validation names and focuses an empty title. Recognition is uncertain text until a user selects an edition from catalog results. There is no fabricated provider/edition ID, save, reading progress or reward from OCR. One hook owns successful recognition feedback; inline recovery replaces duplicate toasts/pulses.

Meaningful edits use `brack:cover-review:v1:<reader>` with version/owner/title/author/rawText. Photos are not persisted by this recovery record. Restore validates shape and reader ownership; denied/unreadable storage is visible, and a malformed record is preserved until explicit Clear. Canceled clear/replacement retains edits. Resize/reload/route return preserves the text; auth loading/sign-out/account changes mask the old reader's review and suppress pending results. This is frontend recovery, not encryption, authorization or guaranteed power-loss persistence.

Search uses explicit search intent and preserves any existing manual draft behind the actual Search tab. Manually corrected Unicode letters/marks/numbers/dashes/apostrophes survive query cleanup. Manual handoff carries reader-owned unverified title/author; an existing AddBook draft requires an explicit cover-text replacement choice. It does not invent catalog provenance. Intentionally clearing the final manual field now persists the empty state so reload cannot revive an older title; explicit Discard still removes the record.

Browser fixtures use real canvas preprocessing, parsing, fields, storage and acquisition handoffs with a synthetic photo and controlled Camera/Tesseract/provider boundaries. They do not establish physical camera/permission/IME/native lifecycle/AT, actual language download/offline availability or measured OCR performance. Camera restoration and full release acceptance remain tracked under F20/CR10; Settings import remains F12d.

## ISBN Rules

ISBN helpers live in `apps/client/src/utils/isbn.ts`.

Rules:

- `normalizeIsbn` strips formatting, hyphens, spaces, and `urn:isbn:` prefixes.
- ISBN-10 is accepted only when the modulo-11 checksum is valid.
- ISBN-13 is accepted only when the EAN-13 checksum is valid.
- ISBN-10 values are converted to canonical ISBN-13 for matching.
- `extractIsbnFromScan` accepts raw ISBN strings and common ISBN URLs such as `/isbn/<isbn>`.
- QR codes are accepted only when a valid ISBN can be extracted from the payload.

## Provider Gateway

All provider lookup goes through `supabase/functions/search-books`.

Function contract:

- public Edge Function with `verify_jwt = false`;
- 30 requests per minute per client IP;
- query length max 200 characters;
- result limit clamped to 1-40;
- ISBN queries are normalized to `isbn:<isbn>`;
- Google Books is primary;
- Open Library is fallback when Google errors or returns no usable books;
- provider calls use a 9 second timeout;
- server metadata cache is stored in `book_metadata_cache`;
- ISBN cache entries expire after 7 days;
- non-ISBN search cache entries expire after 1 day;
- stale cache can be returned when providers fail.

The function returns provider metadata normalized to Brack book fields, including `source_provider`, `source_id`, ISBN, title, author, page count, genre, cover URL, description, publisher, publication date, and rating metadata.

## Client Search Cache

`apps/client/src/services/api/books.ts` caches search responses locally through `bookSearchCacheRepo`.

Behavior:

- cache keys include auth scope (`userId` or `public`), normalized query, and max result count;
- fresh client cache is preferred before calling the Edge Function;
- expired local cache can be used when the device is offline;
- successful online responses are cached with a 24 hour client expiry;
- search events record success, cache hit, and failure telemetry.

General search can show cached results offline. The direct barcode-to-library flow is intentionally connectivity-required because it must resolve an exact ISBN and then call the protected `add-book` endpoint before saving.

## Add And Duplicate Semantics

`addBookToLibrary` calls `supabase/functions/add-book`, which delegates duplicate rules to backend-owned logic.

Rules:

- ISBN is the primary duplicate identity.
- Title plus author is the fallback identity when ISBN is missing.
- A second active copy returns `409` with `code: "book_exists"`.
- Re-adding a soft-deleted matching book restores that row instead of creating a duplicate.
- The frontend also checks the local repository before scanned adds so duplicate feedback can be immediate.
- Added scanned books default to `to_read` and include source metadata such as provider, provider ID, and scanned ISBN.

After a successful add or restore, the returned book is written to the local repository, React Query book caches are invalidated, and a `books-changed` event updates mounted library views.

## Failure States

The scanner acquisition UI has explicit states for:

- `scanning`: camera is open and ZXing/native scanner is active.
- `finding book`: ISBN has been read and metadata lookup is running.
- `preview`: exact ISBN match was found and awaits confirmation.
- `adding`: protected add is in progress.
- `success`: book was added or restored.
- `duplicate`: the book already exists in the user's active library.
- `no match`: provider metadata could not be matched to the scanned ISBN.
- `offline`: lookup/add cannot proceed because connectivity is required.
- `error`: permission, timeout, provider, or unexpected failures.

Do not collapse these into a single generic error. The recovery action differs for each state.

## Release QA Checklist

### Settings import and backup (F12d, implemented/browser-verified within checkpoint39 scope)

The actual `Settings?section=data` task owns selected file, passphrases, parsed payload and preview in memory. It is keyed to the current reader and survives responsive category/sidebar reflow. Do not persist decrypted backups or passphrases into browser storage. A reload requires selecting the source file again. Empty/canceled selection preserves the deliberate task; replacement or explicit Clear invalidates its preview.

Import preview counts refer to books, while related file counts are separately disclosed. Lists, goals and preferences can import without books; progress, journal, sessions and list entries require mapped books. A file with no actionable book or independent records cannot submit. Preview is not validation or a promised success count for every related record. Keep the service's merge/identity/progress rules intact.

Every commit attempt consumes its preview, including partial and thrown outcomes. A failure may follow local writes: retain the source and visible issues, then require a new preview against the current local library before another attempt. Do not resubmit the previous create actions, call the import atomic, promise rollback or describe retry as only failed records. Fresh preview uses the existing identity matcher; it is not a cross-window exactly-once guarantee or a new within-file deduplication algorithm. Source service counts created/merged/skipped books and related-record errors separately; unmatched related records may be silently skipped.

Full success can clear source secrets/selection while leaving a readable result. Partial/uncertain outcomes keep the review task dirty, and departure copy explains that saved records remain. One pending owner rejects repeated submissions and Settings app Back/category/sign-out departure; already-issued service writes cannot be revoked on unmount/account change.

Backup options use the existing export service and native file input/filesystem/share adapters. A resolved export means prepared, not proof a browser download was saved or a native recipient received it. Rejections remain unconfirmed; do not infer reliable share cancellation from every error. Full archives may include owned media/encryption; CSV contains books only. Backup passphrases are separate from account credentials. Physical native/AT/large-file/media/performance acceptance remains gated; see checkpoint39 for the final verification status.

### Existing scanner release checks

- Web webcam shows live preview and viewfinder on `localhost`.
- Web scanner detects a known ISBN barcode through ZXing.
- Native scanner opens the platform camera and detects the same ISBN on Android and iOS.
- Invalid QR/barcode payloads are rejected unless a valid ISBN can be extracted.
- Exact ISBN lookup shows the correct preview.
- Provider mismatch is rejected rather than adding the wrong book.
- Duplicate scan shows `Already in your library`.
- Soft-deleted duplicate scan restores the existing book.
- No-match scan offers manual entry with ISBN prefilled.
- Camera permission denial shows a recoverable state.
- Network loss during lookup/add shows reconnect and retry actions.
- Repeated scans work without reopening the route.
