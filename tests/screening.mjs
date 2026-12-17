// A full screening takes about 18 minutes and is independent of the quick CI
// playback and seeking tests. Run with the same production files as the site.
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { practiceFlight } from "../src/flight.ts";
import { truth } from "../src/physics.ts";

const url = process.env.LIVE_URL || "http://127.0.0.1:4173/physcis_game/";
const load = (name) =>
  JSON.parse(readFileSync("film/" + name + ".json", "utf8"));
const timeline = load("timeline");
const files = [...load("checks"), ...load("outcome-checks")];
const requested = new Set(process.argv.slice(2));
const plans = files.filter((r) => !requested.size || requested.has(r.id));
assert.equal(
  plans.length,
  requested.size || 31,
  "Use film IDs, for example last-light-03 or end-03-hold.",
);
const report = { url, started: new Date().toISOString(), screenings: [] };
const output = process.env.SCREENING_REPORT || "test-results/screening.json";
mkdirSync(dirname(output), { recursive: true });
const save = () =>
  writeFileSync(output, JSON.stringify(report, null, 2) + "\n");

// Observe from document creation. A mission video is removed in the same
// event that opens its lab, so capture the event before React handles it.
function observe() {
  const records = (window.screenings = {});
  const observeEvent = ({ type, target: v }) => {
    if (!(v instanceof HTMLVideoElement)) return;
    const match = /\/(last-light-\d\d|end-\d\d-(?:hold|clear))\.mp4/.exec(
      v.getAttribute("src") || "",
    );
    if (!match) return;
    const row = (records[match[1]] ??= {
      src: v.getAttribute("src"),
      initial: v.currentTime,
      samples: 0,
      seeks: 0,
      rateChanges: 0,
      stalls: 0,
      maxGap: 0,
      position: 0,
    });
    if (type === "seeking") row.seeks++;
    if (type === "ratechange" && v.playbackRate !== 1) row.rateChanges++;
    if (type === "waiting" && v.currentTime > 0.1) row.stalls++;
    if (type === "error") row.error = v.error?.message || "Playback failed";
    if (type === "timeupdate") {
      row.samples++;
      row.maxGap = Math.max(row.maxGap, v.currentTime - row.position);
      row.position = v.currentTime;
    }
    if (type === "ended") {
      const quality = v.getVideoPlaybackQuality();
      Object.assign(row, {
        ended: v.ended,
        duration: v.duration,
        rate: v.playbackRate,
        width: v.videoWidth,
        height: v.videoHeight,
        cues: v.textTracks[0]?.cues?.length,
        total: quality.totalVideoFrames,
        dropped: quality.droppedVideoFrames,
        poster: v.getAttribute("poster"),
        track: v.querySelector("track")?.getAttribute("src"),
      });
    }
  };
  for (const name of [
    "play",
    "ratechange",
    "seeking",
    "waiting",
    "timeupdate",
    "ended",
    "error",
  ])
    document.addEventListener(name, observeEvent, true);
}

async function watch(page, film) {
  const { id, hashes } = film;
  const version = (ext) =>
    "./films/" + id + "." + ext + "?v=" + hashes[ext].slice(0, 16);
  const player = page.locator("video");
  await player.waitFor();
  assert.equal(await player.getAttribute("src"), version("mp4"));
  await page.waitForFunction(
    (id) => {
      const entry = window.screenings[id];
      return entry?.ended || entry?.error;
    },
    id,
    { timeout: Math.ceil(1000 * film.seconds) + 70000 },
  );
  const result = await page.evaluate((id) => window.screenings[id], id);
  if (result.error) throw Error(id + " " + result.error);
  const viewport = page.viewportSize();
  report.screenings.push({ id, sha256: hashes.mp4, viewport, ...result });
  save();
  console.log(
    id,
    result.duration,
    result.total,
    "frames,",
    result.dropped,
    "dropped,",
    result.stalls,
    "stalls",
  );
  assert.equal(result.src, version("mp4"));
  assert.equal(result.poster, version("jpg"));
  assert.equal(result.track, version("vtt"));
  assert.equal(result.cues, film.cues);
  assert.equal(result.seeks, 0);
  assert.equal(result.rate, 1);
  assert.equal(result.rateChanges, 0);
  assert.equal(result.width, 1920);
  assert.equal(result.height, 1080);
  assert.ok(result.initial < 0.15 && result.ended && result.samples > 8);
  assert.ok(Math.abs(result.duration - film.seconds) < 0.05);
  assert.ok(result.position > film.seconds - 0.6);
  assert.ok(result.total - result.dropped >= 0.9 * film.frames);
}

async function seal(page, i, seed) {
  // Force a hold by using identical, very narrow intervals. These are test
  // inputs to exercise the retry, not an example of good model selection.
  const click = async (text) => page.getByText(text, { exact: true }).click();
  await page.goto(url + "?lab=" + (i + 1) + "&seed=" + seed + "&mode=Standard");
  await click("Calibrate · 1 credit");
  const x = page.getByRole("slider").first();
  for (const key of ["Home", "End", "ArrowLeft"]) {
    await x.press(key);
    await page.getByRole("button", { name: /Run experiment/ }).click();
  }
  await click("2. Model test");
  await x.press("ArrowLeft");
  await page
    .getByPlaceholder(/What mechanism/)
    .fill("Linear dependence at the chosen settings.");
  await page
    .getByPlaceholder(/Why this setting/)
    .fill("Look for curvature near the boundary.");
  await page.getByText(/Test models ·/).click();
  await page.getByLabel("Evidence favors").selectOption("Both plausible");
  await page.getByLabel("Revised model").selectOption("B");
  await page
    .getByPlaceholder(/What changed/)
    .fill("We need more data at intermediate settings.");
  await page.getByRole("button", { name: "Blind prediction" }).click();
  await click("Freeze models and reveal cases");
  await page.getByLabel(/Prediction · case 1/).waitFor();
  const predictions = await page.getByLabel(/Prediction · case/).all();
  assert.equal(predictions.length, 3);
  for (const n of predictions) await n.fill("0.4526");
  for (const n of await page.getByLabel(/± Half-width · case/).all())
    await n.fill("0.0001");
  await page
    .getByLabel("Interval reasoning")
    .fill("Reject narrow intervals in this playback test.");
  await click("Submit predictions");
  await click("Seal report");
  await page.getByText("Try a course correction", { exact: true }).waitFor();
}

const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  for (const [i, f] of timeline.entries()) {
    const data = plans.find((r) => r.id === f.id);
    const prefix = "end-" + String(i).padStart(2, "0") + "-";
    const hold = plans.find((r) => r.id === prefix + "hold");
    const clear = plans.find((r) => r.id === prefix + "clear");
    if (!data && !hold && !clear) continue;
    const page = await browser.newPage({
      viewport:
        i % 2 ? { width: 390, height: 844 } : { width: 1280, height: 800 },
      reducedMotion: "reduce",
    });
    page.setDefaultTimeout(30000);
    const faults = [];
    page.on("pageerror", (e) => faults.push(e.message));
    try {
      await page.addInitScript(observe);
      if (data) {
        await page.goto(url);
        if (i)
          await page
            .locator(".card")
            .nth(i - 1)
            .click();
        else await page.getByRole("button", { name: /Opening film/ }).click();
        await watch(page, data);
        if (i) {
          await page.locator(".viewport").waitFor();
          assert.equal((await page.locator("h1").innerText()).trim(), f.world);
        }
      }
      if (hold || clear) {
        const seed = "screening-test";
        await seal(page, i - 1, seed);
        const screen = page.getByRole("region", { name: "Flight outcome" });
        const grade = await page.locator(".score").innerText();
        if (hold) {
          await screen.locator("video").evaluate((v) => v.play());
          await watch(page, hold);
        }
        if (clear) {
          await screen
            .getByText("Try a course correction", { exact: true })
            .click();
          const p = practiceFlight(i - 1, seed);
          await screen
            .getByLabel(/Practice prediction/)
            .fill(String(truth(i - 1, seed, p.x, p.z)));
          await screen.getByText("Check course", { exact: true }).click();
          await screen.getByRole("status").waitFor();
          await watch(page, clear);
          assert.equal(await page.locator(".score").innerText(), grade);
        }
      }
      assert.deepEqual(faults, []);
    } finally {
      await page.close();
    }
  }
  assert.equal(report.screenings.length, plans.length);
  report.finished = new Date().toISOString();
  save();
} finally {
  await browser.close();
}
