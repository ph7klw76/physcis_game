import {
  fmt,
  measure,
  targets,
  truth,
  worlds,
  type Reading,
  type Point,
} from "./physics.ts";
export const models = [
  "Linear",
  "Quadratic",
  "Power",
  "Exponential",
  "Linear × z",
  "Power × z",
  "Two inputs",
  "Interaction",
  "Custom",
];
export type Fit = {
  name: string;
  formula: string;
  predict: (p: Point) => number;
  rmse: number;
};
type Fn = (p: Point) => number;
// Deliberately small expression grammar. Nothing from the notebook executes as JavaScript.
export function parse(source: string): Fn {
  if (source.length > 200) throw Error("Expression too long");
  const tokens =
    source
      .toLowerCase()
      .match(/(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?|[a-z]+|[^\s]/g) || [];
  let pos = 0;
  function atom(): Fn {
    const t = tokens[pos++];
    if (t === "-") {
      const a = expr(3);
      return (p) => -a(p);
    }
    if (t === "x" || t === "z") return (p) => p[t];
    if (t === "pi") return () => Math.PI;
    if (Number.isFinite(Number(t))) return () => Number(t);
    const fs: Record<string, (x: number) => number> = {
      exp: Math.exp,
      log: Math.log,
      sqrt: Math.sqrt,
      sin: Math.sin,
      cos: Math.cos,
      sinh: Math.sinh,
      tanh: Math.tanh,
      abs: Math.abs,
    };
    if (t === "(" || (Object.hasOwn(fs, t) && tokens[pos++] === "(")) {
      const a = expr(0);
      if (tokens[pos++] !== ")") throw Error("Missing parenthesis");
      return t === "(" ? a : (p) => fs[t](a(p));
    }
    throw Error("Invalid term");
  }
  function expr(min: number): Fn {
    let left = atom();
    for (;;) {
      const op = tokens[pos],
        priority =
          op === "^"
            ? 3
            : op === "*" || op === "/"
              ? 2
              : op === "+" || op === "-"
                ? 1
                : -1;
      if (priority < min) return left;
      pos++;
      const a = left,
        b = expr(priority + (op === "^" ? 0 : 1));
      left = (p) =>
        op === "+"
          ? a(p) + b(p)
          : op === "-"
            ? a(p) - b(p)
            : op === "*"
              ? a(p) * b(p)
              : op === "/"
                ? a(p) / b(p)
                : a(p) ** b(p);
    }
  }
  const f = expr(0);
  if (pos !== tokens.length) throw Error("Extra symbols");
  return f;
}
// Modified Gram-Schmidt QR with a reorthogonalization pass and rank check.
function leastSquares(rows: number[][], y: number[]) {
  const dot = (a: number[], b: number[]) =>
    a.reduce((s, v, i) => s + v * b[i], 0);
  const Q: number[][] = [],
    R = rows[0].map(() => rows[0].map(() => 0));
  for (let j = 0; j < R.length; j++) {
    let col = rows.map((r) => r[j]);
    const scale = Math.hypot(...col);
    for (let pass = 0; pass < 2; pass++)
      Q.forEach((q, k) => {
        const d = dot(col, q);
        R[k][j] += d;
        col = col.map((v, i) => v - d * q[i]);
      });
    const norm = Math.hypot(...col);
    if (norm <= 1e-10 * Math.max(1, scale)) throw Error("Dependent columns");
    R[j][j] = norm;
    Q.push(col.map((v) => v / norm));
  }
  const c = Q.map((q) => dot(q, y));
  for (let j = c.length - 1; j >= 0; j--) {
    c[j] /= R[j][j];
    for (let k = 0; k < j; k++) c[k] -= R[k][j] * c[j];
  }
  return c;
}
export function fit(name: string, rows: Reading[], custom = ""): Fit | null {
  if (!rows.length) return null;
  try {
    let predict: Fn, formula: string;
    if (name === "Custom") {
      predict = parse(custom);
      formula = custom;
    } else {
      const power = name.startsWith("Power"),
        exp = name === "Exponential",
        factor = name.endsWith("× z");
      const terms =
        name === "Quadratic"
          ? ["", "x", "x²"]
          : name === "Interaction"
            ? ["", "x", "z", "xz"]
            : name === "Two inputs"
              ? ["", "x", "z"]
              : ["", "x"];
      const basis = ({ x, z }: Point) =>
        terms.map((t) =>
          t === ""
            ? 1
            : t === "x"
              ? power
                ? Math.log(x)
                : x
              : t === "x²"
                ? x * x
                : t === "z"
                  ? z
                  : x * z,
        );
      const y = rows.map((p) => p.y / (factor ? p.z : 1));
      if (
        y.some((v) => !Number.isFinite(v) || ((exp || power) && v <= 0)) ||
        (power && rows.some((p) => p.x <= 0))
      )
        return null;
      const c = leastSquares(
        rows.map(basis),
        power || exp ? y.map(Math.log) : y,
      );
      predict = (p) => {
        const val = basis(p).reduce((s, t, k) => s + t * c[k], 0);
        return (power || exp ? Math.exp(val) : val) * (factor ? p.z : 1);
      };
      formula =
        power || exp
          ? fmt(Math.exp(c[0])) +
            (power ? " x^(" + fmt(c[1]) + ")" : " exp(" + fmt(c[1]) + " x)")
          : c
              .map(
                (v, k) =>
                  (k ? (v >= 0 ? " + " : " − ") : v < 0 ? "−" : "") +
                  fmt(Math.abs(v)) +
                  " " +
                  terms[k],
              )
              .join("");
      if (factor) formula = "z (" + formula.trim() + ")";
    }
    const rmse =
      Math.hypot(...rows.map((p) => predict(p) - p.y)) / Math.sqrt(rows.length);
    return rmse < 1e12 ? { name, predict, formula, rmse } : null;
  } catch {
    return null;
  }
}
export function opponent(data: Reading[], points: Point[]) {
  // Model selection by leave-one-out prediction error on the player's data only.
  const usable = models
    .slice(0, -1)
    .map((name) => {
      const full = fit(name, data);
      if (!full || points.some((p) => !valid(full.predict(p)))) return null;
      const errors = data.map((p, j) => {
        const f = fit(
          name,
          data.filter((_, k) => k !== j),
        );
        return f ? Math.abs(f.predict(p) - p.y) : Infinity;
      });
      return { full, loss: errors.reduce((a, b) => a + b, 0) };
    })
    .filter((v) => v && Number.isFinite(v.loss));
  const best = usable.sort((a, b) => a!.loss - b!.loss)[0]?.full;
  return {
    name: best?.name ?? "Mean",
    values: points.map((p) =>
      best ? best.predict(p) : data.reduce((s, r) => s + r.y, 0) / data.length,
    ),
  };
}
export type Trial = {
  a: number;
  b: number;
  fa: string;
  fb: string;
  claim: string;
  plan: string;
  index: number;
  preferred: string;
  observed?: Reading;
};
export type Lab = {
  i: number;
  seed: string;
  level: number;
  budget: number;
  spent: number;
  calAt: number | null;
  data: Reading[];
  x: number;
  z: number;
  precision: boolean;
  notes: string;
  claim: string;
  plan: string;
  A: string;
  B: string;
  ca: string;
  cb: string;
  preferred: string;
  trial?: Trial;
  conclusion: string;
  revision: string;
  forecasts: string[];
  widths: string[];
  final?: boolean;
  duel: boolean;
};
export function init(i: number, seed: string, level: number): Lab {
  const { x, z } = worlds[i];
  return {
    i,
    seed,
    level,
    budget: 18 + Math.floor(i / 3) - level * 3,
    spent: 0,
    calAt: null,
    data: [],
    x: x[5],
    z: z[5],
    precision: false,
    notes: "",
    claim: "",
    plan: "",
    A: "Linear",
    B: "Quadratic",
    ca: "",
    cb: "",
    preferred: "A",
    conclusion: "",
    revision: "",
    forecasts: ["", "", ""],
    widths: ["", "", ""],
    duel: true,
  };
}
export function sample(l: Lab, trial?: Trial): Lab {
  const cost = l.precision ? 2 : 1;
  if (l.final || l.spent + cost + (l.trial || trial ? 0 : 1) > l.budget)
    return l;
  const row = measure(
    l.i,
    l.seed,
    { x: l.x, z: l.z },
    l.data.length,
    l.level,
    l.precision,
    l.calAt !== null,
  );
  return {
    ...l,
    data: [...l.data, row],
    spent: l.spent + cost,
    trial: trial ? { ...trial, observed: row } : l.trial,
  };
}
export function calibrate(l: Lab): Lab {
  if (l.final || l.calAt !== null || l.budget - l.spent < (l.trial ? 1 : 2))
    return l;
  return {
    ...l,
    calAt: l.data.length,
    spent: l.spent + 1,
    data: l.data.map((p, j) =>
      measure(l.i, l.seed, { x: p.x, z: p.z }, j, l.level, p.precision, true),
    ),
  };
}
export function verdict(l: Lab) {
  const t = l.trial!,
    row = t.observed ?? l.data[t.index],
    da = Math.abs(row.y - t.a) / row.sigma,
    db = Math.abs(row.y - t.b) / row.sigma;
  const best =
    da > 2 && db > 2
      ? "Neither"
      : da <= 2 && db <= 2
        ? "Both plausible"
        : da < db
          ? "Favor A"
          : "Favor B";
  return { da, db, best, sep: Math.abs(t.a - t.b) / row.sigma };
}
export const valid = (n: number) => Number.isFinite(n) && Math.abs(n) < 1e12;
export function assess(l: Lab) {
  const t = l.trial!,
    { da, db, best, sep } = verdict(l),
    w = worlds[l.i],
    pts = targets(l.i, l.seed);
  const ai = opponent(l.data, pts),
    actual = pts.map((p) => truth(l.i, l.seed, p.x, p.z));
  const scale = (n: number) => Math.abs(n) + w.floor;
  const score = (v: number[]) =>
    Math.round(
      (100 *
        actual.reduce(
          (s, n, j) => s + Math.exp((-3 * Math.abs(n - v[j])) / scale(n)),
          0,
        )) /
        3,
    );
  const predicted = l.forecasts.map(Number),
    skill = score(predicted),
    bot = score(ai.values);
  const intervals = actual.map((n, j) => {
    const width = Number(l.widths[j]);
    const miss = Math.max(0, Math.abs(predicted[j] - n) - width);
    return (2 * width + 10 * miss) / scale(n);
  });
  const chosen = t.preferred === "A" ? da : db;
  const ux = new Set(l.data.map((p) => p.x)).size,
    uz = new Set(l.data.map((p) => p.z)).size;
  const f = fit(l.A, l.data, l.ca),
    g = fit(l.B, l.data, l.cb);
  const finalFit = l.conclusion === "Favor B" ? g : f;
  const err = finalFit
    ? Math.hypot(
        ...l.data.map((p) => (p.y - finalFit.predict(p)) / scale(p.y)),
      ) / Math.sqrt(l.data.length)
    : Infinity;
  const rows: [string, number, number, string][] = [
    [
      "Experiment design",
      Math.round(
        10 * Math.min(1, ux / 4) * Math.min(1, 0.55 + 0.225 * (uz - 1)) +
          5 * Math.min(1, (l.budget - l.spent) / (l.budget - 6)),
      ),
      15,
      ux +
        " distinct x and " +
        uz +
        " distinct z settings. " +
        (uz < 3
          ? "Repeat a sweep at other z values."
          : "Both controls were explored.") +
        " " +
        (l.budget - l.spent) +
        " credits saved.",
    ],
    [
      "Hypothesis",
      Math.round(15 / (1 + chosen / 4)),
      15,
      "Your original choice missed the independent reading by " +
        fmt(chosen) +
        "σ. " +
        (chosen > 2
          ? "Revisit its assumptions and possible sensor bias."
          : "Try to break it in another regime."),
    ],
    [
      "Mathematical fit",
      Math.round(15 * Math.exp(-4 * err)),
      15,
      "Model " +
        (l.conclusion === "Favor B" ? "B" : "A") +
        " after revision has " +
        (Number.isFinite(err)
          ? fmt(100 * err) + "% scaled RMS error."
          : "an invalid fit.") +
        " Inspect residuals for structure.",
    ],
    [
      "Falsification",
      Math.round(8 * Math.min(1, sep / 4) + (best === l.conclusion ? 7 : 0)),
      15,
      "Models differed by " +
        fmt(sep) +
        "σ. The two-sigma screen suggests “" +
        best +
        "”. " +
        (sep < 2 ? "Seek a wider split." : "This tests one setting only."),
    ],
    [
      "Uncertainty",
      Math.round(
        (l.calAt !== null ? 3 : 0) +
          12 / (1 + intervals.reduce((a, b) => a + b, 0) / 3),
      ),
      15,
      intervals.filter(
        (_, j) => Math.abs(actual[j] - predicted[j]) <= +l.widths[j],
      ).length +
        "/3 intervals covered the truth. " +
        (l.calAt === null
          ? "Uncorrected gain can bias a sweep. "
          : "Gain corrected. ") +
        "Narrow misses cost more than modest extra width.",
    ],
    [
      "Blind prediction",
      Math.round(skill / 4),
      25,
      "Predictive index " +
        skill +
        "/100. Compare the extrapolation error with your two interpolation cases.",
    ],
  ];
  return {
    rows,
    total: rows.reduce((s, r) => s + r[1], 0),
    ai,
    actual,
    bot,
    skill,
    pts,
  };
}
