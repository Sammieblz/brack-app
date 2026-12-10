# Adaptive application shell

F09 implementation; exact validation/release limits live in [checkpoint 19](frontend-renewal/19-adaptive-shell.md). This is shell presentation, not independent native stacks or whole-app retained routing.

Coverage reopened at `db076cf`: [checkpoint20](frontend-renewal/20-coverage-reconciliation.md) and the [route matrix](frontend-renewal/coverage-review/03-route-shell-consumers.md) identify remaining live parents/branches, utility-host gaps and messaging/header assumptions. The contract below describes MobileLayout and its migrated consumers; it does not establish every screen uses them correctly.

## Presentation and ownership

CR01 adds one narrow utility rule: live comments and chat mark their active task with `data-shell-composer-active`. While present, Scroll to top (`data-shell-scroll-top`) is hidden independently of field focus. Browser traces showed it could otherwise appear over Send between pointer-down and pointer-up after textarea blur. Local comment collapse and Posts/Chat tab visibility update the marker; other floating actions retain their existing policy. [Checkpoint21](frontend-renewal/21-live-composers.md) owns the real-consumer browser evidence and limits.

`lib/shellPresentation.ts` consumes UIEnvironment runtime, display mode and window class. Below 1024 CSS pixels, native iOS/Android and standalone web PWA use labeled bottom destinations. Browser tabs and small Electron windows use Menu. Expanded windows use sidebar. Pointer capability never turns a browser into native. Feature gates and canonical navigation configuration remain authoritative.

`MobileLayout` retains one SidebarProvider/content/main chain through width changes. Main remains the page scroller. `ShellNavigationProvider` owns the destination dialog outside responsive headers, loads its data after first invocation and retains the open task on resize. Links preserve modifier behavior and `aria-current`. Dismissal restores Menu, or the page heading if expanded layout removed it; navigation avoids outgoing-page refocus.

Custom-heading screens and loading/error branches also need Menu below 1024. The legacy 768px `useIsMobile` check remains for unmigrated screen content, not global navigation availability.

Within Settings, the optional [Settings task context](ui-settings-tasks.md) protects ordinary Menu/sidebar/tab destinations and delegates shell Sign out to the Settings confirmation/transaction owner. Modified/new-tab links remain browser-owned. This is a scoped consumer correction, not a new global browser-history blocker or a claim that other editor routes have the same policy.

Tabs occupy normal flow without ornamental gap/glow/animated scaling. Labels and selected shape supplement color. Footer owns bottom safe padding and publishes its measured full height as `--app-shell-bottom-height` for local floating controls. Main adds no second tab estimate. At extreme text/short heights the footer can scroll as a chrome region. The one-scroll-owner invariant means one vertical page scroller, not a prohibition on bounded chrome or horizontal rails scrolling separately.

[CR10b/checkpoint44](frontend-renewal/44-native-navigation-density.md) adapts navigation to actual available width and text size. Normal tabs pack with a44px minimum width. Below17em of the footer's computed font size, a named inline-size container selects two columns of horizontal icon/label links, each at least44px high; the final odd link spans both columns. Navigation spans inherit the explicitly scaled caption/line-height rather than the global span body rule. Full destination words remain visible. Engines without container-type support use intrinsically wrapping horizontal flex links with44px minimum targets. This supports the existing iOS14 deployment floor without introducing a layout polyfill or changing native wrappers; actual older-WebView acceptance remains a device check.

All destinations, Link semantics, feature gates, current-page state and haptic/settings handlers retain their existing owners. Compact rows do not collapse timer/offline utilities; when those exceed the existing45% footer bound, destinations remain reachable through that chrome scroller. Initial utility occupancy and destination clearance after scrolling are separate observations. The current Windows WebKit traversal limitation was reproduced against the committed pre-change stylesheet; its retained expected-failure gate is separate from passing layout/keyboard-activation/touch checks. No physical keyboard or assistive-technology conformance is inferred.

## Editing and viewport

[CR10c/checkpoint45](frontend-renewal/45-constrained-height-headers.md) keeps the complete header box stable while adapting its sticky paint to the actual main scrollport. `useAppHeader` observes that header and its nearest marked owner. A header taller than half the owner's client height remains in normal flow (`data-app-header-flow="scroll"`), publishing zero sticky clearance. Sufficient-height owners retain sticky positioning and the actual header height. Zero-sized transient layout retains the previous mode. This is a bounded presentation threshold, not keyboard detection or a scroll-driven collapse.

The hook publishes `brack:header-layout` on that owner after geometry changes. MobileLayout coalesces focus revelation into a cancellable animation frame after publication, reads the current header and uses the same live pointer-contact set as footer editing visibility. A held contact and intentional scrolling take priority over revelation; viewport changes do not discard a held pointer. Cleanup disconnects observations, restores prior clearance/flow attributes and cancels scheduled work. A first custom header without the managed attribute retains the previous ResizeObserver fallback. The two managed header families have25 source screen owners/46 JSX calls; the checkpoint's source audit is separate from its named runtime matrices and physical-device/AT gates.

The shell reuses unscaled visual geometry through `useOverlayViewport`, without another geometry store or keyboard/browser-toolbar inference. Pinch retains layout geometry and browser zoom. Native viewport panning/insets remain device gates.

Editable focus within main hides footer/floating controls. This focus policy includes hardware keyboards; it is not keyboard detection. Read-only and checkbox/button controls do not trigger it. Main takes the safe bottom inset while footer is hidden. Header resize, viewport/footer changes and keyboard/programmatic focus entry reveal obscured content without refocusing or moving the caret; header controls and focus outside the owned main are excluded. Focus entry during an active pointer contact does not scroll the activation target; the guard clears on pointer-up/cancel/window blur. This also leaves intentional scrolling of a focused editor alone. Pinch retains browser ownership. Add/Edit Book actions stay in page flow/sticky regions. Local floating actions use measured chrome clearance and reserve space only when visible.

CR04 reserves4.5rem bottom scroll padding and page-end space while Scroll to top is visible. Previously its absence let the enlarged floating button cover BookListDetail removal controls at200% text. Native keyboard focus revelation uses this clearance; the later5.5rem primary-action rule and editing safe-inset rule retain precedence. This does not promise that arbitrary manual scroll positions never place content behind a floating control: actions must remain reachable by ordinary scrolling and keyboard focus, with actual pointer hit testing after revelation.

## Utilities

CR03's actual Settings Preview action exposed a second contact hazard: focusing a button blurred the editor and restored the footer between pointerdown and pointerup, covering that button before click. Footer editing-state changes now wait until all active pointer contacts end, then update on the next animation frame. Keyboard focus still updates immediately. This does not infer keyboard visibility or interfere with gestures. The retained pointer trail and normal single-click regression belong to checkpoint23. ScrollToTop sits below modal/backdrop layers (`z-40`) so it cannot cover a nested task's actions.

`ShellUtilitiesProvider` keeps one portal host and application-owned timer/sync controllers across routes. Each layout attaches that host through `ShellUtilitiesSlot`; moving presentation does not restart sync subscriptions or reset pending Finish. TimerContext, sync engine, persistence, cancellation confirmation and journal prompting keep their domain ownership.

The provider remains under the existing app contexts and Router, outside individual route screens. The slot moves the same host rather than changing the React portal target. A route without a slot detaches that host; existing auth/hidden-route rules still control sync presentation. Isolated fixtures that need these utilities must supply the provider; a bare slot renders no replacement controllers.

The session row offers title, elapsed time, Pause/Resume and adaptive Details. Details blocks duplicate Finish/dismissal while pending; provider visibility determines success. The wider idle timer picker remains, but active controls have one owner. Sync becomes a polite wrapping status with existing Review/Sync. Timer drag/fling cancellation, tick animation and speculative celebration are removed.

The Library's labelled Quick actions control uses the shared action surface rather than a floating speed dial. It remains available below 1024px and delegates to the existing acquisition routes, reading-timer picker, history and Quick Stats. The timer picker and stats use adaptive task surfaces; resizing to expanded keeps an open task mounted and returns focus to visible page content when its compact trigger disappears. Book data loading/retry and timer-start/replacement decisions remain with their existing owners.

## Evidence boundaries

Use the [real-shell fixture](../tests/fixtures/adaptive-shell/README.md) plus existing shell-scroll/Back/form/timer contracts. Verify width-only resize, route changes, runtime modes, feature gates, large text, focus, utility overlap and final actions. Shims do not prove packaged native/PWA behavior or actual mobile-browser toolbar shown/hidden behavior; blocked-font screenshots show fallback typography.

Review actual composition separately. Library's duplicate filters/per-book action rows remain F10; Goals' stacked composition remains F13. Primitive passes do not complete those tickets or establish latency/accessibility conformance.

References checked 2026-09-28: [Ionic tab bar](https://ionicframework.com/docs/api/tab-bar), [MDN VisualViewport](https://developer.mozilla.org/en-US/docs/Web/API/VisualViewport), [W3C focus not obscured](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html). Production retains React Router/Radix under F06.

## Tab-panel focus during touch activation

F12a source/trace investigation found Safari focusing the Radix tab panel after touchend but before click. MobileLayout's custom reveal previously scrolled that entire container, moving the touched button before click dispatch. The reveal callback now excludes role=tabpanel containers; individual fields, buttons and heading fallbacks retain their existing clearance handling. Browser focus behavior and user scrolling remain available. The actual catalog touch test follows Scan to Search, expands the window, and verifies one tap opens the selected edition's manual review. Checkpoint34 records source evidence, the shared consumer disposition and the existing shell/reading regressions; physical device/IME/AT checks remain separate.

## Return to top without covering content

CR10a moves ScrollToTop into normal flow after page content inside MobileLayout's existing main scroll owner. A visible Back to top label replaces the fixed circle; the accessible name remains Scroll to top. It appears after the existing320px scroll threshold. The row reserves its space while visually/semantically hidden so becoming visible does not move the final row or change the scroll limit. It does not cover intermediate controls or require guessed offsets above navigation/utilities. The obsolete floating-return bottom inset is removed; unrelated FloatingActionButton offsets and active-composer suppression remain.

Activation scrolls the same owner to zero using the existing system reduced-motion preference, then focuses its first h1/h2 (or main fallback). A temporary tabindex is removed on blur when the heading was not already focusable. This preserves keyboard position when the return control hides. It is an end-of-content shortcut; mid-list scrolling remains ordinary browser/native scrolling. [Checkpoint37](frontend-renewal/37-scroll-return.md) records shared consumer dispositions, actual layout tests and remaining native/AT/large-text navigation-density gates.
