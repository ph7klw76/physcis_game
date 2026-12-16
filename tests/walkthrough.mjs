import { chromium } from "@playwright/test";
import { writeFileSync, mkdirSync } from "node:fs";
mkdirSync("test-results/walkthrough", { recursive: true });
const phase = "review";
const root = process.env.LIVE_URL || "http://127.0.0.1:4173/physcis_game/";
const cases = [
  [
    "Power × z",
    "Linear × z",
    "Distance doubling should give a common ratio across masses.",
    [1, 2, 4, 8],
    2,
    4,
    6,
  ],
  [
    "Linear × z",
    "Interaction",
    "At constant force acceleration should fall linearly with launch speed.",
    [0, 2, 4, 8],
    2,
    6,
    6,
  ],
  [
    "Power × z",
    "Linear × z",
    "Doubling speed should multiply drag by the same factor at both densities.",
    [0.5, 1, 2, 4],
    1,
    2,
    6,
  ],
  [
    "Interaction",
    "Quadratic",
    "Stronger repulsion shifts the zero outward. A straight segment might describe the crossing.",
    [1.5, 1.8, 2, 3],
    1,
    1.5,
    2.4,
  ],
  [
    "Two inputs",
    "Interaction",
    "Increasing the load lengthens the period, with a smaller change for large swings.",
    [0.2, 1, 2, 4],
    1,
    2,
    3,
  ],
  [
    "Linear × z",
    "Two inputs",
    "Charge reversal should reverse the vertical kick, and velocity should change its slope.",
    [-4, 0, 2, 4],
    1,
    -1,
    -2,
  ],
  [
    "Interaction",
    "Power",
    "Increasing tension may make the frequency rise faster with wave number.",
    [0.5, 1, 2, 4],
    1,
    5,
    3,
  ],
  [
    "Exponential",
    "Two inputs",
    "Equal increments of barrier width might attenuate transmission by the same factor.",
    [0.1, 0.5, 1, 1.5],
    1,
    2,
    1.8,
  ],
  [
    "Interaction",
    "Two inputs",
    "A stronger bias might reduce the slope of the order loss at the transition.",
    [0.5, 1.5, 2, 3.5],
    0.05,
    0.3,
    2.5,
  ],
  [
    "Interaction",
    "Two inputs",
    "Speed reversal may shift the inward acceleration differently at each radius.",
    [1, 2, 4, 6],
    2,
    -2,
    5.5,
  ],
];
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage();
page.setDefaultTimeout(25000);
const out = [];
for (const [i, [a, b, h, x, z, z2, hold]] of cases.entries()) {
  await page.setViewportSize({ width: i % 2 ? 390 : 1340, height: 920 });
  await page.goto(root + "?lab=" + (i + 1) + "&seed=UNDERGRAD&mode=Standard", {
    timeout: 60000,
  });
  const btn = (name) => page.getByRole("button", { name });
  const loc = (s) => page.locator(s);
  const change = async (a, b) => {
    await page.getByRole("slider").nth(0).fill(String(a));
    await page.getByRole("slider").nth(1).fill(String(b));
  };
  const title = await loc("h1").innerText();
  const log = { title, a, b, h };
  await btn(/Calibrate/).click();
  for (const [m, n] of [
    ...x.map((m) => [m, z]),
    ...x.map((m) => [m, z2]),
    [x[1], z2],
  ]) {
    await change(m, n);
    await btn(/Run experiment/).click();
  }
  log.observations = await loc(".data tbody tr").allInnerTexts();
  if (i === 0 || i === 6)
    await page.screenshot({
      path: "test-results/walkthrough/" + phase + "-rig-" + i + ".png",
      fullPage: true,
    });
  await page
    .getByLabel("Field notes")
    .fill(
      "The repeated reading tests scatter near the middle. I held z fixed for each sweep.",
    );
  await btn("2. Model test").click();
  await change(hold, z2);
  await loc(".model select").nth(0).selectOption(a);
  await loc(".model select").nth(1).selectOption(b);
  log.models = await loc(".model").allInnerTexts();
  if ([1, 3, 5, 7, 9].includes(i))
    await page.screenshot({
      path: "test-results/walkthrough/" + phase + "-" + i + ".png",
      fullPage: true,
    });
  await page.getByPlaceholder("What mechanism").fill(h);
  await page
    .getByPlaceholder("Why this setting")
    .fill(
      "Keep z at " +
        z2 +
        " and test x = " +
        hold +
        " in the second sweep. A miss larger than two uncertainties challenges A.",
    );
  await btn(/Test models ·/).click();
  const frozen = await loc(".tip").last().innerText();
  log.frozen = frozen;
  const [da, db] = Array.from(
    frozen.matchAll(/missed by ([0-9e+.-]+)/g),
    (m) => +m[1],
  );
  if (!Number.isFinite(da + db)) throw Error("Missing frozen forecasts");
  const verdict =
    da > 2 && db > 2
      ? "Neither"
      : da <= 2 && db <= 2
        ? "Both plausible"
        : da < db
          ? "Favor A"
          : "Favor B";
  await page.getByLabel("Evidence favors").selectOption(verdict);
  let best = da <= db ? "A" : "B";
  const revise = [
    null,
    "1/y ~ 1/z, x^2/z",
    null,
    "y ~ 1/x^2,z/x^4",
    "1/y ~ 1/sqrt(z),x^2/sqrt(z)",
    null,
    "y^2 ~ x^2*z,x^4",
    "log(y) ~ 1,x,z,x*z",
    "1/y ~ 1, x, x^2, x*z, z",
    "y ~ 1/x^2,1/x,z",
  ][i];
  if (revise && verdict === "Neither") {
    await loc(".model select").nth(1).selectOption("Fit terms");
    await page.getByLabel("Terms B").fill(revise);
    best = "B";
    log.revised = await loc(".model").nth(1).innerText();
  }
  await page
    .getByPlaceholder("What changed")
    .fill(
      "The two misses are " +
        da +
        " and " +
        db +
        " standard deviations. I would use " +
        best +
        " provisionally, and test whether a third z setting reverses this ordering.",
    );
  if (await page.getByLabel("Revised model").count())
    await page.getByLabel("Revised model").selectOption(best);
  await btn("Blind prediction").click();
  await btn("Freeze models and reveal cases").click();
  await btn("Use model " + best).click();
  for (const field of await loc(".case").all()) {
    let val = +(await field.locator("input").first().inputValue());
    if (
      !(await field.locator("input").first().inputValue()) ||
      (await field.locator(".warning").count())
    ) {
      val = Math.max(0.01, Math.min(0.99, val));
      await field.locator("input").first().fill(String(val));
    }
    await field
      .locator("input")
      .nth(1)
      .fill(String(+(Math.abs(val) * 0.15 + 0.01).toPrecision(3)));
  }
  if (await page.getByLabel("Interval reasoning").count())
    await page
      .getByLabel("Interval reasoning")
      .fill(
        "I allowed 15 percent for model mismatch, with a small absolute floor near zero.",
      );
  await btn("Submit predictions").click();
  if (await page.getByRole("dialog").count())
    await page.getByRole("dialog").getByText("Seal report").click();
  log.total = await loc(".score").innerText();
  log.task = await loc(".objective").innerText();
  if (!log.task.includes("Task complete")) throw Error("Mission incomplete");
  if (i === 3 || i === 8)
    await page.screenshot({
      path: "test-results/walkthrough/report-" + i + ".png",
      fullPage: true,
    });
  log.result = await loc(".panel").first().innerText();
  log.feedback = await loc(".metric").allInnerTexts();
  out.push(log);
  writeFileSync(
    "test-results/walkthrough/" + phase + ".json",
    JSON.stringify(out, null, 2),
  );
  console.log(
    title,
    log.total,
    log.result.split("\n").find((s) => s.includes("Predictive index")),
    verdict,
    da,
    db,
  );
}
await browser.close();
