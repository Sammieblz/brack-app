# F12a - Catalog search and acquisition-method continuity

Status: **Implemented and verified within scope; continued delivery authorized (2026-12-07).** Baseline `117885a`. Pre-existing native wrapper edits are preserved. Follow the delivery/UX skills and original S07/F12 requirements; do not infer completion of all F12 from this child.

## Delivery boundary

F12a reconstructs BookSearch and verifies its only production parent, AddBook. Cover/title/author/edition rows replace generic card/badge stacks and nested result scrolling. Search retains its query/results when changing methods; `query` links and cover-scan `search` links both prefill. Clear idle/loading/empty/error/retained-results/cache states, latest-request ownership, and serialized row actions are required. Preserve themes, fonts, Iconoir, existing search cache/API and duplicate identity rules. No new router, dependency, camera implementation or domain mutation semantics.

Remaining F12 children: F12b manual/review form with numeric validation, durable reader-owned draft and save lifecycle; F12c barcode and cover OCR/hardware lifecycle; F12d import presentation through Settings DataBackupSettings and its existing preview/commit service. These are full separate tasks, not partial work claimed as delivered here. F12a leaves current manual form/scanner/import behavior intact except search-tab retention and URL prefill.

## Source evidence and consumer disposition

- Graphify query found AddBook, ScanBarcode, ScanCover, BarcodeScannerFlow and scannerBookFlow; read back generated AddBook() note and verified source. Existing acquisition service contract: docs/reading/book-acquisition.md. Original spec:05/S07, execution09/F12.
- BookSearch is rendered only by AddBook in production. Tests/fixtures are not additional production consumers. Manual form owns its values above method tabs; BookSearch currently unmounts when switching methods. Preserve its task without force-mounting the camera.
- ReviewCard, Reviews and ReviewDetail link to `/add-book?query=...`; AddBook currently consumes only `search`, losing those queries. Cover OCR emits `search`; barcode no-match emits `isbn`. Preserve ISBN/manual and scannedBook state behavior.
- Library header/empty/bookshelf, NativeHeader, Quick actions, Dashboard and empty reading picker enter the existing add/scan routes. They remain source-verified unchanged entry links; browser evidence must say which actual parents were rendered.
- Existing search has no explicit idle/empty/error content, collapses errors into toasts, drops cache freshness, permits late older results, and presents truncated centered book cards with nested scrolling. Scope owns those findings completely.
- Existing manual create auth/account handling, lossy numeric parsing and route-to-scan draft recovery require F12b/c; do not call them fixed by search request ownership. Import remains separate from book metadata search.

## Verification checkpoint

Use actual AddBook, BookSearch, shell/Back/confirmation primitives in a local fixture on8107. Control only API/repository/device responses; no live account writes. Capture baseline phone/tablet before source changes. Test all search states, out-of-order responses, unmount invalidation, initial-query changes, duplicate View book, single pending Add, rejected Add retry, method/width continuity, keyboard, large text, palettes and reachable actions. Then run relevant existing tests, types/lint/build, visual review, source census and local Graphify/Obsidian refresh. Record actual counts/failures and evidence limits; stop at a complete verified child.

## Implementation and diagnostic checkpoint

- Baseline runner first had a fixture API prefix alias that incorrectly matched `/books`; stopped the run, made the alias exact, then both Chromium phone/tablet baselines passed before production edits.
- Replaced BookSearch's generic card/badge stacks and nested max-height scroller with a semantic edition list and normal-flow actions. Removed the AddBook outer card/entry animation and skinned the existing method tabs as a flat selector; manual field/service semantics remain unchanged.
- Search now has request generations, explicit UI cancellation, retained results on refresh/failure, cache/stale copy, serialized row actions and local error feedback. Cancellation ignores a late response; it does not abort a service transport that exposes no AbortSignal.
- `search` and `query` URL parameters both prefill the actual search; force-mount only the search task across method changes. The scan tab retains ordinary unmount/cleanup behavior. Camera access remains in its existing hook.
- Chromium pilot17/17 and full three-engine matrix51/51 passed. Input-specific keyboard/touch cases are being verified separately. Original AddBook/loader units10/10 passed. Expanded units initially16/21: a beforeEach returned the mocked function, which Vitest interpreted as a cleanup callback and invoked after rejection tests. Changed the hook to return void;21/21 passed across four files. No product error was swallowed to produce that result.
- Visual review found the shared TabsList shadow still applying to the custom selector; removed it before the final51-case captures. Retained the existing Inter/Merriweather/Playfair faces and theme tokens. New action labels meet4.5:1 in the tested fixture palettes.

## Input failure investigation and shared-shell correction

The first six input checks passed4/6: Firefox lost focus when a pending Search button became natively disabled, and WebKit lost a Review details tap after changing methods and expanding. The next run passed5/6 after replacing native search-disable with aria-disabled plus a synchronous pending-query lock. An added unit proves repeated submits are rejected while focus remains on Search;22/22 units now pass. Row Add still uses ordinary pending disabled semantics, and parent save semantics remain unchanged.

Repeated WebKit runs reproduced the same missed action. Event traces recorded pointerdown/touchstart/pointerup/touchend on Review details at(1058,521), then a click on its parent article after main scrollTop changed0 to187. No event was prevented. Source inspection finds MobileLayout's focus-in reveal acting on the entire Radix tab panel during that sequence. Exclude role=tabpanel from this custom reveal; retain existing field/button/heading clearance behavior and browser focus defaults. Do not replace the failed tap with a programmatic click or weaken its expected manual-review outcome.

Shared source consumers with TabsContent: AddBook (direct touched flow), BookDetail (existing reading correction/tab regression), Analytics, Achievements, BookClubDetail, Feed, Readers, ReadingHistory, UserProfile (source-verified unchanged child panels inheriting the container-only guard). This is not visual/interaction acceptance for all those screen families. Existing shell tests exercise Library geometry and actual Add/Edit forms, field reflow, timer and journal focus; existing reading correction exercises its actual BookDetail tab parent. Device/AT and those families' remaining main tickets remain open.

## Final verification and handoff

| Check | Result / exact scope |
| --- | --- |
| Historical baseline | API alias setup failed before usable baseline; corrected before source changes. `F12A_RUN=baseline-ready` passed2/2 Chromium phone/tablet capture cases. |
| Pilot and first matrix | `F12A_RUN=pilot`:17/17 Chromium. `F12A_RUN=final`:51/51 across Chromium/WebKit/Firefox. |
| Additional input diagnostics | `input`:4/6; `input-retest`:5/6 after Firefox fix; `touch-diagnosis` and `touch-geometry`:0/1 WebKit, with captured touch/focus/scroll evidence. Those failures remain recorded, not hidden or relabeled as passes. |
| Final actual-parent matrix | `F12A_RUN=verified npx playwright test --config=tests/playwright/catalog-search.config.ts --grep-invert=baseline`:57/57, no skips/retries. Includes the corrected WebKit tap and Firefox keyboard focus. Count these57 distinct cases once; earlier runs overlap. |
| Existing shell | Adaptive-shell config, grep `active timer|timer controls|320px with large text|real form keeps|width-only reflow`, output `test-results/f12a-shell`:18/18 passed. Static JSON reporter copied to `test-results/f12a-shell.json`. Actual Add/Edit forms, Library, utilities, reflow and journal focus exercised. |
| Existing reading tab parent | `F11B_RUN=f12a-focus`, reading-progress config, grep `correction retains draft across tabs`:3/3 passed across engines. |
| Units | Final22/22 across BookSearch.test.tsx(9), BookSearch.loading.test.tsx(1), AddBook.feedback.test.tsx(9), scannerBookFlow.test.ts(3). See raw `test-results/f12a-unit-complete.log`. Earlier harness failures are above. |
| Types / lint | Client check-types and catalog fixture TypeScript passed after the final focus guard. Changed source/test/fixture ESLint:zero errors/warnings (fixture entry has a scoped HMR-disabled export exception). |
| Production | Final build passed:4320 modules,130 precache entries,3999.33KiB. Existing stale browser-data, transform deprecation, ambiguous Tailwind easing, mixed sync-engine import and large-chunk warnings remain. |
| Repository | diff --check and local documentation-link checks passed; pre-existing native wrapper edits preserved. |

The fixture renders actual AddBook, BookSearch, MyBooks and shared shell/Back/confirmation/loading primitives. Its API/local/create/native boundaries are controlled; Book Detail is a wildcard destination receipt. Incoming review/cover query URLs are tested at AddBook, with their source links traced; full review screens are not rendered. Local create invocation counts are not actual production outbox/server writes. Parent authentication/save and manual durable draft work remains F12b.

Retained evidence has2 before and17 final after PNGs, including phone/tablet/desktop,320px at200% text, short landscape, dark/paper and three engine touch-context review captures. Final phone/tablet catalog and WebKit touch-review images were visually inspected. The outer card, badges, nested result scroller, title truncation and selector shadow are removed. Review details successfully populates the current manual form, whose longer reconstruction remains next. Existing global scroll-to-top geometry debt remains assigned in20; no whole-app visual/legal/native/AT acceptance is claimed.

Final local graph commands: update, cluster-only with --no-label --no-viz, export obsidian, export html. Result:10,837 nodes,23,820 edges,742 communities;11,572 Obsidian notes. Seven conflicting pre-existing files were preserved;57 obsolete generated notes were pruned. Three existing Gradle parser warnings remain. HTML is aggregated(742 community nodes/1,565 cross-community edges). Generated BookSearch, AddBook and MobileLayout notes were read back against real source paths. No semantic/cloud extraction or automatic labels were requested.

Source census regenerated against117885a plus this worktree:39 routes,534 modules/styles,328 presentation entries,33 screens,291 component modules,50 presentation entries without a source import path. These are static relationships, not runtime coverage. Updated the existing frontend delivery skill with one acquisition-contract pointer and verified cancellation/focus lessons, following skill-creator guidance; no duplicate skill or speculative component names added.

The [verification manifest](evidence/f12a/verification.json) preserves summaries, original failures, latest per-case outcomes, screenshot hashes and source hashes. README,09,11,20 and34 now point to the same completed child. The user authorized continued work and commits on2026-12-07. Verified F12a changes are included in the delivery commit containing this record; no main merge or release is claimed.

**Next bounded implementation:** F12b manual/review creation. Start from AddBook's remaining form/auth/create owners and existing bookOperations.create semantics. Replace the long uniform form with core/optional groups, strict domain-compatible numeric validation, retained reader-owned draft and pending/error/account safeguards. Preserve F12a search/method behavior and search-backed review population. F12c owns standalone/embedded barcode, cover OCR, permissions and route/hardware recovery; F12d owns Settings import/file/preview/result states. Do not treat those as covered by catalog search. Complete and test each child, preserve failed attempts and durable checkpoints, then continue autonomously under the user's2026-12-07 instruction. Routine review stops are superseded.
