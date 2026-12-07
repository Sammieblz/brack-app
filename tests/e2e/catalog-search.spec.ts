import { expect, test, type Page } from '@playwright/test';
import type {} from '../fixtures/catalog-search/main';
async function open(page: Page, query = '', width = 390, height = 844) {
  await page.setViewportSize({ width, height }); await page.goto(`/add-book?${query}`);
  await expect(page.locator('html')).toHaveAttribute('data-fixture-ready', 'true');
}
async function search(page: Page, query = 'Le Guin') {
  await page.getByRole('textbox', { name: 'Search books by title, author, or ISBN', exact: true }).fill(query);
  await page.getByRole('button', { name: 'Search', exact: true }).click();
}
for (const width of [390, 834]) test(`baseline catalog ${width}`, async ({ page }, info) => {
  test.skip(!process.env.F12A_RUN?.startsWith('baseline'), 'Historical baseline only');
  await open(page, '', width, width === 390 ? 844 : 1112); await search(page);
  await expect(page.getByRole('heading', { name: 'The Left Hand of Darkness', exact: true })).toBeVisible();
  await documentFonts(page); await info.attach('baseline', { body: await page.screenshot(), contentType: 'image/png' });
});
async function documentFonts(page: Page) { await page.evaluate(async () => { await Promise.all(['Inter', 'Merriweather', 'Playfair Display'].map(f => document.fonts.load(`16px "${f}"`))); await document.fonts.ready; }); }

const first = (page: Page) => page.getByRole('article', { name: 'The Left Hand of Darkness', exact: true });
test.beforeEach(({ page }) => { page.on('pageerror', error => { throw error; }); });
for (const profile of [
  { name: 'phone', width: 390, height: 844, query: '' }, { name: 'tablet', width: 834, height: 1112, query: '' },
  { name: 'desktop', width: 1440, height: 1000, query: '' }, { name: 'compact200', width: 320, height: 900, query: 'text=200' },
  { name: 'landscape', width: 844, height: 390, query: '' }, { name: 'dark', width: 834, height: 1112, query: 'theme=dark' },
  { name: 'paper', width: 390, height: 844, query: 'palette=paper-library' },
]) test(`catalog composition ${profile.name}`, async ({ page }, info) => {
  await open(page, profile.query, profile.width, profile.height); await search(page); await expect(first(page)).toBeVisible(); await documentFonts(page);
  await info.attach('results', { body: await page.screenshot(), contentType: 'image/png' });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  for (const button of await first(page).getByRole('button').all()) {
    await button.scrollIntoViewIfNeeded(); const rect = (await button.boundingBox())!;
    // DOMRect coordinates can subtract to 43.99997 for a computed 44px target in Firefox.
    expect(rect.width + .001).toBeGreaterThanOrEqual(44); expect(rect.height + .001).toBeGreaterThanOrEqual(44);
    expect(rect.x).toBeGreaterThanOrEqual(-1); expect(rect.x + rect.width).toBeLessThanOrEqual(profile.width + 1);
  }
  await first(page).locator('summary').click(); await expect(first(page).getByText('An edition to settle into.')).toBeVisible();
  await first(page).getByRole('button', { name: 'Add book', exact: true }).scrollIntoViewIfNeeded();
  await info.attach('edition-actions', { body: await page.screenshot(), contentType: 'image/png' });
  const ratio = await first(page).getByRole('button', { name: 'Add book', exact: true }).evaluate(node => {
    const style = getComputedStyle(node);
    const luminance = (color: string) => { const c = color.match(/[\d.]+/g)!.slice(0, 3).map(Number).map(v => v / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return c[0] * .2126 + c[1] * .7152 + c[2] * .0722; };
    const a = luminance(style.color), b = luminance(style.backgroundColor); return (Math.max(a,b) + .05) / (Math.min(a,b) + .05);
  }); expect(ratio).toBeGreaterThanOrEqual(4.5);
});
test('idle empty error and retry have truthful distinct content', async ({ page }) => {
  await open(page); await expect(page.getByRole('heading', { name: 'A book in mind?' })).toBeVisible();
  await search(page, ''); await expect(page.getByRole('alert')).toContainText('Enter a title');
  await page.evaluate(() => window.catalog.configure('empty')); await search(page);
  await expect(page.getByRole('heading', { name: 'Try another way to find it' })).toBeVisible();
  await page.evaluate(() => window.catalog.configure('error')); await search(page, 'unavailable');
  await expect(page.getByRole('alert')).toContainText('could not be searched');
  await expect(page.getByRole('heading', { name: 'Try another way to find it' })).toHaveCount(0);
  await page.evaluate(() => window.catalog.configure('results')); await page.getByRole('button', { name: 'Try again', exact: true }).click();
  await expect(first(page)).toBeVisible(); expect(await page.evaluate(() => window.catalog.snapshot().creates.length)).toBe(0);
});
test('latest search wins and cancel ignores late response without losing the query', async ({ page }) => {
  await open(page); await page.evaluate(() => window.catalog.configure('defer'));
  await search(page, 'older'); await search(page, 'newer');
  await expect.poll(() => page.evaluate(() => window.catalog.snapshot().pending.length)).toBe(2);
  await page.evaluate(() => window.catalog.settle(1, 'results', 'Newest edition'));
  await expect(page.getByRole('article', { name: 'Newest edition' })).toBeVisible();
  await page.evaluate(() => window.catalog.settle(0, 'results', 'Obsolete edition'));
  await expect(page.getByRole('article', { name: 'Obsolete edition' })).toHaveCount(0);
  await search(page, 'cancel this'); await page.getByRole('button', { name: 'Cancel search' }).click();
  await page.evaluate(() => window.catalog.settle(2, 'results', 'Canceled edition'));
  await expect(page.getByRole('article', { name: 'Canceled edition' })).toHaveCount(0);
  await expect(page.getByRole('textbox', { name: 'Search books by title, author, or ISBN', exact: true })).toHaveValue('cancel this');
  await expect(page.getByText('Search canceled. You can change your query or try again.')).toBeVisible();
});
test('previous results remain labelled while refreshing and after failure', async ({ page }) => {
  await open(page); await search(page, 'first'); await expect(first(page)).toBeVisible();
  await page.evaluate(() => window.catalog.configure('defer')); await search(page, 'second');
  await expect(first(page)).toBeVisible(); await expect(first(page).getByRole('button', { name: 'Add book', exact: true })).toBeDisabled();
  await expect(page.getByText(/Previous results remain available/)).toContainText('first');
  await page.evaluate(() => window.catalog.settle(1, 'error')); await expect(page.getByRole('alert')).toBeVisible();
  await expect(first(page)).toBeVisible(); await expect(page.getByRole('textbox', { name: 'Search books by title, author, or ISBN', exact: true })).toHaveValue('second');
});
test('saved and stale catalog results disclose freshness', async ({ page }) => {
  await open(page); await page.evaluate(() => window.catalog.configure('cached')); await search(page);
  await expect(page.getByText('Showing saved catalog results.')).toBeVisible();
  await page.evaluate(() => window.catalog.configure('stale')); await search(page, 'stored');
  await expect(page.getByText('Saved results may be out of date.')).toBeVisible();
});
test('query aliases from reviews and cover scan populate the real search', async ({ page }) => {
  for (const parameter of ['query', 'search']) {
    await open(page, `${parameter}=Le%20Guin`);
    await expect(first(page)).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Search books by title, author, or ISBN', exact: true })).toHaveValue('Le Guin');
    expect(await page.evaluate(() => window.catalog.snapshot().calls)).toEqual(['Le Guin']);
  }
});
test('method and width changes retain actual query results manual draft and pending search', async ({ page }) => {
  await open(page); await search(page); await expect(first(page)).toBeVisible();
  const input = page.getByRole('textbox', { name: 'Search books by title, author, or ISBN', exact: true }); const node = await input.elementHandle();
  await page.getByRole('tab', { name: 'Manual', exact: true }).click(); await page.getByRole('textbox', { name: 'Title', exact: true }).fill('My draft');
  await page.setViewportSize({ width: 834, height: 1112 }); await page.getByRole('tab', { name: 'Search', exact: true }).click();
  expect(await input.evaluate((element, old) => element === old, node)).toBe(true); await expect(first(page)).toBeVisible(); await expect(input).toHaveValue('Le Guin');
  await page.evaluate(() => window.catalog.configure('defer')); await search(page, 'pending');
  await page.getByRole('tab', { name: 'Manual', exact: true }).click(); await expect(page.getByRole('textbox', { name: 'Title', exact: true })).toHaveValue('My draft');
  await page.evaluate(() => window.catalog.settle(1, 'results', 'Completed while hidden')); await page.getByRole('tab', { name: 'Search', exact: true }).click();
  await expect(page.getByRole('article', { name: 'Completed while hidden' })).toBeVisible();
});
test('known duplicate has View book instead of an unexplained add failure', async ({ page }) => {
  await open(page); await search(page); const duplicate = page.getByRole('article', { name: 'Reading collection 1', exact: true });
  await expect(duplicate.getByText('In your library')).toBeVisible(); await expect(duplicate.getByRole('button', { name: 'Add book', exact: true })).toHaveCount(0);
  await duplicate.getByRole('button', { name: 'View book' }).click(); await expect(page).toHaveURL(/\/book\/fixture-book-0$/);
  expect(await page.evaluate(() => window.catalog.snapshot().creates.length)).toBe(0);
});
test('review transfers existing provider fields to the actual manual form', async ({ page }) => {
  await open(page); await search(page); await first(page).getByRole('button', { name: 'Review details' }).click();
  await expect(page.getByRole('tab', { name: 'Manual', exact: true })).toHaveAttribute('data-state', 'active');
  await expect(page.getByRole('textbox', { name: 'Title', exact: true })).toHaveValue('The Left Hand of Darkness');
  await expect(page.getByRole('textbox', { name: 'Author', exact: true })).toHaveValue('Ursula K. Le Guin');
  await expect(page.getByLabel('Page Count', { exact: true })).toHaveValue('304');
});
test('pending add is single intent and returns immediately to the actual Library after resolve', async ({ page }) => {
  await open(page); await search(page); await page.evaluate(() => window.catalog.configureCreate('defer'));
  await first(page).getByRole('button', { name: 'Add book', exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.catalog.snapshot().creates.length)).toBe(1);
  await expect(page.getByRole('tab', { name: 'Manual', exact: true })).toBeDisabled();
  await page.evaluate(() => window.catalog.finishCreate()); await expect(page).toHaveURL(/\/my-books$/);
  await expect(page.getByRole('heading', { name: 'Library', exact: true })).toBeVisible();
  expect(await page.evaluate(() => window.catalog.snapshot().creates.length)).toBe(1);
});
test('failed add retains its edition and query then retries', async ({ page }) => {
  await open(page); await search(page); await page.evaluate(() => window.catalog.configureCreate('reject'));
  await first(page).getByRole('button', { name: 'Add book', exact: true }).click();
  await expect(first(page).getByRole('alert')).toHaveText('Local book save failed'); await expect(first(page)).toBeVisible();
  await page.evaluate(() => window.catalog.configureCreate('resolve')); await first(page).getByRole('button', { name: 'Add book', exact: true }).click();
  await expect(page).toHaveURL(/\/my-books$/); expect(await page.evaluate(() => window.catalog.snapshot().creates.length)).toBe(2);
});

test('keyboard search and disclosure keep a visible usable focus target', async ({ page }) => {
  await open(page); const input = page.getByRole('textbox', { name: 'Search books by title, author, or ISBN', exact: true });
  await input.focus(); await page.keyboard.type('Le Guin'); await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Search', exact: true })).toBeFocused(); await page.keyboard.press('Enter');
  await expect(first(page)).toBeVisible(); await expect(page.getByRole('button', { name: 'Search', exact: true })).toBeFocused();
  const summary = first(page).locator('summary'); await summary.focus(); await page.keyboard.press('Enter');
  await expect(first(page).getByText('An edition to settle into.')).toBeVisible(); await expect(summary).toBeFocused();
  await page.getByRole('tab', { name: 'Search', exact: true }).focus(); await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Manual', exact: true })).toBeFocused(); await page.keyboard.press('ArrowLeft');
  await expect(page.getByRole('tab', { name: 'Search', exact: true })).toBeFocused(); await expect(input).toHaveValue('Le Guin');
});
test.describe('touch tablet', () => {
  test.use({ hasTouch: true });
  test('touch tablet retains its catalog when changing method and expanding', async ({ page }, info) => {
    await open(page, 'runtime=ios', 834, 1112); await search(page); await expect(first(page)).toBeVisible(); await documentFonts(page);
    const result = await first(page).elementHandle(); await page.getByRole('tab', { name: 'Scan', exact: true }).tap();
    await expect(page.getByRole('heading', { name: 'Scan ISBN barcode', exact: true })).toBeVisible();
    await page.getByRole('tab', { name: 'Search', exact: true }).tap(); await page.setViewportSize({ width: 1440, height: 1000 });
    expect(await first(page).evaluate((element, previous) => element === previous, result)).toBe(true);
    await page.evaluate(() => {
      const records: unknown[] = [];
      (window as unknown as { catalogTouchEvents: unknown[] }).catalogTouchEvents = records;
      for (const name of ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'click']) document.addEventListener(name, event => {
        const target = event.target as HTMLElement;
        const touch = (event as TouchEvent).changedTouches?.[0];
        const pointer = event as PointerEvent;
        const rect = target.getBoundingClientRect();
        records.push({ type: event.type, target: target.textContent?.slice(0, 50), prevented: event.defaultPrevented,
          x: touch?.clientX ?? pointer.clientX, y: touch?.clientY ?? pointer.clientY,
          rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height }, scroll: document.querySelector('[data-app-scroll-container]')?.scrollTop,
          focus: (document.activeElement as HTMLElement)?.textContent?.slice(0, 30) });
      });
    });
    await first(page).getByRole('button', { name: 'Review details', exact: true }).tap();
    await info.attach('touch-events', { body: JSON.stringify(await page.evaluate(() => (window as unknown as { catalogTouchEvents: unknown[] }).catalogTouchEvents)), contentType: 'application/json' });
    await expect(page.getByRole('textbox', { name: 'Title', exact: true })).toHaveValue('The Left Hand of Darkness');
    await info.attach('touch-tablet-review', { body: await page.screenshot(), contentType: 'image/png' });
  });
});
