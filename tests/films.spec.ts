import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
const films: typeof import("../film/timeline.json") = JSON.parse(
  readFileSync("film/timeline.json", "utf8"),
);
import { worlds } from "../src/physics.ts";
import AxeBuilder from "@axe-core/playwright";

for (const width of [390, 1280])
  test(
    "Last Light · play, seek and open missions at " + width,
    async ({ page }) => {
      test.setTimeout(190000);
      await page.setViewportSize({ width, height: 850 });
      await page.goto("./");
      await expect(page.locator("video")).toHaveCount(0);
      await page.getByRole("button", { name: /Opening film/ }).click();
      const player = page.locator("video");
      const menu = page.getByLabel("Campaign films");
      await expect(menu.locator("option")).toHaveCount(11);
      for (const [i, f] of films.entries()) {
        if (i === 1)
          await page.getByRole("button", { name: "Watch briefing 01" }).click();
        if (i >= 2) await menu.selectOption(String(i));
        await expect(player).toHaveAttribute("src", "./films/" + f.id + ".mp4");
        await expect
          .poll(() => player.evaluate((v: HTMLVideoElement) => v.readyState), {
            timeout: 24000,
          })
          .toBeGreaterThanOrEqual(2);
        const data = await player.evaluate(async (v: HTMLVideoElement) => {
          v.muted = true;
          await v.play();
          return [v.duration, v.videoWidth, v.videoHeight];
        });
        expect(data[0]).toBeLessThanOrEqual(120);
        expect(data[0]).toBeCloseTo(f.frames / 30, 1);
        expect(data.slice(1)).toEqual([1920, 1080]);
        await expect
          .poll(() => player.evaluate((v: HTMLVideoElement) => v.currentTime))
          .toBeGreaterThan(0.28);
        await expect
          .poll(() =>
            player.evaluate(
              (v: HTMLVideoElement) => v.textTracks[0].cues?.length ?? 0,
            ),
          )
          .toBeGreaterThanOrEqual(6);
        const dialog = page.getByRole("dialog");
        expect(
          await dialog.evaluate((el) => el.scrollWidth - el.clientWidth),
        ).toBeLessThanOrEqual(1);
        await dialog.getByText("Transcript and chapters").click();
        await expect(dialog.locator(".chapterLine")).toHaveCount(6);
        for (const j of [2, 5]) {
          await dialog.locator(".chapterLine button").nth(j).click();
          const start = f.events[j].start / 30;
          await expect
            .poll(
              () => player.evaluate((v: HTMLVideoElement) => v.currentTime),
              { timeout: 20000 },
            )
            .toBeGreaterThan(start + 0.18);
          expect(
            await player.evaluate((v: HTMLVideoElement) => v.currentTime),
          ).toBeLessThan(start + 6);
        }
        if (i === 1) {
          const scan = await new AxeBuilder({ page })
            .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
            .analyze();
          expect(
            scan.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
          ).toEqual([]);
        }
      }
      await page.getByRole("button", { name: "Go to lab 10" }).click();
      await expect(page.locator("h1")).toHaveText(worlds[9].title);
      await expect(player).toHaveCount(0);
      await page.getByRole("button", { name: /Watch briefing/ }).click();
      await expect(menu).toHaveValue("10");
      await page.keyboard.press("Escape");
      await expect(player).toHaveCount(0);
      await page.getByText("Mission brief", { exact: true }).click();
      await page
        .getByRole("dialog")
        .getByRole("button", { name: /Watch briefing/ })
        .click();
      await expect(menu).toHaveValue("10");
    },
  );
