# F13d2 notebook and deletion evidence

Started2026-12-10; verified2026-12-11, America/New_York. Source parent: `43b4588`. [Checkpoint47](../../47-book-notebook.md), [journal contract](../../../ui-journal-editing.md) and [manifest](verification.json) own the implemented scope and limits. [F14 source preparation](../../48-social-source-preparation.md) is next; it contains no application changes.

The dedicated fixture runs actual BookDetail, JournalEntriesList, journal hooks, editor, timer/provider and the production journal create/update/delete adapter over synthetic records/commits. It inherits unrelated shell/session controls. No live journal/account/storage/native synchronization was exercised. API read outcomes, auth identity, local commit/response failure and remote/read failure are controlled independently. Selected-record reads are canonical synthetic lookups; the original inherited fixture deliberately rejected that capability.

Final new matrix:71 ordinary passes,31 intentional skips (30 historical baseline cases and unsupported Firefox touch). Existing regressions:100 composers,60 save/media,35 actual History entry/composition cases. Save/media accounting is57 unchanged successful cases plus three corrected wording cases rerun across all engines; the original three failures are retained. They still assert the stored record, one write and cleared new draft. Retries and earlier68/64-case matrices are overlapping diagnostics, not additional passes. Total266 distinct browser passes;88 intentional skips across the final suites. Seventy units passed in seven files.

`baseline.json` hashes nine original views plus the separate immediate-delete observation in its report. Baseline font requests were awaited; final tests explicitly require loaded font faces. `captures.json` hashes57 final views, `measurements.json` retains38 geometry/style/touch records, and `touch-before-fix.json` records the actual WebKit retargeting. `diagnostics/initial-heading-phone.png` retains the first composition that spent too much space on heading/caption/count. Twelve distinct final captures and two baseline captures were manually reviewed. At200% text/short height, ordinary vertical scrolling is expected; the tests do not require all controls above the fold. A photograph can extend beyond the viewport while its own rendered frame remains uncropped.

## Reproduce

From the repository root, sequentially on Windows:

```powershell
$env:F13D2_RUN='reproduce'
npx playwright test --config=tests/playwright/book-notebook.config.ts --workers=1
$env:F13D1_RUN='f13d2-reproduce'
npx playwright test --config=tests/playwright/journal-composers.config.ts --workers=1
$env:F13C_RUN='f13d2-reproduce'
npx playwright test --config=tests/playwright/history-renewal.config.ts --grep 'smoke journal links|composition journals|direct journal|tablet record taps' --workers=1
npm run check-types --workspace=@brack/client
npx tsc -p tests/playwright/tsconfig.book-notebook.json --noEmit
npx tsc -p tests/playwright/tsconfig.journal-composers.json --noEmit
npx tsc -p tests/playwright/tsconfig.journal-save.json --noEmit
npx tsc -p tests/playwright/tsconfig.history-renewal.json --noEmit
npm run build
```

Journal-save's historical base config uses a default output directory that can clear other artifacts. Create this temporary wrapper under test-results, then run `npx playwright test --config=test-results/YOUR-WRAPPER.config.ts --workers=1`:

```typescript
import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import base from '../tests/playwright/journal-save.config';
export default defineConfig({ ...base,
  testDir: fileURLToPath(new URL('../tests/e2e', import.meta.url)),
  outputDir: fileURLToPath(new URL('./f13d2-reproduce-save', import.meta.url)),
  reporter: [['list'], ['json', {
    outputFile: fileURLToPath(new URL('./f13d2-reproduce-save.json', import.meta.url)),
  }]],
});
```

The seven unit files are offlineOperation.journal.test.ts, useJournalEntries.mutations.test.tsx, useJournalEntries.loading.test.tsx, NestedReaderLoading.test.tsx, useJournalEditor.test.tsx, RichTextEditor.test.tsx and JournalPromptHandler.test.tsx under their client src folders. Run them with `npm run test --workspace=@brack/client --` followed by the paths listed in the manifest. Scoped lint passed with zero warnings. The final one-line save-test wording adjustment also passed its own lint/type check and produced no graph topology change.

Raw reports/traces/logs remain local under ignored test-results. The manifest preserves report hashes, compact case outcomes, exact accounting and source/capture hashes. Regeneration changes timestamps/hashes. The initial composer regression run was intentionally interrupted during visual refinement and is not a completed pass. Original encoding/fixture, account-read setup, touch, stale selected-hint and copy failures remain diagnostics.

The graph/vault were refreshed locally with no semantic/API extraction. Three known Gradle parsing warnings remain; Obsidian preserved nine pre-existing filename collisions and pruned84 obsolete generated notes. Browser runtime shims/emulated touch are not physical iOS/Android/old-WebView/IME, VoiceOver/TalkBack, native durability/live-sync, cross-window atomicity, performance, full-theme contrast, legal or release certification. No attachment deletion/garbage collection or undo was added. The three pre-existing native wrapper edits are excluded from this batch.
