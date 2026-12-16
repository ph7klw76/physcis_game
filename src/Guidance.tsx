import { ArrowRight, GraduationCap, Check } from "lucide-react";
import { worlds } from "./physics.ts";
import { missions, starters } from "./inquiry.ts";
import type { Lab } from "./analysis.ts";

export function Variables({ i }: { i: number }) {
  const w = worlds[i];
  return (
    <dl className="variables">
      {[
        ["x", w.x[0], w.x[1]],
        ["z", w.z[0], w.z[1]],
        ["y", w.y, w.unit],
      ].map(([key, name, unit]) => (
        <div key={key}>
          <dt>
            {key === "y" ? "Measure" : "Set"} {key}
          </dt>
          <dd>
            {name}
            {unit && " (" + unit + ")"}
          </dd>
        </div>
      ))}
    </dl>
  );
}
export function Guide({
  l,
  enter,
  instructor,
}: {
  l: Lab;
  enter: () => void;
  instructor: () => void;
}) {
  const w = worlds[l.i];
  return (
    <>
      <div>
        <h3>{w.title}</h3>
        <p>
          Discover a rule that predicts {w.y.toLowerCase()}. You finish when you
          seal a report with three predictions for settings you haven’t
          measured.
        </p>
      </div>
      <a
        className="guideLink"
        href="./student-guide.pdf"
        download="unknown-universe-student-guide.pdf"
      >
        Download student guide (1-page PDF)
      </a>
      <Variables i={l.i} />
      {[
        [
          "Experiment · collect evidence",
          "Set x and z. Press Run experiment at three different x values while keeping z fixed. Repeat a pair to check noise. Change z alone to see its effect. Save 1 credit for a standard test.",
        ],
        [
          "Model test · compare and revise",
          "Pick two models. Move to an unmeasured pair where they disagree. Explain your choice and press Test models once. Use the two misses to judge both models. Check your revised fit against held-out readings and the practice limits. Explain your choice.",
        ],
        [
          "Predict · submit three estimates",
          "Check the model at the limits before revealing the cases. Revealing ends data collection. Predict each value and enter a half-width for an 80% interval. If both models give impossible numbers, use the measured settings shown in that case. Explain your reasoning and seal your report.",
        ],
      ].map(([title, body], j) => (
        <section className="step" key={title}>
          <b>{j + 1}</b>
          <div>
            <strong>{title}</strong>
            <p>{body}</p>
          </div>
        </section>
      ))}
      <details className="lesson">
        <summary>What do the instrument controls do?</summary>
        <p>
          Changing the controls is free. A standard reading costs 1 credit.
          Precision costs 2 and cuts random scatter to one third. Spend 1 credit
          on Calibrate to correct an instrument error that scales every reading
          by the same factor. A frozen test keeps its original result.
        </p>
        <p>
          In a reading such as 5 ± 0.2, 5 is the measurement and 0.2 is one
          standard deviation (σ) of random noise. Use the numerical readings for
          calculations. The scene is illustrative.
        </p>
      </details>
      <details className="lesson">
        <summary>How do puzzles and AI challenges work?</summary>
        <p>
          Choose Try puzzle on the atlas for up to three practice attempts.
          Start from a sealed report to explore that same universe in the first
          round. Return to saved puzzles in Progress. Each new round changes the
          physics and keeps your achievements.
        </p>
        <p>
          Before submission you can select an AI strategy or turn off the duel.
          The AI works from your measurements. Check its fit choices after
          sealing. Puzzles, career ranks and duels never change your grade.
          Enable discovery sounds in Settings if you want them.
        </p>
      </details>
      <details className="lesson">
        <summary>What should I hand in?</summary>
        <p>
          Download the report after sealing it. If your instructor asks for the
          readings, choose CSV in Evidence. Share those files as instructed. The
          site saves work in this browser and does not send it to your
          instructor.
        </p>
        <p>
          Notebook reopens saved work. To start a different investigation,
          choose a new seed in Settings. Keep the assigned seed for class work.
        </p>
      </details>
      <button className="primary" onClick={enter}>
        {l.final
          ? "View report"
          : l.data.length
            ? "Continue lab"
            : "Start investigating"}{" "}
        <ArrowRight />
      </button>
      <button className="secondary" onClick={instructor}>
        <GraduationCap /> Instructor resources
      </button>
    </>
  );
}

export function Brief({ l }: { l: Lab }) {
  const w = worlds[l.i];
  const remaining = Math.max(0, 3 - new Set(l.data.map((p) => p.x)).size);
  return (
    <>
      <h3>{w.title}</h3>
      <p>{w.question}</p>
      <Variables i={l.i} />
      <div>
        <strong>Optional research task</strong>
        <p>
          {missions[l.i][1]} This comparison earns design points. You can submit
          a report without it.
        </p>
      </div>
      <p>
        {l.final
          ? "Your report is sealed. Download it to keep a copy."
          : l.locked
            ? "The cases are open. Complete all three predictions and explain your intervals before sealing the report."
            : l.trial
              ? "Your original forecasts are saved. Review your verdict and revised model, explain your decision, then reveal three cases in Predict."
              : remaining === 3
                ? "Measure at three different x values. Test two competing models at a new setting, explain your revision and predict three unseen cases."
                : remaining
                  ? "Measure at " +
                    remaining +
                    " more " +
                    (remaining === 1 ? "x value" : "different x values") +
                    " before testing two models."
                  : "You have enough x values. Open Model test, choose two models and move to an unmeasured pair where their predictions differ."}
      </p>
      {!l.final && !l.locked && (
        <p>
          {l.budget - l.spent} of {l.budget} credits left.{" "}
          {l.trial
            ? "Revealing the cases ends the experiment."
            : "Keep 1 credit for a standard model test."}
        </p>
      )}
      <details className="lesson">
        <summary>Research hint</summary>
        <p>{w.hint}</p>
      </details>
    </>
  );
}

export function FirstSteps({
  l,
  count,
  set,
}: {
  l: Lab;
  count: number;
  set: (p: Partial<Lab>) => void;
}) {
  const w = worlds[l.i],
    start = starters[l.i];
  const inputs = w.x[0].toLowerCase();
  return (
    <div className="firstSteps">
      <p role="status">
        <strong>
          {count >= 3
            ? "Ready for a model test"
            : count + " of 3 different x values"}
        </strong>
        {" · "}
        {!l.data.length
          ? "Set " +
            inputs +
            " (x) and " +
            w.z[0].toLowerCase() +
            " (z), then press Run experiment to measure " +
            w.y.toLowerCase() +
            " (y)."
          : count < 3
            ? "Try " +
              (3 - count === 1 ? "one more value" : "two more values") +
              " of " +
              inputs +
              ". Keep z fixed to isolate the effect of x. Repeats help check noise."
            : l.budget - l.spent > 1
              ? "Open Model test when you have two explanations to compare. Leave at least one pair of settings unmeasured."
              : "Open Model test. Use your last credit for a standard test."}
      </p>
      <details className="lesson">
        <summary>Try example settings</summary>
        <p>
          Pick a pair to set the controls for free. Press Run experiment to
          record it. A check mark means you already measured that pair.
        </p>
        <div className="examplePairs">
          {start.pairs.map(([x, z]) => {
            const seen = l.data.some((p) => p.x === x && p.z === z);
            return (
              <button
                key={x + "," + z}
                aria-pressed={l.x === x && l.z === z}
                onClick={() => set({ x, z })}
              >
                {seen && (
                  <>
                    <Check aria-hidden />
                    <span className="srOnly">Measured </span>
                  </>
                )}
                x {x} {w.x[1]} · z {z} {w.z[1]}
              </button>
            );
          })}
        </div>
        <p>{start.question}</p>
        {!l.trial && count >= 3 && l.budget - l.spent > 4 && (
          <p>
            <strong>Optional check for a second effect.</strong> Repeat the x
            sweep at another z. One isolated reading at the new z may leave too
            little evidence to check a model that uses both inputs. Keep a fresh
            pair for the model test.
          </p>
        )}
      </details>
    </div>
  );
}

export function VerdictHelp() {
  return (
    <div className="decisionHelp">
      <p>
        Read each “missed by” value above. It tells you how far a forecast was
        from the reading in units of combined uncertainty (σ). A miss of{" "}
        <strong>2σ or less</strong> keeps that model plausible in this test. A
        larger miss counts against it.
      </p>
      <details className="lesson">
        <summary>How do I choose a verdict?</summary>
        <ul>
          <li>Only A is within 2σ → Favor A.</li>
          <li>Only B is within 2σ → Favor B.</li>
          <li>Both are within 2σ → Both plausible.</li>
          <li>Both exceed 2σ → Neither.</li>
        </ul>
        <p>
          For example, misses of 0.6σ and 1.8σ leave both models plausible. One
          smaller miss cannot establish that a model is correct. The test
          combines measurement noise with uncertainty in the fitted
          coefficients.
        </p>
      </details>
    </div>
  );
}
