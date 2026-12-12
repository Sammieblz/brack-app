# F14a - Feed and activity

Status: **implemented and browser-verified within the scope below; delivery authorized**. Parent `454d93c527e4bf58228d60e7c0db84cc9206f1be` is committed/pushed. Work date2026-12-12, America/New_York. [Family48](48-social-source-preparation.md), S14 in [screen specifications](05-screen-specifications.md), [feed policy](../social/feed-policy.md) and [living Feed ownership](../ui-social-feed.md) govern this child. Continuous implementation/commit and established frontend-renewal push authorization persist. Preserve the three unrelated native wrapper edits.

## Evidence and scope

Graphify query plus the generated Obsidian ActivityFeed source note led to the actual chain: Feed is the only production ActivityFeed owner; ActivityFeed is FeedItem's only production owner. PostCard has exactly three JSX owners: Feed, PostDetail and UserProfile. BookClubDetail is graph-related and does not mount PostCard. The latter shared post family, clubs/discussions/members/admin, Readers/profile and reviews/detail/composition remain separate F14 children. Query, import and generated graph relationships do not establish mounted consumer coverage.

Before application changes,18 loaded-font screenshots covered Posts/Activity across native/browser phone,tablet,desktop,320px200%,tablet200%,landscape,dark and paper profiles. Three were manually inspected before composition changes. The original baseline report has19 passes/one real avatar-center interception failure: a decorative badge blocks the old avatar. A separate exposed-corner profile visit proves Back resets Activity to Posts; an actual paginated post-detail visit proves the loaded window is lost. The original baseline failure and desired outcomes remain documented rather than reclassified as passes. [Baseline index](evidence/f14a/baseline.json) preserves its source/report boundaries.

## Implemented behavior

Feed has one consistent heading, custom quiet Posts/Activity controls, visible active-view Refresh and content before secondary guidance. The leading Community pulse card, desktop loaded-count/Today/Live cards and competing advice column are removed. Supporting scope/privacy/posting guidance is in About your feed after content. The repeated Activity rows use semantic articles, explicit profile/book/review links, small contained covers, readable author/title text and safe missing metadata/media/time states. The actual MobileLayout remains the single main landmark. Themes, fonts, Iconoir and the installed-browser/native shell boundary are preserved; no Ionic dependency or routing replacement was introduced.

Feed now owns the activity read controller it renders. ActivityFeedContent accepts it; the standalone ActivityFeed wrapper retains an unconditional hook for standalone use. Refresh acts on the active view and returns a boolean outcome to PullToRefresh. Confirmed post publishing requests both displayed controllers after outstanding reads finish. CreatePostDialog remains outside responsive headers; Posts remains force-mounted/hidden and passes active state to PostCard, preserving visited comment owners and drafts across view/width changes.

The social-specific useSocialTimeline read owner retains reader/kind/page-size specific windows in QueryClient memory and a live mounted copy. Feed stores the selected view per reader and passes reader/view scroll keys plus content readiness to the existing MobileLayout scroll owner. Back restores loaded pages immediately, then revalidates the loaded depth through fresh opaque cursors. Inactive cache expiration cannot erase mounted pages on append. This is process-memory read retention; reload or cache expiry can require a fresh head window. It is not offline social mutation support, durable storage or cross-window synchronization.

Auth resolution masks retained content. Request generation, reader scope and synchronous locks suppress stale reads and duplicate pagination. Access rejection401/403/404 clears the complete cache/window; transient failure retains rows with retry. Failed append retries its exact opaque cursor; IDs de-duplicate. Unsuccessful, stale or already pending refresh resolves false. Reader-owned optimistic like updates cannot publish obsolete outcomes into a replacement reader; the broader PostCard mutation/service contract remains F14b.

Revalidation updates existing rows and removes rows absent from the new authorized window. Newly inserted IDs are staged on a cached return or while reading down the page. The explicit Show new posts/updates action follows the retained window and returns to the top when accepted. Surviving visible row anchors are preserved during in-place refresh. Removing an anchor cannot promise identical visual position. Do not keep omitted private rows indefinitely to preserve scroll.

Activity destinations preserve Enter, modifier/new-tab and ordinary touch activation. Decorative avatars/icons do not contribute duplicate names or intercept taps. Only the current reader's own activity can expose its book-copy route; other known titles use the existing catalog query intent. Supplied review IDs expose Read review. Missing IDs remain static; names do not invent list/badge/post destinations. All seven activity kinds, unknown/prototype-like kinds, object ratings/metadata, failed covers and invalid/future dates have bounded fallbacks. Repeated pulse, row staggering, hover scale and transition-all are removed from this chain.

## Corrections discovered during verification

- The first reconstruction exposed redundant avatar initials in profile link names. The avatar is now decorative and the visible author supplies the link name.
- An intermediate new-updates banner above the window shifted the restored article56px in all three engines. The action moved below the window; the unchanged desired article-position assertion passes.
- Visual review found white fallback initials inherited from shared AvatarFallback and a first name splitting mid-word at320px200%. Local foreground styling and moving the decorative icon beside the activity sentence fix those cases. The enlarged-text test measures whole-word text ranges and an unobstructed44px catalog action, rather than accepting root overflow alone.
- The new-tab assertion initially waited for domcontentloaded on about:blank and then stalled on pending navigation in Chromium. Trace inspection and a separate actual-page diagnostic showed the destination renderer. The check now waits for the destination URL's document and fixture readiness, preserving modifier activation and the receipt heading assertion. The corrected case passes in all engines; original failures remain in the raw reports.
- Initial Vitest commands from the repository root lacked the client DOM configuration, and a sandbox worker launch was denied. Correct-root permitted runs pass. An anchored Playwright grep matched no full titles; the corrected existing-regression run is separate. These are runner invocations, not passing application checks or new product defects.

## Consumer and state disposition

| Owner/state | Disposition |
| --- | --- |
| Feed header/frame/views/refresh/help | Reconstructed; actual-screen phone/browser/tablet/desktop/text/theme captures and behavior |
| Posts and Activity initial/error/loaded-empty/retained/append/retry/end | Real hooks; controlled API outcomes; unit and browser coverage |
| Loaded window, selected view, actual post/profile detail and Back | Reader-owned cache/scroll readiness; actual arrivals and measured return position |
| Auth resolving/replacement/access rejection/late work/cache expiry | Hook ownership tests and controlled browser replacement/access cases |
| Activity all seven kinds, malformed/prototype-like kind/rating/metadata/date/cover | Reconstructed live rows; safe static fallbacks and browser error checks |
| Activity profile/review/book destinations | Actual profile/review arrivals and catalog-intent receipt; touch/Enter/modifier semantics |
| Post composer | Existing actual task preserved; pending/failure/retry/resize/account/route abandonment and once-confirmed publish regressions |
| Visited comment task | Existing actual PostCard/CommentThread owner retained across tabs/resize; affected existing comment regressions |
| Shared PostCard in Feed/PostDetail/UserProfile | Presentation, attachments, full reaction/share/delete/block/media contracts remain F14b; do not call these screens reconstructed |
| ReviewDetail/profile/post arrival screens | Actual destination observations; full family UI/state acceptance remains future F14 work |
| Production social FeatureGate | Preserved and tested disabled; no alternate access path |
| Native/AT/IME/full contrast/performance/legal/release | Open; browser runtime adapters and synthetic writes do not close them |

## Verification and durable handoff

The final raw matrix has62 passes/one Chromium new-page readiness failure/63 historical baseline skips. A36-case reading/composition/touch/return rerun and the3-case corrected catalog rerun replace the same cases: **63 distinct new browser passes**, not101. The reading rerun records all nine profiles in all three engines, whole author words at enlarged text, no horizontal content overflow, actual44px links and clear scrolled action centers. No renderer errors are accepted.

69 existing browser regressions pass:24 Feed composer,30 live comments across all three PostCard callers,15 destination/gate cases. The original destination run had6 passes/9 failures because its controlled booksRepo lacked upsertRemoteManyPreservingLocal. BookDetail/PostDetail/UserProfile source was unchanged. The fixture now returns its canonical synthetic rows through the current method; all15 original assertions pass without changing their navigation, comment, focus or actual-book-heading requirements. The failed report is retained separately, not added to totals. Relative CLI JSON outputs landed under tests/playwright/test-results and were copied byte-for-byte into the indexed test-results directory.

51 units in three files pass. Actual app/node types, the dedicated fixture and affected existing fixture types, scoped lint with zero warnings, and the final production build are checked separately; exact logs/source hashes belong in [verification manifest](evidence/f14a/verification.json). Existing bundle/browser-data/Tailwind warnings remain visible. Eight final images and three baseline images were manually reviewed.18 baseline/60 final captures and60 current measurements are indexed under this evidence directory; they do not establish all-theme contrast or physical-device usability.

Source census:39 routes,555 runtime modules/styles,339 presentation modules,33 screens,302 component modules and52 presentation rows without a source path. Final local AST graph after the legacy fixture correction:11595 nodes/25346 edges/780 communities. Obsidian export:12370 notes,5 filename collisions preserved,80 old generated notes pruned in that final export. HTML view:1704 cross-community edges. Final update native exit0. Earlier intermediate exports are separate logs, not the final totals. Three existing Gradle syntax warnings remain. No model labeling, semantic/cloud extraction, live introspection, hooks or watcher was enabled. The CLI's internal watch log prefix does not mean a background watcher was launched.

The delivery skill links the living contract and records cache-expiry, rendered-controller, anchor, malformed payload, catalog-receipt and new-page-readiness lessons. Installed Node YAML metadata/local-link validation passes; official Python skill validation remains unavailable because PyYAML is missing.

Next exact action: commit/push the verified child, then follow [F14b50](50-post-conversations.md) with all three PostCard owners and actual baseline captures.20 raw/LF-normalized source/test/skill hashes are in the manifest. No unrelated native wrapper file is staged. F14 is not complete; F15-F21, corrective/native/AT/performance/release gates remain open. No routine approval stop is required.


## Replay commands

Use a new F14A_RUN name so original reports survive. Run full browser matrices sequentially with independent Vite caches/ports. The final evidence combines the raw final matrix, reading rerun and corrected catalog rerun as recorded in the manifest; rerunning a case never increases the distinct count.

```powershell
$env:F14A_RUN='handoff-review'
npx playwright test --config tests/playwright/social-feed.config.ts
npm run check-types --workspace @brack/client
npx tsc -p tests/playwright/tsconfig.social-feed.json --noEmit
npm test --workspace @brack/client -- src/hooks/social-loading.test.tsx src/screens/social-loading.test.tsx src/hooks/useSocialTimeline.test.tsx
npm run build --workspace @brack/client
```

Existing affected suites: responsive-composers.config.ts with grep 'Feed post:', live-composers.config.ts with grep '(Feed|PostDetail|UserProfile):', social-destinations.config.ts with grep 'PostCard|post club|social-disabled'. Use absolute PLAYWRIGHT_JSON_OUTPUT_NAME and independent --output paths when overriding reporters. Do not anchor these filters at the beginning: Playwright full titles include project/file context. The exact source/fixture/config paths to lint and hash are listed in the manifest. Skills use local Node YAML/link checks with the explicit official-validator limit above.
