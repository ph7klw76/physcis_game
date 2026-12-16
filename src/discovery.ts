import {
  assess,
  coverage,
  verdict,
  revisedModel,
  type Lab,
} from "./analysis.ts";
import { type Book } from "./puzzles.ts";

export const ranks = [
  "Research Apprentice",
  "Experimental Scientist",
  "Theoretical Physicist",
  "Senior Researcher",
  "Principal Investigator",
  "Universe Architect",
];
export function career(history: Record<string, Lab>, practice: Book) {
  const labs = Object.values(history),
    reports = labs.filter((l) => l.final);
  const breadth = new Set(reports.map((l) => l.i)).size;
  const solved = new Set(
    Object.values(practice)
      .filter((p) => p.solved)
      .map((p) => p.i),
  ).size;
  const marks: [string, boolean][] = [
    [
      "Calibrate, repeat a setting and vary both controls independently in one lab",
      labs.some((l) => {
        const c = coverage(l);
        return l.calAt !== null && c.repeat && c.xSpan > 0 && c.zSpan > 0;
      }),
    ],
    [
      "Use a test to correctly reject at least one model in a sealed report",
      reports.some(
        (l) =>
          l.conclusion !== "Both plausible" && l.conclusion === verdict(l).best,
      ),
    ],
    [
      "Reach 70 on the predictive index",
      reports.some((l) => assess(l).skill >= 70),
    ],
    [
      "Cover two or more blind results with at least 8 of 15 uncertainty points",
      reports.some((l) => {
        const s = assess(l);
        return (
          s.actual.filter(
            (v, j) =>
              Math.abs(v - Number(l.forecasts[j])) <= Number(l.widths[j]),
          ).length >= 2 && s.rows[4][1] >= 8
        );
      }),
    ],
    [
      "Design your own fit with Fit terms or Custom and score at least 55 on prediction",
      reports.some(
        (l) =>
          ["Fit terms", "Custom"].includes(l[revisedModel(l)]) &&
          assess(l).skill >= 55,
      ),
    ],
    ["Solve practice puzzles in three different universes", solved >= 3],
    ["Seal reports in five different universes", breadth >= 5],
    ["Seal reports in all ten universes", breadth === 10],
  ];
  const count = marks.filter((m) => m[1]).length;
  const thresholds = [0, 1, 2, 3, 5, 7];
  const tier = thresholds.filter((t) => count >= t).length - 1;
  return {
    rank: ranks[tier],
    next: ranks[tier + 1],
    needed: Math.max(0, (thresholds[tier + 1] ?? count) - count),
    marks,
    count,
    solved,
  };
}
// Describe a comparison, never claim a discovery from one uncorrected test.
export function eventFor(l: Lab) {
  const last = l.data.at(-1);
  if (!last) return "";
  const prior = l.data.slice(0, -1);
  const rep = prior.find(
    (p) =>
      p.x === last.x &&
      p.z === last.z &&
      Math.abs(last.y - p.y) > 3 * Math.hypot(last.sigma, p.sigma),
  );
  if (rep)
    return "Unexpected scatter · A repeat differs by more than 3 combined σ. Repeat again to check for a fluctuation.";
  const other = prior.find(
    (p) =>
      (p.x === last.x) !== (p.z === last.z) &&
      Math.abs(last.y - p.y) > 3 * Math.hypot(last.sigma, p.sigma),
  );
  if (other)
    return (
      "Effect detected · Changing only " +
      (other.x === last.x ? "z" : "x") +
      " moved the reading by more than 3 combined σ from #" +
      (prior.indexOf(other) + 1) +
      ". Check the pattern at another setting."
    );
  return "";
}
export function insight(l: Lab) {
  const s = assess(l);
  const covered = s.actual.filter(
    (v, j) => Math.abs(v - Number(l.forecasts[j])) <= Number(l.widths[j]),
  ).length;
  const extra =
    Math.abs(s.actual[2] - Number(l.forecasts[2])) <= Number(l.widths[2]);
  if (s.skill < 35 && covered === 3)
    return "All three intervals covered the truth, yet your point predictions scored below 35. Can you find a sharper test?";
  if (s.skill < 35)
    return "Your point predictions missed by a wide margin. Which measurement would expose the missing effect?";
  if (s.skill >= 85)
    return "Strong forecast · Your predictions scored at least 85. Can you use the same idea under new conditions?";
  if (extra)
    return "Your interval held beyond the instrument range. Which assumption made that possible?";
  return "The third result fell outside your interval. What changed beyond the measured range?";
}
let audio: AudioContext | undefined;
export function chime(
  enabled: boolean,
  mode: "discovery" | "scan" = "discovery",
) {
  if (!enabled || typeof AudioContext === "undefined") return;
  try {
    const ctx = (audio ??= new AudioContext());
    if (ctx.state === "suspended") void ctx.resume().catch(() => {});
    for (const [j, hz] of (mode === "scan"
      ? [318]
      : [523.25, 783.99]
    ).entries()) {
      const tone = ctx.createOscillator(),
        gain = ctx.createGain(),
        t = ctx.currentTime + j * 0.105;
      tone.frequency.value = hz;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.045, t + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
      tone.connect(gain).connect(ctx.destination);
      tone.start(t);
      tone.stop(t + 0.27);
    }
  } catch {
    /* Text and visual feedback work without audio. */
  }
}
