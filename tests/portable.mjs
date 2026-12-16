// Test the extracted bundle in a fresh, offline browser profile. No server,
// extension or browser flags to relax cross-origin rules are required.
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const directory = resolve(process.env.PORTABLE_DIR || "../finish/portable");
const url = pathToFileURL(resolve(directory, "screening.html")).href;
const requested = process.argv.slice(2);
const files = ["checks", "outcome-checks"].flatMap((k) =>
  JSON.parse(readFileSync("film/" + k + ".json", "utf8")),
);
const clips = files.filter(
  ({ id }) => !requested.length || requested.includes(id),
);
assert.equal(clips.length, requested.length || 31);
const browser = await chromium.launch({ channel: "chrome" });
try {
  const context = await browser.newContext({ offline: true });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url());
  });
  page.on("console", (r) => {
    if (r.type() === "error") errors.push(r.text().slice(0, 160));
  });
  for (const clip of clips) {
    const { id } = clip;
    await page.goto(url + "#" + id);
    await page.waitForFunction(
      (id) => {
        const v = document.querySelector("video");
        if (v?.error) throw Error(v.error.message);
        if (v?.querySelector("track")?.readyState === 3)
          throw Error("Failed captions for " + id);
        return (
          v?.src.includes("/" + id + ".mp4") &&
          v.readyState > 0 &&
          v.textTracks[0]?.cues?.length
        );
      },
      id,
      { timeout: 12000 },
    );
    const status = await page.locator("video").evaluate(async (v) => {
      const t = v.textTracks[0];
      t.mode = "showing";
      const cue = t.cues[0];
      v.muted = true;
      v.currentTime = (cue.startTime + cue.endTime) / 2;
      await v.play();
      return {
        word: cue.text.replace(/\s+/g, " ").trim(),
        width: v.videoWidth,
        height: v.videoHeight,
        count: t.cues.length,
      };
    });
    assert.deepEqual([status.width, status.height], [1920, 1080]);
    await page.waitForFunction(
      (word) =>
        document.querySelector(".captionStrip")?.textContent.trim() === word,
      status.word,
      { timeout: 3200 },
    );
    await page.locator("video").evaluate((v) => v.pause());
    const track = readFileSync(
      resolve(directory, "films", id + ".vtt"),
      "utf8",
    );
    assert.equal(status.count, track.split("-->").length - 1);
    assert.equal(await page.locator("[role=alert]").count(), 0);
    assert.deepEqual(errors, []);
    console.log(id, status.count, "cues available offline");
  }
} finally {
  await browser.close();
}
