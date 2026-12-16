import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { starters } from "../src/inquiry.ts";
import { worlds, truth } from "../src/physics.ts";
import { practiceFlight } from "../src/flight.ts";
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
  const guideDownload = page.waitForEvent("download");
  await page.getByRole("link", { name: /Download student guide/ }).click();
  expect((await guideDownload).suggestedFilename()).toBe(
    "unknown-universe-student-guide.pdf",
  );
  await page.locator("dialog").getByText("Instructor resources").click();
  await expect(page.getByLabel("Assignment link")).toHaveValue(/mode=Standard/);
  await expect(
    page.getByRole("link", { name: /screening room for Universe 01/ }),
  ).toHaveAttribute("href", "./screening.html#last-light-01");
  await page.keyboard.press("Escape");
  await page.getByText("Enter lab").click();
  await page.getByText("Go to lab 02").click();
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
    await page.getByLabel("Zoom in", { exact: true }).click();
    await expect(page.getByLabel("Camera zoom")).toHaveText("125%");
    await page.getByLabel("Orbit camera").click();
    await expect(page.getByLabel("Orbit camera")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await page.getByLabel("Show reference grid").click();
    await expect(page.getByLabel("Show reference grid")).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await page.getByLabel("Reset camera").click();
    await expect(page.getByLabel("Orbit camera")).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await expect(page.getByLabel("Show reference grid")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.getByLabel("Camera zoom")).toHaveText("100%");
    await fits(page);
    const x = page.getByRole("slider").first();
    await page.getByText("Calibrate · 1 credit").click();
    for (const k of ["Home", "End", "ArrowLeft"]) {
      await x.press(k);
      await page.getByRole("button", { name: /Run experiment/ }).click();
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
      const clock = page.locator(".phase output");
      await expect(clock).toContainText(" s");
      const before = await clock.innerText();
      await page.getByRole("button", { name: "Play cycle" }).click();
      await expect(clock).not.toHaveText(before);
      if (i === 4) {
        await page.getByLabel("Orbit camera").click();
        await page.getByRole("button", { name: /Watch briefing/ }).click();
        const film = page.locator("dialog video");
        await expect(film).toHaveJSProperty("paused", false);
        const still = await clock.textContent();
        const initial = await film.evaluate(
          (v: HTMLVideoElement) => v.currentTime,
        );
        await expect
          .poll(() => film.evaluate((v: HTMLVideoElement) => v.currentTime), {
            timeout: 20000,
          })
          .toBeGreaterThan(initial + 0.7);
        expect(await clock.textContent()).toEqual(still);
        await page.keyboard.press("Escape");
        await expect(clock).not.toHaveText(still!);
        await expect(page.getByLabel("Orbit camera")).toHaveAttribute(
          "aria-pressed",
          "true",
        );
        await page.getByLabel("Orbit camera").click();
      }
      await page.getByRole("button", { name: "Pause cycle" }).click();
      await page.getByRole("button", { name: "Rewind" }).click();
      await expect(clock).toContainText("0 s");
    }
    const focus = page.locator(".plotFocus");
    const beforeStep = await focus.innerText();
    await page
      .getByRole("button", { name: "Next reading", exact: true })
      .click();
    expect(await focus.innerText()).not.toEqual(beforeStep);
    await page.getByLabel("Graph type").selectOption("errors");
    await expect(page.locator(".plot")).toHaveAccessibleName(
      /Standardized residual/,
    );
    await page.getByLabel("Graph type").selectOption("response");
    await page.getByText("2. Model test").click();
    await expect(page.locator("#models-heading")).toBeFocused();
    await expect(page.locator("#test-guidance")).toContainText(
      "already measured",
    );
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
    await expect(page.locator("#revision-guide")).toContainText("verdict");
    if (i === 0) {
      await page.getByText("How do I choose a verdict?").click();
      await expect(page.locator(".decisionHelp")).toContainText(
        "Both plausible",
      );
    }
    await expect(page.getByText(/Frozen test/)).toBeVisible();
    await page.getByLabel("Evidence favors").selectOption("Both plausible");
    await page.getByLabel("Revised model").selectOption("B");
    await page
      .getByPlaceholder("What changed?", { exact: false })
      .fill("Small separation leaves open curvature.");
    if (i === 0) await scan(page);
    await page.getByRole("button", { name: "Blind prediction" }).click();
    await expect(page.locator("#predict-heading")).toBeFocused();
    await expect(page.getByText(/ends the experiment and locks/)).toBeVisible();
    const preview = page.getByRole("region", { name: "Model range check" });
    await expect(preview).toBeVisible();
    await preview.getByText("Which settings were checked?").click();
    await expect(preview.getByRole("listitem")).toHaveCount(6);
    await expect(page.getByLabel(/Prediction · case/)).toHaveCount(0);
    const strategy = ["Skeptic", "Statistician", "Theorist", "Experimentalist"][
      i % 4
    ];
    await page.getByLabel("AI opponent").selectOption(strategy);
    await page.getByText("Freeze models and reveal cases").click();
    await expect(page.getByLabel("AI opponent")).toHaveValue(strategy);
    await expect(page.locator("#reveal-heading")).toBeFocused();
    await expect(page.getByText(/0.42 to 0.58/)).toBeVisible();
    await expect(page.locator("#prediction-guide")).toContainText("Case 1");
    await expect(page.getByLabel(/Prediction · case/)).toHaveCount(3);
    if (i === 7) {
      const input = page.getByLabel(/Prediction · case 1/);
      await input.fill("1.01");
      await expect(input).toHaveAttribute("aria-invalid", "true");
      await expect(input).toHaveAccessibleDescription(/Revise/);
      await page
        .getByRole("button", { name: /Build interval from limits · case 1/ })
        .click();
      const apply = page.getByRole("button", {
        name: "Apply limits to case 1",
      });
      const lower = page.getByLabel("Lower limit · case 1");
      const upper = page.getByLabel("Upper limit · case 1");
      await lower.fill("0.42");
      await upper.fill("0.31");
      await expect(apply).toBeDisabled();
      await upper.fill("0.58");
      await fits(page);
      await apply.click();
      await expect(input).toBeFocused();
      await expect(input).toHaveValue("0.5");
      await expect(page.getByLabel(/Half-width · case 1/)).toHaveValue("0.08");
      await expect(page.getByLabel(/Prediction · case 2/)).toHaveValue("");
      await expect(page.getByLabel(/Half-width · case 3/)).toHaveValue("");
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
    await expect(page.getByText("Reveal governing law")).toBeInViewport();
    const outcome = page.getByRole("region", { name: "Flight outcome" });
    const screen = outcome.locator("video");
    await expect(screen).toHaveAttribute(
      "src",
      new RegExp(
        "end-" +
          String(i + 1).padStart(2, "0") +
          "-(hold|clear)\\.mp4\\?v=[a-f0-9]{16}$",
      ),
    );
    await expect(screen).toHaveJSProperty("paused", true);
    await screen.evaluate(async (v: HTMLVideoElement) => {
      v.muted = true;
      await v.play();
    });
    await expect
      .poll(() => screen.evaluate((v: HTMLVideoElement) => v.currentTime), {
        timeout: 18000,
      })
      .toBeGreaterThan(0.05);
    await expect(screen).toHaveAttribute("poster", /\.jpg\?v=[a-f0-9]{16}$/);
    await expect(screen).toHaveJSProperty("videoWidth", 1920);
    await expect(screen).toHaveJSProperty("videoHeight", 1080);
    await expect
      .poll(() =>
        screen.evaluate(
          (v: HTMLVideoElement) => v.textTracks[0].cues?.length ?? 0,
        ),
      )
      .toBeGreaterThan(0);
    if (i === 0) {
      // Opening another screen must silence the ending underneath it.
      await page.getByLabel("Settings", { exact: true }).click();
      await expect(page.locator("main video")).toHaveJSProperty(
        "paused",
        true,
        { timeout: 1400 },
      );
      await page.keyboard.press("Escape");
      await expect(screen).toHaveJSProperty("paused", true);
      await expect(screen).toHaveJSProperty("ended", false);
      await screen.evaluate((v: HTMLVideoElement) => {
        v.currentTime = 2;
      });
      await expect(outcome.locator(".captionStrip")).toContainText(
        /Mira|Elias/,
      );
      const cinema = outcome.getByRole("button", { name: "Cinema view" });
      const embedded = await screen.boundingBox();
      await cinema.click();
      await expect(cinema).toHaveAttribute("aria-pressed", "true");
      expect((await screen.boundingBox())!.width).toBeGreaterThan(
        embedded!.width * 1.5,
      );
      await expect(screen).toBeInViewport({ ratio: 0.99 });
      await expect(screen).toHaveJSProperty("paused", true);
      await expect(screen).toHaveJSProperty("currentTime", 2);
      await cinema.click();
      await expect(cinema).toHaveAttribute("aria-pressed", "false");
      await expect(screen).toHaveJSProperty("currentTime", 2);
    }
    const grade = await page.locator(".score").innerText();
    if (await outcome.locator("summary").count()) {
      await outcome.locator("summary").click();
      if (i === 0) await page.setViewportSize({ width: 390, height: 760 });
      const testValue = outcome.getByLabel(/Practice prediction/);
      await testValue.fill("999999");
      await outcome.getByText("Check course").click();
      await expect(outcome.getByRole("status")).toContainText("too high");
      const p = practiceFlight(i, "class-test");
      await testValue.fill(String(truth(i, "class-test", p.x, p.z)));
      await outcome.getByText("Check course").click();
      await expect(outcome.getByRole("status")).toContainText(
        "Course corrected",
      );
      await expect(screen).toHaveAttribute(
        "src",
        /clear\.mp4\?v=[a-f0-9]{16}$/,
      );
      await expect
        .poll(() => screen.evaluate((v: HTMLVideoElement) => v.currentTime), {
          timeout: 18000,
        })
        .toBeGreaterThan(0.05);
      await expect(screen).toBeInViewport({ ratio: 0.99 });
      await expect(outcome).toBeFocused();
      if (i === 0) await page.setViewportSize({ width: 1280, height: 920 });
      await expect(page.locator(".score")).toHaveText(
        grade.replace(/\s+/g, " "),
      );
    }
    await expect(page.getByText("Reveal governing law")).toBeVisible();
    await expect(
      page.locator("h3").filter({ hasText: strategy }),
    ).toBeVisible();
    await page.getByText("How did the AI choose?").click();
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
    await page.getByRole("button", { name: "Download report" }).click();
    expect((await rd).suggestedFilename()).toContain(".txt");
    const before = await page.locator(".score").innerText();
    await page
      .getByRole("button", { name: "Save for later", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Open puzzle", exact: true })
      .click();
    await expect(
      page.getByText(/This round uses the physics/).filter({ visible: true }),
    ).toBeVisible();
    if (i === 3) {
      await page.getByLabel("Predicted force").selectOption("-1");
      await page.getByRole("button", { name: "Test setting" }).click();
    }
    await page.getByRole("button", { name: "Return to report" }).click();
    await expect(page.locator(".score")).toHaveText(
      before.replace(/\s+/g, " "),
    );
    if (i === 0) {
      await page
        .getByRole("button", { name: "New lab with a fresh seed" })
        .click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(page.locator(".labTitle")).toContainText("NOVA-");
    }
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
  const run = page.getByRole("button", { name: /Run experiment/ });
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

test("the student guide and free example controls match all ten assignments", async ({
  page,
}) => {
  for (const [i, w] of worlds.entries()) {
    await page.setViewportSize({ width: i % 2 ? 1280 : 320, height: 840 });
    await page.goto("./?lab=" + (i + 1) + "&seed=EXAMPLES&mode=Standard");
    const dialog = page.getByRole("dialog");
    await page.getByRole("button", { name: "Mission brief" }).click();
    await expect(dialog).toContainText("Optional research task");
    await expect(dialog).toContainText(w.title);
    await expect(dialog.locator(".variables")).toContainText(w.y);
    await dialog.getByRole("button", { name: "Field guide" }).click();
    await expect(dialog.getByRole("heading", { name: w.title })).toBeVisible();
    await expect(dialog.locator(".step")).toHaveCount(3);
    await dialog.getByText("What should I hand in?").click();
    await expect(dialog).toContainText("does not send it to your instructor");
    expect(
      await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    ).toBeTruthy();
    if (i === 0) await scan(page);
    await dialog.getByRole("button", { name: "Start investigating" }).click();
    await page.getByText("Try example settings").click();
    const examples = page.locator(".examplePairs button");
    const credits = await page.locator(".credits strong").innerText();
    await expect(examples).toHaveCount(starters[i].pairs.length);
    for (const [j, [x, z]] of starters[i].pairs.entries()) {
      await examples.nth(j).click();
      await expect(page.locator("#num-x")).toHaveValue(String(x));
      await expect(page.locator("#num-z")).toHaveValue(String(z));
      await expect(page.locator(".credits strong")).toHaveText(credits);
      await expect(page.locator(".data tbody tr")).toHaveCount(0);
    }
    await fits(page);
    if (i === 0) {
      for (let j = 0; j < 3; j++) {
        await examples.nth(j).click();
        await page.getByRole("button", { name: /Run experiment/ }).click();
        await expect(examples.nth(j)).toHaveAccessibleName(/Measured/);
      }
      await expect(page.locator(".objective")).toContainText("Task complete");
      await expect(page.locator(".firstSteps")).toContainText(
        "Ready for a model test",
      );
      await page.getByRole("button", { name: "3. Predict" }).click();
      await expect(page.getByText(/Use Model test to compare/)).toBeVisible();
    }
  }
});
