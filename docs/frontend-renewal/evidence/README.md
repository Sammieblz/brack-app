# Current-state fixture observations

Current F10a evidence is in [Library reconstruction](f10-library/README.md) and [checkpoint28](../28-library-reconstruction.md): actual before/after screen captures, shared-action regression outcomes, retained failures, component-specific Ionic choices and explicit remaining acceptance.

CR03 Settings evidence is in [Settings continuity](cr03-settings-continuity/README.md) and [checkpoint23](../23-settings-continuity.md): all eight actual categories, failure/pending/resize and shell-escape checks, retained original failures, 16 selected screenshots and explicit native/AT/CAPTCHA limits. CR02 is recorded in [responsive composers](cr02-responsive-composers/README.md). These scoped corrections do not close the remaining whole-frontend visual program.

Current CR01 evidence is in [live composers](cr01-composers/README.md) and [checkpoint21](../21-live-composers.md): actual Feed/PostDetail/UserProfile/Messages/BookClubDetail tasks, retained diagnostic outcomes, source-font screenshots and explicit fixture/device limits. Earlier evidence below is historical and does not supersede the coverage reconciliation.

F08's evidence is in [checkpoint18](../18-adaptive-overlays.md), the [adaptive contract](../../ui-adaptive-overlays.md) and [action/Goals audit](f08-action-goals.md). Its fixture screenshots and final browser traces stay in the local Playwright artifact directories named by the checkpoint; these are synthetic renderer observations, not physical-device captures.

F07 implementation evidence is recorded separately in [navigation ownership](f07-navigation-ownership.md) and [overlay ownership](f07-overlay-ownership.md), with the current results/review stop in [checkpoint 17](../17-back-ownership.md). It preserves the distinction between synthetic browser policy checks and native-device acceptance.

These Library images preserve the original audit baseline. The later F06 experiment has its own [retained artifacts](ionic-fit/README.md), [modal evidence](ionic-fit-modal.md), [navigation evidence](ionic-fit-navigation.md) and [bundle comparison](ionic-fit-bundle.md); it does not replace these baseline captures or represent a production redesign.

Captured 2026-09-27 from the existing `tests/fixtures/shell-scroll` harness at `http://127.0.0.1:8082/my-books?view=flat`, using installed Playwright Chromium in headless mode. These are baseline screenshots, not redesign mockups.

| Artifact | Viewport in CSS px | Direct observation |
| --- | --- | --- |
| [Phone](library-phone-fixture.png) | 390 × 844 | Library summary/status rail plus a second status row; advanced controls already collapsed; per-book action strip; large floating bottom destination bar |
| [Tablet](library-tablet-fixture.png) | 834 × 1112 | Desktop-style My Library header and collapsed sidebar geometry; two-column book cards; advanced controls remain collapsed |
| [Desktop](library-desktop-fixture.png) | 1440 × 900 | Wide header with contextual actions, expanded sidebar geometry, summary rail plus expanded filter toolbar and two-column cards |

Each viewport had one `[data-app-scroll-container]`; measured body scroll width equaled viewport width. No page errors were reported for the successful tablet/desktop capture run. Phone capture completed, but the first combined run later failed waiting for the tablet heading `Library`: the larger layout uses `My Library`. The subsequent run waited for actual book content and completed. This is capture-script history, not an app failure or a claim that regression tests passed.

## Limits

The fixture uses production Library, layout, navigation/header and library-view components with production CSS, but mocked data/services, minimal sidebar contents and mocked unrelated overlays. It deliberately omits external Google Fonts; these images show fallback font rendering. Thirty fixture books with repeated placeholder covers are not representative real cover variety. No production account or external data was accessed; browser requests were restricted to the fixture origin and service workers were disabled.

No OS status bar, browser address/toolbar, real keyboard, native WebView, live assistive technology, performance trace or touch ergonomics is represented. Viewport resizing is not a physical-device test. The captures support composition and geometry observations only. They must not be used to claim production contrast, type rendering, native feel, perceived latency or legal conformance.

## Redesign comparison to capture later

Use the same deterministic content and viewports to compare hierarchy; separately capture realistic varied covers, actual fonts, every theme, large text and localized long labels. Add native iPhone/Android, iPad/tablet split window, installed PWA and browser-toolbar recordings. Compare visible book content, number of competing action groups, primary-task findability and tap errors—not just screenshot attractiveness.

The intended compact Library has a title/context action, a search field, one status selector with counts, an active-filter summary and explicit Controls trigger, then book content. Each book has a primary action and accessible More menu; details remain available without requiring a swipe. These targets are specified in 04/05 and are not shown in these screenshots.

## F11b reading capture (2026-10-01)

[Reading capture evidence](f11b/README.md) contains46 before/after and responsive images with actual brand fonts, exact verification results and fixture/device limits. [Checkpoint32](../32-reading-capture.md) preserves that historical delivery; its review stop has been superseded by authorized continuation. The original Library baseline above retains its historical limitations.

## F13a Home (2026-12-07)

[Checkpoint40](../40-home-goals-history.md) and its [verification manifest](f13a/verification.json) record122 distinct new browser cases,174 existing regressions,80 units and42 before/after captures. Captures use the actual Home, branded fonts/palette tokens and real timer/reward task owners with controlled data/service/device boundaries. [Palette math](f13a/contrast-review.json) records inherited token failures required for F20 repair; it is not a contrast, native, AT, performance or legal acceptance report. Full Goals/History/Writing remain separate F13 children.

## F13b Goals (2026-12-08)

[Checkpoint41](../41-goals.md) and [Goals evidence](f13b/README.md) preserve143 distinct new browser passes,36 existing regressions,47 units and88 actual page/sheet/form/failure captures. Production build/types/lint and local graph/vault/census are verified within scope. Native/AT/storage/server/performance/contrast acceptance and History/Writing remain separate.

## F13c History (2026-12-08)

[Checkpoint42](../42-reading-history.md) and [History evidence](f13c/README.md) record116 distinct new browser passes/10 intentional skips,549 existing browser regressions,91 units and60 actual-font before/after captures. Types/lint/build and local graph/vault/census passed within scope. The superseded incomplete-session manifest is retained beside the final verification manifest. CR10b owns the observed large-text navigation packing correction; Writing and wider acceptance remain separate.

## CR10b large-text navigation (2026-12-09)

[Checkpoint44](../44-native-navigation-density.md) and [evidence](cr10b/README.md) preserve49 ordinary browser passes,1 explicit existing Windows WebKit traversal expected failure,1 Firefox touch skip,102 existing regressions and56 captures. Types/lint/build and local graph/vault/census passed within scope. The320px/200% fixture restores226px of main height with complete labels. Short-window header occupancy is separately owned by checkpoint45; physical/native/AT/whole-screen acceptance remains open.
