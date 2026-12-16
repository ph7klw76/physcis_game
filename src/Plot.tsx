import { useState } from "react";
import { fmt, worlds, type Reading } from "./physics.ts";
import { type Lab, type Fit } from "./analysis.ts";
function bounds(l: Lab, values: number[], mode: string) {
  const w = worlds[l.i];
  const min = Math.min(...values),
    max = Math.max(...values),
    pad = Math.max((max - min) * 0.11, 0.000001);
  if (mode === "errors") {
    const extent = Math.max(2.5, -min, max) * 1.06;
    return [-extent, extent];
  }
  return [
    Math.min(min - pad, w.y === "Radial force" ? 0 : Infinity),
    max + pad,
  ];
}
export function Plot({ l, a, b }: { l: Lab; a: Fit | null; b: Fit | null }) {
  const w = worlds[l.i],
    d = l.data,
    xmin = w.x[2],
    xmax = w.x[3];
  const [mode, switchTo] = useState("response");
  const [cursor, inspect] = useState(0);
  const [slice, select] = useState("all");
  const z = slice === "all" ? l.z : +slice,
    rows = d.filter((p) => slice === "all" || p.z === z);
  const residual = mode === "errors",
    log = mode === "log";
  if (!d.length)
    return (
      <p className="empty">
        Run a measurement to plot {w.y.toLowerCase()} against{" "}
        {w.x[0].toLowerCase()}.
      </p>
    );
  const value = (v: number) => (log ? Math.log10(v) : v);
  const error = (p: Reading, f: Fit) => (p.y - f.predict(p)) / p.sigma;
  const fits = [a, b].filter((f) => f !== null);
  const usable = rows.filter((p) => !log || p.y - p.sigma > 0);
  const values = residual
    ? usable.flatMap((p) => fits.map((f) => error(p, f)))
    : usable.flatMap((p) => [value(p.y + p.sigma), value(p.y - p.sigma)]);
  const [lo, hi] = bounds(l, values, mode);
  const X = (x: number) => 62 + (410 * (x - xmin)) / (xmax - xmin),
    Y = (v: number) => 168 - (148 * (v - lo)) / (hi - lo);
  const point = usable[Math.min(cursor, usable.length - 1)];
  function move(step: number) {
    inspect((usable.indexOf(point) + step + usable.length) % usable.length);
  }
  const tick = (v: number) => +v.toPrecision(3);
  return (
    <>
      <div className="chartControls">
        <select
          aria-label="Graph type"
          value={mode}
          onChange={(e) => switchTo(e.target.value)}
        >
          <option value="response">
            {w.y} {w.unit}
          </option>
          <option value="log">Log₁₀ response</option>
          <option value="errors">Residuals / σ</option>
        </select>
        <select
          aria-label="Graph slice"
          value={slice}
          onChange={(e) => select(e.target.value)}
        >
          <option value="all">All z</option>
          {Array.from(new Set(d.map((p) => p.z)))
            .sort((a, b) => a - b)
            .map((n) => (
              <option key={n} value={n}>
                z = {n} {w.z[1]}
              </option>
            ))}
        </select>
      </div>
      {!values.length ? (
        <p className="tip">
          {residual
            ? "Choose a valid model to view residuals."
            : "No readings with positive lower error bars in this slice."}
        </p>
      ) : (
        <>
          <svg
            className="plot"
            role="img"
            aria-label={
              (residual
                ? "Standardized residual"
                : log
                  ? "Log response"
                  : w.y) +
              " versus " +
              w.x[0] +
              ". Exact readings follow in the table."
            }
            viewBox="0 0 500 215"
            onPointerMove={(e) => {
              const svg = e.currentTarget;
              const p = svg.createSVGPoint();
              p.x = e.clientX;
              p.y = e.clientY;
              const coords = p.matrixTransform(svg.getScreenCTM()!.inverse());
              let distance = Infinity;
              let closest = 0;
              usable.forEach((v, k) => {
                const dx = X(v.x) - coords.x;
                const dy = residual
                  ? Math.min(
                      ...fits.map((f) => Math.abs(Y(error(v, f)) - coords.y)),
                    )
                  : Y(value(v.y)) - coords.y;
                const dist = Math.hypot(dx, dy);
                if (dist < distance) {
                  closest = k;
                  distance = dist;
                }
              });
              inspect(closest);
            }}
          >
            <defs>
              <clipPath id="graph">
                <rect x="55" y="10" width="425" height="166" />
              </clipPath>
            </defs>
            {[0, 0.25, 0.5, 0.75, 1].map((t) => (
              <g key={t}>
                <path d={"M62 " + (168 - 148 * t) + "h410"} stroke="#29384e" />
                <text textAnchor="end" x="55" y={172 - 148 * t}>
                  {tick(lo + t * (hi - lo))}
                </text>
                <text textAnchor="middle" x={62 + t * 410} y="190">
                  {tick(xmin + t * (xmax - xmin))}
                </text>
              </g>
            ))}
            <g clipPath="url(#graph)">
              {lo <= 0 && hi >= 0 && (
                <path
                  d={"M62 " + Y(0) + "h410"}
                  stroke="#899eb8"
                  strokeDasharray="3 3"
                />
              )}
              {residual &&
                [-2, 2].map((n) => (
                  <path
                    key={n}
                    d={"M62 " + Y(n) + "h410"}
                    stroke="#a18577"
                    strokeDasharray="5 4"
                  />
                ))}
              {residual
                ? usable.map((p, i) => (
                    <g key={i}>
                      {[a, b].map((f, k) =>
                        !f ? null : k ? (
                          <rect
                            key={k}
                            x={X(p.x) - 4}
                            y={Y(error(p, f)) - 4}
                            width={8}
                            height={8}
                            fill="none"
                            stroke="#ffbf75"
                            strokeWidth={2}
                          >
                            <title>{"B " + fmt(error(p, f)) + "σ"}</title>
                          </rect>
                        ) : (
                          <circle
                            key={k}
                            cx={X(p.x)}
                            cy={Y(error(p, f))}
                            r={3.5}
                            fill="#64ddff"
                          >
                            <title>{"A " + fmt(error(p, f)) + "σ"}</title>
                          </circle>
                        ),
                      )}
                    </g>
                  ))
                : [a, b].map((f, j) => {
                    if (!f) return null;
                    let pen = false;
                    const path = Array.from({ length: 260 }, (_, k) => {
                      const x = xmin + (k * (xmax - xmin)) / 259,
                        y = Y(value(f.predict({ x, z })));
                      if (!Number.isFinite(y) || Math.abs(y) > 1e6) {
                        pen = false;
                        return "";
                      }
                      const cmd = pen ? "L" : "M";
                      pen = true;
                      return cmd + X(x) + " " + y;
                    }).join(" ");
                    return (
                      <path
                        key={j}
                        d={path}
                        stroke={j ? "#ffbf75" : "#64ddff"}
                        strokeDasharray={j ? "6 4" : undefined}
                        strokeWidth={2}
                        fill="none"
                      />
                    );
                  })}
              {!residual &&
                usable.map((p, k) => (
                  <g key={k}>
                    <path
                      stroke="white"
                      d={
                        "M" +
                        X(p.x) +
                        " " +
                        Y(value(p.y - p.sigma)) +
                        "V" +
                        Y(value(p.y + p.sigma))
                      }
                    />
                    {p.z === z ? (
                      <circle cx={X(p.x)} cy={Y(value(p.y))} r={4} fill="white">
                        <title>
                          {"x " + p.x + " z " + p.z + " → " + fmt(p.y)}
                        </title>
                      </circle>
                    ) : (
                      <path
                        transform={
                          "translate(" + X(p.x) + " " + Y(value(p.y)) + ")"
                        }
                        d="M0 -5 L5 0 0 5 -5 0 Z"
                        fill="#11192a"
                        stroke="#bbc6da"
                        strokeWidth={1.5}
                      >
                        <title>
                          {"x " + p.x + " z " + p.z + " → " + fmt(p.y)}
                        </title>
                      </path>
                    )}
                  </g>
                ))}
            </g>
            <text textAnchor="middle" x="265" y="212">
              {w.x[0]} {w.x[1]}
            </text>
            {point && (
              <g pointerEvents="none">
                <path
                  d={"M" + X(point.x) + " 16v155"}
                  stroke="#b6ecff"
                  opacity=".54"
                  strokeDasharray="3 4"
                />
                {!residual && (
                  <circle
                    cx={X(point.x)}
                    cy={Y(value(point.y))}
                    r={8}
                    fill="none"
                    stroke="white"
                    strokeWidth="1.2"
                  />
                )}
              </g>
            )}
          </svg>
          {point && (
            <div className="plotFocus">
              <button aria-label="Previous reading" onClick={() => move(-1)}>
                ‹
              </button>
              <span aria-live="polite">
                #{d.indexOf(point) + 1} · x {point.x} · z {point.z} ·{" "}
                {residual
                  ? fits
                      .map(
                        (f) =>
                          (f === a ? "A" : "B") +
                          " " +
                          fmt(error(point, f)) +
                          "σ",
                      )
                      .join(" · ")
                  : log
                    ? "log₁₀ y " + fmt(value(point.y))
                    : fmt(point.y) + " ± " + fmt(point.sigma) + " " + w.unit}
              </span>
              <button aria-label="Next reading" onClick={() => move(1)}>
                ›
              </button>
            </div>
          )}
          <div className="small">
            {residual
              ? "● A · □ B · dashed guides at ±2σ · observed minus predicted, divided by instrument σ"
              : "Curves at z = " +
                z +
                " · dots match this z · diamonds show other z · ±1σ · curves clipped to data range"}
            {log &&
              usable.length !== rows.length &&
              " · " +
                (rows.length - usable.length) +
                " nonpositive lower bounds omitted"}
          </div>
          <details className="plotReadings">
            <summary>Graph values in text · {usable.length} readings</summary>
            <p>
              {residual
                ? "Residuals in units of instrument noise. Fitted errors are correlated."
                : log
                  ? "Base 10 log of the response and bounds at ±1σ."
                  : w.y +
                    " in " +
                    w.unit +
                    " ±1σ. Model values use each reading’s own z."}
            </p>
            <ol>
              {usable.map((p, j) => (
                <li key={j}>
                  #{d.indexOf(p) + 1} · x {p.x}, z {p.z} ·{" "}
                  {residual
                    ? ""
                    : log
                      ? fmt(value(p.y)) +
                        " [" +
                        fmt(value(p.y - p.sigma)) +
                        ", " +
                        fmt(value(p.y + p.sigma)) +
                        "]"
                      : fmt(p.y) + " ± " + fmt(p.sigma)}
                  {!log &&
                    [a, b].map(
                      (f, k) =>
                        f && (
                          <span key={k}>
                            {" "}
                            {k ? "B" : "A"}{" "}
                            {residual
                              ? fmt(error(p, f)) + "σ"
                              : fmt(f.predict(p))}
                          </span>
                        ),
                    )}
                </li>
              ))}
            </ol>
          </details>
        </>
      )}
    </>
  );
}
