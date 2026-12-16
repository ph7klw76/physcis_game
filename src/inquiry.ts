import { constants, fmt, type Reading } from "./physics.ts";

// Optional ways to start. Loading a pair never records a reading.
export const starters: { pairs: [number, number][]; question: string }[] = [
  {
    pairs: [
      [1, 2],
      [2, 2],
      [4, 2],
    ],
    question:
      "When you double the separation, how many times larger or smaller is the acceleration? Compare both doublings.",
  },
  {
    pairs: [
      [0, 3],
      [2, 3],
      [6, 3],
    ],
    question:
      "For each launch, divide the applied force by the measured acceleration. Does the result stay constant within the errors?",
  },
  {
    pairs: [
      [1, 1],
      [2, 1],
      [4, 1],
      [2, 2],
    ],
    question:
      "Compare the two runs at 2 m/s. How much does drag change when you double the density?",
  },
  {
    pairs: [
      [1, 1],
      [2, 1],
      [4, 1],
    ],
    question:
      "Find two readings with opposite signs. Test a separation between them to narrow down the zero.",
  },
  {
    pairs: [
      [0.25, 1],
      [1, 1],
      [3, 1],
    ],
    question: "How large is the change in period compared with the error bars?",
  },
  {
    pairs: [
      [-3, 1],
      [0, 1],
      [3, 1],
    ],
    question:
      "Average the two forces at opposite velocities. What remains when the part that changes sign cancels?",
  },
  {
    pairs: [
      [0.5, 3],
      [1, 3],
      [3, 3],
    ],
    question:
      "Divide each angular frequency by its wavenumber to find the speed of a wave crest. Do the speeds agree?",
  },
  {
    pairs: [
      [0.1, 1.5],
      [0.4, 1.5],
      [0.7, 1.5],
    ],
    question:
      "Transmission is the fraction that crosses. For equal increases in width, compare the fractions that remain. Only take logs of positive readings.",
  },
  {
    pairs: [
      [0.5, 0.05],
      [1.5, 0.05],
      [2.5, 0.05],
    ],
    question:
      "Compare the drop in mean spin over each equal energy step. Where would a closer measurement be most informative?",
  },
  {
    pairs: [
      [1, -2],
      [1, 2],
      [4, -2],
      [4, 2],
      [2, 2],
    ],
    question:
      "Compare the positive and negative launches at each radius. Use the fifth reading to see how the response changes between the two radii.",
  },
];

export const missions = [
  [
    "Distance scaling",
    "Keep source mass fixed. Measure acceleration at one separation and again at twice that separation.",
  ],
  [
    "Effective inertia",
    "Keep force fixed. Compare a launch from rest with one at 4 m/s or faster.",
  ],
  [
    "Density control",
    "Keep speed fixed and double the density. Does the drag double too?",
  ],
  [
    "Find a balance point",
    "Keep repulsor gain fixed. Find an outward force at a smaller separation and an inward force at a larger one.",
  ],
  [
    "Time a large swing",
    "Keep mass fixed. Compare periods at amplitudes of 0.5 m or less and 2 m or more.",
  ],
  [
    "Reverse the beam",
    "Pick a nonzero charge. Launch at the same speed in opposite directions by switching the sign of velocity.",
  ],
  [
    "Track a crest",
    "Keep tension fixed. Compare two wavenumbers where the larger is at least three times the smaller.",
  ],
  [
    "Attenuation rate",
    "Keep beam energy fixed. Find two positive transmission readings at widths at least 0.5 ℓ apart.",
  ],
  [
    "Thermal crossover",
    "Set field bias to 0.1 ε or less and keep it fixed. Compare mean spin at three different thermal energies.",
  ],
  [
    "Isolate two effects",
    "Pick a nonzero speed. At each of two radii, measure once with positive velocity and once with negative velocity at that speed.",
  ],
];
// A setting contributes once. Preserve original reading numbers for audit.
export function pooled(rows: Reading[]) {
  const groups = new Map<
    string,
    { x: number; z: number; weight: number; total: number; ids: number[] }
  >();
  rows.forEach(({ x, z, y, sigma }, j) => {
    const key = x + "," + z;
    const entry = groups.get(key) ?? {
      x,
      z,
      weight: 0,
      total: 0,
      ids: [] as number[],
    };
    const w = 1 / (sigma * sigma);
    entry.weight += w;
    entry.total += w * y;
    entry.ids.push(j + 1);
    groups.set(key, entry);
  });
  return Array.from(groups.values(), (g) => ({
    x: g.x,
    z: g.z,
    y: g.total / g.weight,
    sigma: 1 / Math.sqrt(g.weight),
    no: g.ids.join("+#"),
  }));
}
export function difference(rows: Reading[], first: number, last: number) {
  const groups = pooled(rows);
  const a = groups[first],
    b = groups[last];
  if (!a || !b || first === last) return null;
  const delta = b.y - a.y,
    se = Math.hypot(a.sigma, b.sigma);
  const kind = a.z === b.z ? "x" : a.x === b.x ? "z" : "both";
  return { kind, delta, se };
}

export function investigate(i: number, rows: Reading[], edition = 3) {
  const [title, task] = missions[i];
  const updated = edition >= 3;
  const sorted = (
    updated ? pooled(rows) : rows.map((p, j) => ({ ...p, no: String(j + 1) }))
  ).sort((a, b) => a.x - b.x || a.z - b.z);
  type Row = (typeof sorted)[number];
  const show = (value: number, se: number) =>
    fmt(value) + (updated ? " ± " + fmt(se) : "");
  const half = (a: Row, b: Row, sign = 1) =>
    show((b.y + sign * a.y) / 2, Math.hypot(a.sigma, b.sigma) / 2);
  const fractional = (a: Row, b: Row) =>
    Math.hypot(a.sigma / a.y, b.sigma / b.y);
  let evidence = "",
    best = -Infinity;
  const report = (score: number, p: Row[], text: string) => {
    if (score > best) {
      best = score;
      evidence =
        p.map((r) => "#" + r.no).join(" & ") +
        " · " +
        text +
        (updated &&
        [0, 1, 2, 4, 7].includes(i) &&
        p.some((r) => Math.abs(r.y) < 3 * r.sigma)
          ? " Near zero, ratios and log slopes can be unreliable."
          : "");
    }
  };
  for (const a of sorted)
    for (const b of sorted) {
      const dx = b.x - a.x,
        same = a.z === b.z;
      if (i === 2 && dx === 0 && b.z === 2 * a.z && a.y > 0 && b.y > 0)
        report(
          Math.abs(a.y) / a.sigma,
          [a, b],
          "Drag ratio at twice the density = " +
            show(b.y / a.y, (b.y / a.y) * fractional(a, b)) +
            ". Compare with 2.",
        );
      if (i === 9 && a.z < 0 && b.z === -a.z && dx === 0) {
        for (const c of sorted) {
          const d = sorted.find((r) => r.x === c.x && r.z === b.z);
          if (c.x <= a.x || c.z !== a.z || !d) continue;
          report(
            c.x - a.x,
            [a, b, c, d],
            "Even parts " +
              half(a, b) +
              " and " +
              half(c, d) +
              " m/s². Odd parts " +
              half(a, b, -1) +
              " and " +
              half(c, d, -1) +
              " m/s². Which depends on radius?",
          );
        }
      }
      if (!same || dx <= 0) continue;
      if (i === 0 && b.x === a.x * 2 && a.y > 0 && b.y > 0)
        report(
          a.x,
          [a, b],
          "Pull ratio = " +
            show(b.y / a.y, (b.y / a.y) * fractional(a, b)) +
            ". Local log slope = " +
            show(Math.log2(b.y / a.y), fractional(a, b) / Math.LN2) +
            ".",
        );
      if (i === 1 && a.x === 0 && b.x >= 4 && a.y > 0 && b.y > 0)
        report(
          dx,
          [a, b],
          "Effective masses " +
            show(a.z / a.y, (Math.abs(a.z) * a.sigma) / a.y ** 2) +
            " and " +
            show(b.z / b.y, (Math.abs(b.z) * b.sigma) / b.y ** 2) +
            " kg. Does a constant mass work?",
        );
      if (i === 3 && a.y > 0 && b.y < 0)
        report(
          -dx,
          [a, b],
          (updated
            ? "Opposite measured signs between "
            : "Zero bracketed between ") +
            a.x +
            " and " +
            b.x +
            " m. A straight segment gives ≈ " +
            show(
              a.x + (dx * a.y) / (a.y - b.y),
              (dx * Math.hypot(b.y * a.sigma, a.y * b.sigma)) /
                (a.y - b.y) ** 2,
            ) +
            " m. Check the signs against noise." +
            (updated && Math.min(a.y / a.sigma, -b.y / b.sigma) < 2
              ? " At least one sign is within 2σ of zero. Repeat before inferring a crossing."
              : ""),
        );
      if (i === 4 && a.x <= 0.5 && b.x >= 2 && a.y > 0)
        report(
          dx,
          [a, b],
          "Period changes by " +
            show(
              100 * (b.y / a.y - 1),
              100 * Math.hypot(b.sigma / a.y, (b.y * a.sigma) / a.y ** 2),
            ) +
            "% between releases.",
        );
      if (i === 5 && a.x === -b.x && a.z !== 0)
        report(
          dx,
          [a, b],
          "Half-sum " +
            half(a, b) +
            " N, half-difference (+ minus −) " +
            half(a, b, -1) +
            " N. Which survives reversal?",
        );
      if (i === 6 && b.x >= 3 * a.x)
        report(
          dx,
          [a, b],
          "Phase speeds ω/k = " +
            show(a.y / a.x, a.sigma / a.x) +
            " and " +
            show(b.y / b.x, b.sigma / b.x) +
            " m/s. Is a single speed tenable?",
        );
      if (i === 7 && dx >= 0.5 && Math.min(a.y, b.y) > 0)
        report(
          dx,
          [a, b],
          "Log attenuation −Δln T / Δx = " +
            show(Math.log(a.y / b.y) / dx, fractional(a, b) / dx) +
            " per ℓ. Compare other width intervals.",
        );
      if (
        i === 8 &&
        a.z <= 0.1 &&
        new Set(sorted.filter((p) => p.z === a.z).map((p) => p.x)).size >= 3
      )
        report(
          (a.y - b.y) / dx,
          [a, b],
          "Largest measured drop per ε = " +
            show((a.y - b.y) / dx, Math.hypot(a.sigma, b.sigma) / dx) +
            " between " +
            a.x +
            " and " +
            b.x +
            " ε at bias " +
            a.z +
            " ε. A finite slope alone does not identify a critical point." +
            (updated
              ? " Selecting the steepest pair can exaggerate a drop. Replicate it."
              : ""),
        );
    }
  return { title, task, evidence };
}

// Revealed only in the sealed report. All variables are numerical magnitudes in displayed units.
export function debrief(i: number, seed: string) {
  const [a, b, c] = constants(i, seed),
    f = fmt;
  return [
    [
      "y = " + f(6 + 6 * a) + " z / x^" + f(1.25 + 1.55 * b),
      "A constant log slope can coexist with a changing force. Compare the exponent with your doubling experiment.",
    ],
    [
      "y = z / [" + f(1 + a) + " (1 + " + f(0.04 + 0.08 * b) + " x²)]",
      "The longitudinal inertia is the slope of momentum against velocity. Plot z/y against x².",
    ],
    [
      "y = " + f(0.18 + 0.4 * a) + " z x^" + f(1.2 + 1.4 * b),
      "The instrument reports drag magnitude. The force points against the motion and dissipates energy.",
    ],
    [
      "y = " + f(12 + 6 * a) + " z / x⁴ − " + f(3 + 2 * b) + " / x²",
      "The shorter-range repulsion dominates at small separation. An outward push below the root and an inward pull above it restore equilibrium.",
    ],
    [
      "U(q) = " + f(2 + 3 * a) + " q²/2 + " + f(0.6 + 2 * b) + " q⁴/4",
      "The release is from rest at q = x. We integrate a quarter-cycle using energy conservation and multiply by four. A positive quartic term stiffens the spring.",
    ],
    [
      "y = z (" + f(1 + 2 * a) + " − " + f(0.5 + b) + " x)",
      "At fixed charge the magnetic contribution changes sign with velocity. The electric term survives the average.",
    ],
    [
      "y² = z x² + " + f(0.15 + 0.65 * a) + " x⁴",
      "Bending stiffness raises the phase speed at large wavenumber. The group speed is the slope of the dispersion curve.",
    ],
    [
      "V = " + f(3 + 1.5 * a) + " ε, T = [1 + V² sinh²(x√(V−z)) / (4z(V−z))]⁻¹",
      "Wave matching at both edges gives this result for a rectangular barrier with ℏ²/(2m) = 1 in reduced units. A single exponential works best for thick barriers.",
    ],
    [
      "y = tanh((" + f(1.3 + 1.2 * a) + " y + z) / x)",
      "We solve for the positive equilibrium of an infinite fully connected ferromagnet. Positive bias smooths the zero-field transition.",
    ],
    [
      "y = (" +
        f(7 + 6 * a) +
        " / x^" +
        f(1.45 + 0.95 * b) +
        " + " +
        f(0.45 + c) +
        " z) / (1 + " +
        f(0.04 + 0.09 * b) +
        " z²)",
      "Gravity and speed-dependent inertia survive velocity reversal. The magnetic term reverses. This is the inward component of acceleration at launch, not a second derivative of radius.",
    ],
  ][i];
}
export function domain(i: number, y: number) {
  if (!Number.isFinite(y)) return "Undefined prediction";
  if (i === 7 && (y < 0 || y > 1))
    return "Transmission must be between 0 and 1.";
  if (i === 8 && (y < 0 || y > 1))
    return "Mean spin on the positive branch must be between 0 and 1.";
  if ([0, 1, 2, 4, 6].includes(i) && y <= 0)
    return "This physical quantity must be positive here.";
  return "";
}
