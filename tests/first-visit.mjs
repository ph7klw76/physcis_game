// First visits through the public UI. No app imports, stored state, seed overrides,
// hidden answer keys, network inspection or world-specific solution rules.
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
const url = process.env.LIVE_URL || "http://127.0.0.1:4173/physcis_game/";
const path =
  "test-results/" +
  (process.argv.includes("--follow") ? "follow-visit" : "first-visit");
mkdirSync(path, { recursive: true });
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const results = [];
const num = /-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/i;
const value = (s) => Number(s?.match(num)?.[0]);
const letters = ["A", "B"];
const key = (i, extended) =>
  String(i).padStart(2, "0") + (extended ? "-compare" : "-starter");
async function visit(i, extended, follow = false) {
  const id = follow ? String(i).padStart(2, "0") + "-follow" : key(i, extended);
  const page = await browser.newPage({
    viewport: { width: extended ? 1280 : 390, height: 860 },
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(9000);
  const main = page.getByRole("main"),
    read = () => main.innerText();
  const button = (name) => page.getByRole("button", { name });
  const click = async (name) => button(name).click();
  const select = (name) => page.getByRole("combobox", { name, exact: true });
  const input = (name) => page.getByRole("textbox", { name, exact: true });
  const open = async (title) => page.getByText(title, { exact: true }).click();
  const d = {
    id,
    route: follow ? "follow" : extended ? "compare" : "starter",
    status: "started",
    observations: [],
  };
  const checkpoint = async (label) => {
    d.screen = label;
    if (
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth + 1,
      )
    )
      throw Error("Page overflow at " + label);
  };
  try {
    await page.goto(url, { timeout: 45000 });
    const atlas = button(new RegExp("^" + String(i).padStart(2, "0") + " "));
    await atlas.click();
    await click("Go to lab " + String(i).padStart(2, "0"));
    if (!(await button("Mission brief").count())) throw Error("No mission");
    await click("Mission brief");
    const dialog = page.getByRole("dialog");
    d.title = await dialog.getByRole("heading").last().innerText();
    d.brief = await dialog.innerText();
    await dialog.getByRole("button", { name: "Field guide" }).click();
    await open("What do the instrument controls do?");
    await open("What should I hand in?");
    d.guide = await dialog.innerText();
    await click("Start investigating");
    await open("Try example settings");
    const pairs = button(/x -?\d.*· z /);
    const readings = async () => {
      const controls = await main.getByRole("spinbutton").all();
      const [x, z] = await Promise.all(
        controls.map(async (b) => +(await b.inputValue())),
      );
      await click(/^Run experiment/);
      const text = await read();
      const line = text
        .split("Last reading")
        .at(-1)
        .split("(y) · ")[1]
        ?.split("\n")[0];
      assert.ok(line?.includes("±"), line);
      const [y, sigma] = line.split("±").map(value);
      assert.ok(Number.isFinite(y) && sigma > 0);
      d.observations.push({ x, z, y, sigma });
    };
    await checkpoint("measure");
    if (extended) await click(/^Calibrate/);
    const n = await pairs.count();
    assert.ok(n >= 3);
    for (let j = 0; j < n; j++) {
      await pairs.nth(j).click();
      await readings();
    }
    d.examples = n;
    d.task = (await read()).includes("Task complete");
    const slider = page.getByRole("slider"),
      x = slider.first(),
      z = slider.last();
    if (extended) {
      await readings();
      if (follow && (await read()).includes("measure a fourth x")) {
        await x.press("End");
        if (!d.observations.map((r) => r.x).includes(+(await x.inputValue())))
          await readings();
      }
      const last = d.observations.at(-1);
      await z.press("End");
      const candidate = Number(await z.inputValue());
      if (d.observations.some((o) => o.x === last.x && o.z === candidate))
        await z.press("Home");
      await readings();
      if (follow && (await read()).includes("Repeat the x sweep")) {
        const held = +(await z.inputValue());
        const positions = [...new Set(d.observations.map((row) => row.x))];
        for (const pos of positions) {
          if (d.observations.some((row) => row.x === pos && row.z === held))
            continue;
          await x.fill(String(pos));
          await readings();
        }
      }
    }
    await click("2. Model test");
    await checkpoint("choose models");
    await open("How do I pick two models?");
    await open("What should I write?");
    const card = (text, k) =>
      text
        .split("Model " + k + "\n")
        .at(-1)
        .split(k === "A" ? "\nModel B\n" : "Fit and formula help")[0];
    const metric = (text, k) => {
      const block = card(text, k);
      return {
        mae: value(block.split("Held-out MAE ")[1]?.split("\n")[0]),
        rmse: value(block.split("Fit RMSE ")[1]?.split("\n")[0]),
        forecast: value(block.split("At controls ")[1]?.split(" ±")[0]),
      };
    };
    const initial = await read();
    d.reusedPrompt = initial.includes("already measured");
    d.noQuadraticValidation = !Number.isFinite(metric(initial, "B").mae);
    const choose = (k) => select("Model " + k);
    if (extended) {
      const options = await choose("A").getByRole("option").allTextContents();
      const ranking = [];
      for (const name of options) {
        if (["Fit terms", "Custom"].includes(name)) continue;
        await choose("A").selectOption({ label: name });
        const m = metric(await read(), "A");
        if (Number.isFinite(m.mae)) ranking.push({ name, mae: m.mae });
      }
      ranking.sort((u, v) => u.mae - v.mae);
      d.available = ranking;
      for (const [j, m] of ranking.slice(0, 2).entries())
        await choose(letters[j]).selectOption({ label: m.name });
    }
    d.models = await Promise.all(
      letters.map(async (k) => choose(k).inputValue()),
    );
    // Change x while keeping z fixed. Use the first new position or, on
    // the comparison route, the larger visible forecast gap of the two ends and a neighbor.
    const start = await x.inputValue();
    const options = [];
    for (const k of ["ArrowLeft", "ArrowRight", "Home", "End"]) {
      await x.fill(start);
      await x.press(k);
      const pos = +(await x.inputValue()),
        other = +(await z.inputValue());
      if (d.observations.some((o) => o.x === pos && o.z === other)) continue;
      const text = await read();
      const [a, b] = letters.map((k) => metric(text, k));
      const gap = Math.abs(a.forecast - b.forecast);
      if (Number.isFinite(gap) && gap > 0)
        options.push({ pos, other, a, b, gap });
      if (!extended && options.length) break;
    }
    if (!options.length) return { ...d, status: "no displayed split" };
    const test = options.sort((u, v) => v.gap - u.gap)[0];
    await x.fill(String(test.pos));
    d.test = test;
    d.physicalWarning = /must be positive|must be between 0 and 1/.test(
      await read(),
    );
    const preference = test.b.mae < test.a.mae ? "B" : "A";
    await select("Preferred model").selectOption(preference);
    const first = d.observations[0],
      second = d.observations[1];
    await input("Hypothesis").fill(
      "I favor " +
        d.models[letters.indexOf(preference)] +
        ". I observed " +
        first.y +
        " at x = " +
        first.x +
        " and " +
        second.y +
        " at x = " +
        second.x +
        ". I will check whether that trend continues.",
    );
    await input("Test plan").fill(
      "At x = " +
        test.pos +
        " and z = " +
        test.other +
        ", A predicts " +
        test.a.forecast +
        " and B predicts " +
        test.b.forecast +
        ". A reading closer to the other forecast outside two uncertainties would challenge my choice.",
    );
    if (!(await button(/^Test models/).isEnabled()))
      return { ...d, status: "test disabled" };
    await click(/^Test models/);
    await checkpoint("interpret");
    await open("How do I choose a verdict?");
    const text = await read();
    const misses = Array.from(text.matchAll(/missed by ([\d.e+-]+)σ/g), (m) =>
      Number(m[1]),
    );
    assert.equal(misses.length, 2);
    d.misses = misses;
    const [a, b] = misses;
    d.verdict =
      a > 2 && b > 2
        ? "Neither"
        : a <= 2 && b <= 2
          ? "Both plausible"
          : a <= 2
            ? "Favor A"
            : "Favor B";
    await select("Evidence favors").selectOption(d.verdict);
    if (d.verdict === "Neither")
      await open("Both models failed? Plan a revision");
    let best = a <= b ? "A" : "B";
    if (follow) {
      await open("How can I improve a fit?");
      const ranking = [];
      const model = choose(best);
      const previous = await model.inputValue();
      for (const name of await model.getByRole("option").allTextContents()) {
        if (["Fit terms", "Custom"].includes(name)) continue;
        await model.selectOption({ label: name });
        const text = await read();
        const { mae } = metric(text, best);
        const outside = value(
          card(text, best)
            .split("Practice checks outside allowed range · ")[1]
            ?.split(" of")[0],
        );
        if (Number.isFinite(mae) && outside === 0) ranking.push({ name, mae });
      }
      ranking.sort((u, v) => u.mae - v.mae);
      d.revisionOptions = ranking;
      d.revision = ranking[0]?.name ?? previous;
      await model.selectOption({ label: d.revision });
    }
    await select("Revised model").selectOption(best);
    await input("Revised theory").fill(
      "The misses were " +
        a +
        " and " +
        b +
        " combined standard deviations. " +
        (follow
          ? "I chose " +
            d.revision +
            " after comparing held-out errors and practice limits."
          : "I kept " + best + " for the smaller miss.") +
        " A missing dependence on the second control could still change the outcome.",
    );
    await click(/^Blind prediction/);
    await checkpoint("commit");
    d.preReveal = (await read())
      .split("Blind prediction\n")
      .at(-1)
      .split("Freeze models and reveal cases")[0];
    await click(/Freeze models and reveal cases/);
    await open("How wide should an interval be?");
    await checkpoint("intervals");
    const caseText = await read();
    const ses = Array.from(
      caseText.matchAll(/Revised fit SE · ([^\n]+)/g),
      (m) => value(m[1]),
    );
    assert.equal(ses.length, 3);
    d.se = ses;
    const predictions = page.getByRole("spinbutton", {
      name: /Prediction · case/,
    });
    const widths = page.getByRole("spinbutton", { name: /Half-width · case/ });
    const attempt = async (k) => {
      await click("Use model " + k);
      const values = [];
      for (const p of await predictions.all()) {
        const raw = await p.inputValue();
        const problem =
          raw === "" || (await p.getAttribute("aria-invalid")) === "true";
        values.push({ raw, problem });
      }
      assert.equal(values.length, 3);
      return values;
    };
    d.primary = await attempt(best);
    d.primaryInvalid = d.primary.filter((p) => p.problem).length;
    let chosen = d.primary;
    if (d.primaryInvalid) {
      d.other = await attempt(best === "A" ? "B" : "A");
      chosen = d.primary.map((p, j) => (p.problem ? d.other[j] : p));
      for (const [j, v] of chosen.entries())
        if (!v.problem) await predictions.nth(j).fill(v.raw);
    }
    d.bothInvalid = chosen.filter((p) => p.problem).length;
    d.practiceFlag = d.preReveal.includes("practice checks");
    d.recovered = [];
    if (d.bothInvalid)
      d.blockedText = (await read())
        .split("Use model B")
        .at(-1)
        .split("Interval reasoning")[0];
    for (const [j, v] of chosen.entries()) {
      if (!v.problem) continue;
      const group = page.getByRole("group", {
        name: new RegExp("^Case " + (j + 1) + ","),
      });
      const help = await group.innerText();
      if (
        !help.includes("Closest measured settings") ||
        !help.includes("start with their midpoint")
      )
        return { ...d, status: "no admissible model forecast" };
      const refs = Array.from(
        help.matchAll(
          /#([\d+#]+) · x [\d.e+-]+ · z [\d.e+-]+ · y ([\d.e+-]+) ± ([\d.e+-]+)/g,
        ),
        (m) => ({ reading: m[1], y: +m[2], sigma: +m[3] }),
      );
      assert.equal(refs.length, 2);
      const [u, w] = refs;
      const middle = (u.y + w.y) / 2;
      const width =
        (Math.abs(u.y - w.y) / 2 + Math.max(u.sigma, w.sigma)) *
        (j === 2 ? 2 : 1);
      await group
        .getByRole("button", { name: /Build interval from limits/ })
        .click();
      await group
        .getByRole("spinbutton", { name: /Lower limit/ })
        .fill(String(middle - width));
      await group
        .getByRole("spinbutton", { name: /Upper limit/ })
        .fill(String(middle + width));
      const apply = group.getByRole("button", { name: /Apply limits/ });
      if (!(await apply.isEnabled()))
        return { ...d, status: "limits rejected" };
      if (!d.recovered.length)
        await group.screenshot({ path: path + "/" + id + "-range.png" });
      await apply.click();
      assert.ok(
        Math.abs(+(await predictions.nth(j).inputValue()) - middle) < 1e-7,
      );
      assert.ok(Math.abs(+(await widths.nth(j).inputValue()) - width) < 1e-7);
      d.recovered.push({ case: j + 1, refs, middle, width });
    }
    if (ses.some((s) => !(s > 0))) return { ...d, status: "width undefined" };
    for (const [j, s] of ses.entries())
      if (!chosen[j].problem)
        await widths
          .nth(j)
          .fill(String(+(1.28 * s * (j === 2 ? 2 : 1)).toPrecision(4)));
    // Only the exploratory route responds to the visible width warning.
    const check = page.getByRole("complementary", { name: "Interval check" });
    if (follow && (await check.count())) {
      const shown = await check.innerText();
      const scale = value(shown.split("Held-out MAE · ")[1]?.split(" ")[0]);
      d.narrowWarning = shown.includes("Half-width below");
      if (d.narrowWarning && scale > 0) {
        d.reviewedScale = scale;
        for (const [j, s] of ses.entries())
          if (!chosen[j].problem) {
            const width = Math.max(scale, 1.28 * s) * (j === 2 ? 2 : 1);
            await widths.nth(j).fill(String(+width.toPrecision(5)));
          }
      }
    }
    const adjustments = d.recovered
      .map(
        ({ case: n, refs }) =>
          "For case " +
          n +
          " I used the midpoint of readings #" +
          refs[0].reading +
          " and #" +
          refs[1].reading +
          " as a rough local estimate. I allowed for their spread and the larger measurement error. The same local trend might not continue.",
      )
      .join(" ");
    await input("Interval reasoning").fill(
      "For model estimates I started at 1.28 times the displayed standard error. " +
        (d.reviewedScale
          ? "I used the larger of that and the held-out miss as a rough allowance for the wrong curve. "
          : "") +
        "I doubled the last width because case 3 is beyond my measured range. " +
        adjustments,
    );
    await checkpoint("submit");
    if (!(await button("Submit predictions").isEnabled()))
      return { ...d, status: "submission disabled" };
    await click("Submit predictions");
    await click("Seal report");
    await button("Download report").waitFor();
    const report = await read();
    d.total = value(report.match(/\d+\s*\/\s*100/)?.[0]);
    d.transfer = value(
      report.split("Predictive index · You ")[1]?.split("/")[0],
    );
    d.covered = value(report.match(/\d\/3 intervals/)?.[0]);
    assert.ok([d.total, d.transfer, d.covered].every(Number.isFinite));
    // The first visible report and duel outcomes are observations only.
    d.opponent = value(report.match(/AI (\d+)\/100/)?.[1]);
    d.duelResult = report.match(
      /(AI wins this round|You beat the AI|Tie) · [^\n]*/,
    )?.[0];
    const inView = async (name) => {
      const action = button(name);
      return (
        (await action.count()) > 0 &&
        action.first().evaluate((el) => {
          const box = el.getBoundingClientRect();
          return box.top >= 0 && box.bottom <= innerHeight;
        })
      );
    };
    d.lawVisible = await inView("Reveal governing law");
    d.puzzleVisible = await inView("Try puzzle");
    return { ...d, status: "sealed" };
  } catch (e) {
    d.error = String(e).slice(0, 400);
    d.visible = (await read().catch(() => "")).slice(0, 1600);
    return { ...d, status: "automation error" };
  } finally {
    await page.close();
  }
}
try {
  for (let i = 1; i <= Number(process.env.COUNT || 10); i++) {
    const routes = process.argv.includes("--follow")
      ? [visit(i, true, true)]
      : [visit(i, false), visit(i, true)];
    for (const r of await Promise.all(routes)) {
      results.push(r);
      console.log(
        r.id,
        r.title,
        r.status,
        r.verdict,
        r.primaryInvalid,
        r.bothInvalid,
        r.transfer,
        r.error || "",
      );
    }
    writeFileSync(path + "/sessions.json", JSON.stringify(results, null, 2));
    if (results.some((d) => d.status === "automation error"))
      throw Error("Automation failure. Inspect sessions.json");
  }
  if (!process.argv.includes("--audit"))
    assert.ok(
      results.every((d) => d.status === "sealed"),
      "A first visit failed to finish",
    );
} finally {
  await browser.close();
}
