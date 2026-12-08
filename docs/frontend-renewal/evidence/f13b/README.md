# Goals renewal evidence

The [manifest](verification.json) and [checkpoint41](../../41-goals.md) record the actual GoalsManagement page, Home GoalsSheet and nested GoalEditor.

Final verification:143 distinct browser passes across Chromium/WebKit/Firefox,7 intentional skips (six historical baselines plus unsupported Firefox touch),36 existing browser regressions and47 unit cases. Types, scoped lint and production build passed. Earlier/focused runs overlap and are preserved with diagnostic failures; do not sum them.

88 images:4 historical before captures;72 after page/sheet/profile stages;12 after failure/recovery states. Actual fonts and brand tokens are loaded. Profiles cover native/browser phone, tablet, desktop, landscape,320px200%,tablet200%,dark and paper. Actual form/control bounds and calendar/primary actions have full-viewport44px/nine-point hit assertions, alongside nested focus/draft and pending/account/uncertain outcome tests. Images were visually reviewed; screenshots alone do not prove these invariants.

The real screen/hooks/primitives run with controlled API/sessionStorage/native/local-progress boundaries; separate real local-driver/outbox units cover canonical identities, pending/tombstone hydration and owner/version behavior. Browser captures do not establish physical Capacitor/SQLite/IME/AT, server/timezone/reward parity, encrypted storage, atomic cross-window exactly-once, performance, usability or legal conformance. Inherited palette/button/date/ring contrast remains F20; native320px200% navigation density remains CR10.
