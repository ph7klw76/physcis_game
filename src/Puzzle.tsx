import { useRef, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  Compass,
  FlaskConical,
  Orbit,
  RotateCcw,
  Sparkles,
  Target,
  Trophy,
} from "lucide-react";
import { type Lab } from "./analysis.ts";
import {
  attempt,
  challenge,
  puzzles,
  start,
  type Book,
  type Round,
} from "./puzzles.ts";
import { career, chime, ranks } from "./discovery.ts";
import { worlds, fmt } from "./physics.ts";

export function Career({
  history,
  book,
  resume,
}: {
  history: Record<string, Lab>;
  book: Book;
  resume: (r: Round) => void;
}) {
  const c = career(history, book);
  const rounds = Object.values(book).reverse();
  return (
    <>
      <section className="panel career">
        <div className="eyebrow">
          <Trophy />
          Research career
        </div>
        <h2>{c.rank}</h2>
        <div className="careerPath" aria-hidden>
          {ranks.map((s, j) => (
            <i key={s} className={j <= ranks.indexOf(c.rank) ? "reach" : ""} />
          ))}
        </div>
        <p>
          {c.count} of {c.marks.length} milestones · {c.solved} of 10 puzzles
          solved.{" "}
          {c.next
            ? c.needed +
              " more milestone" +
              (c.needed === 1 ? "" : "s") +
              " to reach " +
              c.next +
              "."
            : "All ranks earned."}
        </p>
        <details className="lesson">
          <summary>How to advance</summary>
          <p>
            Earn each milestone once across all seeds. Seven of eight earn the
            highest rank. Ranks never change grades or expire.
          </p>
          <ol>
            {c.marks.map(([name, earned]) => (
              <li key={name}>
                <b>{earned ? "Earned" : "Open"}</b> · {name}
              </li>
            ))}
          </ol>
          <p>{ranks.join(" → ")}</p>
        </details>
      </section>
      {!!rounds.length && (
        <section className="panel">
          <h2>
            <Compass />
            Practice puzzles
          </h2>
          <p>
            Resume your last round for each world and seed. These trials use no
            lab credits.
          </p>
          {rounds.map((r) => (
            <button
              className="puzzleLog"
              key={JSON.stringify([r.i, r.parent, r.linked])}
              onClick={() => resume(r)}
            >
              <span>
                <strong>{puzzles[r.i][0]}</strong> ·{" "}
                {r.solved ? "Solved · " : ""}
                {r.linked ? "Report" : "Practice"} {r.parent} · Round {r.round}{" "}
                · {r.moves.length} of 3 tries used
              </span>
              <ArrowRight />
            </button>
          ))}
        </section>
      )}
    </>
  );
}

export function Invitation({
  i,
  round,
  play,
}: {
  i: number;
  round?: Round;
  play: () => void;
}) {
  return (
    <section className="invitation" aria-label="Quick puzzle">
      <div className="puzzleIcon">
        <Orbit />
      </div>
      <div className="puzzleCopy">
        <div className="eyebrow">Quick puzzle · Ungraded</div>
        <strong>{puzzles[i][0]}</strong>
        <p>{puzzles[i][1]}</p>
      </div>
      <button className="secondary" onClick={play}>
        {round ? "Open puzzle" : "Try puzzle"} <ArrowRight />
      </button>
    </section>
  );
}

// Schematics show only the player's control. They never reconstruct hidden data.
function Instrument({ i, f }: { i: number; f: number }) {
  const a = 75 + f * 200;
  const dot = (x: number, y: number, r = 9) => (
    <circle cx={x} cy={y} r={r} fill="#83ddff" stroke="#c7fcff" />
  );
  const wave = (n: number, y: number) =>
    Array.from(
      { length: 301 },
      (_, j) =>
        (j ? "L" : "M") +
        (j + 30) +
        " " +
        (y + 15 * Math.sin((j * n * Math.PI) / 150)),
    ).join(" ");
  return (
    <svg
      className="puzzleArt"
      viewBox="0 0 360 144"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
    >
      {Array.from({ length: 31 }, (_, j) => (
        <path
          key={j}
          opacity=".35"
          d={"M" + (30 + 10 * j) + " 130v-" + (j % 5 === 0 ? 9 : 4)}
        />
      ))}
      {i === 0 || i === 9 ? (
        <>
          <ellipse cx="180" cy="69" rx="112" ry="40" strokeDasharray="5 4" />
          <ellipse cx="180" cy="69" rx="65" ry="24" />
          {dot(180, 69, 19)}
          {dot(68, 69)}
          {dot(245, 69, 6)}
          <path d="M68 69H161M245 69H199" strokeDasharray="2 3" />
        </>
      ) : i === 1 || i === 2 || i === 5 ? (
        <>
          <g opacity=".45">
            {Array.from({ length: 48 }, (_, k) => (
              <circle
                key={k}
                cx={35 + 26 * (k % 12)}
                cy={29 + 26 * Math.floor(k / 12)}
                r={i === 2 ? 1 + 2 * f : 2}
              />
            ))}
          </g>
          <path d={"M30 67H" + a + "m-10 -7l10 7 -10 7"} stroke="#9af5c4" />
          {dot(a + 14, 67, 11)}
        </>
      ) : i === 3 ? (
        <>
          <path d={"M48 67H" + (a + 33)} strokeDasharray="4 4" />
          {dot(45, 67, 14)}
          {dot(a + 33, 67, 14)}
          <path d={"M" + (a + 33) + " 44v-16m0 62v16"} />
        </>
      ) : i === 4 ? (
        <>
          <path d="M30 32v70" />
          <polyline
            points={Array.from(
              { length: 23 },
              (_, j) =>
                30 +
                ((a - 15) * j) / 22 +
                "," +
                (67 + (j === 0 || j === 22 ? 0 : j % 2 ? 14 : -14)),
            ).join(" ")}
          />
          {dot(a + 27, 67, 13)}
        </>
      ) : i === 6 ? (
        <>
          <path d={wave(3, 40)} />
          <path d={wave(2 + 4 * f, 93)} stroke="#b4a0fe" />
        </>
      ) : i === 7 ? (
        <>
          <path d={wave(5, 67)} opacity=".5" />
          <rect
            x="95"
            width={25 + 175 * f}
            y="18"
            height="98"
            fill="#182f4d"
            stroke="#b4a0fe"
          />
          {dot(74, 67)}
        </>
      ) : (
        <>
          {Array.from({ length: 10 }, (_, j) => (
            <path
              key={j}
              d={"M" + (40 + j * 30) + " 92v-46m-6 7l6 -7 6 7"}
              transform={
                "rotate(" +
                (j % 2 ? 1 : -1) * j * f * 16 +
                " " +
                (40 + j * 30) +
                " 69)"
              }
            />
          ))}
        </>
      )}
    </svg>
  );
}
export function Puzzle({
  round: r,
  source,
  save,
  finish,
  sound,
  differentSeed,
}: {
  round: Round;
  source?: Lab;
  save: (r: Round) => void;
  finish: () => void;
  sound: boolean;
  differentSeed: boolean;
}) {
  const c = challenge(r, source),
    [raw, edit] = useState(""),
    [sign, predict] = useState(0);
  const feedback = useRef<HTMLDivElement>(null);
  const options = c.options,
    dial = !!options.length,
    mid = options[Math.floor(options.length / 2)];
  const v =
    raw === "" && dial
      ? r.i === 3
        ? options[Math.floor(options.length / 3)]
        : mid
      : Number(raw);
  const index = options.indexOf(v);
  const invalid = dial
    ? index < 0
    : !raw.trim() ||
      !Number.isFinite(v) ||
      Math.abs(v) >= 1e12 ||
      (r.i === 0 && v <= 0);
  const used = r.moves.some((m) => m.value === v);
  const warning = invalid
    ? "Enter a valid forecast in the displayed units."
    : used
      ? "You tested that setting. Try a different value."
      : r.i === 3 && !sign
        ? "Predict the sign before probing."
        : "";
  const last = c.results.at(-1);
  const take = () => {
    if (warning) return;
    const updated = attempt(r, { value: v, sign }, source);
    if (updated === r) return;
    if (challenge(updated, source).won) chime(sound);
    save(updated);
    edit("");
    predict(0);
    requestAnimationFrame(() => feedback.current?.focus());
  };
  const title = puzzles[r.i][0];
  const refs = (type: string) => (
    <section className={"panel practiceEvidence " + type}>
      <h2>
        <Sparkles />
        Reference readings
      </h2>
      {c.references.map((text, j) => (
        <p key={j}>{text}</p>
      ))}
      <small>
        Ideal means, rounded for display.{" "}
        {r.linked && r.round === 1
          ? "This round uses the physics of your sealed report."
          : "This round has its own physics."}{" "}
        No effect on your lab credits or grade.
      </small>
    </section>
  );
  return (
    <div className="practice">
      <div className="row toolbar">
        <button onClick={finish}>
          <ChevronLeft />
          {differentSeed
            ? "Back to Progress"
            : r.linked
              ? "Return to report"
              : "Universes"}
        </button>
        <small>Saved in Progress · {r.parent}</small>
      </div>
      <div className="labTitle">
        <div>
          <div className="eyebrow">
            {worlds[r.i].title} · Round {r.round}
          </div>
          <h1>{title}</h1>
        </div>
        <div className="credits">
          <strong>
            {c.limit - r.moves.length} of {c.limit} tries left
          </strong>
          <progress
            aria-label="Tries remaining"
            value={c.limit - r.moves.length}
            max={c.limit}
          />
        </div>
      </div>
      <div className="practiceGrid">
        <section className="panel puzzleMain">
          <div className="eyebrow">
            <Target />
            Your challenge
          </div>
          <p className="goal">{c.goal}</p>
          {refs("puzzleBrief")}
          <div
            ref={feedback}
            tabIndex={-1}
            className={last ? "pulse" : "emptySignal"}
            role="status"
          >
            {last && (
              <div key={r.moves.length} className="signalText">
                <strong>
                  {c.won
                    ? "Puzzle solved"
                    : c.done
                      ? "Round complete"
                      : "Trial " + r.moves.length}{" "}
                  · {last.reading}
                </strong>
                <p>
                  {last.hint} {c.answer}
                </p>
              </div>
            )}
          </div>
          {c.done ? (
            <>
              <p>{c.clue}</p>
              <div className="actions">
                <button
                  className="primary"
                  onClick={() => {
                    save({
                      ...start(r.i, r.parent, r.linked, r.round + 1),
                      solved: r.solved,
                    });
                    edit("");
                    predict(0);
                    window.scrollTo(0, 0);
                    document.querySelector("main")?.focus();
                  }}
                >
                  <RotateCcw />
                  New round
                </button>
                <button className="secondary" onClick={finish}>
                  Finish
                </button>
              </div>
              <small>
                A new round changes the practice universe. Your solved status
                stays in Progress.
              </small>
            </>
          ) : (
            <>
              <Instrument
                i={r.i}
                f={
                  dial
                    ? Math.max(0, index) / Math.max(1, options.length - 1)
                    : 0.5
                }
              />
              {dial ? (
                <div className="puzzleDial">
                  <label htmlFor="trial-dial">
                    {c.label}{" "}
                    <b>
                      {v} {c.unit}
                    </b>
                  </label>
                  <input
                    id="trial-dial"
                    type="range"
                    min={0}
                    max={options.length - 1}
                    step={1}
                    value={Math.max(0, index)}
                    aria-valuetext={v + " " + c.unit}
                    onChange={(e) => edit(String(options[+e.target.value]))}
                  />
                  <div className="row">
                    <small>
                      {c.low} {c.unit}
                    </small>
                    <small>Step {c.step}</small>
                    <small>
                      {c.high} {c.unit}
                    </small>
                  </div>
                  {r.i === 3 && (
                    <div className="actions">
                      <button
                        className="guideLink"
                        onClick={() => edit(String(mid))}
                      >
                        Use midpoint
                      </button>
                      <button
                        className="guideLink"
                        onClick={() =>
                          edit(String(options[Math.floor(options.length / 4)]))
                        }
                      >
                        Lower quarter
                      </button>
                      <button
                        className="guideLink"
                        onClick={() =>
                          edit(
                            String(
                              options[Math.floor((3 * options.length) / 4)],
                            ),
                          )
                        }
                      >
                        Upper quarter
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <label>
                  {c.label} ({c.unit})
                  <input
                    type="number"
                    step="any"
                    value={raw}
                    onChange={(e) => edit(e.target.value)}
                    placeholder="Enter your forecast"
                  />
                </label>
              )}
              {r.i === 3 && (
                <label>
                  Predicted force
                  <select
                    value={sign}
                    onChange={(e) => predict(Number(e.target.value))}
                  >
                    <option value={0}>Choose a direction</option>
                    <option value={1}>Outward (+)</option>
                    <option value={-1}>Inward (−)</option>
                  </select>
                </label>
              )}
              <button className="primary" disabled={!!warning} onClick={take}>
                <FlaskConical />
                {dial ? "Test setting" : "Check forecast"}
              </button>
              {warning && <small>{warning}</small>}
              <details className="lesson">
                <summary>Show a hint</summary>
                <p>{c.clue}</p>
              </details>
              <button className="guideLink" onClick={finish}>
                Save for later
              </button>
            </>
          )}
        </section>
        <div className="stack">
          {refs("refs")}
          <section className="panel practiceEvidence">
            <h2>
              <CheckCircle2 />
              Your trials
            </h2>
            {c.results.length ? (
              c.results.map((m, j) => (
                <p key={j}>
                  <strong>
                    {j + 1} · {r.i === 3 ? m.value : fmt(m.value)} {c.unit}
                  </strong>{" "}
                  → {m.reading}. {m.hint}
                </p>
              ))
            ) : (
              <p>
                Compare the references, choose a value and test it. Each try
                will appear here.
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
