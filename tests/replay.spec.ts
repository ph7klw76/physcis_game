import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { puzzles, start, challenge, attempt } from "../src/puzzles.ts";

const btn = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
async function check(p: Page) {
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(0);
  const issues = (
    await new AxeBuilder({ page: p })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze()
  ).violations;
  expect(
    issues.map((v) => [v.id, v.nodes.map((n) => [n.target, n.failureSummary])]),
  ).toEqual([]);
}

for (const [i, [title]] of puzzles.entries())
  test("Practice " + (i + 1) + " · " + title, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const seed = "puzzle-class";
    await page.setViewportSize({ width: i % 2 ? 320 : 1240, height: 820 });
    await page.goto("./?seed=" + seed);
    for (let j = 0; j < i; j++) await btn(page, "Next universe").click();
    await btn(page, "Try puzzle").click();
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
    if ([0, 3, 8].includes(i)) await check(page);
    const r = start(i, seed, false),
      c = challenge(r);
    if (i === 0 || i === 9) {
      const lines = await page
        .locator(".practiceEvidence:visible")
        .first()
        .locator("p")
        .allTextContents();
      const [a, b, d] = lines.map((line) => parseFloat(line.split("→ ")[1]));
      const field = page.getByRole("spinbutton");
      await field.fill(String(i === 0 ? (b / a) * d : d + b - a));
      await btn(page, "Check forecast").click();
    } else if (i === 3) {
      for (let j = 0; j < 3; j++) {
        await expect(btn(page, "Test setting")).toBeDisabled();
        await btn(page, "Use midpoint").click();
        await page.getByLabel("Predicted force").selectOption("1");
        await btn(page, "Test setting").click();
        if (j === 0) {
          await btn(page, "Save for later").click();
          await page.reload();
          await btn(page, "Progress").click();
          await page.locator(".puzzleLog").click();
          await expect(page.getByText("2 of 3 tries left")).toBeVisible();
        }
      }
    } else {
      const win = c.options.findIndex((value) => attempt(r, { value }).solved);
      expect(win).toBeGreaterThanOrEqual(0);
      await page.getByRole("slider").fill(String(win));
      await btn(page, "Test setting").click();
    }
    await expect(page.getByRole("status")).toContainText("Puzzle solved");
    await expect(page.getByRole("status")).toBeFocused();
    if (i === 3 || i === 6) await check(page);
    await btn(page, "New round").click();
    await expect(page.getByText("3 of 3 tries left")).toBeVisible();
    await expect(page.getByText(/Round 2/)).toBeVisible();
    await btn(page, "Progress").click();
    await expect(page.locator(".puzzleLog")).toContainText("Solved");
    await expect(page.locator(".career")).toContainText(
      "1 of 10 puzzles solved",
    );
    await expect(page.getByText("0 / 10 universes completed")).toBeVisible();
    if (i === 9) await check(page);
    expect(errors).toEqual([]);
  });

test("Optional sound, unsuccessful round, fresh seed and independent saving", async ({
  page,
}) => {
  await page.goto("./");
  await btn(page, "Settings").click();
  await page.getByLabel("Discovery sounds").check();
  await page.keyboard.press("Escape");
  await page.reload();
  await btn(page, "Settings").click();
  await expect(page.getByLabel("Discovery sounds")).toBeChecked();
  await page.keyboard.press("Escape");
  await btn(page, "Try puzzle").click();
  for (let j = 1; j <= 3; j++) {
    await page.getByRole("spinbutton").fill(String(500 + j));
    await btn(page, "Check forecast").click();
    if (j === 1) {
      await page.getByRole("spinbutton").fill("501");
      await expect(btn(page, "Check forecast")).toBeDisabled();
    }
  }
  await expect(page.getByRole("status")).toContainText("Round complete");
  await expect(page.getByRole("status")).toContainText("target was");
  await btn(page, "Finish").click();
  await btn(page, "Enter lab").click();
  await btn(page, "Go to lab 01").click();
  await expect(page.locator(".credits")).toContainText("18 / 18");
  await expect(page.getByText("Seed · ORION-42")).toBeVisible();
});
