# F12a catalog search evidence

The [checkpoint](../../34-catalog-search.md) records scope, failures/fixes, verification and remaining F12 children. [Verification manifest](verification.json) preserves report summaries, latest case outcomes and source/capture hashes.

| Surface | Baseline | Reconstructed |
| --- | --- | --- |
| Phone | [Cards, truncated titles, nested scroll](before-baseline-catalog-390-baseline.png) | [Book-focused edition rows](after-catalog-composition-phone-results.png) |
| Tablet | [Generic result cards](before-baseline-catalog-834-baseline.png) | [Reading hierarchy and actions](after-catalog-composition-tablet-results.png) |
| Large text | No matching baseline | [Reachable edition actions](after-catalog-composition-compact200-edition-actions.png) |
| Dark | No matching baseline | [Theme-aware results](after-catalog-composition-dark-results.png) |
| WebKit touch context | Failed tap recorded in manifest/trace | [Actual manual review after one tap](after-webkit-touch-tablet-retains-its-catalog-when-changing-method-and-expanding-touch-tablet-review.png) |

Two baseline captures precede production reconstruction. Seventeen after captures come from the final57/57 three-engine run. Existing shell18/18 and reading-tab3/3 regressions are separate, not extra new scenarios. Twenty-two units and final types/lint/build pass.

The real AddBook, BookSearch and MyBooks render with existing shell/Back/confirmation primitives. API/repository/create/native responses are controlled; Book Detail is a destination receipt. Actual font CSS and theme palettes are used, and fonts are awaited before composition captures. The fixture does not prove physical camera, safe-area/IME/toolbar, AT, SQLite/outbox, sync, cross-account create correctness or measured performance. The manual form in touch screenshots is a handoff to the existing form, not its completed reconstruction. F12b/c/d remain open.

The WebKit diagnostic preserved a tap landing on Review details while custom focus reveal scrolled its containing tab panel before click. The final shared-shell guard fixes that sequence without changing the action into a programmatic click. Keyboard Search also retains focus while an aria-disabled state and synchronous lock block repeated pending queries. See checkpoint34 for the actual sequence and original failures.
