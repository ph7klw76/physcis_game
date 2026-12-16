import test from "node:test";
import { flightCheck, practiceFlight } from "../src/flight.ts";
import {
  probeFit,
  fromBounds,
  nearby,
  displayMiss,
  constraints,
} from "../src/forecast.ts";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  measure,
  truth,
  period,
  order,
  constants,
  worlds,
  targets,
} from "../src/physics.ts";
import {
  parse,
  fit,
  init,
  sample,
  calibrate,
  assess,
  verdict,
  opponent,
  coverage,
  adaptiveLevel,
} from "../src/analysis.ts";
const near = (x: number, y: number, tol = 1e-9) =>
  assert.ok(Math.abs(x - y) < tol * (1 + Math.abs(y)), x + " vs " + y);
test("300 comparisons with independent reference calculations", () => {
  const input: unknown[] = [],
    expected: number[] = [];
  worlds.forEach(({ x, z }, i) => {
    for (let j = 0; j < 30; j++) {
      const seed = "oracle" + j,
        a = x[2] + ((x[3] - x[2]) * j) / 29,
        b = z[2] + ((z[3] - z[2]) * ((j * 7) % 30)) / 29;
      input.push([i, constants(i, seed), a, b]);
      expected.push(truth(i, seed, a, b));
    }
  });
  const py = spawnSync("python", ["tests/oracle.py"], {
    input: JSON.stringify(input),
    encoding: "utf8",
  });
  assert.equal(py.status, 0, py.stderr);
  const actual: number[] = JSON.parse(py.stdout);
  assert.equal(actual.length, 300);
  actual.forEach((v, j) => near(v, expected[j], 1e-6));
});
test("Duffing quadrature and spin bisection converge", () => {
  near(period(0, 3, 2, 1), 2 * Math.PI * Math.sqrt(1.5));
  const e = [2, 4, 8, 16].map((n) =>
    Math.abs(period(4, 2, 2, 2.5, n) - period(4, 2, 2, 2.5, 128)),
  );
  assert.ok(e[3] < 1e-10 && e[2] < e[1] && e[1] < e[0]);
  const res = (n: number) => {
    const m = order(2, 0.02, 2, n);
    return Math.abs(m - Math.tanh(m + 0.01));
  };
  assert.ok(res(54) < 1e-14 && res(30) < res(12) && res(12) < res(4));
});
test("reproducible seeds, independent noise, off-grid targets, finite limits", () => {
  for (let i = 0; i < 10; i++)
    for (let j = 0; j < 100; j++) {
      const seed = "w" + j,
        { x, z } = worlds[i],
        p = { x: x[5], z: z[5] };
      const r = measure(i, seed, p, 0, 1, false, false);
      assert.deepEqual(r, measure(i, seed, p, 0, 1, false, false));
      assert.notEqual(r.y, measure(i, seed, p, 1, 1, false, false).y);
      assert.notDeepEqual(constants(i, seed), constants(i, seed + "a"));
      near(r.sigma, 3 * measure(i, seed, p, 0, 1, true, false).sigma);
      const cases = targets(i, seed);
      assert.ok(cases[2].x > x[3]);
      for (const point of cases)
        near(Math.abs(((point.x - x[2]) / x[4]) % 1), 0.5);
      for (const point of cases.concat([
        { x: x[2], z: z[2] },
        { x: x[3], z: z[3] },
      ])) {
        const y = truth(i, seed, point.x, point.z);
        assert.ok(Number.isFinite(y));
        if (i === 7 || i === 8) assert.ok(y > 0 && y <= 1);
      }
    }
});
test("force signs, parity and limiting cases", () => {
  const f = (i: number, x: number, z = 1) => truth(i, "sign", x, z);
  near(f(0, 3, 2), 2 * f(0, 3));
  assert.ok(f(0, 4) < f(0, 2));
  assert.ok(f(1, 0) > f(1, 2));
  near(f(2, 0), 0);
  assert.ok(f(3, 1) > 0 && f(3, 5) < 0);
  assert.ok(f(4, 4) < f(4, 0.1));
  near(f(5, -1, -2), -f(5, -1, 2));
  near(f(5, 2) + f(5, -2), 2 * f(5, 0));
  near(f(6, 0), 0);
  near(f(7, 0), 1);
  assert.ok(f(8, 1, 0.05) > f(8, 3, 0.05));
  near(f(9, 1, 2) - f(9, 1, -2), f(9, 3, 2) - f(9, 3, -2));
});
test("regression, rank failure and formula grammar", () => {
  const points = [1, 2, 3, 4, 5].map((x) => ({
    x,
    z: (x % 2) + 1,
    y: 3 * x ** -2 * ((x % 2) + 1),
    precision: false,
    sigma: 1,
  }));
  near(fit("Power × z", points)!.predict({ x: 7, z: 2 }), 6 / 49);
  near(
    fit(
      "Quadratic",
      points.map((p) => ({ ...p, y: p.x ** 2 })),
    )!.predict({ x: 8, z: 0 }),
    64,
  );
  assert.equal(
    fit(
      "Two inputs",
      points.map((p) => ({ ...p, z: 1 })),
    ),
    null,
  );
  near(parse("-x^2+2^3^2+sqrt(z)")({ x: 3, z: 4 }), 505);
  assert.throws(() => parse("window.location"));
  assert.throws(() => parse("2x"));
  assert.ok(opponent(points, [{ x: 2, z: 3 }]).values.every(Number.isFinite));
});
test("budgets, frozen predictions, calibration and assessment", () => {
  let l = init(0, "trial", 1);
  for (const x of [1, 2, 3]) l = sample({ ...l, x });
  l = sample(
    { ...l, x: 4 },
    {
      a: 1,
      b: 2,
      fa: "1",
      fb: "2",
      claim: "claim",
      plan: "plan",
      preferred: "A",
      index: 3,
    },
  );
  const before = verdict(l),
    r = l.data[0];
  l = calibrate(l);
  assert.notEqual(l.data[0].y, r.y);
  assert.deepEqual(verdict(l), before);
  assert.equal(calibrate(l), l);
  const forecasts = targets(0, l.seed).map((p) =>
    String(truth(0, l.seed, p.x, p.z)),
  );
  const perfect = assess({ ...l, forecasts, widths: [".01", ".01", ".01"] });
  assert.equal(perfect.skill, 100);
  assert.ok(perfect.total <= 100);
  assert.ok(assess({ ...l, forecasts: ["1", "1", "1"] }).skill < 100);
  while (l.spent < l.budget) l = sample(l);
  assert.equal(sample(l), l);
  assert.equal(sample({ ...l, final: true }).spent, l.spent);
});
import {
  starters,
  investigate,
  domain,
  pooled,
  difference,
} from "../src/inquiry.ts";
import { release } from "../src/physics.ts";
import { validation, quality, revisedModel } from "../src/analysis.ts";
test("all ten missions require the corresponding controlled evidence", () => {
  const cases = [
    [
      [1, 2, 4],
      [2, 2, 1],
    ],
    [
      [0, 3, 2],
      [5, 3, 0.8],
    ],
    [
      [2, 0.5, 0.4],
      [2, 1, 0.8],
    ],
    [
      [1, 1, 2],
      [2, 1, -1],
    ],
    [
      [0.2, 1, 3],
      [2, 1, 2],
    ],
    [
      [-2, 1, 4],
      [2, 1, -2],
    ],
    [
      [1, 1, 1],
      [3, 1, 6],
    ],
    [
      [0.5, 1, 0.3],
      [1, 1, 0.1],
    ],
    [
      [0.5, 0.04, 0.9],
      [1, 0.04, 0.8],
      [2, 0.04, 0.3],
    ],
    [
      [1, -2, 4],
      [1, 2, 6],
      [2, -2, 2],
      [2, 2, 4],
    ],
  ];
  cases.forEach((set, i) => {
    const rows = set.map(([x, z, y]) => ({
      x,
      z,
      y,
      sigma: 0.01,
      precision: false,
    }));
    assert.equal(investigate(i, rows.slice(0, -1)).evidence, "");
    assert.match(investigate(i, rows).evidence, /#/);
    assert.equal(investigate(i, [rows[0], rows[0], rows[0]]).evidence, "");
  });
});
test("RK4 stepped oscillator converges to release and zero crossing", () => {
  for (const A of [0.1, 2, 4]) {
    near(release("spring", A, 1, 0.25), 0, 1e-7);
    near(release("spring", A, 1, 0.5), -A, 1e-7);
    near(release("spring", A, 1, 1), A, 1e-7);
    assert.ok(
      Math.abs(release("spring", A, 1, 1, 96) - A) <
        Math.abs(release("spring", A, 1, 1, 48) - A),
    );
  }
});
test("propagation, weighted transformed fits, rank guard and grouped validation", () => {
  const d = [0, 1, 2, 3, 4].map((x) => ({
    x,
    z: 1,
    y: 2 * x + 1,
    sigma: 2,
    precision: false,
  }));
  const f = fit("Linear", d)!;
  near(f.se({ x: 2, z: 1 }), 2 / Math.sqrt(5));
  near(f.se({ x: 7, z: 1 }), 2 * Math.sqrt(0.2 + 25 / 10));
  near(fit("Fit terms", d, "y ~ 1, x")!.se({ x: 2, z: 1 }), 2 / Math.sqrt(5));
  for (const resp of ["1/y", "log(y)", "y^2"]) {
    const g = (y: number) =>
      resp === "1/y" ? 1 / y : resp === "log(y)" ? Math.exp(y) : Math.sqrt(y);
    near(
      fit(
        "Fit terms",
        d.map((p) => ({ ...p, y: g(p.y) })),
        resp + " ~ 1, x",
      )!.predict({ x: 2, z: 4 }),
      g(5),
    );
  }
  assert.equal(fit("Fit terms", d, "y ~ 1,z"), null);
  assert.equal(fit("Fit terms", d, "y ~ log(x)"), null);
  assert.equal(validation("Linear", [d[0], d[1], d[0], d[1]]), null);
  near(validation("Linear", d)!, 0);
  assert.ok(quality(fit("Custom", d, "999")!, d) < 0.01);
  assert.equal(quality(f, d), 1);
  assert.equal(quality(fit("Linear", d.slice(0, 2))!, d.slice(0, 2)), 0.5);
});
test("screen freezes fit uncertainty, rejects straw rivals and honors revised B", () => {
  let l = init(3, "locked", 1);
  for (const x of [1, 2, 3, 4]) l = sample({ ...l, x });
  l = sample(
    { ...l, x: 5 },
    {
      a: 1,
      b: 900,
      fa: "1",
      fb: "900",
      claim: "test",
      plan: "test",
      preferred: "A",
      seA: 1,
      seB: 0,
      qualityA: 1,
      qualityB: 0,
      index: 4,
    },
  );
  l = {
    ...l,
    conclusion: "Favor A",
    revised: "B",
    widths: ["1", "2", "3"],
    forecasts: ["1", "2", "3"],
    locked: true,
  };
  assert.equal(revisedModel(l), "B");
  assert.equal(sample(l), l);
  assert.equal(calibrate(l), l);
  assert.equal(verdict(l).best, "Favor A");
  assert.equal(assess(l).rows[3][1], 7);
  assert.match(assess(l).rows[2][3], /Model B/);
  const good = { ...l, trial: { ...l.trial!, qualityB: 1 } };
  assert.equal(assess(good).rows[3][1], 15);
  const old = {
    ...l,
    edition: undefined,
    revised: undefined,
    trial: {
      ...l.trial!,
      seA: undefined,
      seB: undefined,
      qualityA: undefined,
      qualityB: undefined,
    },
  };
  assert.equal(verdict(old).best, "Neither");
  assert.equal(revisedModel(old), "A");
});
test("range-based uncertainty is not a continuous readout of the hidden law", () => {
  const data = Array.from({ length: 90 }, (_, j) =>
    measure(0, "test", { x: 1 + j / 10, z: 1 }, j, 1, false, true),
  );
  assert.ok(new Set(data.map((p) => p.sigma)).size < 12);
  assert.equal(new Set(data.map((p) => p.y)).size, 90);
  assert.ok(domain(7, -0.1) && domain(7, 1.2) && domain(8, -0.1));
  assert.equal(domain(3, -0.2), "");
});

test("replicate pooling, matched changes, and propagated mission errors", () => {
  const reading = (x: number, z: number, y: number, sigma: number) => ({
    x,
    z,
    y,
    sigma,
    precision: false,
  });
  const rows = [
    reading(1, 1, 10, 1),
    reading(1, 1, 15, 2),
    reading(2, 1, 5.5, 0.5),
    reading(1, 2, 9, 1),
  ];
  const groups = pooled(rows);
  assert.equal(groups.length, 3);
  near(groups[0].y, 11);
  near(groups[0].sigma, Math.sqrt(0.8));
  assert.equal(groups[0].no, "1+#2");
  assert.equal(difference(rows, 0, 0), null);
  const diff = difference(rows, 0, 2)!;
  near(diff.delta, -2);
  near(diff.se, Math.sqrt(1.8));
  assert.equal(diff.kind, "z");
  assert.equal(difference(rows, 1, 2)?.kind, "both");
  const mission = investigate(0, rows);
  assert.match(mission.evidence, /#1\+#2 & #3/);
  assert.match(mission.evidence, /Pull ratio = 0.5 ± 0.06098/);
  assert.match(mission.evidence, /slope = -1 ±/);
  assert.doesNotMatch(investigate(0, rows, 2).evidence, /±/);
  assert.match(
    investigate(3, [reading(1, 1, 0.1, 1), reading(2, 1, -2, 1)]).evidence,
    /within 2σ/,
  );
});
test("fit credit requires matched spans and hypothesis credit penalizes diffuse forecasts", () => {
  const l = init(0, "scope", 1);
  assert.equal(l.edition, 3);
  const p = (x: number, z: number) => ({
    x,
    z,
    y: 3,
    sigma: 0.2,
    precision: false,
  });
  const narrow = [p(1, 1), p(1.1, 1), p(1.2, 1), p(1.3, 1)];
  const broad = [p(1, 1), p(3, 1), p(3, 2), p(8, 1)];
  near(coverage({ ...l, data: [p(1, 1), p(10, 5)] }).ceiling, 6);
  near(coverage({ ...l, data: broad }).ceiling, 15);
  const score = (data: typeof narrow, seA = 0, edition = 3) =>
    assess({
      ...l,
      data,
      edition,
      A: "Linear",
      revised: "A",
      forecasts: ["1", "2", "3"],
      widths: ["1", "2", "3"],
      trial: {
        a: 3,
        b: 1,
        fa: "3",
        fb: "1",
        index: 3,
        preferred: "A",
        seA,
        seB: 0,
        qualityA: 1,
        qualityB: 1,
        claim: "fixed",
        plan: "extrapolate",
      },
    });
  assert.equal(score(narrow).rows[2][1], 6);
  assert.equal(score(narrow, 0, 2).rows[2][1], 15);
  assert.equal(score(broad).rows[2][1], 15);
  assert.ok(score(broad, 100).rows[1][1] < score(broad).rows[1][1]);
  assert.equal(score(narrow).skill, score(narrow, 0, 2).skill);
});
test("adaptation needs sustained success and responds to transfer difficulty", () => {
  const high = { total: 90, skill: 85 },
    low = { total: 44, skill: 33 };
  assert.equal(adaptiveLevel(0, []), 0);
  assert.equal(adaptiveLevel(4, []), 1);
  assert.equal(adaptiveLevel(1, [high]), 1);
  assert.equal(adaptiveLevel(2, [high, high]), 2);
  assert.equal(adaptiveLevel(5, [low, high, high]), 0);
  assert.equal(adaptiveLevel(5, [high, { total: 85, skill: 55 }]), 1);
});

test("every optional example uses valid settings and supports the task and a fresh test", () => {
  assert.equal(starters.length, worlds.length);
  starters.forEach(({ pairs }, i) => {
    const w = worlds[i];
    const rows = pairs.map(([x, z]) => {
      for (const [val, axis] of [
        [x, w.x],
        [z, w.z],
      ] as const) {
        assert.ok(val >= axis[2] && val <= axis[3]);
        near((val - axis[2]) / axis[4], Math.round((val - axis[2]) / axis[4]));
      }
      return {
        x,
        z,
        y: truth(i, "lesson", x, z),
        sigma: 0.01,
        precision: false,
      };
    });
    assert.ok(new Set(rows.map((row) => row.x)).size >= 3, w.title);
    assert.ok(investigate(i, rows).evidence, w.title);
    assert.ok(rows.length + 2 <= init(i, "lesson", 2).budget);
    assert.ok(fit("Linear", rows) && fit("Quadratic", rows));
  });
});

test("practice predictions use the public axes and never use a blind case", () => {
  worlds.forEach((w, i) => {
    const probes = probeFit(i, { predict: (p) => p.z });
    assert.equal(probes.length, 6);
    assert.equal(probes.filter((p) => p.outside).length, 2);
    for (const point of probes) {
      assert.ok([w.z[2], w.z[3]].includes(point.z));
      assert.ok(
        !targets(i, "ORION-42").some((q) => q.x === point.x && q.z === point.z),
      );
    }
    assert.ok(constraints(i).length);
  });
  assert.equal(
    probeFit(7, { predict: () => -1 }).filter((v) => v.problem).length,
    6,
  );
  assert.equal(
    probeFit(3, { predict: () => -1 }).filter((v) => v.problem).length,
    0,
  );
  assert.ok(probeFit(1, { predict: () => NaN }).every((v) => v.problem));
});
test("interval limits retain the midpoint, preserve physical bounds and reject incomplete edits", () => {
  assert.deepEqual(fromBounds(7, "0.42", "0.58"), {
    center: "0.5",
    width: "0.08",
    problem: "",
  });
  for (const [lo, hi] of [
    ["", "1"],
    ["1", "1"],
    ["0", "-1"],
    ["NaN", "0"],
    ["1", "1.01"],
    ["-1e16", "1e16"],
  ]) {
    assert.ok(fromBounds(8, lo, hi).problem);
  }
  assert.ok(fromBounds(0, "-1", "1").problem);
  assert.equal(fromBounds(3, "-4", "-2").center, "-3");
  assert.ok(+displayMiss(2.000001) > 2);
  assert.equal(displayMiss(2), "2");
});
test("nearby measurements are sorted in units of the axis ranges and pool repeated pairs", () => {
  const row = (x: number, z: number, y: number) => ({
    x,
    z,
    y,
    sigma: 0.2,
    precision: false,
  });
  const rows = [row(1, 2, 2), row(1, 2, 4), row(4, 1, 5), row(3, 1, 8)];
  const close = nearby(0, rows, { x: 1, z: 1 });
  assert.equal(close.length, 2);
  assert.equal(close[0].no, "4");
  assert.equal(close[1].no, "1+#2");
  near(close[1].y, 3);
  near(close[1].sigma, 0.2 / Math.sqrt(2));
});

import {
  challenge,
  attempt,
  start,
  practiceSeed,
  type Round,
} from "../src/puzzles.ts";
import { strategies, strategy, type Strategy } from "../src/analysis.ts";
import { career, eventFor } from "../src/discovery.ts";

test("1,000 practice rounds have attainable goals, deterministic feedback and finite bounds", () => {
  for (let j = 0; j < 100; j++)
    for (let i = 0; i < 10; i++) {
      const r = start(i, "trial-" + j, j % 2 === 0);
      const c = challenge(r);
      assert.deepEqual(c, challenge(JSON.parse(JSON.stringify(r))));
      assert.equal(c.answer, "");
      assert.equal(c.done, false);
      assert.ok(!JSON.stringify(c).includes("NaN"));
      assert.notEqual(practiceSeed(r), practiceSeed({ ...r, round: 2 }));
      assert.equal(attempt(r, { value: NaN }), r);
      let done: Round = r;
      if (i === 0 || i === 9) {
        const [a, b, d] = c.references.map((v) => parseFloat(v.split("→ ")[1]));
        done = attempt(r, { value: i === 0 ? (b / a) * d : d + b - a });
      } else if (i === 3) {
        assert.equal(attempt(r, { value: 2 }), r);
        for (let k = 0; k < 3 && !challenge(done).done; k++) {
          const o = challenge(done).options;
          done = attempt(done, { value: o[Math.floor(o.length / 2)], sign: 1 });
        }
      } else {
        const valid = c.options.find((v) => attempt(r, { value: v }).solved);
        assert.ok(valid !== undefined, "unreachable world " + i);
        done = attempt(r, { value: valid });
        if (i === 8) {
          const spins = c.references
            .slice(1)
            .map((line) => parseFloat(line.split("spin ")[1]));
          const drops = spins.slice(1).map((s, t) => spins[t] - s);
          const best = c.options[drops.indexOf(Math.max(...drops))];
          assert.ok(attempt(r, { value: best }).solved);
        }
      }
      assert.equal(done.solved, true, "world " + i + " seed " + j);
      assert.ok(challenge(done).answer);
      assert.equal(attempt(done, { value: 1 }), done);
      assert.deepEqual(r.moves, []);
    }
});
test("Practice constraints and failed rounds leave the graded record untouched", () => {
  const r = start(0, "report", true);
  assert.equal(attempt(r, { value: -2 }), r);
  let s = attempt(r, { value: 1e5 });
  assert.equal(attempt(s, { value: 1e5 }), s);
  s = attempt(attempt(s, { value: 2e5 }), { value: 3e5 });
  assert.ok(challenge(s).done && !s.solved);
  const source = { ...init(3, "report", 1), final: true };
  for (const x of [1, 5])
    source.data.push(
      measure(3, "report", { x, z: 1 }, source.data.length, 0, true, true),
    );
  const recorded = JSON.stringify(source);
  const linked = start(3, "report", true);
  assert.match(challenge(linked, source).references[0], /Rechecked/);
  assert.equal(practiceSeed(linked), source.seed);
  assert.notEqual(practiceSeed(start(3, "report", false)), source.seed);
  attempt(linked, { value: 3, sign: 1 }, source);
  assert.equal(JSON.stringify(source), recorded);
});
test("Four rival selection rules preserve the historical default and never change science scores", () => {
  const rules = Object.keys(strategies) as Strategy[];
  const choices = rules.map(() => [] as string[]);
  for (let i = 0; i < 10; i++) {
    const seed = "rival-" + i;
    const w = worlds[i];
    const data = Array.from({ length: 9 }, (_, j) =>
      measure(
        i,
        seed,
        {
          x: w.x[2] + ((w.x[3] - w.x[2]) * (j % 5)) / 5,
          z: w.z[2] + (w.z[3] - w.z[2]) * (j % 2),
        },
        j,
        1,
        false,
        true,
      ),
    );
    const base = {
      ...init(i, seed, 1),
      data,
      trial: {
        index: 8,
        preferred: "A",
        claim: "pattern",
        plan: "test",
        fa: "1",
        fb: "2",
        a: 1,
        b: 2,
      },
      widths: ["1", "1", "1"],
      forecasts: ["0.2", "0.3", "0.4"],
    };
    const old = { ...base, strategy: undefined };
    assert.equal(strategy(old), "Statistician");
    assert.deepEqual(
      assess(old).ai,
      opponent(data, targets(i, seed), false, i),
    );
    const original = assess(old);
    for (const [k, style] of rules.entries()) {
      const s = assess({ ...base, strategy: style });
      choices[k].push(s.ai.name);
      assert.equal(s.total, original.total);
      assert.equal(s.skill, original.skill);
      assert.ok(s.ai.values.every((v) => Number.isFinite(v) && !domain(i, v)));
      assert.ok(
        s.ai.ranking.every(
          (r, j, a) =>
            Number.isFinite(r.loss) && (!j || r.loss >= a[j - 1].loss),
        ),
      );
      assert.deepEqual(
        assess({ ...base, strategy: style, forecasts: ["1", "1", "1"] }).ai,
        s.ai,
      );
    }
  }
  assert.ok(new Set(choices.map((v) => v.join(","))).size >= 3);
});
test("Career counts independent achievements, awards only one practice mark and detects controlled effects", () => {
  const c = career({}, {});
  assert.equal(c.rank, "Research Apprentice");
  const rounds = Object.fromEntries(
    [0, 1, 2, 3].map((i) => [i, { ...start(i, "A", false), solved: true }]),
  );
  const d = career({}, rounds);
  assert.equal(d.rank, "Experimental Scientist");
  assert.equal(d.count, 1);
  let l = init(0, "A", 0);
  l = sample({ ...l, x: 1, z: 1 });
  l = sample({ ...l, x: 3, z: 1 });
  assert.match(eventFor(l), /Effect detected/);
  assert.equal(eventFor({ ...l, data: l.data.slice(0, 1) }), "");
});

test("Story clearance and a separate practice target in all ten universes", () => {
  for (const [skill, widths, clear] of [
    [69, ["1", "1", "1"], false],
    [70, ["1", "1", "0.1"], true],
    [90, ["0.1", "1", "0.1"], false],
  ] as const) {
    assert.equal(
      flightCheck(skill, ["0", "0", "0"], [...widths], [1, 1, 1]).clear,
      clear,
    );
  }
  worlds.forEach((w, i) => {
    for (let j = 0; j < 50; j++) {
      const seed = "recovery-" + j;
      const p = practiceFlight(i, seed);
      assert.deepEqual(p, practiceFlight(i, seed));
      assert.equal(
        targets(i, seed).some((t) => t.x === p.x && t.z === p.z),
        false,
      );
      assert.ok(
        p.x >= w.x[2] && p.x <= w.x[3] && p.z >= w.z[2] && p.z <= w.z[3],
      );
      assert.ok(Number.isFinite(p.tolerance) && p.tolerance > 0);
    }
  });
});
