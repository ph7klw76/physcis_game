// Simulates input and display constraints. No participant data or speech output.
import assert from "node:assert/strict";
import { chromium } from "@playwright/test";
import { writeFileSync, mkdirSync } from "node:fs";
const root = process.env.LIVE_URL || "http://127.0.0.1:4173/physcis_game/";
const dir = "test-results/access";
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({
  viewport: { width: 320, height: 800 },
  reducedMotion: "reduce",
});
const checks = {};
page.setDefaultTimeout(15000);
const btn = (name) => page.getByRole("button", { name });
const focus = () =>
  page.evaluate(() => [
    document.activeElement.tagName,
    document.activeElement.innerText?.slice(0, 55),
  ]);
const layout = async (id) => {
  await page.evaluate(() => document.fonts.ready);
  checks[id] = await page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - innerWidth,
    clipped: [
      ...document.querySelectorAll(
        "button, label, h1, h2, summary, .eyebrow, .mission",
      ),
    ]
      .filter((n) => n.offsetWidth && n.scrollWidth > n.clientWidth + 3)
      .map((n) => n.innerText.slice(0, 38)),
    narrowTargets: [...document.querySelectorAll("button, summary")]
      .filter(
        (n) => n.offsetWidth && Math.min(n.offsetWidth, n.offsetHeight) < 24,
      )
      .map((n) => n.getAttribute("aria-label") || n.innerText.slice(0, 20)),
  }));
  await page.screenshot({ path: dir + "/" + id + ".png", fullPage: true });
};
const spacing = async () =>
  page.addStyleTag({
    content:
      "*{line-height:1.5!important;letter-spacing:.12em!important; word-spacing:.16em!important} p{margin-bottom:2em!important}",
  });
await page.goto(root, { timeout: 60000 });
await layout("atlas320");
await spacing();
await layout("spacedAtlas");
await page.goto(root + "?lab=8&seed=ACCESS&mode=Standard");
await spacing();
await layout("spacedLab");
await page.emulateMedia({ forcedColors: "active", reducedMotion: "reduce" });
checks.media = await page.evaluate(() => ({
  forcedColors: matchMedia("(forced-colors: active)").matches,
  reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
}));
const goto = async (loc) => {
  for (let j = 0; j < 150; j++) {
    if (await loc.evaluate((n) => n === document.activeElement)) return j;
    await page.keyboard.press("Tab");
  }
  throw Error("Keyboard route failed");
};
const action = async (name) => {
  const n = await goto(btn(name));
  await page.keyboard.press("Enter");
  return n;
};
const x = page.getByRole("slider").first();
await x.waitFor();
checks.tabsToFirstSlider = await goto(x);
await page.keyboard.press("Home");
await action(/Run experiment/);
for (const key of ["End", "ArrowLeft"]) {
  await goto(x);
  await page.keyboard.press(key);
  await action(/Run experiment/);
}
await layout("forcedEvidence");
checks.afterMeasure = await focus();
checks.forcedPalette = await page.evaluate(() => ({
  heading: getComputedStyle(document.querySelector("h1")).color,
  background: getComputedStyle(document.querySelector("main")).backgroundColor,
  missionImage: getComputedStyle(document.querySelector(".objective"))
    .backgroundImage,
}));
checks.evidenceOverflow = await page
  .locator(".data .tableWrap")
  .evaluate((el) => el.scrollWidth - el.clientWidth);
checks.splitNumbers = await page.locator(".data td").evaluateAll(
  (cells) =>
    cells.filter((c) => {
      const r = document.createRange();
      r.selectNodeContents(c);
      return !c.querySelector("button") && r.getClientRects().length > 1;
    }).length,
);
await action(/^Model test$/);
checks.modelFocus = await focus();
await action(/Adjust test controls/);
await goto(x);
await page.keyboard.press("ArrowLeft");
const input = async (loc, text) => {
  await goto(loc);
  await page.keyboard.type(text);
};
await input(
  page.getByPlaceholder("What mechanism"),
  "A straight line may approximate attenuation.",
);
await input(
  page.getByPlaceholder("Why this setting"),
  "Check the thick end of the barrier.",
);
await action(/^Test models/);
checks.afterTest = await focus();
for (const name of ["Evidence favors", "Revised model"]) {
  await goto(page.getByRole("combobox", { name }));
  await page.keyboard.press("End");
}
await input(
  page.getByPlaceholder("What changed"),
  "The readings suggest curvature at short widths.",
);
await action(/^Blind prediction/);
checks.predictFocus = await focus();
await action(/Freeze models/);
checks.afterFreeze = await focus();
await layout("forcedPrediction");
checks.caseTree = (await page.locator("main").ariaSnapshot())
  .split("\n")
  .filter((s) => /spinbutton|group |invalid/.test(s));
for (const inputField of await page.locator(".case input").all())
  await input(inputField, "0.1");
await input(
  page.getByLabel("Interval reasoning"),
  "The extrapolated case has the weakest support.",
);
await action(/^Submit predictions/);
checks.confirmation = await focus();
await action(/^Seal report/);
checks.afterSeal = await focus();
await layout("forcedReport");
await page.emulateMedia({ forcedColors: "none" });
await page.setViewportSize({ width: 768, height: 1024 });
await page.goto(root + "?lab=10&seed=ACCESS&mode=Standard");
await page.evaluate(() => {
  const sizes = Array.from(document.querySelectorAll("body *"))
    .filter((e) => e instanceof HTMLElement && !e.closest("svg"))
    .map((e) => [e, parseFloat(getComputedStyle(e).fontSize)]);
  for (const [el, n] of sizes)
    el.style.setProperty("font-size", n * 2 + "px", "important");
});
await layout("largeText");
writeFileSync(dir + "/results.json", JSON.stringify(checks, null, 2));
console.log(JSON.stringify(checks));
await browser.close();
for (const id of [
  "modelFocus",
  "afterTest",
  "predictFocus",
  "afterFreeze",
  "afterSeal",
])
  assert.ok(["H2", "H1", "STRONG"].includes(checks[id][0]), id);
const labels = checks.caseTree.filter((s) => s.includes("spinbutton"));
assert.equal(new Set(labels).size, 6);
assert.equal(checks.splitNumbers, 0);
assert.equal(checks.evidenceOverflow, 0);
assert.ok(checks.media.forcedColors && checks.media.reducedMotion);
assert.equal(checks.forcedPalette.missionImage, "none");
assert.notEqual(checks.forcedPalette.heading, checks.forcedPalette.background);
for (const [id, view] of Object.entries(checks)) {
  if (!Object.hasOwn(view, "overflow")) continue;
  assert.equal(view.overflow, 0, id);
  assert.deepEqual(view.clipped, [], id);
  assert.deepEqual(view.narrowTargets, [], id);
}
