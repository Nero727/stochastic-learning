The arithmetic is generally reliable, but I would fix the findings below before treating levels 1–4 as a textbook substitute for unsupported study. The main answers to all twelve interviews match my independent calculations, as do the sampled card and generator keys. The important defects are concentrated in regression: conditional expectations, intercept uncertainty and the conditions behind standard formulas. Level 4 also contains a false conclusion about rejecting Roll’s model and a misleading volatility reference curve. The progression is broadly manageable, but regression inference needs an explicit assumptions step.

Findings, ranked by severity:

1. **P1 — Correlation does not determine the conditional expectation.**  
   **Locations:** `m3-fallen`, cards 5 and 11; [maerkte-3.js:2039](C:/Stochastic_Learning_release/app/js/content/maerkte-3.js:2039), `meanRevTask`; also `bridgeForecast`.

   These questions give means, standard deviations and correlation, then ask what to expect conditional on an observed value. Those inputs determine the **best linear forecast**, but generally not the conditional mean. Card 5 explicitly says the result follows from correlation alone.

   **Independent verification:** Three equally likely January/February profit pairs, approximately  
   `(-200, 1370.82), (1000, -341.64), (2200, 1970.82)`, have both means €1,000, equal variances and correlation 0.25. Given January €2,200, February is €1,970.82—not the keyed €1,300.

   **Fix:** Ask for the best linear forecast, or explicitly assume a linear conditional mean/joint normality. Explain that regression towards the mean is a property of the linear prediction under the stated moment information.

2. **P1 — The noisy-signal interview drops an unspecified intercept.**  
   **Location:** `m3-i3`, first follow-up; [maerkte-3.js:2336](C:/Stochastic_Learning_release/app/js/content/maerkte-3.js:2336).

   The main slope answer, 0.32, is correct. The follow-up’s forecast `0.32 × 10 = 3.2` is not determined by the prompt, which specifies standard deviations and independence but no means. Its claim about minimising forecast MSE also needs the restriction “among linear forecasts”.

   **Independent verification:** Let \(x\sim N(10,16)\), \(u\sim N(0,9)\), and independent, zero-mean noise \(\varepsilon\). All stated conditions hold. The regression has slope 0.32 and intercept \(5-0.32(10)=1.8\). At \(\tilde x=10\), the conditional forecast is **5 ticks**, not 3.2.

   **Fix:** Specify zero means and distinguish the best linear forecast from the unrestricted conditional expectation.

3. **P1 — The bridge’s interval for the expected price move omits intercept uncertainty.**  
   **Location:** [maerkte-3.js:2130](C:/Stochastic_Learning_release/app/js/content/maerkte-3.js:2130), `bridgeImpactLow`.

   The key multiplies the slope interval by the imbalance. For the fitted-intercept regression taught in this level, the mean-response standard error is
   \[
   s_e\sqrt{1/n+(x_0-\bar x)^2/S_{xx}},
   \]
   not simply \(x_0\,SE(\hat\beta)\). The task supplies neither the fitted intercept nor \(\bar x\).

   **Independent verification:** Seed 42 gives \(n=226,\hat\beta=0.0333,s_e=2,s_x=20,x_0=40\), with key **0.809333**. Even granting \(\hat\alpha=\bar x=0\), the normal-approximation lower endpoint is **0.747900**.

   **Fix:** Ask for the slope-based *difference* between expected moves at two imbalances, or supply the missing quantities and use the mean-response interval. A regression constrained through the origin requires its own estimation formulas.

4. **P1 — “Always” statements about \(R^2\) omit the fitted-intercept condition.**  
   **Locations:** `m3-guete`, cards 3, 5 and 6; especially [maerkte-3.js:956](C:/Stochastic_Learning_release/app/js/content/maerkte-3.js:956).

   Residuals summing to zero, \(0\le R^2\le1\), and \(R^2=\rho^2\) are presented without qualification. They apply here to in-sample ordinary least squares **with a fitted intercept**. This matters because lesson 1 explicitly taught regressions through the origin.

   **Independent verification:** Fit \(y=bx\) to \((1,2),(2,1)\). Then \(b=0.8\), residual sum \(0.6\), SSE \(=1.8\), SST \(=0.5\), hence the displayed centred definition gives \(R^2=-2.6\), while \(\rho^2=1\).

   **Fix:** State the intercept and in-sample conditions, and briefly contrast the earlier through-origin case.

5. **P1 — Positive measured autocovariance does not prove Roll’s assumptions failed.**  
   **Location:** `m4-i3`, second follow-up; [maerkte-4.js:2438](C:/Stochastic_Learning_release/app/js/content/maerkte-4.js:2438).

   The answer correctly says the raw square-root estimator is unavailable, but incorrectly concludes that an assumption is violated. Sampling noise can produce positive empirical autocovariance under the model itself. This is also established in [Harris’s analysis of the Roll estimator](https://onlinelibrary.wiley.com/doi/abs/10.1111/j.1540-6261.1990.tb03704.x).

   **Independent verification:** Take independent, equally likely mid-price increments from \(\{-4,-2,0,2,4\}\), a constant spread and independent fair trade signs. The possible sample with increments \(-4,-2,0,2,4\) and all trades at the ask has **positive** sample lag-one covariance, despite satisfying every model assumption.

   **Fix:** Say “sampling uncertainty or model misspecification”; distinguish population covariance from its estimate.

6. **P2 — Regression inference conditions are not taught before the formulas are used.**  
   **Location:** `m3-unsicherheit`, cards 5–9, and its SE/t/CI generators.

   The level introduces the conventional slope SE and significance conclusions without explaining zero conditional error mean, constant error variance and uncorrelated errors. Exact small-sample t inference additionally needs normal errors. The duplication interview addresses dependence later, but does not cover the other conditions. These are standard [regression assumptions](https://online.stat.psu.edu/stat501/Lesson04).

   **Check:** With fixed \(x=(-1,0,1)\) and independent error variances \((9,1,9)\), the true slope variance is **4.5**; the expected conventional squared SE is only **1.8333**.

   **Fix:** Add an assumptions card before inference, a residual-pattern counterexample, and label the 1.96 intervals explicitly as normal approximations.

7. **P2 — The volatility widget compares different quantities as though their expectations agree.**  
   **Locations:** [maerkte-4.js:772](C:/Stochastic_Learning_release/app/js/content/maerkte-4.js:772), `sigExpected`; lines 829 and 832 in `signatureSim`; related wording in `bounceTask`.

   The orange “expected” curve is \(\sqrt{E[RV]}\), while the blue average estimates \(E[\sqrt{RV}]\). These differ by Jensen’s inequality. Consequently, increasing the number of simulated days does not make the blue average converge to the purported expectation.

   **Check:** At 60-minute sampling there are six independent Gaussian mid-price increments. With true volatility 1%, the average measured volatility converges to
   \[
   \frac{15\sqrt\pi}{16\sqrt3}\%=0.95937\%,
   \]
   whereas the reference remains 1%.

   **Fix:** Compare average realised variances before taking square roots, or label the reference accurately and explain the downward bias. Remove “on average” where a task specifically requests the square root of expected variance.

8. **P2 — A stricter test’s power is not determined by the information supplied.**  
   **Location:** `m2-i3`, second follow-up.

   Knowing 50% power at the 5% threshold does not determine power at the 0.25% threshold. The answer silently assumes a unit-variance normal shift under the alternative.

   **Check:** Both \(N(1.64,1)\) and \(N(1.64,4)\) exceed 1.64 with probability 50%, but exceed 2.81 with probabilities approximately **12%** and **28%**, respectively.

   **Fix:** Supply \(Z\mid\text{real signal}\sim N(1.645,1)\), explicitly retaining the same statistic on the same data, before asking for the stricter power.

I checked the authoring rules, upgrade rationale, syllabus and market-making thread; read all **239 cards across 20 lessons**, the four bridges, generator implementations, and all twelve interviews including follow-ups. I independently recomputed **115 numeric card keys**, all **12 main interview answers**, and one rendered example from each of **52 practice generators and 12 bridge generators**. Calculations included binomial enumeration, likelihood differentiation, least-squares identities, covariance decompositions, compounding and drawdown scans. Agreement with an intended formula does not resolve the underdetermination identified above.

The full suite passed **735/735 tests**. In headless Edge at 320 px, all **39 card widgets** rendered, and all **18 simulations** reached completion within ten primary-button clicks, with no browser errors. This was a widget smoke test, not a complete walkthrough of every page, theme, control state or German translation. Generator arithmetic was sampled, not exhaustively verified across seeds. Scratch files stayed in OS temp; the checkout remained unchanged and `git status --short` was clean.

The highest-value improvements beyond these fixes would be:

- **S:** Put essential model conditions directly on graded cards and generated tasks.
- **M:** Add one lesson segment contrasting linear prediction, conditional expectation, mean-response intervals and prediction intervals.
- **M:** Add a dependent-return example showing when Sharpe annualisation and the \(1/\sqrt{\text{years}}\) uncertainty approximation fail.
- **M:** Add a small chronological backtest exercise covering overlapping labels, repeated holdout use and survivorship bias.
