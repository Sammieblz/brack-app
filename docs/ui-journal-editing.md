# Journal editing and local save contract

Implemented behavior for frontend renewal F01. Actual verification and the current review checkpoint live in the [implementation tracker](frontend-renewal/13-implementation-tracker.md). This document describes the renderer contract, not native-device or remote-sync certification.

## Ownership

- `JournalEntriesList` owns the full editor's selection and local list presentation.
- `JournalPromptHandler` queues reading-session prompts behind the current quick editor and clears presentation context when the authenticated account changes.
- `useJournalEditor` owns draft state, picking/uploading, pending writes, discard, session identity and success feedback for both editors.
- `useJournalEntries` owns journal list reads and success-bearing mutations. The local journal adapter owns durable repository/outbox writes. Components do not call a database directly.

## Save and failure

`addEntry` and `updateEntry` return `{ entryId, savedLocally: true }` only after the local repository/outbox mutation resolves. A precommit failure rejects. A successful save is not a claim that the server or another device has received the entry. Editors announce that the entry was saved on this device and will sync automatically.

Fields and rich-text formatting lock while a save or photo operation is pending. The pending lock changes synchronously so repeated activation cannot submit a second write, including through a component remount. Failed saves keep title, formatted text, tags, page reference and photo selection for retry. Follow-up list/status refresh failure does not convert an already committed save into a retryable create. Online list refresh uses the existing preserve-local repository operation and retains unsynced creates, edits and deletion tombstones against stale remote snapshots.

The quick editor closes immediately after confirmed local success. Decorative success timers must not delay closure or close a later editor session.

Preserve-local hydration checks and writes must be atomic. `LocalDriver.upsertRecords` accepts `{ preserveUnsynced: true }`; web uses a single Dexie write transaction, and SQLite adapters use a conditional conflict update. A repository-side read followed by an unconditional bulk write is insufficient: an editor may commit between them. Ordinary sync acknowledgement paths keep their existing unconditional behavior. A reread must never return another account's cached data on an ID collision.

## Draft and dismissal

Drafts are scoped to authenticated account, book, entry (or new entry), and full/quick editor kind. Close/Escape/outside interaction and Cancel/Skip request discard when there are unsaved changes. The confirmation is inside the existing dialog focus scope. Keep editing returns focus to the content editor. Pending work blocks dismissal. Clean cancellation requires no confirmation.

Dirty/pending sessions survive React/route unmounts in process memory. They are consumed after successful save or explicit discard; a later opening of a clean existing entry adopts its latest saved data. This is **not durable draft storage**: browser reload, process termination and application restart are not covered. A browser unload warning is registered while a dirty/pending editor is open; hidden retained drafts have no unload warning. Future durable recovery needs explicit storage/retention/privacy requirements.

Account changes mask another reader's draft. Late attachment results cannot modify a different account, book, or editor opening. Pending save results still settle their original session, without announcing success or closing an unrelated editor.

## Attachments

Picking/uploading blocks saving until the operation settles. Replacement uses a unique storage path. The existing photo reference and preview remain valid if picking, upload or save fails. Remove photo sends explicit `null`, including through outbox serialization.

The editor never deletes a saved attachment during selection, replacement, discard, or local commit. Remote references may still need it until synchronization completes. Replaced or abandoned uploads can remain in storage; cleanup requires a separate sync-aware reference/ownership contract and is not part of F01.

## Accessibility and presentation

F13d1/[checkpoint46](frontend-renewal/46-journal-composers.md) reconstructs both composers around one `JournalComposerFields` presentation. The visible writing label identifies Note, Quote or Reflection; the native radio choice lives in a Type disclosure. Formatting and Details & photo are separate native disclosures, retaining their children and draft/selection while closed. Full retains tags; quick retains its original metadata capability. BookDetail passes its actual book title through the list to the full editor. The quick editor uses the saved-session prompt's book context. There is no new draft store or service call in the fields component.

The journal-only RichTextEditor presentation makes the actual contenteditable area large and tappable below its first line; its minimum area follows the existing overlay height. Initial empty writing focus reveals that area without replacing the editor. Optional page/photo errors reveal Details before existing invalid-field focus/feedback. Photo previews use contain sizing, preserving the view of the full attachment. Type and action targets keep complete words and keyboard semantics through enlarged text. Other functional editor consumers retain the default presentation; source/runtime dispositions belong to checkpoint46.

Journal formatting has scoped styles for visible link underlines, unordered/ordered markers and quote borders. The app does not install the typography plugin implied by prose utility names; verify actual computed appearance before claiming formatting is visible. These styles apply only to the journal presentation, preserving the other editor consumers.

Confirmed timer feedback is included in the quick dialog's accessible description with its book context. The queued-session status node stays mounted empty until needed; later counts update that same polite, atomic status inside the task, below writing. This avoids relying on a newly inserted status region for the opening confirmation. The approach follows the [APG modal description guidance](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) and [MDN live-region initialization guidance](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Guides/Live_regions), checked2026-12-10. Browser accessible-description/node checks do not establish VoiceOver/TalkBack behavior.

Visible labels identify title, content, page and tags. TipTap exposes a named multiline textbox, forwards required/invalid/description attributes to that textbox, and becomes truly noneditable while pending; disabling an HTML fieldset alone does not disable contenteditable. Programmatic initialization and editability changes do not emit draft changes. `useJournalEditor.errorField` distinguishes content/page validation, photo failure and general failure (`null`): content or page validation marks and focuses only the invalid field, photo feedback describes the Photo group, and general save failure describes the save button without marking valid writing invalid. Inline failure uses an identified alert; actual save/photo progress uses status feedback. Signed-out/unavailable states have specific text instead of a false upload indicator and retain an available exit. Shared input/editor naming, focus and character-count associations follow the [form field contract](ui-form-accessibility.md).

The full editor's Add/Edit invokers receive focus before opening so focus restoration works with Safari pointer behavior as well as keyboard activation. F08 uses one [adaptive task surface](ui-adaptive-overlays.md) for each editor: available viewport bounds, one scrollable form and wrapping actions, with stable input/editor DOM through window changes. The form still owns its submit buttons and useJournalEditor guards every close request. Existing themes, fonts, icons and accessible dialog foundations remain in use. Native picker/keyboard, VoiceOver/TalkBack and physical zoom behavior still require device checks; browser results belong in checkpoint 18.

## Book notebook and deletion

F13d2/[checkpoint47](frontend-renewal/47-book-notebook.md) owns the actual BookDetail notebook reconstruction and its evidence. JournalEntriesList keys presentation by reader/book and masks auth loading/sign-out. It keeps one editor outside row/filter presentation. Native Search & filter and Entry actions disclosures retain their children. Search matches full writing, titles and tags; type and search compose; clearing restores all loaded entries. Notebook articles retain full plain/rich writing, dates, page references and tags. Scoped rich styles explicitly show supported lists, links and quotes without assuming an installed typography plugin. Attachments use contain sizing and expose failed-preview text without hiding the writing.

Initial read failure differs from true empty; filtered-empty offers reset, and refresh failure retains available records. Loading/refresh status stays with the existing LoadingRegion owner. Counts describe loaded entries, not a promise that every remote record has been fetched. Linked History records retain ReadingRecordTarget focus and exact-record hydration.

Delete first captures one reviewed entry snapshot in JournalDeleteDialog. Keep entry receives initial focus. Cancel, Close and Escape leave it intact; pending work synchronously blocks repeat activation and dismissal. The review and its snapshot remain mounted through width/height changes. A rejected operation retains the review with an inline alert and deliberate retry. Account/book/task unmount invalidates precommit continuations and late presentation; a storage operation already handed to its driver cannot be canceled by UI teardown. The notebook's count shares its heading rather than adding a leading information row; phone reading space is checked against the actual shell footer at normal text, without an all-controls-above-fold requirement at enlarged text.

The local adapter validates current auth/task, canonical record ID/wrapper owner/payload owner/book and the reviewed payload's updated_at before a new soft-delete. Matching tombstones confirm an earlier deletion without another write. A rejected commit response triggers canonical tombstone readback; unresolved readback remains a failure, and retry rereads before committing. Same reviewed requests are coalesced in this process. These checks are not atomic compare-and-delete or cross-window exactly-once enforcement. Repository/outbox schema and synchronization semantics are unchanged.

Only confirmed local deletion returns `{ entryId, deletedLocally: true }`. The hook invalidates older list reads and removes that entry immediately; follow-up local read or sync-start failure cannot turn the deletion into a retryable mutation. Local-first publication excludes wrapper/payload tombstones. The notebook announces confirmed removal and returns focus to the next available entry, then the previous one, then Add Entry when none remains. Article destinations get temporary tabindex for explicit restoration and remove it on blur; persistent focusable containers can make Safari move the tapped action before click. Cancel returns to the connected invoker. Passive refresh does not steal focus. Confirmed removed IDs suppress only their stale missing-selected-record hint within this reader/book presentation; the route and hook identity stay unchanged, preserving adjacent rows/focus. No attachment garbage collection or undo promise is introduced.

## Regression entrypoints

- [Browser fixture and commands](../tests/fixtures/journal-save/README.md): real editors, list, save hook, TipTap and dialogs; synthetic reader/service boundaries.
- `useJournalEditor.test.tsx`: deferred writes/uploads, session lifetime, identity, discard and late callbacks.
- `useJournalEntries.mutations.test.tsx` and `offlineOperation.journal.test.ts`: mutation outcome, rich text, null clearing and local hydration.
- `JournalPromptHandler.test.tsx`: prompt ordering and account isolation.
- Existing `useJournalEntries.loading.test.tsx`, `NestedReaderLoading.test.tsx` and local repository tests protect prior loading/persistence behavior.

Browser fixture passes do not prove live Storage, native SQLite/IndexedDB durability, server acknowledgement, assistive technology or process-death recovery.
