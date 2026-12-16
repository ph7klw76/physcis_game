# Teaching with The Unknown Universe

## Preparation

Students should know dimensional analysis, curves, residuals and the meaning of a standard deviation. Allow a short first visit to the Field guide. Choose a seed in Settings and generate an assignment link from Instructor resources. Use one fresh browser profile per learner. The same seed and world reproduce the constants. The observation sequence also depends on the run order, instrument and difficulty. A previously started lab retains its progress and difficulty.

Adaptive starts world 01 with guidance. For new worlds it uses up to three completed lower-numbered worlds on this seed, nearest first. It selects Guided if their mean is below 55 or the nearest predictive index is below 35. Expert requires at least two reports, mean ≥80 and each predictive index ≥65. Otherwise it chooses Standard. These are provisional gameplay thresholds. Guided adds a hint. Levels change noise and credit limits. Choose Standard and a fresh seed for common assessments.

## Using the films in class

The [screening room](https://ph7klw76.github.io/physcis_game/screening.html) includes both endings of every mission. Select a universe and choose **Briefing**, **On hold** or **Cleared**. The address is a link to that clip. Keep the outcome videos for the debrief if students are playing for the first time. You can use captions, open a transcript or download the video and English subtitle track. The library does not open a student's lab.

One discussion prompt is to pause the film just after an instrument reading and ask what the scene suggests, what the instrument measures, and what additional evidence could distinguish competing explanations. The equipment and crew shots illustrate a fictional story. The numerical diagrams use a separate demonstration seed. A successful ending reflects the game's forecast and coverage criteria, which do not by themselves establish scientific validity.

## Seminar plan

Use 5 minutes for a sketch, 15 minutes to investigate, 10 minutes to challenge a model, 10 minutes for transfer predictions and 10 minutes to exchange critiques. Ask for an exported report and CSV. Compare learners using identical versions, seeds and difficulty. Ask students to justify which data would change their minds.

| World | Evidence to seek | Transfer question |
| --- | --- | --- |
| 01 | Repeated ratios at fixed mass | Would rescaling mass change the distance dependence? |
| 02 | Response to the same force at several speeds | Can the low-speed rule predict a fast probe? |
| 03 | Speed sweeps at different densities | Could an additive offset mimic the observed scaling? |
| 04 | Opposite signs around a zero | Is a displaced pair restored or driven away? |
| 05 | Small and large releases | How should a second mass affect a timing calibration? |
| 06 | Paired velocity and charge reversals | What survives averaging opposite launches? |
| 07 | Phase speed across the spectrum | Predict which packet disperses faster and defend the approximation. |
| 08 | Width sweeps repeated at another energy | Where would a thick-barrier model fail? |
| 09 | A weak-field transition and a stronger-field control | How could a finite sample change the inference? |
| 10 | Radius sweeps at paired signed speeds | Can a single term explain the even and odd parts? |

## Reading a report

A frozen test preserves the two pre-registered forecasts and the actual reading, even if the class later corrects the instrument. A standard reading costs one credit. Precision costs two and reduces random scatter threefold. Calibration costs one, removes the common gain from the series and does not erase random noise.

In new investigations the screen compares each miss with twice the quadrature sum of the new reading's nominal random σ and the standard error of that fitted prediction. This is a diagnostic under the fitted model. It excludes model inadequacy, shared gain, hand-tuned parameter error and selection effects. Both models can survive, or both can fail. Have students justify their verdict, explicitly select the revised fit to assess and explain their 80% intervals. Revealing the cases freezes the experiment and models. They can still edit predictions and notes. Once the report is sealed, students may reveal the law and compare it with their own explanation. The law is omitted from downloads.

For a pre-test fit with n readings and p fitted parameters, define r as the square root of the sum of squared residuals in units of instrument σ divided by max(1,n−p). Support is min(1,2/r), capped at 0.5 if distinct settings do not outnumber parameters. It measures compatibility with the preliminary observations, not a probability. A manually specified formula is treated as fixed.

- Experiment design awards 5 for the world's research task, 2 for changing x alone, 3 for changing z alone and 2 for an exact replicate. Up to 3 more reward budget efficiency, with full credit through seven credits spent and a linear decline to zero at exhaustion.
- Hypothesis earns six times the preferred model's prior support plus 9/(1+d/4+c), where d is its absolute frozen miss in combined σ units. The edition 3 penalty c = 0.5 ln(√(1+(SE/σ)²)) increases with forecast imprecision relative to the instrument. This is a heuristic, separate from the diagnostic screen. Edition 2 uses c = 0. Fixed formulas carry no fitted SE, so check manually chosen parameters closely.
- Mathematical fit earns M exp(−4 RMS) for the selected revised model. RMS uses residuals divided by absolute observation plus a world-specific floor. For edition 3, M = 6 + 4.5 min(1,2X) + 4.5 min(1,4Z). X and Z are the largest fractions of each axis tested while holding the other fixed. Edition 2 uses M = 15. A local model can be scientifically valuable even if the game awards fewer points. Ask if extrapolation is justified and compare grouped held-out MAE.
- Falsification earns 7 for a verdict consistent with the two-sigma screen. For design it earns up to 8 times the weaker prior support. Full separation credit requires a split of at least four times the larger combined σ. Smaller splits receive proportional credit.
- Uncertainty earns 3 for calibration and 12/(1+mean interval score). The 80% interval score adds full width to ten times the distance outside the interval and divides by absolute truth plus the world floor. Very wide intervals lose credit.
- Blind prediction earns up to 25. Each case contributes exp(−3 absolute error / (absolute truth + floor)) to the mean predictive index expressed as a percentage. The final point is beyond the x domain. The AI selects among eight built-in regressions that are defined and physically admissible at the targets. Four [opponent strategies](replay.md) rank fits using different losses on omitted settings. Each distinct setting is held out together with all its repeats in current labs. If none qualifies it uses a training mean constrained to the physical domain. It has no access to the answers. The duel does not alter the grade.

Edition 3 mission calculations pool replicates at identical controls with weights 1/σ². The mean has nominal random SE equal to the inverse square root of the sum of weights. For two different settings the difference combines the two mean errors in quadrature. Derived mission estimates use first-order error propagation with fixed controls. A percentage change has error in percentage points. The crossing error omits curvature. These errors exclude gain and selection of extreme pairs. A mission badge records the requested evidence pattern, even if the inference remains uncertain. Pooling can change whether the evidence satisfies the task.

Progress splits interval coverage by target location across all reports on the device. Reports and cases are dependent and levels can differ. A few cases cannot demonstrate calibration. The game's interval points depend on the actual response scale, so use actual coverage and width as separate diagnostics. See the [simulated pilot](simulated-pilot.md) for the audit and limitations.

Components are rounded. The floors are defined in src/physics.ts and prevent singular relative errors near zero. Credits are reserved so repeated readings cannot exhaust the mandatory test budget. A high score can still reflect a lucky guess or a weak rival. Examine the claim, experiment and revision together.

### Returning learners

Previously sealed investigations retain the original rubric and opponent. Existing drafts retain their original sensor stream and design rubric. Already frozen tests keep their original verdict rule. Start a fresh seed to use the full new rubric. The graph can isolate a single z value without changing the fitting data. Ask students to compare the response and residual views and to explain the difference between in-sample RMSE and held-out MAE.

## Human review

Grade each of four dimensions from 0 to 3, separately from the automated score. Review originality of mechanism, control of confounding, use of falsifying evidence and a follow-up that separates remaining alternatives. Use 0 for missing, 1 for an unsupported assertion, 2 for a quantitative argument and 3 for a reasoned alternative with limitations. For example, a student who says both curves agree should identify their separation relative to noise, then propose a new regime where they diverge. Require a fresh seed for reassessment. Avoid using the score as a psychometric measure or a sole high-stakes grade.

## Optional practice

The [ten quick puzzles](replay.md) use ideal means to isolate a reasoning task. They do not contribute to grades. Starting practice at the atlas uses independent conditions. Starting from a sealed report allows the first round to revisit that universe. Discuss which regularities might fail with instrument noise. Ranks and optional AI match results should stay outside grading.
