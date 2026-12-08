import { expect, test, type Locator, type Page } from "@playwright/test";
import type {} from "../fixtures/home/main";
for (const width of [390, 834])
  test(`baseline Home ${width}`, async ({ page }, info) => {
    test.skip(
      !process.env.F13A_RUN?.startsWith("baseline"),
      "Historical baseline"
    );
    await page.setViewportSize({ width, height: width === 390 ? 844 : 1112 });
    await page.goto("/dashboard?populated&runtime=ios");
    await expect(page.locator("html")).toHaveAttribute(
      "data-fixture-ready",
      "true"
    );
    await expect(
      page.getByRole("heading", {
        name: "The Left Hand of Darkness",
        exact: true,
      })
    ).toBeVisible();
    await page.evaluate(async () => {
      await Promise.all(
        ["Inter", "Merriweather", "Playfair Display"].map((face) =>
          document.fonts.load(`16px "${face}"`)
        )
      );
      await document.fonts.ready;
    });
    await info.attach("Home-start", {
      body: await page.screenshot(),
      contentType: "image/png",
    });
    await page
      .getByRole("heading", { name: "Progress pulse", exact: true })
      .scrollIntoViewIfNeeded();
    await info.attach("Home-summary", {
      body: await page.screenshot(),
      contentType: "image/png",
    });
    await info.attach("fixture-render-profile", {
      body: JSON.stringify(await page.evaluate(() => window.home!.profile())),
      contentType: "application/json",
    });
  });

const focus = (page: Page) =>
  page.getByRole("article", { name: "Current reading focus", exact: true });
const primary = (page: Page) =>
  focus(page).getByRole("button", { name: "Start reading", exact: true });
const logger = (page: Page) =>
  page.getByRole("dialog", { name: "Log reading progress", exact: true });
const errors = new WeakMap<Page, string[]>();
test.beforeEach(({ page }, info) => {
  test.skip(
    process.env.F13A_RUN?.startsWith("baseline") &&
      !info.title.startsWith("baseline Home"),
    "Historical baseline capture only"
  );
  const list: string[] = [];
  errors.set(page, list);
  page.on("pageerror", (e) => list.push(e.message));
});
test.afterEach(async ({ page }, info) => {
  if (process.env.F13A_RUN?.startsWith("baseline")) return;
  await info.attach("Home-boundary-evidence", {
    body: JSON.stringify(
      await page
        .evaluate(() => ({
          home: window.home?.snapshot(),
          sessions: window.home?.sessions.snapshot(),
          capture: window.readingCapture?.snapshot(),
          profile: window.home?.profile(),
        }))
        .catch(() => null)
    ),
    contentType: "application/json",
  });
  expect(errors.get(page) ?? []).toEqual([]);
});
async function open(page: Page, query = "", width = 390, height = 844) {
  await page.setViewportSize({ width, height });
  const params = new URLSearchParams(query);
  params.set("populated", "");
  if (!params.has("runtime")) params.set("runtime", "ios");
  if (!params.has("timer")) params.set("timer", "none");
  await page.goto(`/dashboard?${params}`);
  await expect(page.locator("html")).toHaveAttribute(
    "data-fixture-ready",
    "true"
  );
  await expect
    .poll(() => page.evaluate(() => window.home!.timer().isStarting))
    .toBe(false);
  if (
    !["loading", "empty", "no-current", "error"].includes(
      params.get("scene") ?? ""
    ) &&
    !params.has("authLoading")
  )
    await expect(focus(page)).toBeVisible();
}
async function usable(action: Locator, viewportRatio = 1) {
  await action.scrollIntoViewIfNeeded();
  await expect(action).toBeInViewport({ ratio: viewportRatio });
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
async function fonts(page: Page) {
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

test("reading leads the phone and starts one actual timer before pause and resume", async ({
  page,
}) => {
  await open(page);
  await expect(primary(page)).toBeInViewport({ ratio: 1 });
  expect(
    await primary(page).evaluate((node) =>
      Boolean(
        node.compareDocumentPosition(
          document.querySelector('[aria-label="Reader progress"]')!
        ) & Node.DOCUMENT_POSITION_FOLLOWING
      )
    )
  ).toBe(true);
  await page.evaluate(() =>
    window.home!.sessions.configure("identity", "defer")
  );
  await primary(page).dblclick();
  await expect
    .poll(() =>
      page.evaluate(() =>
        window
          .home!.sessions.snapshot()
          .pending.some((p) => p.operation === "identity")
      )
    )
    .toBe(true);
  await expect(
    focus(page).getByRole("button", { name: "Starting…", exact: true })
  ).toBeDisabled();
  expect(
    await page.evaluate(
      () =>
        window
          .home!.sessions.snapshot()
          .calls.filter((c) => c.operation === "identity").length
    )
  ).toBe(1);
  await page.evaluate(() =>
    window.home!.sessions.settle("identity", "resolve")
  );
  await expect(
    focus(page).getByRole("button", { name: "Pause reading", exact: true })
  ).toBeVisible();
  await focus(page)
    .getByRole("button", { name: "Pause reading", exact: true })
    .click();
  await expect
    .poll(() => page.evaluate(() => window.home!.timer().isRunning))
    .toBe(false);
  await focus(page)
    .getByRole("button", { name: "Resume reading", exact: true })
    .click();
  await expect
    .poll(() => page.evaluate(() => window.home!.timer().isRunning))
    .toBe(true);
  expect(await page.evaluate(() => window.home!.timer().bookId)).toBe("book-1");
});

test("another open session remains explicit without a conflicting Start action", async ({
  page,
}) => {
  await open(page, "timer=paused&primary=book-2");
  const active = page.getByRole("complementary", {
    name: "Your open reading session",
    exact: true,
  });
  await expect(active).toContainText("The Left Hand of Darkness");
  await expect(primary(page)).toHaveCount(0);
  await active
    .getByRole("button", { name: "Resume active session", exact: true })
    .click();
  await expect
    .poll(() => page.evaluate(() => window.home!.timer().isRunning))
    .toBe(true);
  expect(await page.evaluate(() => window.home!.timer().bookId)).toBe("book-1");
  await expect(
    focus(page).getByRole("link", { name: "Open book", exact: true })
  ).toHaveAttribute("href", "/book/book-2");
});

test("progress capture saves through the real Home invoker and updates its saved place", async ({
  page,
}) => {
  await open(page);
  const invoker = focus(page).getByRole("button", {
    name: "Log progress",
    exact: true,
  });
  await invoker.click();
  await expect(logger(page)).toBeVisible();
  await logger(page).getByLabel("Page reached", { exact: true }).fill("72");
  await logger(page)
    .getByRole("button", { name: "Save progress", exact: true })
    .click();
  await expect(logger(page)).toHaveCount(0);
  await expect(focus(page)).toContainText("Page 72 of 300");
  await expect(invoker).toBeFocused();
  expect(
    await page.evaluate(
      () =>
        window.readingCapture
          .snapshot()
          .outbox.filter((row) => row.entity === "progress_logs").length
    )
  ).toBe(1);
});

test("frozen session remains a review task and retry does not repeat saved time", async ({
  page,
}) => {
  await open(page, "timer=paused");
  await page.evaluate(() => {
    window.readingCapture.patchBook("book-1", {
      status: "to_read",
      date_started: null,
    });
    window.readingCapture.configure("book", "reject");
  });
  await page
    .getByRole("button", { name: "Open timer details", exact: true })
    .click();
  const detail = page.getByRole("dialog", {
    name: "Reading session",
    exact: true,
  });
  await detail
    .getByRole("button", { name: "Finish session", exact: true })
    .click();
  const review = page.getByRole("dialog", {
    name: "Finish reading",
    exact: true,
  });
  await review
    .getByRole("button", { name: "Save session", exact: true })
    .click();
  await expect(review.getByRole("alert")).toContainText(
    "Your reading time is saved on this device"
  );
  await review.getByRole("button", { name: "Close", exact: true }).click();
  await expect(
    focus(page).getByRole("button", {
      name: "Session needs review",
      exact: true,
    })
  ).toBeDisabled();
  expect(
    await page.evaluate(() => window.home!.sessions.snapshot().outbox.length)
  ).toBe(1);
  await page.evaluate(() => window.readingCapture.configure("book", "resolve"));
  await page
    .getByRole("button", { name: "Open timer details", exact: true })
    .click();
  await review.getByRole("button", { name: "Retry save", exact: true }).click();
  await expect(review).toHaveCount(0);
  expect(
    await page.evaluate(() => window.home!.sessions.snapshot().outbox.length)
  ).toBe(1);
});

test("Goals invoker, dialog and nested create draft survive all header boundaries", async ({
  page,
}) => {
  await open(page, "runtime=android");
  const trigger = page.getByRole("button", { name: "Goals", exact: true });
  const original = await trigger.elementHandle();
  await trigger.click();
  await page
    .getByRole("dialog", { name: "Reading Goals", exact: true })
    .getByRole("button", { name: "Create Goal", exact: true })
    .click();
  const create = page.getByRole("dialog", {
    name: "Create New Goal",
    exact: true,
  });
  const target = create.getByRole("spinbutton", {
    name: "Target",
    exact: true,
  });
  await target.fill("52");
  await target.focus();
  const field = await target.elementHandle();
  for (const width of [767, 768, 834, 1024, 1280, 320, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    expect(await original!.evaluate((node) => node.isConnected)).toBe(true);
    expect(
      await field!.evaluate((node) => node === document.activeElement)
    ).toBe(true);
    await expect(target).toHaveValue("52");
  }
  await expect
    .poll(() => page.evaluate(() => window.home!.native().active))
    .toBe(1);
  await page.evaluate(() => window.home!.back());
  await expect(create.getByRole('region', {name:'Discard goal draft confirmation'})).toBeVisible();
  await expect(target).toHaveValue('52');
  await create.getByRole('button', {name:'Discard draft',exact:true}).click();
  await expect(create).toHaveCount(0);
  await page.evaluate(() => window.home!.back());
  await expect(
    page.getByRole("dialog", { name: "Reading Goals", exact: true })
  ).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test("expanded book context returns from the actual Book Detail route", async ({
  page,
}) => {
  await open(page);
  await page.getByText("Other current books (2)", { exact: true }).click();
  const book = page.getByRole("link", { name: /^A Psalm for the Wild-Built/ });
  await book.click();
  await expect(page).toHaveURL(/\/book\/book-2/);
  await expect(
    page.getByRole("tab", { name: "Overview", exact: true })
  ).toBeVisible();
  await page.getByRole("button", { name: "Go back", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(book).toBeVisible();
  await expect(
    page.locator("details").filter({
      has: page.getByText("Other current books (2)", { exact: true }),
    })
  ).toHaveAttribute("open", "");
});

test("Journey remains an explicit path to the real Daily Focus progress editor", async ({
  page,
}) => {
  await open(page);
  await page.getByText("Journey details", { exact: true }).click();
  const quest = page
    .getByRole("heading", { name: "A few more pages", exact: true })
    .locator("..")
    .locator("..");
  const button = quest.getByRole("button", {
    name: "Log progress",
    exact: true,
  });
  await usable(button);
  await button.click();
  await expect(logger(page)).toBeVisible();
  await logger(page)
    .getByRole("button", { name: "Close", exact: true })
    .click();
  await expect(button).toBeFocused();
});

for (const scene of [
  "cached",
  "refresh-error",
  "journey-error",
  "expired",
  "provisional",
  "refreshing",
] as const)
  test(`available book survives ${scene}`, async ({ page }) => {
    await open(page, `scene=${scene}`);
    await expect(primary(page)).toBeEnabled();
    if (scene === "refresh-error") {
      await expect(page.getByRole("alert")).toContainText("last loaded book");
      await page
        .getByRole("button", { name: "Try again", exact: true })
        .click();
      await expect(page.getByRole("alert")).toHaveCount(0);
    }
    if (scene === "journey-error")
      await expect(
        page.getByText("Reader Journey is unavailable", { exact: true })
      ).toBeVisible();
    if (scene === "expired") {
      await page.getByText("Journey details", { exact: true }).click();
      await expect(
        page.getByRole("heading", { name: /Reconnect for today/ })
      ).toBeVisible();
    }
    if (scene === "provisional")
      await expect(
        page.getByRole("status").filter({ hasText: "Sync pending" })
      ).toBeVisible();
  });

test("initial loading and error preserve Home navigation and retry", async ({
  page,
}) => {
  await open(page, "scene=loading");
  await expect(focus(page)).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Home", exact: true })
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Menu", exact: true })
  ).toBeVisible();
  await page.evaluate(() => window.home!.scene("error"));
  await expect(page.getByRole("alert")).toContainText("couldn’t load");
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(focus(page)).toBeVisible();
});
test("auth loading masks owned reading and returns through the existing provider", async ({
  page,
}) => {
  await open(page, "authLoading");
  await expect(page.getByRole("main")).toHaveCount(1);
  await expect(
    page.getByRole("button", { name: "Notifications", exact: true })
  ).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Home", exact: true })
  ).toBeVisible();
  await expect(
    page.getByRole("heading", {
      name: "The Left Hand of Darkness",
      exact: true,
    })
  ).toHaveCount(0);
  await page.evaluate(() => window.home!.setLoading(false));
  await expect(focus(page)).toBeVisible();
});
for (const scene of ["empty", "no-current"] as const)
  test(`honest ${scene} reading state`, async ({ page }) => {
    await open(page, `scene=${scene}`);
    await expect(focus(page)).toHaveCount(0);
    await expect(
      page.getByRole("heading", {
        name:
          scene === "empty" ? "Add your first book" : "Choose your next read",
        exact: true,
      })
    ).toBeVisible();
    await expect(
      page.getByRole("button", {
        name: scene === "empty" ? "Add book" : "Open library",
        exact: true,
      })
    ).toBeEnabled();
  });
test("unknown page totals do not become a percentage and gamification can stay off", async ({
  page,
}) => {
  await open(page, "scene=unknown-pages&gamification=off&noGoal");
  await expect(focus(page)).toContainText("Page 42 · Total pages not set");
  await expect(focus(page).getByRole("progressbar")).toHaveCount(0);
  await expect(
    page.getByRole("region", { name: "Reader progress", exact: true })
  ).toHaveCount(0);
  await expect(page.getByText("Journey details", { exact: true })).toHaveCount(
    0
  );
  await expect(
    page.getByRole("link", { name: "History", exact: true })
  ).toHaveAttribute("href", "/history");
});
test("setup stays available after the reading action and goal shows target rather than all-time progress", async ({
  page,
}) => {
  await open(page, "setup");
  const setup = page.getByRole("heading", {
    name: "Complete your setup",
    exact: true,
  });
  await expect(setup).toBeVisible();
  expect(
    await setup.evaluate((node) =>
      Boolean(
        document
          .querySelector('[aria-label="Current reading focus"]')!
          .compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING
      )
    )
  ).toBe(true);
  const goal = page.getByRole("region", {
    name: "Reading progress and goals",
    exact: true,
  });
  await expect(goal).toContainText("Target: 24 books");
  await expect(goal).not.toContainText("12 of 24");
  await expect(
    goal.getByRole("link", { name: "Manage goals", exact: true })
  ).toHaveAttribute("href", "/goals-management");
});

test("account replacement suppresses an obsolete pending timer start", async ({
  page,
}) => {
  await open(page);
  await page.evaluate(() =>
    window.home!.sessions.configure("identity", "defer")
  );
  await primary(page).click();
  await expect
    .poll(() =>
      page.evaluate(() =>
        window
          .home!.sessions.snapshot()
          .pending.some((p) => p.operation === "identity")
      )
    )
    .toBe(true);
  await page.evaluate(() => window.home!.library.setAccount("other-reader"));
  await page.evaluate(() =>
    window.home!.sessions.settle("identity", "resolve")
  );
  await expect
    .poll(() => page.evaluate(() => window.home!.timer().isVisible))
    .toBe(false);
  expect(
    await page.evaluate(() => window.home!.sessions.snapshot().outbox.length)
  ).toBe(0);
});

test("offscreen reward target uses a visible exact-amount notice", async ({
  page,
}, info) => {
  await open(page, "", 390, 480);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.evaluate(() => window.home!.publishReward());
  const notice = page.locator('[data-reward-presentation="notice"]');
  await expect(notice).toBeVisible();
  await expect(notice).toContainText("+10");
  await info.attach("reward-notice", {
    body: await page.screenshot(),
    contentType: "image/png",
  });
  await expect(
    page.getByRole("status").filter({ hasText: "+10 Ink" })
  ).toHaveCount(1);
  await expect(page.locator('[data-reward-hud-value="ink"]')).toContainText(
    "50 Ink"
  );
});
test("scrolling cancels reward travel into a notice without duplicate amounts", async ({
  page,
}) => {
  await open(page, "", 834, 1112);
  await fonts(page);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const hud = page.locator('[data-reward-hud-target="ink"]');
  // The rounded HUD grid clips a fractional edge in WebKit. All nine hit points
  // still must be clear; primary action buttons retain a full viewport check.
  await usable(hud, 0.999);
  await page.evaluate(() => window.home!.publishReward());
  await expect(page.locator('[data-reward-presentation="flight"]')).toHaveCount(
    1
  );
  await page.locator("[data-app-scroll-container]").evaluate((node) => {
    node.scrollTop += 80;
    node.dispatchEvent(new Event("scroll"));
  });
  await expect(
    page.locator('[data-reward-presentation="notice"]')
  ).toBeVisible();
  await expect(page.locator('[data-reward-hud-value="ink"]')).toContainText(
    "50 Ink"
  );
  await page.setViewportSize({ width: 834, height: 1112 });
  await expect(
    page.getByRole("status").filter({ hasText: "+10 Ink" })
  ).toHaveCount(1);
});
test("covered reward target and reduced motion preserve confirmed announcements", async ({
  page,
}) => {
  await open(page);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.locator('[data-reward-hud-target="ink"]').scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: "Goals", exact: true }).click();
  await expect(
    page.getByRole("dialog", { name: "Reading Goals", exact: true })
  ).toBeVisible();
  await page.evaluate(() => window.home!.publishReward());
  await expect(
    page.locator('[data-reward-presentation="notice"]')
  ).toBeVisible();
  await page.evaluate(() => window.home!.library.setAccount("other-reader"));
  await expect(
    page.locator('[data-brack-celebration-active="reward"]')
  ).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.evaluate(() => window.home!.publishReward());
  await expect(
    page.getByRole("status").filter({ hasText: "+10 Ink" })
  ).toHaveCount(1);
  await expect(
    page.locator('[data-brack-celebration-active="reward"]')
  ).toHaveCount(0);
});

test("visible refresh locks duplicate reads, retains content on failure and allows retry", async ({
  page,
}) => {
  await open(page);
  await page.evaluate(() =>
    window.home!.boundary.configure("refresh", "defer")
  );
  const refresh = page.getByRole("button", {
    name: "Refresh Home",
    exact: true,
  });
  await refresh.dblclick();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          window
            .home!.boundary.snapshot()
            .pending.filter((p) => p.operation === "refresh").length
      )
    )
    .toBe(1);
  await expect(focus(page)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Refreshing Home…", exact: true })
  ).toBeDisabled();
  await page.evaluate(() => window.home!.boundary.settle("refresh", "reject"));
  await expect(focus(page)).toBeVisible();
  await expect(
    page.getByRole("alert").filter({ hasText: "last loaded book" })
  ).toBeVisible();
  await page.evaluate(() =>
    window.home!.boundary.configure("refresh", "resolve")
  );
  await page.getByRole("button", { name: "Refresh Home", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(focus(page)).toBeVisible();
  expect(
    await page.evaluate(
      () =>
        window
          .home!.boundary.snapshot()
          .calls.filter((p) => p.operation === "refresh").length
    )
  ).toBe(2);
});

test("failed cover uses the branded fallback and a new image source can load", async ({
  page,
}) => {
  await page.route("**/home-cover-fail.png", (route) =>
    route.fulfill({ status: 404, body: "" })
  );
  await page.route("**/home-cover-ok.png", (route) =>
    route.fulfill({
      status: 200,
      contentType: "image/png",
      body: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=",
        "base64"
      ),
    })
  );
  await open(page);
  await page.evaluate(() => window.home!.setCover("/home-cover-fail.png"));
  await expect(focus(page).locator("img")).toHaveCount(0);
  await page.evaluate(() => window.home!.setCover("/home-cover-ok.png"));
  await expect(focus(page).locator("img")).toBeVisible();
  await expect
    .poll(() =>
      focus(page)
        .locator("img")
        .evaluate((node: HTMLImageElement) => node.naturalWidth)
    )
    .toBe(1);
});
test("leaving Home invalidates a travelling HUD target and auth loading cancels feedback", async ({
  page,
}) => {
  await open(page, "", 834, 1112);
  await fonts(page);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await usable(page.locator('[data-reward-hud-target="ink"]'), 0.999);
  await page.evaluate(() => window.home!.publishReward());
  await expect(page.locator('[data-reward-presentation="flight"]')).toHaveCount(
    1
  );
  await page.getByRole("button", { name: "Library", exact: true }).click();
  await expect(page).toHaveURL(/\/my-books/);
  await expect(
    page.locator('[data-reward-presentation="notice"]')
  ).toBeVisible();
  await page.evaluate(() => window.home!.setLoading(true));
  await expect(
    page.locator('[data-brack-celebration-active="reward"]')
  ).toHaveCount(0);
  await expect(
    page.getByRole("status").filter({ hasText: "+10 Ink" })
  ).toHaveCount(0);
});

async function openFreeze(page: Page) {
  await open(page, "freeze");
  await page.getByText("Journey details", { exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Use a Freeze", exact: true })
  ).toBeEnabled();
}
const freezeCalls = (page: Page) =>
  page.evaluate(() =>
    window
      .home!.boundary.snapshot()
      .calls.filter((c) => c.operation === "freeze")
  );
test("confirmed protection survives refresh failure without another spend", async ({
  page,
}, info) => {
  await openFreeze(page);
  await page.evaluate(() => {
    window.home!.boundary.configure("freeze", "defer");
    window.home!.boundary.configure("refresh", "reject");
  });
  await page
    .getByRole("button", { name: "Use a Freeze", exact: true })
    .dblclick();
  await expect
    .poll(() =>
      page.evaluate(() => window.home!.boundary.snapshot().pending.length)
    )
    .toBe(1);
  expect(await freezeCalls(page)).toHaveLength(1);
  await page.evaluate(() => window.home!.boundary.settle("freeze", "resolve"));
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "Your streak protection is confirmed." })
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Use a Freeze", exact: true })
  ).toHaveCount(0);
  await info.attach("confirmed-protection-refresh-failure", {
    body: await page.screenshot(),
    contentType: "image/png",
  });
  await page.evaluate(() =>
    window.home!.boundary.configure("refresh", "resolve")
  );
  await page
    .getByRole("button", { name: "Refresh status", exact: true })
    .click();
  await expect(page.getByText(/0 of 3 Freezes stored/)).toBeVisible();
  expect(await freezeCalls(page)).toHaveLength(1);
});
for (const mode of ["reject", "commit-reject"] as const)
  test(`unconfirmed protection requires an actual fresh review after ${mode}`, async ({
    page,
  }) => {
    await openFreeze(page);
    await page.evaluate(
      (mode) => window.home!.boundary.configure("freeze", mode),
      mode
    );
    await page
      .getByRole("button", { name: "Use a Freeze", exact: true })
      .click();
    await expect(
      page
        .getByRole("alert")
        .filter({ hasText: "Streak protection wasn’t confirmed." })
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Reconnect to use", exact: true })
    ).toBeDisabled();
    await page.evaluate(() =>
      window.home!.boundary.configure("refresh", "no-fetch")
    );
    await page
      .getByRole("button", { name: "Refresh status", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Reconnect to use", exact: true })
    ).toBeDisabled();
    expect(await freezeCalls(page)).toHaveLength(1);
    await page.evaluate(() =>
      window.home!.boundary.configure("refresh", "resolve")
    );
    await page
      .getByRole("button", { name: "Refresh status", exact: true })
      .click();
    if (mode === "commit-reject") {
      await expect(
        page.getByRole("button", { name: "Use a Freeze", exact: true })
      ).toHaveCount(0);
      await expect(page.getByText(/0 of 3 Freezes stored/)).toBeVisible();
      expect(await freezeCalls(page)).toHaveLength(1);
    } else {
      await expect(
        page.getByRole("button", { name: "Use a Freeze", exact: true })
      ).toBeEnabled();
      await page.evaluate(() =>
        window.home!.boundary.configure("freeze", "resolve")
      );
      await page
        .getByRole("button", { name: "Use a Freeze", exact: true })
        .click();
      await expect(
        page
          .getByRole("status")
          .filter({ hasText: "Your streak protection is confirmed." })
      ).toBeVisible();
      expect(await freezeCalls(page)).toHaveLength(2);
    }
  });
test("obsolete protection completion cannot release a new reader’s pending intent", async ({
  page,
}) => {
  await openFreeze(page);
  await page.evaluate(() => window.home!.boundary.configure("freeze", "defer"));
  await page.getByRole("button", { name: "Use a Freeze", exact: true }).click();
  await expect
    .poll(() =>
      page.evaluate(() => window.home!.boundary.snapshot().pending.length)
    )
    .toBe(1);
  await page.evaluate(() => window.home!.library.setAccount("other-reader"));
  await expect(focus(page)).toBeVisible();
  await page.getByText("Journey details", { exact: true }).click();
  await page.getByRole("button", { name: "Use a Freeze", exact: true }).click();
  await expect
    .poll(() =>
      page.evaluate(() => window.home!.boundary.snapshot().pending.length)
    )
    .toBe(2);
  await page.evaluate(() =>
    window.home!.boundary.settle("freeze", "resolve", "shell-reader")
  );
  await expect(
    page.getByRole("button", { name: "Protecting...", exact: true })
  ).toBeDisabled();
  expect(await page.evaluate(() => window.home!.snapshot().calls)).toHaveLength(
    0
  );
  await page.evaluate(() =>
    window.home!.boundary.settle("freeze", "resolve", "other-reader")
  );
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "Your streak protection is confirmed." })
  ).toBeVisible();
  expect(await page.evaluate(() => window.home!.snapshot().calls)).toEqual([
    { kind: "dashboard-refresh", owner: "other-reader" },
  ]);
});
test("auth and reader replacement close the previous Goals draft", async ({
  page,
}) => {
  await open(page);
  await page.getByRole("button", { name: "Goals", exact: true }).click();
  await page
    .getByRole("dialog", { name: "Reading Goals", exact: true })
    .getByRole("button", { name: "Create Goal", exact: true })
    .click();
  await page
    .getByRole("dialog", { name: "Create New Goal", exact: true })
    .getByRole("spinbutton", { name: "Target", exact: true })
    .fill("52");
  await page.evaluate(() => window.home!.setLoading(true));
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.evaluate(() => {
    window.home!.library.setAccount("other-reader");
    window.home!.setLoading(false);
  });
  await expect(focus(page)).toBeVisible();
  await page.getByRole("button", { name: "Goals", exact: true }).click();
  await page
    .getByRole("dialog", { name: "Reading Goals", exact: true })
    .getByRole("button", { name: "Create Goal", exact: true })
    .click();
  await expect(
    page
      .getByRole("dialog", { name: "Create New Goal", exact: true })
      .getByRole("spinbutton", { name: "Target", exact: true })
  ).not.toHaveValue("52");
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
for (const profile of profiles)
  test(`composition ${profile.name}`, async ({ page }, info) => {
    await open(page, profile.query, profile.width, profile.height);
    await fonts(page);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth
      )
    ).toBe(true);
    await info.attach("reading-focus", {
      body: await page.screenshot(),
      contentType: "image/png",
    });
    await usable(primary(page));
    await info.attach("reading-action", {
      body: await page.screenshot(),
      contentType: "image/png",
    });
    await page
      .getByRole("button", { name: "Goals", exact: true })
      .scrollIntoViewIfNeeded();
    const hud = page.getByRole("region", {
      name: "Reader progress",
      exact: true,
    });
    await expect(hud).toBeVisible();
    expect(
      await hud.evaluate((node) =>
        [...node.querySelectorAll("a, a span")].every(
          (part) =>
            part.scrollWidth <= part.clientWidth + 1 ||
            getComputedStyle(part).display === "inline"
        )
      )
    ).toBe(true);
    await info.attach("progress-and-groups", {
      body: await page.screenshot(),
      contentType: "image/png",
    });
    await page.getByText("Other current books (2)", { exact: true }).click();
    const otherBook = page.locator('a[href="/book/book-2"]');
    await expect(otherBook).toBeVisible();
    await expect(otherBook).toHaveAccessibleName(
      profile.query.includes("long")
        ? /The Left Hand of Darkness: A Journey Through Ice/
        : /A Psalm for the Wild-Built/
    );
    await info.attach("other-books", {
      body: await page.screenshot(),
      contentType: "image/png",
    });
  });
test.describe("touch and keyboard", () => {
  test.use({ hasTouch: true });
  test("phone starts and pauses through actual touch and opens groups from keyboard", async ({
    page,
    browserName,
  }) => {
    test.skip(
      browserName === "firefox",
      "Firefox does not support Playwright touch emulation"
    );
    await open(page);
    await usable(primary(page));
    await primary(page).tap();
    const pause = focus(page).getByRole("button", {
      name: "Pause reading",
      exact: true,
    });
    await expect(pause).toBeVisible();
    await usable(pause);
    await pause.tap();
    await expect
      .poll(() => page.evaluate(() => window.home!.timer().isRunning))
      .toBe(false);
    const summary = page
      .locator("summary")
      .filter({ hasText: "Other current books" });
    await summary.focus();
    await page.keyboard.press("Enter");
    await expect(
      page.getByRole("link", { name: /^A Psalm for/ })
    ).toBeVisible();
  });
});
