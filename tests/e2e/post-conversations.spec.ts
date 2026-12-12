import { expect, test, type Page } from "@playwright/test";
import type {} from "../fixtures/post-conversations/main";
const baseline = process.env.F14B_RUN?.startsWith("baseline");
const owners = [
  { name: "Feed", route: "/feed" },
  { name: "PostDetail", route: "/posts/post-reading" },
  { name: "UserProfile", route: "/users/reader-one?tab=posts" },
];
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
    query: "runtime=ios&text=200",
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
const faults = new WeakMap<Page, string[]>();
test.beforeEach(({ page }) => {
  const errors: string[] = [];
  faults.set(page, errors);
  page.on("pageerror", (error) => errors.push(error.message));
});
test.afterEach(({ page }) => expect(faults.get(page)).toEqual([]));
const conversation = (page: Page) =>
  page.getByRole("article").filter({
    has: page.getByRole("heading", {
      name: "A passage to return to",
      exact: true,
    }),
  });
async function open(page: Page, owner = owners[0], profile = profiles[0]) {
  await page.setViewportSize(profile);
  await page.goto(
    `${owner.route}${owner.route.includes("?") ? "&" : "?"}${profile.query}`
  );
  await expect(page.locator("html")).toHaveAttribute(
    "data-fixture-ready",
    "true"
  );
  expect(
    await page.evaluate(async () => {
      const faces = await Promise.all(
        ["Inter", "Merriweather", "Playfair Display"].map((name) =>
          document.fonts.load(`16px "${name}"`)
        )
      );
      await document.fonts.ready;
      return faces.every((rows) =>
        rows.some((face) => face.status === "loaded")
      );
    })
  ).toBe(true);
  await expect(conversation(page)).toBeAttached();
  return conversation(page);
}
test.describe("pre-reconstruction baseline", () => {
  test.skip(!baseline, "Historical source observations");
  for (const owner of owners)
    for (const profile of profiles)
      test(`${owner.name} ${profile.name}`, async ({ page }, info) => {
        const post = await open(page, owner, profile);
        await post
          .getByRole("heading", { name: "A passage to return to", exact: true })
          .scrollIntoViewIfNeeded();
        await info.attach("before", {
          body: await page.screenshot({ animations: "disabled" }),
          contentType: "image/png",
        });
        await info.attach("source-state", {
          body: JSON.stringify(
            await page.evaluate(() => window.postFixture.snapshot())
          ),
          contentType: "application/json",
        });
      });
  test("profile shows Like for an already liked post and its action makes no request", async ({
    page,
  }, info) => {
    const post = await open(page, owners[2]);
    await expect(
      post.getByRole("button", { name: "Like", exact: true })
    ).toBeAttached();
    expect(
      (await page.evaluate(() => window.postFixture.snapshot())).liked.find(
        (row) => row.reader === "shell-reader"
      )?.ids
    ).toContain("post-reading");
    await post.getByRole("button", { name: "Like", exact: true }).click();
    expect(
      (await page.evaluate(() => window.postFixture.snapshot())).calls.filter(
        (row) => row.operation === "like"
      )
    ).toEqual([]);
    await expect(
      post.getByRole("button", { name: "Like", exact: true })
    ).toBeAttached();
    await info.attach("profile-no-op", {
      body: JSON.stringify(
        await page.evaluate(() => window.postFixture.snapshot())
      ),
      contentType: "application/json",
    });
  });
  test("Report claims success without a submission", async ({ page }, info) => {
    const post = await open(page);
    await post
      .getByRole("button", { name: "Post options", exact: true })
      .click();
    await page
      .getByRole("dialog", { name: "Post Options", exact: true })
      .getByRole("button", { name: "Report", exact: true })
      .click();
    await expect(
      page.getByText("Post reported. Thank you for keeping Brack safe.", {
        exact: true,
      })
    ).toBeVisible();
    await info.attach("false-report-feedback", {
      body: await page.screenshot({ animations: "disabled" }),
      contentType: "image/png",
    });
  });
  test("own deletion starts immediately and can be invoked twice while pending", async ({
    page,
  }, info) => {
    const post = await open(page);
    await page.evaluate(() => {
      window.postFixture.setAccount("reader-one");
      window.postFixture.configure("delete", "defer");
    });
    await expect(post).toBeAttached();
    for (let attempt = 0; attempt < 2; attempt++) {
      await post
        .getByRole("button", { name: "Post options", exact: true })
        .click();
      await page
        .getByRole("dialog", { name: "Post Options", exact: true })
        .getByRole("button", { name: "Delete Post", exact: true })
        .click();
      await expect
        .poll(() =>
          page.evaluate(
            () =>
              window.postFixture
                .snapshot()
                .calls.filter((row) => row.operation === "delete").length
          )
        )
        .toBe(attempt + 1);
    }
    await info.attach("unguarded-delete", {
      body: JSON.stringify(
        await page.evaluate(() => window.postFixture.snapshot())
      ),
      contentType: "application/json",
    });
  });
});

test.describe("report concern handoff", () => {
  test.skip(
    !!baseline,
    "Implementation assertions are separate from the historical baseline"
  );
  async function report(page: Page, owner = owners[0], profile = profiles[0]) {
    const post = await open(page, owner, profile);
    const optionsSize = await post
      .getByRole("button", { name: "Post options", exact: true })
      .boundingBox();
    expect(optionsSize?.width).toBeGreaterThanOrEqual(44);
    expect(optionsSize?.height).toBeGreaterThanOrEqual(44);
    await post
      .getByRole("button", { name: "Post options", exact: true })
      .click();
    await page
      .getByRole("dialog", { name: "Post Options", exact: true })
      .getByRole("button", { name: "Report", exact: true })
      .click();
    const dialog = page.getByRole("dialog", {
      name: "Report a concern",
      exact: true,
    });
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAccessibleDescription(
      "Use support to send a concern about this post. Opening this screen or copying its link doesn't send a report."
    );
    return { post, dialog };
  }
  for (const owner of owners)
    for (const profile of [
      profiles[0],
      profiles[1],
      profiles[2],
      profiles[4],
      profiles[5],
      profiles[6],
      ...(owner.name === "Feed" ? [profiles[7], profiles[8]] : []),
    ])
      test(`${owner.name} truthful review and reachable actions ${profile.name}`, async ({
        page,
      }, info) => {
        const { post, dialog } = await report(page, owner, profile);
        await expect(
          page.getByText("Post reported. Thank you for keeping Brack safe.", {
            exact: true,
          })
        ).toHaveCount(0);
        await expect(
          dialog.getByRole("textbox", { name: "Post link", exact: true })
        ).toHaveValue("https://brack-app.com/posts/post-reading");
        await expect(
          dialog.getByRole("link", {
            name: "Contact support",
            exact: true,
          })
        ).toHaveAttribute("href", "/support#contact");
        expect(
          (
            await page.evaluate(() => window.postFixture.snapshot())
          ).calls.filter((row) => row.operation === "support-open")
        ).toHaveLength(0);
        const support = dialog.getByRole("link", {
          name: "Contact support",
          exact: true,
        });
        await expect(support).toHaveAccessibleDescription(
          "Opens the support page; it may open in another tab or app."
        );
        const wordFragments = await support.evaluate((node) =>
          ["Contact", "support"].map((word) => {
            const text = node.firstChild!;
            const start = text.textContent!.indexOf(word);
            const range = document.createRange();
            range.setStart(text, start);
            range.setEnd(text, start + word.length);
            return range.getClientRects().length;
          })
        );
        expect(wordFragments).toEqual([1, 1]);
        const contrast = await support.evaluate((node) => {
          const style = getComputedStyle(node);
          const luminance = (color: string) => {
            const channels = color
              .match(/[\d.]+/g)!
              .slice(0, 3)
              .map(Number)
              .map((value) => {
                const s = value / 255;
                return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
              });
            return (
              channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722
            );
          };
          const foreground = luminance(style.color),
            background = luminance(style.backgroundColor);
          return {
            foreground: style.color,
            background: style.backgroundColor,
            ratio:
              (Math.max(foreground, background) + 0.05) /
              (Math.min(foreground, background) + 0.05),
          };
        });
        expect(contrast.ratio).toBeGreaterThanOrEqual(4.5);
        await info.attach("support-action-contrast", {
          body: JSON.stringify(contrast),
          contentType: "application/json",
        });
        for (const action of [
          dialog.getByRole("button", { name: "Copy post link", exact: true }),
          dialog.getByRole("link", {
            name: "Contact support",
            exact: true,
          }),
          dialog
            .locator(".adaptive-dialog-footer")
            .getByRole("button", { name: "Close", exact: true }),
        ]) {
          await action.scrollIntoViewIfNeeded();
          const target = await action.evaluate((node) => {
            const box = node.getBoundingClientRect();
            return {
              height: box.height,
              clear: node.contains(
                document.elementFromPoint(
                  box.x + box.width / 2,
                  box.y + box.height / 2
                )
              ),
            };
          });
          expect(target.height).toBeGreaterThanOrEqual(44);
          expect(target.clear).toBe(true);
        }
        await info.attach("report-task", {
          body: await page.screenshot({ animations: "disabled" }),
          contentType: "image/png",
        });
        await dialog
          .locator(".adaptive-dialog-footer")
          .getByRole("button", { name: "Close", exact: true })
          .click();
        await expect(dialog).toHaveCount(0);
        await expect(
          post.getByRole("button", { name: "Post options", exact: true })
        ).toBeFocused();
      });

  for (const owner of owners)
    test(`${owner.name} copy failure and single pending copy preserve the same task through resize`, async ({
      page,
    }) => {
      const { dialog } = await report(page, owner);
      await dialog.evaluate((node) => {
        node.dataset.originalTask = "true";
      });
      await page.evaluate(() =>
        window.postFixture.configure("clipboard", "reject")
      );
      await dialog
        .getByRole("button", { name: "Copy post link", exact: true })
        .click();
      await expect(dialog.getByRole("alert")).toContainText(
        "couldn't be copied"
      );
      await expect(
        dialog.getByRole("textbox", { name: "Post link", exact: true })
      ).toBeFocused();
      await expect(
        dialog.getByRole("textbox", { name: "Post link", exact: true })
      ).toHaveAccessibleDescription(
        "The link couldn't be copied. Select the link and copy it with your device's copy action."
      );
      await page.evaluate(() =>
        window.postFixture.configure("clipboard", "defer")
      );
      await dialog
        .getByRole("button", { name: "Copy post link", exact: true })
        .dblclick();
      await expect(
        dialog.getByRole("button", { name: "Copying...", exact: true })
      ).toBeDisabled();
      await page.setViewportSize({ width: 834, height: 1112 });
      await expect(dialog).toHaveAttribute("data-original-task", "true");
      const calls = (
        await page.evaluate(() => window.postFixture.snapshot())
      ).calls.filter((row) => row.operation === "clipboard");
      expect(calls).toHaveLength(2);
      await page.evaluate(() => window.postFixture.settle("clipboard"));
      await expect(dialog.getByRole("status")).toHaveText("Post link copied.");
      await expect(dialog.getByRole("alert")).toHaveCount(0);
      await expect(
        page.getByText("Post reported. Thank you for keeping Brack safe.", {
          exact: true,
        })
      ).toHaveCount(0);
    });

  test("browser support handoff opens separately without submitting or losing the current task", async ({
    page,
    context,
  }) => {
    const { dialog } = await report(page, owners[0], profiles[1]);
    const opened = context.waitForEvent("page");
    await dialog
      .getByRole("link", {
        name: "Contact support",
        exact: true,
      })
      .click();
    const support = await opened;
    await support.waitForURL((url) => url.pathname === "/support", {
      waitUntil: "domcontentloaded",
    });
    await expect(
      support.getByRole("heading", {
        name: "Support destination outside this fixture",
        exact: true,
      })
    ).toBeVisible();
    await support.close();
    await expect(dialog).toBeVisible();
    expect(
      (await page.evaluate(() => window.postFixture.snapshot())).calls.filter(
        (row) => row.operation === "support-open"
      )
    ).toHaveLength(0);
  });

  test("native support handoff uses the existing external opener and leaves the app task available", async ({
    page,
  }) => {
    const { dialog } = await report(page);
    const before = page.url();
    await dialog
      .getByRole("link", {
        name: "Contact support",
        exact: true,
      })
      .click();
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            window.postFixture
              .snapshot()
              .calls.filter((row) => row.operation === "support-open").length
        )
      )
      .toBe(1);
    expect(
      (await page.evaluate(() => window.postFixture.snapshot())).calls.find(
        (row) => row.operation === "support-open"
      )?.id
    ).toBe("https://brack-app.com/support#contact");
    await expect(page).toHaveURL(before);
    await expect(dialog).toBeVisible();
  });

  test("Escape and app Back close only the report task and return focus", async ({
    page,
  }) => {
    const { post, dialog } = await report(page, owners[0], {
      ...profiles[0],
      query: "runtime=android",
    });
    const before = page.url();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(
      post.getByRole("button", { name: "Post options", exact: true })
    ).toBeFocused();
    await post
      .getByRole("button", { name: "Post options", exact: true })
      .click();
    await page
      .getByRole("dialog", { name: "Post Options", exact: true })
      .getByRole("button", { name: "Report", exact: true })
      .click();
    await expect(dialog).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => window.postFixture.native().active))
      .toBe(1);
    await page.evaluate(() => window.postFixture.back());
    await expect(dialog).toHaveCount(0);
    await expect(page).toHaveURL(before);
    await expect(
      post.getByRole("button", { name: "Post options", exact: true })
    ).toBeFocused();
  });

  test("reader changes invalidate the open review and suppress obsolete copy outcomes", async ({
    page,
  }) => {
    const { dialog } = await report(page);
    await page.evaluate(() =>
      window.postFixture.configure("clipboard", "defer")
    );
    await dialog
      .getByRole("button", { name: "Copy post link", exact: true })
      .click();
    await expect(
      dialog.getByRole("button", { name: "Copying...", exact: true })
    ).toBeDisabled();
    await page.evaluate(() => window.postFixture.setAuthResolving(true));
    await expect(dialog).toHaveCount(0);
    await page.evaluate(() => {
      window.postFixture.setAccount("another-reader");
      window.postFixture.setAuthResolving(false);
    });
    await page.evaluate(() => window.postFixture.settle("clipboard"));
    await expect(
      page.getByText("Post link copied.", {
        exact: true,
      })
    ).toHaveCount(0);
    await page.evaluate(() => window.postFixture.setAccount("shell-reader"));
    await expect(
      page.getByRole("dialog", { name: "Report a concern", exact: true })
    ).toHaveCount(0);
  });
  test.describe("touch entry", () => {
    test.use({ hasTouch: true });
    for (const owner of owners)
      test(`${owner.name} opens and closes the concern task by touch`, async ({
        page,
      }) => {
        const post = await open(page, owner);
        await post
          .getByRole("button", { name: "Post options", exact: true })
          .tap();
        await page
          .getByRole("dialog", { name: "Post Options", exact: true })
          .getByRole("button", { name: "Report", exact: true })
          .tap();
        const dialog = page.getByRole("dialog", {
          name: "Report a concern",
          exact: true,
        });
        await expect(dialog).toBeVisible();
        await dialog
          .locator(".adaptive-dialog-footer")
          .getByRole("button", { name: "Close", exact: true })
          .tap();
        await expect(dialog).toHaveCount(0);
        await expect(
          post.getByRole("button", { name: "Post options", exact: true })
        ).toBeFocused();
      });
  });
});
