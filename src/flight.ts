import { worlds, truth, targets } from "./physics.ts";

export function flightCheck(
  skill: number,
  forecasts: string[],
  widths: string[],
  actual: number[],
) {
  const covered = actual.filter(
    (y, k) => Math.abs(Number(forecasts[k]) - y) <= Number(widths[k]),
  ).length;
  return { covered, clear: skill >= 70 && covered >= 2 };
}

// A fourth point independent of the sealed cases. Compute only after submission.
export function practiceFlight(i: number, seed: string) {
  const { x, z, floor } = worlds[i];
  const cases = targets(i, seed);
  let k = 0;
  let a = 0;
  do {
    a = +(
      x[2] +
      (Math.floor(((x[3] - x[2]) * 0.44) / x[4]) + k + 0.5) * x[4]
    ).toFixed(6);
    k++;
  } while (cases.some((p) => p.x === a));
  const b = +(z[2] + Math.round(((z[3] - z[2]) * 0.63) / z[4]) * z[4]).toFixed(
    6,
  );
  const tolerance = +(
    (Math.abs(truth(i, seed, a, b)) + floor) *
    0.1
  ).toPrecision(3);
  return { x: a, z: b, tolerance };
}
