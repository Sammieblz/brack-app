# F13d2 - Book notebook and guarded deletion

Status: **implemented and browser-verified within scope; delivery in the commit containing this checkpoint**. Started2026-12-10; verified2026-12-11, America/New_York. Parent `43b4588` is committed/pushed. [Final manifest](evidence/f13d2/verification.json), [reproduction/evidence](evidence/f13d2/README.md), [journal contract](../ui-journal-editing.md). Continuous implementation/commit and the established frontend-renewal push authorization persist. Exclude the three pre-existing native wrapper edits.

## Source and scope

Scoped Graphify query and the Obsidian JournalEntriesList note identify one production list owner: BookDetail's Journal tab. JournalEntryCard has one caller. useJournalEntries also serves the quick composer; preserve both actual-entry chains and the existing F01/F13d1 save/draft/media contracts. Source parent43b4588 had persistent search/Select/Add, generic colored cards, immediate delete, a hook that swallowed deletion failure and waited for refresh, and an adapter without canonical wrapper/book/version/tombstone checks. These were source findings; no cross-account exploit was claimed.

JournalEntriesList now keys its presentation by reader/book and masks auth loading/sign-out. JournalEntryCard renders plain notebook articles, complete writing/rich formatting, page/date/tags, uncropped attachment frames and failed-preview feedback. Scope-specific styles retain themes, fonts and Iconoir; other RichTextRenderer consumers keep their existing presentation. Search/type/refresh and entry actions use native disclosures. Search covers full writing/title/tags, composes with type, and resets explicitly. Initial failure, true empty, filtered-empty and retained refresh failure have distinct states. Count and heading share a row; normal phone writing visibility is measured against the actual footer, while large text may scroll vertically.

JournalDeleteDialog owns one reviewed snapshot, safe initial Keep entry focus, synchronous pending/duplicate/dismissal guards, inline rejection and deliberate retry. The same task survives resize. Canonical deletion checks current auth/task and wrapper ID/owner, payload ID/owner/book and reviewed payload updated_at before a new soft-delete. Matching tombstones acknowledge prior removal without another write; a rejected commit response attempts canonical tombstone readback. Same reviewed requests coalesce in this process. These are precommit/readback guards, not atomic cross-window compare-and-delete. UI teardown cannot cancel a driver write already handed off.

The hook returns `{ entryId, deletedLocally: true }` only after confirmation, invalidates older reads and removes the row immediately. Follow-up local-read/sync-start failure remains separate. Local-first publication excludes wrapper/payload tombstones. The notebook announces confirmed removal and restores next/previous entry focus, or Add Entry if none remains; Cancel restores its connected invoker. Articles receive temporary tabindex only for explicit restoration, removed on blur. Reader/book-scoped confirmed removed IDs suppress only their stale missing-selected-record hints, preserving route/hook identity and adjacent rows. Attachment garbage collection and undo are unchanged.

History is also a data consumer: unchanged readLocalHistory reads journal wrappers with includeDeleted:true and projects tombstones; useReadingHistory checks local state before restoring cached pages and after an online response. This source inheritance from42 was rechecked here. The existing35 History browser cases verify live entry/composition/Back; they do not establish new native storage or full delete-to-History durability. Quick journal inherits the read hook's tombstone filtering and retains its create/editor contract, exercised by the100 composer regressions. No other production JournalEntryCard owner was found.

## Final verification

| Check | Result |
| --- | --- |
| New notebook matrix |71 passes;31 intentional skips;zero unexpected/flaky |
| Existing composers |100 passes;56 intentional skips |
| Existing save/media |60 distinct passes:57 unchanged cases plus three corrected-copy retries |
| Actual History entry/composition |35 passes;one unsupported Firefox touch skip |
| Final browser total |266 distinct passes;88 intentional skips |
| Journal units |70 passes in seven files |
| Types |Actual client app/node and notebook/composers/journal-save/History fixture targets passed |
| Scoped lint/build |Zero warnings/errors in changed source/tests;production build passed |

The final one-line save-test wording adjustment passed its own lint/types; its original stored-record/single-write/cleared-draft assertions remain. The original60-case report retains three copy failures; the manifest explicitly maps their three successful retries. Earlier68/64/focused/interrupted runs overlap final cases and are not extra passes. Final reports are test-results/f13d2-complete.json, f13d1-f13d2-final-regressions.json, f13d2-journal-save.json, f13d2-journal-save-copy-retry.json and f13c-f13d2-final-regressions.json. The manifest records their hashes and per-case outcomes; its README provides fresh-checkout commands and isolated artifact outputs.

Nine original captures precede production edits. Final evidence hashes57 captures and38 geometry/style/touch measurements. Twelve distinct final views and two original views were manually reviewed across phone browser/native shims, tablet, desktop, landscape,320px200%,tablet200%,dark,paper,attachments and enlarged rejected review. Baseline font requests were awaited; final tests explicitly assert loaded font faces. The manifest hashes19 source/test/skill files, including LF-normalized hashes for cross-checkout use. The living journal/hook docs and UX skill are updated.

## Resolved diagnostics

- Baseline10 Chromium cases captured nine views and confirmed immediate deletion without review.
- The first focused smoke had three passes/one encoding-literal failure/one baseline skip. UTF-8 literals were corrected; the preserved pending/focus case passed. Fixture prefer-const lint was fixed without suppression.
- The first full matrix had64 passes/31 skips/four failures. Three account tests accidentally deferred the new reader's legitimate load as well as the old request; setup now resolves only new requests before switching and retains the old pending/no-delete assertion.
- The fourth failure was actual WebKit touch retargeting: Delete at y718 received pointer/touch contact; permanent article focus scrolled it to y535 before click targeted the article. Temporary restoration focus fixed the same tap. Final touch tests also delete the next focused article. The before-event record is retained.
- The first composition spent excess phone space on heading/caption/count. Its capture is retained. Final heading/count/action layout exposes the first writing line at normal phone text. The first aperture probe selected the whole shell instead of its footer; the corrected actual-footer assertion passed.
- A real selected-record probe reproduced a stale missing hint after confirmed deletion. The confirmed-ID presentation state fixed it without routing/hydration changes; the canonical selected fixture capability is explicit.
- The initial existing composer run was intentionally interrupted during source/visual refinement. The final100 passed. Save/media's three old-copy failures were corrected and passed in all engines with their original mutation/draft assertions.

## Local knowledge and limits

Final local AST graph:11524 nodes/25203 edges/805 communities. Obsidian:12320 notes, nine preserved pre-existing filename collisions,84 pruned obsolete generated notes. HTML:1691 cross-community edges. Three existing Gradle parse/partial-extraction warnings remain. The final test-literal AST update reported no topology change and left exports current. JournalDeleteDialog's note links to actual source L15. Census:39 routes/553 modules/styles/338 presentation/33 screens/301 components;52 presentation rows lack a source path. These counts inventory code and do not certify global acceptance. No semantic/API extraction, live database introspection, hooks or watchers were enabled.

Controlled browser repositories/runtime shims and emulated touch do not prove physical iOS/Android/old-WebView/IME, VoiceOver/TalkBack, native storage/live sync, cross-window atomicity, performance budgets, full-theme contrast, legal or release acceptance. The three native wrapper edits are excluded; no database/schema/RPC/dependency/native build/deployment or real social action occurred. Both [writing43](43-writing.md) frontend children have bounded evidence; whole F13/renewal acceptance remains open.

## Next action

Resolve the delivery commit containing47 from git log, then proceed with [F14 source preparation48](48-social-source-preparation.md) and its actual consumer trace. F14 is source-preparation-only in this commit. Continue main F14-F21 and open corrective/device/AT/performance/release gates without a routine approval pause. Preserve the verified notebook/editor/deletion contracts; do not restart completed composer work or infer whole-family completion from one fixture.
