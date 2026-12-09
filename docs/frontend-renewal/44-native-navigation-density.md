# CR10b — Native navigation at large text

Status: **source-verified plan only; no implementation**. Deliver F13c first. This bounded correction precedes F13d1 because the same native320px/200% defect is visible in Home, Goals, History and Book Detail captures. Checkpoint20 permits reordering for a concrete blocker; mobile/tablet accessibility is an original user priority. It does not close all CR10 acceptance.

## Verified cause and owner

MobileBottomNav renders labelled semantic Links from getMobileNavItems. MobileLayout is its shared production owner and decides native/PWA tabs versus browser Menu or expanded sidebar. index.css defines the grid with `minmax(min(100%, 3.5rem), 1fr)`. At a32px root font that minimum becomes112px; five destinations wrap into multiple rows at320px. Their scaled minimum heights then consume much of the viewport. The inspected F13c compact200 record image shows the consequence. Do not infer a physical device, font setting or keyboard from this fixture.

The row's text already wraps and links have zero minimum width. A candidate correction uses the physical44px minimum touch width for grid packing while keeping label/icon/text scaling and the existing minimum height. It should preserve every label, Link, active state, runtime rule, safe inset, haptic/settings navigation handler and task/controller lifetime. Do not hide destinations or shrink accessible text to make the screenshot fit. Treat this as a packing defect, not a whole navigation redesign.

## Complete verification boundary

Capture the current actual nav before editing. Check five and social-disabled destination sets; native iOS/Android, standalone PWA, browser Menu and sidebar; phone320/390, narrow foldable-like280, tablet, landscape, large text and safe insets. Verify44px hit targets and nine-point clearance, readable unclipped labels, one row when the tested viewport fits all44px destinations, active semantics, keyboard and actual touch destination navigation. Measure nav and remaining main space; do not claim performance from geometry.

Use actual MobileLayout/MobileBottomNav with controlled boundaries and representative real Library/History content. Verify reflow/task/scroll preservation and shared timer/sync utility presence without replacing real links with receipts alone. Reuse existing shell and scroll-return regressions. F13c already owns its historic pre-fix captures; keep them rather than silently overwrite history. Record new before/after evidence separately.

Run types/lint/build, update existing local graph/vault/census and living shell contract, then commit the complete correction and continue F13d1/43-writing.md. Native OS/AT/keyboard behavior, broader utility density, contrast/F20 and other CR10 screen acceptance remain separate. No API, router or dependency migration is part of this child.
