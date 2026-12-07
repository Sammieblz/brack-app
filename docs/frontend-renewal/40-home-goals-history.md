# F13 — Home, goals, history and journal composition

Status: **F13a Home implemented/browser-verified; delivery authorized2026-12-07**, baseline `3e6ee0d`. Delivery is the commit containing this checkpoint and its manifest. Preserve unrelated Android/iOS wrapper edits. Full F13 remains open.

## Family boundaries

The family implements S05/S10/S12 and the F13 execution ticket, preserving query/service/domain rules. Do not close it from one Home fixture:

| Child | Production owners | Disposition |
| --- | --- | --- |
| F13a Home | Dashboard, ContinueReading, ReaderHud and actual reading/Journey/Goals invokers | Implemented/browser-verified within scope |
| [F13b Goals](41-goals.md) | GoalsManagement, GoalManager, GoalsSheet, useGoals | Source analysis only; next implementation |
| F13c History | ReadingHistory logs/journals, actual entry navigation/search/filter/Back context | Not started; preserve F11 progress corrections |
| F13d Writing | JournalEntryDialog, QuickJournalEntryDialog, RichTextEditor/Toolbar and attachments | Not started; preserve F01 save versus refresh contracts |

Each complete child receives Playwright/capture review, a durable owner contract/evidence, commit/push, then continued work. F14–F21 and remaining CR queues follow. Physical device/AT/performance/legal acceptance remains separately unverified.

## Source and consumer coverage

Graphify query `Dashboard ContinueReadingSection ReaderHud GoalsSheet` plus generated Obsidian notes and source identified the live owners. The broad query was truncated; incoming source imports and actual JSX, rather than its first nodes, established coverage. ContinueReadingSection/PrimaryContinueCard/SecondaryContinueCard were Dashboard-private owners and are replaced by `components/dashboard/ContinueReading.tsx`. ReaderHud renders only in Dashboard; other imports are types/tests. GoalsSheet remains outside header reflow. Actual progress and timer invokers include the new focus and existing DailyFocus/streak paths. Existing Book Detail/Library destinations are exercised in the Home fixture; destinations outside it remain receipts, not their visual acceptance.

Shared changes were traced: PullToRefresh has six other production callers (BookClubs, BookListManager, Feed, Messages, MyBooks, Readers), whose existing void result behavior is retained. Their broader outcome audit remains F19/CR. MobileHeader defaults notifications on for existing callers; only auth-loading Home opts out here. Global auth-loading notification adoption remains F15/CR. RewardFeedbackProvider and its actual HUD consumer have meaningful browser and lifecycle unit coverage; the old action-feedback fixture does not render that provider and is not proof of its behavior.

## Implemented behavior

The [living Home contract](../ui-home.md) describes current ownership; use it for continuation instead of repeating the audit.

- Custom book-focused reading area leads with title/author/cover/saved page and provider-owned Start/Pause/Resume. A different active book has explicit controls/Open active book; frozen and pending sessions do not invite conflicting starts. Log progress keeps its actual editor/save/focus contract. Unknown total pages stays unknown; failed cover URL falls back and a new URL can load.
- Other current books, Journey, insights and recent activity use labelled native disclosures. Reader-bound Router history state retains group context on detail→Back. No gesture is required, browser zoom/scroll remain owned by the browser, and no extra scroll coordinator is introduced.
- One always-mounted CSS auto-fit grid adapts to content width. Tablet portrait/large text stack; wider views compare reading and progress/groups. One connected Goals invoker/task survives reflow; account/auth replacement closes the prior draft.
- Goal summary states target and dates only. The dashboard core statistics source has no goal-period predicate, and GoalManager's current progress is literally zero. F13b owns progress correctness, mixed-unit totals and full forms; this Home slice removes unsupported derived progress instead of inventing it.
- Home loading/empty/no-current/cached/error/partial/Journey-error/expired/provisional/gamification-off states keep useful reading/navigation access. Manual refresh is keyboard reachable and scoped to reader/auth/mount. A newer live observation plus changed Home snapshot is needed for confirmed freshness; a resolved throttle without a fetch cannot signal success. False refresh results suppress pull success haptics.
- Streak protection has synchronous pending ownership, confirmed receipt separate from inventory refresh and ambiguous-outcome recovery. An old reader response cannot affect a new owner's pending intent or feedback. Confirmed protection cannot become failed spending after refresh failure; stale snapshots cannot invite another spend. Existing SQL profile/day locks and same-day idempotency are source-verified, with no RPC/schema/economy change or live server claim.
- Real HUD registration now restores its current DOM ref after StrictMode effect replay. Missing/offscreen/covered/detached targets become a static exact-amount notice; scroll/reflow/disclosure changes invalidate sampled endpoints. Arrival/completion dedupe and auth/account/background cancellation prevent obsolete feedback. No save/navigation waits for travel. HUD labels/amounts wrap within the new pane; inventory is Freezes owned, not protected days.

## Visual and contrast review

Baseline2 Chromium cases produced4 captures before edits. After captures use actual Dashboard/fonts/palette tokens, controlled read-model/service/device boundaries and real Timer/GoalManager/Reward providers; they do not mount the production ThemeProvider or prove SQLite/server/native behavior. The initial desktop capture was stretched; review led to the available-width grid. Later desktop/phone capture review exposed HUD truncation; labels now wrap using available pane width. The affected captures were re-exported after correction; final phone/browser/native, tablet, desktop, large-text, dark, paper and landscape views were reviewed.

Opaque HSL pair math for12 themes/24 modes is retained in `evidence/f13a/contrast-review.json`. Body foreground passes4.5 on opaque base backgrounds. New tinted reading metadata, date labels and plain links use foreground. Default Warm Sunset light's inherited primary label is2.8404 and primary text/ring on page2.7794; other primary/muted/ring failures are recorded. These are **required F20 release fixes**, not a contrast/conformance pass. Theme IDs/fonts/Iconoir are preserved. Shared native320px/200% navigation density remains CR10; individual Home actions remain tested, not whole-screen native acceptance.

## Verification and retained diagnostics

Final manifest/capture hashes are `evidence/f13a/verification.json`. Local ignored raw reports/traces/logs remain under `test-results`. Distinct cases must not be added to repeated follow-ups.

| Run | Observed result and disposition |
| --- | --- |
| Baseline |2 Chromium passes/4 captures before application edits |
| Initial smoke | Interrupted: fixture onboarding module omitted required exports; re-exported actual existing boundary |
| smoke-retry |1 pass/2 failures/2 not run: wrong timer stage and iOS synthetic hardware-Back assumptions; corrected actual identity stage/Android registration |
| smoke-owned / protection |5+5 passing overlapping targeted Chromium cases |
| behavior |35 pass/4 fail/2 skip: stale retry/title assumptions and actual StrictMode target bug; retained |
| diagnostic-fixed / motion-lifecycle |4 pass/1 fail then3 pass after fixing actual registration replay |
| final |65 pass/6 fail,4 intentional skips/54 not run after max-failures: stale confirmed-message strings and WebKit fractional HUD edge; all nine hit points and44px action constraints retained |
| final-v2 |121 pass/1 fail/7 skips; Firefox rejected invalid PNG fixture checksum |
| visual-cover-final |30/30 across three engines after valid CRC/body-foreground correction; overlaps29 passes and resolves the previous Firefox case |
| HUD units |Initial post-wrap40/42; two old style assertions required truncation/fixed columns. Corrected contract;9/9 HUD retry. Together with unchanged33 and38 domain/streak/confirmation checks:80 distinct passing units |
| Reading progress regressions |132/132 across all three engines, including actual Journey invoker/save/focus and Book Detail/correction/attachment cases |
| Session-entry regressions |30/30 across all three engines, including actual Home DailyFocus/streak, Journey and shared picker paths |
| Final HUD visual/motion |Initial20 pass/2 failures/17 not run:320px/200% exposed fixed22px icon circle around rem-scaled icon. Corrected circle sizing;39/39 affected cases then passed across three engines, overlapping existing cases |
| Client/fixture types |Passed after current source changes |
| Scoped lint |Passed with only two proven pre-existing Fast Refresh mixed-provider/hook export warnings; no errors/suppressions |
| Production build |Passed22.33s;125 precache entries/4012.59KiB; inherited chunk/tool warnings retained |
| Shared header/menu regressions |12/12 across three engines: destination menu, responsive search/task focus, header replacement and width-only reflow |
| Graph/vault/census |Local AST11150 nodes/24359 edges/771 communities;11921 Obsidian notes and HTML verified;39 routes/539 modules/styles/331 presentation/33 screens/294 components/51 without static source path |

The invalid image had stored IDAT CRC4022310875 versus computed4020414299. It is fixed in the new decoding test fixture; unrelated upload fixtures using that old byte sequence are not browser image-decoding proof. Cover behavior tests retain an actual404 fallback and successful new-source naturalWidth assertion.

## Continuation

Commit/push the explicit Home slice without native wrapper edits, then proceed immediately to F13b/checkpoint41. The122 distinct new Home cases exclude the2 historical baseline captures; follow-up passes overlap and are not added. Existing regressions total174 (132 reading progress +30 session entries +12 shared header/menu). Do not restart acquisition or silently close unimplemented F13/remaining main tickets.

Graph update reported completed writes but exited1 through the PowerShell warning wrapper for the same three Gradle parser warnings. Cluster-only and HTML export exited0. The redirected Obsidian attempt exited1 without diagnostics after writing some notes; a direct retry completed with exit0 and reported11921 notes. Readback verified actual ContinueReading/ReaderHud notes and11921 Markdown files. No model labeling/API extraction/watchers/hooks were enabled. Generated graph/vault outputs remain local and ignored.
