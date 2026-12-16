// The demonstration seed is independent of classroom experiments.
import { worlds, truth, constants } from "../src/physics.ts";
import { writeFileSync } from "node:fs";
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
  return {
    i,
    name: w.title,
    params: constants(i, seed),
    x: w.x.slice(0, 2),
    z: w.z.slice(0, 2),
    y: [w.y, w.unit],
    passes: fixed.map((z) =>
      Array.from({ length: 120 }, (_, j) => {
        const x =
          span[0] +
          (span[1] - span[0]) * (0.5 - 0.5 * Math.cos((2 * Math.PI * j) / 120));
        return [x, z, truth(i, seed, x, z)];
      }),
    ),
  };
});
writeFileSync("../renders/sweep.json", JSON.stringify(rows));
