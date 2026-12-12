# Shared post conversations and concern handoff

PostCard has three production callers: Feed, PostDetail and UserProfile. Feed/read-window ownership is in [social feed](ui-social-feed.md). The F14b family and evidence are tracked in [50](frontend-renewal/50-post-conversations.md); [51](frontend-renewal/51-post-report-handoff.md) owns the first concern-handoff child. Do not describe this as full post/profile reconstruction.

## Concern handoff

Report opens a review task. It does not submit a report, send support mail or change share counts. No exported post-report mutation was found in the frontend services used by this action. The existing SupportContact form has a Privacy & safety category and an independently verified submission contract. Keep that service's consent, security, request identity and acceptance checks; never replace it with a success toast.

The task identifies the post, states that no report has been sent, and offers a readonly public post link, Copy post link, Contact support and Close. A supplied share URL must pass the existing trusted-origin check and match the post path; otherwise use the canonical public Brack origin. Installed-app local origins are not public concern links. Failure or lack of Clipboard keeps the link selectable and explains manual copying. A resolved copy announces only that the link was copied; the reader must still send their concern through support.

Copy is serialized for the current task. Closing remains available during copying. Closing or reader/post/auth-resolution replacement invalidates local feedback; it does not abort an already requested operating-system/browser copy. A generation identity prevents a previous reader's review reopening when that reader returns. Viewport changes keep the same mounted task and focus owner.

Web support links open separately with normal link/modifier behavior. Native uses the existing SupportPageLink external opener and its established in-app fallback when external opening fails. Successful separate opening leaves the current task and comment draft available. This child does not establish draft protection for every route departure or the native fallback; the remaining conversation work owns that scope. The handoff does not imply that a support message was sent.

Post options and the task footer have an explicit44px minimum. The task uses the existing adaptive overlay/Back owner, with exact return focus to Post options. The options invoker owns opening feedback; the next dialog does not add another opening haptic. Footer buttons have no hover translation/scale/shadow animation. The support action uses theme foreground/muted surface colors, with measured contrast in the recorded default/dark/paper fixtures. Other themes, assistive technology and physical devices retain their separate acceptance gates. Android hardware Back registration is Android-only; an iOS fixture must not pretend to emit that event.

## Remaining shared post work

PostCard layout/reaction/share/removal/block/media, PostDetail reader ownership and UserProfile's current reaction state are still F14b. The original profile Like no-op and unconfirmed deletion behavior are preserved as baseline findings, not accepted product behavior or repaired outcomes. Profile's table projection is smaller than the canonical one-post response: it does not supply the same signed media or current-reaction fields. Fixtures must reflect that distinction rather than silently filling fields the real service omits.

Preserve visited CommentThread owners and their draft/pending/retry behavior. Do not put independent links/actions inside another destination link, apply page-level swipes over selectable writing, infer share delivery from chooser presentation, or invent a private-book viewer-copy field. Service/backend visibility remains authoritative. A native plugin, a synthetic callback or a passing route receipt does not establish physical native, screen-reader, performance or legal conformance.
