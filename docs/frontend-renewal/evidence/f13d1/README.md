# F13d1 journal composer evidence

Source parent: `8387615`. User-facing date:2026-12-10. [Checkpoint46](../../46-journal-composers.md) and [verification manifest](verification.json) define the implemented child and its limits. F13d2 notebook/deletion is next; the parent writing family remains open.

The actual BookDetail list/editor and Timer Finish/provider/prompt paths use controlled browser repositories. Eighteen before captures came from the existing reading-session fixture before production edits; it supported create and intentionally rejected update/delete. The final dedicated writing fixture inherits that actual application and adds a reader-scoped synthetic update boundary. This enables edit/rejection/retry readback, not live storage certification.

`baseline.json` hashes18 before views. `captures.json` hashes114 after views. `geometry.json` retains60 writer/caret measurements; `formatting.json` retains six final computed appearances. `caret-before-fix.json` and `formatting-before-fix.json` retain observed failures. Eighteen distinct after views and three before views were manually reviewed. Raw runner reports/traces/logs remain ignored in local test-results; the manifest records their hashes and compact case results. Regeneration produces new timestamps/hashes.

Final counting is100 distinct new cases plus249 existing regressions, with73 units. Six formatting cases supersede the same six cases in the complete100; they are not additional passes. The earlier82-case matrix and targeted retries are diagnostic overlap. Fifty-six intentional skips are54 historical baseline cases and two unsupported Firefox touch cases. The separate existing Windows WebKit navigation gate in checkpoint44 is unaffected.

## Reproduce new coverage

Run from the repository root, sequentially on this Windows workspace:

```powershell
$env:F13D1_RUN='reproduce'
npx playwright test --config=tests/playwright/journal-composers.config.ts --workers=1
npm run check-types --workspace=@brack/client
npx tsc --project tests/playwright/tsconfig.journal-composers.json --noEmit
npm run build
```

The final full run report is f13d1-final-complete.json; the six post-CSS formatting cases are in f13d1-formatting-final.json. To isolate them, add `--grep 'native type semantics'`. An unchanged full run against the final source includes the strengthened formatting assertions. Baseline captures require the parent source and inherited reading-session fixture; setting a baseline flag on the changed application does not recreate the original source.

Run the seven unit files through the client workspace:

```powershell
npm run test --workspace=@brack/client -- src/hooks/useJournalEditor.test.tsx src/hooks/useJournalEntries.mutations.test.tsx src/hooks/useJournalEntries.loading.test.tsx src/components/JournalPromptHandler.test.tsx src/components/rich-text/RichTextEditor.test.tsx src/contexts/TimerContext.test.tsx src/components/social/CreatePostDialog.test.tsx
```

## Reproduce existing consumers safely

Several historical configs have a default output directory that could clear other test-results artifacts. Create a temporary config under test-results with explicit testDir/outputDir/reporter, using this template and one row below at a time. Never run browser matrices concurrently or reuse their Vite caches/ports.

```typescript
import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import base from '../tests/playwright/journal-save.config';
export default defineConfig({
  ...base,
  testDir: fileURLToPath(new URL('../tests/e2e', import.meta.url)),
  outputDir: fileURLToPath(new URL('./f13d1-reproduce-journal-save', import.meta.url)),
  reporter: [['list'], ['json', {
    outputFile: fileURLToPath(new URL('./f13d1-reproduce-journal-save.json', import.meta.url)),
  }]],
});
```

| Base config | Filter | Ordinary passes in this batch |
| --- | --- | --- |
| journal-save.config | Whole suite |60 |
| adaptive-overlays.config | Whole suite |51 |
| responsive-composers.config | `--grep 'Feed post'` |24 |
| frontend-semantics.config | `--grep 'F03 writing semantics'` |6 |

Use a distinct wrapper/output name per row, then run `npx playwright test --config=test-results/YOUR-WRAPPER.config.ts --workers=1` with its filter. Reading-session and History already support independent run names:

```powershell
$env:F11C_RUN='f13d1-reproduce'
npx playwright test --config=tests/playwright/reading-session.config.ts tests/e2e/reading-session.spec.ts --workers=1
$env:F13C_RUN='f13d1-reproduce'
npx playwright test --config=tests/playwright/history-renewal.config.ts --grep 'smoke journal links' --workers=1
```

These contributed105 and three passes respectively. The existing suites ran before the final journal-only link/list/quote CSS; the six actual formatting cases were rerun afterward. No shared service/default-editor behavior changed after those regressions.

One existing TimerContext Fast Refresh named-export lint warning was reproduced from parent8387615 and retained unsuppressed. Other changed files passed scoped lint with zero warnings. Installed Node YAML parsing validated relevant skill metadata and changed journal links; the official Python skill validator could not run because PyYAML was unavailable. Browser results do not establish physical native/IME/assistive-technology, native storage/synchronization, performance budgets, full-theme contrast, legal or release acceptance.
