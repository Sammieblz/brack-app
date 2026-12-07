import { expect, test, type Page } from "@playwright/test";
import type {} from "../fixtures/acquisition-scanner/main";

test("web timeout stops its stream and leaves a manual path", async ({
  page,
}) => {
  await page.clock.install();
  await open(page, 390, "runtime=web");
  await scan(page).click();
  await expect
    .poll(() => page.evaluate(() => window.scanner.camera.snapshot().decodes))
    .toBe(1);
  await page.clock.runFor(45000);
  await expect(page.getByRole("alert")).toContainText("45 seconds");
  expect(
    await page.evaluate(() => window.scanner.camera.snapshot().stops)
  ).toBe(1);
  await expect(
    page.getByRole("button", { name: "Enter book manually" })
  ).toBeVisible();
});
test("a returning scanner cannot open a second native overlay before the old one closes", async ({
  page,
}) => {
  await open(page);
  await scan(page).click();
  await expect.poll(async () => (await snapshot(page)).scans).toBe(1);
  await page.evaluate(() => window.catalog.setAccount("next-reader"));
  await scan(page).click();
  await expect(page.getByRole("alert")).toContainText("existing camera window");
  expect((await snapshot(page)).scans).toBe(1);
  await page.evaluate(() => window.scanner.finishScan());
  await scan(page).click();
  await expect.poll(async () => (await snapshot(page)).scans).toBe(2);
  await page.evaluate(() => window.scanner.finishScan());
  await expect(
    page.getByRole("heading", { name: "Review the exact edition" })
  ).toBeVisible();
  expect((await snapshot(page)).lookups).toBe(1);
});
test("touch tablet can scan, confirm and view through actual controls", async ({
  browser,
}, info) => {
  const context = await browser.newContext({
    hasTouch: true,
    viewport: { width: 834, height: 1112 },
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  const failures: string[] = [];
  page.on("pageerror", (error) => failures.push(error.message));
  try {
    await open(page, 834);
    await scan(page).tap();
    await expect.poll(async () => (await snapshot(page)).scans).toBe(1);
    await page.evaluate(() => window.scanner.finishScan());
    const add = page.getByRole("button", {
      name: "Add to Library",
      exact: true,
    });
    await add.scrollIntoViewIfNeeded();
    await info.attach("touch-preview", {
      body: await page.screenshot(),
      contentType: "image/png",
    });
    await add.tap();
    await page.getByRole("button", { name: "View book", exact: true }).tap();
    await expect(page).toHaveURL(/\/book\/scanned-book$/);
    expect(failures).toEqual([]);
  } finally {
    await context.close();
  }
});
async function open(
  page: Page,
  width = 390,
  query = "runtime=ios",
  path = "/scan-barcode"
) {
  await page.setViewportSize({ width, height: width === 390 ? 844 : 1112 });
  await page.goto(`${path}?${query}`);
  await expect(page.locator("html")).toHaveAttribute(
    "data-fixture-ready",
    "true"
  );
}
for (const width of [390, 834])
  test(`baseline barcode ${width}`, async ({ page }, info) => {
    test.skip(
      !process.env.F12C_RUN?.startsWith("baseline"),
      "Historical baseline"
    );
    await open(page, width);
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    await info.attach("baseline-barcode", {
      body: await page.screenshot(),
      contentType: "image/png",
    });
  });
const errors = new WeakMap<Page, string[]>();
test.beforeEach(({ page }) => {
  const list: string[] = [];
  errors.set(page, list);
  page.on("pageerror", (error) => list.push(error.message));
});
test.afterEach(async ({ page }, info) => {
  await info.attach("page-errors", {
    body: JSON.stringify(errors.get(page)),
    contentType: "application/json",
  });
  expect(errors.get(page)).toEqual([]);
});
const scan = (page: Page) =>
  page.getByRole("button", { name: "Scan barcode", exact: true });
const snapshot = (page: Page) => page.evaluate(() => window.scanner.snapshot());
async function lookup(page: Page) {
  await page.getByText("Enter ISBN instead", { exact: true }).click();
  await page
    .getByLabel("ISBN-10 or ISBN-13", { exact: true })
    .fill("9780140328721");
  await page.getByRole("button", { name: "Find edition", exact: true }).click();
}
async function nativeResult(page: Page) {
  await scan(page).click();
  await expect.poll(async () => (await snapshot(page)).scans).toBe(1);
  await page.evaluate(() => window.scanner.finishScan());
}
for (const profile of [
  { name: "phone", width: 390, query: "runtime=ios" },
  { name: "tablet", width: 834, query: "runtime=ios" },
  { name: "desktop", width: 1440, query: "runtime=web" },
  { name: "compact200", width: 320, query: "runtime=ios&text=200" },
  { name: "dark", width: 834, query: "runtime=ios&theme=dark" },
  { name: "paper", width: 390, query: "runtime=ios&palette=paper-library" },
])
  test(`barcode composition ${profile.name}`, async ({ page }, info) => {
    await open(page, profile.width, profile.query);
    await page.evaluate(async () => {
      await Promise.all(
        ["Inter", "Merriweather", "Playfair Display"].map((f) =>
          document.fonts.load(`16px "${f}"`)
        )
      );
      await document.fonts.ready;
    });
    await info.attach("idle", {
      body: await page.screenshot(),
      contentType: "image/png",
    });
    expect((await snapshot(page)).scans).toBe(0);
    await lookup(page);
    await expect(
      page.getByRole("heading", { name: "Review the exact edition" })
    ).toBeVisible();
    const add = page.getByRole("button", {
      name: "Add to Library",
      exact: true,
    });
    await add.scrollIntoViewIfNeeded();
    const bounds = (await add.boundingBox())!;
    expect(bounds.width + 0.001).toBeGreaterThanOrEqual(44);
    expect(bounds.height + 0.001).toBeGreaterThanOrEqual(48);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1
      )
    ).toBe(true);
    for (const name of [
      "Add to Library",
      "Review details",
      "Scan another",
      "Enter book manually",
    ]) {
      const action = page.getByRole("button", { name, exact: true });
      await action.scrollIntoViewIfNeeded();
      await expect(action).toBeInViewport({ ratio: 1 });
      expect(
        await action.evaluate((node) => {
          const bounds = node.getBoundingClientRect();
          return [0.15, 0.5, 0.85].every((x) =>
            [0.15, 0.5, 0.85].every((y) =>
              node.contains(
                document.elementFromPoint(
                  bounds.x + bounds.width * x,
                  bounds.y + bounds.height * y
                )
              )
            )
          );
        })
      ).toBe(true);
    }
    await add.scrollIntoViewIfNeeded();
    await info.attach("preview-actions", {
      body: await page.screenshot(),
      contentType: "image/png",
    });
  });
test("native camera starts only on intent and uses the native close control", async ({
  page,
}) => {
  await open(page);
  expect((await snapshot(page)).scans).toBe(0);
  await scan(page).click();
  await expect.poll(async () => (await snapshot(page)).scans).toBe(1);
  await expect(
    page.getByRole("heading", { name: "Camera open on your device" })
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Stop camera" })).toHaveCount(
    0
  );
  await expect(
    page.getByLabel("Live camera barcode scanner preview")
  ).toBeHidden();
  await page.evaluate(() => window.scanner.failScan("User cancelled"));
  await expect(scan(page)).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
});
test("permission denial is inline and retains manual fallback", async ({
  page,
}) => {
  await open(page);
  await scan(page).click();
  await expect.poll(async () => (await snapshot(page)).scans).toBe(1);
  await page.evaluate(() => window.scanner.failScan());
  await expect(page.getByRole("alert")).toContainText(
    "Camera access was denied"
  );
  await page.getByRole("button", { name: "Enter book manually" }).click();
  await expect(
    page.getByRole("tab", { name: "Manual", exact: true })
  ).toHaveAttribute("data-state", "active");
});
test("exact native result supports review in the actual AddBook form", async ({
  page,
}) => {
  await open(page);
  await nativeResult(page);
  await page
    .getByRole("button", { name: "Review details", exact: true })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Title", exact: true })
  ).toHaveValue("A book found by its barcode");
  await expect(page.getByLabel("ISBN", { exact: true })).toHaveValue(
    "9780140328721"
  );
  expect((await snapshot(page)).adds).toBe(0);
});
test("cancelled lookup ignores its late response and retains the ISBN", async ({
  page,
}) => {
  await open(page);
  await page.evaluate(() => window.scanner.configure("defer"));
  await lookup(page);
  await page.getByRole("button", { name: "Cancel lookup" }).click();
  await page.evaluate(() => window.scanner.finishLookup());
  await expect(scan(page)).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Review the exact edition" })
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Enter book manually" }).click();
  await expect(page.getByLabel("ISBN", { exact: true })).toHaveValue(
    "9780140328721"
  );
});
for (const mode of ["offline", "no_match", "error"] as const)
  test(`${mode} lookup keeps a retry and ISBN manual entry`, async ({
    page,
  }) => {
    await open(page);
    await page.evaluate((mode) => window.scanner.configure(mode), mode);
    await lookup(page);
    await expect(page.getByRole("alert")).toBeVisible();
    await page.evaluate(() => window.scanner.configure("success"));
    await page.getByRole("button", { name: "Retry lookup" }).click();
    await expect(
      page.getByRole("heading", { name: "Review the exact edition" })
    ).toBeVisible();
  });
for (const mode of ["cached", "stale"] as const)
  test(`${mode} metadata discloses freshness`, async ({ page }) => {
    await open(page);
    await page.evaluate((mode) => window.scanner.configure(mode), mode);
    await lookup(page);
    await expect(
      page.getByRole("status").filter({
        has: page.getByRole("heading", { name: "Review the exact edition" }),
      })
    ).toContainText(mode === "stale" ? "may be out of date" : "saved metadata");
  });
test("remote add failure retains its edition and retries explicitly", async ({
  page,
}) => {
  await open(page);
  await page.evaluate(() => window.scanner.configure("success", "error"));
  await lookup(page);
  await page
    .getByRole("button", { name: "Add to Library", exact: true })
    .click();
  await expect(page.getByRole("alert")).toHaveText("The remote add failed");
  await expect(
    page.getByRole("article", { name: "A book found by its barcode" })
  ).toBeVisible();
  await page.evaluate(() => window.scanner.configure("success", "success"));
  await page
    .getByRole("button", { name: "Add to Library", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Added to Library", exact: true })
  ).toBeVisible();
  expect((await snapshot(page)).adds).toBe(2);
  await page.getByRole("button", { name: "Go to Library" }).click();
  await expect(page).toHaveURL(/\/my-books$/);
});
test("pending add blocks duplicate intent and app Back until a confirmed result", async ({
  page,
}) => {
  await open(page);
  await page.evaluate(() => window.scanner.configure("success", "defer"));
  await lookup(page);
  const add = page.getByRole("button", { name: "Add to Library", exact: true });
  await add.dblclick();
  await expect(
    page.getByRole("button", { name: "Adding to Library..." })
  ).toBeDisabled();
  await page.getByRole("button", { name: "Go back", exact: true }).click();
  await expect(page).toHaveURL(/\/scan-barcode/);
  expect((await snapshot(page)).adds).toBe(1);
  await page.evaluate(() => window.scanner.finishAdd());
  await page.getByRole("button", { name: "View book", exact: true }).click();
  await expect(page).toHaveURL(/\/book\/scanned-book$/);
});
for (const mode of ["duplicate", "restored"] as const)
  test(`${mode} add result is truthful and offers the saved book`, async ({
    page,
  }) => {
    await open(page);
    await page.evaluate(
      (mode) => window.scanner.configure("success", mode),
      mode
    );
    await lookup(page);
    await page
      .getByRole("button", { name: "Add to Library", exact: true })
      .click();
    await expect(
      page.getByRole("heading", {
        name:
          mode === "duplicate" ? "Already in your Library" : "Book restored",
        exact: true,
      })
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Added to Library", exact: true })
    ).toHaveCount(0);
    await page.getByRole("button", { name: "View book", exact: true }).click();
    await expect(page).toHaveURL(/\/book\/scanned-book$/);
  });
test("reader switch invalidates pending lookup and masks the previous result", async ({
  page,
}) => {
  await open(page);
  await page.evaluate(() => window.scanner.configure("defer"));
  await lookup(page);
  await page.evaluate(() => window.catalog.setAccount("next-reader", true));
  await expect(page.getByText("Loading your scanner...")).toBeVisible();
  await page.evaluate(() => window.scanner.finishLookup());
  await page.evaluate(() => window.catalog.setAccount("next-reader"));
  await expect(scan(page)).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(0);
});
test("late old-reader add cannot show success in the next reader scanner", async ({
  page,
}) => {
  await open(page);
  await page.evaluate(() => window.scanner.configure("success", "defer"));
  await lookup(page);
  await page
    .getByRole("button", { name: "Add to Library", exact: true })
    .click();
  await page.evaluate(() => window.catalog.setAccount("next-reader"));
  await page.evaluate(() => window.scanner.finishAdd());
  await expect(scan(page)).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Added to Library", exact: true })
  ).toHaveCount(0);
});
test("AddBook scanner manual fallback retains an existing draft and restores it after reload", async ({
  page,
}) => {
  await open(page, 390, "isbn=9780140328721", "/add-book");
  await page
    .getByRole("textbox", { name: "Title", exact: true })
    .fill("Keep the manual book");
  await page.getByRole("tab", { name: "Scan", exact: true }).click();
  await page.getByRole("button", { name: "Enter book manually" }).click();
  await expect(
    page.getByRole("textbox", { name: "Title", exact: true })
  ).toHaveValue("Keep the manual book");
  await page.reload();
  await expect(
    page.getByRole("textbox", { name: "Title", exact: true })
  ).toHaveValue("Keep the manual book");
});
test("web camera preview stops and late permission grant cannot attach over a new scan", async ({
  page,
}) => {
  await open(page, 390, "runtime=web");
  await page.evaluate(() => window.scanner.camera.configure("defer"));
  await scan(page).click();
  await expect
    .poll(() => page.evaluate(() => window.scanner.camera.snapshot().requests))
    .toBe(1);
  await page.getByRole("button", { name: "Stop camera" }).click();
  await scan(page).click();
  await expect
    .poll(() => page.evaluate(() => window.scanner.camera.snapshot().requests))
    .toBe(2);
  await page.evaluate(() => window.scanner.camera.grant(1));
  await expect(
    page.getByLabel("Live camera barcode scanner preview")
  ).toHaveAttribute("data-fixture-stream", "attached");
  await page.evaluate(() => window.scanner.camera.grant(0));
  await expect
    .poll(() => page.evaluate(() => window.scanner.camera.snapshot().stops))
    .toBe(1);
  await expect(
    page.getByLabel("Live camera barcode scanner preview")
  ).toHaveAttribute("data-fixture-stream", "attached");
  await page.evaluate(() => window.scanner.camera.decode());
  await expect(
    page.getByRole("heading", { name: "Review the exact edition" })
  ).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => window.scanner.camera.snapshot().stops))
    .toBe(2);
});
test("web denied camera and invalid code have visible non-camera alternatives", async ({
  page,
}) => {
  await open(page, 390, "runtime=web");
  await page.evaluate(() => window.scanner.camera.configure("deny"));
  await scan(page).click();
  await expect(page.getByRole("alert")).toContainText(
    "Camera access was denied"
  );
  await page.evaluate(() => window.scanner.camera.configure("resolve"));
  await scan(page).click();
  await expect
    .poll(() => page.evaluate(() => window.scanner.camera.snapshot().decodes))
    .toBe(1);
  await page.evaluate(() => window.scanner.camera.decode("not-an-isbn"));
  await expect(page.getByRole("alert")).toContainText(
    "does not contain a valid ISBN"
  );
  await expect(
    page.getByRole("button", { name: "Enter book manually" })
  ).toBeVisible();
});
test("typed ISBN and task node survive tablet/sidebar reflow and Enter starts lookup", async ({
  page,
}) => {
  await open(page, 834);
  await page.getByText("Enter ISBN instead", { exact: true }).click();
  const input = page.getByLabel("ISBN-10 or ISBN-13");
  await input.fill("9780140328721");
  const node = await input.elementHandle();
  for (const width of [390, 1440, 834]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(input).toBeFocused();
    expect(
      await input.evaluate((value, previous) => value === previous, node)
    ).toBe(true);
  }
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Review the exact edition" })
  ).toBeVisible();
  expect((await snapshot(page)).scans).toBe(0);
});
