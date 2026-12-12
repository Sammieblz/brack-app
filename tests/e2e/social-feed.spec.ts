import { expect, test, type Page } from "@playwright/test";
import type {} from "../fixtures/social-feed/main";
const baseline = process.env.F14A_RUN?.startsWith("baseline");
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
const errors = new WeakMap<Page, string[]>();
test.beforeEach(({ page }) => {
  const found: string[] = [];
  errors.set(page, found);
  page.on("pageerror", (error) => found.push(error.message));
});
test.afterEach(({ page }) => expect(errors.get(page)).toEqual([]));
async function open(page: Page, profile = profiles[0], extra = "") {
  await page.setViewportSize(profile);
  await page.goto(`/feed?${profile.query}${extra}`);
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
      return faces.every((fonts) =>
        fonts.some((font) => font.status === "loaded")
      );
    })
  ).toBe(true);
  await expect(
    page.getByRole("link", { name: "A passage to return to", exact: true })
  ).toBeVisible();
}
for (const profile of profiles)
  for (const tab of ["Posts", "Activity"])
    test(`baseline ${tab} ${profile.name}`, async ({ page }, info) => {
      test.skip(!baseline, "Historical source observation");
      await open(page, profile);
      if (tab === "Activity") {
        await page.getByRole("tab", { name: "Activity", exact: true }).click();
        await expect(
          page.getByRole("tabpanel", { name: "Activity", exact: true })
        ).toContainText("Taylor Lane");
      }
      await info.attach("before", {
        body: await page.screenshot({ animations: "disabled" }),
        contentType: "image/png",
      });
    });
test("baseline observes a second activity read owner when the tab opens", async ({
  page,
}, info) => {
  test.skip(!baseline, "Historical source observation");
  await open(page);
  const before = (
    await page.evaluate(() => window.feedFixture.snapshot())
  ).calls.filter((call) => call.operation === "activity").length;
  await page.getByRole("tab", { name: "Activity", exact: true }).click();
  await expect(
    page.getByRole("tabpanel", { name: "Activity", exact: true })
  ).toContainText("Taylor Lane");
  await expect
    .poll(
      async () =>
        (
          await page.evaluate(() => window.feedFixture.snapshot())
        ).calls.filter((call) => call.operation === "activity").length
    )
    .toBeGreaterThan(before);
  await info.attach("read-owners", {
    body: JSON.stringify({
      before,
      after: (await page.evaluate(() => window.feedFixture.snapshot())).calls,
    }),
    contentType: "application/json",
  });
});
test("baseline observes Activity reset after an actual profile visit and Back", async ({
  page,
}) => {
  test.skip(!baseline, "Historical source observation");
  await open(page);
  await page.getByRole("tab", { name: "Activity", exact: true }).click();
  const panel = page.getByRole("tabpanel", { name: "Activity", exact: true });
  // The old decorative badge covers the avatar center. Use its exposed corner
  // only to observe Back; retain the original center-click failure separately.
  await panel
    .getByText("TL", { exact: true })
    .first()
    .click({ position: { x: 6, y: 6 } });
  await expect(page).toHaveURL(/\/users\/reader-one$/);
  await expect(
    page.getByRole("heading", { name: "Taylor Lane", exact: true })
  ).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/feed\?/);
  await expect(
    page.getByRole("tab", { name: "Posts", exact: true })
  ).toHaveAttribute("aria-selected", "true");
});
test("baseline observes a loaded post window reset after actual detail and Back", async ({
  page,
}, info) => {
  test.skip(!baseline, "Historical source observation");
  await open(page, profiles[0], "&many");
  await page
    .getByRole("button", { name: "Load more posts", exact: true })
    .click();
  const destination = page.getByRole("link", {
    name: "Reading conversation 35",
    exact: true,
  });
  await expect(destination).toBeVisible();
  const before = await page
    .locator("[data-app-scroll-container]")
    .evaluate((node) => node.scrollTop);
  await destination.click();
  await expect(page).toHaveURL(/\/posts\/feed-post-34$/);
  await expect(
    page.getByRole("link", { name: "Reading conversation 35", exact: true })
  ).toBeVisible();
  await page.goBack();
  await expect(
    page.getByRole("link", { name: "A passage to return to", exact: true })
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Reading conversation 35", exact: true })
  ).toHaveCount(0);
  await info.attach("lost-window", {
    body: JSON.stringify({
      before,
      after: await page
        .locator("[data-app-scroll-container]")
        .evaluate((node) => node.scrollTop),
      calls: (await page.evaluate(() => window.feedFixture.snapshot())).calls,
    }),
    contentType: "application/json",
  });
});

test.describe("reconstructed feed", () => {
  test.skip(!!baseline, "Final assertions run against reconstructed source");
  test.describe("touch and keyboard destinations", () => {
    test.use({ hasTouch: true });
    test("center tap and Enter activate the named profile without conflicting gesture handlers", async ({
      page,
    }) => {
      await open(page);
      await page.getByRole("tab", { name: "Activity", exact: true }).tap();
      const panel = page.getByRole("tabpanel", {
        name: "Activity",
        exact: true,
      });
      const profile = panel
        .getByRole("link", { name: "Taylor Lane", exact: true })
        .first();
      await expect(panel.locator("a a,a button,button a")).toHaveCount(0);
      await profile.tap();
      await expect(
        page.getByRole("heading", { name: "Taylor Lane", exact: true })
      ).toBeVisible();
      await page.goBack();
      await expect(
        page.getByRole("tab", { name: "Activity", exact: true })
      ).toHaveAttribute("aria-selected", "true");
      await profile.focus();
      await page.keyboard.press("Enter");
      await expect(
        page.getByRole("heading", { name: "Taylor Lane", exact: true })
      ).toBeVisible();
    });
  });
  for (const profile of profiles)
    test(`composition ${profile.name}`, async ({ page }, info) => {
      await open(page, profile);
      await expect(page.getByRole("main")).toHaveCount(1);
      await expect(
        page.getByRole("heading", { name: "Feed", exact: true })
      ).toBeVisible();
      await expect(
        page.getByText("Community pulse", { exact: true })
      ).toHaveCount(0);
      for (const tab of ["Posts", "Activity"]) {
        await page.getByRole("tab", { name: tab, exact: true }).click();
        const panel = page.getByRole("tabpanel", { name: tab, exact: true });
        await expect(panel).toBeVisible();
        const measurements = await panel.evaluate((node) => ({
          root: [document.documentElement.scrollWidth, innerWidth],
          rows: node.querySelectorAll("article").length,
          overflow: [
            ...node.querySelectorAll<HTMLElement>(
              ".activity-entry,.activity-book-text,.feed-controls"
            ),
          ]
            .filter((row) => row.scrollWidth > row.clientWidth + 1)
            .map((row) => row.className),
          typography: [
            ...node.querySelectorAll<HTMLElement>(
              ".activity-avatar-fallback,.activity-name,.activity-book-title,.activity-time,time"
            ),
          ]
            .slice(0, 5)
            .map((row) => {
              const style = getComputedStyle(row);
              return {
                selector: row.className,
                foreground: style.color,
                background: style.backgroundColor,
                font: style.fontFamily,
                size: style.fontSize,
              };
            }),
        }));
        expect(measurements.root[0]).toBeLessThanOrEqual(
          measurements.root[1] + 1
        );
        expect(measurements.overflow).toEqual([]);
        if (tab === "Activity") {
          await expect(panel.getByRole("article")).toHaveCount(7);
          const link = panel
            .getByRole("link", { name: "Taylor Lane", exact: true })
            .first();
          const box = await link.boundingBox();
          expect(box?.height).toBeGreaterThanOrEqual(44);
          await expect(link).toHaveAttribute("href", "/users/reader-one");
          const wordLines = await panel.locator(".activity-name").first().evaluate(node => {
            const range = document.createRange();
            range.setStart(node.firstChild!, 0);
            range.setEnd(node.firstChild!, "Taylor".length);
            return range.getClientRects().length;
          });
          expect(wordLines, "The author's first name stays whole at enlarged text").toBe(1);
          await expect(
            panel.locator(".animate-pulse,.animate-fade-in,.hover-scale")
          ).toHaveCount(0);
        }
        await info.attach(`${tab}-measurement`, {
          body: JSON.stringify(measurements),
          contentType: "application/json",
        });
        await info.attach(`after-${tab}`, {
          body: await page.screenshot({ animations: "disabled" }),
          contentType: "image/png",
        });
        if (tab === "Activity" && /200/.test(profile.name)) {
          const book = panel
            .getByRole("link", {
              name: "Find A Room of One's Own",
              exact: true,
            })
            .first();
          await book.scrollIntoViewIfNeeded();
          const target = await book.evaluate((node) => {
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
          await info.attach("large-text-reading-target", {
            body: JSON.stringify(target),
            contentType: "application/json",
          });
          await info.attach(`after-${tab}-reading`, {
            body: await page.screenshot({ animations: "disabled" }),
            contentType: "image/png",
          });
        }
      }
    });

  test("Activity uses one controller and center-tap profile returns to the same tab", async ({
    page,
  }, info) => {
    await open(page);
    const count = async () =>
      (await page.evaluate(() => window.feedFixture.snapshot())).calls.filter(
        (row) => row.operation === "activity"
      ).length;
    const before = await count();
    await page.getByRole("tab", { name: "Activity", exact: true }).click();
    const panel = page.getByRole("tabpanel", { name: "Activity", exact: true });
    await expect(panel.getByRole("article")).toHaveCount(7);
    expect(await count()).toBe(before);
    await panel
      .getByRole("link", { name: "Taylor Lane", exact: true })
      .first()
      .click();
    await expect(
      page.getByRole("heading", { name: "Taylor Lane", exact: true })
    ).toBeVisible();
    await page.goBack();
    await expect(
      page.getByRole("tab", { name: "Activity", exact: true })
    ).toHaveAttribute("aria-selected", "true");
    await expect(panel.getByRole("article")).toHaveCount(7);
    await info.attach("controller-count", {
      body: JSON.stringify({ before, afterBack: await count() }),
      contentType: "application/json",
    });
  });

  test("opaque pages and scroll survive actual post detail and Back", async ({
    page,
  }) => {
    await open(page, profiles[0], "&many");
    await page
      .getByRole("button", { name: "Load more posts", exact: true })
      .click();
    const destination = page.getByRole("link", {
      name: "Reading conversation 35",
      exact: true,
    });
    await destination.scrollIntoViewIfNeeded();
    const scroll = page.locator("[data-app-scroll-container]");
    const before = await scroll.evaluate((node) => node.scrollTop);
    expect(before).toBeGreaterThan(500);
    await destination.click();
    await expect(page).toHaveURL(/\/posts\/feed-post-34$/);
    await expect(
      page.getByRole("link", { name: "Reading conversation 35", exact: true })
    ).toBeVisible();
    await page.goBack();
    await expect(destination).toBeVisible();
    await expect
      .poll(() => scroll.evaluate((node) => node.scrollTop))
      .toBeGreaterThan(before - 100);
    const calls = (
      await page.evaluate(() => window.feedFixture.snapshot())
    ).calls.filter((row) => row.operation === "posts");
    expect(calls.at(-1)?.cursor).toBe("cursor:20");
    await expect(
      page
        .getByRole("tabpanel", { name: "Posts", exact: true })
        .getByRole("article")
    ).toHaveCount(40);
  });

  test("activity book links use catalog intent and review uses actual destination", async ({
    page,
    context,
  }) => {
    await open(page);
    await page.getByRole("tab", { name: "Activity", exact: true }).click();
    const panel = page.getByRole("tabpanel", { name: "Activity", exact: true });
    const book = panel
      .getByRole("link", { name: "Find A Room of One's Own", exact: true })
      .first();
    await expect(book).toHaveAttribute("href", /\/add-book\?query=A%20Room/);
    await expect(panel.locator('a[href="/book/friend-book"]')).toHaveCount(0);
    const newPage = context.waitForEvent("page");
    await book.click({ modifiers: ["ControlOrMeta"] });
    const catalog = await newPage;
    const popupErrors: string[] = [];
    catalog.on("pageerror", (error) => popupErrors.push(error.message));
    await catalog.bringToFront();
    await catalog.waitForURL(url => url.pathname === "/add-book", { waitUntil: "domcontentloaded" });
    await expect(catalog.locator("html")).toHaveAttribute(
      "data-fixture-ready",
      "true",
      { timeout: 15_000 }
    );
    await expect(
      catalog.getByRole("heading", {
        name: "Catalog intent outside this fixture",
      })
    ).toBeVisible();
    expect(popupErrors).toEqual([]);
    await catalog.close();
    await panel.getByRole("link", { name: "Read review", exact: true }).click();
    await expect(page).toHaveURL(/\/reviews\/review-one$/);
    await expect(
      page.getByRole("heading", { name: /review/i }).first()
    ).toBeVisible();
    await page.goBack();
    await expect(
      page.getByRole("tab", { name: "Activity", exact: true })
    ).toHaveAttribute("aria-selected", "true");
  });

  test("refresh acts on the visible activity and retains rows on failure", async ({
    page,
  }) => {
    await open(page);
    await page.getByRole("tab", { name: "Activity", exact: true }).click();
    const before = (await page.evaluate(() => window.feedFixture.snapshot()))
      .calls;
    await page.evaluate(() =>
      window.feedFixture.configure("activity", "reject")
    );
    await page.getByRole("button", { name: "Refresh", exact: true }).click();
    await expect(page.getByRole("alert")).toContainText(
      "couldn't load activity"
    );
    await expect(
      page
        .getByRole("tabpanel", { name: "Activity", exact: true })
        .getByRole("article")
    ).toHaveCount(7);
    const after = (await page.evaluate(() => window.feedFixture.snapshot()))
      .calls;
    expect(after.filter((row) => row.operation === "posts").length).toBe(
      before.filter((row) => row.operation === "posts").length
    );
    expect(after.filter((row) => row.operation === "activity").length).toBe(
      before.filter((row) => row.operation === "activity").length + 1
    );
    await page.evaluate(() =>
      window.feedFixture.configure("activity", "resolve")
    );
    await page.getByRole("button", { name: "Try again", exact: true }).click();
    await expect(page.getByRole("alert")).toHaveCount(0);
  });

  test("refresh stages new posts without moving the reading position", async ({
    page,
  }) => {
    await open(page, profiles[0], "&many");
    const scroll = page.locator("[data-app-scroll-container]");
    const destination = page.getByRole("link", {
      name: "Reading conversation 4",
      exact: true,
    });
    await destination.scrollIntoViewIfNeeded();
    const anchor = page.locator('[data-social-item="feed-post-3"]');
    const before = (await anchor.boundingBox())!.y;
    await destination.click();
    await expect(page).toHaveURL(/\/posts\/feed-post-3$/);
    await page.evaluate(() => window.feedFixture.prepend());
    await page.goBack();
    await expect(
      page.getByRole("button", { name: "Show 1 new post", exact: true })
    ).toBeAttached();
    await expect(
      page.getByRole("link", { name: "New conversation 1", exact: true })
    ).toHaveCount(0);
    expect(await scroll.evaluate((node) => node.scrollTop)).toBeGreaterThan(
      600
    );
    expect(Math.abs((await anchor.boundingBox())!.y - before)).toBeLessThan(2);
    await page
      .getByRole("button", { name: "Show 1 new post", exact: true })
      .click();
    await expect(
      page.getByRole("link", { name: "New conversation 1", exact: true })
    ).toBeVisible();
    await expect.poll(() => scroll.evaluate((node) => node.scrollTop)).toBe(0);
  });

  test("access rejection removes cached rows; loading and a replacement reader mask old rows", async ({
    page,
  }) => {
    await open(page);
    await page.evaluate(() =>
      window.feedFixture.configure("posts", "forbidden")
    );
    await page.getByRole("button", { name: "Refresh", exact: true }).click();
    await expect(
      page.getByRole("link", { name: "A passage to return to", exact: true })
    ).toHaveCount(0);
    await expect(page.getByRole("alert")).toContainText("couldn't load posts");
    await page.evaluate(() => {
      window.feedFixture.configure("posts", "defer");
      window.feedFixture.setAuthResolving(true);
    });
    await expect(
      page
        .getByRole("tabpanel", { name: "Posts", exact: true })
        .getByRole("article")
    ).toHaveCount(0);
    await page.evaluate(() => {
      window.feedFixture.setAccount("another-reader");
      window.feedFixture.setAuthResolving(false);
    });
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            window.feedFixture
              .snapshot()
              .pending.filter((row) => row.operation === "posts").length
        )
      )
      .toBeGreaterThan(0);
    await expect(
      page.getByRole("link", { name: "A passage to return to", exact: true })
    ).toHaveCount(0);
    await page.evaluate(() => window.feedFixture.settle("posts"));
    await expect(
      page.getByRole("link", { name: "A passage to return to", exact: true })
    ).toBeVisible();
  });

  test("social-off keeps the production gate", async ({ page }) => {
    await page.goto("/feed?runtime=ios&social=off");
    await expect(
      page.getByRole("heading", { name: "Dashboard outside this fixture" })
    ).toBeVisible();
    await expect(
      page.getByRole("tab", { name: "Posts", exact: true })
    ).toHaveCount(0);
  });

  test("initial failure, explicit retry, loaded empty refresh and malformed activity stay distinct", async ({
    page,
  }) => {
    await page.goto("/feed?runtime=ios&posts=reject&empty");
    await expect(page.getByRole("alert")).toContainText("couldn't load posts");
    await expect(page.getByText("No posts yet", { exact: true })).toHaveCount(
      0
    );
    await page.evaluate(() => window.feedFixture.configure("posts", "resolve"));
    await page.getByRole("button", { name: "Try again", exact: true }).click();
    await expect(page.getByText("No posts yet", { exact: true })).toBeVisible();
    await page.evaluate(() => window.feedFixture.configure("posts", "defer"));
    await page.getByRole("button", { name: "Refresh", exact: true }).click();
    await expect(page.getByText("No posts yet", { exact: true })).toBeVisible();
    await expect(page.locator('[data-skeleton="post"]')).toHaveCount(0);
    await page.evaluate(() => window.feedFixture.settle("posts"));
    await open(page, profiles[0], "&malformed");
    await page.getByRole("tab", { name: "Activity", exact: true }).click();
    const panel = page.getByRole("tabpanel", { name: "Activity", exact: true });
    await expect(panel.getByRole("article")).toHaveCount(8);
    await expect(
      panel.getByText("Date unavailable", { exact: true })
    ).toHaveCount(2);
    await expect(
      panel.getByRole("article", {
        name: "A reader: Shared reading activity",
        exact: true,
      })
    ).toBeAttached();
    await expect(panel.locator('a[href="/users/"]')).toHaveCount(0);
    await expect(panel.locator('img[src="/missing-cover.png"]')).toHaveCount(0);
    await expect(panel).not.toContainText("NaN");
    await expect(panel).not.toContainText("[object Object]");
  });

  for (const operation of ["posts", "activity"] as const)
    test(`${operation} retries its opaque failed page without duplicates and reaches the end`, async ({
      page,
    }) => {
      await open(page, profiles[0], "&many");
      if (operation === "activity")
        await page.getByRole("tab", { name: "Activity", exact: true }).click();
      const panel = page.getByRole("tabpanel", {
        name: operation === "posts" ? "Posts" : "Activity",
        exact: true,
      });
      const more = page.getByRole("button", {
        name: operation === "posts" ? "Load more posts" : "Load more activity",
        exact: true,
      });
      await page.evaluate(
        (operation) =>
          window.feedFixture.configure(operation, "reject", "cursor:20"),
        operation
      );
      await more.click();
      await expect(page.getByRole("alert")).toContainText(
        `couldn't load more ${operation}`
      );
      await expect(panel.getByRole("article")).toHaveCount(20);
      await page.evaluate(
        (operation) =>
          window.feedFixture.configure(operation, "defer", "cursor:20"),
        operation
      );
      await page
        .getByRole("button", { name: "Try again", exact: true })
        .click();
      await expect(
        panel.getByRole("button", { name: "Loading...", exact: true })
      ).toBeDisabled();
      await page.evaluate(
        (operation) => window.feedFixture.settle(operation, true, "cursor:20"),
        operation
      );
      await expect(panel.getByRole("article")).toHaveCount(40);
      await more.click();
      await expect(panel.getByRole("article")).toHaveCount(45);
      await expect(more).toHaveCount(0);
      const ids = await panel
        .locator("[data-social-item]")
        .evaluateAll((nodes) =>
          nodes.map((node) => (node as HTMLElement).dataset.socialItem)
        );
      expect(new Set(ids).size).toBe(45);
    });

  test("comment task and post task keep their DOM and drafts through tabs and width changes; publish once refreshes visible activity", async ({
    page,
  }) => {
    await open(page);
    const first = page
      .getByRole("tabpanel", { name: "Posts", exact: true })
      .getByRole("article")
      .first();
    await first
      .getByRole("button", { name: "Comments, 0", exact: true })
      .click();
    const comment = first.getByRole("textbox", {
      name: "Comment",
      exact: true,
    });
    await comment.fill("Keep this thoughtful comment");
    await comment.evaluate((node) => {
      node.dataset.originalTask = "true";
    });
    await page.getByRole("tab", { name: "Activity", exact: true }).click();
    await page.setViewportSize({ width: 834, height: 1112 });
    await page.getByRole("tab", { name: "Posts", exact: true }).click();
    await expect(comment).toHaveValue("Keep this thoughtful comment");
    await expect(comment).toHaveAttribute("data-original-task", "true");
    await page.getByRole("tab", { name: "Activity", exact: true }).click();
    await page
      .getByRole("button", { name: "Create post", exact: true })
      .click();
    const dialog = page.getByRole("dialog", {
      name: "Create a Post",
      exact: true,
    });
    const title = dialog.getByRole("textbox", { name: "Title *", exact: true });
    await title.fill("A new reading conversation");
    await title.evaluate((node) => {
      node.dataset.originalTask = "true";
    });
    await dialog
      .getByRole("textbox", { name: "Content *", exact: true })
      .fill("A complete thought to share with readers.");
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(title).toHaveAttribute("data-original-task", "true");
    await page.evaluate(() =>
      window.feedFixture.configureMutation("post-create", "reject")
    );
    await dialog
      .getByRole("button", { name: "Publish Post", exact: true })
      .click();
    await expect(title).toHaveValue("A new reading conversation");
    await expect(
      dialog.getByRole("button", { name: "Publish Post", exact: true })
    ).toBeEnabled();
    await page.evaluate(() =>
      window.feedFixture.configureMutation("post-create", "defer")
    );
    await dialog
      .getByRole("button", { name: "Publish Post", exact: true })
      .click();
    await expect(
      dialog.getByRole("button", { name: "Publishing...", exact: true })
    ).toBeDisabled();
    await page.evaluate(() =>
      window.feedFixture.settleMutation("post-create", "resolve")
    );
    await expect(dialog).toHaveCount(0);
    await expect(
      page.getByRole("tabpanel", { name: "Activity", exact: true })
    ).toContainText("Reading milestone 1");
    const writes = (
      await page.evaluate(() => window.feedFixture.mutationSnapshot())
    ).calls.filter((row) => row.operation === "post-create");
    expect(writes).toHaveLength(2); // One rejected attempt and one confirmed attempt.
    expect(
      (await page.evaluate(() => window.feedFixture.snapshot())).posts.filter(
        (row) => row.title === "A new reading conversation"
      )
    ).toHaveLength(1);
  });
});
