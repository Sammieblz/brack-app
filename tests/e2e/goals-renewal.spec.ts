import { test, expect, type Page } from "@playwright/test";
import type {} from "../fixtures/goals/main";
const errors = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page }, info) => {
  const list: string[] = [];
  errors.set(page, list);
  page.on("pageerror", (error) => list.push(error.message));
  test.skip(
    Boolean(process.env.F13B_RUN?.startsWith("baseline")) &&
      !info.title.startsWith("baseline"),
    "Historical baseline only"
  );
  await page.clock.install({ time: new Date("2026-12-07T12:00:00Z") });
});
test.afterEach(({ page }) => expect(errors.get(page)).toEqual([]));
async function open(page: Page, query = "", width = 390, height = 844) {
  await page.setViewportSize({ width, height });
  await page.goto(`/goals-management?${fixtureQuery(query)}`);
  await expect(page.locator("html")).toHaveAttribute(
    "data-fixture-ready",
    "true"
  );
  await expect(
    page.getByRole("heading", { name: "Your reading targets", exact: true })
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Refresh goals", exact: true })
  ).toBeEnabled();
}
function fixtureQuery(query: string) {
  const params = new URLSearchParams("populated&runtime=ios");
  for (const [name, value] of new URLSearchParams(query))
    params.set(name, value);
  return params.toString();
}
const create = (page: Page) =>
  page.getByRole("dialog", { name: "Create New Goal", exact: true });
const snap = (page: Page) =>
  page.evaluate(() => window.goalsFixture.snapshot());
async function draft(page: Page, target = "40") {
  await page.getByRole("button", { name: "Create Goal", exact: true }).click();
  await create(page)
    .getByRole("spinbutton", { name: "Target", exact: true })
    .fill(target);
  for (const [label, value] of [
    ["Start Date", "2026-01-01"],
    ["End Date", "2026-12-31"],
  ]) {
    const field = create(page).getByRole("textbox", {
      name: label,
      exact: true,
    });
    await field.fill(value);
    await expect(
      create(page).locator('[aria-label="Goal summary"]')
    ).toContainText(value);
    await field.press("Tab");
  }
}
for (const width of [390, 834])
  test(`baseline goals ${width}`, async ({ page }, info) => {
    test.skip(
      !process.env.F13B_RUN?.startsWith("baseline"),
      "Historical baseline"
    );
    await page.setViewportSize({ width, height: width === 390 ? 844 : 1112 });
    await page.goto("/goals-management?populated&runtime=ios");
    await expect(page.locator("html")).toHaveAttribute(
      "data-fixture-ready",
      "true"
    );
    await expect(
      page.getByRole("button", { name: "Create Goal", exact: true })
    ).toBeVisible();
    await page.evaluate(async () => {
      await Promise.all(
        ["Inter", "Merriweather", "Playfair Display"].map((f) =>
          document.fonts.load(`16px "${f}"`)
        )
      );
      await document.fonts.ready;
    });

    await info.attach("goals-start", {
      body: await page.screenshot(),
      contentType: "image/png",
    });
    await page
      .getByRole("button", { name: "Create Goal", exact: true })
      .click();
    await expect(
      page.getByRole("dialog", { name: "Create New Goal", exact: true })
    ).toBeVisible();
    await info.attach("goal-form", {
      body: await page.screenshot(),
      contentType: "image/png",
    });
  });

test("progress uses recorded period units and keeps completed goals secondary", async ({
  page,
}) => {
  await open(page);
  await expect(page.getByRole("main")).toHaveCount(1);
  await expect(page.getByRole("article", { name: /^24 books:/ })).toContainText(
    "1 of 24 books"
  );
  const pages = page.getByRole("article", { name: /^500 pages:/ });
  await expect(pages).toContainText("380 of 500 pages");
  await expect(page.getByText("524", { exact: true })).toHaveCount(0);
  await pages.getByText("More options", { exact: true }).click();
  await expect(pages).toContainText(
    "Saved page positions of books updated in this window"
  );
  await page.getByText("Completed goals (1)", { exact: true }).click();
  await expect(page.getByRole("article", { name: /^4 books:/ })).toContainText(
    "Marked complete"
  );
});
test("create commits once and presents the saved target without a refresh wait", async ({
  page,
}) => {
  await open(page);
  await draft(page);
  await page.evaluate(() => {
    window.goalsFixture.configure("create", "defer");
    window.goalsFixture.configure("read", "reject");
  });
  await create(page)
    .getByRole("button", { name: "Create Goal", exact: true })
    .click();
  await expect
    .poll(
      async () =>
        (await snap(page)).pending.filter((p) => p.operation === "create")
          .length
    )
    .toBe(1);
  await create(page)
    .locator("form")
    .evaluate((form) =>
      form.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true })
      )
    );
  await page.keyboard.press("Escape");
  await expect(create(page)).toBeVisible();
  expect(
    (await snap(page)).calls.filter((c) => c.operation === "create")
  ).toHaveLength(1);
  await page.evaluate(() => window.goalsFixture.settle("create"));
  await expect(create(page)).toHaveCount(0);
  await expect(page.getByRole("article", { name: /^40 books:/ })).toBeVisible();
  await expect(
    page.getByRole("status").filter({ hasText: "Goal saved on this device" })
  ).toBeVisible();
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "Reading goals could not be refreshed" })
  ).toBeVisible();
});
test("edit changes a unit and target through the actual service hook", async ({
  page,
}) => {
  await open(page, "", 834, 1112);
  await page
    .getByRole("article", { name: /^24 books:/ })
    .getByRole("button", { name: "Edit goal", exact: true })
    .click();
  const form = page.getByRole("dialog", { name: "Edit Goal", exact: true });
  await form
    .getByRole("combobox", { name: "Goal Type", exact: true })
    .selectOption("reading_time");
  await form
    .getByRole("spinbutton", { name: "Target", exact: true })
    .fill("60");
  await form.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(form).toHaveCount(0);
  await expect(
    page.getByRole("article", { name: /^60 minutes:/ })
  ).toContainText("30 of 60 minutes");
  expect(
    (await snap(page)).calls.find((c) => c.operation === "update")?.payload
  ).toMatchObject({
    goal_type: "reading_time",
    target_books: null,
    target_pages: null,
    target_minutes: 60,
  });
});

test("numeric validation retains the raw target and never sends a clamped or fractional goal", async ({
  page,
}) => {
  await open(page);
  await draft(page);
  const target = create(page).getByRole("spinbutton", {
    name: "Target",
    exact: true,
  });
  for (const value of ["0", "-5", "1.5", "2147483648"]) {
    await target.fill(value);
    await create(page)
      .getByRole("button", { name: "Create Goal", exact: true })
      .click();
    await expect(create(page).getByRole("alert")).toContainText(
      "whole-number target"
    );
    await expect(target).toHaveValue(value);
    await expect(target).toBeFocused();
    expect(
      (await snap(page)).calls.filter((c) => c.operation === "create")
    ).toHaveLength(0);
  }
  await target.fill("12");
  await create(page)
    .getByRole("button", { name: "Create Goal", exact: true })
    .click();
  await expect(create(page)).toHaveCount(0);
  expect(
    (await snap(page)).goals.filter((g) => g.target_books === 12)
  ).toHaveLength(1);
});

test("partial date draft survives reflow and Back requires an explicit discard", async ({
  page,
}) => {
  await open(page);
  const trigger = page.getByRole("button", {
    name: "Create Goal",
    exact: true,
  });
  await trigger.click();
  const start = create(page).getByRole("textbox", {
    name: "Start Date",
    exact: true,
  });
  await start.fill("02/");
  const original = await start.elementHandle();
  for (const width of [834, 1280, 320, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    await expect(start).toHaveValue("02/");
    await expect(start).toBeFocused();
    expect(
      await original!.evaluate(
        (node) => node.isConnected && node === document.activeElement
      )
    ).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(
    create(page).getByRole("region", {
      name: "Discard goal draft confirmation",
    })
  ).toBeVisible();
  await expect(start).toHaveValue("02/");
  await create(page)
    .getByRole("button", { name: "Keep editing", exact: true })
    .click();
  await expect(start).toHaveValue("02/");
  await page.keyboard.press("Escape");
  await create(page)
    .getByRole("button", { name: "Discard draft", exact: true })
    .click();
  await expect(create(page)).toHaveCount(0);
  await expect(trigger).toBeFocused();
  expect(
    (await snap(page)).calls.filter((c) => c.operation === "create")
  ).toHaveLength(0);
});

test("a pristine create closes without a discard prompt", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Create Goal", exact: true }).click();
  await page.keyboard.press("Escape");
  await expect(create(page)).toHaveCount(0);
  await expect(
    page.getByRole("region", { name: "Discard goal draft confirmation" })
  ).toHaveCount(0);
});

test("inclusive historical and future single-day windows keep their canonical dates", async ({
  page,
}) => {
  await open(page);
  for (const day of ["1999-02-05", "2099-02-05"]) {
    await page
      .getByRole("button", { name: "Create Goal", exact: true })
      .click();
    await create(page)
      .getByRole("spinbutton", { name: "Target", exact: true })
      .fill("12");
    for (const label of ["Start Date", "End Date"]) {
      const input = create(page).getByRole("textbox", {
        name: label,
        exact: true,
      });
      await input.fill(day);
      await expect(
        create(page).locator('[aria-label="Goal summary"]')
      ).toContainText(day);
      await input.press("Tab");
    }
    await create(page)
      .getByRole("button", { name: "Create Goal", exact: true })
      .click();
    await expect(create(page)).toHaveCount(0);
  }
  expect(
    (await snap(page)).calls
      .filter((c) => c.operation === "create")
      .map((c) => [c.payload?.start_date, c.payload?.end_date])
  ).toEqual([
    ["1999-02-05", "1999-02-05"],
    ["2099-02-05", "2099-02-05"],
  ]);
});

test("an inverted typed date cannot submit the older committed date", async ({
  page,
}) => {
  await open(page);
  await draft(page);
  const end = create(page).getByRole("textbox", {
    name: "End Date",
    exact: true,
  });
  await end.fill("2025-12-31");
  await end.press("Tab");
  await expect(end).toHaveAttribute("aria-invalid", "true");
  await expect(
    create(page).getByRole("button", { name: "Create Goal", exact: true })
  ).toBeDisabled();
  await create(page)
    .locator("form")
    .evaluate((form) =>
      form.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true })
      )
    );
  expect(
    (await snap(page)).calls.filter((c) => c.operation === "create")
  ).toHaveLength(0);
  await expect(end).toHaveValue("2025-12-31");
});

test("ambiguous create resumes the same submitted identity after reload", async ({
  page,
}) => {
  await open(page);
  await draft(page, "45");
  await page.evaluate(() =>
    window.goalsFixture.configure("create", "commit-reject")
  );
  await create(page)
    .getByRole("button", { name: "Create Goal", exact: true })
    .click();
  await expect(create(page).getByRole("alert")).toContainText("not confirmed");
  await expect(
    create(page).getByRole("spinbutton", { name: "Target", exact: true })
  ).toBeDisabled();
  const first = (await snap(page)).calls.find((c) => c.operation === "create")!;
  expect(first.payload?.id).toBeTruthy();
  await page.reload();
  await expect(
    page.getByRole("region", { name: "Previous goal save recovery" })
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Resume goal save", exact: true })
    .click();
  await expect(
    create(page).getByRole("spinbutton", { name: "Target", exact: true })
  ).toHaveValue("45");
  await create(page)
    .getByRole("button", { name: "Retry same goal save", exact: true })
    .click();
  await expect(create(page)).toHaveCount(0);
  const after = await snap(page);
  expect(after.goals.filter((g) => g.id === first.payload?.id)).toHaveLength(1);
  expect(after.calls.find((c) => c.operation === "create")?.payload).toEqual(
    first.payload
  );
  await expect(
    page.getByRole("region", { name: "Previous goal save recovery" })
  ).toHaveCount(0);
});

test("a rejected submitted create stays resumable when its review is closed", async ({
  page,
}) => {
  await open(page);
  await draft(page, "46");
  await page.evaluate(() => window.goalsFixture.configure("create", "reject"));
  await create(page)
    .getByRole("button", { name: "Create Goal", exact: true })
    .click();
  await expect(create(page).getByRole("alert")).toBeVisible();
  const first = (await snap(page)).calls.find(
    (c) => c.operation === "create"
  )!.payload;
  await create(page)
    .getByRole("button", { name: "Cancel", exact: true })
    .click();
  await create(page)
    .getByRole("button", { name: "Close review", exact: true })
    .click();
  await expect(create(page)).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Create Goal", exact: true })
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Resume goal save", exact: true })
  ).toBeFocused();
  await page
    .getByRole("button", { name: "Resume goal save", exact: true })
    .click();
  await expect(
    create(page).getByRole("spinbutton", { name: "Target", exact: true })
  ).toHaveValue("46");
  await page.evaluate(() => window.goalsFixture.configure("create", "resolve"));
  await create(page)
    .getByRole("button", { name: "Retry same goal save", exact: true })
    .click();
  await expect(create(page)).toHaveCount(0);
  expect(
    (await snap(page)).calls
      .filter((c) => c.operation === "create")
      .map((c) => c.payload)
  ).toEqual([first, first]);
});

test("starting again requires reviewing the previous save and never removes its saved goal", async ({
  page,
}) => {
  await open(page);
  await draft(page, "48");
  await page.evaluate(() =>
    window.goalsFixture.configure("create", "commit-reject")
  );
  await create(page)
    .getByRole("button", { name: "Create Goal", exact: true })
    .click();
  await expect(create(page).getByRole("alert")).toBeVisible();
  await create(page)
    .getByRole("button", { name: "Cancel", exact: true })
    .click();
  await create(page)
    .getByRole("button", { name: "Close review", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Resume goal save", exact: true })
  ).toBeFocused();
  await page
    .getByRole("button", { name: "Refresh goals", exact: true })
    .click();
  await expect(page.getByRole("article", { name: /^48 books:/ })).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: "I reviewed my goals; start again",
      exact: true,
    })
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Review before starting again", exact: true })
    .click();
  await page
    .getByRole("button", {
      name: "I reviewed my goals; start again",
      exact: true,
    })
    .click();
  const start = page.getByRole("button", { name: "Create Goal", exact: true });
  await expect(start).toBeFocused();
  await expect(
    page.getByRole("region", { name: "Previous goal save recovery" })
  ).toHaveCount(0);
  expect(
    (await snap(page)).goals.filter((g) => g.target_books === 48)
  ).toHaveLength(1);
  await start.click();
  await expect(
    create(page).getByRole("spinbutton", { name: "Target", exact: true })
  ).not.toHaveValue("48");
});

test("pending old-reader creation cannot announce or mutate the next reader goals", async ({
  page,
}) => {
  await open(page);
  await draft(page, "47");
  await page.evaluate(() => window.goalsFixture.configure("create", "defer"));
  await create(page)
    .getByRole("button", { name: "Create Goal", exact: true })
    .click();
  await expect
    .poll(async () =>
      (await snap(page)).pending.some((p) => p.operation === "create")
    )
    .toBe(true);
  await page.evaluate(() => window.home!.library.setAccount("next-reader"));
  await expect(create(page)).toHaveCount(0);
  await page.evaluate(() => window.goalsFixture.settle("create"));
  await expect(page.getByRole("article", { name: /^47 books:/ })).toHaveCount(
    0
  );
  await expect(
    page.getByRole("status").filter({ hasText: "Goal saved on this device" })
  ).toHaveCount(0);
  expect(
    (await snap(page)).goals.every((g) => g.user_id === "next-reader")
  ).toBe(true);
});

test("auth loading masks the current editor and a later response has no success feedback", async ({
  page,
}) => {
  await open(page);
  await page
    .getByRole("article", { name: /^24 books:/ })
    .getByRole("button", { name: "Edit goal", exact: true })
    .click();
  const form = page.getByRole("dialog", { name: "Edit Goal", exact: true });
  await form
    .getByRole("spinbutton", { name: "Target", exact: true })
    .fill("48");
  await page.evaluate(() => window.goalsFixture.configure("update", "defer"));
  await form.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect
    .poll(async () =>
      (await snap(page)).pending.some((p) => p.operation === "update")
    )
    .toBe(true);
  await page.evaluate(() => window.home!.setLoading(true));
  await expect(form).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Notifications", exact: true })
  ).toHaveCount(0);
  await page.evaluate(() => window.goalsFixture.settle("update"));
  await expect(
    page.getByRole("status").filter({ hasText: "Goal saved on this device" })
  ).toHaveCount(0);
  await page.evaluate(() => window.home!.setLoading(false));
  await expect(
    page.getByRole("heading", { name: "Your reading targets", exact: true })
  ).toBeVisible();
  await expect(form).toHaveCount(0);
});

for (const kind of ["complete", "delete"] as const)
  test(`${kind} failure keeps its confirmation and retries without a false success`, async ({
    page,
  }) => {
    await open(page);
    const row = page.getByRole("article", { name: /^24 books:/ });
    if (kind === "delete")
      await row.getByText("More options", { exact: true }).click();
    await row
      .getByRole("button", {
        name: kind === "delete" ? "Delete goal" : "Mark complete",
        exact: true,
      })
      .click();
    const form = page.getByRole("dialog", {
      name: kind === "delete" ? "Delete Goal" : "Mark goal complete?",
      exact: true,
    });
    await page.evaluate(
      (kind) => window.goalsFixture.configure(kind, "defer"),
      kind
    );
    await form
      .getByRole("button", {
        name: kind === "delete" ? "Delete" : "Mark complete",
        exact: true,
      })
      .click();
    await form
      .getByRole("button", { name: "Saving…", exact: true })
      .dispatchEvent("click");
    await page.keyboard.press("Escape");
    await expect(form).toBeVisible();
    expect(
      (await snap(page)).calls.filter((c) => c.operation === kind)
    ).toHaveLength(1);
    await page.evaluate(
      (kind) => window.goalsFixture.settle(kind, false),
      kind
    );
    await expect(form.getByRole("alert")).toContainText("not confirmed");
    await expect(
      page.getByRole("status").filter({
        hasText:
          kind === "delete"
            ? "Goal removed on this device"
            : "Goal marked complete on this device",
      })
    ).toHaveCount(0);
    await page.evaluate(
      (kind) => window.goalsFixture.configure(kind, "resolve"),
      kind
    );
    await form
      .getByRole("button", {
        name: kind === "delete" ? "Delete" : "Mark complete",
        exact: true,
      })
      .click();
    await expect(form).toHaveCount(0);
    await expect(
      page.getByRole("status").filter({
        hasText:
          kind === "delete"
            ? "Goal removed on this device"
            : "Goal marked complete on this device",
      })
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Create Goal", exact: true })
    ).toBeFocused();
    if (kind === "complete") {
      await page.getByText("Completed goals (2)", { exact: true }).click();
      await expect(row).toContainText("Marked complete");
    } else await expect(row).toHaveCount(0);
  });

test("confirmed completion remains complete when its following refresh fails", async ({
  page,
}) => {
  await open(page);
  await page
    .getByRole("article", { name: /^24 books:/ })
    .getByRole("button", { name: "Mark complete", exact: true })
    .click();
  await page.evaluate(() => window.goalsFixture.configure("read", "reject"));
  await page
    .getByRole("dialog", { name: "Mark goal complete?", exact: true })
    .getByRole("button", { name: "Mark complete", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page.getByRole("alert").filter({ hasText: "could not be refreshed" })
  ).toBeVisible();
  await page.getByText("Completed goals (2)", { exact: true }).click();
  await expect(page.getByRole("article", { name: /^24 books:/ })).toContainText(
    "Marked complete"
  );
});

test("initial read failure stays distinct from empty and a confirmed create remains visible", async ({
  page,
}) => {
  await open(page, "goalScene=read-error");
  await expect(
    page.getByRole("alert").filter({ hasText: "could not be refreshed" })
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Choose a reading target", exact: true })
  ).toHaveCount(0);
  await draft(page, "49");
  await create(page)
    .getByRole("button", { name: "Create Goal", exact: true })
    .click();
  await expect(create(page)).toHaveCount(0);
  await expect(page.getByRole("article", { name: /^49 books:/ })).toBeVisible();
});

test("unavailable device progress does not become a fabricated zero", async ({
  page,
}) => {
  await open(page, "goalScene=progress-error");
  const row = page.getByRole("article", { name: /^24 books:/ });
  await expect(row).toContainText(
    "Progress saved on this device is unavailable"
  );
  await expect(row.getByRole("progressbar")).toHaveCount(0);
  await expect(row).not.toContainText("0 of 24");
  await page.evaluate(() =>
    window.goalsFixture.configure("progress", "resolve")
  );
  await page
    .getByRole("button", { name: "Refresh goals", exact: true })
    .click();
  await expect(row).toContainText("1 of 24 books");
});

test("initial loading never pretends there are no goals", async ({ page }) => {
  await open(page, "goalScene=read-loading");
  await expect(
    page.locator('[aria-label="Reading goals"][aria-busy="true"]')
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Choose a reading target", exact: true })
  ).toHaveCount(0);
  await expect(page.getByRole("article")).toHaveCount(0);
  await page.evaluate(() => {
    window.goalsFixture.configure("read", "resolve");
    while (
      window.goalsFixture.snapshot().pending.some((p) => p.operation === "read")
    )
      window.goalsFixture.settle("read");
  });
  await expect(page.getByRole("article", { name: /^24 books:/ })).toBeVisible();
});

test("known empty goals retain a direct create and meaningful reading copy", async ({
  page,
}) => {
  await open(page, "emptyGoals");
  await expect(
    page.getByRole("heading", { name: "Choose a reading target", exact: true })
  ).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(0);
  await draft(page, "50");
  await create(page)
    .getByRole("button", { name: "Create Goal", exact: true })
    .click();
  await expect(create(page)).toHaveCount(0);
  await expect(page.getByRole("article", { name: /^50 books:/ })).toBeVisible();
});

test("upcoming past inactive completed and invalid windows have separate reachable groups", async ({
  page,
}) => {
  await open(page, "states");
  for (const [label, target] of [
    ["Upcoming goals (1)", "36"],
    ["Past goal windows (1)", "8"],
    ["Inactive goals (1)", "99"],
    ["Completed goals (1)", "4"],
    ["Goals to review (2)", "7"],
  ]) {
    await page.getByText(label, { exact: true }).click();
    await expect(
      page.getByRole("article", { name: new RegExp(`^${target} books:`) })
    ).toBeVisible();
  }
  await expect(page.getByRole("article", { name: /^7 books:/ })).toHaveCount(1);
  await expect(page.getByRole("article", { name: /^7 books:/ })).toContainText(
    "Needs review"
  );
  await expect(page.getByRole("article", { name: /^7 books:/ })).toContainText(
    "dates need review"
  );
  const invalid = page.getByRole("article", { name: /^2\.5 books:/ });
  await expect(invalid).toContainText("valid target");
  await expect(invalid.getByRole("progressbar")).toHaveCount(0);
  await invalid.getByRole("button", { name: "Edit goal", exact: true }).click();
  const edit = page.getByRole("dialog", { name: "Edit Goal", exact: true });
  await edit.getByRole("spinbutton", { name: "Target", exact: true }).fill("3");
  await edit.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(edit).toHaveCount(0);
  await expect(page.getByRole("article", { name: /^3 books:/ })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Create Goal", exact: true })
  ).toBeFocused();
});

test("editing an existing open date window preserves its nullable dates", async ({
  page,
}) => {
  await open(page, "openDates");
  await page
    .getByRole("article", { name: /^24 books:/ })
    .getByRole("button", { name: "Edit goal", exact: true })
    .click();
  const form = page.getByRole("dialog", { name: "Edit Goal", exact: true });
  await form
    .getByRole("spinbutton", { name: "Target", exact: true })
    .fill("30");
  await expect(
    form.getByRole("textbox", { name: "Start Date", exact: true })
  ).not.toHaveAttribute("aria-required", "true");
  await form.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(form).toHaveCount(0);
  expect(
    (await snap(page)).calls.find((c) => c.operation === "update")?.payload
  ).toMatchObject({ start_date: null, end_date: null, target_books: 30 });
});

test("the actual Home Goals sheet saves a goal and returns to its connected invoker", async ({
  page,
}) => {
  await page.setViewportSize({ width: 834, height: 1112 });
  await page.goto("/dashboard?populated&runtime=android");
  await expect(page.locator("html")).toHaveAttribute(
    "data-fixture-ready",
    "true"
  );
  const trigger = page.getByRole("button", { name: "Goals", exact: true });
  await trigger.click();
  await draft(page, "51");
  await create(page)
    .getByRole("button", { name: "Create Goal", exact: true })
    .click();
  await expect(create(page)).toHaveCount(0);
  await expect(
    page
      .getByRole("dialog", { name: "Reading Goals", exact: true })
      .getByRole("article", { name: /^51 books:/ })
  ).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => window.home!.native().active))
    .toBe(1);
  await page.evaluate(() => window.home!.back());
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

async function usable(action: import("@playwright/test").Locator) {
  await action.scrollIntoViewIfNeeded();
  await expect(action).toBeInViewport({ ratio: 1 });
  const result = await action.evaluate((node) => {
    const rect = node.getBoundingClientRect();
    return {
      width: rect.width,
      height: rect.height,
      clear: [0.15, 0.5, 0.85].every((x) =>
        [0.15, 0.5, 0.85].every((y) =>
          node.contains(
            document.elementFromPoint(
              rect.x + rect.width * x,
              rect.y + rect.height * y
            )
          )
        )
      ),
    };
  });
  expect(result.width).toBeGreaterThanOrEqual(43.999);
  expect(result.height).toBeGreaterThanOrEqual(43.999);
  expect(result.clear).toBe(true);
}
async function fonts(page: Page) {
  expect(
    await page.evaluate(async () => {
      const families = ["Inter", "Merriweather", "Playfair Display"];
      await Promise.all(
        families.map((name) => document.fonts.load(`16px "${name}"`))
      );
      await document.fonts.ready;
      return families.every((name) =>
        [...document.fonts].some(
          (font) =>
            font.family.replace(/["']/g, "") === name &&
            font.status === "loaded"
        )
      );
    })
  ).toBe(true);
}
const profiles = [
  { name: "phone-native", width: 390, height: 844, query: "" },
  { name: "phone-browser", width: 390, height: 844, query: "runtime=web" },
  { name: "tablet", width: 834, height: 1112, query: "" },
  { name: "desktop", width: 1280, height: 900, query: "runtime=web" },
  {
    name: "compact200",
    width: 320,
    height: 900,
    query: "text=200&largeTarget",
  },
  {
    name: "tablet200",
    width: 834,
    height: 1112,
    query: "text=200&largeTarget",
  },
  { name: "landscape", width: 844, height: 390, query: "" },
  { name: "dark", width: 390, height: 844, query: "theme=dark" },
  { name: "paper", width: 834, height: 1112, query: "palette=paper-library" },
];
for (const profile of profiles.filter((p) =>
  ["phone-native", "compact200", "tablet"].includes(p.name)
))
  for (const outcome of ["create", "delete"] as const)
    test(`failure composition ${outcome} ${profile.name}`, async ({
      page,
    }, info) => {
      await open(page, profile.query, profile.width, profile.height);
      await fonts(page);
      if (outcome === "create") {
        await draft(page, "47");
        await page.evaluate(() =>
          window.goalsFixture.configure("create", "commit-reject")
        );
        await create(page)
          .getByRole("button", { name: "Create Goal", exact: true })
          .click();
        await expect(create(page).getByRole("alert")).toContainText(
          "not confirmed"
        );
        await expect(create(page).getByRole("alert")).not.toContainText(
          "Fixture"
        );
        await expect(
          create(page).getByRole("spinbutton", { name: "Target", exact: true })
        ).toBeDisabled();
        const retry = create(page).getByRole("button", {
          name: "Retry same goal save",
          exact: true,
        });
        await usable(retry);
        await info.attach("failure-retry", {
          body: await page.screenshot(),
          contentType: "image/png",
        });
        await usable(
          create(page).getByRole("button", { name: "Cancel", exact: true })
        );
        await create(page)
          .getByRole("button", { name: "Cancel", exact: true })
          .click();
        const keep = create(page).getByRole("button", {
          name: "Keep reviewing",
          exact: true,
        });
        await usable(keep);
        await usable(
          create(page).getByRole("button", {
            name: "Close review",
            exact: true,
          })
        );
        await info.attach("failure-review", {
          body: await page.screenshot(),
          contentType: "image/png",
        });
        await keep.click();
        await expect(retry).toBeFocused();
        await page.evaluate(() =>
          window.goalsFixture.configure("create", "resolve")
        );
        await retry.click();
        await expect(create(page)).toHaveCount(0);
        expect(
          (await snap(page)).goals.filter((g) => g.target_books === 47)
        ).toHaveLength(1);
      } else {
        const row = page.getByRole("article", { name: /^24 books:/ });
        await row.getByText("More options", { exact: true }).click();
        await row
          .getByRole("button", { name: "Delete goal", exact: true })
          .click();
        const dialog = page.getByRole("dialog", {
          name: "Delete Goal",
          exact: true,
        });
        await page.evaluate(() =>
          window.goalsFixture.configure("delete", "reject")
        );
        await dialog
          .getByRole("button", { name: "Delete", exact: true })
          .click();
        await expect(dialog.getByRole("alert")).toContainText("not confirmed");
        await expect(dialog.getByRole("alert")).not.toContainText("Fixture");
        for (const name of ["Delete", "Cancel", "Refresh and review goals"])
          await usable(dialog.getByRole("button", { name, exact: true }));
        await info.attach("failure-retry", {
          body: await page.screenshot(),
          contentType: "image/png",
        });
        await dialog
          .getByRole("button", {
            name: "Refresh and review goals",
            exact: true,
          })
          .click();
        await expect(dialog).toHaveCount(0);
        await expect(row).toBeVisible();
        await info.attach("failure-review", {
          body: await page.screenshot(),
          contentType: "image/png",
        });
      }
    });
for (const entry of ["page", "sheet"] as const)
  for (const profile of profiles)
    test(`composition ${entry} ${profile.name}`, async ({ page }, info) => {
      await page.setViewportSize({
        width: profile.width,
        height: profile.height,
      });
      await page.goto(
        `${
          entry === "page" ? "/goals-management" : "/dashboard"
        }?${fixtureQuery(profile.query)}`
      );
      await expect(page.locator("html")).toHaveAttribute(
        "data-fixture-ready",
        "true"
      );
      await expect(page.locator("[data-shell-navigation]")).toHaveAttribute(
        "data-shell-navigation",
        profile.width >= 1024
          ? "sidebar"
          : profile.query.includes("runtime=web")
          ? "menu"
          : "tabs"
      );
      if (entry === "sheet")
        await page.getByRole("button", { name: "Goals", exact: true }).click();
      await expect(
        page.getByRole("heading", { name: "Your reading targets", exact: true })
      ).toBeVisible();
      await fonts(page);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth
        )
      ).toBe(true);
      await info.attach("goals-start", {
        body: await page.screenshot(),
        contentType: "image/png",
      });
      await usable(
        page.getByRole("button", { name: "Create Goal", exact: true })
      );
      await page
        .getByRole("button", { name: "Create Goal", exact: true })
        .click();
      await expect(create(page)).toBeVisible();
      await expect(
        create(page).getByRole("combobox", { name: "Goal Type", exact: true })
      ).toBeVisible();
      await info.attach("goal-form", {
        body: await page.screenshot(),
        contentType: "image/png",
      });
      expect(
        await create(page).evaluate((root) => {
          const bounds = root.getBoundingClientRect();
          return [...root.querySelectorAll("input,select,button")].every(
            (node) => {
              const rect = node.getBoundingClientRect();
              return (
                rect.left >= bounds.left - 1 && rect.right <= bounds.right + 1
              );
            }
          );
        })
      ).toBe(true);
      for (const name of ["Choose date: Start Date", "Choose date: End Date"])
        await usable(create(page).getByRole("button", { name, exact: true }));
      await create(page)
        .getByRole("spinbutton", { name: "Target", exact: true })
        .fill("52");
      for (const [label, value] of [
        ["Start Date", "2026-01-01"],
        ["End Date", "2026-12-31"],
      ]) {
        const field = create(page).getByRole("textbox", {
          name: label,
          exact: true,
        });
        await field.fill(value);
        await expect(
          create(page).locator('[aria-label="Goal summary"]')
        ).toContainText(value);
        await field.press("Tab");
      }
      const save = create(page).getByRole("button", {
        name: "Create Goal",
        exact: true,
      });
      const calendarTrigger = create(page).getByRole("button", {
        name: "Choose date: End Date",
        exact: true,
      });
      await usable(calendarTrigger);
      await calendarTrigger.click();
      const calendar = page.getByRole("dialog", {
        name: "Choose date: End Date",
        exact: true,
      });
      await expect(calendar).toBeVisible();
      await usable(
        calendar.getByRole("button", { name: "Cancel", exact: true })
      );
      await page.keyboard.press("Escape");
      await expect(calendar).toHaveCount(0);
      await expect(calendarTrigger).toBeFocused();
      await expect(
        create(page).getByRole("region", {
          name: "Discard goal draft confirmation",
        })
      ).toHaveCount(0);
      await expect(save).toBeEnabled();
      await usable(save);
      await info.attach("goal-save-action", {
        body: await page.screenshot(),
        contentType: "image/png",
      });
      await save.click();
      await expect(create(page)).toHaveCount(0);
      await expect(
        page.getByRole("article", { name: /^52 books:/ })
      ).toBeVisible();
      await info.attach("saved-goal", {
        body: await page.screenshot(),
        contentType: "image/png",
      });
    });

test.describe("touch", () => {
  test.use({ hasTouch: true });
  test("tablet native form saves through touch while keyboard stays in its modal", async ({
    page,
    browserName,
  }) => {
    test.skip(
      browserName === "firefox",
      "Firefox has no Playwright touch emulation"
    );
    await open(page, "", 834, 1112);
    const button = page.getByRole("button", {
      name: "Create Goal",
      exact: true,
    });
    await usable(button);
    await button.tap();
    const form = create(page);
    await form
      .getByRole("spinbutton", { name: "Target", exact: true })
      .fill("53");
    for (const [label, value] of [
      ["Start Date", "2026-01-01"],
      ["End Date", "2026-12-31"],
    ]) {
      const input = form.getByRole("textbox", { name: label, exact: true });
      await input.fill(value);
      await input.press("Tab");
    }
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("Tab");
      expect(
        await form.evaluate((node) => node.contains(document.activeElement))
      ).toBe(true);
    }
    const save = form.getByRole("button", { name: "Create Goal", exact: true });
    await usable(save);
    await save.tap();
    await expect(form).toHaveCount(0);
    await expect(
      page.getByRole("article", { name: /^53 books:/ })
    ).toBeVisible();
  });
});
