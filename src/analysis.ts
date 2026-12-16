import { investigate, domain } from "./inquiry.ts";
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
  "Fit terms",
  "Custom",
];
export type Fit = {
  name: string;
  formula: string;
  predict: (p: Point) => number;
  rmse: number;
  se: Fn;
  parameters: number;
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
  // Influence of each response on the forecast, Q R^(-T) b.
  function noise(b: number[], errors: number[]) {
    const v = [...b];
    for (let j = 0; j < v.length; j++) {
      for (let k = 0; k < j; k++) v[j] -= R[k][j] * v[k];
      v[j] /= R[j][j];
    }
    return Math.hypot(
      ...errors.map(
        (e, j) =>
          e *
          dot(
            v,
            Q.map((q) => q[j]),
          ),
      ),
    );
  }
  return { c, noise };
}
export function fit(name: string, rows: Reading[], custom = ""): Fit | null {
  if (!rows.length) return null;
  try {
    let predict: Fn,
      formula: string,
      se: Fn = () => 0,
      parameters = 0;
    if (name === "Custom") {
      predict = parse(custom);
      formula = custom;
    } else if (name === "Fit terms") {
      const halves = custom.split("~");
      if (halves.length !== 2) return null;
      const response = halves[0].replaceAll(" ", "").toLowerCase();
      const terms = halves[1].split(",").map((t) => t.trim());
      if (!["y", "1/y", "y^2", "log(y)"].includes(response) || terms.length > 5)
        return null;
      const funcs = terms.map(parse);
      const basis = (p: Point) => funcs.map((f) => f(p));
      const reciprocal = response === "1/y",
        square = response === "y^2",
        log = response === "log(y)";
      const inv = (u: number) =>
        reciprocal ? 1 / u : square ? Math.sqrt(u) : log ? Math.exp(u) : u;
      const transform = (y: number) =>
        reciprocal ? 1 / y : square ? y * y : log ? Math.log(y) : y;
      const derivative = (y: number) =>
        reciprocal ? -1 / (y * y) : square ? 2 * y : log ? 1 / y : 1;
      if (
        rows.some(
          (p) => ((log || square) && p.y <= 0) || (reciprocal && p.y === 0),
        )
      )
        return null;
      const weights = rows.map(
        (p) => 1 / (p.sigma * Math.abs(derivative(p.y))),
      );
      const { c, noise } = leastSquares(
        rows.map((p, j) => basis(p).map((v) => v * weights[j])),
        rows.map((p, j) => transform(p.y) * weights[j]),
      );
      predict = (p) => inv(basis(p).reduce((s, v, j) => s + c[j] * v, 0));
      se = (p) =>
        noise(
          basis(p),
          rows.map(() => 1),
        ) / Math.abs(derivative(predict(p)));
      formula =
        response +
        " = " +
        terms
          .map((t, j) => fmt(c[j]) + "·(" + t + ")")
          .join(" + ")
          .replaceAll("+ -", "− ");
      parameters = c.length;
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
      const { c, noise } = leastSquares(
        rows.map(basis),
        power || exp ? y.map(Math.log) : y,
      );
      predict = (p) => {
        const val = basis(p).reduce((s, t, k) => s + t * c[k], 0);
        return (power || exp ? Math.exp(val) : val) * (factor ? p.z : 1);
      };
      parameters = c.length;
      const errors = rows.map(
        (p) => p.sigma / Math.abs(power || exp ? p.y : factor ? p.z : 1),
      );
      se = (p) =>
        noise(basis(p), errors) *
        Math.abs(power || exp ? predict(p) : factor ? p.z : 1);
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
    return rmse < 1e12
      ? { name, predict, formula, rmse, se, parameters }
      : null;
  } catch {
    return null;
  }
}
function folds(name: string, data: Reading[], custom = "", legacy = false) {
  if (name === "Custom" || !data.length) return null;
  const batches = new Map<string, Reading[]>();
  data.forEach((p, j) => {
    const key = legacy ? String(j) : [p.x, p.z].join(",");
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key)!.push(p);
  });
  const out: {
    error: number;
    scaled: number;
    prediction: number;
    noise: number;
  }[] = [];
  for (const held of batches.values()) {
    const f = fit(
      name,
      data.filter((p) => !held.includes(p)),
      custom,
    );
    if (!f) return null;
    const errors = held.map((p) => Math.abs(f.predict(p) - p.y));
    if (!errors.every(valid)) return null;
    const error = errors.reduce((a, b) => a + b, 0) / held.length;
    const noise = Math.max(
      1e-12,
      Math.hypot(...held.map((p) => p.sigma)) / held.length,
    );
    out.push({
      error,
      scaled:
        Math.abs(
          f.predict(held[0]) - held.reduce((s, p) => s + p.y, 0) / held.length,
        ) / noise,
      prediction: f.predict(held[0]),
      noise,
    });
  }
  return out;
}
export function validation(
  name: string,
  data: Reading[],
  custom = "",
  legacy = false,
) {
  const checks = folds(name, data, custom, legacy);
  return checks
    ? checks.reduce((sum, p) => sum + p.error, 0) / checks.length
    : null;
}
export const strategies = {
  Experimentalist:
    "Weights errors more heavily where the candidate fits disagree most relative to sensor noise.",
  Theorist:
    "Favors a simple explanation by adding a penalty for every fitted coefficient.",
  Skeptic:
    "Chooses the smallest worst miss in units of measurement uncertainty.",
  Statistician:
    "Chooses the lowest mean absolute error across settings left out of the fit.",
};
export type Strategy = keyof typeof strategies;
export function strategy(l: Lab): Strategy {
  return l.strategy ?? "Statistician";
}
export function opponent(
  data: Reading[],
  points: Point[],
  legacy = false,
  world?: number,
  style: Strategy = "Statistician",
) {
  const usable = models
    .slice(0, -2)
    .map((name) => {
      const full = fit(name, data);
      if (
        !full ||
        points.some(
          (p) =>
            !valid(full.predict(p)) ||
            (!legacy && world !== undefined && domain(world, full.predict(p))),
        )
      )
        return null;
      const checks = folds(name, data, "", legacy);
      return checks ? { full, checks } : null;
    })
    .filter((v) => v !== null);
  const losses = usable
    .map(({ full, checks }) => {
      const mae = checks.reduce((s, v) => s + v.error, 0) / checks.length;
      let loss = mae;
      if (style === "Theorist") {
        const scale =
          data.reduce((s, v) => s + Math.abs(v.y) + v.sigma, 0) / data.length;
        loss += (full.parameters * scale * 0.15) / Math.sqrt(checks.length);
      } else if (style === "Skeptic")
        loss = Math.max(...checks.map((v) => v.scaled));
      else if (style === "Experimentalist") {
        let sum = 0,
          weight = 0;
        checks.forEach((v, j) => {
          const estimates = usable.map((u) => u.checks[j].prediction);
          const spread =
            (Math.max(...estimates) - Math.min(...estimates)) / v.noise;
          const w = 1 + Math.min(6, Math.log1p(spread));
          sum += w * v.scaled;
          weight += w;
        });
        loss = sum / weight;
      }
      return { full, loss, mae };
    })
    .sort((a, b) => a.loss - b.loss);
  const best = losses[0]?.full;
  let mean = data.reduce((s, r) => s + r.y, 0) / data.length;
  if (!legacy && world !== undefined && domain(world, mean)) {
    mean =
      world === 7 || world === 8
        ? Math.min(1, Math.max(0, mean))
        : Number.EPSILON;
  }
  return {
    name: best?.name ?? "Mean",
    ranking: losses.map(({ full, loss, mae }) => ({
      name: full.name,
      loss,
      mae,
    })),
    values: points.map((p) => (best ? best.predict(p) : mean)),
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
  seA?: number;
  seB?: number;
  qualityA?: number;
  qualityB?: number;
};
export type Lab = {
  edition?: number;
  revised?: "A" | "B";
  locked?: boolean;
  intervalReason?: string;
  tab?: number;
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
  strategy?: Strategy;
};
export function init(i: number, seed: string, level: number): Lab {
  const { x, z } = worlds[i];
  return {
    i,
    seed,
    level,
    edition: 3,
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
    strategy: "Experimentalist",
  };
}
export function sample(l: Lab, trial?: Trial): Lab {
  const cost = l.precision ? 2 : 1;
  if (
    l.locked ||
    l.final ||
    l.spent + cost + (l.trial || trial ? 0 : 1) > l.budget
  )
    return l;
  const row = measure(
    l.i,
    l.seed,
    { x: l.x, z: l.z },
    l.data.length,
    l.level,
    l.precision,
    l.calAt !== null,
    !l.edition,
  );
  return {
    ...l,
    data: [...l.data, row],
    spent: l.spent + cost,
    trial: trial ? { ...trial, observed: row } : l.trial,
  };
}
export function calibrate(l: Lab): Lab {
  if (
    l.locked ||
    l.final ||
    l.calAt !== null ||
    l.budget - l.spent < (l.trial ? 1 : 2)
  )
    return l;
  return {
    ...l,
    calAt: l.data.length,
    spent: l.spent + 1,
    data: l.data.map((p, j) =>
      measure(
        l.i,
        l.seed,
        { x: p.x, z: p.z },
        j,
        l.level,
        p.precision,
        true,
        !l.edition,
      ),
    ),
  };
}
// Approximate parameter-only standard errors. Model misspecification is assessed separately.
export function quality(f: Fit, rows: Reading[]) {
  const rms =
    Math.hypot(...rows.map((p) => (f.predict(p) - p.y) / p.sigma)) /
    Math.sqrt(Math.max(1, rows.length - f.parameters));
  const independent = new Set(rows.map((p) => [p.x, p.z].join(","))).size;
  return Math.min(independent > f.parameters ? 1 : 0.5, 2 / Math.max(rms, 1));
}
export function revisedModel(l: Lab) {
  return l.revised ?? (l.conclusion === "Favor B" ? "B" : "A");
}
export function verdict(l: Lab) {
  const t = l.trial!,
    row = t.observed ?? l.data[t.index],
    sa = Math.hypot(row.sigma, t.seA ?? 0),
    sb = Math.hypot(row.sigma, t.seB ?? 0),
    da = Math.abs(row.y - t.a) / sa,
    db = Math.abs(row.y - t.b) / sb;
  const best =
    da > 2 && db > 2
      ? "Neither"
      : da <= 2 && db <= 2
        ? "Both plausible"
        : da < db
          ? "Favor A"
          : "Favor B";
  return { da, db, best, sa, sb, sep: Math.abs(t.a - t.b) / Math.max(sa, sb) };
}
export const valid = (n: number) => Number.isFinite(n) && Math.abs(n) < 1e12;
// A narrow scan supports only a local claim. A matched z comparison
// must hold x fixed. Repeated readings never widen either span.
export function coverage(l: Lab) {
  const w = worlds[l.i],
    d = l.data;
  let xSpan = 0,
    zSpan = 0;
  for (const a of d)
    for (const b of d) {
      if (a.x === b.x)
        zSpan = Math.max(zSpan, Math.abs(a.z - b.z) / (w.z[3] - w.z[2]));
      if (a.z === b.z)
        xSpan = Math.max(xSpan, Math.abs(a.x - b.x) / (w.x[3] - w.x[2]));
    }
  const ceiling = 6 + 4.5 * (Math.min(1, 2 * xSpan) + Math.min(1, 4 * zSpan));
  const repeat = d.some((p, j) =>
    d.slice(j + 1).some((q) => q.x === p.x && q.z === p.z),
  );
  return { xSpan, zSpan, ceiling, repeat };
}
export function adaptiveLevel(
  i: number,
  prior: { total: number; skill: number }[],
) {
  if (i === 0) return 0;
  if (!prior.length) return 1;
  const recent = prior.slice(0, 3);
  const mean = recent.reduce((s, x) => s + x.total, 0) / recent.length;
  if (mean < 55 || recent[0].skill < 35) return 0;
  return recent.length >= 2 && mean >= 80 && recent.every((x) => x.skill >= 65)
    ? 2
    : 1;
}
export function assess(l: Lab) {
  const t = l.trial!,
    { da, db, best, sep } = verdict(l),
    w = worlds[l.i],
    pts = targets(l.i, l.seed);
  const ai = opponent(l.data, pts, !l.edition, l.i, strategy(l)),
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
  const finalFit = revisedModel(l) === "B" ? g : f;
  const err = finalFit
    ? Math.hypot(
        ...l.data.map((p) => (p.y - finalFit.predict(p)) / scale(p.y)),
      ) / Math.sqrt(l.data.length)
    : Infinity;
  const pairX = l.data.some((p) =>
    l.data.some((q) => q.z === p.z && q.x !== p.x),
  );
  const pairZ = l.data.some((p) =>
    l.data.some((q) => q.x === p.x && q.z !== p.z),
  );
  const reach = coverage(l);
  const { repeat } = reach;
  const mission = investigate(l.i, l.data, l.edition ?? 1);
  const design =
    Number(pairX) * 2 +
    Number(pairZ) * 3 +
    Number(repeat) * 2 +
    Number(!!mission.evidence) * 5 +
    3 * Math.min(1, (l.budget - l.spent) / (l.budget - 7));
  const credibility = Math.min(t.qualityA ?? 1, t.qualityB ?? 1);
  const support = t.preferred === "A" ? t.qualityA : t.qualityB;
  const updated = (l.edition ?? 1) >= 3;
  const fitMax = updated ? reach.ceiling : 15;
  const chosenSE = (t.preferred === "A" ? t.seA : t.seB) ?? 0;
  const noise = (t.observed ?? l.data[t.index]).sigma;
  // Penalize diffuse forecasts without changing the diagnostic verdict.
  const uncertaintyCost = updated
    ? 0.5 * Math.log(Math.hypot(1, chosenSE / noise))
    : 0;
  const rows: [string, number, number, string][] = [
    [
      "Experiment design",
      Math.round(
        l.edition
          ? design
          : 10 * Math.min(1, ux / 4) * Math.min(1, 0.55 + 0.225 * (uz - 1)) +
              5 * Math.min(1, (l.budget - l.spent) / (l.budget - 6)),
      ),
      15,
      l.edition
        ? [
            pairX ? "Controlled x." : "Vary x alone.",
            pairZ ? "Controlled z." : "Vary z alone.",
            repeat
              ? "Repeated a setting."
              : "Repeat a setting to estimate scatter.",
            mission.evidence ? "Mission complete." : "Mission incomplete.",
            l.budget - l.spent + " credits saved.",
          ].join(" ")
        : ux +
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
      Math.round(
        support === undefined
          ? 15 / (1 + chosen / 4)
          : 6 * support + 9 / (1 + chosen / 4 + uncertaintyCost),
      ),
      15,
      (support === undefined
        ? ""
        : "Prior fit support " + fmt(100 * support) + "%. ") +
        (uncertaintyCost > 0.3 ? "A wide forecast reduced your score. " : "") +
        "Your original choice missed the independent reading by " +
        fmt(chosen) +
        "σ. " +
        (chosen > 2
          ? "Revisit its assumptions and possible sensor bias."
          : "Try to break it in another regime."),
    ],
    [
      "Mathematical fit",
      Math.round(fitMax * Math.exp(-4 * err)),
      15,
      "Model " +
        revisedModel(l) +
        " after revision has " +
        (Number.isFinite(err)
          ? fmt(100 * err) + "% scaled RMS error."
          : "an invalid fit.") +
        (updated
          ? " Maximum from range tested " + fmt(fitMax) + "/15. "
          : " ") +
        (updated && reach.xSpan < 0.5
          ? "Test more of the x range at fixed z. "
          : updated && reach.zSpan < 0.25
            ? "Change z further at fixed x. "
            : "Inspect residuals for structure."),
    ],
    [
      "Falsification",
      Math.round(
        8 * credibility * Math.min(1, sep / 4) +
          (best === l.conclusion ? 7 : 0),
      ),
      15,
      (t.qualityA === undefined
        ? ""
        : "Weaker rival support " + fmt(100 * credibility) + "%. ") +
        (credibility < 0.5
          ? "Improve the prior fits before seeking a wider split. "
          : "") +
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
        (updated ? "Three cases alone cannot establish 80% coverage. " : "") +
        (l.calAt === null
          ? "Uncorrected gain can bias a sweep. "
          : "Gain corrected. ") +
        "Wider intervals cost points. Each unit outside a bound costs ten times a unit of full width.",
    ],
    [
      "Blind prediction",
      Math.round(skill / 4),
      25,
      "Predictive index " +
        skill +
        "/100. Compare case 3 with the two in-range cases. Which forecasts went beyond your own sample?",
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
