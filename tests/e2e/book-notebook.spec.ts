import { test, expect, type Page } from "@playwright/test";
import type {} from "../fixtures/notebook/main";
import type {} from "../fixtures/reading-session/main";
const baseline = process.env.F13D2_RUN?.startsWith("baseline");
const profiles = [
  { name: "phone-native", width: 390, height: 844, query: "runtime=ios" },
  { name: "phone-browser", width: 390, height: 844, query: "runtime=web" },
  { name: "tablet", width: 834, height: 1112, query: "runtime=ios" },
  { name: "desktop", width: 1280, height: 900, query: "runtime=web" },
  {
    name: "compact200",
    width: 320,
    height: 900,
    query: "runtime=ios&text=200",
  },
  {
    name: "tablet200",
    width: 834,
    height: 1112,
    query: "runtime=ios&text=200&long",
  },
  { name: "landscape", width: 844, height: 390, query: "runtime=ios" },
  { name: "dark", width: 390, height: 844, query: "runtime=ios&theme=dark" },
  {
    name: "paper",
    width: 834,
    height: 1112,
    query: "runtime=ios&palette=paper-library",
  },
];
async function openNotebook(page: Page, profile = profiles[0], extra = "") {
  await page.setViewportSize(profile);
  await page.goto(`/book/book-1?populated&${profile.query}${extra}`);
  await expect(page.locator("html")).toHaveAttribute(
    "data-fixture-ready",
    "true"
  );
  expect(
    await page.evaluate(async () => {
      const loaded = await Promise.all(
        ["Inter", "Merriweather", "Playfair Display"].map((name) =>
          document.fonts.load(`16px "${name}"`)
        )
      );
      await document.fonts.ready;
      return loaded.every((fonts) =>
        fonts.some((font) => font.status === "loaded")
      );
    })
  ).toBe(true);
  const journalTab = page.getByRole("tab", { name: "Journal", exact: true });
  if ((await journalTab.getAttribute("data-state")) !== "active")
    await journalTab.click();
  if (!extra.includes("emptyNotebook"))
    await expect(
      page.getByText("The quiet details", { exact: true })
    ).toBeVisible();
}
for (const profile of profiles)
  test(`baseline notebook ${profile.name}`, async ({ page }, info) => {
    test.skip(!baseline, "Historical source baseline");
    await openNotebook(page, profile);
    await info.attach("before", {
      body: await page.screenshot({ animations: "disabled" }),
      contentType: "image/png",
    });
  });
test("baseline delete commits without a review", async ({ page }) => {
  test.skip(!baseline, "Historical source baseline");
  await openNotebook(page);
  await page
    .getByRole("button", { name: "Delete journal entry", exact: true })
    .first()
    .click();
  await expect
    .poll(
      async () =>
        (
          await page.evaluate(() => window.notebook.snapshot())
        ).calls.filter((c) => c.operation === "delete").length
    )
    .toBe(1);
  await expect(
    page.getByRole("dialog", { name: "Delete journal entry?", exact: true })
  ).toHaveCount(0);
});
const pageErrors = new WeakMap<Page, string[]>();
test.beforeEach(({ page }) => {
  const errors: string[] = [];
  pageErrors.set(page, errors);
  page.on("pageerror", (error) => errors.push(error.message));
});
test.afterEach(({ page }) => expect(pageErrors.get(page)).toEqual([]));
const notebook = (page: Page) =>
  page.getByRole("region", { name: "Notebook", exact: true });
const row = (page: Page, id = "notebook-note") =>
  page.locator(`[data-journal-entry="${id}"]`);
const review = (page: Page) =>
  page.getByRole("dialog", { name: "Delete journal entry?", exact: true });
async function actions(page: Page, id = "notebook-note") {
  await row(page, id).locator("summary").click();
}
async function openReview(page: Page, id = "notebook-note") {
  await actions(page, id);
  await row(page, id)
    .getByRole("button", { name: "Delete journal entry", exact: true })
    .click();
  await expect(
    review(page).getByRole("button", { name: "Keep entry", exact: true })
  ).toBeFocused();
}
const deleteCalls = (page: Page) =>
  page.evaluate(
    () =>
      window.notebook.snapshot().calls.filter((c) => c.operation === "delete")
        .length
  );
async function tools(page: Page) {
  await notebook(page)
    .locator("summary")
    .filter({ hasText: "Search & filter" })
    .click();
}
for (const profile of profiles)
  test(`notebook reading and reachable actions ${profile.name}`, async ({
    page,
  }, info) => {
    test.skip(Boolean(baseline), "After implementation");
    await openNotebook(page, profile);
    await expect(notebook(page).getByRole("article")).toHaveCount(3);
    await expect(
      page.getByRole("searchbox", { name: "Search entries", exact: true })
    ).not.toBeVisible();
    await notebook(page)
      .getByRole("heading", { name: "Notebook", exact: true })
      .scrollIntoViewIfNeeded();
    await info.attach("notebook", {
      body: await page.screenshot({ animations: "disabled" }),
      contentType: "image/png",
    });
    const note = row(page),
      quote = row(page, "notebook-quote");
    expect(
      await note
        .locator(".notebook-writing")
        .evaluate((node) => getComputedStyle(node).fontFamily)
    ).toContain("Merriweather");
    await expect(note).toContainText("Return to the conversation on the ice.");
    if (["phone-native", "phone-browser", "dark"].includes(profile.name)) {
      const reading = await note
        .locator(".notebook-writing")
        .evaluate((node) => {
          const range = document.createRange();
          range.selectNodeContents(node);
          const line = range.getClientRects()[0];
          const footer = document
            .querySelector("[data-shell-footer]")
            ?.getBoundingClientRect();
          return {
            firstLineBottom: line?.bottom,
            footerTop: footer?.top ?? innerHeight,
          };
        });
      await info.attach("reading-aperture", {
        body: JSON.stringify(reading),
        contentType: "application/json",
      });
      expect(reading.firstLineBottom).toBeLessThanOrEqual(reading.footerTop);
    }
    await expect(note.getByRole("list", { name: "Entry tags" })).toContainText(
      "friendship"
    );
    await expect(note.getByText("Page 43", { exact: true })).toBeVisible();
    await actions(page);
    const edit = note.getByRole("button", {
      name: "Edit journal entry",
      exact: true,
    });
    const remove = note.getByRole("button", {
      name: "Delete journal entry",
      exact: true,
    });
    for (const control of [edit, remove]) {
      await control.scrollIntoViewIfNeeded();
      expect(
        await control.evaluate((node) => {
          const r = node.getBoundingClientRect();
          return (
            r.height >= 44 &&
            r.width >= 44 &&
            r.left >= 0 &&
            r.right <= innerWidth &&
            node.contains(
              document.elementFromPoint(
                r.left + r.width / 2,
                r.top + r.height / 2
              )
            )
          );
        })
      ).toBe(true);
    }
    await remove.click();
    const original = await review(page).elementHandle();
    await page.setViewportSize({
      width: profile.width < 600 ? 834 : 390,
      height: 900,
    });
    expect(
      await review(page).evaluate((node, before) => node === before, original)
    ).toBe(true);
    await expect(
      review(page).getByRole("button", { name: "Keep entry" })
    ).toBeFocused();
    await review(page).getByRole("button", { name: "Keep entry" }).click();
    await expect(remove).toBeFocused();
    await page.setViewportSize(profile);
    await quote.scrollIntoViewIfNeeded();
    const appearance = await quote
      .locator(".notebook-writing")
      .evaluate((node) => ({
        link: getComputedStyle(node.querySelector("a")!).textDecorationLine,
        bullet: getComputedStyle(node.querySelector("ul")!).listStyleType,
        quoteBorder: getComputedStyle(node.querySelector("blockquote")!)
          .borderInlineStartWidth,
      }));
    expect(appearance.link).toContain("underline");
    expect(appearance.bullet).toBe("disc");
    expect(parseFloat(appearance.quoteBorder)).toBeGreaterThan(0);
    const photo = quote.getByRole("img");
    await photo.scrollIntoViewIfNeeded();
    await expect
      .poll(() =>
        photo.evaluate((node) => (node as HTMLImageElement).naturalWidth)
      )
      .toBe(600);
    expect(
      await photo.evaluate((node) => getComputedStyle(node).objectFit)
    ).toBe("contain");
    const bounds = await notebook(page).evaluate((node) =>
      [
        ...node.querySelectorAll<HTMLElement>(
          "article,.notebook-writing,.notebook-entry-context"
        ),
      ].map((n) => ({
        tag: n.className,
        width: n.clientWidth,
        scroll: n.scrollWidth,
        left: n.getBoundingClientRect().left,
        right: n.getBoundingClientRect().right,
      }))
    );
    for (const box of bounds) {
      expect(box.scroll).toBeLessThanOrEqual(box.width + 1);
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(profile.width);
    }
    await info.attach("content-geometry", {
      body: JSON.stringify({ appearance, bounds }),
      contentType: "application/json",
    });
    await info.attach("passage", {
      body: await page.screenshot({ animations: "disabled" }),
      contentType: "image/png",
    });
    expect(await deleteCalls(page)).toBe(0);
  });

test("search type and no-results recovery preserve the input and filtered task through reflow", async ({
  page,
}) => {
  test.skip(Boolean(baseline), "After implementation");
  await openNotebook(page);
  await tools(page);
  const search = notebook(page).getByRole("searchbox", {
    name: "Search entries",
    exact: true,
  });
  const original = await search.elementHandle();
  await notebook(page).getByLabel("Entry type filter").selectOption("quote");
  await search.fill("journey");
  await expect(notebook(page).getByRole("article")).toHaveCount(1);
  await page.setViewportSize({ width: 834, height: 1112 });
  expect(
    await search.evaluate((node, before) => node === before, original)
  ).toBe(true);
  await expect(search).toHaveValue("journey");
  await search.fill("not in this notebook");
  await expect(
    notebook(page).getByRole("heading", { name: "No matching journal entries" })
  ).toBeVisible();
  await notebook(page)
    .getByRole("button", { name: "Clear search and filters", exact: true })
    .click();
  await expect(notebook(page).getByRole("article")).toHaveCount(3);
  await search.fill("friendship");
  await expect(notebook(page).getByRole("article")).toHaveCount(1);
});

test("deletion review cancel Escape pending duplicate failure retry and adjacent focus", async ({
  page,
}, info) => {
  test.skip(Boolean(baseline), "After implementation");
  await openNotebook(page, profiles[4]);
  await openReview(page);
  expect(await deleteCalls(page)).toBe(0);
  await page.keyboard.press("Escape");
  await expect(review(page)).toHaveCount(0);
  const remove = row(page).getByRole("button", {
    name: "Delete journal entry",
    exact: true,
  });
  await expect(remove).toBeFocused();
  await remove.press("Enter");
  await page.evaluate(() => window.notebook.configure("delete", "defer"));
  await review(page)
    .getByRole("button", { name: "Delete entry", exact: true })
    .click();
  await expect.poll(() => deleteCalls(page)).toBe(1);
  await expect(
    review(page).getByRole("button", { name: "Deleting…", exact: true })
  ).toBeDisabled();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await expect(review(page)).toBeVisible();
  expect(await deleteCalls(page)).toBe(1);
  await page.evaluate(() => window.notebook.settle("delete", false));
  await expect(review(page).getByRole("alert")).toContainText(
    "Deletion could not be confirmed"
  );
  await expect(row(page)).toHaveCount(1);
  await info.attach("rejected-review", {
    body: await page.screenshot({ animations: "disabled" }),
    contentType: "image/png",
  });
  await page.evaluate(() => window.notebook.configure("delete", "resolve"));
  await review(page)
    .getByRole("button", { name: "Try deletion again", exact: true })
    .click();
  await expect(review(page)).toHaveCount(0);
  await expect(row(page)).toHaveCount(0);
  await expect(row(page, "notebook-quote")).toBeFocused();
  await expect(
    notebook(page)
      .getByRole("status")
      .filter({ hasText: "Entry deleted on this device" })
  ).toBeVisible();
  expect(await deleteCalls(page)).toBe(2);
});

test("confirmed deletion stays confirmed when the follow-up read fails", async ({
  page,
}) => {
  test.skip(Boolean(baseline), "After implementation");
  await openNotebook(page);
  await openReview(page);
  await page.evaluate(() => window.notebook.configure("delete", "defer"));
  await review(page)
    .getByRole("button", { name: "Delete entry", exact: true })
    .click();
  await expect.poll(() => deleteCalls(page)).toBe(1);
  await page.evaluate(() => {
    window.notebook.configure("read", "reject");
    window.notebook.settle("delete");
  });
  await expect(review(page)).toHaveCount(0);
  await expect(row(page)).toHaveCount(0);
  await expect(row(page, "notebook-quote")).toBeFocused();
  await expect(notebook(page).getByRole("alert")).toContainText(
    "Showing available entries"
  );
  await page.evaluate(() => window.notebook.configure("read", "resolve"));
  await notebook(page)
    .getByRole("button", { name: "Try again", exact: true })
    .click();
  await expect(notebook(page).getByRole("alert")).toHaveCount(0);
  await expect(row(page)).toHaveCount(0);
  expect(await deleteCalls(page)).toBe(1);
});

for (const mode of ["commit-reject", "existing-tombstone"] as const)
  test(`deletion recognizes ${mode} without a second write`, async ({
    page,
  }) => {
    test.skip(Boolean(baseline), "After implementation");
    await openNotebook(page);
    await openReview(page);
    if (mode === "commit-reject")
      await page.evaluate(() =>
        window.notebook.configure("delete", "commit-reject")
      );
    else
      await page.evaluate(() =>
        window.notebook.change(
          "notebook-note",
          { deleted_at: "2026-12-10T15:00:00Z" },
          { status: "deleted" }
        )
      );
    await review(page)
      .getByRole("button", { name: "Delete entry", exact: true })
      .click();
    await expect(review(page)).toHaveCount(0);
    await expect(row(page)).toHaveCount(0);
    expect(await deleteCalls(page)).toBe(mode === "commit-reject" ? 1 : 0);
  });
for (const patch of ["version", "reader", "book"] as const)
  test(`deletion refuses a changed ${patch} at the real adapter`, async ({
    page,
  }) => {
    test.skip(Boolean(baseline), "After implementation");
    await openNotebook(page);
    await openReview(page);
    await page.evaluate(
      (kind) =>
        window.notebook.change(
          "notebook-note",
          kind === "version"
            ? { updated_at: "2026-12-10T16:00:00Z" }
            : kind === "reader"
            ? { user_id: "other-reader" }
            : { book_id: "other-book" }
        ),
      patch
    );
    await review(page)
      .getByRole("button", { name: "Delete entry", exact: true })
      .click();
    await expect(review(page).getByRole("alert")).toContainText(
      patch === "version" ? "entry changed" : "unavailable"
    );
    expect(await deleteCalls(page)).toBe(0);
    await review(page)
      .getByRole("button", { name: "Keep entry", exact: true })
      .click();
  });
for (const destination of ["account", "route"] as const)
  test(`pending canonical read cannot delete after ${destination} replacement`, async ({
    page,
  }) => {
    test.skip(Boolean(baseline), "After implementation");
    await openNotebook(page);
    await openReview(page);
    await page.evaluate(() => window.notebook.configure("read", "defer"));
    await review(page)
      .getByRole("button", { name: "Delete entry", exact: true })
      .click();
    await expect
      .poll(() => page.evaluate(() => window.notebook.snapshot().pending))
      .toContain("read");
    await page.evaluate((kind) => {
      window.notebook.configure("read", "resolve");
      if (kind === "account") window.libraryTasks!.setAccount("other-reader");
      else window.libraryTasks!.navigate("/my-books");
    }, destination);
    await expect(review(page)).toHaveCount(0);
    await page.evaluate(() => window.notebook.settle("read"));
    await expect
      .poll(() =>
        page.evaluate(() => window.notebook.snapshot().pending.length)
      )
      .toBe(0);
    expect(await deleteCalls(page)).toBe(0);
  });

test("true empty initial error retained refresh error and failed photo stay distinct", async ({
  page,
}) => {
  test.skip(Boolean(baseline), "After implementation");
  await openNotebook(page, profiles[0], "&badPhoto");
  const quote = row(page, "notebook-quote");
  await quote.scrollIntoViewIfNeeded();
  await expect(quote.getByText(/Photo preview unavailable/)).toBeVisible();
  await expect(
    quote.getByText("A passage worth keeping.", { exact: true })
  ).toBeVisible();
  await tools(page);
  await page.evaluate(() => window.notebook.configure("remote", "reject"));
  await notebook(page)
    .getByRole("button", { name: "Refresh notebook", exact: true })
    .click();
  await expect(notebook(page).getByRole("alert")).toContainText(
    "Showing available entries"
  );
  await expect(notebook(page).getByRole("article")).toHaveCount(3);
  await openNotebook(page, profiles[0], "&emptyNotebook");
  await expect(
    notebook(page).getByRole("heading", { name: "No journal entries yet" })
  ).toBeVisible();
  await expect(
    notebook(page).getByRole("button", { name: "Add Your First Entry" })
  ).toBeVisible();
  await openNotebook(page, profiles[0], "&emptyNotebook&readReject");
  await expect(notebook(page).getByRole("alert")).toContainText(
    "could not be loaded"
  );
  await expect(
    notebook(page).getByRole("heading", { name: "No journal entries yet" })
  ).toHaveCount(0);
});

test("actual notebook create and edit preserve the same writing task and return focus", async ({
  page,
}) => {
  test.skip(Boolean(baseline), "After implementation");
  await openNotebook(page);
  await actions(page);
  const edit = row(page).getByRole("button", {
    name: "Edit journal entry",
    exact: true,
  });
  await edit.click();
  let dialog = page.getByRole("dialog", {
    name: "Edit Journal Entry",
    exact: true,
  });
  const writing = dialog.locator('[role="textbox"][aria-multiline="true"]');
  await expect(writing).toBeFocused();
  await writing.fill("A revised notebook thought.");
  const original = await writing.elementHandle();
  await page.setViewportSize({ width: 834, height: 1112 });
  expect(
    await writing.evaluate((node, before) => node === before, original)
  ).toBe(true);
  await dialog
    .getByRole("button", { name: "Update Entry", exact: true })
    .click();
  await expect(dialog).toHaveCount(0);
  await expect(edit).toBeFocused();
  await expect(row(page)).toContainText("A revised notebook thought.");
  await notebook(page)
    .getByRole("button", { name: "Add Entry", exact: true })
    .click();
  dialog = page.getByRole("dialog", { name: "Add Journal Entry", exact: true });
  await dialog
    .locator('[role="textbox"][aria-multiline="true"]')
    .fill("A new notebook note.");
  await dialog.getByRole("button", { name: "Add Entry", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(notebook(page).getByRole("article")).toHaveCount(4);
  await expect(
    notebook(page).getByRole("button", { name: "Add Entry", exact: true })
  ).toBeFocused();
});
test("deleting the final visible entry returns focus to Add Entry", async ({
  page,
}) => {
  test.skip(Boolean(baseline), "After implementation");
  await openNotebook(page);
  for (const id of ["notebook-note", "notebook-quote", "notebook-reflection"]) {
    await openReview(page, id);
    await review(page)
      .getByRole("button", { name: "Delete entry", exact: true })
      .click();
    await expect(row(page, id)).toHaveCount(0);
    await expect(review(page)).toHaveCount(0);
  }
  await expect(
    notebook(page).getByRole("heading", { name: "No journal entries yet" })
  ).toBeVisible();
  await expect(
    notebook(page).getByRole("button", { name: "Add Entry", exact: true })
  ).toBeFocused();
  expect(await deleteCalls(page)).toBe(3);
});
test("touch notebook actions review and confirmed deletion remain operable", async ({
  browser,
  browserName,
}, info) => {
  test.skip(
    Boolean(baseline) || browserName === "firefox",
    "Historical baseline / Firefox lacks touch emulation"
  );
  const context = await browser.newContext({
    baseURL: "http://127.0.0.1:8116",
    hasTouch: true,
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
    serviceWorkers: "block",
  });
  try {
    const page = await context.newPage(),
      errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await openNotebook(page);
    await row(page).locator("summary").tap();
    const remove = row(page).getByRole("button", {
      name: "Delete journal entry",
      exact: true,
    });
    await page.evaluate(() => {
      const events: unknown[] = [];
      Object.assign(window, { notebookTouchEvents: events });
      for (const name of [
        "touchstart",
        "touchend",
        "pointerdown",
        "pointerup",
        "click",
        "focusin",
      ])
        document.addEventListener(
          name,
          (event) => {
            const target = event.target as HTMLElement;
            const button = document.querySelector(
              '[aria-label="Delete journal entry"]'
            )!;
            events.push({
              event: name,
              target: target.tagName,
              text: target.textContent?.slice(0, 80),
              focus: document.activeElement?.getAttribute("role"),
              button: button.getBoundingClientRect().toJSON(),
              scroll: button.closest("main")?.scrollTop,
            });
          },
          true
        );
    });
    await remove.tap();
    await info.attach("touch-events", {
      body: JSON.stringify(
        await page.evaluate(
          () =>
            (window as unknown as { notebookTouchEvents: unknown[] })
              .notebookTouchEvents
        )
      ),
      contentType: "application/json",
    });
    await expect(
      review(page).getByRole("button", { name: "Keep entry", exact: true })
    ).toBeFocused();
    await review(page)
      .getByRole("button", { name: "Keep entry", exact: true })
      .tap();
    await expect(remove).toBeFocused();
    await remove.tap();
    await review(page)
      .getByRole("button", { name: "Delete entry", exact: true })
      .tap();
    await expect(row(page)).toHaveCount(0);
    await expect(row(page, "notebook-quote")).toBeFocused();
    await row(page, "notebook-quote").locator("summary").tap();
    await row(page, "notebook-quote")
      .getByRole("button", { name: "Delete journal entry", exact: true })
      .tap();
    await expect(
      review(page).getByRole("button", { name: "Keep entry", exact: true })
    ).toBeFocused();
    await expect(row(page, "notebook-quote")).not.toHaveAttribute(
      "tabindex",
      "-1"
    );
    await review(page)
      .getByRole("button", { name: "Delete entry", exact: true })
      .tap();
    await expect(row(page, "notebook-quote")).toHaveCount(0);
    await expect(row(page, "notebook-reflection")).toBeFocused();
    expect(await deleteCalls(page)).toBe(2);
    expect(errors).toEqual([]);
  } finally {
    await context.close();
  }
});
test("selected notebook deletion preserves adjacent focus without a stale missing-record hint", async ({
  page,
}) => {
  test.skip(Boolean(baseline), "After implementation");
  await openNotebook(page, profiles[0], "&tab=journal&record=notebook-note");
  await expect(page.locator("[data-history-record=selected]")).toBeFocused();
  await openReview(page);
  await review(page)
    .getByRole("button", { name: "Delete entry", exact: true })
    .click();
  await expect(review(page)).toHaveCount(0);
  await expect(row(page)).toHaveCount(0);
  await expect(row(page, "notebook-quote")).toBeFocused();
  await expect(
    notebook(page).getByText("This entry is not in the loaded records.", {
      exact: false,
    })
  ).toHaveCount(0);
  await expect(
    notebook(page)
      .getByRole("status")
      .filter({ hasText: "Entry deleted on this device" })
  ).toBeVisible();
  expect(await deleteCalls(page)).toBe(1);
});
