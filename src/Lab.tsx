import {
  Mission,
  DesignCheck,
  Recovery,
  Compare,
  Rubric,
  Diagnostic,
  Repeat,
  Contrast,
  Frozen,
  Debrief,
} from "./Research.tsx";
import { domain, investigate } from "./inquiry.ts";
import { lazy, Suspense, useState, useEffect, useRef } from "react";
import {
  ChevronLeft,
  FlaskConical,
  Download,
  ArrowRight,
  Target,
  Bot,
  SlidersHorizontal,
  NotebookPen,
  CheckCircle2,
  Activity,
  ScanLine,
  RotateCcw,
} from "lucide-react";
import {
  type Lab,
  fit,
  models,
  valid,
  sample,
  calibrate,
  verdict,
  quality,
  revisedModel,
  assess,
} from "./analysis.ts";
import { worlds, fmt, targets, type Axis } from "./physics.ts";
import { num, levels, Modal } from "./home.tsx";
import { Plot } from "./Plot.tsx";
const Stage = lazy(() => import("./Stage.tsx"));
type Update = (d: Partial<Lab>) => void;
function download(file: string, body: string, type = "text/plain") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([body], { type: type + ";charset=utf-8" }),
  );
  a.download = file;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function csv(l: Lab) {
  const w = worlds[l.i];
  download(
    "universe-" + num(l.i) + ".csv",
    [
      [
        w.x[0] + " " + w.x[1],
        w.z[0] + " " + w.z[1],
        w.y + " " + w.unit,
        "nominal_sigma",
        "precision",
        "gain_corrected",
        "reading",
        "universe",
        "instrument_edition",
      ],
      ...l.data.map((p) => [
        p.x,
        p.z,
        p.y,
        p.sigma,
        p.precision,
        l.calAt !== null,
        l.data.indexOf(p) + 1,
        l.i + 1,
        l.edition ?? 1,
      ]),
    ]
      .map((a) => a.join(","))
      .join("\n"),
    "text/csv",
  );
}
function report(l: Lab) {
  const s = assess(l),
    w = worlds[l.i],
    t = l.trial!,
    v = verdict(l);
  const body = [
    "THE UNKNOWN UNIVERSE   /   " + w.title,
    "Seed " + l.seed + " · " + levels[l.level] + " · synthetic data",
    w.question,
    "Science score " + s.total + "/100",
    ...s.rows.map(([a, b, c, d]) => a + " " + b + "/" + c + "   " + d),
    "",
    "Research task   " + investigate(l.i, l.data, l.edition ?? 1).task,
    investigate(l.i, l.data, l.edition ?? 1).evidence || "Task incomplete",
    "Instrument edition " + (l.edition ?? 1),
    "Pre-registered hypothesis",
    t.claim,
    t.plan,
    "A  " + t.fa,
    "B  " + t.fb,
    "Preferred model " + t.preferred,
    "Test on reading " +
      (t.index + 1) +
      "   A " +
      t.a +
      "   B " +
      t.b +
      "   recorded " +
      t.observed?.y +
      " ± " +
      t.observed?.sigma,
    "Screen σ for A and B   " + v.sa + " and " + v.sb,
    "Errors in sigma   " + fmt(v.da) + " and " + fmt(v.db),
    "Verdict   " + l.conclusion,
    l.revision,
    "Assessed revision   " + revisedModel(l),
    "Final A   " + (fit(l.A, l.data, l.ca)?.formula ?? "unavailable"),
    "Final B   " + (fit(l.B, l.data, l.cb)?.formula ?? "unavailable"),
    "Interval reasoning   " + (l.intervalReason || "Not recorded"),
    "",
    "Blind predictions    Human " +
      s.skill +
      (l.duel ? " vs AI " + s.bot + " (" + s.ai.name + ")" : ""),
    ...s.pts.map(
      (p, j) =>
        "x " +
        p.x +
        " z " +
        p.z +
        "    " +
        l.forecasts[j] +
        " ± " +
        l.widths[j] +
        "    actual " +
        s.actual[j] +
        "   signed error " +
        (+l.forecasts[j] - s.actual[j]) +
        "   covered " +
        (Math.abs(+l.forecasts[j] - s.actual[j]) <= +l.widths[j]) +
        (l.duel ? "   AI " + s.ai.values[j] : ""),
    ),
    "",
    "Field notes",
    l.notes,
    "",
    "Measurements    " +
      l.spent +
      "/" +
      l.budget +
      " credits · " +
      (l.calAt === null
        ? "uncalibrated"
        : "gain corrected after " + l.calAt + " readings"),
    [w.x[0], w.x[1], w.z[0], w.z[1], w.y, w.unit, "± 1 sigma"].join(" "),
    ...l.data.map(
      (p, j) =>
        j +
        1 +
        ".   " +
        [p.x, p.z, p.y, p.sigma, p.precision ? "precision" : "standard"].join(
          "    ",
        ),
    ),
    "",
    "Scores are formative. Review the explanations and design separately.",
  ].join("\n");
  download("research-" + num(l.i) + ".txt", body);
}
function Slider({
  axis,
  k,
  l,
  set,
}: {
  axis: Axis;
  k: "x" | "z";
  l: Lab;
  set: Update;
}) {
  const [a, u, min, max, step] = axis;
  const [draft, type] = useState<string | null>(null);
  function commit() {
    if (draft !== null && draft.trim() && Number.isFinite(+draft)) {
      const bounded = Math.max(min, Math.min(max, +draft));
      set({
        [k]: +(min + Math.round((bounded - min) / step) * step).toFixed(6),
      });
    }
    type(null);
  }
  return (
    <div className="slider">
      <label htmlFor={"num-" + k}>
        {a} ({k}) {u}
      </label>
      <div className="control-line">
        <input
          id={"num-" + k}
          type="number"
          inputMode="decimal"
          min={min}
          max={max}
          step={step}
          value={draft ?? l[k]}
          onChange={(e) => type(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "Escape") type(null);
          }}
        />
        <input
          aria-label={a}
          aria-valuetext={l[k] + " " + u}
          type="range"
          min={min}
          max={max}
          step={step}
          value={l[k]}
          onChange={(e) => set({ [k]: +e.target.value })}
        />
      </div>
      <div className="small">
        {min} to {max} · step {step}
      </div>
    </div>
  );
}
function FitControl({ l, set, k }: { l: Lab; set: Update; k: "A" | "B" }) {
  const name = l[k],
    key = k === "A" ? "ca" : "cb",
    f = fit(name, l.data, l[key]);
  return (
    <div className="model">
      <label>
        Model {k}
        <select
          value={name}
          onChange={(e) =>
            set({
              [k]: e.target.value,
              ...(e.target.value === "Fit terms" && !l[key]
                ? { [key]: "y ~ 1, x" }
                : {}),
            })
          }
        >
          {models.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </label>
      {name === "Custom" && (
        <label>
          y =
          <input
            aria-label={"Expression " + k}
            maxLength={200}
            value={l[key]}
            onChange={(e) => set({ [key]: e.target.value })}
          />
        </label>
      )}
      {name === "Fit terms" && (
        <label>
          Regression terms
          <input
            aria-label={"Terms " + k}
            maxLength={200}
            value={l[key]}
            onChange={(e) => set({ [key]: e.target.value })}
          />
          <small>Use y ~ 1, x, z or see formula help.</small>
        </label>
      )}
      {f ? (
        <>
          <code>
            {name === "Fit terms" ? "" : "y = "}
            {f.formula}
          </code>
          <Diagnostic f={f} l={l} k={k} />
        </>
      ) : (
        <p>
          {!l.data.length
            ? "Run a measurement first."
            : name === "Custom"
              ? "Check operators and undefined values. Write 2*x for multiplication."
              : name === "Fit terms"
                ? "Check syntax, independent terms and the response domain."
                : name.includes("×") && l.data.some((p) => !p.z)
                  ? "Cannot divide by zero z. Use Fit terms with z and x*z instead."
                  : name.startsWith("Power")
                    ? "Power fits need positive x and positive transformed readings."
                    : name === "Exponential"
                      ? "All readings must be positive."
                      : "Vary each input independently or add more distinct settings."}
        </p>
      )}
    </div>
  );
}
function Data({ l, recall }: { l: Lab; recall?: Update }) {
  const [errors, toggle] = useState(false);
  const w = worlds[l.i],
    a = fit(l.A, l.data, l.ca),
    b = fit(l.B, l.data, l.cb);
  return (
    <div id="evidence" className="panel data" tabIndex={-1}>
      <div className="row">
        <h2>
          <Activity /> Evidence
        </h2>
        <button disabled={!l.data.length} onClick={() => csv(l)}>
          <Download />
          CSV
        </button>
      </div>
      {recall && (
        <button
          className="jump"
          onClick={() => document.getElementById("num-x")?.focus()}
        >
          Back to controls ↑
        </button>
      )}
      {l.data.length >= 2 && <Compare l={l} />}
      <Plot l={l} a={a} b={b} />
      <div className="legend">
        <span>
          A ━ {l.A}
          {!a ? " · unavailable" : ""}
        </span>
        <span>
          B ┄ {l.B}
          {!b ? " · unavailable" : ""}
        </span>
      </div>
      {l.data.length > 0 && (
        <>
          <div className="row table-tools">
            <span className="small">
              {w.y} {w.unit} {recall ? " · select # to restore settings" : ""}
            </span>
            <button onClick={() => toggle(!errors)}>
              {errors ? "Readings" : "Residuals"}
            </button>
          </div>
          <div
            className="tableWrap"
            tabIndex={0}
            role="region"
            aria-label="Measurements"
          >
            <table role="table">
              <caption className="srOnly">
                {errors ? "Residuals" : "Readings"} · {w.y} {w.unit}
              </caption>
              <thead role="rowgroup">
                <tr role="row">
                  <th role="columnheader">#</th>
                  <th role="columnheader">x {w.x[1]}</th>
                  <th role="columnheader">z {w.z[1]}</th>
                  {errors ? (
                    <>
                      <th role="columnheader">A residual</th>
                      <th role="columnheader">B residual</th>
                    </>
                  ) : (
                    <>
                      <th role="columnheader">y</th>
                      <th role="columnheader">±σ</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody role="rowgroup">
                {l.data
                  .map((p, j) => (
                    <tr key={j} role="row">
                      <td role="cell">
                        {recall ? (
                          <button
                            className="reload"
                            aria-label={"Restore setting " + (j + 1)}
                            onClick={() => {
                              recall({ x: p.x, z: p.z });
                              document.getElementById("num-x")?.focus();
                            }}
                          >
                            #{j + 1}
                          </button>
                        ) : (
                          j + 1
                        )}
                      </td>
                      <td role="cell" data-key="x">
                        {p.x}
                      </td>
                      <td role="cell" data-key="z">
                        {p.z}
                      </td>
                      {errors ? (
                        <>
                          <td role="cell" data-key="A residual">
                            {a ? fmt(p.y - a.predict(p)) : "—"}
                          </td>
                          <td role="cell" data-key="B residual">
                            {b ? fmt(p.y - b.predict(p)) : "—"}
                          </td>
                        </>
                      ) : (
                        <>
                          <td role="cell" data-key="y">
                            {fmt(p.y)}
                          </td>
                          <td role="cell" data-key="±σ">
                            {fmt(p.sigma)}
                          </td>
                        </>
                      )}
                    </tr>
                  ))
                  .reverse()}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
function Report({
  l,
  again,
  back,
  advance,
}: {
  l: Lab;
  again: () => void;
  advance: () => void;
  back: () => void;
}) {
  const { rows, total, ai, actual, bot, skill, pts } = assess(l),
    w = worlds[l.i];
  return (
    <>
      <div className="row toolbar">
        <button onClick={back}>
          <ChevronLeft />
          Universes
        </button>
        <button className="secondary" onClick={() => report(l)}>
          <Download />
          Download report
        </button>
      </div>
      <div className="labTitle">
        <div>
          <div className="eyebrow">RESEARCH REPORT · {l.seed}</div>
          <h1 tabIndex={-1} id="report-heading">
            {w.title}
          </h1>
        </div>
        <strong className="score">
          {total}
          <small> / 100</small>
        </strong>
      </div>
      <div className="labGrid">
        <div className="stack">
          <div className="panel">
            <h2>
              <Target /> Blind predictions
            </h2>
            <p>
              Predictive index · You {skill}/100{" "}
              {l.duel && " · AI " + bot + "/100"}
            </p>
            {l.duel && (
              <h3>
                {skill === bot
                  ? "Tie"
                  : skill > bot
                    ? "You beat the AI"
                    : "AI wins this round"}{" "}
                · {ai.name}
              </h3>
            )}
            <div
              className="tableWrap compareWrap"
              tabIndex={0}
              role="region"
              aria-label="Blind comparison"
            >
              <table className="comparison">
                <caption>
                  {w.y} {w.unit}
                </caption>
                <thead>
                  <tr>
                    <th>x</th>
                    <th>z</th>
                    <th>Your range</th>
                    <th>Actual</th>
                    <th>Error</th>
                    <th>Covered?</th>
                    {l.duel && <th>AI</th>}
                  </tr>
                </thead>
                <tbody>
                  {pts.map((p, j) => (
                    <tr key={j}>
                      <td data-key="x">{p.x}</td>
                      <td data-key="z">{p.z}</td>
                      <td data-key="Prediction">
                        {fmt(+l.forecasts[j])} ± {fmt(+l.widths[j])}
                      </td>
                      <td data-key="Actual">{fmt(actual[j])}</td>
                      <td data-key="Error">
                        {fmt(+l.forecasts[j] - actual[j])}
                      </td>
                      <td data-key="Covered">
                        {Math.abs(+l.forecasts[j] - actual[j]) <= +l.widths[j]
                          ? "Yes"
                          : "No"}
                      </td>
                      {l.duel && <td data-key="AI">{fmt(ai.values[j])}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>
              Error is prediction minus truth. Case 3 tests extrapolation. This
              report is sealed. Change the seed for a fresh challenge.
            </p>
            {l.i < 9 && (
              <button className="primary" onClick={advance}>
                Next universe · {worlds[l.i + 1].title}
                <ArrowRight />
              </button>
            )}
            <button className="secondary" onClick={again}>
              <RotateCcw />
              New challenge
            </button>
          </div>
          <div className="panel">
            <h2>Assessment</h2>
            {(l.edition ?? 1) < 3 && (
              <small>Original investigation · legacy scoring</small>
            )}
            {rows.map(([a, b, c, d]) => (
              <section className="metric" key={a}>
                <div className="row">
                  <strong>{a}</strong>
                  <b>
                    {b} / {c}
                  </b>
                </div>
                <p>{d}</p>
              </section>
            ))}
            <p>
              Automated evidence only. Review the written reasoning separately.
            </p>
          </div>
        </div>
        <div className="stack">
          <Debrief l={l} />
          <Mission l={l} />
          <Data l={l} />
          <div className="panel">
            <h2>
              <NotebookPen /> Research record
            </h2>
            <Frozen l={l} />
            <p>
              Verdict · {l.conclusion} · revised model {revisedModel(l)}
            </p>
            <code>
              A · {fit(l.A, l.data, l.ca)?.formula ?? "Unavailable"}
              <br />B · {fit(l.B, l.data, l.cb)?.formula ?? "Unavailable"}
            </code>
            {[l.revision, l.intervalReason, l.notes].map((v, i) => (
              <p className="prose" key={i}>
                {v}
              </p>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
function IntervalPreview({ l, j }: { l: Lab; j: number }) {
  if (
    !l.forecasts[j] ||
    !l.widths[j] ||
    fieldError(l, "forecasts", j) ||
    fieldError(l, "widths", j)
  )
    return null;
  const center = +l.forecasts[j],
    width = +l.widths[j];
  const low = center - width,
    high = center + width;
  const outside = domain(l.i, low) || domain(l.i, high);
  return (
    <output
      className="intervalPreview"
      aria-label={"Interval for case " + (j + 1)}
    >
      80% interval · [{fmt(low)}, {fmt(high)}] {worlds[l.i].unit}
      {outside && (
        <small>
          One endpoint is outside the physical range. This is allowed. The full
          width counts in the score.
        </small>
      )}
    </output>
  );
}
function fieldError(l: Lab, k: "forecasts" | "widths", j: number) {
  const value = l[k][j];
  if (!value) return "";
  if (!valid(+value)) return "Use a finite magnitude below 10¹².";
  if (k === "widths") return +value <= 0 ? "Half-width must be positive." : "";
  const problem = domain(l.i, +value);
  return problem ? problem + " Revise the estimate." : "";
}
export function Laboratory({
  l,
  set,
  back,
  again,
  advance,
  brief,
}: {
  l: Lab;
  set: Update;
  back: () => void;
  again: () => void;
  advance: () => void;
  brief: () => void;
}) {
  const [confirm, ask] = useState(false);
  const tab = l.locked ? 2 : (l.tab ?? 0),
    choose = (tab: number) => {
      set({ tab });
      window.scrollTo(0, 0);
    },
    w = worlds[l.i],
    last = l.data.at(-1),
    t = l.trial;
  const destination = l.final
    ? "report-heading"
    : l.locked
      ? "reveal-heading"
      : tab === 2
        ? "predict-heading"
        : tab === 1
          ? t
            ? "frozen-heading"
            : "models-heading"
          : "controls-heading";
  const prior = useRef(destination);
  useEffect(() => {
    if (prior.current !== destination) {
      prior.current = destination;
      const element = document.getElementById(destination);
      element?.focus({ preventScroll: true });
      element?.scrollIntoView({ block: "start" });
    }
  }, [destination]);
  if (l.final)
    return <Report l={l} back={back} again={again} advance={advance} />;
  const tabs = ["Experiment", "Model test", "Predict"],
    left = l.budget - l.spent,
    cost = l.precision ? 2 : 1;
  const n = new Set(l.data.map((p) => p.x)).size,
    distinct = !l.data.some((p) => p.x === l.x);
  const reserve = t ? 0 : 1 + Math.max(0, 3 - n - Number(distinct));
  const can = cost + reserve <= left;
  const a = fit(l.A, l.data, l.ca),
    b = fit(l.B, l.data, l.cb),
    A = a?.predict(l) ?? NaN,
    B = b?.predict(l) ?? NaN;
  const v = t && verdict(l);
  const errors =
    n < 3
      ? "Measure at three distinct x values first."
      : !a || !b || !valid(A) || !valid(B) || !valid(a.se(l)) || !valid(b.se(l))
        ? "Choose two valid fits."
        : Math.abs(A - B) < 1e-9
          ? "Make the predictions differ at the test setting."
          : l.data.some((p) => p.x === l.x && p.z === l.z)
            ? "Select an unmeasured pair of settings."
            : left < cost
              ? "Switch to a standard reading."
              : l.claim.trim().length < 10 || l.plan.trim().length < 10
                ? "Write a hypothesis and test plan (at least 10 characters each)."
                : "";
  const ready =
    t &&
    l.conclusion &&
    l.revision.trim().length >= 10 &&
    !!l.revised &&
    !!(revisedModel(l) === "B" ? b : a);
  const pts = targets(l.i, l.seed);
  function next(j: number) {
    choose(j);
  }
  function record() {
    if (!errors && a && b)
      set(
        sample(l, {
          a: A,
          b: B,
          seA: a.se(l),
          seB: b.se(l),
          qualityA: quality(a, l.data),
          qualityB: quality(b, l.data),
          fa: a.formula,
          fb: b.formula,
          index: l.data.length,
          claim: l.claim,
          plan: l.plan,
          preferred: l.preferred,
        }),
      );
  }
  function fill(k: "A" | "B") {
    const f = k === "A" ? a : b;
    if (f)
      set({
        forecasts: pts.map((p) =>
          valid(f.predict(p)) ? fmt(f.predict(p)) : "",
        ),
      });
  }
  const allValid =
    l.forecasts.every((s) => s.trim() && valid(+s) && !domain(l.i, +s)) &&
    (l.intervalReason?.trim().length ?? 0) >= 10 &&
    l.widths.every((s) => valid(+s) && +s > 0);
  return (
    <>
      <div className="row toolbar">
        <button onClick={back}>
          <ChevronLeft /> Universes
        </button>
        <button onClick={brief}>
          Mission brief <Target />
        </button>
      </div>
      <div className="labTitle">
        <div>
          <div className="eyebrow">
            UNIVERSE {num(l.i)} · {levels[l.level]} · {l.seed}
          </div>
          <h1>{w.title}</h1>
        </div>
        <div className="credits">
          <strong>
            {left} / {l.budget} credits
          </strong>
          <progress
            aria-label="Credits remaining"
            value={left}
            max={l.budget}
          />
        </div>
      </div>
      <p className="mission">{w.question}</p>
      <div className="row lab-tabs">
        <div className="tabs">
          {tabs.map((s, j) => (
            <button
              key={j}
              disabled={l.locked && j !== 2}
              aria-pressed={j === tab}
              onClick={() => choose(j)}
            >
              {j + 1}. {s}
            </button>
          ))}
        </div>
        <button
          className="jump"
          onClick={() => document.getElementById("evidence")?.focus()}
        >
          Evidence ↓
        </button>
      </div>
      <div className="labGrid">
        <div className="stack">
          {tab === 0 && <Mission l={l} />}
          {tab !== 2 && (
            <div className="panel rig" id="controls">
              <div className="row">
                <h2 id="controls-heading" tabIndex={-1}>
                  <SlidersHorizontal /> Controls
                </h2>
                <span className="small">
                  {l.calAt === null ? "Gain error ≤ 6%" : "Gain corrected"}
                </span>
              </div>
              {tab === 0 && (
                <Suspense fallback={<p>Loading instrument…</p>}>
                  <Stage seed={l.seed} i={l.i} x={l.x} z={l.z} last={last} />
                </Suspense>
              )}
              <div className="pair">
                <Slider axis={w.x} k="x" l={l} set={set} />
                <Slider axis={w.z} k="z" l={l} set={set} />
              </div>
              <div className="row flex">
                <label className="check">
                  <input
                    type="checkbox"
                    checked={l.precision}
                    onChange={(e) => set({ precision: e.target.checked })}
                  />{" "}
                  Precision · σ ÷ 3
                </label>
                <button
                  disabled={
                    l.calAt !== null || left < (t ? 1 : 2 + Math.max(0, 3 - n))
                  }
                  onClick={() => set(calibrate(l))}
                >
                  <ScanLine />
                  {l.calAt === null ? "Calibrate · 1 credit" : "Calibrated"}
                </button>
              </div>
              {tab === 0 && (
                <>
                  <button
                    className="primary wide run"
                    disabled={!can}
                    onClick={() => set(sample(l))}
                  >
                    <FlaskConical />
                    Run experiment · {cost} credit{cost > 1 ? "s" : ""}
                  </button>
                  <div role="status">
                    {last && (
                      <div className="readout">
                        <span>
                          Last reading · #{l.data.length} · x {last.x} · z{" "}
                          {last.z}
                        </span>
                        <b>
                          {fmt(last.y)} ± {fmt(last.sigma)} {w.unit}
                        </b>
                      </div>
                    )}
                  </div>
                  <Repeat l={l} />
                  <DesignCheck l={l} />
                  <details className="small">
                    <summary>Instrument help</summary>
                    <p>
                      Type a value or use the sliders. Typed values snap to the
                      nearest available step. Each reading costs one credit, or
                      two for precision. Error bars show one nominal standard
                      deviation (σ) of random noise. Calibration costs one
                      credit and corrects a shared gain error on past and future
                      readings. It cannot change a frozen test.
                    </p>
                    <p>
                      Rotate the scene with a drag or the arrow keys. Use the
                      readings for calculations. An estimate can fall outside
                      physical bounds because of noise.
                    </p>
                  </details>
                  {!can && (
                    <p>
                      {t
                        ? "Insufficient credits. Continue to prediction or turn precision off."
                        : "Reserve credits for three distinct x values and the model test. Try a new x or turn precision off."}
                    </p>
                  )}
                  <p>
                    {n < 3
                      ? "Take readings at " +
                        (3 - n) +
                        " more distinct x settings. Keep z fixed to isolate one effect."
                      : t
                        ? "Add evidence or revisit your verdict."
                        : "Ready to compare two models. A fresh setting will test them."}
                  </p>
                  {l.level === 0 && <p className="tip">{w.hint}</p>}
                  <button className="secondary" onClick={() => next(1)}>
                    Model test <ArrowRight />
                  </button>
                </>
              )}
            </div>
          )}
          {tab === 1 && (
            <div className="panel">
              <h2 id="models-heading" tabIndex={-1}>
                Competing models
              </h2>
              <button
                className="jump"
                onClick={() => document.getElementById("num-x")?.focus()}
              >
                Adjust test controls ↑
              </button>
              <DesignCheck l={l} />
              <p>
                {t
                  ? "These revised fits include the test reading."
                  : "Fits use all readings."}{" "}
                Single-input models ignore z. Select Fit terms to estimate
                coefficients for your own variables, or Custom to test a fixed
                formula.
              </p>
              {t && <Frozen l={l} />}
              {l.conclusion === "Neither" && <Recovery l={l} />}
              <div className="pair">
                <FitControl l={l} set={set} k="A" />
                <FitControl l={l} set={set} k="B" />
              </div>
              <details>
                <summary>Fit and formula help</summary>
                <p>
                  Fit terms estimates up to five coefficients. Write y ~ 1, x,
                  z, x*z for an intercept and three terms. Try 1/y, log(y) or
                  y^2 on the left to transform the response. Use positive y for
                  the last two. Transformed errors are approximate. Weights use
                  the inverse variance in the chosen coordinates.
                </p>
                <p>
                  RMSE measures fit on your samples. Held-out MAE is the average
                  absolute prediction error when each x,z setting and all its
                  repeats are left out together. Lower is better. No result
                  means a refit failed or the formula is fixed.
                </p>
                <p>
                  SE estimates the uncertainty contributed by the fitted
                  coefficients assuming independent random errors. A good fit at
                  three settings alone can still extrapolate badly.
                </p>
                <p>
                  Linear and quadratic fits minimize squared residuals. Two
                  inputs includes x and z, interaction adds xz. Power and
                  exponential fit log y and need positive responses. Power also
                  needs positive x. The × z fits divide y by nonzero z before
                  fitting. Vary both controls independently for multi-input
                  fits.
                </p>
                <p>
                  Use x, z, pi, + − * / ^, parentheses and exp, log, sqrt, abs,
                  sin, cos, sinh or tanh. Type a standard minus sign. Example:
                  2*x^2 + z. RMSE is root mean square error in y units.
                  Residuals are observed minus predicted.
                </p>
              </details>
              {!t && a && b && <Contrast a={a} b={b} l={l} />}
              {!t ? (
                <>
                  <label>
                    Preferred model
                    <select
                      value={l.preferred}
                      onChange={(e) => set({ preferred: e.target.value })}
                    >
                      <option>A</option>
                      <option>B</option>
                    </select>
                  </label>
                  <label>
                    Hypothesis
                    <textarea
                      value={l.claim}
                      placeholder="What mechanism do you propose, and why?"
                      onChange={(e) => set({ claim: e.target.value })}
                    />
                  </label>
                  <label>
                    Test plan
                    <textarea
                      value={l.plan}
                      placeholder="Why this setting? What would refute your choice?"
                      onChange={(e) => set({ plan: e.target.value })}
                    />
                  </label>
                  <p role="status">
                    {errors ||
                      "The two predictions above will be frozen before measurement."}
                  </p>
                  <button
                    disabled={!!errors}
                    className="primary wide"
                    onClick={record}
                  >
                    Test models · {cost} credit{cost > 1 ? "s" : ""}
                  </button>
                </>
              ) : (
                v && (
                  <>
                    <p>
                      Compare each frozen miss with 2σ. Inside the band means
                      this test cannot rule that model out. A larger miss
                      challenges it. Consider both models independently.
                    </p>
                    <label>
                      Evidence favors
                      <select
                        value={l.conclusion}
                        onChange={(e) => set({ conclusion: e.target.value })}
                      >
                        <option value="">Select a verdict</option>
                        {[
                          "Favor A",
                          "Favor B",
                          "Both plausible",
                          "Neither",
                        ].map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Revised model
                      <select
                        value={l.revised ?? ""}
                        onChange={(e) =>
                          set({ revised: e.target.value as "A" | "B" })
                        }
                      >
                        <option value="" disabled>
                          Choose your revised fit
                        </option>
                        <option>A</option>
                        <option>B</option>
                      </select>
                    </label>
                    <label>
                      Revised theory
                      <textarea
                        value={l.revision}
                        placeholder="What changed? Cite a residual and an alternative explanation."
                        onChange={(e) => set({ revision: e.target.value })}
                      />
                    </label>
                    <p>
                      The revised fit is graded independently of your verdict.
                      Explain your revision in at least 10 characters. You can
                      still take more measurements before revealing the blind
                      cases.
                    </p>
                    {l.revised && !(l.revised === "A" ? a : b) && (
                      <p className="warning">
                        Your revised fit is unavailable. Change it above or take
                        additional readings.
                      </p>
                    )}
                    <button
                      disabled={!ready}
                      className="primary"
                      onClick={() => next(2)}
                    >
                      Blind prediction <ArrowRight />
                    </button>
                  </>
                )
              )}
            </div>
          )}
          {tab === 2 && (
            <div className="panel">
              <h2
                id={l.locked ? "reveal-heading" : "predict-heading"}
                tabIndex={-1}
              >
                <Target /> {l.locked ? "Cases revealed" : "Blind prediction"}
              </h2>
              {ready && !l.locked ? (
                <>
                  <p>
                    Revealing the three cases freezes your readings, revised
                    model {revisedModel(l)} and verdict. You have {left} credits
                    left. You can still write notes and edit your predictions
                    afterward.
                  </p>
                  <Mission l={l} />
                  <DesignCheck l={l} />
                  <button
                    className="primary"
                    onClick={() => set({ locked: true, tab: 2 })}
                  >
                    Freeze models and reveal cases <ArrowRight />
                  </button>
                  <button className="secondary" onClick={() => choose(1)}>
                    Review models
                  </button>
                </>
              ) : !ready ? (
                <>
                  <p>
                    Complete the model test, choose a verdict and revised fit,
                    then explain your revision first.
                  </p>
                  <button className="secondary" onClick={() => next(1)}>
                    Model test
                  </button>
                </>
              ) : (
                <>
                  <p>
                    Predict true {w.y.toLowerCase()} {w.unit} and enter a
                    positive half-width for each 80% interval. The last case
                    goes beyond the instrument range. Model buttons replace your
                    estimates. Model {revisedModel(l)} is your frozen revision.
                    Explain any departures from its forecasts.
                  </p>
                  <details>
                    <summary>How wide should an interval be?</summary>
                    <p>
                      Choose bounds that would cover the true value about four
                      times in five across similar problems. A normal estimate
                      might start at ±1.28 times the standard error, then widen
                      for bias, poor fit and extrapolation. The target is a true
                      response, so do not add noise from a future measurement.
                    </p>
                  </details>
                  <details>
                    <summary>Frozen revision and original test</summary>
                    <p>
                      Revised {l.revised} ·{" "}
                      {(l.revised === "A" ? a : b)?.formula}
                    </p>
                    <p>{l.revision}</p>
                    <Frozen l={l} />
                  </details>
                  <p className="small">
                    The held-out settings cannot be measured.
                  </p>
                  <div className="actions">
                    {(["A", "B"] as const).map((k) => (
                      <button
                        className="secondary"
                        key={k}
                        disabled={!(k === "A" ? a : b)}
                        onClick={() => fill(k)}
                      >
                        Use model {k}
                      </button>
                    ))}
                  </div>
                  {pts.map((p, j) => (
                    <div
                      role="group"
                      aria-label={
                        "Case " +
                        (j + 1) +
                        ", x " +
                        p.x +
                        " " +
                        w.x[1] +
                        ", z " +
                        p.z +
                        " " +
                        w.z[1]
                      }
                      key={j}
                      className="case"
                    >
                      <strong>
                        {j + 1}. x = {p.x} {w.x[1]} · z = {p.z} {w.z[1]}
                      </strong>
                      <p className="small">
                        A {a ? fmt(a.predict(p)) : "—"} · B{" "}
                        {b ? fmt(b.predict(p)) : "—"} ·{" "}
                        {j === 2 ? "extrapolation" : "inside instrument range"}
                      </p>
                      <p className="small">
                        Revised fit SE ·{" "}
                        {(l.revised === "A" ? a : b)?.parameters
                          ? fmt((l.revised === "A" ? a : b)!.se(p))
                          : "fixed formula"}
                      </p>
                      <div className="pair">
                        {(["forecasts", "widths"] as const).map((k) => (
                          <label key={k}>
                            {k === "widths" ? "± Half-width" : "Prediction"}
                            <input
                              type="number"
                              step="any"
                              required
                              aria-label={
                                (k === "widths"
                                  ? "± Half-width"
                                  : "Prediction") +
                                " · case " +
                                (j + 1) +
                                " · " +
                                w.y +
                                " " +
                                w.unit
                              }
                              aria-invalid={!!fieldError(l, k, j)}
                              aria-describedby={
                                fieldError(l, k, j) ? k + j : undefined
                              }
                              value={l[k][j]}
                              onChange={(e) =>
                                set({
                                  [k]: l[k].map((s, n) =>
                                    n === j ? e.target.value : s,
                                  ),
                                })
                              }
                            />
                          </label>
                        ))}
                      </div>
                      <IntervalPreview l={l} j={j} />
                      {(["forecasts", "widths"] as const).map(
                        (k) =>
                          fieldError(l, k, j) && (
                            <p
                              role="alert"
                              id={k + j}
                              key={k}
                              className="warning"
                            >
                              {fieldError(l, k, j)}
                            </p>
                          ),
                      )}
                    </div>
                  ))}
                  <label>
                    Interval reasoning
                    <textarea
                      value={l.intervalReason ?? ""}
                      placeholder="Which case is least certain? Use a residual or a model difference."
                      onChange={(e) => set({ intervalReason: e.target.value })}
                    />
                  </label>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={l.duel}
                      onChange={(e) => set({ duel: e.target.checked })}
                    />
                    <Bot /> Challenge the AI
                  </label>
                  <p>
                    The AI selects a regression by holding out whole settings
                    from your evidence. Lowest blind errors win. Submission
                    seals this seed’s report.
                  </p>
                  {!allValid && (
                    <p role="status">
                      Enter three physical predictions, three positive widths
                      and at least 10 characters explaining your intervals.
                    </p>
                  )}
                  <button
                    className="primary wide"
                    disabled={!allValid}
                    onClick={() => {
                      ask(true);
                    }}
                  >
                    <CheckCircle2 />
                    Submit predictions
                  </button>
                  {confirm && (
                    <Modal title="Submit this report?" close={() => ask(false)}>
                      <p>
                        This permanently seals this seed’s predictions and field
                        notes on this device. Check each interval before
                        submitting.
                      </p>
                      {pts.map((_, j) => (
                        <strong key={j}>
                          Case {j + 1} · {l.forecasts[j]} ± {l.widths[j]}
                        </strong>
                      ))}
                      <button
                        className="primary"
                        onClick={() => {
                          set({ final: true });
                          window.scrollTo(0, 0);
                        }}
                      >
                        Seal report
                      </button>
                      <button className="secondary" onClick={() => ask(false)}>
                        Keep editing
                      </button>
                    </Modal>
                  )}
                </>
              )}
            </div>
          )}
        </div>
        <div className="stack">
          <Data l={l} recall={tab !== 2 ? set : undefined} />
          <div className="panel">
            <h2>
              <NotebookPen /> Field notes
            </h2>
            <textarea
              aria-label="Field notes"
              placeholder="Record patterns, doubts and experiments to try…"
              value={l.notes}
              onChange={(e) => set({ notes: e.target.value })}
            />
            <small>
              Local notebook · export your report before clearing site data
            </small>
            <Rubric l={l} />
          </div>
        </div>
      </div>
    </>
  );
}
