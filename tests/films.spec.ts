import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
const films: typeof import("../film/timeline.json") = JSON.parse(
  readFileSync("film/timeline.json", "utf8"),
);
const fileRecords: Array<{ id: string; hashes: Record<string, string> }> =
  JSON.parse(readFileSync("film/checks.json", "utf8"));
const movie = (id: string, ext = "mp4") =>
  "./films/" +
  id +
  "." +
  ext +
  "?v=" +
  fileRecords.find((f) => f.id === id)!.hashes[ext].slice(0, 16);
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
        await expect(player).toHaveAttribute("src", movie(f.id));
        await expect(player).toHaveAttribute("poster", movie(f.id, "jpg"));
        await expect(player.locator("track")).toHaveAttribute(
          "src",
          movie(f.id, "vtt"),
        );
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
          .toBeGreaterThanOrEqual(9);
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
          await expect(inline).toContainText("[Elias]", { timeout: 12000 });
          await player.evaluate((v: HTMLVideoElement) => {
            v.textTracks[0].mode = "disabled";
          });
          await expect(inline).toBeEmpty();
          await player.evaluate((v: HTMLVideoElement) => {
            v.textTracks[0].mode = "showing";
          });
          await expect(inline).toContainText(/Elias|Control|beacon|falling/);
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
        await expect(dialog.locator(".chapterLine")).toHaveCount(9);
        for (const j of [4, 8]) {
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
        await expect(video).toHaveAttribute("src", movie(films[i + 1].id));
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
  await page.route("**/films/*.mp4*", (r) => r.abort());
  await page.locator(".card").nth(1).click();
  await expect(page.getByRole("alert")).toContainText("Playback failed");
  await page.getByRole("button", { name: "Go to lab 02" }).click();
  await expect(page.locator("h1")).toHaveText(worlds[1].title);
});

test("Every outcome decodes at full resolution with a matched poster and caption track", async ({
  page,
}) => {
  test.setTimeout(240000);
  await page.goto("./");
  const outcomes: Array<{
    id: string;
    frames: number;
    cues: number;
    hashes: Record<string, string>;
  }> = JSON.parse(readFileSync("film/outcome-checks.json", "utf8"));
  expect(outcomes.length).toBe(20);
  for (const record of outcomes) {
    const data = await page.evaluate(async ({ id, hashes }) => {
      const video = document.createElement("video");
      const track = document.createElement("track");
      const get = (ext: string) =>
        "./films/" + id + "." + ext + "?v=" + hashes[ext].slice(0, 16);
      video.muted = true;
      video.playsInline = true;
      video.preload = "auto";
      video.src = get("mp4");
      const poster = new Image();
      poster.src = get("jpg");
      track.kind = "captions";
      track.srclang = "en";
      track.default = true;
      const loaded = new Promise<void>((resolve, reject) => {
        track.onload = () => resolve();
        track.onerror = () => reject(new Error(id + " captions failed"));
      });
      track.src = get("vtt");
      video.append(track);
      document.body.append(video);
      try {
        const bounded = new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error(id + " playback timeout")), 20000),
        );
        await Promise.race([
          bounded,
          Promise.all([loaded, poster.decode(), video.play()]),
        ]);
        video.pause();
        const seek = new Promise<void>(
          (resolve) => (video.onseeked = () => resolve()),
        );
        video.currentTime = video.duration - 0.26;
        await Promise.race([bounded, seek]);
        const cues = Array.from(track.track.cues ?? []);
        return {
          dimensions: [video.videoWidth, video.videoHeight],
          image: [poster.naturalWidth, poster.naturalHeight],
          cues: cues.length,
          seconds: video.duration,
          lastCue: cues.at(-1)?.endTime ?? 0,
          decoded: video.readyState,
          seek: video.currentTime,
        };
      } finally {
        video.removeAttribute("src");
        video.load();
        video.remove();
      }
    }, record);
    expect(data.dimensions, record.id).toEqual([1920, 1080]);
    expect(data.image).toEqual([1280, 720]);
    expect(data.cues).toBe(record.cues);
    expect(data.lastCue).toBeLessThan(data.seconds);
    expect(data.seconds).toBeCloseTo(record.frames / 24, 1);
    expect(data.seek).toBeGreaterThan(data.seconds - 0.4);
    expect(data.decoded).toBeGreaterThanOrEqual(2);
  }
});

test("In short windows, the picture, caption and skip controls fit together", async ({
  page,
}) => {
  await page.goto("./");
  await page.locator(".card").first().click();
  const screen = page.locator("video");
  await expect(page.locator(".captionStrip")).toContainText("[Elias]", {
    timeout: 20000,
  });
  await screen.evaluate((v: HTMLVideoElement) => v.pause());
  for (const [width, height] of [
    [1280, 720],
    [844, 390],
    [667, 375],
    [390, 844],
    [320, 658],
  ]) {
    await page.setViewportSize({ width, height });
    const box = await screen.boundingBox();
    expect(box!.width / box!.height).toBeCloseTo(16 / 9, 2);
    for (const current of [
      screen,
      page.locator(".captionStrip"),
      page.getByRole("button", { name: "Go to lab 01" }),
    ]) {
      await expect(current).toBeInViewport({ ratio: 0.995 });
    }
    expect(
      await page
        .getByRole("dialog")
        .evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(1);
  }
});
