# F12b manual/review entry evidence

[Checkpoint35](../../35-manual-book-entry.md) records scope, exact verification, failures and limits. The verification manifest records distinct cases and artifact/source hashes.

| Surface | Before | After |
| --- | --- | --- |
| Phone | [Long uniform form](before-baseline-manual-390-baseline-manual.png) | [Essentials and optional groups](after-manual-composition-phone-essentials.png) |
| Tablet | [Original metadata form](before-baseline-manual-834-baseline-manual.png) | [Grouped form and actions](after-manual-composition-tablet-essentials.png) |
| Large text | No matching baseline | [Normal-flow actions](after-manual-composition-compact200-details-actions.png) |
| Dark | No matching baseline | [Theme-aware details](after-manual-composition-dark-details-actions.png) |
| Touch | No matching baseline | [WebKit tablet Save action](after-webkit-touch-tablet-native-profile-saves-through-its-visible-action-tablet-touch-action.png) |

Real AddBook/BookSearch/MyBooks and existing shell/Back/confirmation render with actual fonts/theme CSS. API/auth/repository/device boundaries are controlled; Book Detail is a destination receipt. Local create/readback correctness is separately unit-tested against repository doubles. This is not physical native/AT/SQLite/sync/performance or legal acceptance. Baseline2 and after17 captures are exported from Playwright attachments; report histories remain under test-results.
