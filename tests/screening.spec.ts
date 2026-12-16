import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";

type Entry = { id: string; frames: number; hashes: Record<string, string> };
const read = (name: string): Entry[] =>
  JSON.parse(readFileSync("film/" + name + ".json", "utf8"));
const records = [...read("checks"), ...read("outcome-checks")];
const file = (record: Entry, ext: string) =>
  "./films/" + record.id + "." + ext + "?v=" + record.hashes[ext].slice(0, 16);

test("Screening room plays both branches, honours the URL, and preserves the grade book", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const movie = page.locator("video");
  const changes: string[] = [];
  page.on("pageerror", (e) => changes.push(e.message));
  await page.goto("./screening.html#end-01-hold");
  const stored = () => page.evaluate(() => JSON.stringify(localStorage));
  const before = await stored();
  const episode = page.getByRole("navigation", { name: "This universe" });
  await expect(episode.getByRole("link", { name: /On hold/ })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(movie).toHaveJSProperty("paused", true);
  await episode.getByRole("link", { name: /Cleared/ }).click();
  await expect(page).toHaveURL(/#end-01-clear$/);
  await expect(page.locator("h1")).toHaveText("Beacon recovered");
  await expect
    .poll(() => movie.evaluate((v: HTMLVideoElement) => v.currentTime), {
      timeout: 20000,
    })
    .toBeGreaterThan(0.1);
  await page.goBack();
  await expect(page).toHaveURL(/#end-01-hold$/);
  await expect(movie).toHaveAttribute("src", /end-01-hold\.mp4\?v=\w{16}$/);
  await page.getByLabel("Play next automatically").check();
  await movie.evaluate(async (v: HTMLVideoElement) => {
    v.muted = true;
    await v.play();
    v.currentTime = v.duration - 0.45;
  });
  await expect(movie).toHaveAttribute("src", /end-01-clear\.mp4\?v=\w{16}$/, {
    timeout: 18000,
  });
  await expect
    .poll(() => movie.evaluate((v: HTMLVideoElement) => v.currentTime), {
      timeout: 20000,
    })
    .toBeGreaterThan(0.1);
  await page.getByText("Transcript", { exact: true }).click();
  await expect(movie).toHaveJSProperty("paused", true);
  await expect(page.locator(".screenWords")).toContainText("caught the beacon");
  await episode.getByRole("link", { name: /Briefing/ }).click();
  await page.getByText("Transcript and chapters").click();
  await expect(page.locator(".screenWords button")).toHaveCount(9);
  await page.locator(".screenWords button").last().click();
  await expect
    .poll(() => movie.evaluate((v: HTMLVideoElement) => v.currentTime), {
      timeout: 20000,
    })
    .toBeGreaterThan(40);
  await movie.evaluate((v: HTMLVideoElement) => v.pause());
  for (const [width, height] of [
    [320, 660],
    [390, 844],
    [667, 375],
    [980, 740],
    [1280, 720],
    [1680, 1050],
  ]) {
    await page.setViewportSize({ width, height });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      ),
    ).toBeLessThanOrEqual(1);
  }
  expect(await stored()).toEqual(before);
  expect(changes).toEqual([]);
  const scan = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(
    scan.violations.map((v) => [
      v.id,
      v.nodes.map((n) => [n.target, n.failureSummary]),
    ]),
  ).toEqual([]);
});

test("Every screening room link selects the right print, poster, transcript and download", async ({
  page,
}) => {
  test.setTimeout(260000);
  const video = page.locator("video");
  const nav = page.getByRole("navigation", { name: "Film library" });
  await page.goto("./screening.html");
  await expect(nav.locator("a")).toHaveCount(11);
  const seen = new Set<string>();
  for (let i = 0; i <= 10; i++) {
    if (i) await nav.locator("a").nth(i).click();
    const group = page.getByRole("navigation", { name: "This universe" });
    const expected = records.filter(
      (f) =>
        f.id.endsWith("light-" + String(i).padStart(2, "0")) ||
        f.id.startsWith("end-" + String(i).padStart(2, "0") + "-"),
    );
    expect(expected).toHaveLength(i ? 3 : 1);
    for (const row of expected) {
      if (i) await group.locator('a[href="#' + row.id + '"]').click();
      await expect(video).toHaveAttribute("src", file(row, "mp4"));
      await expect(video).toHaveAttribute("poster", file(row, "jpg"));
      await expect(video.locator("track")).toHaveAttribute(
        "src",
        file(row, "vtt"),
      );
      await expect(page.locator("a[download]").first()).toHaveAttribute(
        "href",
        file(row, "mp4"),
      );
      await expect(page.locator("a[download]").last()).toHaveAttribute(
        "href",
        file(row, "vtt"),
      );
      await expect(nav.locator('[aria-current="page"]')).toHaveAttribute(
        "href",
        "#" + row.id,
      );
      await expect
        .poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState), {
          timeout: 20000,
        })
        .toBeGreaterThanOrEqual(2);
      await video.evaluate((v: HTMLVideoElement) => v.pause());
      await expect(page.locator(".screenWords")).toContainText("Transcript");
      if (i === 1 || i === 0) {
        await expect
          .poll(
            () =>
              nav
                .locator("img")
                .evaluateAll((imgs) =>
                  imgs.every(
                    (img) => (img as HTMLImageElement).naturalWidth > 0,
                  ),
                ),
            { timeout: 25000 },
          )
          .toBe(true);
      }
      seen.add(row.id);
    }
  }
  expect(seen.size).toBe(31);
  await expect(page.getByRole("button", { name: "Next film" })).toBeDisabled();
  await page.getByRole("link", { name: "Back to game" }).click();
  await expect(page.locator(".card")).toHaveCount(10);
});

test("Continuous screening follows the chosen story and keeps the viewer's controls", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("./screening.html#last-light-01");
  const v = page.locator("video");
  const order = page.getByRole("combobox", { name: "Play order" });
  await expect(order).toHaveCount(0);
  await page.getByLabel("Play next automatically").check();
  await order.selectOption("story");
  await v.evaluate(async (video: HTMLVideoElement) => {
    video.muted = true;
    video.volume = 0.4;
    video.playbackRate = 1.5;
    await video.play();
    video.textTracks[0].mode = "disabled";
    video.currentTime = video.duration - 0.75;
  });
  await expect(page).toHaveURL(/#end-01-clear$/, { timeout: 20000 });
  await expect(v).toHaveJSProperty("paused", false);
  await v.evaluate((video: HTMLVideoElement) => video.pause());
  await expect(v).toHaveJSProperty("muted", true);
  await expect(v).toHaveJSProperty("volume", 0.4);
  await expect(v).toHaveJSProperty("playbackRate", 1.5);
  expect(
    await v.evaluate((video: HTMLVideoElement) => video.textTracks[0].mode),
  ).toBe("disabled");
  await page.getByRole("button", { name: "Previous film" }).click();
  await expect(page).toHaveURL(/#last-light-01$/);
  await order.selectOption("lessons");
  await page.getByRole("button", { name: "Next film" }).click();
  await expect(page).toHaveURL(/#last-light-02$/);
  await expect(v).toHaveJSProperty("muted", true);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    ),
  ).toBeLessThanOrEqual(1);
});
