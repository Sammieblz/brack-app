# CR10c + F13c2 — Reachable reading content

Status: **both implementations complete and browser-verified within the scope below; delivery authorized**. Parent navigation is committed/pushed as `36672e5`; delivery is the commit containing this checkpoint's final manifest. CR10c owns shared height/clearance and F13c2 owns actual History composition; both verification boundaries passed before the combined delivery. These are concrete mobile reading-space repairs, not replacements for F13d/F14-F21. Continuous implementation/commits and pushes to github.com/Sammieblz/brack-app on frontend-renewal are explicitly authorized.

## Observed issue and verified ownership

The reviewed CR10b [844×390/200% Library capture](evidence/cr10b/after/chromium-landscape200.png) shows the header occupying nearly all space above navigation, with no book content initially visible. The nav geometry report gives its own height/main size; it does not measure the header. Before changing code, prove actual header/main bounds, sticky paint coverage and reachability after scrolling/focusing real content. Do not infer keyboard or a physical tablet from this fixture.

Source NativeHeader.tsx renders a sticky header with stable in-flow height; MobileHeader.tsx uses the same measurement owner. useAppHeader publishes the complete border-box height as --app-header-height to the nearest marked main scroller. That measurement drives scroll-padding/focus clearance. Its ResizeObserver currently observes only the header. MobileLayout already owns the main/viewport/focus/utility lifetimes. Reuse these owners; do not add another page scroller, viewport store or keyboard inference.

Graph query useAppHeader and incoming JSX search identify exactly two production hook consumers, MobileHeader and NativeHeader. The production JSX owners below contain one or both header families; source reachability does not prove every loading/error/permission branch has the same header. Inspect those branches and assign a disposition before closing shared coverage.

| Screen owners from current source | Required disposition |
| --- | --- |
| MyBooks, Dashboard, BookDetail, ReadingHistory, GoalsManagement | Actual reading/list/task entries plus source branch audit; representative normal/short/large-text behavior and visuals |
| AddBook, EditBook, ScanBarcode, ScanCover, ProgressTracking | Preserve forms, camera overlays and draft/focus/back owners; actual entry regressions where shared behavior changes |
| Achievements, Analytics, BookLists, BookListDetail | Preserve secondary rails/HUD, anchors, scroll restoration and local actions |
| BookClubDetail, BookClubs, Messages, Feed, PostDetail, Readers | Preserve composer, nested overlay and keyboard clearance; do not infer coverage from a bare header fixture |
| Profile, Settings, UserProfile, ReviewDetail, Reviews | Preserve category/detail/account/loading/recovery and current task guards |

These are25 screen files. Other custom or headerless branches remain in checkpoint20’s route matrix and the main family tickets; this hook change cannot certify them.

## F13c2 — Actual History composition correction

The subsequent actual History regression capture exposes an earlier missed visual issue: at320px/200% the secondary “Reading, day by day” h2 is squeezed beside an enlarged Refresh action and paints outside its available text column. Its multi-line height delays the actual timeline. Root overflow and record-body width checks passed, but did not establish this heading’s legibility. This is reopened composition acceptance, not a failure of the reader/window/save contracts verified in F13c.

Source ReadingHistory.tsx has an existing page h1 plus this large decorative h2, then search and two verbose tab/count labels. Consider removing redundant headline/copy, retaining a correctly ordered accessible timeline heading, concise collection controls and full-width search. Group optional refresh with the existing filter/source disclosure if that is the clearest action hierarchy. Counts must still mean loaded entries; errors/retry and local/online freshness remain explicit. No query, paging, auth, record destination, correction/editor or retained-window ownership changes are authorized for this presentation correction. Read the actual tests before moving a control and update its entry interaction without removing assertions.

Capture real text ranges/control bounds, not just element boxes or root overflow. Verify full words, independent search space, readable count labels, reachable refresh/retry, no title/action overlap and actual timeline access at normal/large text. Preserve keyboard/focus, selected collection/search/filter/window context and reader isolation. Run the complete History regression plus actual BookDetail/correction/editor handoffs if affected. Record comparison captures and exact outcomes for this child separately from shared-header coverage.

## Candidate bounded correction

Keep the header's box stable. When its measured height consumes too much of the actual main scrollport, let that same header scroll in normal flow instead of remaining pinned over content. A half-scrollport threshold is a design candidate to validate, not a measured UX law. Ordinary sufficiently tall windows should retain existing stickiness. Never change the header height in response to scroll position; F09’s anchoring feedback-loop repairs must remain.

The existing header measurement hook is a possible owner for observing both header and main size, selecting an explicit flow attribute, and publishing zero sticky clearance while flow is selected. Preserve nearest-owner semantics, previous-property cleanup, StrictMode and observer disposal. Flow/sticky changes must not restart route/tasks/controllers or change header box height. Check focus reveal when footer/viewport/text/window changes alter the mode without changing the header's border box. Source and live tests must establish that behavior before selecting this implementation.

## Complete verification boundary

Capture/prove the old short-window failure first. Verify actual Library reading links/actions after scroll, real History→record→Back context and BookDetail primary tasks; include both header families, native/browser/PWA/sidebar, long titles,320px200%, landscape390px-high and tablet split-window-like heights. Test sufficient-height windows retain stable header geometry. Test anchors and keyboard focus clear the actual pinned area, task DOM/drafts/caret survive reflow, and no scroll-driven measurement/collapse loop returns. Keep native edge/pinch/IME/AT claims bounded by their real evidence.

Use meaningful useAppHeader units for nearest owner, border-box measurement, owner-only resize, zero-size/transient geometry, threshold changes, no scroll subscriptions and cleanup. Run relevant existing shell-scroll, adaptive, inline-return and actual reading/task consumer regressions sequentially, with independent artifacts. Types/lint/build, visual review, local final graph/vault/census, living shell/scroll docs and a durable manifest/local commit complete this child.

Original sequence, now completed for this batch: establish the actual bounds/failures, then implement and verify CR10c height/clearance and F13c2 History composition. Separate acceptance dispositions are retained below. Continue F13d1/checkpoint43 after delivery; do not expand into a general header redesign or leave Writing unowned.

## Implementation and verification history

Baseline observations are now proven: the short landscape sticky header covers the real reading Link even after scrolling, and History's secondary heading paints outside its column. The initial baseline used a Button role for Log progress; source confirms it is a Link. That original1-fail/1-pass diagnostic is retained, and the corrected Link-only retry passed. There are2 distinct successful before-state cases, not3.

useAppHeader now observes its header and nearest main scrollport, keeps the existing box stable, releases stickiness/clearance when the header exceeds half the available main height, retains mode through zero-sized transient layout and ignores obsolete observer deliveries. A scoped published-layout event coordinates existing MobileLayout focus reveal after measurements settle. Contact tracking is shared across resize effects; held pointers/intentional scrolling retain priority. Custom unmanaged headers keep the legacy resize fallback. No scroll-driven collapsing, competing viewport store, router or device API is added.

History removes its redundant headline, retains a named semantic timeline/heading, uses concise visible collection labels with the existing full accessible names/loaded counts, groups Refresh with filters/source information, and gives Clear search its own44px target and return to the input. Fixed thumbnail/gap dimensions preserve writing width when text scales. The screen-reader heading sits outside the spacing stack so it does not create an invisible32px gap at200%. Data/query/cache/record/destination ownership is unchanged.

Header smoke passed2 Chromium cases (formerly covered action and owner-only focus/caret reflow). Header/scroll/navigation/native-header/shell unit follow-up passed46 across5 files. The initial33-case unit run failed two test assertions: the old one-observer expectation and a new spy assertion that included its initial call; both are corrected without removing measurement/cleanup requirements. History's compact200 smoke passed after actual search/clear focus, keyboard options, refresh and selected-record checks.

Two initial History probes used record0 as the first row; the fixture sorts record1 one minute later. The actual first row is now selected from DOM chronology. Large text may legitimately scroll vertically; the new criterion uses normal-text initial access and one half-scrollport movement at200%, rather than an unplanned requirement to fit every enlarged control above the initial fold. The original failed probes remain diagnostic evidence. This does not waive clipping, readable labels or action clearance.

Next: final new three-engine behavior/geometry/touch/contact/reflow matrix, full History matrix, appropriate existing shared-header/scroll/reading consumers, actual types/fixture types/scoped lint/build, reviewed before/after evidence, final local graph/vault/census/contract/skill and combined commit/push. No final matrix/build/census or new commit is claimed yet. Preserve all three native wrapper edits. F13d Writing is next after this bounded batch.

## Historical verification interruption — 2026-12-10

The final formatting/full-matrix command did not execute. Automatic approval review reported a usage limit; it explicitly did not determine that the action was unsafe. Do not bypass that check. No commands remain running, and this batch is uncommitted. User permission for commits and pushes to the specific frontend-renewal remote persists; no repeat permission request is needed.

The 46-unit pass and focused header/History browser passes predate the final unmanaged-header fallback and additional page-error/contact/touch assertions. Those last bytes still need formatting, actual app/fixture types, lint, the new three-engine matrix and full History/shared-header regressions. No production build, current-batch census, final AST/Obsidian refresh or final evidence manifest has passed for this batch. Generated graph/vault currently belong to committed CR10b and are stale for these working changes.

Resume from the exact rejected command: format MobileLayout.tsx and reading-space.spec.ts, then CR10C_RUN=full with tests/playwright/reading-space.config.ts. After resolving any actual failures, run the recorded existing consumer suites sequentially with independent outputs, final checks, evidence/docs/skill/census/local graph/vault, and a scoped commit/push. Exclude android/app/capacitor.build.gradle, android/capacitor.settings.gradle and ios/App/Podfile. Do not start the Writing implementation until this current batch is fully verified.

## Resumed verification history — 2026-12-10

The approval service resumed; the historical interruption above is resolved. Formatting, actual client/node types, the new fixture types and scoped zero-warning lint passed against the final implementation. The five-file unit set passed46/46. The complete new three-engine reading-space matrix passed41 with7 intentional skips (six historical baseline cases and unsupported Firefox touch). The full existing History matrix passed116 with10 intentional skips. Reports/logs are retained under test-results/cr10c-* and test-results/f13c-cr10c-regressions.json; these are local diagnostic artifacts, not yet the final tracked manifest.

The shared shell-scroll matrix is running next, followed sequentially by adaptive shell, BookDetail, reading progress, semantics and inline return consumers. Build, visual comparison, final census/Graphify/Obsidian, maintained contracts, final manifest and commit/push remain. Current code is uncommitted; do not start Writing or claim this batch shipped before those checks finish.

Production build passed. Visual review exposed black text in an early dark-theme capture. Three local probes traced this to an active inherited color transition (the existing universal transition), and observed the same rows settling to the correct theme foreground. This is not evidence of a permanently black text rule. The History composition test now waits for observable descendant theme color and checks contrast against its actual opaque ancestor before captures. Rerun the final History matrix and replace the preliminary captures; retain the probes as diagnostics. Universal inherited color transitions remain explicitly owned by the later motion audit, rather than adding an unproven global override here.

Shared shell-scroll passed198/198 in one invocation. Final fixture types and changed History lint passed after the color assertion; its targeted dark log/journal cases passed2/2. Census is548 modules/styles,333 presentation,33 screens,296 components,39 routes and52 presentation rows without a static source path. Final local Graphify update, unlabelled clustering, Obsidian and HTML exports all exited0:11,420 nodes/25,041 edges/778 communities;12,186 vault notes,12 conflicting notes preserved and73 obsolete generated notes pruned; aggregated HTML has1,677 cross-community edges. The three known Gradle parse warnings remain. The generated useAppHeader note reads back the current source atL6. No semantic/cloud extraction or watcher was enabled. Final History/adaptive/BookDetail/progress/semantics/return matrices are running sequentially; don't add overlapping diagnostic passes to their distinct results.

## Final acceptance and exact continuation

[Final manifest](evidence/cr10c/verification.json), [reproduction](evidence/cr10c/reproduce.md), [source dispositions](evidence/cr10c/header-consumers.md) and [visual review](evidence/cr10c/visual-review.md) supersede the historical in-progress/interruption notes above. All command sessions completed; no approval-service blocker remains.

| Verification | Final outcome |
| --- | --- |
| New reading-space matrix, three engines |41 passed/7 intentional skips |
| Existing History, including final theme readiness/contrast |116 passed/10 intentional skips |
| Existing shared shell-scroll |198 passed |
| Existing adaptive shell |63 passed |
| Existing BookDetail |75 passed |
| Existing reading capture/correction |132 passed |
| Existing frontend semantics |63 passed |
| Existing inline return |21 passed |
| Header/scroll/navigation/native-header/policy units |46 passed across5 files |
| Actual client app/node types, final fixture types, scoped lint and production build |Passed |

This is709 ordinary browser passes:41 new cases plus668 existing regression cases. The17 skips are15 historical baseline cases and2 Firefox touch-capability cases. There are no unexpected failures or flaky results. Preliminary116-case History and targeted retries overlap the final suites and are not added again. No CR10b Windows WebKit expected-failure gate is closed by this different suite.

The final export contains212 after captures (50 reading-space/162 History), hashed in captures.json;16 representative after images and the two original before comparisons were reviewed. Final History captures replace the preliminary transition-state images. The separate color-transition diagnostic remains for F19. Theme/font/Iconoir, query/window/record/save ownership, routes and footer navigation remain with their existing owners. Source dispositions cover25 screen files/46 header calls; source-only rows are not runtime-certified screens.

Physical native/old-WebView/IME/AT, live backend/SQLite, performance, full-theme contrast/legal/release acceptance and broader corrective work remain open. Preserve the three native wrapper edits outside this commit. Commit/push this bounded batch and continue F13d1 in [checkpoint43](43-writing.md): collect the actual full/quick editor baseline, then complete the writing-first composer with live BookDetail and timer-prompt handoffs. F13d2 notebook/deletion follows, then F14-F21 and remaining corrective gates. No further user permission is needed for ordinary implementation, tests, commits or the explicitly authorized frontend-renewal push.
