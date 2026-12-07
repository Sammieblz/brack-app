# F12c2 cover-review evidence

[Checkpoint38](../../38-cover-recognition.md) records source boundaries, failures, final verification and remaining device gates. The verification manifest preserves exact reports/latest case results and source/capture hashes.

| Surface | Before | After |
| --- | --- | --- |
| Phone | [Generic card and large idle square](before-baseline-cover-390-baseline-cover.png) | [Explicit photo intent and compact hierarchy](after-cover-composition-phone-idle.png) |
| Tablet | [Original cover scanner](before-baseline-cover-834-baseline-cover.png) | [Editable uncertain text and disclosed detail](after-cover-composition-tablet-review-actions.png) |
| Large text | No matching baseline | [Shortened header and reachable actions](after-cover-composition-compact200-review-actions.png) |
| Touch | No matching baseline | [Actual WebKit review-to-search action](after-webkit-touch-tablet-can-read-a-cover-and-search-through-actual-controls-touch-review.png) |

Nineteen captures:2 historical baseline and17 final views (seven composition pairs and three tablet-touch views). Final views come from the24-case post-review refinement run, overlapping the complete90-case matrix; they are not24 extra distinct scenarios. Existing regressions are75 manual,57 catalog and9 barcode after the corrected fixture wiring. The original failed barcode readiness run and interrupted early visual run remain recorded separately.

Real ScanCover, hook, canvas preprocessing/parser, inputs/storage, AddBook, catalog and Library render with existing shell/Back/confirmation/fonts/themes. Photo and Tesseract recognition are synthetic; providers/repositories/auth/native responses are controlled. Returned-worker cleanup/ownership is separately unit-tested. This does not establish actual OCR accuracy, physical camera/photo/lifecycle/IME/AT, language-download/offline availability, live persistence/sync, performance or legal acceptance. Native process-death photo restoration and initialization before a worker handle exists remain explicit integration limitations.
