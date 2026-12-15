# Teaching with The Unknown Universe

## Preparation

Students should know dimensional analysis, curves, residuals and the meaning of a standard deviation. Allow a short first visit to the Field guide. Choose a seed in Settings and generate an assignment link from Instructor resources. Use one fresh browser profile per learner. The same seed and world reproduce the constants. The observation sequence also depends on the run order, instrument and difficulty. A previously started lab retains its progress and difficulty.

Adaptive mode starts world 01 with guidance. Other new worlds use Standard by default. A completed preceding world below 55/100 selects Guided, 80 or higher selects Expert. Guided adds a hint. Levels change noise and credit limits. Choose Standard and a fresh seed for common assessments.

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

All measurement bars denote one instrument standard deviation. An initial unknown gain affects every reading. Calibration costs one credit and corrects the series retrospectively. A frozen test retains what the learner actually saw. Precision costs two credits and reduces random noise by a factor of three. At least three distinct primary settings and one unseen pair are required. A two-sigma screen checks each frozen prediction. Both plausible and neither are legitimate outcomes. This deliberately simple screen omits parameter uncertainty and multiple-testing corrections.

- Experiment design earns up to 15 from distinct input settings and remaining budget. Diversity saturates at four x values and three z values.
- Hypothesis earns up to 15 from the preferred precommitted model’s absolute test miss in sigma units, d. Its score is 15/(1+d/4).
- Mathematical fit earns up to 15 from the revised model by 15 exp(−4 RMS), using residuals scaled by absolute observation plus a world-specific floor. The fit uses B for a B verdict and A otherwise. Refit A after an inconclusive test.
- Falsification earns 8 for a split of four sigma or larger, proportional below that, and 7 for classifying both frozen predictions consistently with the two-sigma screen.
- Uncertainty earns 3 for calibration and 12/(1+mean interval score). The 80% interval score adds full width to ten times the distance outside the interval and divides by absolute truth plus the world floor. Very wide intervals lose credit.
- Blind prediction earns up to 25. Each case contributes exp(−3 absolute error / (absolute truth + floor)) to the mean predictive index expressed as a percentage. The final point is beyond the x domain. The AI chooses the valid ordinary regression with least leave-one-out absolute error, or the training mean if none qualifies. It has no access to the answers. The duel does not alter the grade.

Components are rounded. The floors are defined in src/physics.ts and prevent singular relative errors near zero. Credits are reserved so repeated readings cannot exhaust the mandatory test budget. A high score can still reflect a lucky guess or a weak rival. Examine the claim, experiment and revision together.

## Human review

Grade each of four dimensions from 0 to 3, separately from the automated score. Review originality of mechanism, control of confounding, use of falsifying evidence and a follow-up that separates remaining alternatives. Use 0 for missing, 1 for an unsupported assertion, 2 for a quantitative argument and 3 for a reasoned alternative with limitations. For example, a student who says both curves agree should identify their separation relative to noise, then propose a new regime where they diverge. Require a fresh seed for reassessment. Avoid using the score as a psychometric measure or a sole high-stakes grade.
