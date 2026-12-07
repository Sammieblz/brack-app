# F13b — Goals

Status: **source analysis only, not implemented**. F13a is implemented/browser-verified at [checkpoint40](40-home-goals-history.md). Do not interpret this plan as shipped. User authorizes continuous implementation, verification and commits; no routine approval stop is required. Preserve unrelated native wrapper edits.

## Verified owners and defects

Graph query `GoalManager GoalsManagement GoalsSheet goal period progress` found the actual owners; generated `obsidian/GoalManager().md` links both production callers. Source confirms only `GoalsManagement` and `GoalsSheet` render GoalManager; Dashboard renders the latter. `/goals` is still onboarding compatibility; management is `/goals-management`. Do not replace route meaning. `useGoals` has one production consumer: GoalManager.

At pre-F13b source, GoalManager shows a literal `const current = 0`, animates that number from zero on ref attachment, adds mixed target units into one total, truncates long target text, and reports success/completion effects after hook functions that swallow failed writes. Create has no synchronous pending lock; numeric input silently clamps/truncates instead of reporting invalid values. Create/date draft has no dirty/pending departure guard. GoalsSheet lacks an explicit account/loading key/mask; the Home parent masks it, but the reusable owner must also be safe.

The existing `services/api/goals.ts` writes local/offline records, queues sync and then returns. `fetchGoals` currently returns a remote result after ordinary hydration, so stale remote state can hide pending local creations/completions/deletes. Existing repository `upsertRemoteManyPreservingLocal` can preserve pending changes/tombstones atomically. Do not replace the local data model or claim remote acknowledgment from a local commit. Mutation continuation/account checks and stable create identity need tests before any success announcement.

## Progress source and rule boundary

`supabase/migrations/20260505101000_reading_completion_transaction.sql:245` is the only discovered goal-counting transaction. Its inclusive period rules count completed books by `date_finished`; page goals sum saved `current_page` of books updated/created in the period; minute goals sum session durations plus progress-log time in the period. These are existing source semantics, including their limits. A frontend overhaul must not silently replace them with page deltas or combine units. Check the actual latest function/source, date representation and tombstone handling before choosing a projection. All-time Dashboard core stats cannot prove period progress. A device/local projection must be labelled accordingly and distinguish unavailable/loading/partial data from zero; it cannot claim authoritative automatic completion or grant rewards.

## Complete implementation boundary

Reconstruct a compact reading-target list with clear unit/period/date/state and plain progress meaning, explicit primary create action, completed/expired/upcoming/inactive groups and reachable per-goal controls. Remove mixed-unit totals and render-time count-up. Preserve theme IDs/fonts/Iconoir. Keep the existing accessible DatePicker and adaptive task; no Ionic production adoption is authorized by its isolated fixture.

Create/edit must keep raw target/date drafts, validate finite safe positive integers and ordered date-only ranges without invented product bounds, show an immediate readable target summary, guard dirty departure and veto pending departure. Use one task owner through page/sheet and phone/tablet/desktop reflow. Clarify uncertain commits and retain stable submitted identity for retry; confirmed local save must remain success if the following list refresh fails. Delete/complete must show failures truthfully, reject duplicate intent, preserve account scope and avoid closing confirmations or celebrating an unconfirmed write. Completion is an explicit user action, not a client-inferred reward.

Verify actual GoalsManagement and Home→GoalsSheet, not only a standalone form. Controlled boundaries may simulate service outcomes, but meaningful hook/repository tests must cover stale reads, tombstones and account continuations. Baseline before changes, then sequential Chromium/WebKit/Firefox for create/edit/date validation, dirty/pending/failed/uncertain outcomes, duplicate suppression, account/auth replacement, complete/delete, refresh failure, cached/no-goal/read-error states, back/focus/draft retention and all composition profiles. Run affected Home/overlay/date/route regressions, units/types/lint/build, inspect actual captures, update local graph/Obsidian/census and living contract, then commit/push and continue F13c History.

## Next exact action

Commit/push the verified F13a delivery first. For F13b, capture actual page/sheet baseline; revalidate source at its committed parent, resolve period projection truthfully, then implement one complete task family. Record diagnostic failures and distinct versus overlapping pass counts; do not certify device/AT/backend/performance from the fixture.
