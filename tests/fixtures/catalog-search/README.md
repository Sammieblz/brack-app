# F12a catalog fixture

Run `F12A_RUN=<label> npx playwright test --config=tests/playwright/catalog-search.config.ts --grep-invert=baseline` from the repository root (use PowerShell environment syntax). Port8107 and a separate Vite cache; browser matrices run sequentially on Windows.

Renders actual AddBook, BookSearch, MyBooks, responsive shell, Back, confirmation and existing loading primitives. Auth/read-model/local/native boundaries reuse the adaptive-shell fixture. Only search responses and create outcomes are controlled in api.ts; the actual service transport, cache repository, SQLite, sync and hardware are not exercised. The wildcard Book Detail destination is a receipt, not rendered BookDetail. Review query links are source-traced and their actual URL payloads are exercised at AddBook; this fixture does not render the full review screens.

`window.catalog` controls result/empty/error/deferred/cached/stale responses; snapshot lists queries, create calls and pending request IDs. `settle(id, outcome, optionalTitle)` controls request order. `configureCreate(resolve|reject|defer)` and `finishCreate()` control the parent's create boundary. Counted create calls are attempts, not proof of production outbox writes or remote synchronization. No live account mutations.

Profiles use actual theme CSS/fonts,390/834/1440 widths,320 at200% text and short landscape. iOS is a controlled runtime profile. Touch contexts and keyboard checks exercise browser input; they do not prove physical native camera, keyboard or assistive technology. Manual/scanner/import reconstruction and reader-owned durable drafts remain separate F12 children.
