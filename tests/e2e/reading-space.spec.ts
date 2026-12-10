import { expect, test, type Page } from "@playwright/test";
const baseline = (process.env.CR10C_RUN ?? "").startsWith("baseline");
const owner = (page: Page) => page.locator("[data-app-scroll-container]");
const pageErrors = new WeakMap<Page, string[]>();
test.beforeEach(({ page }) => {
  const errors: string[] = [];
  pageErrors.set(page, errors);
  page.on("pageerror", (error) => errors.push(error.message));
});
test.afterEach(({ page }) => expect(pageErrors.get(page)).toEqual([]));
async function fonts(page: Page) {
  if (
    !(await page
      .locator('link[href*="fonts.googleapis"], #reading-space-fonts')
      .count())
  ) {
    const sheet = await page.addStyleTag({
      url: "https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=Merriweather:wght@300;400;700;900&family=Playfair+Display:wght@400;700;900&display=swap",
    });
    await sheet.evaluate((node) => {
      (node as HTMLElement).id = "reading-space-fonts";
    });
  }
  expect(
    await page.evaluate(async () => {
      const faces = ["Inter", "Merriweather", "Playfair Display"];
      await Promise.all(
        faces.map((face) => document.fonts.load(`16px "${face}"`))
      );
      await document.fonts.ready;
      return faces.every((face) =>
        [...document.fonts].some(
          (font) =>
            font.family.replace(/["']/g, "") === face &&
            font.status === "loaded"
        )
      );
    })
  ).toBe(true);
}
async function library(
  page: Page,
  width: number,
  height: number,
  query = "runtime=ios&text=200"
) {
  await page.setViewportSize({ width, height });
  await page.goto(`http://127.0.0.1:8093/my-books?${query}`);
  await expect(page.locator("html")).toHaveAttribute(
    "data-fixture-ready",
    "true"
  );
  await expect(
    page.getByRole("heading", { name: /^(My )?Library$/, level: 1 })
  ).toBeVisible();
  await fonts(page);
}
async function history(
  page: Page,
  width = 320,
  height = 900,
  query = "populated&runtime=ios&text=200"
) {
  await page.setViewportSize({ width, height });
  await page.goto(`http://127.0.0.1:8114/history?${query}`);
  await expect(page.locator("html")).toHaveAttribute(
    "data-fixture-ready",
    "true"
  );
  await expect(
    page.getByRole("heading", { name: "Reading History", exact: true })
  ).toBeVisible();
  await expect(page.locator('a[href*="record=history-log-0"]')).toHaveCount(1);
  await fonts(page);
}
async function dimensions(page: Page) {
  return owner(page).evaluate((node) => {
    const header = node.querySelector("header")!,
      h = header.getBoundingClientRect(),
      r = node.getBoundingClientRect();
    return {
      ownerHeight: r.height,
      headerHeight: h.height,
      headerTop: h.top,
      position: getComputedStyle(header).position,
      clearance: getComputedStyle(node).getPropertyValue("--app-header-height"),
    };
  });
}

test("baseline proves sticky header leaves no useful reading aperture in short landscape", async ({
  page,
}, info) => {
  test.skip(!baseline, "Historical baseline only");
  await library(page, 844, 390);
  const geometry = await dimensions(page);
  await info.attach("before-geometry", {
    body: JSON.stringify(geometry),
    contentType: "application/json",
  });
  await page.screenshot({
    path: info.outputPath("library-short-before.png"),
    animations: "disabled",
  });
  expect(geometry.position).toBe("sticky");
  expect(geometry.headerHeight / geometry.ownerHeight).toBeGreaterThan(0.8);
  const log = page
    .getByRole("link", { name: "Log progress", exact: true })
    .first();
  await log.scrollIntoViewIfNeeded();
  await info.attach("reading-action-after-scroll", {
    body: await log.evaluate((node) => {
      const r = node.getBoundingClientRect(),
        top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return JSON.stringify({
        clear: node.contains(top),
        coveringTag: top?.tagName,
        coveringHeader: Boolean(top?.closest("header")),
        y: r.y,
        height: r.height,
      });
    }),
    contentType: "application/json",
  });
  await page.screenshot({
    path: info.outputPath("library-action-before.png"),
    animations: "disabled",
  });
  expect(
    await log.evaluate((node) => {
      const r = node.getBoundingClientRect();
      return node.contains(
        document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
      );
    })
  ).toBe(false);
});

test("baseline proves History headline paints outside its allocated column", async ({
  page,
}, info) => {
  test.skip(!baseline, "Historical baseline only");
  await history(page);
  const headline = page.getByRole("heading", {
    name: "Reading, day by day",
    exact: true,
  });
  const measurement = await headline.evaluate((node) => {
    const bounds = node.getBoundingClientRect(),
      range = document.createRange();
    range.selectNodeContents(node);
    const text = range.getBoundingClientRect();
    return {
      columnRight: bounds.right,
      textRight: text.right,
      height: bounds.height,
    };
  });
  await info.attach("headline-range", {
    body: JSON.stringify(measurement),
    contentType: "application/json",
  });
  await page.screenshot({
    path: info.outputPath("history-compact-before.png"),
    animations: "disabled",
  });
  expect(measurement.textRight).toBeGreaterThan(measurement.columnRight + 2);
  const first = await page
    .locator('a[href*="record=history-log-0"]')
    .boundingBox();
  const main = (await owner(page).boundingBox())!;
  expect(first!.y).toBeGreaterThan(main.y + main.height);
});

for (const profile of [
  {
    name: "native-landscape",
    width: 844,
    height: 390,
    query: "runtime=ios&text=200",
    flow: true,
  },
  {
    name: "browser-landscape",
    width: 844,
    height: 390,
    query: "runtime=web&text=200",
    flow: true,
  },
  {
    name: "phone-short",
    width: 320,
    height: 480,
    query: "runtime=ios&text=200",
    flow: true,
  },
  {
    name: "tablet-short",
    width: 834,
    height: 600,
    query: "runtime=ios&text=200",
    flow: true,
  },
  {
    name: "tablet-tall",
    width: 834,
    height: 1112,
    query: "runtime=ios&text=200",
    flow: false,
  },
  {
    name: "phone-normal",
    width: 390,
    height: 844,
    query: "runtime=ios",
    flow: false,
  },
  {
    name: "sidebar-short",
    width: 1024,
    height: 390,
    query: "runtime=web&text=200",
    flow: true,
  },
])
  test(`reading actions remain reachable with ${profile.name}`, async ({
    page,
  }, info) => {
    test.skip(baseline, "Final behavior");
    await library(page, profile.width, profile.height, profile.query);
    const header = owner(page).locator("header").first();
    await expect(header).toHaveAttribute(
      "data-app-header-flow",
      profile.flow ? "scroll" : "sticky"
    );
    const initial = await dimensions(page);
    expect(initial.position).toBe(profile.flow ? "relative" : "sticky");
    expect(parseFloat(initial.clearance)).toBe(
      profile.flow ? 0 : initial.headerHeight
    );
    await info.attach("geometry", {
      body: JSON.stringify(initial),
      contentType: "application/json",
    });
    const log = page
      .getByRole("link", { name: "Log progress", exact: true })
      .first();
    await log.scrollIntoViewIfNeeded();
    await log.focus();
    await expect
      .poll(() =>
        log.evaluate((node) => {
          const r = node.getBoundingClientRect();
          return node.contains(
            document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
          );
        })
      )
      .toBe(true);
    await page.screenshot({
      path: info.outputPath(`${profile.name}-reading-action.png`),
      animations: "disabled",
    });
    expect((await dimensions(page)).headerHeight).toBe(initial.headerHeight);
    await page.keyboard.press("Enter");
    // Library/action/router are real; this fixture's destination is an explicit receipt.
    await expect(page.getByTestId("destination-path")).toHaveText(
      "/book/fixture-book-0/progress"
    );
  });

test("owner-only height and live text changes reveal the same focused Library draft", async ({
  page,
}, info) => {
  test.skip(baseline, "Final behavior");
  await library(page, 844, 390);
  const search = page.getByRole("searchbox", { name: "Search your library" });
  await search.fill("Reading collection 2");
  const original = await search.elementHandle();
  await search.evaluate((node) =>
    (node as HTMLInputElement).setSelectionRange(6, 6)
  );
  await page.setViewportSize({ width: 844, height: 900 });
  await expect(owner(page).locator("header").first()).toHaveAttribute(
    "data-app-header-flow",
    "sticky"
  );
  await expect
    .poll(() =>
      search.evaluate((node) => {
        const header = node
            .closest("[data-app-scroll-container]")!
            .querySelector("header")!,
          r = node.getBoundingClientRect();
        return r.top >= header.getBoundingClientRect().bottom - 1;
      })
    )
    .toBe(true);
  await expect(search).toBeFocused();
  expect(
    await search.evaluate((node, previous) => node === previous, original)
  ).toBe(true);
  expect(
    await search.evaluate((node) => (node as HTMLInputElement).selectionStart)
  ).toBe(6);
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(owner(page).locator("header").first()).toHaveAttribute(
    "data-app-header-flow",
    "scroll"
  );
  await expect
    .poll(() =>
      search.evaluate((node) => {
        const r = node.getBoundingClientRect();
        return node.contains(
          document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
        );
      })
    )
    .toBe(true);
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "16px";
  });
  await expect(owner(page).locator("header").first()).toHaveAttribute(
    "data-app-header-flow",
    "sticky"
  );
  await expect(search).toHaveValue("Reading collection 2");
  await expect(search).toBeFocused();
  expect(
    await search.evaluate((node) => (node as HTMLInputElement).selectionStart)
  ).toBe(6);
  await page.screenshot({
    path: info.outputPath("focused-draft-after-text-and-height.png"),
    animations: "disabled",
  });
});

for (const profile of [
  {
    name: "compact200",
    width: 320,
    height: 900,
    query: "populated&runtime=ios&text=200",
  },
  { name: "phone", width: 390, height: 900, query: "populated&runtime=ios" },
  {
    name: "tablet200",
    width: 834,
    height: 1112,
    query: "populated&runtime=ios&text=200",
  },
  {
    name: "desktop200",
    width: 1280,
    height: 900,
    query: "populated&runtime=web&text=200",
  },
])
  test(`History prioritizes its actual timeline and keeps options usable: ${profile.name}`, async ({
    page,
  }, info) => {
    test.skip(baseline, "Final behavior");
    await history(page, profile.width, profile.height, profile.query);
    const timeline = page.getByRole("region", {
      name: "Reading timeline",
      exact: true,
    });
    await expect(timeline).toBeVisible();
    const first = page.locator('a[href*="record=history-log-"]').first();
    const main = (await owner(page).boundingBox())!;
    if (profile.query.includes("text=200")) {
      // Enlarged text may need ordinary vertical scrolling. Verify the first
      // real row is reached with one half-scrollport movement, not an invented
      // requirement that every enlarged control fit above the initial fold.
      await owner(page).hover();
      await page.mouse.wheel(0, main.height / 2);
    }
    await expect
      .poll(
        async () => {
          const bounds = (await first.boundingBox())!;
          return (
            Math.min(bounds.y + bounds.height, main.y + main.height) -
            Math.max(bounds.y, main.y)
          );
        },
        {
          message:
            "A full touch-sized portion of the first reading row is promptly reachable",
        }
      )
      .toBeGreaterThanOrEqual(44);
    await page.screenshot({
      path: info.outputPath(`history-${profile.name}-timeline.png`),
      animations: "disabled",
    });
    const search = page.getByRole("textbox", {
      name: "Search reading history",
    });
    await search.fill("ice");
    if (profile.width === 320)
      expect((await search.boundingBox())!.width).toBeGreaterThanOrEqual(160);
    const clear = page.getByRole("button", {
      name: "Clear search",
      exact: true,
    });
    const clearBounds = (await clear.boundingBox())!;
    expect(clearBounds.width).toBeGreaterThanOrEqual(44);
    expect(clearBounds.height).toBeGreaterThanOrEqual(44);
    await clear.focus();
    await page.keyboard.press("Enter");
    await expect(search).toBeFocused();
    await expect(search).toHaveValue("");
    const options = page.locator("summary").filter({ hasText: "Filters" });
    await options.focus();
    await page.keyboard.press("Enter");
    // Native details exposes expanded state through its open property.
    expect(
      await options.evaluate(
        (node) => (node.parentElement as HTMLDetailsElement).open
      )
    ).toBe(true);
    const refresh = page.getByRole("button", {
      name: "Refresh history",
      exact: true,
    });
    await refresh.scrollIntoViewIfNeeded();
    expect(
      await refresh.evaluate((node) => {
        const r = node.getBoundingClientRect();
        return [0.1, 0.5, 0.9].every((x) =>
          [0.1, 0.5, 0.9].every((y) =>
            node.contains(
              document.elementFromPoint(r.x + r.width * x, r.y + r.height * y)
            )
          )
        );
      })
    ).toBe(true);
    await refresh.click();
    await expect(refresh).toBeEnabled();
    await page.screenshot({
      path: info.outputPath(`history-${profile.name}-options.png`),
      animations: "disabled",
    });
    await first.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("[data-history-record=selected]")).toBeFocused();
  });

test("held pointer and intentional scrolling survive owner resize without focus snapback", async ({
  page,
}) => {
  test.skip(baseline, "Final behavior");
  await library(page, 844, 900);
  const search = page.getByRole("searchbox", { name: "Search your library" });
  await search.fill("Reading collection 2");
  await expect(page.locator("[data-shell-footer]")).toBeHidden();
  await search.hover();
  await page.mouse.down();
  try {
    await owner(page).evaluate((node) => {
      node.scrollTop = 120;
    });
    await page.setViewportSize({ width: 844, height: 800 });
    await expect
      .poll(() => owner(page).evaluate((node) => node.clientHeight))
      .toBe(800);
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
        )
    );
    expect(await owner(page).evaluate((node) => node.scrollTop)).toBe(120);
  } finally {
    await page.mouse.up();
  }
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      )
  );
  expect(await owner(page).evaluate((node) => node.scrollTop)).toBe(120);
  await expect(search).toHaveValue("Reading collection 2");
  await page.getByRole("button", { name: "Menu", exact: true }).focus();
  await search.focus();
  await expect
    .poll(() =>
      search.evaluate((node) => {
        const header = node
            .closest("[data-app-scroll-container]")!
            .querySelector("header")!,
          r = node.getBoundingClientRect();
        return r.top >= header.getBoundingClientRect().bottom - 1;
      })
    )
    .toBe(true);
});

test("a touch reader can use the formerly covered short-phone reading action", async ({
  browser,
  browserName,
}, info) => {
  test.skip(
    baseline || browserName === "firefox",
    "Historical baseline / Firefox does not emulate touch"
  );
  const context = await browser.newContext({
    hasTouch: true,
    viewport: { width: 320, height: 480 },
    reducedMotion: "reduce",
    serviceWorkers: "block",
  });
  try {
    const page = await context.newPage(),
      errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await library(page, 320, 480);
    await expect(owner(page).locator("header").first()).toHaveAttribute(
      "data-app-header-flow",
      "scroll"
    );
    const log = page
      .getByRole("link", { name: "Log progress", exact: true })
      .first();
    await log.scrollIntoViewIfNeeded();
    await page.screenshot({
      path: info.outputPath("touch-phone-reading-action.png"),
      animations: "disabled",
    });
    await log.tap();
    await expect(page.getByTestId("destination-path")).toHaveText(
      "/book/fixture-book-0/progress"
    );
    expect(errors).toEqual([]);
  } finally {
    await context.close();
  }
});
