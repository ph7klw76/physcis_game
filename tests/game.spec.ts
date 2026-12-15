import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { worlds } from "../src/physics.ts";
async function scan(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect
    .soft(
      results.violations.map((v) => [
        v.id,
        v.nodes.map((n) => [n.target, n.failureSummary]),
      ]),
    )
    .toEqual([]);
}
async function fits(page: Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
}
test("atlas navigation, keyboard, filters, resources and storage", async ({
  page,
}) => {
  await page.goto("./");
  await expect(page.locator(".card")).toHaveCount(10);
  await expect(page.locator("header")).toBeInViewport();
  await scan(page);
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 858 });
    await fits(page);
  }
  await page.getByLabel("Filter by difficulty").selectOption("Expert");
  await expect(page.locator(".card")).toHaveCount(1);
  await page.getByLabel("List view").click();
  await page.getByLabel("Next universe").press("Enter");
  await expect(page.locator("h1")).toHaveText("Nonlinear Inertia");
  await page.getByLabel("Field guide").click();
  await page.locator("dialog").getByText("Instructor resources").click();
  await expect(page.getByLabel("Assignment link")).toHaveValue(/mode=Standard/);
  await page.keyboard.press("Escape");
  await page.getByText("Enter lab").click();
  await page.getByLabel("Field notes").fill("Check inertia at rest");
  await page.getByRole("button", { name: "Notebook", exact: true }).click();
  await page.reload();
  await page.getByRole("button", { name: "Notebook", exact: true }).click();
  await expect(page.getByText("Check inertia at rest")).toBeVisible();
  await page.getByText("Check inertia at rest").click();
  await page.getByLabel("Settings", { exact: true }).click();
  await page.getByLabel("Universe seed").fill("alternate");
  await page.getByText("Apply settings").click();
  await expect(page.getByLabel("Field notes")).toHaveValue("");
});
for (const [i, w] of worlds.entries())
  test("investigation " + (i + 1) + " " + w.title, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
    await page.setViewportSize({
      width: i % 2 === 0 ? 1280 : 390,
      height: 920,
    });
    if (i === 7)
      await page.addInitScript(() => {
        const original = HTMLCanvasElement.prototype.getContext;
        Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
          value: function (this: HTMLCanvasElement, ...args: any[]) {
            return args[0] === "webgl2"
              ? null
              : Reflect.apply(original, this, args);
          },
        });
      });
    await page.goto("./?lab=" + (i + 1) + "&seed=class-test&mode=Standard");
    await expect(page.locator("h1")).toHaveText(w.title);
    await expect(
      page.locator(i === 7 ? ".viewport svg" : ".viewport canvas"),
    ).toBeVisible();
    await page.locator(".viewport").press("ArrowLeft");
    await page.getByLabel("Reset camera").click();
    await fits(page);
    const x = page.getByRole("slider").first();
    await page.getByText("Calibrate · 1 credit").click();
    for (const k of ["Home", "End", "ArrowLeft"]) {
      await x.press(k);
      await page.getByText(/Run experiment/).click();
    }
    await expect(page.locator("tbody tr")).toHaveCount(3);
    if (i === 0 || i === 1) await scan(page);
    const dl = page.waitForEvent("download");
    await page.getByText("CSV").click();
    expect((await dl).suggestedFilename()).toContain(".csv");
    await page.getByText("2. Model test").click();
    await x.press("ArrowLeft");
    await page
      .getByPlaceholder("What mechanism", { exact: false })
      .fill("The response is linear at fixed z.");
    await page
      .getByPlaceholder("Why this setting?", { exact: false })
      .fill("Test curvature near the boundary.");
    await fits(page);
    await page.getByText(/Test models ·/).click();
    await expect(page.getByText(/Frozen test/)).toBeVisible();
    await page.getByLabel("Evidence favors").selectOption("Both plausible");
    await page
      .getByPlaceholder("What changed?", { exact: false })
      .fill("Small separation leaves open curvature.");
    if (i === 0) await scan(page);
    await page.getByRole("button", { name: "Blind prediction" }).click();
    await page.getByText("Use model A").click();
    for (const width of await page.getByLabel("± Half-width").all())
      await width.fill("0.25");
    await fits(page);
    await page.getByText("Submit predictions").click();
    await expect(page.getByText("Assessment", { exact: true })).toBeVisible();
    await expect(page.locator(".metric")).toHaveCount(6);
    await expect(page.locator(".score")).toContainText(/\d+\s*\/ 100/);
    await fits(page);
    if (i === 0 || i === 1) await scan(page);
    const rd = page.waitForEvent("download");
    await page.getByText("Download report").click();
    expect((await rd).suggestedFilename()).toContain(".txt");
    await page.getByRole("button", { name: "Progress", exact: true }).click();
    await expect(page.getByText(/1 \/ 10 universes completed/)).toBeVisible();
    expect(errors).toEqual([]);
  });
