# CR10a - Unobscured return-to-top control

Status: **Implemented and browser-verified within scope2026-12-07; delivery authorized.** Baseline `0eea988`. The user permits continuous implementation/commits. Resume F12c2/checkpoint38 next; full CR10 and physical/native/AT gates remain open.

Graphify query `ScrollToTop MobileLayout` and source/consumer census verify one production ScrollToTop caller: MobileLayout, shared by all route/screen families. It currently renders outside main as a fixed circle above the footer. Bottom scroll padding protects only final content, not every intermediate action: the circle still covers Scan another in the final barcode capture. Existing Settings/composer CSS suppresses it for some active tasks, leaving ordinary browsing/forms vulnerable.

Implementation boundary: move the return control to normal flow after page content inside the existing main scroll owner. Keep the existing threshold/reset listener and system reduced-motion scroll preference. Give it a readable visible label and44px minimum target; keyboard activation returns focus to the page heading before the control hides. Remove only obsolete floating-control inset rules and retain unrelated FloatingActionButton/composer contracts. Do not introduce viewport inference, another scroller, fixed offsets, new motion or domain changes.

Verification: unit-test actual control focus, reset/threshold, reduced-motion and listener cleanup. Playwright checks real Library final content in browser/native/PWA/sidebar/large-text/combined-utility layouts, normal-flow geometry, keyboard return and heading focus, and field/action retention through reflow. Recheck actual scanner200% controls and existing shell/composer suppression. Source inheritance is not visual acceptance for every MobileLayout consumer. Preserve original failed/occluded capture and add honest after evidence.

## Implemented boundary and source consumers

`MobileLayout` now renders ScrollToTop after its page content inside the same main node. The return row is normal flow, with a visible Back to top label and existing Scroll to top accessible name. It reserves its space while visibility/aria-hidden hide it before the existing320px threshold, preventing a new scroll limit/layout jump at the moment it appears. The44px minimum control wraps at large text. Activation scrolls the existing owner and focuses h1/h2 (main fallback), preserving an existing tabindex or removing a temporary one on blur. OS reduced motion keeps the existing auto/smooth choice; there is no entrance animation or fixed-position offset. The obsolete4.5rem return-control inset is removed; unrelated floating-action offsets and composer suppression remain.

One production ScrollToTop caller: MobileLayout. Twenty-five direct production screen consumers, verified by imports/actual JSX and census:

| Disposition | Consumers |
| --- | --- |
| Actual shell/browser verification in this child | MyBooks; AddBook/EditBook through existing full shell regression; ScanBarcode and AddBook scanner through actual composition/action checks; BookClubDetail through actual Chat/Overview pending/newer-draft test |
| Source-verified shared normal-flow ownership; individual screen-family acceptance remains elsewhere | Achievements, Analytics, BookClubs, BookDetail, BookListDetail, BookLists, Dashboard, Feed, GoalsManagement, Messages, PostDetail, Profile, ProgressTracking, Readers, ReadingHistory, ReviewDetail, Reviews, ScanCover, Settings, UserProfile |

This changes a shared return shortcut, not each family's content/navigation/service implementation. It does not certify every screen's visual design, native lifecycle, assistive technology traversal or performance. Public/auth/onboarding/support screens without MobileLayout are outside this caller set. The end-of-content shortcut replaces the old mid-scroll floating access; ordinary scrolling remains available everywhere.

## Verification checkpoint

Initial units4/4 and Chromium pilot5/5 pass. The client type check caught an incomplete overloaded scrollTo test-double signature, corrected to accept both options and x/y overloads; final types/units rerun before commit. Production build passes29.84s,125 precache entries,3997.42KiB, retaining existing large-chunk warnings. Fixture types/lint pass with zero errors/warnings. New complete Library matrix21/21 covers browser/native phone/native tablet/standalone/sidebar/native landscape/320px200% with timer/offline utilities, actual normal-flow geometry/hit target, keyboard activation and focused heading. Full existing shell, actual scanner action-grid and live composer regressions are pending before closeout.

The scanner test now checks9 hit-test points across each Add/Review/Scan another/Manual action after scrolling it fully into view, catching the original right-side circle overlap that a center-only assertion would miss. Keep the original before capture as evidence; do not claim that primary-action visibility alone established unobscured secondary controls.

Final verification:21/21 actual-font/browser-policy return cases;63/63 complete adaptive-shell regressions;21/21 actual scanner composition/touch cases with9-point checks for all four actions;3/3 actual club Chat/Overview pending/newer-draft/suppression cases. Existing regressions total87, not extra new scenarios. Original5-case pilot and21-case pre-font matrix overlap the final21 and are not added. Final client/fixture types, lint and4 units pass. Local Graphify/cluster/Obsidian/HTML:10978 nodes,24060 edges,734 communities,11697 notes;15 pre-existing note conflicts preserved,102 obsolete generated notes pruned,3 Gradle parser warnings. Census remains39 routes/537 modules/330 presentation/33 screens/293 components/51 presentation entries without a static source path. Twenty-two captures and exact report/source hashes are in the [manifest](evidence/cr10a/verification.json). Continue F12c2 cover OCR immediately after commit.
