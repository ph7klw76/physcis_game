import { fmt, random, truth, worlds } from "./physics.ts";
import type { Lab } from "./analysis.ts";

export const puzzles = [
  ["Gravity relay", "Predict the pull after changing both mass and distance."],
  [
    "The first slowdown",
    "Find the lowest launch speed that cuts acceleration by 10%.",
  ],
  ["Drag lock", "Change speed and density together to preserve the drag."],
  ["Balance point", "Narrow the force reversal with three measurements."],
  [
    "The timing limit",
    "Find the smallest swing change your clock can resolve.",
  ],
  ["Null the field", "Make a charged probe feel almost no vertical force."],
  ["Crest rendezvous", "Match two crest speeds at different tensions."],
  ["Through the barrier", "Tune the barrier for a target transmission."],
  ["The sharpest drop", "Locate the steepest fall in collective alignment."],
  ["Reverse orbit", "Predict a reversed launch at a second radius."],
];
export type Move = { value: number; sign?: number };
export type Round = {
  i: number;
  parent: string;
  linked: boolean;
  round: number;
  moves: Move[];
  solved?: boolean;
};
export type Book = Record<string, Round>;
export function roundKey(i: number, parent: string, linked: boolean) {
  return JSON.stringify([i, parent, linked]);
}
export function start(
  i: number,
  parent: string,
  linked: boolean,
  round = 1,
): Round {
  return { i, parent, linked, round, moves: [] };
}
export function practiceSeed(r: Round) {
  return r.linked && r.round === 1
    ? r.parent
    : "practice/" + roundKey(r.i, r.parent, r.linked) + "/" + r.round;
}
const series = (from: number, step: number, n: number) =>
  Array.from({ length: n }, (_, j) => +(from + step * j).toFixed(6));
const sequence = (a: number, b: number, step: number) =>
  series(a, step, Math.round((b - a) / step) + 1);
type Mark = { value: number; reading: string; hint: string; win: boolean };
type Challenge = {
  label: string;
  unit: string;
  options: number[];
  references: string[];
  clue: string;
  goal: string;
  results: Mark[];
  answer: string;
  won: boolean;
  done: boolean;
  low: number;
  high: number;
  step: number;
  limit: number;
};
// Practice instruments read simulated means. They never draw from the lab's
// measurement stream, spend lab credits or use the three blind response cases.
export function challenge(r: Round, source?: Lab): Challenge {
  const { i, moves } = r,
    seed = practiceSeed(r),
    w = worlds[i];
  const y = (x: number, z: number) => truth(i, seed, x, z);
  const rng = random("puzzle/" + i + "/" + seed);
  const pick = (v: number[]) => v[Math.floor(rng() * v.length)];
  let label = w.x[0],
    unit = w.x[1],
    options: number[] = [],
    references: string[] = [],
    goal = "",
    clue = "",
    answer = "",
    limit = 3;
  let low = 0,
    high = 0,
    step = 0;
  const results: Mark[] = [];
  // A scalar forecast. A second attempt gets the direction of the miss only.
  function predict(name: string, u: string, target: number, tol: number) {
    label = name;
    unit = u;
    goal += " Aim within ±" + fmt(tol) + " " + unit + ".";
    for (const { value } of moves) {
      const win = Math.abs(value - target) <= tol;
      results.push({
        value,
        win,
        reading: win
          ? "Within tolerance"
          : value < target
            ? "Below the target"
            : "Above the target",
        hint: win
          ? "Your forecast passed."
          : "Check the size and direction of the change.",
      });
    }
    answer = "The target was " + fmt(target) + " " + unit + ".";
  }
  // The closest setting on a finite instrument grid is always attainable.
  function match(
    read: (v: number) => number,
    target: number,
    u: string,
    ascending: boolean,
  ) {
    const best = options.reduce((a, b) =>
      Math.abs(read(a) - target) <= Math.abs(read(b) - target) ? a : b,
    );
    goal += " Find the closest match on this dial.";
    for (const { value } of moves) {
      const obs = read(value),
        win = Math.abs(obs - target) <= Math.abs(read(best) - target) + 1e-12;
      results.push({
        value,
        win,
        reading: fmt(obs) + " " + u,
        hint: win
          ? "Closest available match."
          : (obs < target === ascending ? "Increase" : "Decrease") +
            " " +
            label.toLowerCase() +
            ".",
      });
    }
    answer =
      "Best setting · " +
      best +
      " " +
      unit +
      " gives " +
      fmt(read(best)) +
      " " +
      u +
      ".";
  }
  function threshold(test: (v: number) => number, limitY: number, u: string) {
    const k = options.findIndex((v) => test(v) <= limitY);
    if (k < 0) throw Error("Unreachable threshold");
    for (const { value } of moves) {
      const obs = test(value),
        win = options[k] === value;
      results.push({
        value,
        win,
        reading: fmt(obs) + " " + u,
        hint: win
          ? "First dial setting across the threshold."
          : obs > limitY
            ? "Still above the threshold. Move higher."
            : "Below the threshold. Try a smaller setting.",
      });
    }
    answer =
      "First crossing · " +
      options[k] +
      " " +
      unit +
      " gives " +
      fmt(test(options[k])) +
      " " +
      u +
      ".";
  }
  switch (i) {
    case 0: {
      const x = pick([1, 1.5, 2]),
        m = pick([1, 1.5, 2]),
        other = pick([3, 4, 5]);
      references = [
        ...[x, 2 * x].map(
          (d) => d + " m · " + m + " kg → " + fmt(y(d, m)) + " m/s²",
        ),
        x + " m · " + other + " kg → " + fmt(y(x, other)) + " m/s²",
      ];
      goal =
        "At " + other + " kg, predict the acceleration at " + 2 * x + " m.";
      clue =
        "Compare the ratio after doubling the separation at the first mass. Try the same ratio at the new mass.";
      predict("Acceleration", "m/s²", y(2 * x, other), 0.025);
      break;
    }
    case 1: {
      const f = pick([2, 3, 4, 5, 6]),
        base = y(0, f);
      references = [
        "At rest · " + f + " N → " + fmt(base) + " m/s²",
        "10% lower → " + fmt(0.9 * base) + " m/s²",
      ];
      options = series(0.3, 0.3, 7);
      goal =
        "At " +
        f +
        " N, find the first speed on the dial that lowers acceleration by at least 10% from rest.";
      clue =
        "Start in the middle. Use each reading to exclude slower or faster speeds.";
      threshold((x) => y(x, f), 0.9 * base, "m/s²");
      break;
    }
    case 2: {
      const x = pick([2, 3, 4]),
        z = pick([1, 1.15, 1.3]),
        next = +(x * 1.2).toFixed(2);
      label = "Density";
      unit = "kg/m³";
      references = [
        x + " m/s · " + z + " kg/m³ → " + fmt(y(x, z)) + " N",
        "New speed · " + next + " m/s",
      ];
      options = series(0.5, 0.1, 10);
      goal =
        "Keep drag near " + fmt(y(x, z)) + " N after the speed rises by 20%.";
      clue =
        "Try a lower density. Compare the new drag with the reference and adjust proportionally.";
      match((v) => y(next, v), y(x, z), "N", true);
      break;
    }
    case 3: {
      let a = 1,
        b = 5,
        z = pick([0.8, 1, 1.2, 1.4]),
        origin = "Practice limits";
      if (
        r.linked &&
        r.round === 1 &&
        source?.final &&
        source.seed === seed &&
        source.i === i
      ) {
        // Start with a credible measured bracket where it exists. Recheck with the
        // ideal practice instrument before using it for the sign search.
        for (const p of source.data)
          for (const q of source.data) {
            if (
              p.z === q.z &&
              p.y > 2 * p.sigma &&
              q.y < -2 * q.sigma &&
              q.x - p.x >= 0.1 &&
              q.x - p.x <= b - a &&
              y(p.x, p.z) > 0 &&
              y(q.x, q.z) < 0
            ) {
              a = p.x;
              b = q.x;
              z = p.z;
              origin = "Rechecked report settings";
            }
          }
      }
      const initial = b - a;
      references = [
        origin + " · gain " + z,
        a + " m → " + fmt(y(a, z)) + " N",
        b + " m → " + fmt(y(b, z)) + " N",
      ];
      goal =
        "Reduce the " +
        fmt(initial) +
        " m interval to " +
        fmt(initial / 8) +
        " m or less in three probes. Predict the sign before each probe.";
      clue =
        "Positive means outward. A positive result moves the left end. A negative result moves the right end. Try halfway between them.";
      for (const { value, sign } of moves) {
        const force = y(value, z);
        if (Math.abs(force) < 1e-12) a = b = value;
        else if (force > 0) a = value;
        else b = value;
        const win = b - a <= initial / 8 + 1e-8;
        results.push({
          value,
          win,
          reading: fmt(force) + " N",
          hint:
            (Math.abs(force) < 1e-12
              ? "At balance. "
              : sign === Math.sign(force)
                ? "Sign confirmed. "
                : "Sign reversed. ") +
            "Range " +
            a +
            " to " +
            b +
            " m.",
        });
      }
      references.push("Current bracket · " + a + " to " + b + " m");
      step = 0.00625;
      low = +(a + step).toFixed(6);
      high = +(b - step).toFixed(6);
      options = high >= low ? sequence(low, high, step) : [];
      answer =
        "Final width · " +
        fmt(b - a) +
        " m. The sign change brackets a restoring equilibrium.";
      break;
    }
    case 4: {
      const mass = pick([0.8, 1, 1.5, 2]),
        t = y(0.1, mass),
        sigma = 0.005 * t,
        thresholdY = t - 2 * Math.SQRT2 * sigma;
      references = [
        "Mass · " + mass + " kg",
        "0.1 m swing → " + fmt(t) + " s",
        "Clock σ · " + fmt(sigma) + " s per timing",
        "Detection limit · " + fmt(thresholdY) + " s",
      ];
      options = series(0.2, 0.2, 7);
      goal =
        "Choose the smallest dial amplitude whose mean period falls below the detection limit.";
      clue =
        "Here the limit is two combined standard errors below the reference for two independent timings with the same σ. Use the middle setting to split the search.";
      threshold((v) => y(v, mass), thresholdY, "s");
      break;
    }
    case 5: {
      const charge = pick([1, 1.5, 2, 2.5]),
        u = "N";
      references = [
        "Charge held at " + charge + " C",
        "At rest → " + fmt(y(0, charge)) + " N",
        "At 6 m/s → " + fmt(y(6, charge)) + " N",
      ];
      options = series(0, 0.1, 61);
      goal = "Choose a velocity to reduce the vertical force to zero.";
      clue =
        "Compare the end readings. How far along the dial would a straight line cross zero?";
      match((v) => y(v, charge), 0, u, false);
      break;
    }
    case 6: {
      const k = pick([2, 2.5, 3]),
        t = pick([3, 4, 5]),
        speed = y(k, t) / k;
      references = [
        "Reference · " + k + " rad/m at " + t + " N",
        "Crest speed → " + fmt(speed) + " m/s",
        "New tension · " + (t - 1) + " N",
      ];
      options = series(2, 0.25, 10);
      goal =
        "Change the wavenumber to match the reference crest speed at the new tension.";
      clue =
        "Crest speed is angular frequency divided by wavenumber. Test which way speed moves as wavenumber rises.";
      match((v) => y(v, t - 1) / v, speed, "m/s", true);
      break;
    }
    case 7: {
      const e = pick([1, 1.5, 2, 2.5]);
      options = series(0.2, 0.15, 7);
      const target = y(pick(options.slice(1, -1)), e);
      references = [
        "Beam energy · " + e + " ε",
        "0.1 ℓ → " + fmt(y(0.1, e)),
        "1.25 ℓ → " + fmt(y(1.25, e)),
      ];
      goal = "Match a transmission fraction of " + fmt(target) + ".";
      clue =
        "Compare the two reference widths. Which direction reduces transmission? Test the middle of the remaining range.";
      match((v) => y(v, e), target, "transmission", false);
      break;
    }
    case 8: {
      const h = pick([0.02, 0.05, 0.08, 0.1]);
      options = series(0.5, 0.5, 7);
      label = "Start of energy interval";
      const drop = (x: number) => y(x, h) - y(x + 0.5, h);
      const best = options.reduce((a, b) => (drop(a) > drop(b) ? a : b));
      references = [
        "Field bias · " + h + " ε",
        ...series(0.5, 0.5, 8).map((v) => v + " ε → spin " + fmt(y(v, h))),
      ];
      goal =
        "Find the interval of width 0.5 ε with the largest drop in mean spin. Select its lower energy.";
      clue =
        "Subtract each spin from the preceding one. The largest difference identifies the steepest sampled region at this bias.";
      for (const { value } of moves) {
        const win = drop(value) >= drop(best) - 1e-5;
        results.push({
          value,
          win,
          reading: "Drop " + fmt(drop(value)),
          hint: win
            ? "Steepest sampled change within rounding."
            : "Compare neighboring differences, not the largest spin.",
        });
      }
      answer =
        "Largest sampled drop · " +
        fmt(drop(best)) +
        " between " +
        best +
        " and " +
        (best + 0.5) +
        " ε.";
      break;
    }
    case 9: {
      const v = pick([1, 2, 3, 4]),
        a = pick([1, 1.5, 2]),
        b = pick([3, 4, 5, 6]);
      references = [
        ...[
          [a, v],
          [a, -v],
          [b, v],
        ].map(([x, z]) => x + " m · " + z + " m/s → " + fmt(y(x, z)) + " m/s²"),
      ];
      goal =
        "Predict inward acceleration at radius " +
        b +
        " m with velocity " +
        -v +
        " m/s. Negative values are allowed.";
      clue =
        "Compute the change on reversal at the first radius. Try applying that signed difference to the second launch.";
      predict("Inward acceleration", "m/s²", y(b, -v), 0.03);
      break;
    }
    default:
      throw Error("Unknown practice world");
  }
  if (options.length) {
    low = options[0];
    high = options.at(-1)!;
    step = +(options[1] - low).toFixed(6) || step;
  }
  const won = !!results.at(-1)?.win,
    done = won || results.length >= limit;
  return {
    label,
    unit,
    options,
    references,
    goal,
    clue,
    results,
    answer: done ? answer : "",
    won,
    done,
    low,
    high,
    step,
    limit,
  };
}
export function attempt(r: Round, move: Move, source?: Lab): Round {
  const c = challenge(r, source);
  if (
    c.done ||
    !Number.isFinite(move.value) ||
    Math.abs(move.value) >= 1e12 ||
    (r.i === 0 && move.value <= 0) ||
    (r.i === 3 && Math.abs(move.sign ?? 0) !== 1) ||
    (c.options.length && !c.options.includes(move.value)) ||
    r.moves.some((m) => m.value === move.value)
  )
    return r;
  const next = { ...r, moves: [...r.moves, move] };
  return { ...next, solved: !!r.solved || challenge(next, source).won };
}
