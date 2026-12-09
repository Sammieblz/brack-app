# CR10b — Native navigation at large text

Status: **implemented and verified within the scope below; delivery authorized in this commit (2026-12-09)**. Parent History is committed/pushed as `04ba214`. Continuous implementation, commits and pushes to github.com/Sammieblz/brack-app on frontend-renewal are explicitly authorized. Preserve the three unrelated native wrapper edits.

## Problem, source and implemented result

MobileBottomNav has one production JSX owner, MobileLayout. The existing runtime rules choose native/PWA bottom destinations, browser Menu or expanded sidebar. All Links, feature gates, aria-current, haptic/settings handlers and task/controller ownership remain. F06's deferred Ionic decision and the existing router/theme/fonts/Iconoir/offline contracts remain. No API, dependency or native-wrapper changes were made.

The old 3.5rem grid minimum grows to 112px at the fixture's32px root. Five destinations therefore wrapped into three tall rows at 320px. A global p/span/div/li body rule also overrode the intended caption size on nested spans. The actual before capture measured382.5625px navigation and 517px main height.

Normal tabs now pack with 44px minimum columns. Navigation spans inherit the explicit0.75rem caption/line-height (12px normal/24px at 200% root). A named inline-size footer container selects two columns of compact inline icon/label links below 17em of its computed text size; every link remains at least44px high and the final odd item spans both columns. Wider large-text windows retain vertical links when they fit. Container-query units use the query container's computed font, not an inferred runtime or keyboard.

The repo still targets iOS 14 and Android API 26. Engines without container-type support use intrinsically wrapping horizontal flex links with full words and 44px minimum targets. Tests activate the actual delivered fallback declarations in current engines; this is source-derived branch simulation, not older native-WebView acceptance. No label is hidden, fragmented or ellipsized. Final320px/200% geometry is 157px navigation and 743px main, restoring 226px of page height in that fixture. It is not a navigation latency measurement.

The existing45% footer bound and utility controllers remain. Timer/offline content can require scrolling that chrome region; initial occupancy and destination clearance after revealing it are tested separately. Broader utility composition stays CR10.

## Actual verification

- Baseline: 9 Chromium cases passed/1 historical touch-baseline skip, 9 before captures inspected selectively before editing. Three extra normal/boundary profiles were added during diagnosis and are not retroactive baselines.
- Final complete matrix: **49 ordinary passes, 1 expected failure, 1 unsupported Firefox touch skip**, zero unexpected/flaky cases. The CLI reports50 passed because it includes the expected failure; do not repeat that as50 ordinary passes. Independent suffix:cr10b-compat-delivery.
- Cases cover320/390 phone, 280 foldable-like width, 520/544 boundary, 834 tablet, 844×390 landscape, native iOS/Android/PWA/browser/sidebar, social-off utilities, full labels, 44px/nine-point clearance, active semantics, actual keyboard activation/touch, controlled safe padding, live text/window reflow with real Library search DOM/draft retention, and both fallback text sizes.
- Existing regressions: **102 passed** — 63 adaptive shell, 21 inline scroll return, 18 actual History compact/dark/paper timeline/filter/full-record journeys. These ran sequentially with independent outputs.
- Actual app/node and final fixture types passed; scoped lint passed with zero warnings. Final production build passed 42.422s, 125 precache entries/4036.34KiB. Existing Tailwind/plugin/browserdata warnings remain. This CSS slice needed browser geometry/interaction verification; no implementation-mirroring unit was added.
- 56 retained captures: 9 before/47 after, with 15 representative images reviewed. Actual Inter/Merriweather/Playfair faces are explicitly loaded. Passing geometry is not whole-screen visual acceptance.
- Census: 39 routes/548 source modules and styles/333 presentation modules/33 screens/296 component modules/52 without a static source path. Final local AST: 11387 nodes/24993 edges/773 communities; Obsidian 12155 notes, 5 preserved collision notes/56 pruned stale generated notes; aggregated HTML773 communities/1610 edges. Gradle parser warnings remain. No model labels, semantic/cloud extraction, introspection, hooks or watchers were enabled. Source links for MobileBottomNav/NativeHeader were read back.
- Delivery skill guidance now requires computed descendant typography, complete-word visual review, native-floor fallbacks, pre-change input comparison and source freeze before final graph refresh. Unchanged YAML metadata/reference checks passed with the existing Node parser; the official Python validator still lacks PyYAML.

Exact hashes, reports, classified cases, source, geometry and captures are in [verification.json](evidence/cr10b/verification.json). The older browser-only checkpoint is retained as historical evidence.

## Diagnostics retained and evidence limits

The first one-row44px candidate passed 20/failed 9/skipped1 and failed visual review because words fragmented. Three utility failures assumed every link was initially visible in bounded chrome; corrected tests preserve nine-point clearance after revealing destinations. Six WebKit cases failed Tab. The first compact smoke passed 2/failed 2 because global span typography still inflated height; targeted inheritance fixed that. The next focused run passed 5/failed 3 with only keyboard traversal failing. Option/Alt+Tab and plain Tab both moved focus to BODY in this installed Windows WebKit, after Library had confirmed focus.

The identical dedicated Tab probe also failed with the committed pre-change stylesheet, which was restored for the comparison and the candidate reinstated in finally. No application focus workaround was introduced. The desired sequential-navigation assertion remains as an explicit expected-failure gate; other engines verify traversal and all engines verify focus/Enter activation. This is a documented verification limitation requiring the real platform preference/device check, not a new pass or a legal-conformance claim. The earlier45-case matrix overlaps the final51-case matrix and is not additive. Test-only Node/HTMLElement typing was corrected before final type/lint checks.

Physical Capacitor/older WebView/IME/OS gestures, VoiceOver/TalkBack, actual browser toolbar behavior, realistic-scale performance, usability, full contrast, legal and release acceptance remain open. The reviewed short landscape200 image still has almost no initial content below its sticky header. [CR10c/checkpoint45](45-constrained-height-headers.md) owns source, live-bound/reachability proof and the next bounded correction; this nav ticket does not close the whole shell.

## Delivery and next exact action

Automatic review initially rejected a combined commit/push because it required explicit remote authorization; no part of that command executed. A separate History local commit succeeded. The user subsequently authorized this exact remote/branch, and History `04ba214` was pushed successfully. That approval persists for subsequent verified branch commits; do not ask again.

Commit/push this complete nav slice, excluding native edits. Then prove and fix the short-window sticky-header problem from checkpoint45 using existing scroll/header owners and stable geometry, followed immediately by F13d1/checkpoint43, F13d2 and main F14-F21/open corrective acceptance. This ordering addresses an observed mobile reading-space blocker under checkpoint20; it does not abandon Writing or imply the renewal is finished.

References read 2026-12-08/09: [W3C CSS Containment3](https://www.w3.org/TR/css-contain-3/), [container-query compatibility](https://caniuse.com/css-container-queries), [Apple Safari16 notes](https://developer.apple.com/documentation/safari-release-notes/safari-16-release-notes), [Playwright issue 5609](https://github.com/microsoft/playwright/issues/5609). Documentation guidance is separate from observed installed-browser/device evidence.
