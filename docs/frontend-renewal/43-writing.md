# F13d — Writing and book journal

Status: **source analysis only; no F13d application changes**. History/checkpoint42 is locally committed as `04ba214`. CR10b/checkpoint44 is verified; checkpoint45 owns the subsequently observed short-window sticky-header blocker before this child. Continuous implementation, commit and explicit frontend-renewal push permission is active. Preserve the three unrelated native wrapper edits and actual F01 save/draft/media contracts.

## Verified owners

Graph query `JournalEntryDialog QuickJournalEntryDialog useJournalEditor`, the living journal contract and current imports identify two editors: full JournalEntryDialog in JournalEntriesList, and QuickJournalEntryDialog in JournalPromptHandler. BookDetail owns the production list; the application-owned prompt handler receives reading-session prompts. Trace the real timer Finish/prompt path as well as BookDetail Add/Edit. An isolated editor opener cannot close those live entry requirements.

Both editors use useJournalEditor for scoped process-memory drafts, pending locks, discard, photo picking/uploading, saved identity and success. useJournalEntries owns local/remote reads and mutations. Preserve those owners, rich text/media fields, preserve-local hydration, local-versus-synced feedback and immediate confirmed-save closure. The current store is not reload/process-death recovery. Source: `docs/ui-journal-editing.md`, the two dialogs, hook and JournalEditorFeedback.

RichTextEditor has six production consumers: the two journal editors, CreatePostDialog, ReviewForm, BookClubDetail and DiscussionThread. Its toolbar always renders before the editor. Journal-only presentation changes should use an explicit optional capability/default so social/review/club behavior is preserved. Verify all consumers if shared defaults or semantics change. Source query/import reachability is not runtime verification.

## Coherent child boundaries

**F13d1 full/quick composers:** reconstruct a writing-first task with visible book/type context, substantial text space, discoverable formatting and optional metadata/photo details. Keep one editor/form/Back owner through phone/tablet/desktop/large-text changes. New type controls need real keyboard semantics, pending disable and readable targets. Optional details must retain DOM/drafts and reveal an invalid field before feedback focuses it. Photo failure/replacement/cancellation must preserve prior content and saved attachments; no speculative asset deletion. Use actual fonts/themes/Iconoir and existing F06/F08 foundations. Capture baselines before edits; run live BookDetail and timer/prompt entries plus existing full/quick save/media/remount regressions.

**F13d2 book notebook/list and deletion:** plain reading entries and compact search/type controls; full readable contents/media/tags and meaningful empty/error/partial states. F13c repaired full-record width, dates and44px controls, but did not reconstruct this list. The current delete button calls deleteEntry directly; useJournalEntries.deleteEntry shows success and awaits refresh but swallows failure. `journalOperations.delete` reads the current user and a local record, then soft-deletes without an explicit payload-owner check. These are source findings, not an observed cross-account exploit. Implement explicit review/pending/failed/confirmed outcomes, synchronous duplicate prevention, reader/book/task ownership and reachable focus when the row disappears. Preserve saved deletion if refresh fails, validate canonical ownership/tombstones, and do not infer atomic cross-window/version guarantees from UI checks.

Parent F13d remains open until both children and their live consumers are verified. Each child needs complete failure/accessibility states and durable evidence before its own commit; do not call the family complete from a toolbar or editor fixture.

## Verification and continuation

Use existing journal-save tests for actual TipTap/form/save/media behavior, with a safe dedicated output directory. Its boundary aborts external network/font requests, so branded visual review needs an actual-font fixture as well. Existing reading-session and Home/BookDetail fixtures cover the timer/provider and book owners; confirm their actual API capabilities before reuse. Preserve original assertions when a new disclosure changes how a field is reached.

Verify all metadata, formatted text, entry type and attachments through failure/retry, duplicates, pending departure, newer draft/remount, account/auth replacement, nested picker/toolbar/calendar Back where applicable, and local success versus refresh failure. Phone native/browser, tablet, desktop, landscape,320px200%,tablet200%, dark and paper profiles need actual content/control bounds, focus/selection retention and reviewed captures. Browser keyboard/callbacks are not native IME/OS gesture/AT proof. F20 contrast, CR10 navigation density, physical devices and performance remain separate gates.

Next exact action: after the confirmed short-window blocker in checkpoint45, collect the actual F13d1 baseline and trace editor feedback/ref/media continuations before code changes. Update this checkpoint, the journal living contract and ledger after each verified child; continue F13d2, then main F14-F21 and corrective queues without routine approval stops.
