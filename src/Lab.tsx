import { lazy, Suspense, useState } from "react";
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
  assess,
} from "./analysis.ts";
import { worlds, fmt, targets, type Axis } from "./physics.ts";
import { num, levels } from "./home.tsx";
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
        "sigma",
        "precision",
        "gain_corrected",
      ],
      ...l.data.map((p) => [
        p.x,
        p.z,
        p.y,
        p.sigma,
        p.precision,
        l.calAt !== null,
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
    "Errors in sigma   " + fmt(v.da) + " and " + fmt(v.db),
    "Verdict   " + l.conclusion,
    l.revision,
    "Final A   " + fit(l.A, l.data, l.ca)?.formula,
    "Final B   " + fit(l.B, l.data, l.cb)?.formula,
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
  return (
    <label className="slider">
      <span className="row">
        <span>
          {a} <small>({k})</small>
        </span>
        <b>
          {l[k]} {u}
        </b>
      </span>
      <input
        aria-label={a}
        type="range"
        value={l[k]}
        min={min}
        max={max}
        step={step}
        onChange={(e) => set({ [k]: +e.target.value })}
      />
      <span className="row small">
        <span>{min}</span>
        <span>{max}</span>
      </span>
    </label>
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
        <select value={name} onChange={(e) => set({ [k]: e.target.value })}>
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
      {f ? (
        <>
          <code>y = {f.formula}</code>
          <p>
            RMSE {fmt(f.rmse)} · at controls{" "}
            <strong>{fmt(f.predict(l))}</strong>
          </p>
        </>
      ) : (
        <p>
          Fit unavailable. Check input domain, formula and independent settings.
        </p>
      )}
    </div>
  );
}
function Data({ l }: { l: Lab }) {
  const w = worlds[l.i],
    a = fit(l.A, l.data, l.ca),
    b = fit(l.B, l.data, l.cb);
  return (
    <div className="panel data">
      <div className="row">
        <h2>
          <Activity /> Evidence
        </h2>
        <button disabled={!l.data.length} onClick={() => csv(l)}>
          <Download />
          CSV
        </button>
      </div>
      <Plot l={l} a={a} b={b} />
      <div className="legend">
        <span>A ━ {l.A}</span>
        <span>B ┄ {l.B}</span>
      </div>
      {l.data.length > 0 && (
        <div
          className="tableWrap"
          tabIndex={0}
          role="region"
          aria-label="Measurements"
        >
          <table>
            <caption>
              Readings · {w.y} {w.unit}
            </caption>
            <thead>
              <tr>
                <th>#</th>
                <th>x {w.x[1]}</th>
                <th>z {w.z[1]}</th>
                <th>y</th>
                <th>±σ</th>
                <th>A residual</th>
                <th>B residual</th>
              </tr>
            </thead>
            <tbody>
              {l.data
                .map((p, j) => (
                  <tr key={j}>
                    <td>{j + 1}</td>
                    <td>{p.x}</td>
                    <td>{p.z}</td>
                    <td>{fmt(p.y)}</td>
                    <td>{fmt(p.sigma)}</td>
                    <td>{a ? fmt(p.y - a.predict(p)) : "—"}</td>
                    <td>{b ? fmt(p.y - b.predict(p)) : "—"}</td>
                  </tr>
                ))
                .reverse()}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
function Report({
  l,
  again,
  back,
}: {
  l: Lab;
  again: () => void;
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
          <h1>{w.title}</h1>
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
              className="tableWrap"
              tabIndex={0}
              role="region"
              aria-label="Blind comparison"
            >
              <table>
                <caption>
                  {w.y} {w.unit}
                </caption>
                <thead>
                  <tr>
                    <th>x</th>
                    <th>z</th>
                    <th>Your range</th>
                    <th>Actual</th>
                    {l.duel && <th>AI</th>}
                  </tr>
                </thead>
                <tbody>
                  {pts.map((p, j) => (
                    <tr key={j}>
                      <td>{p.x}</td>
                      <td>{p.z}</td>
                      <td>
                        {fmt(+l.forecasts[j])} ± {fmt(+l.widths[j])}
                      </td>
                      <td>{fmt(actual[j])}</td>
                      {l.duel && <td>{fmt(ai.values[j])}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>
              Case 3 tests extrapolation. This report is sealed. Change the seed
              for a fresh challenge.
            </p>
            <button className="primary" onClick={again}>
              <RotateCcw />
              New challenge
            </button>
          </div>
          <div className="panel">
            <h2>Assessment</h2>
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
          <Data l={l} />
          <div className="panel">
            <h2>
              <NotebookPen /> Research record
            </h2>
            {[l.claim, l.plan, l.conclusion, l.revision, l.notes].map(
              (v, i) => (
                <p className="prose" key={i}>
                  {v}
                </p>
              ),
            )}
          </div>
        </div>
      </div>
    </>
  );
}
export function Laboratory({
  l,
  set,
  back,
  again,
  brief,
}: {
  l: Lab;
  set: Update;
  back: () => void;
  again: () => void;
  brief: () => void;
}) {
  const [tab, choose] = useState(0),
    w = worlds[l.i],
    last = l.data.at(-1),
    t = l.trial;
  if (l.final) return <Report l={l} back={back} again={again} />;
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
      : !a || !b || !valid(A) || !valid(B)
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
    !!(l.conclusion === "Favor B" ? b : a);
  const pts = targets(l.i, l.seed);
  function next(j: number) {
    choose(j);
    window.scrollTo(0, 0);
  }
  function record() {
    if (!errors && a && b)
      set(
        sample(l, {
          a: A,
          b: B,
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
    l.forecasts.every((s) => s.trim() && valid(+s)) &&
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
      <div className="tabs">
        {tabs.map((s, j) => (
          <button key={j} aria-pressed={j === tab} onClick={() => choose(j)}>
            {j + 1}. {s}
          </button>
        ))}
      </div>
      <div className="labGrid">
        <div className="stack">
          {tab !== 2 && (
            <div className="panel rig">
              <div className="row">
                <h2>
                  <SlidersHorizontal /> Controls
                </h2>
                <span className="small">
                  {l.calAt === null ? "Gain error ≤ 6%" : "Gain corrected"}
                </span>
              </div>
              {tab === 0 && (
                <Suspense fallback={<p>Loading instrument…</p>}>
                  <Stage i={l.i} x={l.x} z={l.z} last={last} />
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
                    className="primary wide"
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
                          #{l.data.length} · x {last.x} · z {last.z}
                        </span>
                        <b>
                          {fmt(last.y)} ± {fmt(last.sigma)} {w.unit}
                        </b>
                      </div>
                    )}
                  </div>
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
              <h2>Competing models</h2>
              <p>
                Fits use all readings. Single-input models ignore z. Select
                Custom to write a formula.
              </p>
              <div className="pair">
                <FitControl l={l} set={set} k="A" />
                <FitControl l={l} set={set} k="B" />
              </div>
              <details>
                <summary>Fit and formula help</summary>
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
                    <div role="status" className="tip">
                      <strong>Frozen test · reading {t.index + 1}</strong>
                      <p>
                        A predicted {fmt(t.a)} · missed by {fmt(v.da)}σ<br />B
                        predicted {fmt(t.b)} · missed by {fmt(v.db)}σ<br />
                        Observed {fmt(t.observed!.y)} ± {fmt(t.observed!.sigma)}
                      </p>
                    </div>
                    <p>
                      Using ±2σ of instrument noise, decide which original
                      forecasts survived. This screen ignores model uncertainty.
                      The fits above now include the test point. Revise them as
                      needed.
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
                      Revised theory
                      <textarea
                        value={l.revision}
                        placeholder="What changed? Cite a residual and an alternative explanation."
                        onChange={(e) => set({ revision: e.target.value })}
                      />
                    </label>
                    <p>
                      Use {l.conclusion === "Favor B" ? "B" : "A"} above for
                      your revised fit. Write at least 10 characters to explain
                      your revision.
                    </p>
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
              <h2>
                <Target /> Blind prediction
              </h2>
              {!ready ? (
                <>
                  <p>
                    Complete the model test, select a verdict and explain your
                    revision first.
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
                    estimates.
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
                    <div key={j} className="case">
                      <strong>
                        {j + 1}. x = {p.x} {w.x[1]} · z = {p.z} {w.z[1]}
                      </strong>
                      <div className="pair">
                        {(["forecasts", "widths"] as const).map((k) => (
                          <label key={k}>
                            {k === "widths" ? "± Half-width" : "Prediction"}
                            <input
                              type="number"
                              step="any"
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
                    </div>
                  ))}
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={l.duel}
                      onChange={(e) => set({ duel: e.target.checked })}
                    />
                    <Bot /> Challenge the AI
                  </label>
                  <p>
                    The AI selects a regression by leave-one-out error on your
                    evidence. Lowest blind errors win. Submission seals this
                    seed’s report.
                  </p>
                  <button
                    className="primary wide"
                    disabled={!allValid}
                    onClick={() => {
                      set({ final: true });
                      window.scrollTo(0, 0);
                    }}
                  >
                    <CheckCircle2 />
                    Submit predictions
                  </button>
                </>
              )}
            </div>
          )}
        </div>
        <div className="stack">
          <Data l={l} />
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
            <small>Saved locally with this investigation</small>
          </div>
        </div>
      </div>
    </>
  );
}
