import { useState, useRef, useEffect, type ReactNode } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  CheckCircle2,
  LayoutGrid,
  List,
  NotebookPen,
  Orbit,
  ChartNoAxesColumn,
  Settings2,
  X,
  FlaskConical,
  Target,
  Award,
  GraduationCap,
  Compass,
  ScrollText,
  Play,
  Check,
} from "lucide-react";
import { worlds, difficulty } from "./physics.ts";
import { assess, type Lab } from "./analysis.ts";
export const num = (n: number) => String(n + 1).padStart(2, "0");
export const levels = ["Guided", "Standard", "Expert"];
export const pages = ["Universes", "Notebook", "Progress"];
export type History = Record<string, Lab>;
export function Header({
  page,
  navigate,
  modal,
}: {
  page: string;
  navigate: (p: string) => void;
  modal: (s: string) => void;
}) {
  return (
    <header>
      <div className="wrap bar">
        <button className="brand" onClick={() => navigate("Universes")}>
          <img alt="" src="./orbit.svg" />
          The Unknown Universe
        </button>
        <nav>
          {pages.map((s, j) => {
            const Icon = [Orbit, NotebookPen, ChartNoAxesColumn][j];
            return (
              <button
                key={s}
                aria-current={page === s ? "page" : undefined}
                onClick={() => navigate(s)}
              >
                <Icon />
                {s}
              </button>
            );
          })}
        </nav>
        <div className="tools">
          <button onClick={() => modal("Field guide")} aria-label="Field guide">
            <BookOpen />
            <span>Field guide</span>
          </button>
          <i />
          <button onClick={() => modal("Settings")} aria-label="Settings">
            <Settings2 />
          </button>
        </div>
      </div>
    </header>
  );
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="dialog-body">
        <div className="row">
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Guide({ instructor }: { instructor: () => void }) {
  return (
    <>
      <p>
        Find a law that survives a new experiment. Each mission highlights a
        specific comparison. Change one variable at a time and repeat a reading.
        Every universe is a simulation with its own rules. The art is
        illustrative.
      </p>
      {[
        [
          "Measure a baseline",
          "In Altered Gravity try separations of 1, 2 and 4 m at the same mass. Run each setting once. A repeated reading checks noise. A calibration corrects the same unknown gain on all readings.",
        ],
        [
          "Build two explanations",
          "Open Model test. Select two plausible fits or type your own formula. State what could prove your preferred model wrong. Move the sliders to a fresh setting where the forecasts separate.",
        ],
        [
          "Test before revising",
          "Commit both predictions with Test models. Compare each miss with twice its combined uncertainty (σ). Your original test stays frozen while you revise either fit. Both models can survive or both can fail. Explain your decision and refine the fit.",
        ],
        [
          "Predict three blind cases",
          "Enter your best forecasts and symmetric 80% interval half-widths. For 5 ± 0.4, enter 5 and 0.4. Allow for uncertainty in your fitted parameters and model. Predict the true response without adding fresh sensor noise. Revealing the cases closes the lab to new readings. Submit once for a report and an optional explanation of the law.",
        ],
        [
          "Keep your research",
          "The notebook saves on this device. Use a new seed in Settings for a new law. Export reports before clearing browser data.",
        ],
      ].map(([a, b], i) => (
        <section className="step" key={a}>
          <b>{i + 1}</b>
          <div>
            <strong>{a}</strong>
            <p>{b}</p>
          </div>
        </section>
      ))}
      <button className="secondary" onClick={instructor}>
        <GraduationCap /> Instructor resources
      </button>
    </>
  );
}
export function Instructor({ seed }: { seed: string }) {
  const [id, set] = useState(0);
  return (
    <>
      <p>
        Assign a 50-minute investigation. Use a shared seed and Standard
        difficulty for comparable budgets. Open the assignment link on each
        device.
      </p>
      <label>
        Investigation
        <select value={id} onChange={(e) => set(+e.target.value)}>
          {worlds.map((w, j) => (
            <option key={j} value={j}>
              {w.title}
            </option>
          ))}
        </select>
      </label>
      <label>
        Assignment link
        <input
          readOnly
          onFocus={(e) => e.target.select()}
          value={
            location.origin +
            location.pathname +
            "?seed=" +
            encodeURIComponent(seed) +
            "&lab=" +
            (id + 1) +
            "&mode=Standard"
          }
        />
      </label>
      <h3>Seminar prompt</h3>
      <p>
        {worlds[id].question} {worlds[id].hint}
      </p>
      <h3>Lesson sequence</h3>
      <p>
        Allow 5 minutes for a sketch, 15 to measure, 10 for rival fits, 10 for a
        blind forecast and 10 for peer critique. Swap reports and challenge the
        weakest extrapolation.
      </p>
      <h3>Manual review · 0–3 each</h3>
      <p>
        Review originality of the mechanism, control of confounders, use of
        contrary evidence and proposed follow-up. Award 0 for absent, 1 for a
        claim, 2 for quantitative support and 3 for a defensible alternative and
        its limitations.
      </p>
      <p>
        Automated scores are formative. They cannot grade prose, establish
        intelligence or prevent inspection of client code. Collect downloaded
        reports separately. A returning assignment resumes existing work.
      </p>
    </>
  );
}
export function Art({ i }: { i: number }) {
  return i === 0 ? (
    <div className="art blackhole" />
  ) : (
    <div
      className="art sprite"
      style={{
        backgroundPosition:
          ((i - 1) % 3) * 50 + "% " + Math.floor((i - 1) / 3) * 50 + "%",
      }}
    />
  );
}
export function Rating({ i }: { i: number }) {
  return (
    <span className="rating">
      <span
        className="signal"
        aria-hidden
        style={{
          color: ["#5fe3b2", "#ffc576", "#fb9d72", "#ef94fd"][
            Math.floor(i / 3)
          ],
        }}
      >
        {[0, 1, 2, 3].map((n) => (
          <i
            key={n}
            style={{
              height: 5 + 3 * n,
              backgroundColor:
                n <= Math.floor(i / 3) ? "currentColor" : "#475166",
            }}
          />
        ))}
      </span>
      {difficulty(i)}
    </span>
  );
}
export function Atlas({
  i,
  select,
  enter,
  brief,
  labs,
}: {
  i: number;
  select: (n: number) => void;
  enter: (n: number) => void;
  brief: () => void;
  labs: (Lab | undefined)[];
}) {
  const [filter, set] = useState("All levels"),
    [grid, toggle] = useState(true);
  const w = worlds[i],
    s = labs[i];
  return (
    <>
      <section className="hero" aria-label="Featured universe">
        <div className={"banner b" + i}>
          <Art i={i} />
        </div>
        <div className="heroText" aria-live="polite">
          <div className="eyebrow">
            <span className="dash" />
            UNIVERSE {num(i)}
            <i />
            <Rating i={i} />
          </div>
          <h1 className={w.title.length > 17 ? "long" : ""}>{w.title}</h1>
          <p>{w.description}</p>
          <div className="actions">
            <button className="primary" onClick={() => enter(i)}>
              {s?.final ? "View report" : s ? "Resume lab" : "Enter lab"}
              <ArrowRight />
            </button>
            <button className="secondary" onClick={brief}>
              <ScrollText /> Mission brief
            </button>
          </div>
        </div>
        <div className="carousel">
          <span>
            {num(i)} <em>/ 10</em>
          </span>
          <button
            aria-label="Previous universe"
            onClick={() => select((i + 9) % 10)}
          >
            <ChevronLeft />
          </button>
          <button
            aria-label="Next universe"
            onClick={() => select((i + 1) % 10)}
          >
            <ChevronRight />
          </button>
        </div>
      </section>
      <div className="row atlasTop">
        <h2>Universe atlas</h2>
        <div className="view">
          <div className="filter">
            <select
              aria-label="Filter by difficulty"
              value={filter}
              onChange={(e) => set(e.target.value)}
            >
              {[
                "All levels",
                "Introductory",
                "Intermediate",
                "Advanced",
                "Expert",
              ].map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
            <ChevronDown />
          </div>
          <div className="switch">
            <button
              aria-label="Grid view"
              aria-pressed={grid}
              onClick={() => toggle(true)}
            >
              <LayoutGrid />
            </button>
            <button
              aria-label="List view"
              aria-pressed={!grid}
              onClick={() => toggle(false)}
            >
              <List />
            </button>
          </div>
        </div>
      </div>
      <div className={grid ? "cards" : "cards list"}>
        {worlds.map((w, j) =>
          filter !== "All levels" && difficulty(j) !== filter ? null : (
            <button
              className={"card " + (j === i ? "selected" : "")}
              key={j}
              onClick={() => enter(j)}
            >
              <div className="thumbnail">
                <Art i={j} />
                <span className="index">{num(j)}</span>
                {labs[j] && (
                  <span className="status">
                    {labs[j]?.final ? <CheckCircle2 /> : <Play />}
                  </span>
                )}
              </div>
              <div className="caption">
                <div>
                  <strong>{w.title}</strong>
                  <Rating i={j} />
                </div>
                <ArrowUpRight />
              </div>
            </button>
          ),
        )}
      </div>
    </>
  );
}
function CoverageReview({ finished }: { finished: Lab[] }) {
  if (!finished.length) return null;
  const hits = [0, 0, 0];
  for (const lab of finished) {
    assess(lab).actual.forEach((y, j) => {
      if (Math.abs(+lab.forecasts[j] - y) <= +lab.widths[j]) hits[j]++;
    });
  }
  const n = finished.length,
    total = hits[0] + hits[1] + hits[2];
  return (
    <section className="panel coverageReview">
      <h2>Checking your 80% intervals</h2>
      <strong>
        {total} of {3 * n} true responses inside ·{" "}
        {Math.round((100 * total) / (3 * n))}%
      </strong>
      <p>
        Within the instrument range · {hits[0] + hits[1]} of {2 * n} &nbsp;
        Beyond it · {hits[2]} of {n}
      </p>
      <p>
        All sealed reports on this device, across seeds and difficulties. Cases
        from one experiment share a model. A few hits or misses give little
        evidence about long-run coverage.
      </p>
      <p>
        {2 * hits[2] < hits[0] + hits[1]
          ? "Extrapolations missed more often. Check for curvature at the edge of your data before widening future intervals."
          : total / (3 * n) < 0.8
            ? "Review missed cases for a consistent direction of error. Correct bias before increasing widths."
            : "Check whether equally accurate predictions could use narrower intervals. Very wide intervals cost points."}
      </p>
    </section>
  );
}
export function Records({
  history,
  page,
  open,
  go,
}: {
  history: History;
  page: string;
  open: (l: Lab) => void;
  go: () => void;
}) {
  const all = Object.values(history).reverse(),
    finished = all.filter((l) => l.final),
    complete = new Set(finished.map((l) => l.i)).size;
  const badges: [string, string, boolean][] = [
    ["First light", "Take a reading", all.some((l) => l.data.length > 0)],
    ["Skeptic", "Test rival models", all.some((l) => l.trial)],
    [
      "Metrologist",
      "Calibrate and repeat a setting",
      all.some(
        (l) =>
          l.calAt !== null &&
          new Set(l.data.map((p) => [p.x, p.z].join())).size < l.data.length,
      ),
    ],
    [
      "Forecaster",
      "Score 85+ on blind prediction",
      finished.some((l) => assess(l).skill >= 85),
    ],
    [
      "Human edge",
      "Beat the AI",
      finished.some((l) => l.duel && assess(l).skill > assess(l).bot),
    ],
    ["Grand tour", "Report on all ten universes", complete === 10],
  ];
  return (
    <div className="records">
      <h1>{page}</h1>
      {page === "Progress" ? (
        <>
          <div className="row">
            <h2>{complete} / 10 universes completed</h2>
            <Award />
          </div>
          <progress
            aria-label="Completed universes"
            max={10}
            value={complete}
          />
          <CoverageReview finished={finished} />
          <h2>Achievements</h2>
          <div className="badges">
            {badges.map(([a, b, c]) => (
              <div className={"panel " + (c ? "earned" : "")} key={a}>
                {c ? <Check /> : <Target />}
                <strong>{a}</strong>
                <p>
                  {b} · {c ? "Earned" : "Open"}
                </p>
              </div>
            ))}
          </div>
          <h2>Research reports</h2>
        </>
      ) : (
        <p>
          Field notes, data and drafts from all seeds on this device. Open an
          entry to continue.
        </p>
      )}
      {(page === "Progress" ? finished : all).map((l) => (
        <button
          key={JSON.stringify([l.seed, l.i])}
          className="panel log"
          onClick={() => open(l)}
        >
          <div>
            <span className="small">
              {l.seed} · {levels[l.level]} · {l.data.length} readings
            </span>
            <h3>{worlds[l.i].title}</h3>
            {page === "Notebook" && (
              <p>{l.notes || l.claim || worlds[l.i].question}</p>
            )}
          </div>
          {l.final ? <b>{assess(l).total}/100</b> : <FlaskConical />}
          <ArrowRight />
        </button>
      ))}
      {!(page === "Progress" ? finished : all).length && (
        <div className="panel">
          <Compass />
          <h3>
            {page === "Progress"
              ? "Complete a blind prediction to earn your first report."
              : "Enter a lab to start your first notebook."}
          </h3>
          <button className="primary" onClick={go}>
            Explore universes
            <ArrowRight />
          </button>
        </div>
      )}
    </div>
  );
}
