# Quick puzzles, opponents and research ranks

## Start a short investigation

Choose a universe in the atlas and select **Try puzzle** below the banner. Read the goal and reference measurements. Move the dial with the arrow keys or enter a forecast. Each distinct test costs one of three tries. Use **Show a hint** when you need another approach. A round ends when you solve the puzzle or use all three attempts.

**Save for later** returns to the atlas or your report. Open **Progress** to resume a puzzle. This browser stores the last round for each seed, universe and starting point. **New round** changes the practice conditions. A solved puzzle stays credited even if you try again. Leaving carries no penalty.

Atlas practice has a separate physical seed. **Try puzzle** on a sealed report uses the original universe’s physics for round one. You may also save the invitation without starting it. Further rounds change the practice seed. Practice never spends lab credits or enters the grade, uncertainty history or adaptive difficulty calculation. **New lab with a fresh seed** starts a full investigation and changes the active seed. Use Notebook to return to an earlier assignment.

| Universe | Puzzle | What to decide |
| --- | --- | --- |
| 01 Altered Gravity | Gravity relay | Predict a pull after both source mass and separation change. |
| 02 Nonlinear Inertia | The first slowdown | Identify the first dial speed that reduces acceleration by at least 10%. |
| 03 Hidden Drag | Drag lock | Compensate for a speed change by adjusting density. |
| 04 Opposing Forces | Balance point | Predict the force direction, probe inside the interval and narrow it to one eighth of its original width. |
| 05 Nonlinear Oscillations | The timing limit | Find the first dial amplitude whose period falls past the detection threshold. |
| 06 Invisible Fields | Null the field | Minimize vertical force at a nonzero charge. |
| 07 Dispersive Waves | Crest rendezvous | Match a reference crest speed after a change in tension. |
| 08 Quantum Passage | Through the barrier | Tune width to a target transmission fraction. |
| 09 Collective Order | The sharpest drop | Locate the largest observed drop across equal thermal energy steps. |
| 10 Unification | Reverse orbit | Use a pair of opposite launches to predict a reversal at another radius. |

### Interpreting the evidence

Practice instruments show rounded ideal means. The full laboratory retains its noise, gain error, measurement budget, blind forecasts and scoring. For tuning tasks, success means finding the closest attainable setting on the finite dial. A perfect match may be impossible. A sampled steepest drop at nonzero bias identifies a crossover region. It does not establish a singularity.

In Balance point, the instrument rechecks a pair of opposite-sign settings from a sealed report if both measurements cleared twice their noise, shared gain and left room to refine the interval. Otherwise it starts at the practice limits. The fine dial steps by 0.00625 m. You can narrow the interval even after predicting the wrong sign. This rewards updating a belief from contrary evidence. In The timing limit, the fixed clock error is 0.5% of the reference period per timing. The comparison uses twice the combined standard error of two independent timings.

## Choose an opponent

In **Predict**, choose an opponent before the reveal or before submitting, or clear **Challenge the AI**. The AI is a local, deterministic model selector. It sees the same readings and case coordinates as the student. No answer, student forecast or interval is an input to selection. After sealing, open **How did the AI choose?** to inspect the ranking. The downloaded report also records the comparison.

Every strategy screens the same eight candidate fits. A candidate must be estimable on the full data, produce physically admissible forecasts at the three target settings and permit validation. For current labs, validation omits one distinct setting at a time with all its replicates. If no candidate survives, the AI uses the sample mean constrained to the physical domain. Lower loss wins. Identical rounded predictive indices yield a tie.

- **Experimentalist** is the default for new labs. It emphasizes settings where the eligible models disagree. For each omitted group, divide the absolute miss against its mean by the combined standard error of that mean. Weight the result by one plus the natural logarithm of one plus the spread of candidate forecasts in standard errors, capping that extra weight at six. Minimize the weighted mean.
- **Theorist** adds a complexity penalty to grouped mean absolute error (MAE). Each fitted coefficient costs 0.15 times the average of |reading| + σ, divided by the square root of the number of groups.
- **Skeptic** minimizes the worst absolute miss against an omitted group mean in standard error units.
- **Statistician** minimizes grouped MAE. Older records without an opponent choice retain this rule and their original validation grouping.

These are comparison strategies, not independent experiments. They can choose the same fit and can all fail together. The grade and predictive index use the same rubric for every opponent. Scores on different seeds or difficulty levels need context. A personal best is a private comparison within a universe on this device.

## Research career

Progress lists eight milestones covering controlled measurements, falsification, predictive accuracy, interval quality, student-defined models, practice and breadth. Earn each once. Thresholds are 0, 1, 2, 3, 5 and 7 milestones for Research Apprentice, Experimental Scientist, Theoretical Physicist, Senior Researcher, Principal Investigator and Universe Architect. No achievement requires daily attendance, sound, playing the AI or a specific number of minutes online.

**Discovery sounds** are off initially. Enable them in Settings to hear a brief tone for selected events. Visual feedback respects reduced motion. A three-standard-error signal on the latest reading is an exploratory flag. Multiple comparisons, systematic errors or a poor choice of model may explain an apparent effect. Check by repeating the experiment.

## Reproducibility and limits

Run `pnpm test`, `pnpm pilot`, `pnpm build` and `pnpm browser`. The automated checks include 1,000 seeded practice rounds, opponent selection and score invariance, all ten laboratory reports, all ten puzzles, saved progress, keyboard focus and representative accessibility scans. They test reachability and behavior. They cannot establish voluntary replay or educational impact.

For a human pilot, offer a clear choice to finish, save or play again without assessment consequences. With consent, record voluntary starts and completions separately from course requirements. On another seed, check the reasoning behind a measurement choice and its predictive accuracy. Ask about frustration and ease of stopping.
