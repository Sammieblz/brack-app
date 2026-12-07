# F13 - Home, goals, history and journal composition

Status: prepared next family2026-12-07; not implemented by F12d. Start after checkpoint39 passes and is committed. The user's continuous delivery/commit authorization supersedes routine historical review stops.

## Family boundaries

Use S05/S10/S12 in `05-screen-specifications.md`, the F13 execution ticket and the coverage reconciliation. Four complete children prevent a representative Home fixture from claiming the whole family:

1. **F13a Home**: actual Dashboard loading/content/empty/cached/partial/error states, current/secondary books, active/paused/frozen session actions, reading-first layout and compact progress with labelled Journey/Goals/Recent activity access. Preserve Dashboard read-model contracts, confirmed reward/streak lifetimes and GoalsSheet ownership. Verify all actual ContinueReading/DailyFocus/streak action invokers and existing session/progress regressions.
2. **F13b Goals**: actual GoalsManagement, GoalManager and GoalsSheet callers. Trace all live forms before replacing visual composition; preserve date/period/unit/inclusive range and save/delete ownership. Active/completed/expired and invalid/pending/failure states need readable targets, progress and explicit actions. `/goals` remains the existing onboarding redirect, not a new management entry.
3. **F13c History**: actual ReadingHistory logs/journals, semantic direct entry navigation, filters/search/date grouping, cached/error/empty states and detail-to-Back context. Preserve F11 progress corrections and do not invite duplicate recording.
4. **F13d Writing**: actual JournalEntryDialog and QuickJournalEntryDialog plus RichTextEditor/Toolbar, selectors and attachment lifecycle. Preserve F01 persisted-write versus refresh-failure outcomes. Focus content, group optional metadata, label the actual editor, make format controls keyboard usable, keep the old attachment until replacement saves, retain text/metadata on failures and test real entry invokers.

Each child stops for Playwright and actual screen capture review, updates its own evidence and living contract, then commits and proceeds. Do not mark the family complete until all four children and their cross-surface regressions have dispositions. Device/AT/latency gates remain separately unverified.

## Initial Home source observations (before F13 edits)

Graphify query `Dashboard ContinueReadingSection ReaderHud GoalsSheet` and source `screens/Dashboard.tsx` locate the live owners. The query is broad/truncated; verify specific incoming/outgoing references using source/census and generated Obsidian notes rather than treating its first35 nodes as exhaustive.

Dashboard currently supplies ReaderHud as header secondary content, then renders ContinueReadingSection, DailyFocus, full streak card, GoalAndInsightCard, ListsShortcutCard and RecentActivityCard. ReaderHud and the full streak card can compete with the primary reading action. Compact versus wider headers switch at the legacy mobile adapter while one GoalsSheet remains outside that switch. F11 already established timer/progress ownership; preserve it. Current auth-loading branch uses a separate skeleton composition and `showBottomNav=false`, so inspect its navigation availability and content allocation, not only the loaded branch.

Before implementation, capture the actual current screen, read `useDashboardHomeData` and relevant tests/fixtures, trace timer fields and every reading action, inspect Header/ReaderHud/streak consumption and classify any data-freshness contradictions. Do not remove subscriptions or change queries based on visual clutter alone. Continue reading must remain usable when Journey fails, is expired/cached or gamification is off. Trace and verify long titles, multiple books, no books/current books and large text on phone/tablet/browser/desktop.

## Continuation checklist

Record start HEAD/worktree; preserve the three unrelated native wrapper edits. Query graph first, use Obsidian source notes, inspect all production consumers and matching skill references. Choose the next bounded child from this family, collect baseline, implement complete states, run sequential Chromium/WebKit/Firefox and meaningful units/types/lint/build, review captures and record source/device limits. Update graph/Obsidian locally and durable ledger before commit/push. F14-F21 and remaining CR queues still follow; F13 is not the last ticket.
