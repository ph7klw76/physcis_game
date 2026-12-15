import { useState } from "react";
import { CheckCircle2, Flag, Lightbulb } from "lucide-react";
import {
  type Lab,
  type Fit,
  quality,
  validation,
  revisedModel,
  verdict,
} from "./analysis.ts";
import { fmt, worlds } from "./physics.ts";
import { investigate, debrief, domain } from "./inquiry.ts";

export function Mission({ l }: { l: Lab }) {
  const { title, task, evidence } = investigate(l.i, l.data);
  return (
    <section className={"objective " + (evidence ? "earned" : "")}>
      <div>
        {evidence ? <CheckCircle2 /> : <Flag />}
        <strong>{title}</strong>
        <span>{evidence ? "Complete" : "Research task"}</span>
      </div>
      <p>{evidence || task}</p>
      {evidence && (
        <details>
          <summary>Review task</summary>
          <p>
            {task} This comparison uses individual readings. Check the error
            bars before drawing a conclusion.
          </p>
        </details>
      )}
    </section>
  );
}
export function Rubric() {
  return (
    <details className="rubric">
      <summary>How scoring works</summary>
      <p>
        Design (15) rewards the research task, changing each variable alone,
        repeating a setting and saving credits. Fit (15) checks the revised
        model’s scaled residuals.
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
      <strong>Frozen test · reading {t.index + 1}</strong>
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
