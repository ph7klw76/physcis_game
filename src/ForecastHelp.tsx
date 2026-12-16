import { useState } from "react";
import { validation, type Fit, type Lab } from "./analysis.ts";
import { type Point, worlds, fmt } from "./physics.ts";
import {
  probeFit,
  nearby,
  issue,
  fromBounds,
  constraints,
} from "./forecast.ts";

export function RangeCheck({
  l,
  f,
  review,
  experiment,
}: {
  l: Lab;
  f: Fit;
  review: () => void;
  experiment: () => void;
}) {
  const checks = probeFit(l.i, f),
    failed = checks.filter((p) => p.problem);
  const w = worlds[l.i];
  const example = failed[0];
  return (
    <section
      className={"rangeCheck" + (example ? " caution" : "")}
      aria-label="Model range check"
    >
      <strong>Before you lock model {l.revised}</strong>
      {example ? (
        <p>
          At x = {example.x} {w.x[1]}, z = {example.z} {w.z[1]}, this model
          gives{" "}
          {Number.isFinite(example.y) ? fmt(example.y) : "an undefined value"}.{" "}
          {example.problem} It fails {failed.length} of 6 practice checks.
        </p>
      ) : (
        <p>
          All six practice outputs are in the allowed range. A possible value
          can still be far from the truth.
        </p>
      )}
      <details className="lesson">
        <summary>Which settings were checked?</summary>
        <p>
          Both ends of each control and an extra x value 10% of the range beyond
          the upper limit. These are predictions only. They cost no credits and
          reveal none of your three cases.
        </p>
        <ul>
          {checks.map((p) => (
            <li key={p.x + "," + p.z}>
              x {p.x} · z {p.z} → {fmt(p.y)} {w.unit}{" "}
              {p.problem ? "· outside allowed range" : ""}
            </li>
          ))}
        </ul>
      </details>
      {example && (
        <>
          <p>
            Try another model. If you proceed, you can still enter your own
            estimates using Evidence. Explain departures from the fit.
          </p>
          <div className="actions">
            <button className="guideLink" onClick={review}>
              Revisit the fit
            </button>
            {l.budget > l.spent && (
              <button className="guideLink" onClick={experiment}>
                Collect more data
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}

export function WidthCheck({ l }: { l: Lab }) {
  const key = l.revised ?? "A";
  const mae = validation(l[key], l.data, key === "A" ? l.ca : l.cb);
  const narrow = l.widths.flatMap((s, j) =>
    s.trim() && +s > 0 && mae !== null && +s < mae ? [j + 1] : [],
  );
  return (
    <aside className="rangeCheck" aria-label="Interval check">
      <strong>Check your uncertainty</strong>
      <p>
        The fit SE describes uncertainty in the fitted coefficients. It leaves
        out errors caused by the shape of the model.
      </p>
      {mae !== null ? (
        <p>
          Held-out MAE · {fmt(mae)} {worlds[l.i].unit}. This is the average
          absolute miss when each measured setting is left out. Compare it with
          your half-widths. It includes sensor noise and cannot by itself give
          80% coverage.
        </p>
      ) : (
        <p>
          There is no held-out error estimate. Compare the models with the
          measured values. A missing SE does not imply a perfect prediction.
        </p>
      )}
      {narrow.length > 0 && (
        <p className="forecastCaution">
          Half-width below that average miss in{" "}
          {narrow.length === 1 ? "case" : "cases"} {narrow.join(", ")}. Check
          whether your confidence is justified. You can keep the width and
          explain why.
        </p>
      )}
    </aside>
  );
}
type Props = {
  l: Lab;
  p: Point;
  j: number;
  a: Fit | null;
  b: Fit | null;
  apply: (center: string, width?: string) => void;
};
export function CaseHelp({ l, p, j, a, b, apply }: Props) {
  const [open, show] = useState(false);
  const [lo, lower] = useState(""),
    [hi, upper] = useState("");
  const idx = j + 1,
    w = worlds[l.i];
  const candidates = [a, b].map((f) => f?.predict(p) ?? NaN);
  const allowed = candidates.map((y) => !issue(l.i, y));
  const other = allowed.indexOf(true);
  const name = other === 0 ? "A" : "B";
  const both = other === -1;
  const rows = nearby(l.i, l.data, p);
  const range = fromBounds(l.i, lo, hi);
  const out = idx === 3;
  const current = l.forecasts[j];
  const problem = !current || issue(l.i, +current);
  return (
    <div className="caseHelp">
      {both ? (
        <p className="forecastCaution">
          <strong>Neither model gives a usable value here.</strong>{" "}
          {constraints(l.i)} You can still make a manual prediction. Compare the
          readings below and explain your assumption.
        </p>
      ) : (
        !allowed.every(Boolean) && (
          <p className="forecastCaution">
            Model {other === 0 ? "B" : "A"} gives no usable value here.{" "}
            {constraints(l.i)}{" "}
            {problem && (
              <button
                className="guideLink"
                onClick={() => apply(fmt(candidates[other]))}
              >
                Use {name} for case {idx} only
              </button>
            )}
          </p>
        )
      )}
      {(both || open) && (
        <div className="referenceRows">
          <strong>Closest measured settings</strong>
          {rows.map((r) => (
            <p key={r.no}>
              #{r.no} · x {r.x} · z {r.z} · y {fmt(r.y)} ± {fmt(r.sigma)}{" "}
              {w.unit}
            </p>
          ))}
          <p>
            Distance uses each control’s fraction of its range. Repeats are
            averaged by precision.{" "}
            {out
              ? "Both readings are inside the instrument range. This case is beyond it. Check whether the trend could continue."
              : "Check how far each input moved. Nearby settings can still have very different results."}
          </p>
          <p>
            If these readings are comparable and you have no clear trend, start
            with their midpoint as a rough estimate. Choose limits that allow
            for their spread, measurement error and any change you expect.
            Explain the choice. Two readings alone cannot establish 80%
            coverage.
          </p>
        </div>
      )}
      <button
        className="guideLink"
        aria-expanded={open}
        onClick={() => show(!open)}
      >
        {open ? "Close range calculator" : "Build interval from limits"} · case{" "}
        {idx}
      </button>
      {open && (
        <div className="limitForm">
          <p>
            Enter your own plausible low and high values for {w.y.toLowerCase()}{" "}
            {w.unit}. The calculator uses their midpoint and half the distance
            between them. It replaces only this case. It does not estimate
            coverage.
          </p>
          <div className="pair">
            <label>
              Lower limit
              <input
                type="number"
                step="any"
                aria-label={"Lower limit · case " + idx}
                value={lo}
                onChange={(e) => lower(e.target.value)}
              />
            </label>
            <label>
              Upper limit
              <input
                type="number"
                step="any"
                aria-label={"Upper limit · case " + idx}
                value={hi}
                onChange={(e) => upper(e.target.value)}
              />
            </label>
          </div>
          <p role="status">
            {range.problem || range.center + " ± " + range.width + " " + w.unit}
          </p>
          <button
            className="secondary"
            disabled={!!range.problem}
            onClick={() => {
              if (range.center && range.width && !range.problem) {
                apply(range.center, range.width);
                show(false);
              }
            }}
          >
            Apply limits to case {idx}
          </button>
        </div>
      )}
    </div>
  );
}
