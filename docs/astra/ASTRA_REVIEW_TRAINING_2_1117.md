**Four findings are fixed; mixed review is partly fixed.** I also reproduced one new feedback issue. The three permitted test files passed **96/96 tests**. I made no checkout changes or installations.

1. **Calibration — Fixed.**  
   [calibration.js:853](C:/Stochastic_Learning_work/app/js/features/calibration.js:853) now evaluates probability mass. My independent integer recursion again gives
   \[
   P(4\le L_{50}\le5)=577385783693163/2^{50}=51.282159\%.
   \]
   Four such intervals produce no overconfidence warning, including in Edge. The displayed [4,6] interval is now an *equal-tailed reference*. Aggregate scoring also accounts for its 66.208065% coverage: 662 hits in 1,000 reference intervals now yields “consistent,” with an expected range of 637–687.

2. **Mixed review — Partly fixed; P2 remains for saved sessions.**  
   [review.js:206](C:/Stochastic_Learning_work/app/js/features/review.js:206) correctly excludes Probability 5 when only `w5-streuung` is complete: seed 1 now generates zero tasks. Completing all six lessons makes it eligible.

   However, [review.js:253](C:/Stochastic_Learning_work/app/js/features/review.js:253) checks saved sessions for structural validity without rechecking eligibility. I generated a legitimate session using `main`’s code, with Probability 1 passed and only `w5-streuung` completed, then loaded it under the fixes. Edge offered **Continue the session** and displayed an untaught distribution question from Probability 5. Recording a wrong answer still reduced its interval **8 → 1 days**.

   **Suggested fix:** Revalidate pending slots against `workedOn` before resuming or grading; defer ineligible tasks without penalizing their schedules.

3. **Inventory benchmark — Fixed.**  
   [market-view.js:978](C:/Stochastic_Learning_work/app/js/features/market-view.js:978) now explains independent clipping, the resulting displacement from the reservation price, the inventory limit, and at most one fill per side per step. Recalculating \(t=3,q=3\) still gives executed width **2.552261**, versus symmetric width **1.864523**, and centre shift **−1.276131**, versus reservation-price shift **−1.62**. The explanation now accurately describes these differences.

4. **Number sprint — Fixed.**  
   [sprint.js:118](C:/Stochastic_Learning_work/app/js/features/sprint.js:118) enforces the requested format; [sprint.js:690](C:/Stochastic_Learning_work/app/js/features/sprint.js:690) suppresses the conversion preview. In Edge, seed 39 produced “7/10 as a decimal.” Typing `7/10` displayed format guidance; Enter left the score at **0 points, 0 correct**. Entering `0.7` awarded **1 point, 1 correct**.

5. **Updating’s unconditional fill rule — Fixed for the reported case.**  
   [market-view.js:676](C:/Stochastic_Learning_work/app/js/features/market-view.js:676) now explains informativeness conditionally. Independent enumeration again gives **867/79 = 10.974684** after the pass at 10–12. A subsequent buy at 10–12 leaves that value and the optimal quote unchanged. The new feedback explicitly identifies the buy as uninformative noise.

**New P2 — Updating mistakes a tie-break change for a change in quote optimality.**  
[market-view.js:696](C:/Stochastic_Learning_work/app/js/features/market-view.js:696), [market.js:602](C:/Stochastic_Learning_work/app/js/features/market.js:602).

Reproduction: updating seed **14**, quotes **8–10, 8.5–10.5, then 7–9 four times**. Edge’s final debrief says: “The best market moves from 8.5 at 10.5 to 9 at 11,” and counts this as a changed best market.

My independent enumeration gives posterior support \(\{9,10\}\), with \(P(10)=125/152\). **Both quotes still earn exactly 0.75**, the maximum possible expected profit. Only the tie-break favouring a centre nearer fair value changed. This incorrectly suggests the earlier quote ceased to be optimal.

**Suggested fix:** Evaluate the previous optimal quote under the new posterior. If it still attains maximum expected profit, report that it remains optimal and describe the newly selected quote as an equally optimal alternative.
