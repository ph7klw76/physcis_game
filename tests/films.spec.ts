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
        if (i > 0)
          await expect(page.getByLabel("First experiment")).toContainText(
            worlds[i - 1].y.toLowerCase(),
          );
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
        if (i === 1) {
          const inline = page.locator(".captionStrip");
          await player.evaluate((v: HTMLVideoElement) => {
            v.pause();
            v.currentTime = 1.5;
          });
          await expect(inline).toContainText("[Captain]", { timeout: 12000 });
          await player.evaluate((v: HTMLVideoElement) => {
            v.textTracks[0].mode = "disabled";
          });
          await expect(inline).toBeEmpty();
          await player.evaluate((v: HTMLVideoElement) => {
            v.textTracks[0].mode = "showing";
          });
          await expect(inline).toContainText(/Captain|Control|beacon|falling/);
          const speed = page.getByLabel("Playback speed");
          await speed.selectOption("0.75");
          await expect(player).toHaveJSProperty("playbackRate", 0.75);
          await page
            .getByRole("button", { name: "Experiment", exact: true })
            .click();
          await expect(page.locator(".filmDeck [aria-current]")).toContainText(
            "Experiment",
            { timeout: 16000 },
          );
          await speed.selectOption("1");
          await page
            .getByRole("button", { name: "Story", exact: true })
            .click();
          await expect(page.locator(".filmDeck [aria-current]")).toContainText(
            "Story",
            { timeout: 16000 },
          );
        }
        await dialog.getByText("Transcript and chapters").click();
        await expect(player).toHaveJSProperty("paused", true);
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

for (const width of [360, 1280])
  test(
    "Atlas launches each matching film from the start at " + width,
    async ({ page }) => {
      test.setTimeout(240000);
      await page.setViewportSize({ width, height: 800 });
      await page.goto("./");
      const video = page.locator("video");
      for (const [i, w] of worlds.entries()) {
        const card = page.locator(".card").nth(i);
        if (i === 0) await card.press("Enter");
        else await card.click();
        await expect(video).toHaveAttribute(
          "src",
          "./films/" + films[i + 1].id + ".mp4",
        );
        await expect(page.getByLabel("Campaign films")).toHaveValue(
          String(i + 1),
        );
        await expect
          .poll(
            () =>
              video.evaluate(
                (v: HTMLVideoElement) => !v.paused && v.currentTime > 0.12,
              ),
            { timeout: 30000 },
          )
          .toBe(true);
        expect(
          await video.evaluate((v: HTMLVideoElement) => v.currentTime),
        ).toBeLessThan(4);
        if (i === 0 || i === 9) {
          await video.evaluate((v: HTMLVideoElement) => {
            v.currentTime = v.duration - 0.6;
          });
        } else if (i % 2) await page.keyboard.press("Escape");
        else await page.getByRole("button", { name: /Go to lab/ }).click();
        await expect(video).toHaveCount(0, { timeout: 30000 });
        await expect(page.locator("h1")).toHaveText(w.title);
        await page
          .locator(".toolbar")
          .getByText("Universes", { exact: true })
          .click();
      }
      await page.locator(".card").first().click();
      await expect
        .poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime), {
          timeout: 30000,
        })
        .toBeGreaterThan(0.1);
      expect(
        await video.evaluate((v: HTMLVideoElement) => v.currentTime),
      ).toBeLessThan(4);
      await page.getByRole("button", { name: "Next film" }).click();
      await expect(page.getByLabel("Campaign films")).toHaveValue("2");
      await page.getByRole("button", { name: "Go to lab 02" }).click();
      await expect(page.locator("h1")).toHaveText(worlds[1].title);
    },
  );

test("Muted playback fallback and inaccessible film never lock the lab", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      if (!this.muted)
        return Promise.reject(
          new DOMException("Gesture required", "NotAllowedError"),
        );
      return play.call(this);
    };
  });
  await page.goto("./");
  await page.locator(".card").first().click();
  const video = page.locator("video");
  await expect
    .poll(
      () =>
        video.evaluate((v: HTMLVideoElement) => v.muted && v.currentTime > 0.1),
      {
        timeout: 30000,
      },
    )
    .toBe(true);
  await page.getByRole("button", { name: "Turn sound on" }).click();
  await expect(video).toHaveJSProperty("muted", false);
  await page.keyboard.press("Escape");
  await page
    .locator(".toolbar")
    .getByText("Universes", { exact: true })
    .click();
  await page.route("**/films/*.mp4", (r) => r.abort());
  await page.locator(".card").nth(1).click();
  await expect(page.getByRole("alert")).toContainText("Playback failed");
  await page.getByRole("button", { name: "Go to lab 02" }).click();
  await expect(page.locator("h1")).toHaveText(worlds[1].title);
});
