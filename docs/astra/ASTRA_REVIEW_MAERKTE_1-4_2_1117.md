> Note added after the re-check: the remaining P2 (m4-i3, second follow-up) was fixed afterwards by the lead's agent.

**Seven findings are fixed; finding 5 is partly fixed.** I checked both German and English wording, recalculated the counterexamples, and reviewed the changes against `ff1d3d5`.

1. **Fixed — Conditional expectations versus linear forecasts.**  
   `m3-fallen` cards 5/11, `meanRevTask`, `bridgeForecast`, and the related desk card now explicitly assume that the conditional expectation “depends linearly” / “hängt linear … ab”. The explanation distinguishes this from the best linear forecast. My original distribution still gives correlation **0.25**, conditional mean **€1,970.82**, and linear forecast **€1,300**, but it fails the newly stated linearity assumption. The keys are now justified.

2. **Fixed — Noisy-signal intercept.**  
   `m3-i3` now specifies zero means for \(x,u,\varepsilon\) in both languages and restricts MSE optimality to **linear** forecasts. Recalculation gives slope **0.32**, intercept **0**, forecast **3.2 ticks**. The original nonzero-mean example still gives intercept **1.8** and forecast **5**, but is explicitly excluded. The additional conditional-expectation claim under independent normal \(x,u\) is correct.

3. **Fixed — Bridge interval omitting intercept uncertainty.**  
   `bridgeImpactLow` now asks for the **difference from a balanced minute**, explicitly using a normal approximation in DE/EN. The intercept cancels. Seed 42 retains the correct difference-interval endpoint **0.809333**; **0.747900** remains the endpoint for the different, mean-response question under the earlier additional assumptions. The revised explanation and distractors consistently describe the difference.

4. **Fixed — Unqualified regression identities.**  
   `m3-guete` now qualifies the identities with a fitted intercept and, where relevant, in-sample evaluation, in both languages. It explicitly contrasts through-origin regression. Re-running the original example gives slope **0.8**, residual sum **0.6**, and centred \(R^2=-2.6\), versus \(\rho^2=1\): precisely the exception now explained.

5. **Partly fixed — Positive measured Roll autocovariance.**  
   `m4-i3` now correctly allows sampling noise. However, its final sentence still claims that remaining positive after more data proves model failure: “Bleibt die Schätzung auch dann positiv, passt das Modell nicht” / “if the estimate stays positive even then, the model does not fit.”

   **Remaining P2 — [maerkte-4.js:2445](C:/Stochastic_Learning_work/app/js/content/maerkte-4.js:2445).** Under the original valid model, the possible sample \((-4,-2,0,2,4)\), with all trades at the ask, has globally centred lag-one covariance **3.2**. Appending five \(+4\) increments gives **5.2**; extending to 100 observations gives **0.7756**. These finite samples all have positive probability under the model. Replace the categorical conclusion with evidence of misspecification **after accounting for sampling uncertainty**, or explicitly describe an asymptotic population limit.

6. **Fixed — Missing inference assumptions.**  
   The new assumptions card precedes the formulas and covers conditional zero mean, constant variance, independent errors, and normality for exact small-sample t inference in DE/EN. Intervals are labelled normal approximations. Independent enumeration reproduces **4.5** versus **1.833333**. The new **B** key is supported: its outer/inner residual mean squares are **1.7802/0.0570**, versus **1.0459/1.1027** for A. Both residual sets sum to zero and are orthogonal to \(x\), validating the distractor explanation.

7. **Fixed — Volatility comparison.**  
   Blue now computes \(\sqrt{\operatorname{mean}(RV)}\); orange represents \(\sqrt{E[RV]}\). DE/EN labels and `bounceTask` match this distinction. The original **0.959369% versus 1%** calculation remains correct for averaging individual roots. In Edge, every blue coordinate exactly matched my independent RMS calculation from the grey points, in both modes and languages.

8. **Fixed — Stricter-test power.**  
   `m2-i3` now specifies normal, unit-standard-deviation signal statistics and the same statistic/data in both languages. Independent integration gives **12.2581%** power and **84.4914%** real hits, consistent with the displayed rounded calculation. The former **28.0590%** alternative is excluded.

**No additional substantive problems found in the fixes.** The prescribed tests passed **54/54**; 1,000 independent generator arithmetic/distractor checks passed. Both changed widgets rendered at 320 px without browser errors. Checkout unchanged; audit-started processes stopped.
