# CR10c + F13c2 — Reachable reading content

Status: **source/visual finding and implementation plan only; no application changes**. Finish CR10b/checkpoint44 and its commit first. Batch CR10c (shared height/clearance) with F13c2 (actual History top composition) only if both are completed and verified. These are concrete remaining mobile reading-space issues, not replacements for F13d/F14-F21. Continuous implementation/commits and pushes to github.com/Sammieblz/brack-app on frontend-renewal are explicitly authorized.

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

Next after CR10b: establish the actual bounds/failures, then implement the complete CR10c height/clearance correction and F13c2 History composition. Keep separate acceptance dispositions and complete both before a combined commit. Continue F13d1/checkpoint43 immediately after this batch; do not expand into a general header redesign or leave Writing unowned.
