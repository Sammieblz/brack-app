# Reproduce checkpoint45 checks

Run from repository root in PowerShell with installed dependencies/browsers. Run full browser matrices sequentially on this Windows workspace. Use independent report/output directories; do not let a default suite clean another run's artifacts. These are controlled fixture tests, not native-device or live-server checks.

```powershell
$env:CR10C_RUN='full'
npx playwright test --config=tests/playwright/reading-space.config.ts --workers=1
$env:F13C_RUN='cr10c-regressions-final'
npx playwright test --config=tests/playwright/history-renewal.config.ts --workers=1
$env:F11A_RUN='cr10c-regressions'
npx playwright test --config=tests/playwright/book-detail.config.ts --workers=1
$env:F11B_RUN='cr10c-regressions'
npx playwright test --config=tests/playwright/reading-progress.config.ts --workers=1
$env:CR10A_RUN='cr10c-regressions'
npx playwright test --config=tests/playwright/scroll-return.config.ts --workers=1
```

For the three older configurations without output environment parameters, the actual run used small ignored wrappers at test-results/cr10c-{shell,adaptive,semantics}-check.config.ts. Their complete shared pattern is below; replace FAMILY and NAME using the table, then run `npx playwright test --config=test-results/cr10c-NAME-check.config.ts --workers=1`. These wrappers alter only testDir resolution, artifact output and reporters; production/fixture behavior is inherited from the tracked base.

| FAMILY | NAME | Result prefix |
| --- | --- | --- |
| shell-scroll | shell | cr10c-shell-regressions |
| adaptive-shell | adaptive | cr10c-adaptive-regressions |
| frontend-semantics | semantics | cr10c-semantics-regressions |

```typescript
import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import base from '../tests/playwright/FAMILY.config';
export default defineConfig({
  ...base,
  testDir: fileURLToPath(new URL('../tests/e2e', import.meta.url)),
  outputDir: fileURLToPath(new URL('./cr10c-NAME-regressions', import.meta.url)),
  reporter: [
    ['list'],
    ['json', {outputFile: fileURLToPath(new URL('./cr10c-NAME-regressions.json', import.meta.url))}],
  ],
});
```

Actual app/node and fixture checks:

```powershell
npm --workspace @brack/client run check-types
npx tsc -p tests/playwright/tsconfig.reading-space.json --noEmit
npm --workspace @brack/client test -- src/hooks/useAppHeader.test.tsx src/hooks/useScrollPosition.test.tsx src/screens/navigation-recovery.test.tsx src/components/NativeHeader.test.tsx src/lib/shellPresentation.test.ts
npm run build
```

Scoped ESLint used --max-warnings=0 over the changed production hook/layout/screen/policy, both changed unit files, both changed browser specs and the new reading-space configuration. The final History assertion received an additional fixture-type/lint check. Preserve the known build/tooling warnings separately from scoped zero-warning lint.

After code/tests freeze, regenerate the census with `node docs/frontend-renewal/coverage-review/generate-inventory.mjs`, then run existing local Graphify update, cluster-only with --no-label --no-viz, and export obsidian/html. These do not authorize semantic/cloud extraction, hooks or watchers. Existing generated exports are local artifacts; use the source hashes/consumer inventory/final manifest when resuming elsewhere.

verification.json records exact final counts/report hashes, source hashes, geometry, skipped cases and limitations. Diagnostic retries/preliminary History runs overlap and must not be counted again. checkpoint.json remains historical before-only evidence. captures.json hashes the final exported images; visual-review.md names the16 after images actually inspected.
