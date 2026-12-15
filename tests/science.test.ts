import test from "node:test";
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
