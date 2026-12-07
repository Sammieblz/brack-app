import { expect, test, type Page } from "@playwright/test";
import type {} from "../fixtures/acquisition-scanner/main";
const errors = new WeakMap<Page, string[]>();
test.beforeEach(({ page }) => {
  const list: string[] = [];
  errors.set(page, list);
  page.on("pageerror", (error) => list.push(error.message));
});
test.afterEach(({ page }) => expect(errors.get(page)).toEqual([]));
test("a chosen cover is processed and its uncertain text is editable before actual catalog search", async ({
  page,
}) => {
  await open(page);
  await page
    .getByRole("button", { name: "Take cover photo", exact: true })
    .click();
  const title = page.getByRole("textbox", { name: "Title", exact: true });
  await expect(title).toHaveValue("THE LEFT HAND OF DARKNESS");
  await expect(
    page.getByRole("textbox", { name: "Author Optional" })
  ).toHaveValue("Ursula K. Le Guin");
  await title.fill("A corrected cover title");
  await page.getByRole("button", { name: "Search for an edition" }).click();
  await expect(
    page.getByRole("textbox", {
      name: "Search books by title, author, or ISBN",
      exact: true,
    })
  ).toHaveValue("A corrected cover title Ursula K Le Guin");
  expect(await page.evaluate(() => window.cover.snapshot().terminations)).toBe(
    1
  );
});
async function open(
  page: Page,
  width = 390,
  query = "runtime=ios",
  height = width === 390 ? 844 : 1112
) {
  await page.setViewportSize({ width, height });
  await page.goto(`/scan-cover?${query}`);
  await expect(page.locator("html")).toHaveAttribute(
    "data-fixture-ready",
    "true"
  );
}
for (const width of [390, 834])
  test(`baseline cover ${width}`, async ({ page }, info) => {
    test.skip(
      !process.env.F12C2_RUN?.startsWith("baseline"),
      "Historical baseline"
    );
    await open(page, width);
    await page.evaluate(async () => {
      await Promise.all(
        ["Inter", "Merriweather", "Playfair Display"].map((face) =>
          document.fonts.load(`16px "${face}"`)
        )
      );
      await document.fonts.ready;
    });
    await info.attach("baseline-cover", {
      body: await page.screenshot(),
      contentType: "image/png",
    });
  });

const title = (page: Page) =>
  page.getByRole("textbox", { name: "Title", exact: true });
const author = (page: Page) =>
  page.getByRole("textbox", { name: "Author Optional", exact: true });
const snapshot = (page: Page) => page.evaluate(() => window.cover.snapshot());
const choose = (page: Page) =>
  page.getByRole("button", { name: /^(Take|Choose) cover photo$/ });
async function read(page: Page) {
  await choose(page).click();
  await expect(title(page)).toHaveValue("THE LEFT HAND OF DARKNESS");
}
async function another(page: Page) {
  await page
    .getByRole("button", { name: /^(Take|Choose) another cover photo$/ })
    .click();
  await page
    .getByRole("dialog", { name: "Read another cover?" })
    .getByRole("button", { name: /^(Take|Choose) photo$/ })
    .click();
}
const stored = (page: Page, owner = "shell-reader") =>
  page.evaluate(
    (owner) => localStorage.getItem(`brack:cover-review:v1:${owner}`),
    owner
  );
for (const profile of [
  { name: "phone", width: 390, height: 844, query: "runtime=ios" },
  { name: "tablet", width: 834, height: 1112, query: "runtime=ios" },
  { name: "desktop", width: 1440, height: 1000, query: "runtime=web" },
  {
    name: "compact200",
    width: 320,
    height: 900,
    query: "runtime=ios&text=200",
  },
  { name: "landscape", width: 844, height: 390, query: "runtime=ios" },
  { name: "dark", width: 834, height: 1112, query: "runtime=ios&theme=dark" },
  {
    name: "paper",
    width: 390,
    height: 844,
    query: "runtime=ios&palette=paper-library",
  },
])
  test(`cover composition ${profile.name}`, async ({ page }, info) => {
    await open(page, profile.width, profile.query, profile.height);
    await page.evaluate(async () => {
      await Promise.all(
        ["Inter", "Merriweather", "Playfair Display"].map((face) =>
          document.fonts.load(`16px "${face}"`)
        )
      );
      await document.fonts.ready;
    });
    await info.attach("idle", {
      body: await page.screenshot(),
      contentType: "image/png",
    });
    expect((await snapshot(page)).photos).toBe(0);
    await read(page);
    await title(page).fill("A long cover title for a quiet reading day");
    await author(page).fill("A. Reader");
    for (const name of [
      "Search for an edition",
      "Enter book manually",
      "Clear cover review",
    ]) {
      const action = page.getByRole("button", { name, exact: true });
      await action.scrollIntoViewIfNeeded();
      await expect(action).toBeInViewport({ ratio: 1 });
      const rect = (await action.boundingBox())!;
      expect(rect.width + 0.001).toBeGreaterThanOrEqual(44);
      expect(rect.height + 0.001).toBeGreaterThanOrEqual(44);
      expect(
        await action.evaluate((node) => {
          const r = node.getBoundingClientRect();
          return [0.15, 0.5, 0.85].every((x) =>
            [0.15, 0.5, 0.85].every((y) =>
              node.contains(
                document.elementFromPoint(r.x + r.width * x, r.y + r.height * y)
              )
            )
          );
        })
      ).toBe(true);
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1
      )
    ).toBe(true);
    await page
      .getByRole("button", { name: "Search for an edition" })
      .scrollIntoViewIfNeeded();
    await info.attach("review-actions", {
      body: await page.screenshot(),
      contentType: "image/png",
    });
  });
test("browser source chooses a photo and does not ask for a live camera", async ({
  page,
}) => {
  await open(page, 390, "runtime=web");
  await read(page);
  expect((await snapshot(page)).sources).toEqual(["PHOTOS"]);
});
test("photo window closure is device-owned and app Back cannot abandon the outstanding request", async ({
  page,
}) => {
  await open(page);
  await page.evaluate(() => window.cover.configure("defer"));
  await choose(page).click();
  await expect.poll(async () => (await snapshot(page)).photos).toBe(1);
  await expect(
    page.getByText(
      "Use the photo window’s Cancel or Back control to return. Your current text stays here."
    )
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Stop recognition" })
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Go back", exact: true }).click();
  await expect(page).toHaveURL(/\/scan-cover/);
  await page.evaluate(() => window.cover.finishPhoto());
  await expect(title(page)).toHaveValue("THE LEFT HAND OF DARKNESS");
});
test("replacement cancellation preserves edited text and does not open another photo window", async ({
  page,
}) => {
  await open(page);
  await read(page);
  await title(page).fill("Keep these edits");
  await page.getByRole("button", { name: "Take another cover photo" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Keep text", exact: true })
    .click();
  expect((await snapshot(page)).photos).toBe(1);
  await page.evaluate(() => window.cover.configure("cancel"));
  await another(page);
  await expect(title(page)).toHaveValue("Keep these edits");
  await expect(page.getByRole("alert")).toHaveCount(0);
  expect(await stored(page)).toContain("Keep these edits");
});
for (const scenario of [
  {
    name: "permission denial",
    photo: "deny",
    engine: "resolve",
    read: "resolve",
    message: "Photo access was denied",
  },
  {
    name: "missing photo",
    photo: "empty",
    engine: "resolve",
    read: "resolve",
    message: "No photo was returned",
  },
  {
    name: "reader setup error",
    photo: "resolve",
    engine: "error",
    read: "resolve",
    message: "Recognition engine unavailable",
  },
  {
    name: "recognition error",
    photo: "resolve",
    engine: "resolve",
    read: "error",
    message: "Recognition failed",
  },
  {
    name: "no usable text",
    photo: "resolve",
    engine: "resolve",
    read: "empty",
    message: "No usable title was recognized",
  },
] as const)
  test(`${scenario.name} stays local and keeps manual recovery`, async ({
    page,
  }) => {
    await open(page);
    await page.evaluate(
      (value) => window.cover.configure(value.photo, value.engine, value.read),
      scenario
    );
    await choose(page).click();
    await expect(page.getByRole("alert")).toContainText(scenario.message);
    await expect(choose(page)).toBeEnabled();
    await page.getByRole("button", { name: "Enter book manually" }).click();
    await expect(title(page)).toHaveValue("");
    await expect(
      page.getByRole("tab", { name: "Manual", exact: true })
    ).toHaveAttribute("data-state", "active");
  });
test("stopping reader setup disposes a late worker without showing recognized text", async ({
  page,
}) => {
  await open(page);
  await page.evaluate(() => window.cover.configure("resolve", "defer"));
  await choose(page).click();
  await expect.poll(async () => (await snapshot(page)).workers).toBe(1);
  await page.getByRole("button", { name: "Stop recognition" }).click();
  await page.evaluate(() => window.cover.finishWorker());
  await expect.poll(async () => (await snapshot(page)).terminations).toBe(1);
  await expect(title(page)).toHaveCount(0);
  expect((await snapshot(page)).recognitions).toBe(0);
  await expect(choose(page)).toBeEnabled();
});
test("stopping active recognition ends progress and ignores its late result", async ({
  page,
}) => {
  await open(page);
  await page.evaluate(() =>
    window.cover.configure("resolve", "resolve", "defer")
  );
  await choose(page).click();
  await expect.poll(async () => (await snapshot(page)).recognitions).toBe(1);
  await page.evaluate(() => window.cover.progress(0.42));
  await expect(
    page.getByRole("progressbar", { name: "Text recognition" })
  ).toHaveAttribute("value", "42");
  await page.getByRole("button", { name: "Stop recognition" }).click();
  await page.evaluate(() => window.cover.progress(0.98));
  await page.evaluate(() => window.cover.finishRead());
  await expect(page.getByRole("progressbar")).toHaveCount(0);
  await expect(title(page)).toHaveCount(0);
  expect((await snapshot(page)).terminations).toBe(1);
});
test("edited review survives caret reflow reload and leaving the route without reopening a photo window", async ({
  page,
}) => {
  await open(page);
  await read(page);
  await title(page).fill("A retained cover review");
  await title(page).evaluate((node: HTMLInputElement) =>
    node.setSelectionRange(2, 7)
  );
  const node = await title(page).elementHandle();
  for (const size of [
    { width: 834, height: 1112 },
    { width: 1440, height: 1000 },
    { width: 390, height: 430 },
  ]) {
    await page.setViewportSize(size);
    await expect(title(page)).toBeFocused();
    expect(
      await title(page).evaluate((field, previous) => field === previous, node)
    ).toBe(true);
    expect(
      await title(page).evaluate((field: HTMLInputElement) => [
        field.selectionStart,
        field.selectionEnd,
      ])
    ).toEqual([2, 7]);
  }
  await page.reload();
  await expect(title(page)).toHaveValue("A retained cover review");
  expect((await snapshot(page)).photos).toBe(0);
  await page.goto("/my-books");
  await page.goto("/scan-cover");
  await expect(title(page)).toHaveValue("A retained cover review");
  expect((await snapshot(page)).photos).toBe(0);
});
test("loading and account changes mask cover edits and restore only their returning reader", async ({
  page,
}) => {
  await open(page);
  await read(page);
  await title(page).fill("Private reader cover");
  await page.evaluate(() => window.catalog.setAccount("other-reader", true));
  await expect(page.getByText("Loading your cover review...")).toBeVisible();
  await expect(title(page)).toHaveCount(0);
  await page.evaluate(() => window.catalog.setAccount("other-reader"));
  await expect(choose(page)).toBeVisible();
  await expect(title(page)).toHaveCount(0);
  await page.evaluate(() => window.catalog.setAccount("shell-reader"));
  await expect(title(page)).toHaveValue("Private reader cover");
});
test("old reader recognition cannot populate the next reader and its worker is terminated", async ({
  page,
}) => {
  await open(page);
  await page.evaluate(() =>
    window.cover.configure("resolve", "resolve", "defer")
  );
  await choose(page).click();
  await expect.poll(async () => (await snapshot(page)).recognitions).toBe(1);
  await page.evaluate(() => window.catalog.setAccount("other-reader"));
  await page.evaluate(() => window.cover.finishRead());
  await expect(choose(page)).toBeVisible();
  await expect(title(page)).toHaveCount(0);
  expect((await snapshot(page)).terminations).toBe(1);
  expect(await stored(page, "other-reader")).toBeNull();
});
test("clear is explicit and canceled clear keeps saved review text", async ({
  page,
}) => {
  await open(page);
  await read(page);
  await page.getByRole("button", { name: "Clear cover review" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Keep text", exact: true })
    .click();
  await expect(title(page)).toHaveValue("THE LEFT HAND OF DARKNESS");
  await page.getByRole("button", { name: "Clear cover review" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Clear text", exact: true })
    .click();
  await expect(title(page)).toHaveCount(0);
  expect(await stored(page)).toBeNull();
});
test("denied storage is visible while recognized edits remain usable", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key.startsWith("brack:cover-review:"))
        throw new Error("Denied cover storage");
      return original.call(this, key, value);
    };
  });
  await open(page);
  await read(page);
  await title(page).fill("Keep this page open");
  await expect(
    page.getByText(/These cover edits could not be kept/)
  ).toBeVisible();
  await expect(title(page)).toHaveValue("Keep this page open");
});
test("unreadable saved cover text remains intact until deliberate clear", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("brack:cover-review:v1:shell-reader", "{broken")
  );
  await open(page);
  await read(page);
  await expect(
    page.getByText(/The saved cover text could not be read/)
  ).toBeVisible();
  expect(await stored(page)).toBe("{broken");
  await page.getByRole("button", { name: "Clear cover review" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Clear text", exact: true })
    .click();
  expect(await stored(page)).toBeNull();
});
test("a missing title has a named focused error and never opens an empty search", async ({
  page,
}) => {
  await open(page);
  await read(page);
  await title(page).fill("");
  await page.getByRole("button", { name: "Search for an edition" }).click();
  await expect(title(page)).toBeFocused();
  await expect(title(page)).toHaveAttribute("aria-invalid", "true");
  await expect(title(page)).toHaveAccessibleDescription(
    "Enter a title to search."
  );
  expect(
    await page.evaluate(() => window.catalog.snapshot().calls)
  ).toHaveLength(0);
});
test("manual handoff is unverified owner-scoped text and requires a choice before replacing an existing draft", async ({
  page,
}) => {
  await page.goto("/add-book?method=manual");
  await title(page).fill("Keep existing manual draft");
  await page.goto("/scan-cover?runtime=ios");
  await expect(choose(page)).toBeVisible();
  await read(page);
  await page.getByRole("button", { name: "Enter book manually" }).click();
  await expect(title(page)).toHaveValue("Keep existing manual draft");
  await page.getByRole("button", { name: "Use incoming details" }).click();
  const choice = page.getByRole("dialog", { name: "Use this cover text?" });
  await expect(choice).toContainText("unverified");
  await choice.getByRole("button", { name: "Keep my draft" }).click();
  await expect(title(page)).toHaveValue("Keep existing manual draft");
  await page.getByRole("button", { name: "Use incoming details" }).click();
  await choice.getByRole("button", { name: "Use cover text" }).click();
  await expect(title(page)).toHaveValue("THE LEFT HAND OF DARKNESS");
  await page.getByRole("button", { name: "Save Book", exact: true }).click();
  await expect(page).toHaveURL(/\/my-books$/);
  expect(
    (await page.evaluate(() => window.catalog.snapshot())).saved[0]
  ).toMatchObject({
    source_provider: null,
    source_id: null,
    user_id: "shell-reader",
  });
});
test("cover search opens Search and retains a pre-existing manual draft", async ({
  page,
}) => {
  await page.goto("/add-book?method=manual");
  await title(page).fill("Retain manual while searching");
  await page.goto("/scan-cover?runtime=ios");
  await expect(choose(page)).toBeVisible();
  await read(page);
  await page.getByRole("button", { name: "Search for an edition" }).click();
  await expect(
    page.getByRole("tab", { name: "Search", exact: true })
  ).toHaveAttribute("data-state", "active");
  await page.getByRole("tab", { name: "Manual", exact: true }).click();
  await expect(title(page)).toHaveValue("Retain manual while searching");
});
test("clearing the final manual field persists empty after reload instead of restoring old content", async ({
  page,
}) => {
  await page.goto("/add-book?method=manual");
  await title(page).fill("Old manual text");
  await title(page).fill("");
  await page.reload();
  await expect(title(page)).toHaveValue("");
});
test("keyboard search preserves corrected Unicode title and author", async ({
  page,
}) => {
  await open(page);
  await read(page);
  await title(page).fill("百年孤独");
  await author(page).fill("Gabriel García Márquez");
  await title(page).focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("textbox", {
      name: "Search books by title, author, or ISBN",
      exact: true,
    })
  ).toHaveValue("百年孤独 Gabriel García Márquez");
});
test("touch tablet can read a cover and search through actual controls", async ({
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
    await choose(page).tap();
    await expect(title(page)).toHaveValue("THE LEFT HAND OF DARKNESS");
    const search = page.getByRole("button", { name: "Search for an edition" });
    await search.scrollIntoViewIfNeeded();
    await info.attach("touch-review", {
      body: await page.screenshot(),
      contentType: "image/png",
    });
    await search.tap();
    await expect(
      page.getByRole("tab", { name: "Search", exact: true })
    ).toHaveAttribute("data-state", "active");
    expect(failures).toEqual([]);
  } finally {
    await context.close();
  }
});
