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
import { FlightResult } from "./FlightResult.tsx";
import { chime, eventFor, insight } from "./discovery.ts";
import { puzzles, type Round } from "./puzzles.ts";
import { CaseHelp, RangeCheck, WidthCheck } from "./ForecastHelp.tsx";
import { FirstSteps, VerdictHelp } from "./Guidance.tsx";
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
  strategies,
  strategy,
  type Strategy,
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
    ...(l.duel
      ? [
          "Opponent · " + strategy(l) + " · " + strategies[strategy(l)],
          ...s.ai.ranking.map(
            (item) =>
              item.name +
              " · selection loss " +
              fmt(item.loss) +
              " · held-out MAE " +
              fmt(item.mae),
          ),
        ]
      : []),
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
      <div className="meterHead" aria-hidden="true">
        <i
          style={{
            transform:
              "rotate(" + (-130 + (260 * (l[k] - min)) / (max - min)) + "deg)",
          }}
        />
      </div>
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
type Discovery = {
  rank: string;
  sound: boolean;
  previous?: number;
  round?: Round;
  play: () => void;
  later: () => void;
};
function Duel({ l, set }: { l: Lab; set: Update }) {
  return (
    <>
      <label className="check">
        <input
          type="checkbox"
          checked={l.duel}
          onChange={(e) => set({ duel: e.target.checked })}
        />
        <Bot /> Challenge the AI
      </label>
      {l.duel && (
        <section className="rival">
          <label>
            AI opponent
            <select
              value={strategy(l)}
              onChange={(e) => set({ strategy: e.target.value as Strategy })}
            >
              {Object.keys(strategies).map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <p>
            {strategies[strategy(l)]} Each rival tests fits by leaving out one
            measured setting at a time. The higher predictive index wins. This
            optional comparison leaves your grade unchanged.
          </p>
        </section>
      )}
    </>
  );
}
function Report({
  discovery,
  l,
  again,
  back,
  advance,
}: {
  discovery: Discovery;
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
      <FlightResult
        key={l.seed + l.i}
        lab={l}
        skill={skill}
        actual={actual}
        sound={discovery.sound}
      />
      <div className="afterReport">
        <Debrief l={l} />
        <section className="panel puzzleOffer">
          <div className="eyebrow">Optional puzzle · {puzzles[l.i][0]}</div>
          <p>
            {insight(l)} <strong>{puzzles[l.i][1]}</strong>
          </p>
          <div className="actions">
            <button className="primary" onClick={discovery.play}>
              {discovery.round ? "Open puzzle" : "Try puzzle"}
              <ArrowRight />
            </button>
            {!discovery.round ? (
              <button className="secondary" onClick={discovery.later}>
                Save for later
              </button>
            ) : (
              <small role="status">Saved in Progress</small>
            )}
            <button onClick={back}>Finish</button>
          </div>
          <small>
            Up to three tries · Your sealed report and grade stay the same.
          </small>
        </section>
      </div>
      <div className="labGrid">
        <div className="stack">
          <div className="panel">
            <div className="eyebrow">Your rank · {discovery.rank}</div>
            <h2>
              <Target /> Blind predictions
            </h2>
            <p>
              Predictive index · You {skill}/100{" "}
              {l.duel && " · AI " + bot + "/100"}
            </p>
            {discovery.previous !== undefined && (
              <p className="signalText">
                {skill > discovery.previous
                  ? "Personal best for this universe!"
                  : "Best on other seeds · " + discovery.previous + "/100"}{" "}
                Scores across seeds and difficulty levels are approximate
                comparisons.
              </p>
            )}
            {l.duel && (
              <>
                <h3>
                  {skill === bot
                    ? "Tie"
                    : skill > bot
                      ? "You beat the AI"
                      : "AI wins this round"}{" "}
                  · {strategy(l)} · {ai.name}
                </h3>
                <details className="lesson">
                  <summary>How did the AI choose?</summary>
                  <p>
                    {strategies[strategy(l)]} It checked the same measurements,
                    kept fits that gave usable values in all three cases and
                    ranked them by the smallest selection loss. The true case
                    values are used only for scoring.
                  </p>
                  {ai.ranking.length ? (
                    <>
                      <p>
                        Each loss uses this rival’s own scale. MAE is the
                        average absolute error on omitted settings. Repeats are
                        held out together in current labs.
                      </p>
                      <ol>
                        {ai.ranking.map((v) => (
                          <li key={v.name}>
                            {v.name} · loss {fmt(v.loss)} · MAE {fmt(v.mae)}
                          </li>
                        ))}
                      </ol>
                    </>
                  ) : (
                    <p>
                      No eligible fit remained. The AI used the sample mean,
                      limited to the physical range.
                    </p>
                  )}
                  {skill === bot && (
                    <p>
                      Equal rounded scores can hide different errors. Compare
                      each case in the table.
                    </p>
                  )}
                </details>
              </>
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
              Error is your prediction minus the true value. Case 3 goes beyond
              the measured range. This report is sealed. Use Download report to
              save a copy and share it as instructed. Nothing is sent
              automatically.
            </p>
            {l.i < 9 && (
              <button className="primary" onClick={advance}>
                Next universe · {worlds[l.i + 1].title}
                <ArrowRight />
              </button>
            )}
            <button className="secondary" onClick={again}>
              <RotateCcw />
              New lab with a fresh seed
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
import { FilmLink } from "./Campaign.tsx";
export function Laboratory({
  suspended,
  watch,
  discovery,
  l,
  set,
  back,
  again,
  advance,
  brief,
}: {
  suspended: boolean;
  watch: (n: number) => void;
  discovery: Discovery;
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
    return (
      <Report
        discovery={discovery}
        l={l}
        back={back}
        again={again}
        advance={advance}
      />
    );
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
  const reused = l.data.some((p) => p.x === l.x && p.z === l.z);
  const errors =
    n < 3
      ? "Return to Experiment. Measure " +
        (3 - n) +
        " more distinct x " +
        (n === 2 ? "value." : "values.")
      : !a || !b
        ? "Both models need a fit. Check the messages under A and B or collect more data."
        : reused
          ? "You already measured this pair. Change x or z in Controls above. Leave the new pair unmeasured."
          : !valid(A) || !valid(B) || !valid(a.se(l)) || !valid(b.se(l))
            ? "A forecast is undefined at this pair. Adjust the controls or change the model."
            : Math.abs(A - B) < 1e-9
              ? "The forecasts agree here. Move the controls or choose different models so their predictions differ."
              : left < cost
                ? "Turn off Precision to use your last credit for a standard test."
                : l.claim.trim().length < 10
                  ? "Write a hypothesis of at least 10 characters. Explain which pattern supports your choice."
                  : l.plan.trim().length < 10
                    ? "Write a test plan of at least 10 characters. Say what result would challenge your choice."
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
    if (!errors && a && b) {
      chime(discovery.sound);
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
  const missing = pts.findIndex(
    (_, j) =>
      !l.forecasts[j].trim() ||
      fieldError(l, "forecasts", j) ||
      !l.widths[j].trim() ||
      fieldError(l, "widths", j),
  );
  const predictionHelp =
    missing >= 0
      ? "Case " +
        (missing + 1) +
        " needs " +
        (!l.forecasts[missing].trim() || fieldError(l, "forecasts", missing)
          ? "a valid prediction."
          : "a positive half-width.")
      : (l.intervalReason?.trim().length ?? 0) < 10
        ? "Explain your intervals in at least 10 characters. Say which case you trust least and why."
        : "";
  const allValid = !predictionHelp;
  return (
    <>
      <div className="row toolbar">
        <button onClick={back}>
          <ChevronLeft /> Universes
        </button>
        <div className="flightTools">
          <FilmLink episode={l.i + 1} play={watch} />
          <button onClick={brief}>
            Mission brief <Target />
          </button>
        </div>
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
      <div className="labGrid flightGrid" data-world={l.i + 1}>
        <div className="stack">
          {tab === 0 && <Mission l={l} />}
          {tab !== 2 && (
            <div className="panel rig" id="controls">
              <div className="row">
                <h2 id="controls-heading" tabIndex={-1}>
                  <SlidersHorizontal /> Controls
                </h2>
                <span className="small">
                  {l.calAt === null
                    ? "Scale error up to 6%"
                    : "Scale corrected"}
                </span>
              </div>
              {tab === 0 && !t && <FirstSteps l={l} count={n} set={set} />}
              {tab === 1 && !t && (
                <p className="guideLine">
                  Choose a pair you have never measured. Moving the controls is
                  free. Compare the forecasts below before spending a credit.
                </p>
              )}
              {tab === 0 && (
                <Suspense fallback={<p>Loading instrument…</p>}>
                  <Stage
                    suspended={suspended}
                    reading={l.data.length}
                    seed={l.seed}
                    i={l.i}
                    x={l.x}
                    z={l.z}
                    last={last}
                  />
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
                    onClick={() => {
                      const newer = sample(l);
                      chime(
                        discovery.sound,
                        eventFor(newer) ||
                          (!investigate(l.i, l.data).evidence &&
                            investigate(l.i, newer.data).evidence)
                          ? "discovery"
                          : "scan",
                      );
                      set(newer);
                    }}
                  >
                    <FlaskConical />
                    Run experiment · {cost} credit{cost > 1 ? "s" : ""}
                  </button>
                  <div role="status">
                    {eventFor(l) && (
                      <p className="signalText" key={l.data.length}>
                        {eventFor(l)}
                      </p>
                    )}
                    {last && (
                      <div className="readout">
                        <span>
                          Last reading · #{l.data.length} · x {last.x} · z{" "}
                          {last.z}
                        </span>
                        <b>
                          {w.y} (y) · {fmt(last.y)} ± {fmt(last.sigma)} {w.unit}
                        </b>
                      </div>
                    )}
                  </div>
                  {last && l.data.length === 1 && (
                    <p className="small">
                      The number after ± is one standard deviation (σ) of random
                      noise. Look in Evidence for your graph and readings.
                    </p>
                  )}
                  <Repeat l={l} />
                  <DesignCheck l={l} />
                  <details className="small">
                    <summary>Instrument help</summary>
                    <p>
                      Type a value or use the sliders. Typed values snap to the
                      nearest available step. Each reading costs one credit, or
                      two for precision. Error bars show one nominal standard
                      deviation (σ) of random noise. Calibration costs one
                      credit and corrects the same scale error on past and
                      future readings. It cannot change a frozen test.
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
                        ? "No budget for this reading. Check the cost or return to Model test to finish your revision."
                        : "Reserve credits for three distinct x values and the model test. Try a new x or turn precision off."}
                    </p>
                  )}
                  {t && (
                    <p>
                      The original test is saved. Go back to Model test to
                      review the result and revise your model.
                    </p>
                  )}
                  {!t && n === 3 && left > 1 && (
                    <p className="guideLine">
                      You can test now. For a stronger check, measure a fourth x
                      at the same z. A quadratic curve can pass through three
                      points exactly and miss the next one. Save a different
                      pair for the model test.
                    </p>
                  )}
                  {l.level === 0 && !t && n >= 3 && (
                    <p className="tip">{w.hint}</p>
                  )}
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
              {!t ? (
                <>
                  <p>
                    Pick two explanations for the pattern in Evidence. Each
                    model estimates {w.y.toLowerCase()} (y) from your readings.
                    Your controls are set to{" "}
                    <strong>
                      x = {l.x} {w.x[1]}, z = {l.z} {w.z[1]}
                    </strong>
                    .{" "}
                    {n >= 3 &&
                      (reused
                        ? "You already measured this pair. Change one control before testing."
                        : "Compare the two forecasts at this pair before testing.")}
                  </p>
                  {n < 3 ? (
                    <button className="secondary" onClick={() => choose(0)}>
                      Return to Experiment
                    </button>
                  ) : (
                    <button
                      className="guideLink"
                      onClick={() => document.getElementById("num-x")?.focus()}
                    >
                      Adjust test controls ↑
                    </button>
                  )}
                </>
              ) : (
                <p>
                  The original test is saved. The fits below now include the new
                  reading.
                </p>
              )}
              {t && (
                <>
                  <Frozen l={l} />
                  {Math.max(verdict(l).da, verdict(l).db) > 2 && (
                    <p className="signalText">
                      Forecast challenged · At least one miss exceeds 2σ. Check
                      both before you choose a verdict.
                    </p>
                  )}
                  <VerdictHelp />
                  <label>
                    Evidence favors
                    <select
                      value={l.conclusion}
                      onChange={(e) => set({ conclusion: e.target.value })}
                    >
                      <option value="">Select a verdict</option>
                      {["Favor A", "Favor B", "Both plausible", "Neither"].map(
                        (s) => (
                          <option key={s}>{s}</option>
                        ),
                      )}
                    </select>
                  </label>
                  <p>
                    Now choose a model for prediction. Keep a fit you trust or
                    edit A or B below, then select the revised model. Your
                    verdict still refers to the original forecasts.
                  </p>
                </>
              )}
              {l.conclusion === "Neither" && <Recovery l={l} />}
              {t && (
                <details className="lesson">
                  <summary>How can I improve a fit?</summary>
                  <p>
                    Use one menu to try other model families. Look for a low
                    held-out MAE and no failed practice checks. MAE is the
                    average absolute error when each measured setting is left
                    out in turn. A dash means the comparison is unavailable.
                  </p>
                  <p>
                    Practice checks use the two ends of each control and an
                    extra x 10% of the range beyond the maximum. They check
                    physical bounds only. Use your own evidence to judge the
                    shape of the curve.
                  </p>
                  {left >= 1 && (
                    <button className="guideLink" onClick={() => choose(0)}>
                      Return for more readings
                    </button>
                  )}
                </details>
              )}
              {!t && (
                <details className="lesson">
                  <summary>How do I pick two models?</summary>
                  <p>
                    Start with the graph. Linear fits a straight line. Quadratic
                    allows a bend. Both ignore z. If changing z matters, vary it
                    at a fixed x and try a model that uses both inputs.
                  </p>
                  <p>
                    Look for small errors on settings left out of the fit
                    (held-out MAE). A close fit to just three points can be
                    misleading. Choose a new setting where the models disagree
                    by more than the typical noise.
                  </p>
                  <p>
                    Select Fit terms to estimate coefficients for your own
                    expression or Custom to enter a formula with fixed
                    coefficients.
                  </p>
                </details>
              )}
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
                  <details className="lesson">
                    <summary>What should I write?</summary>
                    <p>
                      Hypothesis · “I favor model ___ because when I changed ___
                      and held ___ fixed, reading #___ showed ___.”
                    </p>
                    <p>
                      Test plan · “At my new settings A predicts ___ and B
                      predicts ___. A result near ___ would challenge my choice
                      because ___.”
                    </p>
                    <p>
                      Use your own readings and reasoning. Write at least 10
                      characters in each box.
                    </p>
                  </details>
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
                  <p role="status" id="test-guidance" className="guideLine">
                    {errors ||
                      "Ready. Press Test models to save both forecasts and take one new reading. You can run this test once and revise the fits afterward."}
                  </p>
                  <button
                    aria-describedby="test-guidance"
                    disabled={!!errors}
                    className="primary wide"
                    onClick={record}
                  >
                    Test models · {cost} credit{cost > 1 ? "s" : ""}
                  </button>
                </>
              ) : (
                <>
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
                    Cite a miss or residual and explain what you kept or
                    changed. If both models failed, describe an alternative. You
                    can return to Experiment for more readings before revealing
                    the cases.
                  </p>
                  {l.revised && !(l.revised === "A" ? a : b) && (
                    <p className="warning">
                      Your revised fit is unavailable. Change it above or take
                      additional readings.
                    </p>
                  )}
                  {!ready && (
                    <p role="status" id="revision-guide" className="guideLine">
                      {!l.conclusion
                        ? "Choose a verdict under Evidence favors."
                        : !l.revised
                          ? "Select A or B under Revised model."
                          : l.revision.trim().length < 10
                            ? "Write at least 10 characters under Revised theory."
                            : "Choose a revised model that fits your data."}
                    </p>
                  )}
                  <button
                    aria-describedby={ready ? undefined : "revision-guide"}
                    disabled={!ready}
                    className="primary"
                    onClick={() => next(2)}
                  >
                    Blind prediction <ArrowRight />
                  </button>
                </>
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
                    You have {left} credits left. Revealing the three cases ends
                    the experiment and locks your data, verdict and revised
                    model {revisedModel(l)}. Any unused credits stay unspent.
                    You can still edit predictions, intervals and notes until
                    you seal the report.
                  </p>
                  <Duel l={l} set={set} />
                  <RangeCheck
                    l={l}
                    f={(l.revised === "A" ? a : b)!}
                    review={() => choose(1)}
                    experiment={() => choose(0)}
                  />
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
                    {n < 3
                      ? "Start in Experiment. Take readings at three different x values, then test two models."
                      : !t
                        ? "Use Model test to compare two models at an unmeasured pair first."
                        : "Return to Model test. Choose a verdict and a revised model, then explain your revision."}
                  </p>
                  <button
                    className="secondary"
                    onClick={() => next(n < 3 ? 0 : 1)}
                  >
                    {n < 3 ? "Return to Experiment" : "Model test"}
                  </button>
                </>
              ) : (
                <>
                  <p>
                    Estimate the true {w.y.toLowerCase()} {w.unit} for each
                    case. A model button replaces all three predictions. You can
                    edit any value or build a range from your own limits. Your
                    revised model is {revisedModel(l)}.
                  </p>
                  <p className="guideLine">
                    <strong>Example · 0.50 ± 0.08</strong>
                    <br />
                    Enter 0.50 for Prediction and 0.08 for Half-width. This
                    gives an interval from 0.42 to 0.58. Aim to include the true
                    value about 4 times in 5 over many similar cases.
                  </p>
                  <details>
                    <summary>How wide should an interval be?</summary>
                    <p>
                      If uncertainty in the fitted coefficients dominates and
                      errors are roughly normal, start with a half-width of 1.28
                      times its standard error (SE). Allow more room for bias,
                      poor fit and extrapolation. The target is a true response,
                      so do not add noise from a future measurement. If the
                      model fails a check or you changed the prediction, its SE
                      may be far too small. Compare both models, residuals and
                      nearby observations. Use Build interval from limits when
                      you have a plausible low and high value.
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
                    Check case 3 carefully. Its x value lies outside the
                    instrument range. Explain how that affects your confidence.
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
                              id={
                                k === "forecasts"
                                  ? "prediction-" + j
                                  : "width-" + j
                              }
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
                      <CaseHelp
                        l={l}
                        p={p}
                        j={j}
                        a={a}
                        b={b}
                        apply={(center, width) => {
                          set({
                            forecasts: l.forecasts.map((s, k) =>
                              k === j ? center : s,
                            ),
                            widths: l.widths.map((s, k) =>
                              k === j && width !== undefined ? width : s,
                            ),
                          });
                          document.getElementById("prediction-" + j)?.focus();
                        }}
                      />
                    </div>
                  ))}
                  <WidthCheck l={l} />
                  <p className="small">
                    If you changed a model’s prediction, cite the readings or
                    constraint that guided you. Explain how you allowed for
                    error in the model itself.
                  </p>
                  <label>
                    Interval reasoning
                    <textarea
                      value={l.intervalReason ?? ""}
                      placeholder="Which case is least certain? Use a residual or a model difference."
                      onChange={(e) => set({ intervalReason: e.target.value })}
                    />
                  </label>
                  <Duel l={l} set={set} />
                  {!allValid && (
                    <p
                      role="status"
                      id="prediction-guide"
                      className="guideLine"
                    >
                      {predictionHelp}
                    </p>
                  )}
                  <button
                    className="primary wide"
                    aria-describedby={allValid ? undefined : "prediction-guide"}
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
                        Check all three intervals. Sealing makes this report and
                        its notes read-only. Download the report afterward to
                        share it with your instructor. Nothing is sent
                        automatically.
                      </p>
                      {pts.map((_, j) => (
                        <strong key={j}>
                          Case {j + 1} · {l.forecasts[j]} ± {l.widths[j]}
                        </strong>
                      ))}
                      <button
                        className="primary"
                        onClick={() => {
                          chime(discovery.sound);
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
