export type Axis = [
  name: string,
  unit: string,
  min: number,
  max: number,
  step: number,
  initial: number,
];
export type World = {
  title: string;
  topic: string;
  description: string;
  question: string;
  hint: string;
  x: Axis;
  z: Axis;
  y: string;
  unit: string;
  floor: number;
  color: string;
};
export const worlds: World[] = [
  {
    title: "Altered Gravity",
    topic: "Gravitation",
    description:
      "Gravity behaves differently here. Discover how the pull between two bodies changes with distance.",
    question:
      "A probe starts at rest. How do separation and source mass set its initial inward acceleration?",
    hint: "Hold mass fixed and double the separation twice. Does the same ratio appear both times?",
    x: ["Separation", "m", 1, 10, 0.1, 3],
    z: ["Source mass", "kg", 1, 5, 0.1, 2],
    y: "Acceleration",
    unit: "m/s²",
    floor: 0.03,
    color: "#65dcff",
  },
  {
    title: "Nonlinear Inertia",
    topic: "Dynamics",
    description:
      "A steady push has a surprising effect. Find what controls a moving probe’s resistance to acceleration.",
    question:
      "Apply the same force along the direction of travel. Does the initial acceleration depend on launch speed?",
    hint: "Compare acceleration per unit force at slow and fast starting speeds.",
    x: ["Launch speed", "m/s", 0, 8, 0.1, 2],
    z: ["Applied force", "N", 1, 8, 0.1, 3],
    y: "Acceleration",
    unit: "m/s²",
    floor: 0.04,
    color: "#c39aff",
  },
  {
    title: "Hidden Drag",
    topic: "Dissipation",
    description:
      "A drifting probe loses momentum in an invisible medium. Measure the force slowing it down.",
    question:
      "What law predicts the magnitude of the instantaneous drag as speed and density vary?",
    hint: "Test a speed ratio at two densities. Use a power fit to estimate a scaling exponent.",
    x: ["Speed", "m/s", 0.2, 8, 0.1, 2],
    z: ["Density", "kg/m³", 0.5, 2, 0.05, 1],
    y: "Drag",
    unit: "N",
    floor: 0.04,
    color: "#ffb869",
  },
  {
    title: "Opposing Forces",
    topic: "Interactions",
    description:
      "Two bodies can attract or repel. Hunt for the separation where their interaction reverses.",
    question:
      "Positive force pushes outward and negative force pulls inward. Where does the force change sign? Would a small displacement make the bodies return?",
    hint: "Bracket the sign change and compare its position at different repulsor settings.",
    x: ["Separation", "m", 1, 5, 0.05, 2],
    z: ["Repulsor gain", "", 0.6, 1.6, 0.05, 1],
    y: "Radial force",
    unit: "N",
    floor: 0.06,
    color: "#ff939c",
  },
  {
    title: "Nonlinear Oscillations",
    topic: "Oscillations",
    description:
      "A spring keeps unusual time. Investigate how its period depends on the size of the swing.",
    question:
      "Release the mass from rest. How do the starting amplitude and mass affect the time for one full swing?",
    hint: "Compare squared periods at two masses before tracing the amplitude dependence.",
    x: ["Amplitude", "m", 0.1, 4, 0.05, 1],
    z: ["Mass", "kg", 0.5, 3, 0.1, 1],
    y: "Period",
    unit: "s",
    floor: 0.1,
    color: "#52e8ca",
  },
  {
    title: "Invisible Fields",
    topic: "Electromagnetism",
    description:
      "Charged probes veer off course. Separate the effects of motion and charge in a hidden field.",
    question:
      "Positive and negative velocities launch the probe in opposite directions. How do velocity and charge affect the initial vertical force?",
    hint: "Reverse just the velocity. Compare the average and difference of the two readings, then reverse charge.",
    x: ["Velocity", "m/s", -6, 6, 0.1, 2],
    z: ["Charge", "C", -3, 3, 0.1, 1],
    y: "Vertical force",
    unit: "N",
    floor: 0.2,
    color: "#ffd577",
  },
  {
    title: "Dispersive Waves",
    topic: "Wave mechanics",
    description:
      "Waves of different wavelengths travel out of step. Map the spectrum of a strange elastic medium.",
    question:
      "How does angular frequency change with wavenumber and tension? The guide has unit mass per length.",
    hint: "Estimate phase speed at both ends of the spectrum. Test whether tension has the same effect at each end.",
    x: ["Wavenumber", "rad/m", 0.3, 5, 0.05, 1.5],
    z: ["Tension", "N", 1, 6, 0.1, 3],
    y: "Angular frequency",
    unit: "rad/s",
    floor: 0.12,
    color: "#88afff",
  },
  {
    title: "Quantum Passage",
    topic: "Quantum mechanics",
    description:
      "Particles cross a forbidden region. Probe an unknown barrier using beams of different energies.",
    question:
      "What fraction of particles crosses the barrier as its width and the beam energy change? The height stays fixed. Here ℓ and ε are units of length and energy.",
    hint: "Look for curvature in log transmission at small widths. Change energy to test the thick-barrier approximation.",
    x: ["Barrier width", "ℓ", 0.1, 2, 0.05, 0.6],
    z: ["Beam energy", "ε", 0.5, 2.5, 0.05, 1.5],
    y: "Transmission",
    unit: "",
    floor: 0.007,
    color: "#ff96dd",
  },
  {
    title: "Collective Order",
    topic: "Statistical physics",
    description:
      "Many interacting spins act as one. Find where thermal agitation overwhelms collective order.",
    question:
      "Every spin interacts with every other spin in an infinite system. How do thermal energy and field bias affect their average alignment?",
    hint: "Sweep temperature in a weak field, then increase the field where the slope is steepest.",
    x: ["Thermal energy", "ε", 0.5, 4, 0.05, 1.8],
    z: ["Field bias", "ε", 0.01, 0.4, 0.01, 0.05],
    y: "Mean spin",
    unit: "",
    floor: 0.05,
    color: "#ffc87c",
  },
  {
    title: "Unification",
    topic: "Unified dynamics",
    description:
      "Several effects act at once. Build a single model that can predict the motion of a charged satellite.",
    question:
      "Launch a satellite sideways in either direction. How do radius and signed velocity affect its initial inward acceleration? Can one interaction explain both directions?",
    hint: "At each radius pair opposite velocities. Use averages to isolate the even part and differences to probe the odd part.",
    x: ["Radius", "m", 1, 7, 0.1, 2],
    z: ["Tangential velocity", "m/s", -5, 5, 0.1, 1],
    y: "Inward acceleration",
    unit: "m/s²",
    floor: 0.14,
    color: "#cca7ff",
  },
];
export const difficulty = (i: number) =>
  i < 3
    ? "Introductory"
    : i < 6
      ? "Intermediate"
      : i < 9
        ? "Advanced"
        : "Expert";
export function random(seed: string) {
  let a = 2166136261;
  for (const c of seed) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let n = Math.imul(a ^ (a >>> 15), 1 | a);
    n ^= n + Math.imul(n ^ (n >>> 7), 61 | n);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}
export function constants(i: number, seed: string) {
  const r = random("law/" + i + "/" + seed);
  return [r(), r(), r()];
}
// Quarter-cycle energy quadrature. The sine substitution removes the turning-point pole.
export function period(A: number, m: number, k: number, b: number, n = 64) {
  let s = 0;
  for (let j = 0; j <= n; j++) {
    let t = (j * Math.PI) / (2 * n);
    s +=
      (j === 0 || j === n ? 1 : j % 2 ? 4 : 2) /
      Math.sqrt(k + 0.5 * b * A * A * (1 + Math.sin(t) ** 2));
  }
  return (2 * Math.PI * Math.sqrt(m) * s) / (3 * n);
}
export function order(T: number, h: number, J: number, n = 54) {
  let lo = 0,
    hi = 1;
  for (let j = 0; j < n; j++) {
    const m = (lo + hi) / 2;
    if (Math.tanh((J * m + h) / T) > m) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}
export function truth(i: number, seed: string, x: number, z: number) {
  const [a, b, c] = constants(i, seed);
  switch (i) {
    case 0:
      return ((6 + 6 * a) * z) / x ** (1.25 + 1.55 * b);
    case 1:
      return z / ((1 + a) * (1 + (0.04 + 0.08 * b) * x * x));
    case 2:
      return (0.18 + 0.4 * a) * z * x ** (1.2 + 1.4 * b);
    case 3:
      return ((12 + 6 * a) * z) / x ** 4 - (3 + 2 * b) / x ** 2;
    case 4:
      return period(x, z, 2 + 3 * a, 0.6 + 2 * b);
    case 5:
      return z * (1 + 2 * a - (0.5 + b) * x);
    case 6:
      return Math.hypot(Math.sqrt(z) * x, Math.sqrt(0.15 + 0.65 * a) * x * x);
    case 7: {
      const v = 3 + 1.5 * a;
      return (
        1 /
        (1 + (v * v * Math.sinh(x * Math.sqrt(v - z)) ** 2) / (4 * z * (v - z)))
      );
    }
    case 8:
      return order(x, z, 1.3 + 1.2 * a);
    case 9:
      return (
        ((7 + 6 * a) / x ** (1.45 + 0.95 * b) + (0.45 + c) * z) /
        (1 + (0.04 + 0.09 * b) * z * z)
      );
    default:
      throw Error("Unknown universe");
  }
}
// Dimensionless release shape sampled over one cycle by RK4 integration.
// Display time is obtained separately from the instrument, never from the ideal period.
export function release(
  seed: string,
  A: number,
  m: number,
  phase: number,
  substeps = 192,
) {
  const [a, b] = constants(4, seed),
    k = 2 + 3 * a,
    beta = 0.6 + 2 * b;
  const dt = (period(A, m, k, beta) * phase) / substeps;
  let q = A,
    v = 0;
  const acc = (s: number) => -(k * s + beta * s ** 3) / m;
  for (let j = 0; j < substeps; j++) {
    const a1 = acc(q),
      v2 = v + (dt * a1) / 2;
    const a2 = acc(q + (dt * v) / 2),
      v3 = v + (dt * a2) / 2;
    const a3 = acc(q + (dt * v2) / 2),
      v4 = v + dt * a3;
    const a4 = acc(q + dt * v3);
    q += (dt * (v + 2 * v2 + 2 * v3 + v4)) / 6;
    v += (dt * (a1 + 2 * a2 + 2 * a3 + a4)) / 6;
  }
  return q;
}
export type Point = { x: number; z: number };
export type Reading = Point & { y: number; sigma: number; precision: boolean };
export function measure(
  i: number,
  seed: string,
  p: Point,
  index: number,
  level: number,
  precision: boolean,
  calibrated: boolean,
  legacy = false,
): Reading {
  const y = truth(i, seed, p.x, p.z),
    r = random("sensor/" + i + "/" + seed + "/" + index);
  const normal =
    Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  // Auto-ranging reports a noise band, never a precise encoding of the hidden response.
  const signal = Math.abs(y) + worlds[i].floor;
  const range = legacy ? signal : 2 ** (Math.floor(Math.log2(signal)) + 0.5);
  const sigma = (range * [0.012, 0.026, 0.045][level]) / (precision ? 3 : 1);
  const gain = calibrated
    ? 1
    : 1 + (random("bias/" + i + "/" + seed)() - 0.5) * 0.12;
  return {
    ...p,
    y: y * gain + sigma * normal * (legacy ? 1 : gain),
    sigma,
    precision,
  };
}
export function targets(i: number, seed: string): Point[] {
  const { x, z } = worlds[i],
    r = random("validation/" + i + "/" + seed);
  // Half steps keep every blind point outside the instrument grid.
  return [0.22, 0.68, 1.08].map((f, j) => ({
    x: +(
      x[2] +
      (Math.floor(((x[3] - x[2]) * (f + 0.08 * r())) / x[4]) + 0.5) * x[4]
    ).toFixed(4),
    z: +(z[2] + (z[3] - z[2]) * ([0.2, 0.72, 0.42][j] + 0.08 * r())).toFixed(3),
  }));
}
export const fmt = (v: number) =>
  Number.isFinite(v) ? String(+v.toPrecision(5)) : "—";
