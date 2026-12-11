import { test, expect, type Page } from "@playwright/test";
import type {} from "../fixtures/history/main";
const errors = new WeakMap<Page, string[]>();
test.beforeEach(({ page }) => {
  const list: string[] = [];
  errors.set(page, list);
  page.on("pageerror", (error) => list.push(error.message));
});
test.afterEach(({ page }) => expect(errors.get(page)).toEqual([]));
async function open(page: Page, query = "", width = 390, height = 900) {
  await start(page, query, width, height);
  // Readiness uses the real pending gate; action discoverability/clearance is
  // checked after opening its options disclosure below.
  await expect(
    page.locator('button[aria-label="Refresh history"]')
  ).toBeEnabled();
}
async function start(page: Page, query = "", width = 390, height = 900) {
  const params = new URLSearchParams("populated&runtime=ios");
  for (const [key, value] of new URLSearchParams(query)) params.set(key, value);
  await page.setViewportSize({ width, height });
  await page.goto(`/history?${params}`);
  await expect(page.locator("html")).toHaveAttribute(
    "data-fixture-ready",
    "true"
  );
  await expect(
    page.getByRole("heading", { name: "Reading History", exact: true })
  ).toBeVisible();
}
const logLink = (page: Page) =>
  page
    .getByRole("link", { name: /Open The Left Hand of Darkness, progress log/ })
    .filter({ hasText: "Following the journey" });
test("smoke timeline opens its actual log, correction and returns to retained private search", async ({
  page,
}) => {
  await open(page);
  const search = page.getByRole("textbox", { name: "Search reading history" });
  await search.fill("ice");
  await expect(logLink(page)).toHaveCount(1);
  await expect(page).not.toHaveURL(/ice/);
  await logLink(page).click();
  await expect(page).toHaveURL(
    /\/book\/book-1\?.*tab=logs.*record=history-log-0/
  );
  await expect(
    page.getByRole("tab", { name: "Logs", exact: true })
  ).toHaveAttribute("data-state", "active");
  const target = page.locator("[data-history-record=selected]");
  await expect(target).toContainText("Following the journey");
  await expect(target).toBeFocused();
  await page
    .getByRole("button", { name: "Correct current saved place", exact: true })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Current Page", exact: true })
  ).toBeFocused();
  await page.goBack();
  await expect(search).toHaveValue("ice");
  await expect(logLink(page)).toBeVisible();
  await page.reload();
  await expect(search).toHaveValue("ice");
});
test("smoke journal links select the real full entry and its existing editor", async ({
  page,
}) => {
  await open(page, "tab=journals");
  await page
    .getByRole("link", {
      name: /Open The Left Hand of Darkness, What we carry through winter/,
    })
    .click();
  await expect(
    page.getByRole("tab", { name: "Journal", exact: true })
  ).toHaveAttribute("data-state", "active");
  const target = page.locator("[data-history-record=selected]");
  await expect(target).toContainText("What we carry through winter");
  await expect(target).toBeFocused();
  await target.locator("summary").filter({ hasText: "Entry actions" }).click();
  await target.getByRole("button", { name: /Edit/ }).click();
  const composer = page.getByRole("dialog", {
    name: "Edit Journal Entry",
    exact: true,
  });
  await expect(composer).toBeVisible();
  const writing = composer.locator('[role="textbox"][aria-multiline="true"]');
  await expect(writing).toBeFocused();
  await expect(writing).toContainText(
    "The story becomes a conversation about trust"
  );
  await composer
    .locator("summary")
    .filter({ hasText: "Details & photo" })
    .click();
  await expect(
    composer.getByLabel("Title (Optional)", { exact: true })
  ).toHaveValue("What we carry through winter");
  await expect(
    composer.getByLabel("Page Reference (Optional)", { exact: true })
  ).toHaveValue("43");
});
test("smoke independent collection failure retains device logs and readable journals", async ({
  page,
}) => {
  await open(page, "local&remoteLogs=reject");
  await expect(
    page.getByText("Online history could not be refreshed.", { exact: false })
  ).toBeVisible();
  await expect(
    page.getByRole("link").filter({ hasText: "Saved offline on this device" })
  ).toBeVisible();
  await page.getByRole("tab", { name: /Journal Entries/ }).click();
  await expect(
    page.getByRole("link", { name: /What we carry through winter/ })
  ).toBeVisible();
});
test("pending online reads show available local records and never an initial empty state", async ({
  page,
}) => {
  await start(page, "remoteLogs=defer");
  await expect(
    page.getByText("No progress logs found", { exact: true })
  ).toHaveCount(0);
  await expect(
    page.locator('button[aria-label="Refresh history"]')
  ).toBeDisabled();
  await page.getByRole("tab", { name: /Journal Entries/ }).click();
  await expect(
    page.getByRole("link", { name: /What we carry through winter/ })
  ).toBeVisible();
  await page.getByRole("tab", { name: /Progress Logs/ }).click();
  await page.evaluate(() => window.historyFixture.addLocal("history-log-0"));
  await page.evaluate(() => window.historyFixture.settle("remoteLogs"));
  await expect(
    page.getByRole("link").filter({ hasText: "Saved offline on this device" })
  ).toHaveCount(1);
  await expect(logLink(page)).toHaveCount(0);
});
test("device tombstones exclude the older remote record", async ({ page }) => {
  await open(page, "tombstone");
  await expect(logLink(page)).toHaveCount(0);
  await expect(page.locator('a[href*="record=history-log-1"]')).toHaveCount(1);
});
test("online pages keep one copy and load the remaining searchable history", async ({
  page,
}) => {
  await open(page, "many");
  const more = page.getByRole("button", {
    name: "Load more history",
    exact: true,
  });
  await expect(
    page.getByRole("tab", { name: "Progress Logs (50 loaded)", exact: true })
  ).toBeVisible();
  await more.click();
  await expect(
    page.getByRole("tab", { name: "Progress Logs (100 loaded)", exact: true })
  ).toBeVisible();
  await more.click();
  await expect(
    page.getByRole("tab", { name: "Progress Logs (120 loaded)", exact: true })
  ).toBeVisible();
  await expect(more).toHaveCount(0);
  const hrefs = await page
    .locator('a[href*="record=history-log-"]')
    .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("href")));
  expect(new Set(hrefs).size).toBe(hrefs.length);
  await page
    .getByRole("textbox", { name: "Search reading history" })
    .fill("Reading note 119");
  await expect(page.locator('a[href*="record=history-log-119"]')).toBeVisible();
  const calls = await page.evaluate(() =>
    window.historyFixture
      .snapshot()
      .calls.filter((call) => call.operation === "remoteLogs")
      .map((call) => call.offset)
  );
  expect(calls).toEqual([0, 50, 100]);
});
test("Back retains loaded pages and the visible reading position", async ({
  page,
}) => {
  await open(page, "many&shortBookWindow");
  const more = page.getByRole("button", {
    name: "Load more history",
    exact: true,
  });
  await more.click();
  await expect(
    page.getByRole("tab", { name: "Progress Logs (100 loaded)", exact: true })
  ).toBeVisible();
  await more.click();
  await expect(
    page.getByRole("tab", { name: "Progress Logs (120 loaded)", exact: true })
  ).toBeVisible();
  const row = page.locator('a[href*="record=history-log-100"]');
  await row.scrollIntoViewIfNeeded();
  await row.click();
  await expect(page.locator("[data-history-record=selected]")).toBeFocused();
  await page.goBack();
  await expect(row).toHaveCount(1);
  await expect(row).toBeInViewport();
});
test("no loaded search match still offers available online pages", async ({
  page,
}) => {
  await open(page, "many");
  await page
    .getByRole("textbox", { name: "Search reading history" })
    .fill("Reading note 119");
  await expect(
    page.getByRole("heading", { name: "No matching entries in loaded history" })
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Load more history", exact: true })
    .click();
  await expect
    .poll(
      async () =>
        await page.evaluate(
          () =>
            window.historyFixture
              .snapshot()
              .calls.filter((call) => call.operation === "remoteLogs").length
        )
    )
    .toBe(2);
  await page
    .getByRole("button", { name: "Load more history", exact: true })
    .click();
  await expect(page.locator('a[href*="record=history-log-119"]')).toBeVisible();
});
test("journal Back retains its loaded window when Book Detail has a shorter collection", async ({
  page,
}) => {
  await open(page, "many&shortBookWindow&tab=journals");
  const more = page.getByRole("button", {
    name: "Load more history",
    exact: true,
  });
  await more.click();
  await expect(
    page.getByRole("tab", { name: "Journal Entries (100 loaded)", exact: true })
  ).toBeVisible();
  await more.click();
  await expect(
    page.getByRole("tab", { name: "Journal Entries (120 loaded)", exact: true })
  ).toBeVisible();
  const row = page.locator('a[href*="record=history-journal-100"]');
  await row.scrollIntoViewIfNeeded();
  await row.click();
  await expect(page.locator("[data-history-record=selected]")).toBeFocused();
  await page.goBack();
  await expect(row).toBeInViewport();
  await expect(
    page.getByRole("tab", { name: "Journal Entries (120 loaded)", exact: true })
  ).toBeVisible();
});
for (const [tab, kind] of [
  ["logs", "log"],
  ["journal", "journal"],
] as const)
  test(`direct ${tab} selected record loads beyond the collection and survives reload`, async ({
    page,
  }) => {
    await page.goto(
      `/book/book-1?many&shortBookWindow&runtime=ios&tab=${tab}&record=history-${kind}-100`
    );
    await expect(page.locator("[data-history-record=selected]")).toBeFocused();
    await page.reload();
    await expect(page.locator("[data-history-record=selected]")).toBeFocused();
    await expect(
      page.getByText("not in the loaded records", { exact: false })
    ).toHaveCount(0);
  });
test.describe("touch", () => {
  test.use({ hasTouch: true });
  test("tablet record taps and Android Back preserve source tab and editor focus", async ({
    page,
    browserName,
  }) => {
    test.skip(
      browserName === "firefox",
      "Firefox has no Playwright touch emulation"
    );
    await open(page, "runtime=android", 834, 1112);
    await logLink(page).tap();
    await expect(page.locator("[data-history-record=selected]")).toBeFocused();
    await page.evaluate(() => window.home!.back());
    await expect(
      page.getByRole("heading", { name: "Reading History", exact: true })
    ).toBeVisible();
    await page.getByRole("tab", { name: /Journal Entries/ }).tap();
    await page
      .getByRole("link", { name: /What we carry through winter/ })
      .tap();
    const edit = page
      .locator("[data-history-record=selected]")
      .getByRole("button", { name: "Edit journal entry", exact: true });
    await page
      .locator("[data-history-record=selected]")
      .locator("summary")
      .filter({ hasText: "Entry actions" })
      .tap();
    await usable(edit);
    await edit.tap();
    await expect(
      page.getByRole("dialog", { name: "Edit Journal Entry", exact: true })
    ).toBeVisible();
    await page.evaluate(() => window.home!.back());
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(edit).toBeFocused();
    await page.evaluate(() => window.home!.back());
    await expect(
      page.getByRole("tab", { name: /Journal Entries/ })
    ).toHaveAttribute("aria-selected", "true");
  });
});
test("type and search remain reader-bound through reflow and detail Back", async ({
  page,
}) => {
  await open(page, "tab=journals&keep=1");
  await page.locator("summary").filter({ hasText: "Filters" }).click();
  const filter = page.getByRole("combobox", { name: "Entry type" });
  await filter.selectOption("quote");
  const search = page.getByRole("textbox", { name: "Search reading history" });
  await search.fill("trust");
  await search.focus();
  const original = await search.elementHandle();
  for (const width of [834, 1280, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    expect(
      await search.evaluate((node, original) => node === original, original)
    ).toBe(true);
    await expect(search).toBeFocused();
    await expect(filter).toHaveValue("quote");
  }
  const quote = page.locator('a[href*="record=history-journal-1"]');
  await quote.click();
  await expect(page.locator("[data-history-record=selected]")).toBeFocused();
  await page.goBack();
  await expect(search).toHaveValue("trust");
  await page.locator("summary").filter({ hasText: "Filters" }).click();
  await expect(filter).toHaveValue("quote");
  await expect(page).toHaveURL(/keep=1/);
  await page.evaluate(() => window.home!.library.setAccount("next-reader"));
  await expect(search).toHaveValue("");
  await expect(
    page.getByRole("link", { name: /Another reader/ }).first()
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Open The Left Hand/ })
  ).toHaveCount(0);
});
test("auth loading masks the current history and ignores a late read", async ({
  page,
}) => {
  await start(page, "local&remoteLogs=defer");
  await expect(
    page.getByRole("link").filter({ hasText: "Saved offline on this device" })
  ).toBeVisible();
  await page.evaluate(() => window.home!.setLoading(true));
  await expect(page.locator('a[href*="record="]')).toHaveCount(0);
  await page.evaluate(() => window.historyFixture.settle("remoteLogs"));
  await expect(page.locator('a[href*="record="]')).toHaveCount(0);
  await page.evaluate(() => {
    window.historyFixture.configure("remoteLogs", "resolve");
    window.home!.setLoading(false);
  });
  await expect(
    page.getByRole("link").filter({ hasText: "Saved offline on this device" })
  ).toBeVisible();
});
test("access rejection hides local words and errors never expose SDK details", async ({
  page,
}) => {
  await open(page, "local&remoteLogs=access");
  await expect(
    page.getByText("Sign in again before reading this history.", {
      exact: true,
    })
  ).toBeVisible();
  await expect(
    page.getByRole("link").filter({ hasText: "Saved offline on this device" })
  ).toHaveCount(0);
  await expect(
    page.getByText("Internal policy details", { exact: false })
  ).toHaveCount(0);
  await page.evaluate(() => window.historyFixture.setConnected(false));
  await page.locator("summary").filter({ hasText: "Filters" }).click();
  await page
    .getByRole("button", { name: "Refresh history", exact: true })
    .click();
  await expect(
    page.getByText("Sign in again before reading this history.", {
      exact: true,
    })
  ).toBeVisible();
});
test("failed device history remains unknown and retry can establish a known offline empty", async ({
  page,
}) => {
  await open(page, "offline&localLogs=reject");
  await expect(
    page.getByText("History saved on this device could not be read.", {
      exact: false,
    })
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "No progress logs found" })
  ).toHaveCount(0);
  await page.evaluate(() =>
    window.historyFixture.configure("localLogs", "resolve")
  );
  await page.locator("summary").filter({ hasText: "Filters" }).click();
  await page
    .getByRole("button", { name: "Refresh history", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "No progress logs found" })
  ).toBeVisible();
  await expect(
    page.getByText("Reconnect to check entries from your other devices.", {
      exact: true,
    })
  ).toBeVisible();
});
test("known empty online history differs from no filtered match", async ({
  page,
}) => {
  await open(page, "empty");
  await expect(
    page.getByRole("heading", { name: "No progress logs found" })
  ).toBeVisible();
  await page
    .getByRole("textbox", { name: "Search reading history" })
    .fill("private note");
  await expect(
    page.getByRole("heading", { name: "No matching entries in loaded history" })
  ).toBeVisible();
  await expect(page).not.toHaveURL(/private/);
});
test("malformed dates missing books and broken covers preserve readable records", async ({
  page,
}) => {
  await open(page, "malformed&brokenCover");
  const unknown = page.getByRole("region", { name: "Date unavailable" });
  await expect(unknown).toContainText("Page not recorded");
  await expect(unknown.getByRole("link")).toHaveAttribute(
    "href",
    /record=history-log-0/
  );
  await expect(
    page.getByText("Book link unavailable", { exact: true })
  ).toHaveCount(1);
  await page.getByRole("tab", { name: /Journal Entries/ }).click();
  await expect(
    page.getByRole("region", { name: "Date unavailable" })
  ).toContainText("What we carry through winter");
});
for (const [tab, missing] of [
  ["logs", "This log is not in the loaded records."],
  ["journal", "This entry is not in the loaded records."],
] as const)
  test(`missing ${tab} target gives a visible read recovery without a duplicate create`, async ({
    page,
  }) => {
    await page.goto(`/book/book-1?runtime=ios&tab=${tab}&record=absent`);
    await expect(page.locator("html")).toHaveAttribute(
      "data-fixture-ready",
      "true"
    );
    await expect(page.getByText(missing, { exact: false })).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });
test("record links retain keyboard and browser new-tab behavior with a real destination", async ({
  page,
  context,
}) => {
  await open(page);
  const link = logLink(page);
  await expect(link.locator("button,input,select,a")).toHaveCount(0);
  await link.focus();
  await link.press("Enter");
  await expect(page.locator("[data-history-record=selected]")).toBeFocused();
  await page.goBack();
  const popupPromise = context.waitForEvent("page");
  await link.click({ modifiers: ["ControlOrMeta"] });
  const popup = await popupPromise;
  await expect(
    popup.getByRole("tab", { name: "Logs", exact: true })
  ).toHaveAttribute("data-state", "active");
  await expect(popup.locator("[data-history-record=selected]")).toBeFocused();
  await expect(page).toHaveURL(/\/history\?/);
  await popup.close();
});
const profiles = [
  { name: "phone-native", width: 390, height: 844, query: "" },
  { name: "phone-browser", width: 390, height: 844, query: "runtime=web" },
  { name: "tablet", width: 834, height: 1112, query: "" },
  { name: "desktop", width: 1280, height: 900, query: "runtime=web" },
  { name: "compact200", width: 320, height: 900, query: "text=200&long" },
  { name: "tablet200", width: 834, height: 1112, query: "text=200&long" },
  { name: "landscape", width: 844, height: 390, query: "" },
  { name: "dark", width: 390, height: 844, query: "theme=dark" },
  { name: "paper", width: 834, height: 1112, query: "palette=paper-library" },
];
async function fonts(page: Page) {
  expect(
    await page.evaluate(async () => {
      const names = ["Inter", "Merriweather", "Playfair Display"];
      await Promise.all(
        names.map((name) => document.fonts.load(`16px "${name}"`))
      );
      await document.fonts.ready;
      return names.every((name) =>
        [...document.fonts].some(
          (font) =>
            font.family.replace(/["']/g, "") === name &&
            font.status === "loaded"
        )
      );
    })
  ).toBe(true);
}
async function usable(action: import("@playwright/test").Locator) {
  await action.scrollIntoViewIfNeeded();
  await expect(action).toBeInViewport({ ratio: 1 });
  const rect = await action.evaluate((node) => {
    const r = node.getBoundingClientRect();
    return {
      width: r.width,
      height: r.height,
      clear: [0.15, 0.5, 0.85].every((x) =>
        [0.15, 0.5, 0.85].every((y) =>
          node.contains(
            document.elementFromPoint(r.x + r.width * x, r.y + r.height * y)
          )
        )
      ),
    };
  });
  expect(rect.width).toBeGreaterThanOrEqual(43.999);
  expect(rect.height).toBeGreaterThanOrEqual(43.999);
  expect(rect.clear).toBe(true);
}
async function readableTimeline(page: Page) {
  // Font readiness is not theme readiness. The existing universal color
  // transition can start on a newly mounted ancestor on the next frame.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      )
  );
  const colors = () =>
    page
      .locator("ol")
      .first()
      .evaluate((list) => {
        const expected = getComputedStyle(document.body).color;
        const nodes = [...list.querySelectorAll<HTMLElement>("h4,p,span")];
        const rgb = (color: string) =>
          color
            .match(/[\d.]+/g)!
            .slice(0, 3)
            .map(Number);
        const luminance = (color: string) =>
          rgb(color)
            .map((v) => {
              const s = v / 255;
              return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
            })
            .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
        const rows = nodes.map((node) => {
          const color = getComputedStyle(node).color;
          let ancestor: HTMLElement | null = node;
          let background = "rgba(0, 0, 0, 0)";
          while (ancestor) {
            background = getComputedStyle(ancestor).backgroundColor;
            if (!background.startsWith("rgba") || !background.endsWith(", 0)"))
              break;
            ancestor = ancestor.parentElement;
          }
          const a = luminance(color),
            b = luminance(background);
          return {
            color,
            contrast: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05),
          };
        });
        return {
          settled:
            rows.length > 0 && rows.every((row) => row.color === expected),
          rows,
        };
      });
  await expect.poll(async () => (await colors()).settled).toBe(true);
  expect((await colors()).rows.every((row) => row.contrast >= 4.5)).toBe(true);
}
for (const tab of ["logs", "journals"])
  for (const profile of profiles)
    test(`composition ${tab} ${profile.name}`, async ({ page }, info) => {
      await open(
        page,
        `${profile.query}&tab=${tab}`,
        profile.width,
        profile.height
      );
      await fonts(page);
      await readableTimeline(page);
      await expect(page.locator("[data-shell-navigation]")).toHaveAttribute(
        "data-shell-navigation",
        profile.width >= 1024
          ? "sidebar"
          : profile.query.includes("runtime=web")
          ? "menu"
          : "tabs"
      );
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth
        )
      ).toBe(true);
      await info.attach("timeline", {
        body: await page.screenshot(),
        contentType: "image/png",
      });
      const summary = page.locator("summary").filter({ hasText: "Filters" });
      await usable(summary);
      await summary.click();
      await usable(
        page.getByRole("button", { name: "Refresh history", exact: true })
      );
      const type = page.getByRole("combobox", { name: "Entry type" });
      await usable(type);
      await info.attach("filters", {
        body: await page.screenshot(),
        contentType: "image/png",
      });
      const link = page.locator(
        `a[href*="record=history-${tab === "logs" ? "log" : "journal"}-0"]`
      );
      await expect(link.locator("button,input,select,a")).toHaveCount(0);
      await link.focus();
      await link.press("Enter");
      await expect(
        page.locator("[data-history-record=selected]")
      ).toBeFocused();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth
        )
      ).toBe(true);
      if (tab === "journals") {
        const target = page.locator("[data-history-record=selected]");
        expect(
          await target
            .getByText(
              "The story becomes a conversation about trust, distance, and the things a reader brings back to ordinary life.",
              { exact: true }
            )
            .evaluate(
              (node) =>
                node.getBoundingClientRect().width /
                node.closest("[data-history-record]")!.getBoundingClientRect()
                  .width
            )
        ).toBeGreaterThan(0.65);
        await target
          .locator("summary")
          .filter({ hasText: "Entry actions" })
          .click();
        await usable(
          target.getByRole("button", {
            name: "Edit journal entry",
            exact: true,
          })
        );
        await usable(
          target.getByRole("button", {
            name: "Delete journal entry",
            exact: true,
          })
        );
      }
      await info.attach("record", {
        body: await page.screenshot(),
        contentType: "image/png",
      });
    });

for (const width of [390, 834, 1280])
  test(`baseline history ${width}`, async ({ page }, info) => {
    test.skip(
      !process.env.F13C_RUN?.startsWith("baseline"),
      "Historical baseline"
    );
    await page.setViewportSize({ width, height: width === 834 ? 1112 : 900 });
    await page.goto("/history?populated&runtime=ios");
    await expect(page.locator("html")).toHaveAttribute(
      "data-fixture-ready",
      "true"
    );
    await expect(
      page
        .getByRole("link", {
          name: /Open The Left Hand of Darkness, progress log/,
        })
        .first()
    ).toBeVisible();
    await page.evaluate(async () => {
      await Promise.all(
        ["Inter", "Merriweather", "Playfair Display"].map((n) =>
          document.fonts.load(`16px "${n}"`)
        )
      );
      await document.fonts.ready;
    });
    await info.attach("logs", {
      body: await page.screenshot(),
      contentType: "image/png",
    });
    await page.getByRole("tab", { name: /Journal Entries/ }).click();
    await expect(
      page.getByRole("link", { name: /What we carry through winter/ })
    ).toBeVisible();
    await info.attach("journals", {
      body: await page.screenshot(),
      contentType: "image/png",
    });
  });
