# F14 — Social source preparation

Status: **next main family; source preparation only, no F14 application changes**. Finish [notebook47](47-book-notebook.md) verification/delivery first. The parent [execution ticket](09-execution-plan.md) and S14–S16 in [screen specifications](05-screen-specifications.md) remain authoritative. No representative Feed fixture closes clubs/readers/reviews/profile requirements.

## Verified entry map, pending detailed inspection

Scoped Graphify Feed/PostCard/CreatePostDialog/useSocialFeed query identifies related symbols; verify actual JSX rather than treating a community/edge as a mounted consumer. Current source search `<PostCard\b` across all production TSX finds **three owners**: Feed, PostDetail and UserProfile. BookClubDetail is graph-related but does not mount PostCard. Shared PostCard changes need all three actual consumers and their auth/state parents. Source is unchanged from43b4588 for these files.

Feed currently uses a compact Activity heading versus expanded Activity Feed, a leading Community pulse card, Posts/Activity tabs, a desktop At a glance card and a separate application-owned CreatePostDialog outside responsive headers. Keep that stable task/return-focus structure and Posts' forceMount/hidden/active contract; it protects visited CommentThread drafts. The shell's canonical Feed destination and IA specification need a deliberate consistent heading, not another silent rename.

Feed calls useSocialFeed for its summary/refresh; ActivityFeed calls that hook again for the displayed activity list. This is a source-verified duplicate ownership, not a measured request-count or observed stale-refresh result yet. Trace actual pull-refresh and publishing callbacks to the rendered owner before changing it. ActivityFeed also has a green pulse and index-based delayed entry wrappers; any motion edits require the animation skill and reduced-motion/interruption evidence. PostCard contains its own share/delete/block callbacks, comments and ActionSheet; only its initial source section has been inspected so far. Do not infer their pending/confirmation/ownership safety from a function name or earlier CR tickets.

## Next bounded actions

1. Read the relevant [feed policy](../social/feed-policy.md), [navigation contract](../ui-navigation-notifications.md), [action feedback](../ui-action-feedback.md), CR01/CR02 composer and CR06 social destination checkpoints, plus the exact S14 section. Use the current source census for all changed consumers.
2. Inspect the remaining Feed/PostCard/ActivityFeed/hooks and live PostDetail/UserProfile parents in bounded reads. Trace feature/social-disabled/auth loading, loaded/error/partial/pagination, mutation outcomes, comments/editor/overlay/return focus and media states. Separate current contracts from unsupported hypotheses.
3. Define coherent children only after that map: Feed/Activity composition and refresh ownership; shared post/detail/profile/publishing/comments; clubs/discussion/member/admin; Readers/profile; reviews/detail/composition as needed. Each needs complete actual entry/state/visual evidence and its own verified commit. These are candidate boundaries, not implemented child tickets or new product rules.
4. Reuse the smallest existing live/responsive/social-destination fixture boundaries where they can exercise actual owners; extend dedicated caches/ports and synthetic outcomes where needed. Capture current branded mobile/tablet/large-text/theme views before source edits. Do not send real posts, reactions, messages or moderation commands in verification.
5. Preserve privacy/service permission rules, themes/fonts/Iconoir, drafts, pressed reactions, explicit actions and one Back/scroll owner. Do not rebuild a card alone and claim the whole family is done. Do not install Ionic or replace routing outside F06's unresolved adoption gate.

F15–F21, the open corrective queue and physical native/AT/performance/release gates follow the main plan. Current continuation authorization includes commits and the established frontend-renewal push; no routine approval pause is required.
