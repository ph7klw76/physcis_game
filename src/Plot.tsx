import { type Lab, type Fit } from "./analysis.ts";
import { fmt, worlds } from "./physics.ts";
export function Plot({ l, a, b }: { l: Lab; a: Fit | null; b: Fit | null }) {
  const w = worlds[l.i],
    d = l.data,
    xmin = w.x[2],
    xmax = w.x[3];
  if (!d.length)
    return (
      <p className="empty">
        Run a measurement to plot {w.y.toLowerCase()} against{" "}
        {w.x[0].toLowerCase()}.
      </p>
    );
  const value = d.flatMap((p) => [p.y + p.sigma, p.y - p.sigma]),
    min = Math.min(...value),
    max = Math.max(...value),
    pad = (max - min) * 0.15;
  const X = (x: number) => 62 + (410 * (x - xmin)) / (xmax - xmin),
    Y = (y: number) => 168 - (148 * (y - min + pad)) / (max - min + 2 * pad);
  const tick = (v: number) => +v.toPrecision(3);
  return (
    <>
      <div className="small">
        {w.y} {w.unit} · curves at z = {l.z}
      </div>
      <svg
        className="plot"
        role="img"
        aria-label={
          w.y + " versus " + w.x[0] + ". Exact readings follow in the table."
        }
        viewBox="0 0 500 215"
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
              {tick(min - pad + t * (max - min + 2 * pad))}
            </text>
            <text textAnchor="middle" x={62 + t * 410} y="190">
              {tick(xmin + t * (xmax - xmin))}
            </text>
          </g>
        ))}
        <g clipPath="url(#graph)">
          {[a, b].map((f, j) => {
            if (!f) return null;
            let pen = false;
            const path = Array.from({ length: 260 }, (_, k) => {
              const x = xmin + (k * (xmax - xmin)) / 259,
                y = Y(f.predict({ x, z: l.z }));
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
          {d.map((p, k) => (
            <g key={k}>
              <path
                stroke="white"
                d={
                  "M" + X(p.x) + " " + Y(p.y - p.sigma) + "V" + Y(p.y + p.sigma)
                }
              />
              <circle
                cx={X(p.x)}
                cy={Y(p.y)}
                r={4}
                fill={p.z === l.z ? "white" : "#959bbd"}
                stroke="#080d16"
              >
                <title>{"x " + p.x + " z " + p.z + " → " + fmt(p.y)}</title>
              </circle>
            </g>
          ))}
        </g>
        <text textAnchor="middle" x="265" y="212">
          {w.x[0]} {w.x[1]}
        </text>
      </svg>
      <div className="small">
        ● current z · gray dots at other z · ±1σ · curves clipped to data range
      </div>
    </>
  );
}
