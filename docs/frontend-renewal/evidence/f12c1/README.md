# F12c1 barcode evidence

[Checkpoint36](../../36-barcode-acquisition.md) records source ownership, failures, exact verification and limits. The verification manifest preserves latest cases and report/source/capture hashes.

| Surface | Before | After |
| --- | --- | --- |
| Phone | [Generic card and idle square](before-baseline-barcode-390-baseline-barcode.png) | [Compact explicit camera intent](after-barcode-composition-phone-idle.png) |
| Tablet | [Original scanner](before-baseline-barcode-834-baseline-barcode.png) | [Exact-edition review/actions](after-barcode-composition-tablet-preview-actions.png) |
| Large text | No matching baseline | [Reachable primary action; known floating-control overlap](after-barcode-composition-compact200-preview-actions.png) |
| Touch | No matching baseline | [Actual WebKit scan/add/view control path](after-webkit-touch-tablet-can-scan-confirm-and-view-through-actual-controls-touch-preview.png) |

Seventeen captures:2 baseline,12 composition,3 tablet touch. Real scanner hook/flow, ScanBarcode, AddBook and Library render with actual fonts/themes/shell; native plugin, media stream/decoder and provider/add boundaries are controlled. Media doubles verify attachment/disposal calls, not actual camera playback. The local create service is separately retained from F12b; remote scan add is separately unit-tested. No physical native/AT/SQLite/sync/performance/legal acceptance is claimed. CR10a immediately owns the visible floating ScrollToTop overlap; F12c2 still owns cover OCR.
