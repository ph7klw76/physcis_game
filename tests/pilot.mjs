// Synthetic strategies only. No users, identifiers, tracking, or externally supplied observations.
import {
  init,
  sample,
  calibrate,
  fit,
  quality,
  verdict,
  assess,
  validation,
  valid,
} from "../src/analysis.ts";
import { worlds, random, targets, fmt } from "../src/physics.ts";
import { domain } from "../src/inquiry.ts";
import { mkdirSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const levels = ["clustered", "single-sweep", "controlled", "transformed"];
const perGroup = 48;
const edition = process.argv.includes("--previous")
  ? 2
  : init(0, "test", 1).edition;
const protocols = [
  [[1, 2, 4, 8], 2, 4, "Power × z", "Exponential"],
  [[0, 2, 4, 8], 2, 6, "1/y ~ 1/z,x^2/z", "Linear × z"],
  [[0.5, 1, 2, 4], 1, 2, "Power × z", "Linear × z"],
  [[1.4, 1.8, 2.3, 3.5], 1, 1.5, "y ~ 1/x^2,z/x^4", "Interaction"],
  [[0.2, 1, 2, 4], 1, 2, "1/y ~ 1/sqrt(z),x^2/sqrt(z)", "Two inputs"],
  [[-4, 0, 2, 4], 1, -1, "Linear × z", "Interaction"],
  [[0.5, 1, 2, 4], 1, 5, "y^2 ~ x^2*z,x^4", "Power"],
  [[0.1, 0.5, 1, 1.5], 1, 2, "log(y) ~ 1,x,z,x*z", "Exponential"],
  [[0.5, 1.5, 2, 3.5], 0.05, 0.3, "1/y ~ 1,x,x^2,x*z,z", "Two inputs"],
  [[1, 2, 4, 6], 2, -2, "y ~ 1/x^2,1/x,z", "Interaction"],
];
const asModel = (s) => (s.includes("~") ? ["Fit terms", s] : [s, ""]);
const mean = (x) => x.reduce((a, b) => a + b, 0) / x.length;
const variance = (x) => {
  const u = mean(x);
  return mean(x.map((v) => (v - u) ** 2));
};
const correlation = (a, b) => {
  const ua = mean(a),
    ub = mean(b),
    sd = Math.sqrt(variance(a) * variance(b));
  return sd ? mean(a.map((v, j) => (v - ua) * (b[j] - ub))) / sd : null;
};
const pct = (x) => 100 * mean(x.map(Number));
const sum = (x) => x.reduce((a, b) => a + b, 0);
function run(i, person, form, level = 1) {
  const group = Math.floor(person / perGroup),
    slot = person % perGroup;
  const seed = "PILOT-" + form + "-" + slot;
  const policy = random("policy/" + person),
    draw = random("choices/" + person + "/" + form + "/" + i);
  const [sweep, z, z2, model, rival] = protocols[i],
    axis = worlds[i].x;
  const x0 = +(
    axis[2] +
    Math.round(((axis[3] - axis[2]) * (0.2 + 0.5 * draw())) / axis[4]) * axis[4]
  ).toFixed(5);
  const span = group
    ? sweep
    : [x0, +(x0 + axis[4]).toFixed(5), +(x0 + axis[4] * 2).toFixed(5)];
  let l = init(i, seed, level);
  l.edition = edition;
  if (group >= 2 || draw() < 0.15) l = calibrate(l);
  for (const second of group >= 2 ? [z, z2] : [z])
    for (const x of span) l = sample({ ...l, x, z: second });
  if (group >= 2 && draw() < 0.8) l = sample({ ...l, x: span[1] });
  const candidates =
    group === 3
      ? [model, rival]
      : group === 2
        ? [
            "Interaction",
            "Two inputs",
            "Linear × z",
            "Power × z",
            "Quadratic",
            "Power",
            "Exponential",
            "Linear",
          ]
        : ["Linear", "Quadratic"];
  const viable = candidates
    .map((s) => {
      const [name, custom] = asModel(s),
        f = fit(name, l.data, custom);
      if (!f) return null;
      return {
        name,
        custom,
        f,
        loss: group === 2 ? (validation(name, l.data, custom) ?? Infinity) : 0,
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.loss - b.loss);
  const [a, b] = viable;
  assert.ok(a && b);
  let point;
  for (let j = 0; j < 100; j++) {
    const x =
      group === 0
        ? +(x0 + 3 * axis[4]).toFixed(5)
        : +(
            axis[2] +
            Math.round((draw() * (axis[3] - axis[2])) / axis[4]) * axis[4]
          ).toFixed(5);
    const p = { x, z: group >= 2 ? z2 : z };
    if (
      !l.data.some((q) => q.x === x && q.z === p.z) &&
      [a, b].every((m) => valid(m.f.predict(p)) && valid(m.f.se(p))) &&
      Math.abs(a.f.predict(p) - b.f.predict(p)) > 1e-9
    ) {
      point = p;
      break;
    }
  }
  assert.ok(point, "No test point for " + [i, person, form]);
  const preferred = draw() < [0.5, 0.65, 0.8, 0.94][group] ? "A" : "B";
  l = sample(
    {
      ...l,
      ...point,
      A: a.name,
      B: b.name,
      ca: a.custom,
      cb: b.custom,
      preferred,
    },
    {
      a: a.f.predict(point),
      b: b.f.predict(point),
      fa: a.f.formula,
      fb: b.f.formula,
      seA: a.f.se(point),
      seB: b.f.se(point),
      qualityA: quality(a.f, l.data),
      qualityB: quality(b.f, l.data),
      index: l.data.length,
      preferred,
      claim: "synthetic model comparison",
      plan: "synthetic held setting",
    },
  );
  const v = verdict(l);
  const conclusion =
    draw() < 0.2 + 0.18 * group + 0.25 * policy()
      ? v.best
      : ["Both plausible", "Neither", "Favor A", "Favor B"][
          Math.floor(draw() * 4)
        ];
  const revised = group < 2 ? (v.da < v.db ? "A" : "B") : "A";
  const chosen = revised === "A" ? a : b;
  const f = fit(chosen.name, l.data, chosen.custom);
  assert.ok(f);
  const pts = targets(i, seed);
  const center = mean(l.data.map((p) => p.y));
  const predictions = pts.map((p) => {
    let y = f.predict(p);
    if (!valid(y) || domain(i, y)) y = center;
    if (domain(i, y)) y = 0.5;
    return fmt(y);
  });
  const widthFactor = (0.06 + 0.2 * policy()) * (group === 0 ? 0.5 : 1);
  const widths = predictions.map((y) =>
    fmt(widthFactor * (Math.abs(+y) + worlds[i].floor)),
  );
  const sealed = {
    ...l,
    forecasts: predictions,
    widths,
    revised,
    conclusion,
    locked: true,
    final: true,
  };
  assert.ok(l.spent <= l.budget);
  for (const row of l.data) {
    for (const key of ["x", "z"]) {
      const [, , min, max, step] = worlds[i][key];
      const u = (row[key] - min) / step;
      assert.ok(
        row[key] >= min &&
          row[key] <= max &&
          Math.abs(u - Math.round(u)) < 1e-6,
      );
    }
  }
  assert.ok(widths.every((s) => valid(+s) && +s > 0));
  assert.ok(predictions.every((s) => valid(+s) && !domain(i, +s)));
  const result = assess(sealed);
  const covered = result.actual.filter(
    (y, j) => Math.abs(+predictions[j] - y) <= +widths[j],
  ).length;
  const score = result.total;
  assert.ok(score >= 0 && score <= 100);
  return {
    score,
    covered,
    transfer: result.skill,
    fit: result.rows[2][1],
    hypothesis: result.rows[1][1],
    design: result.rows[0][1],
    width: result.rows[4][1],
    fail: v.best === "Neither",
    budget: l.spent,
  };
}
const summarize = (values) => ({
  n: values.length,
  mean: mean(values.map((r) => r.score)),
  sd: Math.sqrt(variance(values.map((r) => r.score))),
  meanFit: mean(values.map((r) => r.fit)),
  hypothesis: mean(values.map((r) => r.hypothesis)),
  design: mean(values.map((r) => r.design)),
  intervalPoints: mean(values.map((r) => r.width)),
  transfer: mean(values.map((r) => r.transfer)),
  coveragePercent: (100 * mean(values.map((r) => r.covered))) / 3,
  bothRejectedPct: pct(values.map((r) => r.fail)),
  highFitWeakTransferPct: pct(
    values.map((r) => r.fit >= 12 && r.transfer < 25),
  ),
  floorPct: pct(values.map((r) => r.score <= 10)),
  ceilingPct: pct(values.map((r) => r.score >= 90)),
  highScorePct: pct(values.map((r) => r.score >= 80)),
});
const stats = (students) => {
  const totals = students.map((s) =>
    s.map((form) => sum(form.map((r) => r.score))),
  );
  const items = worlds.map((w, i) => students.map((s) => s[0][i].score));
  const first = totals.map((p) => p[0]),
    second = totals.map((p) => p[1]);
  return {
    ...summarize(students.flat(2)),
    alphaA: (10 / 9) * (1 - sum(items.map(variance)) / variance(first)),
    formCorrelation: correlation(first, second),
    meanAbsoluteFormDifference: mean(
      first.map((a, i) => Math.abs(a - second[i]) / 10),
    ),
    correctedItemTotal: items.map((a) =>
      correlation(
        a,
        a.map((x, j) => first[j] - x),
      ),
    ),
  };
};
const cohort = Array.from({ length: perGroup * 4 }, (_, person) =>
  ["A", "B"].map((form) => worlds.map((_, i) => run(i, person, form))),
);
const sensitivity = [0, 1, 2].map((level) =>
  summarize(
    Array.from({ length: 16 }, (_, n) =>
      worlds.map((_, i) => run(i, perGroup * 3 + n, "C", level)),
    ).flat(),
  ),
);
const result = {
  synthetic: true,
  edition,
  profiles: cohort.length,
  perGroup,
  forms: 2,
  standard: stats(cohort),
  strategies: Object.fromEntries(
    levels.map((s, i) => [
      s,
      stats(cohort.slice(i * perGroup, (i + 1) * perGroup)),
    ]),
  ),
  byUniverse: worlds.map((w, i) => ({
    world: w.title,
    ...summarize(cohort.flat().map((row) => row[i])),
  })),
  sensitivity,
};
const json = JSON.stringify(
  result,
  (_, x) => (typeof x === "number" ? Number(x.toFixed(4)) : x),
  2,
);
mkdirSync("test-results", { recursive: true });
writeFileSync("test-results/synthetic-" + edition + ".json", json);
writeFileSync(
  "test-results/cohort-" + edition + ".json",
  JSON.stringify(cohort),
);
assert.equal(result.standard.n, 3840);
assert.ok(result.standard.correctedItemTotal.every(Number.isFinite));
console.table(
  Object.entries(result.strategies).map(([strategy, r]) => ({
    strategy,
    mean: r.mean.toFixed(2),
    fit: r.meanFit.toFixed(2),
    transfer: r.transfer.toFixed(2),
    misleading: r.highFitWeakTransferPct.toFixed(2),
    alpha: r.alphaA.toFixed(2),
    r: r.formCorrelation.toFixed(2),
  })),
);
console.log("Pooled instrument checks", JSON.parse(json).standard);
