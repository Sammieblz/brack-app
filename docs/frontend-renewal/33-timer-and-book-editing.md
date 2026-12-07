# F11c reading sessions and F11d book editing

Status: **Implemented and browser-verified within scope; delivery authorized2026-12-07.** F11c/F11d implementation is committed in `31ebf35`; closeout fixes/evidence dated2026-12-06 are included in the delivery commit containing this record. No full F11/native/AT acceptance is claimed.

Baseline: `6e68b57`, clean worktree at start. This commit includes F11b; checkpoint32's previous uncommitted status is historical. User authorizes proceeding with more than one complete ticket, with Playwright and a review stop before committing.

## Scope and ownership

- F11c / S09: real timer provider, shell session controls, Header and Quick actions book picker, recovery, account ownership, completion retry and journal handoff. Preserve timestamp-based elapsed arithmetic and timed-session service semantics. Native notification actions remain supported; physical device acceptance remains separate.
- F11d / S08 EditBook child: reconstruct the actual editor into clear reading/metadata groups; preserve optional fields, date semantics, offline ownership, media drafts and Back protection. Preserve concurrent reading progress through changed-field updates. This does not close AddBook/discovery (F12).
- Root owns session presentation, app-owned picker, integration, browser verification and this ledger. Delegated bounded work: timer lifecycle/helper, EditBook/helper/service guard, deterministic browser fixture. All changes share one checkout and are reviewed together.

## Evidence reviewed before implementation

Read delivery/UX skills, Graphify existing-index workflow, root AGENTS, plan09 F11 and plan05 S08/S09, reading feature reference and overlay/shell/feedback contracts. Queried existing local Graphify for TimerContext/FloatingTimerWidget/EditBook and consulted generated Obsidian source notes; actual source and consumer search resolve omissions. `TimerModal` and `MiniTimer` in older handoffs do not exist in this checkout.

Source findings:

1. Timer elapsed arithmetic already uses timestamps. Preserve it. Timer persistence and recovery are global/unowned; auth changes can expose another reader's timer. Async permission/confirmation/save work needs owner and session validation.
2. Provider lacks a shared pending lock and durable completion-attempt stages. Session-create success followed by book-update failure must not repeat the logical session or manufacture a new duration. Errors need a visible retry state, beyond a toast.
3. Header uses a generic popover with a nested fixed-height list; Quick actions duplicates the picker. Both should invoke one stable app-owned task, with rows composed for reading and responsive geometry inherited from the existing tested overlay owner.
4. Session details currently finish immediately and recovery silently clamps invalid minutes. Provide an explicit timed-session review and strict recovery input, with pending/back guards and stable retry.
5. EditBook loads remotely despite a local repository, submits its full opening snapshot, and uses lossy numeric parsing. A title-only save can overwrite newer reading progress. Upload completion can overwrite another draft change. Consolidate responsive field owners and protect async ownership.

Official docs consulted this pass: [Ionic list](https://ionicframework.com/docs/api/list), [Ionic item](https://ionicframework.com/docs/api/item), [Capacitor 7 App](https://capacitorjs.com/docs/v7/apis/app). Ionic modal URL returned403; do not claim a fresh read. Existing F06 integration evidence still governs router/overlay ownership. Component choice will be recorded against the implemented surface, not inferred from library availability.

## Historical validation ledger (superseded by closeout below)

- Existing source baseline browser capture: prepared 10 phone/tablet cases using actual TimerProvider, Header, FloatingTimerWidget, BookDetail/Dashboard and EditBook. Fixture port8106. First command used an invalid Playwright argument ordering; corrected. Sandbox process spawn then returned EPERM; local browser run retried with scoped escalation. Results pending.
- New fixture TypeScript: passed (fixture agent).
- Implementation tests, browser matrix, visual inspection, source census and refreshed Graphify/Obsidian: pending.

## Implementation checkpoint (before final matrix)

- Ten baseline captures secured: phone/tablet session, recovery, editor and picker/empty picker. Initial picker lookup incorrectly assumed a Dashboard header entry (four failures); corrected to actual Library Quick actions at390 and NativeHeader at834, then four passed. Existing entries were not fabricated or removed.
- Added one app-owned `ReadingSessionTasksProvider`, custom flat book rows, a calm measured shell timer strip, and explicit paused finish review. Existing Radix adaptive geometry remains the sole overlay/focus/Back owner. Ionic list/item composition informed flat rows; their additional runtime adds no required behavior to this native HTML list. No Ionic package/CSS/router added. No new animation, gesture recognizer, timer arithmetic or schema introduced.
- Provider now owns account-scoped storage and frozen completion; recovery uses strict minutes and explicit discard. Capacitor adapter distinguishes notification tap from the registered Finish action and validates owner/session. Post-session journal is tested as the actual next task.
- Editor now has Book essentials and Reading details, with optional Edition and series, Cover image, Notes and tags. One field owner across widths; changed-field saves, stale operation guards and retry-preserving media.
- Initial timer Chromium27 cases:25 pass, two test defects (restored button correctly says Retry save; a test's beforeunload restored an intentionally deleted fixture key). Corrected test setup/selector. Initial editor Chromium23:22 pass, one incorrect confirmation role selector under correction. These runs are diagnosis, not final acceptance.
- Independent source review found stale widget-local pending lock, same-book picker not closing, frozen recovery autofocus on disabled input, and journal return to removed timer invoker. Corrected with targeted browser regressions. Visual inspection found narrow footer buttons and tag-label compression at200% text; corrected before final captures.
- Initial focused units: timer52, editor59, presentation14. Final combined run/count remains pending. Client types passed; fixture types/lint passed. No physical native or assistive-technology acceptance implied.

## Historical continuation checkpoint

Do not mark either child complete until actual states and parent entries have been exercised. Baseline is complete. Remaining: final timer/editor/Journey+Dashboard entry matrix, affected existing shell/reading regressions, final types/lint/build, source census, Graphify update and Obsidian export/readback, living contracts and evidence. Preserve failed attempts in the validation record; count distinct cases rather than summing retries. Final handoff must link durable screenshots and list device/AT/live-service limitations. Stop for user review, with no staging or commit.

## Resumed closeout ? 2026-12-06

The code and 56 captures were committed by the user in `31ebf35`. The older ?uncommitted? summaries are stale and will be reconciled at this closeout. Existing user changes in Android Gradle and iOS Podfile are outside this frontend scope and are preserved.

Read back the actual saved reports: the original three-engine matrix had187 passes/five failures; the unchanged editor readiness retry passed1/1 and final affected subset passed66/66. Taking the latest result for each file/title/project gives **201 distinct passing browser cases**, without adding overlapping retries. The original failures remain part of the record.

Remaining work before review: primary-button contrast correction and three-engine visual checks, existing shell/reading regressions, final type/lint/build checks, local graph/Obsidian readback and durable verification manifest. No F12 implementation begins during this closeout.

Contrast regression first reproduced the actual default Finish session label at **2.8400014367340076:1** (`f11c-contrast-before`, one expected diagnostic failure). Scoped CSS now uses the foreground/background pair with an orange inset accent, matching book-editor action treatment. The new check measures normal/hover Finish and Save actions in default, dark and paper fixture palettes. This is a bounded color check, not an accessibility-conformance claim.

### Additional regression findings

The first existing-shell run passed14/18. Three editor failures were a stale test boundary: `adaptive-shell/data.ts` authenticated `shell-reader` while the reused collection rows belonged to `shell-scroll-reader`. The fixture repository now returns its local book under the fixture's current owner; production ownership checks remain strict. A six-case follow-up passed five, leaving one reproducible Chromium overflow.

At320px with200% text and the browser's vertical scrollbar, Library's inline Quick actions wrapper and a reading-status word extended about4px outside its actual305px scroller. Diagnostics identify the overflowing elements without relaxing the original bounds assertion. The inline control now has a bounded, shrinkable wrapper and wrapping label; reading-row metadata paragraphs allow long-word wrapping. Existing touch sizes, actions and text remain present. The full18-case affected shell rerun verifies this correction in all three engines.

## Final closeout checks - 2026-12-06

| Check | Command / report | Actual result |
| --- | --- | --- |
| New timer/editor/entries matrix | `F11C_RUN=final`, reading-session Playwright config |187 passed/five failed out of192; original results preserved. |
| Editor unchanged readiness retry | `F11C_RUN=readiness-retry`, obsolete-upload Chromium case |1/1 passed; original readiness timeout did not reproduce. No exact environmental cause inferred. |
| Affected timer/account/picker follow-up | `F11C_RUN=verified`, session + entries specs, exclude composition/real picker/touch/Dashboard/Journey titles |66/66 passed across three engines. Resolves journal close focus and reload readiness failures; includes stored recency and two new picker states. |
| Contrast and final composition | `F11C_RUN=closeout`, `npx playwright test --config=tests/playwright/reading-session.config.ts --grep="session composition|primary actions retain|picker empty state|touch tablet"` |39/39 passed, no skips. Includes three new engine-specific contrast cases. |
| Existing shell | adaptive-shell config, grep `active timer|timer controls|320px with large text|real form keeps|width-only reflow` |First14/18; diagnostic follow-up5/6; final18/18 passed. Reports copied to `f11c-shell-closeout.json`, `f11c-shell-followup.json`, `f11c-shell-verified.json` before the static shell report could be overwritten. |
| Existing reading capture | `F11B_RUN=f11c-closeout`, reading-progress config, grep `save from|pending capture|partial book failure|ambiguous committed capture|correction retains draft|correction failure|account change during correction` |27/27 passed across three engines; retained log identity, drafts, account invalidation and local page behavior. |
| Focused units | `npm --workspace @brack/client run test --` the15 files listed below |149/149 passed. |
| Quick actions existing suite | Same command, `src/components/FloatingActionButton.test.tsx` |Initially13 failed from absent picker provider; next12/13 passed. Diagnostic synthetic-dialog focus assertions also failed. Replacing that synthetic dialog with the real ConfirmDialogProvider yields13/13 passed, including retained picker/focus after Keep current. |
| Types | `npm --workspace @brack/client run check-types`; `npx tsc -p tests/playwright/tsconfig.reading-session.json --noEmit` |Passed, including final fixture check. |
| Lint | Direct ESLint on affected production/session/editor/test files; final Quick actions + fixture/test changes |No errors. The broader pass retains one existing TimerContext react-refresh export warning. |
| Production | `npm --workspace @brack/client run build` |Passed:4319 transformed modules,129 precache entries,3994.47KiB. Existing stale browser data, transform deprecation, ambiguous Tailwind easing, mixed sync-engine import and large-chunk warnings remain. No measured performance improvement claimed. |
| Repository formatting | `git -c core.safecrlf=false diff --check` |Passed. |

The149 unit cases run in: `contexts/TimerContext.test.tsx`, `lib/sessionCapture.test.ts`, `services/timerNative.test.ts`, `components/JournalPromptHandler.test.tsx`, `services/timerSession.test.ts`, `lib/bookEditor.test.ts`, `utils/offlineOperation.book.test.ts`, `utils/offlineOperation.journal.test.ts`, `screens/EditBook.back.test.tsx`, `components/dateFieldContexts.test.tsx`, `components/skeletons/ReaderLoadingContracts.test.tsx`, `components/FloatingTimerWidget.test.tsx`, `components/ShellUtilities.test.tsx`, `components/NestedReaderLoading.test.tsx`, `hooks/useJournalEditor.test.tsx`, all under `apps/client/src`. Quick actions adds13 cases in a16th file: **162 distinct passing units**.

**Counting:** the latest result per file/title/project across the original final matrix, readiness retry, verified subset and closeout matrix gives **204 distinct new browser cases**. Existing shell18 + capture27 give **45 existing regressions**, separately counted. Rerun totals are not summed as additional scenarios. The [durable manifest](evidence/f11c/verification.json) preserves report summaries and latest per-case outcomes; raw diagnostic reports/traces remain in ignored `test-results/` locally.

## Visual review and scope limits

Retained evidence has10 before and47 after PNGs. Twenty-eight affected session/coarse-tablet captures were replaced after the contrast fix. Inspecting phone review, dark session and compact200 actions confirms the foreground/background treatment and width-filling actions. Existing editor tag wrapping and short-height task scrolling remain covered by saved composition tests/captures. Fonts/themes/Iconoir remain intact. Controlled iOS/Android inputs are runtime fixture profiles, not physical devices.

The added compact200 Library capture exposes an **existing global ScrollToTop overlap** when utility/tab occupancy leaves very little content height. It is explicitly carried under CR10/F10 global shell acceptance in20; the horizontal overflow fix does not close that different floating-control geometry requirement. No entire-screen visual acceptance is asserted from the bounds tests.

Physical iOS/Android/tablet lifecycle, OS notification delivery/permission actions, native IME/safe areas/system gestures, actual AT and legal conformance, cross-window/repository-driver/live-sync behavior, tablet panes and performance measurements remain open under their original owners. Frozen local completion/readback is not an exactly-once distributed transaction.

## Knowledge graph and durable handoff

Final local commands: `graphify update .`, `graphify cluster-only . --no-label --no-viz`, `graphify export obsidian`, `graphify export html`. All completed with no semantic/cloud extraction or model-backed labels. Final graph:10,790 nodes,23,764 edges,709 communities; Obsidian export reports11,494 notes. Five conflicting pre-existing notes were preserved rather than overwritten. Three existing Gradle parser warnings remain (app/build.gradle:3, app/capacitor.build.gradle:5, build.gradle:27); no native build result is inferred from AST extraction. HTML uses709 aggregated community nodes and1,536 cross-community edges.

Read back generated TimerContext, ReadingSessionTasks.tsx and EditBook() notes: their source_file links resolve to the actual provider, shared picker and editor. The export is a source-navigation aid; this checkpoint and living contracts carry behavioral evidence. Final source census:39 routes,533 modules/styles,327 presentation entries,33 screens,290 component modules and50 presentation entries without an import path from the entry (not proof of unused runtime code). It was regenerated against31ebf35 and the current scoped worktree.

README,09,11,20,33, the session living contract, fixture README, source census and verification manifest now identify the same review stop. Existing delivery/UX skill routing to the session and editor contracts was already committed in31ebf35; no extra competing skill was added. The Quick actions suite now uses the actual picker/confirmation owners, preventing its old synthetic harness from asserting obsolete structure.

## Next bounded action

The user authorized finishing and merges on2026-12-07. The verified closeout is delivered on frontend-renewal in the commit containing this record; implementation already committed by the user remains historical in31ebf35. The next implementation is **F12 add/search/scan/import**, beginning with the actual acquisition entry/consumer census and its existing service contracts. Do not reopen F11a-d from old baseline findings or treat AddBook/scanning as covered by EditBook. Preserve the documented CR queues and physical-device gates.

## Delivery authorization - 2026-12-07

The user approved finishing and permitted merges. Reviewed the current patch and durable report/capture hashes; no implementation changed after the recorded passing checks. GitHub reports no open PR with head frontend-renewal. Deliver this bounded closeout directly on the existing branch. No target branch was selected for the wider, unfinished renewal; no main-branch merge or release is claimed. Pre-existing Android Gradle and iOS Podfile edits remain outside this commit. The authorizing instruction supersedes the prior review-stop language preserved in historical evidence.
