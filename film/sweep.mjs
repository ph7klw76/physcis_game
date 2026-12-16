// The demonstration seed is independent of classroom experiments.
import { worlds, truth, constants } from "../src/physics.ts";
import { readFileSync, writeFileSync } from "node:fs";
const films = JSON.parse(readFileSync("film/timeline.json", "utf8"));
function duration(film, slot) {
  const event = films[film].events.find((value) => value.slot === slot);
  return event.end - event.start;
}
// Readable pauses at the initial setting, a second chosen point and the
// endpoint. Each intermediate sample goes through the actual solver.
function position(u, center) {
  const ease = (x) =>
    0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, x)));
  return u < 0.5
    ? center * ease((u - 0.065) / 0.38)
    : center + (1 - center) * ease((u - 0.555) / 0.38);
}
const rows = worlds.map((w, i) => {
  const seed = "DAWN-DEMO-" + i;
  const fixed = [
    [2, 4],
    [3, 6],
    [1, 2],
    [1, 1.5],
    [1, 2],
    [1, -1],
    [3, 5],
    [1.5, 2.5],
    [0.05, 0.2],
    [2, -2],
  ][i];
  const span = [
    [1, 4],
    [0, 6],
    [1, 4],
    [1.5, 4],
    [0.25, 3],
    [-3, 3],
    [0.5, 3],
    [0.1, 1.3],
    [0.5, 3],
    [1, 4],
  ][i];
  const evaluate = (f, z) => {
    const x = span[0] + (span[1] - span[0]) * f;
    return [x, z, truth(i, seed, x, z)];
  };
  const center = [2, 3, 2, 2, 1, 0, 1.5, 0.5, 1.5, 2][i];
  const midpoint = (center - span[0]) / (span[1] - span[0]);
  const trace = (length, z) =>
    Array.from({ length }, (_, j) =>
      evaluate(position(j / (length - 1), midpoint), z),
    );
  return {
    i,
    name: w.title,
    params: constants(i, seed),
    x: w.x.slice(0, 2),
    z: w.z.slice(0, 2),
    y: [w.y, w.unit],
    passes: fixed.map((z) =>
      Array.from({ length: 61 }, (_, j) => evaluate(j / 60, z)),
    ),
    sweeps: fixed.map((z, b) => trace(duration(i + 1, b + 2), z)),
    ...(i === 0 ? { prologue: trace(duration(0, 3), fixed[0]) } : {}),
  };
});
writeFileSync("../renders/sweep.json", JSON.stringify(rows));
