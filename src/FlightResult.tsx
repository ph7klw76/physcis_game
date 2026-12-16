import { useLayoutEffect, useRef, useState } from "react";
import { FilmScreen } from "./FilmScreen";
import { Expand, Shrink } from "lucide-react";
import { worlds, fmt, truth } from "./physics.ts";
import type { Lab } from "./analysis.ts";
import lines from "../film/endings.json";
import { flightCheck, practiceFlight } from "./flight.ts";

export function FlightResult({
  lab,
  skill,
  actual,
  sound,
}: {
  lab: Lab;
  skill: number;
  actual: number[];
  sound: boolean;
}) {
  const i = lab.i,
    w = worlds[i];
  const { clear, covered } = flightCheck(
    skill,
    lab.forecasts,
    lab.widths,
    actual,
  );
  const [corrected, setCorrected] = useState(false);
  const [answer, edit] = useState("");
  const [attempt, record] = useState<number>();
  const [failed, setFailed] = useState(false);
  const [run, replay] = useState(0);
  const [wide, setWide] = useState(false);
  const screen = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    // The focused practice form has just disappeared. On a short screen
    // the new movie can be entirely above the viewport. Muted autoplay
    // is then suspended until the picture is visible.
    if (!corrected || !screen.current) return;
    screen.current.focus({ preventScroll: true });
    screen.current.scrollIntoView({ block: "start", behavior: "instant" });
  }, [corrected]);
  const success = corrected || clear;
  const url =
    "end-" +
    String(i + 1).padStart(2, "0") +
    "-" +
    (success ? "clear" : "hold");
  const [title, win, hold] = lines[i];
  const message = success ? win : hold;
  const speaker = success ? ([6, 9].includes(i) ? "Lena" : "Elias") : "Mira";
  const pt = practiceFlight(i, lab.seed);
  const result = truth(i, lab.seed, pt.x, pt.z);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function retry() {
    if (answer.trim() === "" || !Number.isFinite(Number(answer))) return;
    const val = Number(answer);
    record(val);
    if (Math.abs(val - result) <= pt.tolerance) {
      setCorrected(true);
      setFailed(false);
    }
  }
  return (
    <section
      className={"flightResult " + (success ? "cleared" : "holding")}
      aria-label="Flight outcome"
      ref={screen}
      tabIndex={-1}
      data-wide={wide}
    >
      <div className="flightPlayback">
        {!failed ? (
          <FilmScreen
            key={url + run}
            film={url}
            aria-label={"Mission outcome " + (i + 1)}
            autoPlay={corrected || run > 0 || !reduced}
            muted={!sound}
            preload="metadata"
            onError={() => setFailed(true)}
          />
        ) : (
          <button
            onClick={() => {
              setFailed(false);
              replay(run + 1);
            }}
          >
            Retry film
          </button>
        )}
      </div>
      <div>
        {!failed && (
          <button
            className="outcomeSize"
            aria-pressed={wide}
            onClick={(e) => {
              const section = e.currentTarget.closest("section");
              setWide(!wide);
              requestAnimationFrame(() =>
                section?.scrollIntoView({ block: "start" }),
              );
            }}
          >
            {wide ? <Shrink /> : <Expand />}
            Cinema view
          </button>
        )}
        <div className="eyebrow">
          Flight simulation ·{" "}
          {corrected ? "Practice recovery" : success ? "Cleared" : "On hold"}
        </div>
        <h2 aria-live="polite">{success ? title : "Review the approach"}</h2>
        <p>
          <strong>{speaker}</strong> · {message}
        </p>
        <small>
          Forecast index {skill}/100 · {covered}/3 intervals covered. Clearance
          needs 70 or higher and at least two intervals covering the true
          values. Story only. Your grade stays sealed.
        </small>
        {corrected && (
          <p role="status">
            Course corrected. Your practice prediction of {fmt(attempt!)} was
            within ±{fmt(pt.tolerance)} of {fmt(result)} {w.unit}.
          </p>
        )}
        {!success && (
          <details>
            <summary>Try a course correction</summary>
            <p>
              Use the law in the debrief below to predict {w.y.toLowerCase()}{" "}
              for a fresh setting. Aim within ±{fmt(pt.tolerance)} {w.unit}.
              This practice run cannot change your grade.
            </p>
            <p>
              {w.x[0]} {pt.x} {w.x[1]} · {w.z[0]} {pt.z} {w.z[1]}
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                retry();
              }}
            >
              <label>
                Practice prediction ({w.unit}){" "}
                <input
                  required
                  type="number"
                  step="any"
                  value={answer}
                  onChange={(e) => edit(e.target.value)}
                />
              </label>
              <button className="secondary" type="submit">
                Check course
              </button>
            </form>
            {attempt !== undefined && (
              <p role="status">
                {fmt(attempt)} was too {attempt < result ? "low" : "high"}.
                Check the units and try again.
              </p>
            )}
          </details>
        )}
      </div>
    </section>
  );
}
