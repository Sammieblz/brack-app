import { expect, test, type Page, type Locator } from "@playwright/test";
import type {} from "../fixtures/reading-session/main";
import type {} from "../fixtures/writing/main";
const baseline = process.env.F13D1_RUN?.startsWith("baseline");
for (const kind of ["full", "quick"] as const) {
  test(`touch ${kind} chooses a full-word type and writes below the first line`, async ({
    browser,
    browserName,
  }) => {
    test.skip(
      Boolean(baseline) || browserName === "firefox",
      "Historical baseline / unsupported Firefox touch emulation"
    );
    const context = await browser.newContext({
      hasTouch: true,
      baseURL: "http://127.0.0.1:8115",
      viewport: { width: 390, height: 844 },
      reducedMotion: "reduce",
      serviceWorkers: "block",
    });
    try {
      const page = await context.newPage(),
        failures: string[] = [];
      page.on("pageerror", (error) => failures.push(error.message));
      const dialog = await openComposer(page, kind);
      await dialog.locator("summary").filter({ hasText: "Type" }).tap();
      await dialog
        .locator("label.journal-entry-type")
        .filter({ hasText: "Reflection" })
        .tap();
      await expect(
        dialog.getByRole("radio", { name: "Reflection", exact: true })
      ).toBeChecked();
      await writing(dialog).tap({ position: { x: 20, y: 100 } });
      await expect(writing(dialog)).toBeFocused();
      await page.keyboard.type("A reflection from this book.");
      await save(dialog).tap();
      await expect(dialog).toHaveCount(0);
      expect(
        (await page.evaluate(() => window.writing.snapshot())).records[0].data
      ).toMatchObject({
        entry_type: "reflection",
        content: "A reflection from this book.",
      });
      expect(failures).toEqual([]);
    } finally {
      await context.close();
    }
  });
}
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
const errors = new WeakMap<Page, string[]>();
test.beforeEach(({ page }) => {
  const current: string[] = [];
  errors.set(page, current);
  page.on("pageerror", (error) => current.push(error.message));
});
test.afterEach(({ page }) => expect(errors.get(page)).toEqual([]));
async function readyFonts(page: Page) {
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

type Kind = "full" | "quick";
async function usableControl(control: Locator) {
  await control.scrollIntoViewIfNeeded();
  await expect(control).toBeInViewport({ ratio: 1 });
  expect(
    await control.evaluate((node) => {
      const r = node.getBoundingClientRect();
      return (
        r.width >= 44 &&
        r.height >= 44 &&
        r.left >= 0 &&
        r.right <= innerWidth &&
        [0.1, 0.5, 0.9].every((x) =>
          [0.1, 0.5, 0.9].every((y) =>
            node.contains(
              document.elementFromPoint(r.x + r.width * x, r.y + r.height * y)
            )
          )
        )
      );
    })
  ).toBe(true);
}
for (const kind of ["full", "quick"] as const)
  for (const profile of [profiles[4], profiles[5], profiles[3]]) {
    test(`optional controls ${kind} ${profile.name} retain readable words and clear actions`, async ({
      page,
    }, info) => {
      test.skip(Boolean(baseline), "After implementation");
      const dialog = await openComposer(page, kind, profile);
      await writing(dialog).fill("A note with optional context.");
      await openDisclosure(dialog, "Type");
      for (const label of await dialog
        .locator("label.journal-entry-type")
        .all()) {
        await usableControl(label);
        expect(
          await label.evaluate((node) => {
            const span = node.querySelector("span")!,
              range = document.createRange();
            range.selectNodeContents(span);
            const text = range.getBoundingClientRect(),
              box = node.getBoundingClientRect();
            return (
              text.left >= box.left &&
              text.right <= box.right &&
              text.top >= box.top &&
              text.bottom <= box.bottom
            );
          })
        ).toBe(true);
      }
      await info.attach("type-choices", {
        body: await page.screenshot({ animations: "disabled" }),
        contentType: "image/png",
      });
      await openDisclosure(dialog, "Details & photo");
      const title = dialog.getByLabel("Title (Optional)", { exact: true }),
        pageField = dialog.getByLabel("Page Reference (Optional)", {
          exact: true,
        });
      await title.fill("A title worth keeping");
      await pageField.fill("43");
      await usableControl(title);
      await usableControl(pageField);
      if (kind === "full") {
        await dialog
          .getByLabel("Tags (Optional)", { exact: true })
          .fill("Close reading");
        await usableControl(
          dialog.getByRole("button", { name: "Add", exact: true })
        );
        await dialog.getByRole("button", { name: "Add", exact: true }).click();
        await usableControl(
          dialog.getByRole("button", {
            name: "Remove tag Close reading",
            exact: true,
          })
        );
      }
      await info.attach("optional-fields", {
        body: await page.screenshot({ animations: "disabled" }),
        contentType: "image/png",
      });
      await usableControl(
        dialog.getByRole("button", { name: "Quick Add", exact: true })
      );
      await usableControl(
        dialog.getByRole("button", { name: "Choose Photo", exact: true })
      );
      await usableControl(save(dialog));
      await info.attach("optional-actions", {
        body: await page.screenshot({ animations: "disabled" }),
        contentType: "image/png",
      });
      expect(
        await dialog.evaluate(
          (node) => node.scrollWidth <= node.clientWidth + 1
        )
      ).toBe(true);
    });
  }
for (const kind of ["full", "quick"] as const) {
  test(`${kind} long writing keeps its caret and task through available-height shrink`, async ({
    page,
  }, info) => {
    test.skip(Boolean(baseline), "After implementation");
    const dialog = await openComposer(page, kind, profiles[5]),
      content = writing(dialog);
    const original = await content.elementHandle();
    const text = "A long reflection on the words and people in this book. "
      .repeat(12)
      .trim();
    await content.fill(text);
    await content.press("ControlOrMeta+End");
    await page.setViewportSize({ width: 834, height: 560 });
    await expect(dialog).toHaveCSS("--overlay-height", "560px");
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
        )
    );
    await info.attach("caret-after-shrink", {
      body: JSON.stringify(
        await content.evaluate((node) => {
          const selection = getSelection();
          const caret = selection?.rangeCount
            ? selection.getRangeAt(0).getBoundingClientRect()
            : null;
          const dialog = node.closest('[role="dialog"]')!;
          return {
            caret: caret?.toJSON(),
            editor: node.getBoundingClientRect().toJSON(),
            dialog: dialog.getBoundingClientRect().toJSON(),
            scrollTop: dialog.scrollTop,
            focusOffset: selection?.focusOffset,
            selectedText: selection?.toString(),
          };
        })
      ),
      contentType: "application/json",
    });
    await expect(content).toBeFocused();
    expect(
      await content.evaluate((node, prior) => node === prior, original)
    ).toBe(true);
    await expect
      .poll(() =>
        content.evaluate((node) => {
          const selection = getSelection();
          if (!selection?.rangeCount || !node.contains(selection.anchorNode))
            return false;
          const caret = selection.getRangeAt(0).getBoundingClientRect();
          const bounds = node
            .closest('[role="dialog"]')!
            .getBoundingClientRect();
          return (
            caret.height > 0 &&
            caret.top >= bounds.top &&
            caret.bottom <= bounds.bottom
          );
        })
      )
      .toBe(true);
    await content.press("!");
    await expect(content).toHaveText(text + "!");
  });
}
const dialogFor = (page: Page) =>
  page.getByRole("dialog", { name: "Add Journal Entry", exact: true });
const writing = (dialog: ReturnType<typeof dialogFor>) =>
  dialog.locator('[role="textbox"][aria-multiline="true"]');
const save = (dialog: ReturnType<typeof dialogFor>) =>
  dialog.getByRole("button", { name: /^(Add|Update|Save) Entry$/ });
async function openComposer(page: Page, kind: Kind, profile = profiles[0]) {
  await page.setViewportSize({ width: profile.width, height: profile.height });
  await page.goto(
    `/book/book-1?populated&${profile.query}${
      kind === "quick" ? "&timer=paused" : ""
    }`
  );
  await expect(page.locator("html")).toHaveAttribute(
    "data-fixture-ready",
    "true"
  );
  await expect
    .poll(() => page.evaluate(() => window.readingSession.timer().isStarting))
    .toBe(false);
  await readyFonts(page);
  if (kind === "full") {
    await page.getByRole("tab", { name: "Journal", exact: true }).click();
    await page.getByRole("button", { name: "Add Entry", exact: true }).click();
  } else {
    await page
      .getByRole("button", { name: "Open timer details", exact: true })
      .click();
    await page
      .getByRole("dialog", { name: "Reading session", exact: true })
      .getByRole("button", { name: "Finish session", exact: true })
      .click();
    await page
      .getByRole("dialog", { name: "Finish reading", exact: true })
      .getByRole("button", { name: "Save session", exact: true })
      .click();
  }
  const dialog = dialogFor(page);
  await expect(writing(dialog)).toBeFocused();
  return dialog;
}
async function openDisclosure(
  dialog: ReturnType<typeof dialogFor>,
  name: string
) {
  const summary = dialog.locator("summary").filter({ hasText: name });
  if (
    !(await summary.evaluate(
      (node) => (node.parentElement as HTMLDetailsElement).open
    ))
  )
    await summary.click();
  return summary;
}
for (const kind of ["full", "quick"] as const)
  for (const profile of profiles) {
    test(`writing-first ${kind} ${profile.name}`, async ({ page }, info) => {
      test.skip(Boolean(baseline), "After implementation");
      const dialog = await openComposer(page, kind, profile),
        content = writing(dialog);
      const original = await content.elementHandle();
      expect(
        await dialog
          .locator("details")
          .evaluateAll((nodes) =>
            nodes.every((node) => !(node as HTMLDetailsElement).open)
          )
      ).toBe(true);
      const geometry = await content.evaluate((node) => {
        const a = node.getBoundingClientRect(),
          b = node.closest('[role="dialog"]')!.getBoundingClientRect();
        return {
          lineHeight: parseFloat(getComputedStyle(node).lineHeight),
          height: a.height,
          width: a.width,
          visibleHeight: Math.max(
            0,
            Math.min(a.bottom, b.bottom, innerHeight) -
              Math.max(a.top, b.top, 0)
          ),
        };
      });
      expect(geometry.height).toBeGreaterThanOrEqual(2 * geometry.lineHeight);
      expect(geometry.visibleHeight).toBeGreaterThanOrEqual(
        2 * geometry.lineHeight
      );
      expect(
        await dialog.evaluate(
          (node) => node.scrollWidth <= node.clientWidth + 1
        )
      ).toBe(true);
      await info.attach("writing-geometry", {
        body: JSON.stringify(geometry),
        contentType: "application/json",
      });
      await info.attach("writer", {
        body: await page.screenshot({ animations: "disabled" }),
        contentType: "image/png",
      });
      await content.fill("A thought worth keeping after this reading session.");
      await openDisclosure(dialog, "Details & photo");
      await dialog
        .getByLabel("Title (Optional)", { exact: true })
        .fill("Remember this passage");
      await dialog
        .getByLabel("Page Reference (Optional)", { exact: true })
        .fill("43");
      await page.setViewportSize({
        width: profile.width < 1024 ? 1280 : 390,
        height: 900,
      });
      expect(
        await content.evaluate((node, prior) => node === prior, original)
      ).toBe(true);
      await expect(content).toHaveText(
        "A thought worth keeping after this reading session."
      );
      await expect(
        dialog.getByLabel("Title (Optional)", { exact: true })
      ).toHaveValue("Remember this passage");
      await save(dialog).click();
      await expect(dialog).toHaveCount(0);
      const records = await page.evaluate(() => window.writing.snapshot());
      expect(records.records).toHaveLength(1);
      expect(records.records[0].data).toMatchObject({
        content: "A thought worth keeping after this reading session.",
        title: "Remember this passage",
        page_reference: 43,
      });
      if (kind === "quick")
        expect(
          (await page.evaluate(() => window.readingSession.snapshot())).outbox
        ).toHaveLength(1);
    });
  }
for (const kind of ["full", "quick"] as const) {
  test(`${kind} native type semantics and formatting preserve writing and editor identity`, async ({
    page,
  }, info) => {
    test.skip(Boolean(baseline), "After implementation");
    const dialog = await openComposer(page, kind, profiles[4]),
      content = writing(dialog);
    const original = await content.elementHandle();
    await openDisclosure(dialog, "Type");
    const note = dialog.getByRole("radio", { name: "Note", exact: true });
    await note.focus();
    await page.keyboard.press("ArrowRight");
    await expect(
      dialog.getByRole("radio", { name: "Quote", exact: true })
    ).toBeChecked();
    await content.fill("The quiet details deserve a second reading.");
    await content.press("ControlOrMeta+a");
    await content.press("ControlOrMeta+b");
    await expect(content.locator("strong")).toHaveText(
      "The quiet details deserve a second reading."
    );
    const formatting = await openDisclosure(dialog, "Formatting");
    await expect(
      dialog.getByRole("button", { name: "Bold", exact: true })
    ).toHaveAttribute("aria-pressed", "true");
    await dialog.getByRole("button", { name: "Add link", exact: true }).click();
    const url = page.getByRole("textbox", { name: "Link URL", exact: true });
    await url.fill("https://example.invalid/book");
    const popover = url.locator(
      'xpath=ancestor::*[contains(@class,"journal-formatting-popover")]'
    );
    expect(
      await popover.evaluate((node) => node.scrollWidth <= node.clientWidth + 1)
    ).toBe(true);
    expect(
      await popover.evaluate((node) => {
        const r = node.getBoundingClientRect();
        return r.left >= 0 && r.right <= innerWidth;
      })
    ).toBe(true);
    await page.getByRole("button", { name: "Apply", exact: true }).click();
    await expect(content.locator("a")).toHaveAttribute(
      "href",
      "https://example.invalid/book"
    );
    await formatting.click();
    await expect(content).toHaveText(
      "The quiet details deserve a second reading."
    );
    expect(
      await content.evaluate((node, prior) => node === prior, original)
    ).toBe(true);
    await content.press("ControlOrMeta+End");
    await content.press("ArrowRight");
    await content.press("Enter");
    await formatting.click();
    await dialog
      .getByRole("button", { name: "Bulleted list", exact: true })
      .click();
    await page.keyboard.type("A detail to revisit");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    await dialog
      .getByRole("button", { name: "Numbered list", exact: true })
      .click();
    await page.keyboard.type("Read this chapter again");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    await dialog.getByRole("button", { name: "Quote", exact: true }).click();
    await page.keyboard.type("A passage worth keeping");
    await formatting.click();
    const rendered = await content.evaluate((node) => {
      const link = getComputedStyle(node.querySelector("a")!);
      const bullet = getComputedStyle(node.querySelector("ul")!);
      const numbered = getComputedStyle(node.querySelector("ol")!);
      const quote = getComputedStyle(node.querySelector("blockquote")!);
      return {
        linkDecoration: link.textDecorationLine,
        bulletMarker: bullet.listStyleType,
        numberedMarker: numbered.listStyleType,
        quoteBorderWidth: quote.borderInlineStartWidth,
        quoteBorderStyle: quote.borderInlineStartStyle,
        quotePadding: quote.paddingInlineStart,
      };
    });
    await info.attach("rendered-formatting", {
      body: JSON.stringify(rendered, null, 2),
      contentType: "application/json",
    });
    expect(rendered.linkDecoration).toContain("underline");
    expect(rendered.bulletMarker).toBe("disc");
    expect(rendered.numberedMarker).toBe("decimal");
    expect(parseFloat(rendered.quoteBorderWidth)).toBeGreaterThan(0);
    expect(rendered.quoteBorderStyle).toBe("solid");
    expect(parseFloat(rendered.quotePadding)).toBeGreaterThan(0);
    await expect(content.locator("ul li")).toHaveText("A detail to revisit");
    await expect(content.locator("ol li")).toHaveText(
      "Read this chapter again"
    );
    await expect(content.locator("blockquote")).toHaveText(
      "A passage worth keeping"
    );
    await expect(content.locator("a")).toHaveText(
      "The quiet details deserve a second reading."
    );
    expect(
      await content.evaluate((node, prior) => node === prior, original)
    ).toBe(true);
    await info.attach("formatted-writer", {
      body: await page.screenshot({ animations: "disabled" }),
      contentType: "image/png",
    });
  });
  test(`${kind} reveals invalid optional page and retains the draft through pending failure retry`, async ({
    page,
  }) => {
    test.skip(Boolean(baseline), "After implementation");
    const dialog = await openComposer(page, kind),
      content = writing(dialog);
    await content.fill("Keep this draft when saving fails.");
    const details = await openDisclosure(dialog, "Details & photo");
    const pageField = dialog.getByLabel("Page Reference (Optional)", {
      exact: true,
    });
    await pageField.fill("0");
    await details.click();
    await save(dialog).click();
    await expect(pageField).toBeFocused();
    await expect(pageField).toHaveAttribute("aria-invalid", "true");
    expect(
      await details.evaluate(
        (node) => (node.parentElement as HTMLDetailsElement).open
      )
    ).toBe(true);
    expect(
      (
        await page.evaluate(() => window.readingSession.snapshot())
      ).calls.filter((call) => call.operation === "journal")
    ).toHaveLength(0);
    await pageField.fill("42");
    await page.evaluate(() =>
      window.readingSession.configure("journal", "defer")
    );
    await save(dialog).click();
    await expect(dialog.getByRole("button", { name: /Saving/ })).toBeDisabled();
    await expect(content).toHaveAttribute("contenteditable", "false");
    await page.keyboard.press("Escape");
    await dialog
      .locator("form")
      .evaluate((form) => (form as HTMLFormElement).requestSubmit());
    expect(
      (
        await page.evaluate(() => window.readingSession.snapshot())
      ).calls.filter((call) => call.operation === "journal")
    ).toHaveLength(1);
    await page.evaluate(() =>
      window.readingSession.settle("journal", "reject")
    );
    await expect(dialog.getByRole("alert")).toContainText(
      "Your draft is still here"
    );
    await expect(content).toHaveText("Keep this draft when saving fails.");
    await expect(pageField).toHaveValue("42");
    await page.evaluate(() =>
      window.readingSession.configure("journal", "resolve")
    );
    await save(dialog).click();
    await expect(dialog).toHaveCount(0);
    expect(
      (await page.evaluate(() => window.writing.snapshot())).records
    ).toHaveLength(1);
  });
}
test("actual BookDetail edit retries the same record and returns to its edit invoker", async ({
  page,
}) => {
  test.skip(Boolean(baseline), "After implementation");
  let dialog = await openComposer(page, "full");
  await writing(dialog).fill("Original thought");
  await save(dialog).click();
  await expect(dialog).toHaveCount(0);
  await page.locator("summary").filter({ hasText: "Entry actions" }).click();
  const edit = page.getByRole("button", {
    name: "Edit journal entry",
    exact: true,
  });
  await edit.click();
  dialog = page.getByRole("dialog", {
    name: "Edit Journal Entry",
    exact: true,
  });
  await expect(writing(dialog)).toBeFocused();
  await writing(dialog).fill("Revised thought");
  await page.evaluate(() => window.writing.configureUpdate("defer"));
  await save(dialog).click();
  await expect(dialog.getByRole("button", { name: /Saving/ })).toBeDisabled();
  await page.evaluate(() => window.writing.settleUpdate(false));
  await expect(dialog.getByRole("alert")).toContainText(
    "Your draft is still here"
  );
  await expect(writing(dialog)).toHaveText("Revised thought");
  await page.evaluate(() => window.writing.configureUpdate("resolve"));
  await save(dialog).click();
  await expect(dialog).toHaveCount(0);
  await expect(edit).toBeFocused();
  const result = await page.evaluate(() => window.writing.snapshot());
  expect(result.records).toHaveLength(1);
  expect(result.records[0].data.content).toBe("Revised thought");
  expect(result.edits).toHaveLength(2);
  expect(result.edits[0].id).toBe(result.edits[1].id);
});
test("accepted timer prompt owns confirmed feedback and queues without replacing writing", async ({
  page,
}) => {
  test.skip(Boolean(baseline), "After implementation");
  const dialog = await openComposer(page, "quick", profiles[4]),
    content = writing(dialog),
    original = await content.elementHandle();
  await expect(dialog).toHaveAccessibleDescription(
    /Reading session saved on this device[\s\S]*13 min read/
  );
  const queueStatus = dialog.getByRole("status");
  await expect(queueStatus).toHaveText("");
  const originalStatus = await queueStatus.elementHandle();
  await expect(
    page
      .locator("[data-sonner-toast]")
      .filter({ hasText: "Reading session saved on this device:" })
  ).toHaveCount(0);
  await content.fill("My current draft");
  const accepted = await page.evaluate(
    () =>
      !window.dispatchEvent(
        new CustomEvent("showJournalPrompt", {
          cancelable: true,
          detail: {
            userId: window.readingSession.snapshot().outbox[0].owner,
            bookId: "book-2",
            bookTitle: "Second book",
            durationMinutes: 9,
          },
        })
      )
  );
  expect(accepted).toBe(true);
  await expect(
    dialog.getByRole("status").filter({ hasText: "more saved session" })
  ).toContainText("1 more saved session");
  expect(
    await queueStatus.evaluate(
      (node, previous) => node === previous,
      originalStatus
    )
  ).toBe(true);
  await expect(content).toBeFocused();
  expect(
    await content.evaluate((node, prior) => node === prior, original)
  ).toBe(true);
  await expect(content).toHaveText("My current draft");
  await dialog.getByRole("button", { name: "Skip", exact: true }).click();
  await dialog
    .getByRole("button", { name: "Discard draft", exact: true })
    .click();
  await expect(dialog).toContainText("Second book");
  await expect(writing(dialog)).toBeEmpty();
});
for (const kind of ["full", "quick"] as const)
  for (const profile of profiles) {
    test(`baseline ${kind} ${profile.name}`, async ({ page }, info) => {
      test.skip(!baseline, "Historical before observation");
      await page.setViewportSize({
        width: profile.width,
        height: profile.height,
      });
      await page.goto(
        `/book/book-1?populated&${profile.query}${
          kind === "quick" ? "&timer=paused" : ""
        }`
      );
      await expect(page.locator("html")).toHaveAttribute(
        "data-fixture-ready",
        "true"
      );
      await expect
        .poll(() =>
          page.evaluate(() => window.readingSession.timer().isStarting)
        )
        .toBe(false);
      await readyFonts(page);
      if (kind === "full") {
        await page.getByRole("tab", { name: "Journal", exact: true }).click();
        await page
          .getByRole("button", { name: "Add Entry", exact: true })
          .click();
      } else {
        await page
          .getByRole("button", { name: "Open timer details", exact: true })
          .click();
        await page
          .getByRole("dialog", { name: "Reading session", exact: true })
          .getByRole("button", { name: "Finish session", exact: true })
          .click();
        await page
          .getByRole("dialog", { name: "Finish reading", exact: true })
          .getByRole("button", { name: "Save session", exact: true })
          .click();
      }
      const dialog = page.getByRole("dialog", {
        name: "Add Journal Entry",
        exact: true,
      });
      const content = dialog.locator(
        '[role="textbox"][contenteditable="true"]'
      );
      await expect(content).toBeVisible();
      await info.attach("initial", {
        body: await page.screenshot({ animations: "disabled" }),
        contentType: "image/png",
      });
      const geometry = await content.evaluate((node) => {
        const dialog = node.closest('[role="dialog"]')!;
        const a = node.getBoundingClientRect(),
          b = dialog.getBoundingClientRect();
        const active = document.activeElement;
        return {
          dialog: { top: b.top, height: b.height, width: b.width },
          content: {
            top: a.top,
            height: a.height,
            width: a.width,
            visibleHeight: Math.max(
              0,
              Math.min(a.bottom, b.bottom, innerHeight) -
                Math.max(a.top, b.top, 0)
            ),
          },
          focus: {
            tag: active?.tagName,
            id: active?.id,
            label: active?.getAttribute("aria-label"),
          },
          formatting: [...dialog.querySelectorAll("button[aria-pressed]")].map(
            (button) => ({
              name: button.getAttribute("aria-label"),
              width: button.getBoundingClientRect().width,
              height: button.getBoundingClientRect().height,
            })
          ),
        };
      });
      await info.attach("initial-geometry", {
        body: JSON.stringify(geometry),
        contentType: "application/json",
      });
      await content.fill("A thought worth keeping after this reading session.");
      const original = await content.elementHandle();
      await page.setViewportSize({
        width: profile.width < 1024 ? 1280 : 390,
        height: 900,
      });
      expect(
        await content.evaluate((node, prior) => node === prior, original)
      ).toBe(true);
      await expect(content).toHaveText(
        "A thought worth keeping after this reading session."
      );
    });
  }
