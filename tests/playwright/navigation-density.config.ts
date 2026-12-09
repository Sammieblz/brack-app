import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import base from './adaptive-shell.config';

const run = process.env.CR10B_RUN ?? 'final';
export default defineConfig({
  ...base,
  testMatch: 'navigation-density.spec.ts',
  outputDir: `../../test-results/cr10b-${run}`,
  reporter: [['list'], ['json', { outputFile: fileURLToPath(new URL(`../../test-results/cr10b-${run}.json`, import.meta.url)) }]],
  use: { ...base.use, reducedMotion: 'reduce' },
});
