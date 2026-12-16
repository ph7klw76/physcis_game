import { useState } from "react";
import { CheckCircle2, Flag, Lightbulb } from "lucide-react";
import {
  type Lab,
  type Fit,
  quality,
  coverage,
  validation,
  revisedModel,
  verdict,
} from "./analysis.ts";
import { fmt, worlds } from "./physics.ts";
import { pooled, difference, investigate, debrief, domain } from "./inquiry.ts";

export function Mission({ l }: { l: Lab }) {
  const { title, task, evidence } = investigate(l.i, l.data, l.edition ?? 1);
  return (
    <section className={"objective " + (evidence ? "earned" : "")}>
      <div>
        {evidence ? <CheckCircle2 /> : <Flag />}
        <strong>{title}</strong>
        <span>{evidence ? "Task complete" : "Optional task"}</span>
      </div>
      <p>{evidence || task}</p>
      {!l.data.length && (
        <p className="taskStatus">
          To finish the lab, test two models and predict three new cases.
        </p>
      )}
      {evidence && !l.locked && !l.final && !l.trial && (
        <p className="taskStatus">
          {new Set(l.data.map((row) => row.x)).size < 3
            ? "Collect readings at three different x values before the model test."
            : "Next, test two models and predict three new cases."}
        </p>
      )}
      {evidence && (
        <details>
          <summary>Review task</summary>
          <p>
            {task}{" "}
            {(l.edition ?? 1) >= 3
              ? "Repeated settings use inverse-variance means. ± is one approximate random standard error, assuming independent readings and exact controls. It excludes gain error, model error and selection of an extreme pair."
              : "This comparison uses individual readings. Check the error bars before drawing a conclusion."}
          </p>
        </details>
      )}
    </section>
  );
}
export function DesignCheck({ l }: { l: Lab }) {
  if ((l.edition ?? 1) < 3 || !l.data.length) return null;
  const { xSpan, zSpan, ceiling, repeat } = coverage(l);
  const w = worlds[l.i];
  const hint =
    xSpan < 0.5
      ? "Hold " +
        w.z[0].toLowerCase() +
        " fixed. Try more widely spaced x values."
      : zSpan < 0.25
        ? "Return to a measured x. Vary " + w.z[0].toLowerCase() + " alone."
        : !repeat
          ? "Repeat a setting to check scatter."
          : "Check for a pattern in the residuals before extrapolating.";
  return (
    <section className="reach">
      <div className="row">
        <strong>Range tested</strong>
        <span>Fit limit {ceiling.toFixed(1)} / 15</span>
      </div>
      {(
        [
          ["x", xSpan],
          ["z", zSpan],
        ] as const
      ).map(([key, value]) => (
        <div key={key} className="rangeRow">
          <span>{key}</span>
          <progress
            max={1}
            value={value}
            aria-label={w[key][0] + " range tested"}
          />{" "}
          <span>{Math.floor(value * 100 + 1e-8)}%</span>
        </div>
      ))}
      <p>
        {l.spent < l.budget - (l.trial ? 0 : 1)
          ? hint
          : !l.trial
            ? "Save your last credit for the model test."
            : "No credits left. Note the limits of this design in your revision."}
      </p>
      <details>
        <summary>How to read these spans</summary>
        <p>
          Each bar shows the widest pair as a fraction of that control’s range
          while the other is fixed. Fit can earn 6 points locally and up to 4.5
          more per axis. Full scope takes 50% of x and 25% of z. These are
          scoring targets. They cannot establish a law on their own.
        </p>
      </details>
    </section>
  );
}
export function Compare({ l }: { l: Lab }) {
  const groups = pooled(l.data);
  const [first, from] = useState(0),
    [last, to] = useState(-1);
  if (groups.length < 2) return null;
  const end = last === -1 ? groups.length - 1 : last;
  const result = difference(l.data, first, end);
  const w = worlds[l.i];
  const choices = groups.map((g, j) => (
    <option value={j} key={j}>
      #{g.no} · x {g.x}, z {g.z}
    </option>
  ));
  return (
    <details className="compareReadings">
      <summary>Compare settings</summary>
      <div className="pair">
        <label>
          From setting
          <select value={first} onChange={(e) => from(+e.target.value)}>
            {choices}
          </select>
        </label>
        <label>
          To setting
          <select value={last} onChange={(e) => to(+e.target.value)}>
            <option value={-1}>Latest distinct setting</option>
            {choices}
          </select>
        </label>
      </div>
      <div role="status">
        {result ? (
          <>
            <strong>
              Change in {w.y.toLowerCase()} · {fmt(result.delta)} ±{" "}
              {fmt(result.se)} {w.unit}
            </strong>
            <p>
              {result.kind === "both"
                ? "Both inputs changed. You cannot isolate either effect with this pair."
                : "Only " +
                  result.kind +
                  " changed. " +
                  (Math.abs(result.delta) <= 2 * result.se
                    ? "The difference lies within two random standard errors of zero. An effect may still exist."
                    : "The difference exceeds two random standard errors. Confirm on a fresh pair.")}
            </p>
          </>
        ) : (
          <p>Choose two different settings.</p>
        )}
      </div>
      <small>
        To minus from. Repeats are weighted by inverse variance. The random
        standard error combines the two mean errors in quadrature.{" "}
        {l.calAt === null ? "Shared gain can still bias the difference." : ""}{" "}
        Exploring multiple pairs can yield a large difference by chance.
      </small>
    </details>
  );
}

const recovery = [
  "Compare the ratios from two doublings. Does a single slope describe both on log axes?",
  "Hold the force constant. Plot force divided by acceleration against a speed variable of your choice.",
  "Compare drag per unit density across two speeds. Try plotting the ratios on log axes.",
  "A zero crossing constrains the balance but leaves both components uncertain. Compare changes in force when only the gain changes at two separations.",
  "Compare ratios of periods at fixed amplitude, then at fixed mass. Is curvature easier to see in period or frequency?",
  "Compare half-sums and half-differences under reversal for two charges. Which terms change sign?",
  "Try phase speed and its square as responses. Check whether tension shifts their dependence on wavenumber.",
  "Compare the change in log transmission over two width intervals at one energy. Check measurements near zero before taking logs.",
  "Locate the steepest drop at a weak bias, then change only the bias. Compare the measured slopes with their errors.",
  "Separate even and odd responses at two radii. Test which part changes with radius and whether the other scales with speed.",
];
export function Recovery({ l }: { l: Lab }) {
  return (
    <details className="recovery">
      <summary>Both models failed? Plan a revision</summary>
      <p>{recovery[l.i]}</p>
      <p>
        Look for a pattern of signed errors. Edit a model above and check its
        held-out error. The original test remains frozen.
      </p>
    </details>
  );
}

export function Rubric({ l }: { l: Lab }) {
  return (
    <details className="rubric">
      <summary>How scoring works</summary>
      <p>
        Design (15) rewards the research task, changing each variable alone,
        repeating a setting and saving credits. Fit (15) checks the revised
        model’s scaled residuals.{" "}
        {(l.edition ?? 1) >= 3 &&
          "To earn more fit points, test a wider range of each input while holding the other fixed. A very uncertain first forecast can lose hypothesis points even when it survives the test."}
      </p>
      <p>
        Hypothesis (15) uses the initial fit and a fresh reading. Falsification
        (15) rewards a correct verdict and a wide split between rivals that both
        fit the preliminary data. A weak rival reduces the reward. Both models
        may survive or fail.
      </p>
      <p>
        Blind prediction (25) measures errors on three unseen settings.
        Uncertainty (15) rewards calibration and useful 80% intervals. Excess
        width and misses cost points. Explanations are for instructor review.
      </p>
    </details>
  );
}
export function Diagnostic({ l, f, k }: { l: Lab; f: Fit; k: "A" | "B" }) {
  const cv = validation(f.name, l.data, k === "A" ? l.ca : l.cb);
  const status = domain(l.i, f.predict(l));
  return (
    <div className="diagnostic">
      <p>
        Fit RMSE <strong>{fmt(f.rmse)}</strong>
        <br />
        Held-out MAE <strong>{cv === null ? "—" : fmt(cv)}</strong>
      </p>
      {f.name === "Custom" ? (
        <small>Fixed formula · no refit</small>
      ) : cv === null ? (
        <small>Need more independent settings for validation.</small>
      ) : null}
      {!l.trial && (
        <p>
          At controls <b>{fmt(f.predict(l))}</b>
          {f.parameters > 0 && <> ± {fmt(f.se(l))} SE</>}
        </p>
      )}
      {status && !l.trial && <p className="warning">{status}</p>}
    </div>
  );
}
export function Contrast({ a, b, l }: { a: Fit; b: Fit; l: Lab }) {
  const support = Math.min(quality(a, l.data), quality(b, l.data));
  const gap = Math.abs(a.predict(l) - b.predict(l));
  return (
    <div className="contrast" role="status">
      <strong>
        Forecast gap {fmt(gap)} {worlds[l.i].unit}
      </strong>
      <p>
        {support < 0.5
          ? "At least one model already misses the data badly. A larger gap alone earns little credit."
          : gap <= 2 * Math.max(a.se(l), b.se(l))
            ? "The model estimates overlap or nearly coincide. Try a different x or z."
            : "Compare this gap with the noise in nearby readings. Look for a gap that both models can defend."}
      </p>
    </div>
  );
}
export function Repeat({ l }: { l: Lab }) {
  const rows = l.data.filter((p) => p.x === l.x && p.z === l.z);
  if (rows.length < 2) return null;
  const weights = rows.map((p) => 1 / p.sigma ** 2);
  const sum = weights.reduce((a, b) => a + b, 0);
  return (
    <div className="small">
      {rows.length} repeats here · weighted mean{" "}
      {fmt(rows.reduce((v, p, j) => v + p.y * weights[j], 0) / sum)} ±{" "}
      {fmt(1 / Math.sqrt(sum))} {worlds[l.i].unit} (random SE only). Repetition
      cannot cancel a shared gain error.
    </div>
  );
}
export function Frozen({ l }: { l: Lab }) {
  const t = l.trial!,
    row = t.observed ?? l.data[t.index],
    v = verdict(l);
  return (
    <div role="status" className="tip frozen">
      <strong id="frozen-heading" tabIndex={-1}>
        Frozen test · reading {t.index + 1}
      </strong>
      <p>
        x = {row.x} · z = {row.z} · preferred {t.preferred}
      </p>
      <p>
        A predicted {fmt(t.a)} · missed by {fmt(v.da)}σ<br />B predicted{" "}
        {fmt(t.b)} · missed by {fmt(v.db)}σ<br />
        Observed {fmt(row.y)} ± {fmt(row.sigma)} {worlds[l.i].unit}
      </p>
      <details>
        <summary>Original models and uncertainty</summary>
        <p>
          A · {t.fa}
          <br />B · {t.fb}
        </p>
        <p>{t.claim}</p>
        <p>{t.plan}</p>
        <p>
          Total σ for A = {fmt(v.sa)} and B = {fmt(v.sb)}.{" "}
          {t.seA !== undefined
            ? "Instrument and fitted-parameter errors are combined in quadrature. Fixed expressions have zero assigned parameter error. This screen omits systematic bias and missing physics."
            : "This earlier test used instrument noise alone."}
        </p>
      </details>
    </div>
  );
}
export function Debrief({ l }: { l: Lab }) {
  const [formula, explanation] = debrief(l.i, l.seed);
  const [shown, reveal] = useState(false);
  return (
    <section className="panel debrief">
      <h2>
        <Lightbulb /> Discovery review
      </h2>
      <p>
        Compare your revised model {revisedModel(l)} with the underlying
        physics. This reveals the answer for this seed.
      </p>
      {shown ? (
        <>
          <code>{formula}</code>
          <p>{explanation}</p>
          <small>
            Rounded constants in the displayed units. x ={" "}
            {worlds[l.i].x[0].toLowerCase()}, z ={" "}
            {worlds[l.i].z[0].toLowerCase()}.
          </small>
        </>
      ) : (
        <button className="secondary" onClick={() => reveal(true)}>
          Reveal governing law
        </button>
      )}
    </section>
  );
}
