import { expect, test, type Page } from '@playwright/test';

const baseline = (process.env.CR10B_RUN ?? '').startsWith('baseline');
const profiles = [
  { name: 'foldable-width200', width: 280, height: 900, query: 'runtime=ios&text=200', tabs: 5 },
  { name: 'foldable-width', width: 280, height: 900, query: 'runtime=ios', tabs: 5 },
  { name: 'compact200', width: 320, height: 900, query: 'runtime=ios&text=200', tabs: 5 },
  { name: 'android', width: 390, height: 844, query: 'runtime=android', tabs: 5 },
  { name: 'pwa200', width: 390, height: 844, query: 'text=200', tabs: 5, standalone: true },
  { name: 'tablet200', width: 834, height: 1112, query: 'runtime=ios&text=200', tabs: 5 },
  { name: 'medium-width200', width: 520, height: 900, query: 'runtime=ios&text=200', tabs: 5 },
  { name: 'packing-boundary200', width: 544, height: 900, query: 'runtime=ios&text=200', tabs: 5 },
  { name: 'landscape200', width: 844, height: 390, query: 'runtime=android&text=200', tabs: 5 },
  { name: 'social-off200', width: 320, height: 900, query: 'runtime=ios&text=200&social=off&timer&offline', tabs: 3 },
  { name: 'browser200', width: 320, height: 900, query: 'text=200', tabs: 0 },
  { name: 'sidebar200', width: 1024, height: 900, query: 'runtime=ios&text=200', tabs: 0 },
] as const;

async function ready(page: Page) {
  await expect(page.locator('html')).toHaveAttribute('data-fixture-ready', 'true');
  await expect(page.getByRole('heading', { name: /^(My )?Library$/, level: 1 })).toBeVisible();
  if (!await page.locator('#density-fonts').count()) {
    const sheet = await page.addStyleTag({ url: 'https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=Merriweather:wght@300;400;700;900&family=Playfair+Display:wght@400;700;900&display=swap' });
    await sheet.evaluate(node => { (node as HTMLElement).id = 'density-fonts'; });
  }
  expect(await page.evaluate(async () => {
    const faces = ['Inter', 'Merriweather', 'Playfair Display'];
    await Promise.all(faces.map(face => document.fonts.load(`16px "${face}"`)));
    await document.fonts.ready;
    return faces.every(face => [...document.fonts].some(font => font.family.replace(/["']/g, '') === face && font.status === 'loaded'));
  }), 'Use the actual brand fonts for density evidence').toBe(true);
}

for (const profile of profiles) {
  test(`labelled navigation preserves reading space: ${profile.name}`, async ({ page, browserName }, info) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setViewportSize({ width: profile.width, height: profile.height });
    if ('standalone' in profile) await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { configurable: true, value: true }));
    await page.goto(`/my-books?${profile.query}`);
    await ready(page);
    const links = page.locator('.app-bottom-navigation a');
    await expect(links).toHaveCount(profile.tabs);
    const measurements = await page.evaluate(() => {
      const nav = document.querySelector<HTMLElement>('.app-bottom-navigation');
      const main = document.querySelector<HTMLElement>('[data-app-scroll-container]')!;
      const links = [...(nav?.querySelectorAll('a') ?? [])];
      return { mainHeight: main.clientHeight, navHeight: nav?.getBoundingClientRect().height ?? 0,
        rows: new Set(links.map(link => Math.round(link.getBoundingClientRect().top))).size,
        links: links.map(link => { const rect = link.getBoundingClientRect(); return { label: link.textContent, width: rect.width, height: rect.height }; }) };
    });
    await info.attach('geometry', { body: JSON.stringify(measurements, null, 2), contentType: 'application/json' });
    await page.screenshot({ path: info.outputPath(`${profile.name}.png`), animations: 'disabled' });
    if (!baseline && profile.tabs) {
      const compactLabels = profile.query.includes('text=200') && profile.width < 544;
      expect(measurements.rows, 'Large text uses readable compact rows; ordinary tabs retain one row').toBe(compactLabels ? Math.ceil(profile.tabs / 2) : 1);
      if (compactLabels) expect(measurements.navHeight).toBeLessThan(180);
      for (let index = 0; index < profile.tabs; index++) {
        const link = links.nth(index);
        // The existing bounded footer scrolls when timer/offline utilities fill it.
        // Keep that reachability check separate from the initial composition capture.
        await link.scrollIntoViewIfNeeded();
        expect(measurements.links[index].width).toBeGreaterThanOrEqual(44);
        expect(measurements.links[index].height).toBeGreaterThanOrEqual(44);
        expect(await link.evaluate(node => {
          const r = node.getBoundingClientRect();
          const label = node.lastElementChild!.getBoundingClientRect();
          return { clear: [0.1, 0.5, 0.9].every(x => [0.1, 0.5, 0.9].every(y => node.contains(document.elementFromPoint(r.left + r.width * x, r.top + r.height * y)))),
            labelFits: label.left >= r.left - 1 && label.right <= r.right + 1 && label.top >= r.top - 1 && label.bottom <= r.bottom + 1,
            clipped: getComputedStyle(node.lastElementChild!).textOverflow === 'ellipsis',
            labelLines: label.height / parseFloat(getComputedStyle(node.lastElementChild!).lineHeight) };
        })).toMatchObject({ clear: true, labelFits: true, clipped: false });
        const lines = await link.locator('span').last().evaluate(node => node.getBoundingClientRect().height / parseFloat(getComputedStyle(node).lineHeight));
        expect(lines, 'Every destination label is a complete readable word').toBeLessThanOrEqual(1.05);
      }
      if (profile.query.includes('timer')) await page.screenshot({ path: info.outputPath(`${profile.name}-destinations.png`), animations: 'disabled' });
      await expect(links.filter({ hasText: 'Library' })).toHaveAttribute('aria-current', 'page');
      const mainBounds = (await page.locator('[data-app-scroll-container]').boundingBox())!;
      const footerBounds = (await page.locator('[data-shell-footer]').boundingBox())!;
      expect(mainBounds.y + mainBounds.height).toBeLessThanOrEqual(footerBounds.y + 1);
      const library = page.locator('.app-bottom-navigation a[href="/my-books"]');
      await library.focus();
      await expect(library).toBeFocused();
      if (browserName === 'webkit') {
        // The separate retained traversal gate reproduces the installed Windows
        // WebKit limitation with both old and new CSS. Verify activation here.
        await page.locator('.app-bottom-navigation a[href="/lists"]').focus();
      } else await page.keyboard.press('Tab');
      await expect(page.locator('.app-bottom-navigation a[href="/lists"]')).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page.getByTestId('destination-path')).toHaveText('/lists');
      await page.getByRole('link', { name: 'Return to Library' }).click();
      await ready(page);
    }
    expect(errors).toEqual([]);
  });
}

test('touch navigation and safe inset simulation preserve every destination', async ({ browser, browserName }, info) => {
  test.skip(baseline || browserName === 'firefox', 'Baseline composition / Firefox does not emulate touch');
  const context = await browser.newContext({ hasTouch: true, viewport: { width: 320, height: 900 }, reducedMotion: 'reduce' });
  try {
    const page = await context.newPage();
    await page.goto('http://127.0.0.1:8093/my-books?runtime=ios&text=200');
    await ready(page);
    // Controlled padding checks layout clearance; this does not emulate physical OS safe-area values.
    await page.locator('[data-shell-footer]').evaluate(node => { const el = node as HTMLElement; el.style.paddingInline = '16px'; el.style.paddingBottom = '24px'; });
    const nav = page.locator('.app-bottom-navigation');
    const boxes = await nav.locator('a').evaluateAll(nodes => nodes.map(node => { const r = node.getBoundingClientRect(); return { top: Math.round(r.top), width: r.width }; }));
    expect(new Set(boxes.map(box => box.top)).size).toBe(3);
    expect(boxes.every(box => box.width >= 44)).toBe(true);
    await page.screenshot({ path: info.outputPath('safe-inset-touch.png'), animations: 'disabled' });
    await nav.getByRole('link', { name: 'Lists', exact: true }).tap();
    await expect(page.getByTestId('destination-path')).toHaveText('/lists');
  } finally { await context.close(); }
});

test('sequential link traversal reaches the next destination', async ({ page, browserName }) => {
  test.skip(baseline, 'Historical visual baseline');
  test.fail(browserName === 'webkit', 'Installed Windows WebKit skips links; reproduced against committed pre-change CSS. Retain this gate for platform verification.');
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto('/my-books?runtime=ios&text=200');
  await ready(page);
  const library = page.locator('.app-bottom-navigation a[href="/my-books"]');
  await library.focus();
  await expect(library).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('.app-bottom-navigation a[href="/lists"]')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('destination-path')).toHaveText('/lists');
});

test('live text and window changes preserve the real Library search task', async ({ page }) => {
  test.skip(baseline, 'Historical visual baseline');
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto('/my-books?runtime=ios');
  await ready(page);
  const search = page.getByRole('searchbox', { name: 'Search your library' });
  await search.fill('Reading collection 2');
  const original = await search.elementHandle();
  await search.press('Tab');
  const firstLink = page.locator('.app-bottom-navigation a').first();
  await expect(firstLink).toBeVisible();
  await page.evaluate(() => { document.documentElement.style.fontSize = '32px'; });
  await expect.poll(() => firstLink.evaluate(node => getComputedStyle(node).flexDirection)).toBe('row');
  await page.setViewportSize({ width: 834, height: 900 });
  await expect.poll(() => firstLink.evaluate(node => getComputedStyle(node).flexDirection)).toBe('column');
  await page.setViewportSize({ width: 390, height: 900 });
  await expect.poll(() => firstLink.evaluate(node => getComputedStyle(node).flexDirection)).toBe('row');
  await page.evaluate(() => { document.documentElement.style.fontSize = '16px'; });
  await expect.poll(() => firstLink.evaluate(node => getComputedStyle(node).flexDirection)).toBe('column');
  await expect(search).toHaveValue('Reading collection 2');
  expect(await search.evaluate((node, previous) => node === previous, original)).toBe(true);
  await search.focus();
  await expect(search).toBeFocused();
  await expect(page.locator('[data-shell-footer]')).toBeHidden();
});

for (const large of [false, true]) test(`no-container fallback keeps complete destinations at ${large ? '200' : '100'}% text`, async ({ page }, info) => {
  test.skip(baseline, 'Historical visual baseline');
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto(`/my-books?runtime=ios${large ? '&text=200' : ''}`);
  await ready(page);
  // Activate the actual delivered fallback rules in this modern test browser.
  // This verifies branch geometry, not an old physical WebView.
  const rules = await page.evaluate(() => {
    const find = (rules: CSSRuleList): string | null => {
      for (const rule of [...rules]) {
        if (rule instanceof CSSSupportsRule && rule.conditionText === 'not (container-type: inline-size)') return [...rule.cssRules].map(child => child.cssText).join('\n');
        if ('cssRules' in rule) { const result = find((rule as CSSGroupingRule).cssRules); if (result) return result; }
      }
      return null;
    };
    for (const sheet of [...document.styleSheets]) {
      try { const result = find(sheet.cssRules); if (result) return result; } catch { /* External font sheets are not readable. */ }
    }
    return null;
  });
  expect(rules, 'Exercise the real stylesheet fallback').not.toBeNull();
  await page.addStyleTag({ content: rules! });
  const nav = page.getByRole('navigation', { name: 'Primary navigation' });
  await expect(nav.getByRole('link')).toHaveCount(5);
  for (const link of await nav.getByRole('link').all()) {
    const bounds = (await link.boundingBox())!;
    expect(bounds.width).toBeGreaterThanOrEqual(44);
    expect(bounds.height).toBeGreaterThanOrEqual(44);
    expect(await link.evaluate(node => {
      const label = node.lastElementChild!, r = node.getBoundingClientRect(), text = label.getBoundingClientRect();
      return { lines: text.height / parseFloat(getComputedStyle(label).lineHeight), fits: text.left >= r.left - 1 && text.right <= r.right + 1,
        clear: node.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) };
    })).toMatchObject({ fits: true, clear: true });
    expect(await link.locator('span').last().evaluate(node => node.getBoundingClientRect().height / parseFloat(getComputedStyle(node).lineHeight))).toBeLessThanOrEqual(1.05);
  }
  expect((await nav.boundingBox())!.height).toBeLessThan(180);
  await page.screenshot({ path: info.outputPath(`fallback-${large ? '200' : '100'}.png`), animations: 'disabled' });
  await nav.getByRole('link', { name: 'Lists', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('destination-path')).toHaveText('/lists');
});
