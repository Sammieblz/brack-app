import { expect, test, type Page } from '@playwright/test';
import type {} from '../fixtures/catalog-search/main';
for (const width of [390, 834]) test(`baseline manual ${width}`, async ({ page }, info) => {
  test.skip(!process.env.F12B_RUN?.startsWith('baseline'), 'Historical baseline');
  await page.setViewportSize({ width, height: width === 390 ? 844 : 1112 });
  await page.goto('/add-book?isbn=9780140328721'); await expect(page.locator('html')).toHaveAttribute('data-fixture-ready', 'true');
  await expect(page.getByRole('textbox', { name: 'Title', exact: true })).toBeVisible();
  await page.evaluate(async () => { await document.fonts.ready; });
  await info.attach('baseline-manual', { body: await page.screenshot(), contentType: 'image/png' });
});

const title = (page: Page) => page.getByRole('textbox', { name: 'Title', exact: true });
const save = (page: Page) => page.getByRole('button', { name: 'Save Book', exact: true });
const snapshot = (page: Page) => page.evaluate(() => window.catalog.snapshot());
async function open(page: Page, query = 'isbn=9780140328721', width = 390, height = 844) {
  await page.setViewportSize({ width, height }); await page.goto(`/add-book?${query}`); await expect(page.locator('html')).toHaveAttribute('data-fixture-ready', 'true');
  if (!query.includes('search=') && !query.includes('query=') && !query.includes('isbn=')) await page.getByRole('tab', { name: 'Manual', exact: true }).click();
  await expect(title(page)).toBeVisible();
}
async function reload(page: Page) { await page.reload(); await expect(page.locator('html')).toHaveAttribute('data-fixture-ready', 'true'); await expect(title(page)).toBeVisible(); }
async function submit(page: Page) { await save(page).scrollIntoViewIfNeeded(); await save(page).click(); }
async function fill(page: Page, name = 'A book of my own') { await title(page).fill(name); await page.getByRole('textbox', { name: 'Author', exact: true }).fill('A. Reader'); }
const edition = (page: Page) => page.locator('summary').filter({ hasText: 'Edition and series' });
const draftValue = (page: Page, owner = 'shell-reader') => page.evaluate(owner => localStorage.getItem(`brack:book-acquisition:v1:${owner}`), owner);
const errors = new WeakMap<Page, string[]>();
test.beforeEach(({ page }) => { const list: string[] = []; errors.set(page, list); page.on('pageerror', error => list.push(error.message)); });
test.afterEach(async ({ page }, info) => { await info.attach('page-errors', { body: JSON.stringify(errors.get(page)), contentType: 'application/json' }); expect(errors.get(page)).toEqual([]); });
for (const profile of [
  { name: 'phone', width: 390, height: 844, query: '' }, { name: 'tablet', width: 834, height: 1112, query: '' },
  { name: 'desktop', width: 1440, height: 1000, query: '' }, { name: 'compact200', width: 320, height: 900, query: 'text=200' },
  { name: 'landscape', width: 844, height: 390, query: '' }, { name: 'dark', width: 834, height: 1112, query: 'theme=dark' },
  { name: 'paper', width: 390, height: 844, query: 'palette=paper-library' },
]) test(`manual composition ${profile.name}`, async ({ page }, info) => {
  await open(page, `isbn=9780140328721&${profile.query}`, profile.width, profile.height); await fill(page);
  await page.evaluate(async () => { await Promise.all(['Inter', 'Merriweather', 'Playfair Display'].map(f => document.fonts.load(`16px "${f}"`))); await document.fonts.ready; });
  await title(page).scrollIntoViewIfNeeded(); await info.attach('essentials', { body: await page.screenshot(), contentType: 'image/png' });
  await edition(page).click(); await page.getByLabel('Series', { exact: true }).fill('A reading series'); await page.getByLabel('Book #', { exact: true }).fill('1.5');
  await page.getByLabel('Series Total', { exact: true }).fill('3'); await page.getByLabel('Description', { exact: true }).fill('A quiet place to start reading.');
  await page.locator('summary').filter({ hasText: 'Cover image' }).click(); await page.getByLabel('Cover image URL').fill('/brack-mark.webp');
  for (const button of [save(page), page.getByRole('button', { name: 'Discard draft', exact: true })]) {
    await button.scrollIntoViewIfNeeded(); const rect = (await button.boundingBox())!;
    expect(rect.width).toBeGreaterThanOrEqual(44); expect(rect.height).toBeGreaterThanOrEqual(44); expect(rect.x).toBeGreaterThanOrEqual(-1); expect(rect.x + rect.width).toBeLessThanOrEqual(profile.width + 1);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  await save(page).scrollIntoViewIfNeeded(); await info.attach('details-actions', { body: await page.screenshot(), contentType: 'image/png' });
  expect((await snapshot(page)).outbox).toBe(0);
});
test('strict raw validation focuses errors without creating or silently truncating', async ({ page }) => {
  await open(page); await submit(page); await expect(title(page)).toBeFocused(); await expect(page.getByText('Enter a title.', { exact: true })).toBeVisible();
  await fill(page); const pages = page.getByLabel('Page Count', { exact: true });
  for (const invalid of ['0', '-1', '1.5', '2e2', '12pages', '2147483648', '9007199254740992']) {
    await pages.fill(invalid); await submit(page); await expect(pages).toBeFocused(); await expect(pages).toHaveValue(invalid); await expect(pages).toHaveAttribute('aria-invalid', 'true');
  }
  await pages.fill(''); await edition(page).click(); const chapters = page.getByLabel('Chapter Count', { exact: true }); await chapters.fill('2.5'); await submit(page); await expect(chapters).toBeFocused();
  expect((await snapshot(page)).creates).toHaveLength(0);
});
test('unknown counts and half-book series save locally with all review metadata', async ({ page }) => {
  await open(page); await fill(page); await edition(page).click(); await page.getByLabel('Series', { exact: true }).fill('A series'); await page.getByLabel('Book #', { exact: true }).fill('0.5'); await page.getByLabel('Series Total', { exact: true }).fill('3');
  await submit(page); await expect(page).toHaveURL(/\/my-books$/); const state = await snapshot(page);
  expect(state.outbox).toBe(1); expect(state.saved[0]).toMatchObject({ user_id: 'shell-reader', title: 'A book of my own', pages: null, chapters: null, series_name: 'A series', series_position: .5, series_total: 3, current_page: 0, status: 'to_read' });
  expect(await draftValue(page)).toBeNull();
});
test('draft survives method changes width changes reload and leaving the route', async ({ page }) => {
  await open(page); await fill(page, 'A retained draft'); const node = await title(page).elementHandle();
  await page.setViewportSize({ width: 834, height: 1112 }); expect(await title(page).evaluate((field, previous) => field === previous, node)).toBe(true);
  await page.getByRole('tab', { name: 'Search', exact: true }).click(); await page.getByRole('tab', { name: 'Scan', exact: true }).click(); await page.getByRole('tab', { name: 'Manual', exact: true }).click();
  await expect(title(page)).toHaveValue('A retained draft'); await reload(page); await expect(title(page)).toHaveValue('A retained draft');
  await page.getByRole('button', { name: 'Go back', exact: true }).click();
  const leave = page.getByRole('dialog', { name: 'Leave book entry?', exact: true }); await expect(leave).toBeVisible(); await leave.getByRole('button', { name: 'Leave', exact: true }).click();
  await expect(page).toHaveURL(/\/my-books$/); await page.goto('/add-book'); await expect(title(page)).toHaveValue('A retained draft');
});
test('account changes mask the old draft and restore only its returning reader', async ({ page }) => {
  await open(page); await fill(page, 'Private original draft'); await expect.poll(() => draftValue(page)).toContain('Private original draft');
  await page.evaluate(() => window.catalog.setAccount('second-reader')); await page.getByRole('tab', { name: 'Manual', exact: true }).click(); await expect(title(page)).toHaveValue('');
  await fill(page, 'Second reader draft'); await page.evaluate(() => window.catalog.setAccount('shell-reader', true)); await expect(page.getByText('Loading your book entry...')).toBeVisible(); await expect(title(page)).toHaveCount(0);
  await page.evaluate(() => window.catalog.setAccount('shell-reader')); await expect(title(page)).toHaveValue('Private original draft');
  await page.evaluate(() => window.catalog.setAccount('second-reader')); await expect(title(page)).toHaveValue('Second reader draft'); expect((await snapshot(page)).creates).toHaveLength(0);
});
test('pending save blocks Back duplicate intent and leaves no page-covering loader', async ({ page }) => {
  await open(page); await fill(page); await page.evaluate(() => window.catalog.configureCreate('defer')); await submit(page);
  await expect(title(page)).toBeDisabled(); await expect(page.getByRole('button', { name: 'Saving book...', exact: true })).toBeDisabled();
  await page.evaluate(() => (document.getElementById('add-book-form') as HTMLFormElement).requestSubmit());
  await page.getByRole('button', { name: 'Go back', exact: true }).click(); await expect(page).toHaveURL(/\/add-book/); await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('[data-brack-loader]')).toHaveCount(0); expect((await snapshot(page)).creates).toHaveLength(1);
  await page.evaluate(() => window.catalog.finishCreate()); await expect(page).toHaveURL(/\/my-books$/); expect((await snapshot(page)).outbox).toBe(1);
});
test('known failed save keeps the editable draft and retries its stable identity', async ({ page }) => {
  await open(page); await fill(page); await page.evaluate(() => window.catalog.configureCreate('reject')); await submit(page);
  await expect(page.getByRole('alert')).toHaveText('Local book save failed'); await expect(title(page)).toBeEnabled(); await expect(title(page)).toHaveValue('A book of my own');
  await title(page).fill('A corrected title'); await page.evaluate(() => window.catalog.configureCreate('resolve')); await submit(page);
  await expect(page).toHaveURL(/\/my-books$/); const state = await snapshot(page); expect(state.creates).toHaveLength(2);
  expect((state.creates[0] as { id: string }).id).toBe((state.creates[1] as { id: string }).id); expect(state.outbox).toBe(1); expect(state.saved[0].title).toBe('A corrected title');
});
test('uncertain local save restores its frozen details after reload and verifies one outbox row', async ({ page }) => {
  await open(page); await fill(page, 'An uncertain save'); await page.evaluate(() => window.catalog.configureCreate('uncertain')); await submit(page);
  await expect(page.getByRole('button', { name: 'Retry save', exact: true })).toBeEnabled(); await expect(title(page)).toBeDisabled(); expect((await snapshot(page)).outbox).toBe(1);
  await reload(page); await expect(title(page)).toHaveValue('An uncertain save'); await expect(title(page)).toBeDisabled();
  await page.getByRole('button', { name: 'Retry save', exact: true }).click(); await expect(page).toHaveURL(/\/my-books$/); expect((await snapshot(page)).outbox).toBe(1); expect((await snapshot(page)).saved).toHaveLength(1);
});
test('old pending completion cannot close or save for the next reader', async ({ page }) => {
  await open(page); await fill(page, 'Old owner pending'); await page.evaluate(() => window.catalog.configureCreate('defer')); await submit(page);
  await page.evaluate(() => window.catalog.setAccount('second-reader')); await page.getByRole('tab', { name: 'Manual', exact: true }).click(); await fill(page, 'Next owner draft');
  await page.evaluate(() => window.catalog.finishCreate()); await expect(page).toHaveURL(/\/add-book/); await expect(title(page)).toHaveValue('Next owner draft');
  const state = await snapshot(page); expect(state.saved).toHaveLength(1); expect(state.saved[0].user_id).toBe('shell-reader'); expect(await draftValue(page, 'second-reader')).toContain('Next owner draft');
});
test('reviewing another edition needs an explicit replacement choice', async ({ page }) => {
  await open(page); await fill(page, 'Keep this draft'); await page.getByRole('tab', { name: 'Search', exact: true }).click();
  await page.getByRole('textbox', { name: 'Search books by title, author, or ISBN', exact: true }).fill('Le Guin'); await page.getByRole('button', { name: 'Search', exact: true }).click();
  const result = page.getByRole('article', { name: 'The Left Hand of Darkness', exact: true }); await result.getByRole('button', { name: 'Review details' }).click();
  const choice = page.getByRole('dialog', { name: 'Replace these draft details?', exact: true }); await choice.getByRole('button', { name: 'Keep my draft' }).click();
  await page.getByRole('tab', { name: 'Manual', exact: true }).click(); await expect(title(page)).toHaveValue('Keep this draft');
  await page.getByRole('tab', { name: 'Search', exact: true }).click(); await result.getByRole('button', { name: 'Review details' }).click(); await choice.getByRole('button', { name: 'Use this edition' }).click();
  await expect(title(page)).toHaveValue('The Left Hand of Darkness'); await expect(page.getByLabel('Page Count', { exact: true })).toHaveValue('304');
});
test('quick-add cannot silently replace an existing manual draft', async ({ page }) => {
  await open(page); await fill(page, 'Keep before quick add'); await page.getByRole('tab', { name: 'Search', exact: true }).click();
  await page.getByRole('textbox', { name: 'Search books by title, author, or ISBN', exact: true }).fill('Le Guin'); await page.getByRole('button', { name: 'Search', exact: true }).click();
  await page.getByRole('article', { name: 'The Left Hand of Darkness', exact: true }).getByRole('button', { name: 'Add book', exact: true }).click();
  await page.getByRole('dialog', { name: 'Replace this draft and add the edition?' }).getByRole('button', { name: 'Keep my draft' }).click();
  expect((await snapshot(page)).creates).toHaveLength(0); await page.getByRole('tab', { name: 'Manual', exact: true }).click(); await expect(title(page)).toHaveValue('Keep before quick add');
});
test('discard is explicit and canceled discard preserves storage and fields', async ({ page }) => {
  await open(page); await fill(page, 'Do not lose this'); await page.getByRole('button', { name: 'Discard draft', exact: true }).click();
  const choice = page.getByRole('dialog', { name: 'Discard this book draft?', exact: true }); await choice.getByRole('button', { name: 'Keep draft', exact: true }).click(); await expect(title(page)).toHaveValue('Do not lose this');
  await page.getByRole('button', { name: 'Discard draft', exact: true }).click(); await choice.getByRole('button', { name: 'Discard draft', exact: true }).click(); await expect(title(page)).toHaveValue(''); expect(await draftValue(page)).toBeNull(); expect((await snapshot(page)).outbox).toBe(0);
});
test('draft storage denial is visible and does not prevent a deliberate local save', async ({ page }) => {
  await page.addInitScript(() => {
    const write = Storage.prototype.setItem; Storage.prototype.setItem = function (key, value) { if (key.startsWith('brack:book-acquisition:')) throw new Error('Denied draft storage'); return write.call(this, key, value); };
  });
  await open(page); await fill(page, 'Storage denied draft'); await expect(page.getByText('This draft could not be kept on this device. Keep this page open until you save.')).toBeVisible();
  await submit(page); await expect(page).toHaveURL(/\/my-books$/); expect((await snapshot(page)).outbox).toBe(1);
});
test('incoming scan ISBN keeps the previous draft until applied', async ({ page }) => {
  await open(page); await fill(page, 'A retained title'); await page.goto('/add-book?isbn=9780441172719'); await expect(title(page)).toHaveValue('A retained title');
  await expect(page.getByLabel('ISBN', { exact: true })).toHaveValue('9780140328721'); await page.getByRole('button', { name: 'Use incoming details' }).click();
  await expect(page.getByLabel('ISBN', { exact: true })).toHaveValue('9780441172719'); await expect(title(page)).toHaveValue('A retained title');
});

test('keyboard submission retains the same field and caret through window changes', async ({ page }) => {
  await open(page); await fill(page, 'Keyboard reader'); const node = await title(page).elementHandle();
  await title(page).focus(); await title(page).evaluate((field: HTMLInputElement) => field.setSelectionRange(2, 7));
  for (const size of [{ width: 834, height: 1112 }, { width: 390, height: 430 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(size); await expect(title(page)).toBeFocused();
    expect(await title(page).evaluate((field, previous) => field === previous, node)).toBe(true);
    expect(await title(page).evaluate((field: HTMLInputElement) => [field.selectionStart, field.selectionEnd])).toEqual([2, 7]);
  }
  await page.keyboard.press('Enter'); await expect(page).toHaveURL(/\/my-books$/); expect((await snapshot(page)).outbox).toBe(1);
});

test('unreadable saved draft is preserved until an explicit discard', async ({ page }) => {
  await page.addInitScript(() => { if (!sessionStorage.getItem('fixture:seeded-invalid')) { localStorage.setItem('brack:book-acquisition:v1:shell-reader', '{broken'); sessionStorage.setItem('fixture:seeded-invalid', 'yes'); } });
  await open(page); await fill(page, 'Do not overwrite recovery'); await expect(page.getByText(/The saved draft could not be read/)).toBeVisible();
  expect(await draftValue(page)).toBe('{broken'); await page.getByRole('button', { name: 'Discard draft', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Discard draft', exact: true }).click(); expect(await draftValue(page)).toBeNull();
  await fill(page, 'New deliberate draft'); await expect.poll(() => draftValue(page)).toContain('New deliberate draft');
});

test('uncertain quick-add hands off to a real retry form and survives reload without another outbox row', async ({ page }) => {
  await page.goto('/add-book?search=Le%20Guin'); await expect(page.locator('html')).toHaveAttribute('data-fixture-ready', 'true');
  await page.evaluate(() => window.catalog.configureCreate('uncertain'));
  await page.getByRole('article', { name: 'The Left Hand of Darkness', exact: true }).getByRole('button', { name: 'Add book', exact: true }).click();
  await expect(title(page)).toHaveValue('The Left Hand of Darkness'); await expect(title(page)).toBeDisabled();
  await reload(page); await page.getByRole('button', { name: 'Retry save', exact: true }).click();
  await expect(page).toHaveURL(/\/my-books$/); expect((await snapshot(page)).outbox).toBe(1);
});

test('manual duplicate offers View book while retaining the unsaved draft', async ({ page }) => {
  await open(page, ''); await fill(page, 'Reading collection 1'); await page.getByRole('textbox', { name: 'Author', exact: true }).fill('Fixture author'); await submit(page);
  await expect(page.getByText('Already in your Library.', { exact: true })).toBeVisible(); await expect(page).toHaveURL(/\/add-book/);
  expect((await snapshot(page)).creates).toHaveLength(0); expect(await draftValue(page)).toContain('Reading collection 1');
  await page.getByRole('button', { name: 'View book', exact: true }).click(); await expect(page).toHaveURL(/\/book\//);
});

test('touch tablet native profile saves through its visible action', async ({ browser }, info) => {
  const context = await browser.newContext({ hasTouch: true, viewport: { width: 834, height: 1112 }, reducedMotion: 'reduce' }); const page = await context.newPage();
  const pageErrors: string[] = []; page.on('pageerror', error => pageErrors.push(error.message));
  try {
    await open(page, 'isbn=9780140328721&runtime=ios', 834, 1112); await fill(page, 'Tablet touch entry');
    await title(page).evaluate((field: HTMLInputElement) => field.blur()); await save(page).scrollIntoViewIfNeeded();
    await info.attach('tablet-touch-action', { body: await page.screenshot(), contentType: 'image/png' }); await save(page).tap();
    await expect(page).toHaveURL(/\/my-books$/); expect((await snapshot(page)).outbox).toBe(1); expect(pageErrors).toEqual([]);
  } finally { await context.close(); }
});
