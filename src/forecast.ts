import { type Fit, valid } from "./analysis.ts";
import { domain, pooled } from "./inquiry.ts";
import { type Point, type Reading, worlds, fmt } from "./physics.ts";

// All checks run on student fits, visible axis limits and observations.
// No seeded parameters, hidden responses or blind settings are used for the preview.
export function constraints(i: number) {
  if (i === 7 || i === 8)
    return "Use a value from 0 to 1, including the endpoints.";
  if (domain(i, 0)) return "The true value must be greater than zero.";
  return "Positive, negative and zero values are possible.";
}
export function issue(i: number, y: number) {
  return domain(i, y) || (!valid(y) ? "The magnitude must be below 10¹²." : "");
}
export function probeFit(i: number, f: Pick<Fit, "predict">) {
  const { x, z } = worlds[i];
  const outside = +(x[3] + 0.1 * (x[3] - x[2])).toFixed(6);
  const checks = [x[2], x[3], outside].flatMap((a) =>
    [z[2], z[3]].map((b) => {
      const y = f.predict({ x: a, z: b });
      return { x: a, z: b, y, problem: issue(i, y), outside: a > x[3] };
    }),
  );
  return checks;
}
export function nearby(i: number, rows: Reading[], point: Point) {
  const w = worlds[i];
  const distance = (p: Point) =>
    Math.hypot(
      (p.x - point.x) / (w.x[3] - w.x[2]),
      (p.z - point.z) / (w.z[3] - w.z[2]),
    );
  return pooled(rows)
    .sort((a, b) => distance(a) - distance(b))
    .slice(0, 2);
}
// Retain enough digits for a very narrow interval.
export function fromBounds(i: number, lo: string, hi: string) {
  if (!lo.trim() || !hi.trim())
    return {
      problem: "Enter both limits in the same units as the prediction.",
    };
  if (!valid(+lo) || !valid(+hi) || +lo >= +hi)
    return {
      problem:
        "Use finite limits below 10¹² in magnitude. The upper limit must exceed the lower limit.",
    };
  const center = (+lo + +hi) / 2,
    width = (+hi - +lo) / 2;
  const error = issue(i, center);
  if (error || !valid(width) || width <= 0)
    return {
      problem: error || "Use a smaller range with a positive half-width.",
    };
  return {
    center: String(+center.toPrecision(15)),
    width: String(+width.toPrecision(15)),
    problem: "",
  };
}
export function displayMiss(d: number) {
  const displayed = fmt(d);
  // Preserve the 2 sigma decision at the rounding boundary.
  return d > 2 && +displayed === 2 ? String(d) : displayed;
}
