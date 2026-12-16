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
    if (i === 1) {
      await page
        .getByRole("button", { name: "Residuals", exact: true })
        .click();
      await expect(page.getByText("A residual", { exact: true })).toBeVisible();
      await page.getByRole("button", { name: "Readings", exact: true }).click();
    }
    if (i === 0 || i === 1) await scan(page);
    const dl = page.waitForEvent("download");
    await page.getByText("CSV").click();
    expect((await dl).suggestedFilename()).toContain(".csv");
    if (i === 4 || i === 6) {
      await page.getByRole("button", { name: "Step 1/16 cycle" }).click();
      await expect(page.locator("output")).toContainText(" s");
    }
    await page.getByLabel("Graph type").selectOption("errors");
    await expect(page.locator(".plot")).toHaveAccessibleName(
      /Standardized residual/,
    );
    await page.getByLabel("Graph type").selectOption("response");
    await page.getByText("2. Model test").click();
    await expect(page.locator("#models-heading")).toBeFocused();
    await x.press("ArrowLeft");
    await page
      .getByPlaceholder("What mechanism", { exact: false })
      .fill("The response is linear at fixed z.");
    await page
      .getByPlaceholder("Why this setting?", { exact: false })
      .fill("Test curvature near the boundary.");
    await fits(page);
    await page.getByText(/Test models ·/).click();
    await expect(page.locator("#frozen-heading")).toBeFocused();
    await expect(page.getByText(/Frozen test/)).toBeVisible();
    await page.getByLabel("Evidence favors").selectOption("Both plausible");
    await page.getByLabel("Revised model").selectOption("B");
    await page
      .getByPlaceholder("What changed?", { exact: false })
      .fill("Small separation leaves open curvature.");
    if (i === 0) await scan(page);
    await page.getByRole("button", { name: "Blind prediction" }).click();
    await expect(page.locator("#predict-heading")).toBeFocused();
    await page.getByText("Freeze models and reveal cases").click();
    await expect(page.locator("#reveal-heading")).toBeFocused();
    await expect(page.getByLabel(/Prediction · case/)).toHaveCount(3);
    if (i === 7) {
      const input = page.getByLabel(/Prediction · case 1/);
      await input.fill("1.01");
      await expect(input).toHaveAttribute("aria-invalid", "true");
      await expect(input).toHaveAccessibleDescription(/Revise/);
    }
    await expect(page.getByText("1. Experiment")).toBeDisabled();
    if (i === 1) {
      await page.reload();
      await page.getByRole("button", { name: "Notebook", exact: true }).click();
      await page.locator(".log").first().click();
      await expect(page.getByText("2. Model test")).toBeDisabled();
      await scan(page);
    }
    await page.getByText("Use model A").click();
    for (const prediction of await page.getByLabel(/Prediction · case/).all()) {
      if (
        (await prediction.inputValue()) === "" ||
        Number(await prediction.inputValue()) <= 0 ||
        (i >= 7 && i < 9)
      )
        await prediction.fill("0.45");
    }
    await page
      .getByLabel("Interval reasoning")
      .fill("The last setting extrapolates beyond the calibration range.");
    for (const width of await page.getByLabel(/± Half-width · case/).all())
      await width.fill("0.25");
    await expect(page.locator(".intervalPreview")).toHaveCount(3);
    await fits(page);
    await page.getByText("Submit predictions").click();
    if (i === 0) {
      await page.getByText("Keep editing").click();
      await expect(page.getByLabel("Interval reasoning")).toHaveValue(
        /extrapolates/,
      );
      await page.getByText("Submit predictions").click();
    }
    await page.getByText("Seal report").click();
    await expect(page.locator("#report-heading")).toBeFocused();
    await page.getByText("Reveal governing law").click();
    await expect(page.locator(".debrief code")).toBeVisible();
    await expect(page.getByText("Assessment", { exact: true })).toBeVisible();
    await expect(page.locator(".metric")).toHaveCount(6);
    const caption = await page.locator(".comparison caption").boundingBox();
    expect(caption!.height).toBeLessThan(44);
    expect(caption!.width).toBeGreaterThan(160);
    await expect(page.locator(".metric").nth(2)).toContainText("Model B");
    await expect(page.locator(".score")).toContainText(/\d+\s*\/ 100/);
    await fits(page);
    if (i === 0 || i === 1) await scan(page);
    const rd = page.waitForEvent("download");
    await page.getByText("Download report").click();
    expect((await rd).suggestedFilename()).toContain(".txt");
    await page.getByRole("button", { name: "Progress", exact: true }).click();
    await expect(page.getByText(/1 \/ 10 universes completed/)).toBeVisible();
    await expect(page.locator(".coverageReview")).toContainText(
      "of 3 true responses",
    );
    expect(errors).toEqual([]);
  });
test("student can dial values, restore a setting, finish a mission and fit their own terms", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 865 });
  await page.goto("./?lab=1&mode=Standard&seed=lab-review");
  const numeric = page.locator("#num-x");
  const run = page.getByText(/Run experiment/);
  for (const x of ["1", "2", "4", "4"]) {
    await numeric.fill(x);
    await numeric.press("Enter");
    await run.click();
  }
  await expect(page.locator(".objective")).toContainText("Local log slope");
  await expect(page.getByText(/weighted mean/)).toBeVisible();
  await expect(page.locator(".objective")).toContainText("#3+#4");
  await page.getByText("Compare settings", { exact: true }).click();
  await expect(page.locator(".compareReadings")).toContainText(
    "Only x changed",
  );
  await page.locator("#num-z").fill("4");
  await page.locator("#num-z").press("Enter");
  await run.click();
  await expect(page.locator(".compareReadings")).toContainText(
    "Both inputs changed",
  );
  await page.getByLabel("From setting").selectOption("2");
  await expect(page.locator(".compareReadings")).toContainText(
    "Only z changed",
  );
  await expect(
    page.getByRole("progressbar", { name: "Source mass range tested" }),
  ).toHaveJSProperty("value", 0.5);
  await page.locator(".plotReadings summary").click();
  await expect(page.locator(".plotReadings li")).toHaveCount(5);
  await fits(page);
  await page
    .getByRole("button", { name: "Restore setting 1", exact: true })
    .click();
  await expect(numeric).toHaveValue("1");
  await page.getByLabel("Graph type").selectOption("log");
  await page.getByLabel("Graph slice").selectOption("2");
  await page.getByText("2. Model test").click();
  await page.locator(".model select").first().selectOption("Fit terms");
  await page.getByLabel("Terms A").fill("log(y) ~ 1, log(x)");
  await expect(page.locator(".model code").first()).toContainText("log(y)");
  await expect(page.locator(".diagnostic").first()).toContainText(
    "Held-out MAE",
  );
  await fits(page);
  await scan(page);
});
