# Reviewed notebook views

Final source verified2026-12-11. Twelve distinct final captures were inspected; their hashes are in [captures.json](captures.json). Two original captures ([phone](before/baseline-notebook-phone-native.png), [320px200%](before/baseline-notebook-compact200.png)) were reviewed before implementation. The [intermediate heading](diagnostics/initial-heading-phone.png) explains the subsequent space reduction.

| Final view | Observed |
| --- | --- |
| [Chromium phone native](after/chromium/notebook-reading-and-reachable-actions-phone-native-notebook.png) | Heading/count/Add share available width; search is disclosed; first writing line is visible above tabs |
| [Chromium phone browser](after/chromium/notebook-reading-and-reachable-actions-phone-browser-notebook.png) | Browser menu layout leaves more writing visible; full note/tags remain readable |
| [WebKit tablet](after/webkit/notebook-reading-and-reachable-actions-tablet-notebook.png) | Plain articles and secondary entry actions fit the reading column |
| [Chromium desktop](after/chromium/notebook-reading-and-reachable-actions-desktop-passage.png) | Existing book pane retained; rich passage, list/link and full attachment frame remain readable |
| [WebKit landscape](after/webkit/notebook-reading-and-reachable-actions-landscape-passage.png) | Short viewport uses ordinary scrolling; image frame preserves its contents |
| [Chromium320px200%](after/chromium/notebook-reading-and-reachable-actions-compact200-notebook.png) | Heading/count wrap; no all-controls-above-fold requirement |
| [WebKit320px200% passage](after/webkit/notebook-reading-and-reachable-actions-compact200-passage.png) | Link words wrap, markers remain visible, full image frame scales to width |
| [Firefox tablet200%](after/firefox/notebook-reading-and-reachable-actions-tablet200-notebook.png) | Heading, count and primary action fit; surrounding BookDetail header remains its existing scroll owner |
| [Chromium dark](after/chromium/notebook-reading-and-reachable-actions-dark-notebook.png) | Theme identity retained with visible notebook hierarchy and content |
| [Firefox paper](after/firefox/notebook-reading-and-reachable-actions-paper-passage.png) | Paper palette, full passage/attachment/tags and long reflection remain intact |
| [Chromium rejected review](after/chromium/deletion-review-cancel-Escape-pending-duplicate-failure-retry-and-adjacent-focus-rejected-review.png) | Enlarged rejected task retains preview and clear failure text; vertical scrolling reaches actions |
| [Firefox rejected review](after/firefox/deletion-review-cancel-Escape-pending-duplicate-failure-retry-and-adjacent-focus-rejected-review.png) | Same retained task/error at enlarged text; successful retry/focus is verified behaviorally |

[Measurements](measurements.json) retain normal-phone first-line/footer bounds in all engines, article/content bounds, rendered link/list/quote styles and final touch events. The actual tap/cancel/retry assertions establish activation; these images alone do not. A photograph extending beyond a short viewport is different from CSS cropping within its frame. Existing header/pane behavior and full-theme contrast remain separately owned acceptance. Browser emulation, screenshots and computed geometry do not establish physical device/IME, assistive-technology, performance or legal conformance.
