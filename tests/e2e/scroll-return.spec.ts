import { expect, test, type Page } from "@playwright/test";
const profiles = [
  { name: "browser-phone", width: 390, height: 844, query: "" },
  { name: "native-phone", width: 390, height: 844, query: "runtime=ios" },
  { name: "native-tablet", width: 834, height: 1112, query: "runtime=android" },
  { name: "standalone-phone", width: 390, height: 844, query: "" },
  { name: "native-landscape", width: 844, height: 390, query: "runtime=ios" },
  { name: "sidebar", width: 1440, height: 1000, query: "" },
  {
    name: "compact200-utilities",
    width: 320,
    height: 900,
    query: "runtime=ios&text=200&timer&offline",
  },
];
const errors = new WeakMap<Page, string[]>();
test.beforeEach(({ page }) => {
  const list: string[] = [];
  errors.set(page, list);
  page.on("pageerror", (reason) => list.push(reason.message));
});
test.afterEach(({ page }) => expect(errors.get(page)).toEqual([]));
for (const profile of profiles)
  test(`inline return ${profile.name} stays below actual Library content and returns keyboard focus`, async ({
    page,
  }, info) => {
    await page.setViewportSize({
      width: profile.width,
      height: profile.height,
    });
    if (profile.name === "standalone-phone")
      await page.addInitScript(() =>
        Object.defineProperty(navigator, "standalone", {
          configurable: true,
          value: true,
        })
      );
    await page.goto(`/my-books?${profile.query}`);
    await expect(page.locator("html")).toHaveAttribute(
      "data-fixture-ready",
      "true"
    );
    if (profile.name.startsWith("compact"))
      await page.evaluate(
        () => (document.documentElement.style.fontSize = "32px")
      );
    await expect(page.locator('[data-shell-navigation]')).toHaveAttribute('data-shell-navigation', profile.name === 'sidebar' ? 'sidebar' : profile.name === 'browser-phone' ? 'menu' : 'tabs');
    await page.evaluate(async () => { await Promise.all(['Inter', 'Merriweather', 'Playfair Display'].map(face => document.fonts.load(`16px "${face}"`))); await document.fonts.ready; });
    const owner = page.locator("[data-app-scroll-container]");
    await owner.evaluate((node) => {
      node.scrollTop = node.scrollHeight;
    });
    const button = page.getByRole("button", {
      name: "Scroll to top",
      exact: true,
    });
    await expect(button).toBeVisible();
    await button.scrollIntoViewIfNeeded();
    expect(
      await button.evaluate((node) => {
        const row = node.closest("[data-shell-scroll-top]")!;
        const main = node.closest("[data-app-scroll-container]")!;
        const content = row.previousElementSibling!;
        return {
          inside: main.contains(row),
          position: getComputedStyle(row).position,
          below:
            row.getBoundingClientRect().top >=
            content.getBoundingClientRect().bottom - 1,
        };
      })
    ).toEqual({ inside: true, position: "static", below: true });
    const rect = (await button.boundingBox())!;
    expect(rect.width + 0.001).toBeGreaterThanOrEqual(44);
    expect(rect.height + 0.001).toBeGreaterThanOrEqual(44);
    await expect(button).toBeInViewport({ ratio: 1 });
    expect(
      await button.evaluate((node) => {
        const r = node.getBoundingClientRect();
        return node.contains(
          document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
        );
      })
    ).toBe(true);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1
      )
    ).toBe(true);
    await info.attach("inline-return", {
      body: await page.screenshot(),
      contentType: "image/png",
    });
    await button.focus();
    await page.keyboard.press("Enter");
    await expect.poll(() => owner.evaluate((node) => node.scrollTop)).toBe(0);
    await expect(
      page.getByRole("heading", { name: /^(My )?Library$/, level: 1 })
    ).toBeFocused();
    await expect(button).toBeHidden();
  });
