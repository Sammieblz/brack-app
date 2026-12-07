import { expect, test, type Locator, type Page } from "@playwright/test";
import type { Operation } from "../fixtures/settings-continuity/state";
import type {} from "../fixtures/settings-continuity/main";
const file = {
  name: "reading-library.csv",
  mimeType: "text/csv",
  buffer: Buffer.from(
    "Title,Author\nReading slowly,Alex\nReturning to a chapter,Alex"
  ),
};
async function open(page: Page, width = 390, query = "runtime=ios") {
  await page.setViewportSize({ width, height: width === 390 ? 844 : 1112 });
  await page.goto(`/settings?section=data&${query}`);
  await expect(page.locator("html")).toHaveAttribute(
    "data-fixture-ready",
    "true"
  );
  await expect(
    page.getByRole("button", { name: "Preview import", exact: true })
  ).toBeVisible();
}
for (const width of [390, 834])
  test(`baseline import ${width}`, async ({ page }, info) => {
    test.skip(
      !process.env.F12D_RUN?.startsWith("baseline"),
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
    await info.attach("baseline-data", {
      body: await page.screenshot(),
      contentType: "image/png",
    });
    await page
      .getByLabel("Import backup file", { exact: true })
      .setInputFiles(file);
    await page
      .getByRole("button", { name: "Preview import", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Import 2 records", exact: true })
      .scrollIntoViewIfNeeded();
    await info.attach("baseline-preview", {
      body: await page.screenshot(),
      contentType: "image/png",
    });
  });

const previewButton = (page: Page) =>
  page.getByRole("button", { name: "Preview import", exact: true });
const commitButton = (page: Page) =>
  page.getByRole("button", { name: /^Import (\d+ books?|reading data)$/ });
const guard = (page: Page) =>
  page.getByRole("dialog", { name: "Discard unsaved changes?", exact: true });
async function configure(
  page: Page,
  operation: Operation,
  mode: "defer" | "resolve" | "reject"
) {
  await page.evaluate(
    ({ operation, mode }) =>
      window.settingsContinuity!.configure(operation, mode),
    { operation, mode }
  );
}
async function calls(page: Page, operation: Operation) {
  return page.evaluate(
    (op) =>
      window
        .settingsContinuity!.snapshot()
        .calls.filter((call) => call.operation === op),
    operation
  );
}
async function pending(page: Page, operation: Operation) {
  await expect
    .poll(() =>
      page.evaluate(
        (op) => window.settingsContinuity!.snapshot().pending.includes(op),
        operation
      )
    )
    .toBe(true);
}
async function settle(
  page: Page,
  operation: Operation,
  outcome: "resolve" | "reject"
) {
  await pending(page, operation);
  await page.evaluate(
    ({ operation, outcome }) =>
      window.settingsContinuity!.settle(operation, outcome),
    { operation, outcome }
  );
}
async function attachAndPreview(page: Page) {
  await page
    .getByLabel("Import backup file", { exact: true })
    .setInputFiles(file);
  await previewButton(page).click();
  await expect(
    page.getByRole("heading", { name: "Import preview", exact: true })
  ).toBeVisible();
}
async function usable(action: Locator) {
  await action.scrollIntoViewIfNeeded();
  await expect(action).toBeInViewport({ ratio: 1 });
  const hit = await action.evaluate((node) => {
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
  expect(hit.width).toBeGreaterThanOrEqual(43.999);
  expect(hit.height).toBeGreaterThanOrEqual(43.999);
  expect(hit.clear).toBe(true);
}
test.beforeEach(async ({ page }, info) => {
  test.skip(
    process.env.F12D_RUN?.startsWith("baseline") &&
      !info.title.startsWith("baseline import"),
    "Historical capture only"
  );
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  (page as Page & { importErrors: string[] }).importErrors = errors;
});
test.afterEach(async ({ page }, info) => {
  if (process.env.F12D_RUN?.startsWith("baseline")) return;
  const errors = (page as Page & { importErrors: string[] }).importErrors;
  await info.attach("service-evidence", {
    body: JSON.stringify(
      await page
        .evaluate(() => window.settingsContinuity?.snapshot())
        .catch(() => null)
    ),
    contentType: "application/json",
  });
  expect(errors).toEqual([]);
});

test("partial result retains source, expires preview and rechecks before retry", async ({
  page,
}, info) => {
  await open(page);
  await page.evaluate(() =>
    window.settingsContinuity!.setImportScenario("partial")
  );
  await attachAndPreview(page);
  await commitButton(page).click();
  await expect(
    page.getByRole("heading", { name: "Some data needs attention" })
  ).toBeFocused();
  await info.attach("partial-result", {
    body: await page.screenshot(),
    contentType: "image/png",
  });
  await expect(
    page.getByRole("list", { name: "Import result issues" })
  ).toContainText("book, row 2: This book could not be saved");
  await expect(commitButton(page)).toHaveCount(0);
  expect(
    await page
      .getByLabel("Import backup file", { exact: true })
      .evaluate((node: HTMLInputElement) => node.files?.[0]?.name)
  ).toBe(file.name);
  await page.getByRole("button", { name: "All settings", exact: true }).click();
  await expect(guard(page)).toContainText(
    "Any records already imported will remain"
  );
  await guard(page)
    .getByRole("button", { name: "Keep editing", exact: true })
    .click();
  await usable(
    page.getByRole("button", { name: "Review import again", exact: true })
  );
  await page
    .getByRole("button", { name: "Review import again", exact: true })
    .click();
  await expect(
    page.getByRole("list", { name: "Proposed book changes" })
  ).toContainText("Merge with library");
  await page.evaluate(() =>
    window.settingsContinuity!.setImportScenario("normal")
  );
  await commitButton(page).click();
  const commits = await calls(page, "import-commit");
  expect(commits).toHaveLength(2);
  const ids = commits.map(
    (call) =>
      (call.payload as { preview: { import_id: string } }).preview.import_id
  );
  expect(ids[0]).not.toBe(ids[1]);
  expect(await calls(page, "import-preview")).toHaveLength(2);
  expect(await calls(page, "import-parse")).toHaveLength(1);
  await expect(
    page.getByRole("heading", { name: "Import finished", exact: true })
  ).toBeVisible();
  await expect(previewButton(page)).toBeDisabled();
});

test("ambiguous write locks pending Back, suppresses duplicate and requires fresh preview", async ({
  page,
}) => {
  await open(page);
  await attachAndPreview(page);
  await configure(page, "import-commit", "defer");
  await commitButton(page).click();
  await pending(page, "import-commit");
  await expect(commitButton(page)).toHaveCount(0);
  await expect(
    page.getByLabel("Import backup file", { exact: true })
  ).toBeDisabled();
  await page.getByRole("button", { name: "All settings", exact: true }).click();
  await page.evaluate(() => window.settingsContinuity!.back());
  await expect(guard(page)).toHaveCount(0);
  expect(await calls(page, "import-commit")).toHaveLength(1);
  await settle(page, "import-commit", "reject");
  await expect(
    page.getByRole("heading", { name: "Import needs review", exact: true })
  ).toBeFocused();
  await expect(page.getByRole("alert")).toContainText(
    "Some records may already have been saved"
  );
  await expect(commitButton(page)).toHaveCount(0);
  await usable(
    page.getByRole("button", { name: "Review import again", exact: true })
  );
  await page
    .getByRole("button", { name: "Review import again", exact: true })
    .click();
  await expect(commitButton(page)).toBeEnabled();
  await configure(page, "import-commit", "resolve");
  await commitButton(page).click();
  await expect(
    page.getByRole("heading", { name: "Import finished", exact: true })
  ).toBeVisible();
});

test("canceled file selection retains review; explicit clear and replacement expire it", async ({
  page,
}) => {
  await open(page);
  await attachAndPreview(page);
  await page
    .getByLabel("Import backup file", { exact: true })
    .dispatchEvent("cancel");
  await page
    .getByLabel("Import backup file", { exact: true })
    .evaluate((node) => {
      Object.defineProperty(node, "files", { configurable: true, value: null });
      node.dispatchEvent(new Event("change", { bubbles: true }));
      Reflect.deleteProperty(node, "files");
    });
  await expect(commitButton(page)).toBeEnabled();
  await expect(page.getByText(`Selected: ${file.name}`)).toBeVisible();
  await page
    .getByLabel("Import backup file", { exact: true })
    .setInputFiles({ ...file, name: "replacement.brack" });
  await expect(commitButton(page)).toHaveCount(0);
  await page
    .getByLabel("Backup passphrase", { exact: true })
    .fill("separate-file-secret");
  await expect(
    page.getByLabel("Backup passphrase", { exact: true })
  ).toHaveAttribute("autocomplete", "off");
  await previewButton(page).click();
  expect((await calls(page, "import-parse"))[1].payload).toMatchObject({
    passphrase: "separate-file-secret",
  });
  await page
    .getByRole("button", { name: "Clear selected file", exact: true })
    .click();
  await expect(
    page.getByLabel("Import backup file", { exact: true })
  ).toBeFocused();
  await expect(commitButton(page)).toHaveCount(0);
  await expect(
    page.getByLabel("Backup passphrase", { exact: true })
  ).toHaveCount(0);
  await expect(previewButton(page)).toBeDisabled();
});

test("unreadable file retains selection and can be previewed again", async ({
  page,
}) => {
  await open(page);
  await configure(page, "import-parse", "reject");
  await page
    .getByLabel("Import backup file", { exact: true })
    .setInputFiles({ ...file, name: "encrypted.brack" });
  await page
    .getByLabel("Backup passphrase", { exact: true })
    .fill("wrong-passphrase");
  await previewButton(page).click();
  await expect(page.getByRole("alert")).toContainText(
    "Fixture import-parse failed"
  );
  await expect(
    page.getByLabel("Backup passphrase", { exact: true })
  ).toHaveValue("wrong-passphrase");
  await expect(commitButton(page)).toHaveCount(0);
  await configure(page, "import-parse", "resolve");
  await previewButton(page).click();
  await expect(commitButton(page)).toBeEnabled();
});

test("invalid books are readable but cannot submit an empty import", async ({
  page,
}) => {
  await open(page);
  await page.evaluate(() =>
    window.settingsContinuity!.setImportScenario("invalid")
  );
  await attachAndPreview(page);
  await expect(commitButton(page)).toBeDisabled();
  await expect(
    page.getByRole("list", { name: "Proposed book changes" })
  ).toContainText("Cannot import");
  await page.getByText("Review 1 file issues", { exact: true }).click();
  await expect(
    page.getByText("Row 1: Book title is required", { exact: true })
  ).toBeVisible();
  expect(await calls(page, "import-commit")).toHaveLength(0);
});

test("independent preferences remain importable without books", async ({
  page,
}) => {
  await open(page);
  await page.evaluate(() =>
    window.settingsContinuity!.setImportScenario("related")
  );
  await attachAndPreview(page);
  await page.getByText("Other data in this file", { exact: true }).click();
  await expect(page.getByText("Preferences", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Import reading data", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Import finished", exact: true })
  ).toBeVisible();
  expect(await calls(page, "import-commit")).toHaveLength(1);
});

test("long previews disclose additional rows without hiding the action", async ({
  page,
}) => {
  await open(page);
  await page.evaluate(() =>
    window.settingsContinuity!.setImportScenario("many")
  );
  await attachAndPreview(page);
  const rows = page
    .getByRole("list", { name: "Proposed book changes" })
    .getByRole("listitem");
  await expect(rows).toHaveCount(10);
  await page
    .getByRole("button", {
      name: "Show more books (15 remaining)",
      exact: true,
    })
    .click();
  await expect(rows).toHaveCount(20);
  await usable(commitButton(page));
});

test("account replacement suppresses late preview and import outcomes", async ({
  page,
}) => {
  await open(page);
  await configure(page, "import-parse", "defer");
  await page
    .getByLabel("Import backup file", { exact: true })
    .setInputFiles(file);
  await previewButton(page).click();
  await pending(page, "import-parse");
  await page.evaluate(() =>
    window.settingsContinuity!.setAccount("other-reader")
  );
  await settle(page, "import-parse", "resolve");
  await expect(previewButton(page)).toBeDisabled();
  expect(await calls(page, "import-preview")).toHaveLength(0);
  await configure(page, "import-parse", "resolve");
  await attachAndPreview(page);
  await configure(page, "import-commit", "defer");
  await commitButton(page).click();
  await pending(page, "import-commit");
  await page.evaluate(() =>
    window.settingsContinuity!.setAccount("third-reader")
  );
  await settle(page, "import-commit", "resolve");
  await expect(
    page.getByRole("heading", { name: "Import finished", exact: true })
  ).toHaveCount(0);
  await expect(previewButton(page)).toBeDisabled();
});

test("export formats, encryption and unconfirmed share preserve honest outcomes", async ({
  page,
}, info) => {
  await open(page);
  await page.getByText("Keep a backup", { exact: true }).click();
  await page
    .getByRole("checkbox", { name: /Encrypt with a passphrase/ })
    .check();
  const pass = page.getByLabel("Export backup passphrase", { exact: true });
  await pass.fill("short");
  await expect(
    page.getByRole("button", { name: "Export full backup", exact: true })
  ).toBeDisabled();
  await pass.fill("backup-secret-only");
  await configure(page, "export-save", "reject");
  await info.attach("backup-options", {
    body: await page.screenshot(),
    contentType: "image/png",
  });
  await page
    .getByRole("button", { name: "Export full backup", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText(
    "Export was not confirmed"
  );
  await expect(pass).toHaveValue("backup-secret-only");
  await configure(page, "export-save", "resolve");
  await page
    .getByRole("button", { name: "Export full backup", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Export prepared." })
  ).toBeVisible();
  await expect(pass).toHaveValue("");
  expect((await calls(page, "export-save"))[1].payload).toMatchObject({
    type: "application/octet-stream",
    name: expect.stringMatching(/\.brack$/),
  });
  await page
    .getByRole("checkbox", { name: /Encrypt with a passphrase/ })
    .uncheck();
  await page
    .getByRole("button", { name: "Export full backup", exact: true })
    .click();
  expect((await calls(page, "export-save"))[2].payload).toMatchObject({
    type: "application/zip",
  });
  await page
    .getByRole("button", { name: "Export library CSV", exact: true })
    .click();
  await expect
    .poll(async () => (await calls(page, "export-save")).length)
    .toBe(4);
  expect((await calls(page, "export-save"))[3].payload).toMatchObject({
    type: "text/csv",
  });
  expect(await calls(page, "export-encrypt")).toHaveLength(2);
});

test("preview lookup rejection retains a long file and locks its task until settled", async ({
  page,
}) => {
  await open(page, 390, "runtime=web&text=200");
  const longFile = {
    ...file,
    name: `reading-library-${"longfilename".repeat(12)}.csv`,
  };
  await page
    .getByLabel("Import backup file", { exact: true })
    .setInputFiles(longFile);
  await configure(page, "import-preview", "defer");
  await previewButton(page).click();
  await pending(page, "import-preview");
  await expect(
    page.getByRole("button", { name: "Clear selected file", exact: true })
  ).toBeDisabled();
  await expect(
    page.getByLabel("Import backup file", { exact: true })
  ).toBeDisabled();
  await page.getByRole("button", { name: "All settings", exact: true }).click();
  await expect(guard(page)).toHaveCount(0);
  await settle(page, "import-preview", "reject");
  await expect(page.getByRole("alert")).toContainText(
    "Fixture import-preview failed"
  );
  await expect(
    page.getByText(`Selected: ${longFile.name}`, { exact: true })
  ).toBeVisible();
  await expect(commitButton(page)).toHaveCount(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth
    )
  ).toBe(true);
  await configure(page, "import-preview", "resolve");
  await previewButton(page).click();
  await expect(commitButton(page)).toBeEnabled();
  expect(await calls(page, "import-preview")).toHaveLength(2);
});

const profiles = [
  { name: "phone-native", width: 390, height: 844, query: "runtime=ios" },
  { name: "phone-browser", width: 390, height: 844, query: "runtime=web" },
  {
    name: "fold-narrow-large-text",
    width: 320,
    height: 740,
    query: "runtime=ios&text=200",
  },
  { name: "tablet", width: 834, height: 1112, query: "runtime=ios" },
  {
    name: "tablet-large-text",
    width: 834,
    height: 1112,
    query: "runtime=ios&text=200",
  },
  { name: "landscape", width: 844, height: 390, query: "runtime=ios" },
  { name: "desktop", width: 1280, height: 900, query: "runtime=web" },
  {
    name: "paper-tablet",
    width: 834,
    height: 1112,
    query: "runtime=ios",
    theme: "paper-library",
    mode: "light",
  },
  {
    name: "green-dark-phone",
    width: 390,
    height: 844,
    query: "runtime=web",
    theme: "nature-green",
    mode: "dark",
  },
];
for (const profile of profiles)
  test(`composition ${profile.name}`, async ({ page }, info) => {
    await open(page, profile.width, profile.query);
    await page.setViewportSize(profile);
    if (profile.theme) {
      await expect
        .poll(() => page.evaluate(() => localStorage.getItem("color_theme")))
        .toBe("default");
      await page.evaluate(
        ({ theme, mode }) =>
          window.dispatchEvent(
            new CustomEvent("fixture:theme-preferences", {
              detail: {
                userId: "shell-reader",
                preferences: { color_theme: theme, theme_mode: mode },
              },
            })
          ),
        profile
      );
      await expect
        .poll(() => page.evaluate(() => localStorage.getItem("color_theme")))
        .toBe(profile.theme);
      if (profile.mode === "dark")
        await expect(page.locator("html")).toHaveClass(/dark/);
    }
    await page.evaluate(async () => {
      await Promise.all(
        ["Inter", "Merriweather", "Playfair Display"].map((face) =>
          document.fonts.load(`16px "${face}"`)
        )
      );
      await document.fonts.ready;
    });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth
      )
    ).toBe(true);
    await info.attach("import-start", {
      body: await page.screenshot(),
      contentType: "image/png",
    });
    await attachAndPreview(page);
    await expect(
      page.getByRole("heading", { name: "Import preview", exact: true })
    ).toBeFocused();
    await info.attach("book-review", {
      body: await page.screenshot(),
      contentType: "image/png",
    });
    await usable(commitButton(page));
    await info.attach("import-action", {
      body: await page.screenshot(),
      contentType: "image/png",
    });
    await commitButton(page).click();
    await expect(
      page.getByRole("heading", { name: "Import finished", exact: true })
    ).toBeFocused();
    await info.attach("import-result", {
      body: await page.screenshot(),
      contentType: "image/png",
    });
    if (profile.width >= 1024)
      await page
        .getByRole("navigation", { name: "Settings categories", exact: true })
        .getByRole("button", { name: "Profile", exact: true })
        .click();
    else
      await page
        .getByRole("button", { name: "All settings", exact: true })
        .click();
    await expect(guard(page)).toHaveCount(0);
  });

test.describe("touch and keyboard", () => {
  test.use({ hasTouch: true });
  test("tablet touch commits once and backup disclosure supports keyboard", async ({
    page,
    browserName,
  }) => {
    test.skip(
      browserName === "firefox",
      "Playwright Firefox does not support touch emulation"
    );
    await open(page, 834);
    await attachAndPreview(page);
    await usable(commitButton(page));
    await commitButton(page).tap();
    await expect(
      page.getByRole("heading", { name: "Import finished", exact: true })
    ).toBeFocused();
    expect(await calls(page, "import-commit")).toHaveLength(1);
    const disclosure = page
      .locator("summary")
      .filter({ hasText: "Keep a backup" });
    await disclosure.focus();
    await page.keyboard.press("Enter");
    await expect(
      page.getByRole("button", { name: "Export library CSV", exact: true })
    ).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("checkbox", { name: /Include owned/ })
    ).toBeFocused();
  });
});
