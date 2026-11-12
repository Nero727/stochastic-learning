/* Interview problems for the area Stochastische Prozesse / Stochastic Processes: three open problems per level, rising in difficulty (schema: docs/AUTHORING.md, "Interview problems"). */
(function (SL) {
  'use strict';

  const T = String.raw;
  const L = SL.L;
  const { tex, num, pct, fixed } = SL.fmt;
  const AREA = 'prozesse';

  // ---------- Helpers ----------

  // Inside TeX: "=" when the decimal shown is exact, "\approx" when it is rounded.
  const eq = (x, digits) => (Math.abs(Number(x.toFixed(digits)) - x) < 1e-9 ? '=' : T`\approx`);
  // A value for TeX with the sign in front: "= 0.75" or "\approx 0.604".
  const is = (x, digits) => eq(x, digits) + ' ' + tex(x, digits);
  // Inline TeX, e.g. for answerText.
  const m = (s) => T`\(` + s + T`\)`;
  const sum = (list) => list.reduce((s, x) => s + x, 0);
  const fact = (k) => (k <= 1 ? 1 : k * fact(k - 1));
  const choose = (n, k) => fact(n) / (fact(k) * fact(n - k));
  // Poisson probabilities P(N = k) and P(N ≤ k) for the mean mu.
  const pois = (mu, k) => Math.exp(-mu) * Math.pow(mu, k) / fact(k);
  const poisCdf = (mu, k) => sum(Array.from({ length: k + 1 }, (_, j) => pois(mu, j)));
  // Binomial probability P(X = k) for n trials with success probability p.
  const binom = (n, k, p) => choose(n, k) * Math.pow(p, k) * Math.pow(1 - p, n - k);
  // German separates vector entries with semicolons so they cannot be mixed up with decimal commas.
  const SEP = L(T`;\ `, T`,\ `);
  const vec = (v, d) => '(' + v.map((x) => tex(x, d)).join(SEP) + ')';
  const mat = (M) => T`\begin{pmatrix}` + M.map((r) => r.map((x) => tex(x)).join(' & ')).join(T` \\ `) + T`\end{pmatrix}`;
  const mul = (A, B) => A.map((row) => B[0].map((_, j) => sum(row.map((x, k) => x * B[k][j]))));
  // Solves A x = b by Gaussian elimination (small systems of first-step equations); the result
  // loses floating-point dust (9.999999999999993 becomes 10).
  function solve(A, b) {
    const M = A.map((row, i) => row.concat([b[i]]));
    const n = b.length;
    for (let c = 0; c < n; c++) {
      for (let r = 0; r < n; r++) {
        if (r === c) continue;
        const f = M[r][c] / M[c][c];
        for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
      }
    }
    return M.map((row, i) => Number((row[n] / row[i]).toPrecision(12)));
  }
  // Money in running text: "1,40 €" / "€1.40".
  const eur = (x) => L(fixed(x, 2) + ' €', '€' + fixed(x, 2));
  // Registers a level's problems; numeric answers lose floating-point dust (0.33000000000000007 becomes 0.33).
  const register = (n, problems) => SL.registerInterview(AREA, n, problems.map((p) =>
    (typeof p.answer === 'number' ? Object.assign(p, { answer: Number(p.answer.toPrecision(15)) }) : p)));

  // ---------- Level 1: Poisson – Ankünfte zählen ----------

  // Two busy minutes: the counts of two disjoint minutes are independent Poisson(1.5).
  const LAM1 = 1.5;
  const busy = 1 - Math.exp(-LAM1);                                    // one minute with at least one fill, 0.777
  const busyTwo = busy * busy;                                         // 0.604
  const busyTogether = 1 - Math.exp(-2 * LAM1);                        // at least one in the two minutes together
  const oneEach = Math.pow(pois(LAM1, 1), 2);                          // exactly one in each minute
  const oneEmpty = 2 * Math.exp(-LAM1) * busy;                         // exactly one of the two minutes empty
  const emptyIn10 = 1 - Math.pow(busy, 10);                            // some empty minute among ten

  // The lost timestamps: given N(4) = 6, the count of the first minute is binomial(6, 1/4); λ cancels.
  const LAM2 = 1.5;
  const TOT = 6;
  const K2 = 2;
  const share = 1 / 4;
  const lostNum = choose(TOT, K2) * Math.pow(3, TOT - K2);            // 15 · 81 = 1215
  const lostDen = Math.pow(4, TOT);                                    // 4096
  const lost = binom(TOT, K2, share);                                  // 1215/4096
  const lostIgnore = pois(LAM2, K2);                                   // P(N(1) = 2) without the log
  const lostNoCoef = Math.pow(share, K2) * Math.pow(1 - share, TOT - K2);
  const lostJoint = pois(LAM2, K2) * pois(3 * LAM2, TOT - K2);         // joint, not yet conditioned
  const firstEmpty = Math.pow(1 - share, TOT);                         // 729/4096

  // Two overlapping windows [0, 2] and [1, 3] at λ = 1: three disjoint minutes A, B, C with A = C = 2 − B.
  const p1 = (k) => pois(1, k);
  const cases = [0, 1, 2].map((b) => p1(b) * p1(2 - b) * p1(2 - b));  // B = 0, 1, 2
  const caseFactors = cases.map((c) => c / Math.exp(-3));              // 0.25, 1, 0.5 (times e^{-3})
  const overlap = sum(cases);                                          // 1.75 e^{-3}
  const overlapFactor = overlap / Math.exp(-3);
  const overlapIndep = Math.pow(pois(2, 2), 2);                        // windows wrongly treated as independent
  const overlapOne = pois(2, 2);
  const overlapMissing = cases[0] + cases[1];                          // the case B = 2 forgotten
  const sameCount = sum(Array.from({ length: 20 }, (_, k) => p1(k) * p1(k)));   // P(A = C)

  register(1, [
    {
      id: 'sp1-i1',
      title: L('Zwei belebte Minuten', 'Two busy minutes'),
      difficulty: 1,
      tags: ['distribution', 'market-making'],
      prompt: L(T`<p>Marktorders treffen deine Quote als Poisson-Prozess mit \(\lambda = ${tex(LAM1)}\) pro Minute. Wie wahrscheinlich bekommst du in <em>jeder</em> der nächsten beiden Minuten mindestens einen Fill?</p>`,
        T`<p>Market orders hit your quote as a Poisson process at \(\lambda = ${tex(LAM1)}\) per minute. How likely is it that you get at least one fill in <em>each</em> of the next two minutes?</p>`),
      answer: busyTwo,
      answerText: m(T`\big(1 - e^{-${tex(LAM1)}}\big)^2 ` + is(busyTwo, 3)),
      mistakes: [
        { value: busyTogether, message: L('Das ist „mindestens ein Fill in den zwei Minuten zusammen“. Dabei darf eine der beiden Minuten leer bleiben.', 'That is “at least one fill in the two minutes together”. It allows one of the two minutes to stay empty.') },
        { value: busy, message: L('Das gilt für eine Minute. Die zweite Minute braucht ebenfalls mindestens einen Fill.', 'That is for one minute. The second minute needs at least one fill as well.') },
        { value: oneEach, message: L('Das ist „genau ein Fill“ in jeder Minute. Gefragt ist „mindestens einer“.', 'That is “exactly one fill” in each minute. The question asks for “at least one”.') }
      ],
      hints: [
        L('Die beiden Minuten überlappen nicht. Was weißt du über die Anzahlen in disjunkten Fenstern?', 'The two minutes do not overlap. What do you know about the counts in disjoint windows?'),
        L('Für eine einzelne Minute geht „mindestens ein Fill“ am schnellsten über das Gegenereignis.', 'For a single minute, “at least one fill” is quickest through the complement.')
      ],
      steps: [
        L(T`Die Anzahlen \(N(1)\) und \(N(2) - N(1)\) sind unabhängig (unabhängige Zuwächse) und beide Poisson-verteilt mit Mittelwert ${num(LAM1)}.`, T`The counts \(N(1)\) and \(N(2) - N(1)\) are independent (independent increments), both Poisson with mean ${num(LAM1)}.`),
        L(T`Eine Minute mit mindestens einem Fill: \(1 - e^{-${tex(LAM1)}} ${is(busy, 3)}\).`, T`One minute with at least one fill: \(1 - e^{-${tex(LAM1)}} ${is(busy, 3)}\).`),
        L(T`Beide Minuten: \(\big(1 - e^{-${tex(LAM1)}}\big)^2 ${is(busyTwo, 3)}\).`, T`Both minutes: \(\big(1 - e^{-${tex(LAM1)}}\big)^2 ${is(busyTwo, 3)}\).`)
      ],
      solution: L(T`<p>Die beiden Minuten sind disjunkte Fenster. Ihre Anzahlen \(N(1)\) und \(N(2) - N(1)\) sind deshalb unabhängig, und jede ist Poisson-verteilt mit Mittelwert \(\lambda \cdot 1 = ${tex(LAM1)}\). Für eine Minute hilft das Gegenereignis „kein Fill“:</p>\[\begin{aligned}&P(\text{mindestens ein Fill}) \\ &\quad= 1 - e^{-${tex(LAM1)}} ${is(busy, 4)}.\end{aligned}\]<p>Wegen der Unabhängigkeit wird multipliziert:</p>\[\begin{aligned}P &= \big(1 - e^{-${tex(LAM1)}}\big)^2 \\ &${is(busyTwo, 3)}.\end{aligned}\]<p>Plausibel: Das ist deutlich weniger als „mindestens ein Fill in den zwei Minuten zusammen“, \(1 - e^{-${tex(2 * LAM1)}} ${is(busyTogether, 3)}\) – „in jeder Minute“ ist strenger als „irgendwann“. Für sehr großes λ geht die Antwort gegen 1, für sehr kleines gegen 0.</p>`,
        T`<p>The two minutes are disjoint windows. So their counts \(N(1)\) and \(N(2) - N(1)\) are independent, each Poisson with mean \(\lambda \cdot 1 = ${tex(LAM1)}\). For one minute the complement “no fill” helps:</p>\[\begin{aligned}&P(\text{at least one fill}) \\ &\quad= 1 - e^{-${tex(LAM1)}} ${is(busy, 4)}.\end{aligned}\]<p>Because of independence you multiply:</p>\[\begin{aligned}P &= \big(1 - e^{-${tex(LAM1)}}\big)^2 \\ &${is(busyTwo, 3)}.\end{aligned}\]<p>Sanity check: this is clearly less than “at least one fill in the two minutes together”, \(1 - e^{-${tex(2 * LAM1)}} ${is(busyTogether, 3)}\) – “in each minute” is stricter than “at some point”. For very large λ the answer tends to 1, for very small λ to 0.</p>`),
      followUps: [
        { q: L('Wie wahrscheinlich bleibt genau eine der beiden Minuten ohne Fill?', 'How likely is it that exactly one of the two minutes stays without a fill?'),
          a: L(T`Eine Minute leer (\(e^{-${tex(LAM1)}}\)), die andere nicht, und es gibt zwei Möglichkeiten, welche leer ist: \(2\,e^{-${tex(LAM1)}}\big(1 - e^{-${tex(LAM1)}}\big) ${is(oneEmpty, 3)}\).`,
            T`One minute empty (\(e^{-${tex(LAM1)}}\)), the other not, and there are two choices for the empty one: \(2\,e^{-${tex(LAM1)}}\big(1 - e^{-${tex(LAM1)}}\big) ${is(oneEmpty, 3)}\).`) },
        { q: L('Wie wahrscheinlich ist unter den nächsten zehn Minuten mindestens eine ohne Fill?', 'How likely is it that at least one of the next ten minutes has no fill?'),
          a: L(T`Gegenereignis: alle zehn belebt. \(1 - \big(1 - e^{-${tex(LAM1)}}\big)^{10} ${is(emptyIn10, 2)}\). Eine bestimmte Minute ist nur mit ${pct(Math.exp(-LAM1), 0)} leer, aber unter zehn Minuten ist eine leere sehr wahrscheinlich.`,
            T`Complement: all ten busy. \(1 - \big(1 - e^{-${tex(LAM1)}}\big)^{10} ${is(emptyIn10, 2)}\). A particular minute is empty only ${pct(Math.exp(-LAM1), 0)} of the time, but among ten minutes an empty one is very likely.`) }
      ]
    },
    {
      id: 'sp1-i2',
      title: L('Die verlorenen Zeitstempel', 'The lost timestamps'),
      difficulty: 2,
      tags: ['conditional', 'distribution'],
      prompt: L(T`<p>Fills kommen als Poisson-Prozess mit \(\lambda = ${tex(LAM2)}\) pro Minute. Dein Log zeigt ${TOT} Fills in den letzten 4 Minuten, aber die Zeitstempel sind verloren. Wie wahrscheinlich kamen genau ${K2} der ${TOT} Fills in der ersten dieser vier Minuten?</p>`,
        T`<p>Fills arrive as a Poisson process at \(\lambda = ${tex(LAM2)}\) per minute. Your log shows ${TOT} fills in the last 4 minutes, but the timestamps are lost. How likely is it that exactly ${K2} of the ${TOT} fills came in the first of these four minutes?</p>`),
      answer: lost,
      answerText: m(T`\binom{${TOT}}{${K2}}\big(\tfrac14\big)^{${K2}}\big(\tfrac34\big)^{${TOT - K2}} = \tfrac{${lostNum}}{${lostDen}} ` + is(lost, 3)),
      mistakes: [
        { value: lostIgnore, message: L(T`Das ist \(P(N(1) = 2)\) ohne die Information aus dem Log. Du weißt aber, dass es in den 4 Minuten genau ${TOT} waren.`, T`That is \(P(N(1) = 2)\) without the information from the log. But you know there were exactly ${TOT} in the 4 minutes.`) },
        { value: lostNoCoef, message: L(T`Der Binomialkoeffizient fehlt: Welche ${K2} der ${TOT} Fills in der ersten Minute liegen, ist offen – dafür gibt es \(\binom{${TOT}}{${K2}} = ${choose(TOT, K2)}\) Möglichkeiten.`, T`The binomial coefficient is missing: which ${K2} of the ${TOT} fills lie in the first minute is open – there are \(\binom{${TOT}}{${K2}} = ${choose(TOT, K2)}\) ways.`) },
        { value: lostJoint, message: L(T`Das ist \(P(N(1) = 2,\ N(4) = 6)\), noch nicht bedingt. Teile durch \(P(N(4) = 6)\).`, T`That is \(P(N(1) = 2,\ N(4) = 6)\), not yet conditioned. Divide by \(P(N(4) = 6)\).`) }
      ],
      hints: [
        L(T`Schreib das Ereignis als „${K2} in der ersten Minute und ${TOT - K2} in den drei übrigen“ und bedinge auf \(N(4) = ${TOT}\).`, T`Write the event as “${K2} in the first minute and ${TOT - K2} in the other three” and condition on \(N(4) = ${TOT}\).`),
        L('Der Zähler zerfällt wegen unabhängiger Zuwächse in ein Produkt. Schreib alle drei Poisson-Wahrscheinlichkeiten aus: Was passiert mit λ und den e-Termen?', 'Because of independent increments the numerator splits into a product. Write out all three Poisson probabilities: what happens to λ and the e-terms?'),
        L(T`Das Ergebnis sieht aus wie eine Binomialverteilung. Mit welcher Wahrscheinlichkeit liegt jeder einzelne der ${TOT} Fills in der ersten Minute?`, T`The result looks like a binomial distribution. With what probability does each single one of the ${TOT} fills lie in the first minute?`)
      ],
      steps: [
        L(T`\(P(N(1) = 2 \mid N(4) = 6) = \tfrac{P(N(1) = 2)\,P(N(4) - N(1) = 4)}{P(N(4) = 6)}\) wegen unabhängiger Zuwächse.`, T`\(P(N(1) = 2 \mid N(4) = 6) = \tfrac{P(N(1) = 2)\,P(N(4) - N(1) = 4)}{P(N(4) = 6)}\) by independent increments.`),
        L('Poisson-Formeln einsetzen: Die e-Terme und alle Potenzen von λ kürzen sich.', 'Insert the Poisson formulas: the e-terms and all powers of λ cancel.'),
        L(T`Übrig bleibt die Binomialverteilung mit \(n = ${TOT}\) und \(p = \tfrac14\): \(\tfrac{${lostNum}}{${lostDen}} ${is(lost, 3)}\).`, T`What is left is the binomial distribution with \(n = ${TOT}\) and \(p = \tfrac14\): \(\tfrac{${lostNum}}{${lostDen}} ${is(lost, 3)}\).`)
      ],
      solution: L(T`<p>Nach der Definition der bedingten Wahrscheinlichkeit, und weil die erste Minute und die drei übrigen disjunkt sind (unabhängige Zuwächse):</p>\[\begin{aligned}&P(N(1) = 2 \mid N(4) = 6) \\ &\quad= \tfrac{P(N(1) = 2)\,P(N(4) - N(1) = 4)}{P(N(4) = 6)} \\ &\quad= \frac{e^{-\lambda}\frac{\lambda^2}{2!}\cdot e^{-3\lambda}\frac{(3\lambda)^4}{4!}}{e^{-4\lambda}\frac{(4\lambda)^6}{6!}} \\ &\quad= \frac{6!}{2!\,4!}\cdot\frac{3^4}{4^6} = \frac{${lostNum}}{${lostDen}} ${is(lost, 3)}.\end{aligned}\]<p>Die e-Terme kürzen sich, ebenso \(\lambda^6\): Die Rate spielt keine Rolle. Gegeben ${TOT} Fills in 4 Minuten, liegt jeder einzelne unabhängig mit Wahrscheinlichkeit \(\tfrac14\) in der ersten Minute; die Anzahl dort ist binomialverteilt mit \(n = ${TOT}\), \(p = \tfrac14\).</p><p>Plausibel: Im Mittel erwartest du \(${TOT} \cdot \tfrac14 = ${tex(TOT * share)}\) Fills in der ersten Minute, und 2 liegt direkt daneben. Über alle Werte 0 bis ${TOT} summieren sich die Binomialwahrscheinlichkeiten zu 1, wie es sein muss.</p>`,
        T`<p>By the definition of conditional probability, and because the first minute and the other three are disjoint (independent increments):</p>\[\begin{aligned}&P(N(1) = 2 \mid N(4) = 6) \\ &\quad= \tfrac{P(N(1) = 2)\,P(N(4) - N(1) = 4)}{P(N(4) = 6)} \\ &\quad= \frac{e^{-\lambda}\frac{\lambda^2}{2!}\cdot e^{-3\lambda}\frac{(3\lambda)^4}{4!}}{e^{-4\lambda}\frac{(4\lambda)^6}{6!}} \\ &\quad= \frac{6!}{2!\,4!}\cdot\frac{3^4}{4^6} = \frac{${lostNum}}{${lostDen}} ${is(lost, 3)}.\end{aligned}\]<p>The e-terms cancel, and so does \(\lambda^6\): the rate plays no role. Given ${TOT} fills in 4 minutes, each one lies in the first minute independently with probability \(\tfrac14\); the count there is binomial with \(n = ${TOT}\), \(p = \tfrac14\).</p><p>Sanity check: on average you expect \(${TOT} \cdot \tfrac14 = ${tex(TOT * share)}\) fills in the first minute, and 2 lies right next to it. Over all values 0 to ${TOT} the binomial probabilities add up to 1, as they must.</p>`),
      followUps: [
        { q: L(T`Wie viele der ${TOT} Fills erwartest du in der ersten Minute? Hängt das von \(\lambda = ${tex(LAM2)}\) ab?`, T`How many of the ${TOT} fills do you expect in the first minute? Does it depend on \(\lambda = ${tex(LAM2)}\)?`),
          a: L(T`\(${TOT} \cdot \tfrac14 = ${tex(TOT * share)}\). Dass das hier gleich λ ist, liegt nur daran, dass das Log genau die erwartete Zahl \(4\lambda = ${TOT}\) zeigt. Bei jeder anderen Rate wären es mit ${TOT} Fills in 4 Minuten ebenfalls ${num(TOT * share)}: Die Information aus dem Log ersetzt λ.`,
            T`\(${TOT} \cdot \tfrac14 = ${tex(TOT * share)}\). That it equals λ here is only because the log happens to show exactly the expected count \(4\lambda = ${TOT}\). At any other rate, with ${TOT} fills in 4 minutes it would also be ${num(TOT * share)}: the information from the log replaces λ.`) },
        { q: L('Wie wahrscheinlich war die erste Minute leer?', 'How likely was the first minute empty?'),
          a: L(T`Alle ${TOT} liegen in den letzten drei Minuten: \(\big(\tfrac34\big)^{${TOT}} = \tfrac{${Math.pow(3, TOT)}}{${lostDen}} ${is(firstEmpty, 3)}\).`,
            T`All ${TOT} lie in the last three minutes: \(\big(\tfrac34\big)^{${TOT}} = \tfrac{${Math.pow(3, TOT)}}{${lostDen}} ${is(firstEmpty, 3)}\).`) }
      ]
    },
    {
      id: 'sp1-i3',
      title: L('Zwei überlappende Fenster', 'Two overlapping windows'),
      difficulty: 3,
      tags: ['distribution', 'counting'],
      prompt: L(T`<p>Dein Risikosystem zählt deine Fills in zwei Fenstern: von Minute 0 bis Minute 2 und von Minute 1 bis Minute 3. Fills kommen als Poisson-Prozess mit \(\lambda = 1\) pro Minute. Wie wahrscheinlich zeigen <em>beide</em> Fenster genau 2 Fills?</p>`,
        T`<p>Your risk system counts your fills in two windows: from minute 0 to minute 2 and from minute 1 to minute 3. Fills arrive as a Poisson process at \(\lambda = 1\) per minute. How likely is it that <em>both</em> windows show exactly 2 fills?</p>`),
      answer: overlap,
      answerText: m(T`${tex(overlapFactor)}\,e^{-3} ` + is(overlap, 4)),
      mistakes: [
        { value: overlapIndep, message: L('Du hast die beiden Fenster als unabhängig behandelt. Sie teilen sich aber die Minute von 1 bis 2.', 'You treated the two windows as independent. But they share the minute from 1 to 2.') },
        { value: overlapOne, message: L('Das gilt für ein Fenster allein. Das zweite muss ebenfalls genau 2 zeigen.', 'That is for one window alone. The second one must show exactly 2 as well.') },
        { value: overlapMissing, message: L('Ein Fall fehlt: Beide Fills können in der gemeinsamen Minute liegen; die beiden äußeren Minuten sind dann leer.', 'A case is missing: both fills can lie in the shared minute, and then the two outer minutes are empty.') }
      ],
      hints: [
        L('Die Fenster überlappen, ihre Anzahlen sind also nicht unabhängig. Zerlege die Zeitachse in Stücke, die sich nicht überlappen.', 'The windows overlap, so their counts are not independent. Cut the time axis into pieces that do not overlap.'),
        L('Nimm A = Fills in Minute 0 bis 1, B in Minute 1 bis 2, C in Minute 2 bis 3: unabhängig, je Poisson-verteilt mit Mittelwert 1. Schreib beide Bedingungen mit A, B und C.', 'Let A = fills in minute 0 to 1, B in minute 1 to 2, C in minute 2 to 3: independent, each Poisson with mean 1. Write both conditions with A, B and C.'),
        L('Geh die möglichen Werte des gemeinsamen Stücks B durch.', 'Go through the possible values of the shared piece B.')
      ],
      steps: [
        L('Disjunkte Stücke A, B, C von je einer Minute: unabhängig, je Poisson-verteilt mit Mittelwert 1.', 'Disjoint pieces A, B, C of one minute each: independent, each Poisson with mean 1.'),
        L(T`Bedingungen \(A + B = 2\) und \(B + C = 2\), also \(A = C = 2 - B\) mit \(B \in \{0, 1, 2\}\).`, T`Conditions \(A + B = 2\) and \(B + C = 2\), so \(A = C = 2 - B\) with \(B \in \{0, 1, 2\}\).`),
        L(T`Die drei Fälle tragen \(${tex(caseFactors[0])}\,e^{-3}\), \(${tex(caseFactors[1])}\,e^{-3}\) und \(${tex(caseFactors[2])}\,e^{-3}\) bei.`, T`The three cases contribute \(${tex(caseFactors[0])}\,e^{-3}\), \(${tex(caseFactors[1])}\,e^{-3}\) and \(${tex(caseFactors[2])}\,e^{-3}\).`),
        L(T`Summe \(${tex(overlapFactor)}\,e^{-3} ${is(overlap, 4)}\); fälschlich unabhängig gerechnet wären es \(${tex(overlapIndep, 4)}\).`, T`Sum \(${tex(overlapFactor)}\,e^{-3} ${is(overlap, 4)}\); wrongly treated as independent it would be \(${tex(overlapIndep, 4)}\).`)
      ],
      solution: L(T`<p>Die Fenster teilen sich die Minute von 1 bis 2, ihre Anzahlen hängen also zusammen. Zerlege die drei Minuten in disjunkte Stücke: A (Minute 0 bis 1), B (1 bis 2), C (2 bis 3). Sie sind unabhängig und je Poisson-verteilt mit Mittelwert 1, also \(P(A = k) = e^{-1}/k!\). Beide Fenster zeigen 2 Fills, wenn \(A + B = 2\) und \(B + C = 2\), also \(A = C = 2 - B\):</p>\[\begin{aligned}B = 0:&\ \ e^{-1} \cdot \tfrac{e^{-1}}{2} \cdot \tfrac{e^{-1}}{2} = ${tex(caseFactors[0])}\,e^{-3} \\ B = 1:&\ \ e^{-1} \cdot e^{-1} \cdot e^{-1} = ${tex(caseFactors[1])}\,e^{-3} \\ B = 2:&\ \ \tfrac{e^{-1}}{2} \cdot e^{-1} \cdot e^{-1} = ${tex(caseFactors[2])}\,e^{-3}\end{aligned}\]<p>Zusammen \(${tex(overlapFactor)}\,e^{-3} ${is(overlap, 4)}\).</p><p>Plausibel: Wer die Fenster fälschlich als unabhängig behandelt, bekommt \(\big(2e^{-2}\big)^2 ${is(overlapIndep, 4)}\) – weniger. Das gemeinsame Stück macht die beiden Anzahlen positiv abhängig: Zeigt das eine Fenster 2, liegt das andere eher auch dort.</p>`,
        T`<p>The windows share the minute from 1 to 2, so their counts are linked. Cut the three minutes into disjoint pieces: A (minute 0 to 1), B (1 to 2), C (2 to 3). They are independent, each Poisson with mean 1, so \(P(A = k) = e^{-1}/k!\). Both windows show 2 fills if \(A + B = 2\) and \(B + C = 2\), that is \(A = C = 2 - B\):</p>\[\begin{aligned}B = 0:&\ \ e^{-1} \cdot \tfrac{e^{-1}}{2} \cdot \tfrac{e^{-1}}{2} = ${tex(caseFactors[0])}\,e^{-3} \\ B = 1:&\ \ e^{-1} \cdot e^{-1} \cdot e^{-1} = ${tex(caseFactors[1])}\,e^{-3} \\ B = 2:&\ \ \tfrac{e^{-1}}{2} \cdot e^{-1} \cdot e^{-1} = ${tex(caseFactors[2])}\,e^{-3}\end{aligned}\]<p>Together \(${tex(overlapFactor)}\,e^{-3} ${is(overlap, 4)}\).</p><p>Sanity check: treating the windows wrongly as independent gives \(\big(2e^{-2}\big)^2 ${is(overlapIndep, 4)}\) – less. The shared piece makes the two counts positively dependent: if one window shows 2, the other is more likely to be there too.</p>`),
      followUps: [
        { q: L('Wie wahrscheinlich zeigen die beiden Fenster gleich viele Fills, egal wie viele?', 'How likely is it that the two windows show the same number of fills, whatever it is?'),
          a: L(T`Gleich viele heißt \(A + B = B + C\), also \(A = C\) – das gemeinsame Stück fällt heraus. \(P(A = C) = \sum_k \big(\tfrac{e^{-1}}{k!}\big)^2 = e^{-2}\big(1 + 1 + \tfrac14 + \tfrac1{36} + \dots\big) ${is(sameCount, 3)}\).`,
            T`The same number means \(A + B = B + C\), so \(A = C\) – the shared piece drops out. \(P(A = C) = \sum_k \big(\tfrac{e^{-1}}{k!}\big)^2 = e^{-2}\big(1 + 1 + \tfrac14 + \tfrac1{36} + \dots\big) ${is(sameCount, 3)}\).`) },
        { q: L('Wie stark sind die beiden Fensterzahlen korreliert?', 'How strongly are the two window counts correlated?'),
          a: L(T`\(\operatorname{Cov}(A + B,\, B + C) = \operatorname{Var}(B) = 1\), und jede Fensterzahl hat Varianz 2. Die Korrelation ist \(\tfrac12\) – genau der Anteil der gemeinsamen Minute an einem Fenster.`,
            T`\(\operatorname{Cov}(A + B,\, B + C) = \operatorname{Var}(B) = 1\), and each window count has variance 2. The correlation is \(\tfrac12\) – exactly the share of the shared minute in one window.`) }
      ]
    }
  ]);

  // ---------- Level 2: Poisson – Wartezeiten ----------

  // An unwind with a head start: 4 units at λ = 1 per minute; after 3 minutes 2 are done. Done by minute 5?
  const UNITS = 4;
  const NOW = 3;
  const DONE = 2;
  const END = 5;
  const left = UNITS - DONE;                                           // 2 units left
  const muLeft = END - NOW;                                            // mean count in the 2 minutes left (λ = 1)
  const headStart = 1 - poisCdf(muLeft, left - 1);                     // 1 − 3e^{-2}
  const noStart = 1 - poisCdf(END, UNITS - 1);                         // P(S_4 ≤ 5) from the start
  const allLeft = 1 - poisCdf(muLeft, UNITS - 1);                      // if nothing had been done yet
  const exactlyLeft = pois(muLeft, left);
  const oneMore = 1 - Math.exp(-muLeft);
  const expectedEnd = NOW + left;                                      // 3 + 2/λ

  // How long a quote rests: T exponential with λ = 0.5 per minute, cancelled after c = 4 minutes.
  const RLAM = 0.5;
  const RC = 4;
  const restMean = 1 / RLAM;                                           // 2
  const restSurv = Math.exp(-RLAM * RC);                               // e^{-2}
  const rest = (1 - restSurv) / RLAM;                                  // E[min(T, c)] = 2(1 − e^{-2})
  const restWrong = (1 - restSurv) * restMean + restSurv * RC;         // the unconditional mean on the fill branch
  const restFilledPart = rest - RC * restSurv;                         // what the filled quotes contribute
  const restFilled = restFilledPart / (1 - restSurv);                  // mean rest of the filled quotes
  const cancelForOne = -Math.log(1 - RLAM * 1) / RLAM;                 // c with E[min(T, c)] = 1 minute

  // Waiting for a quiet minute: m = E[min(T, c)] + P(T ≤ c) m, so m = (e^{λc} − 1)/λ.
  const quiet = (lam, c) => (Math.exp(lam * c) - 1) / lam;
  const quietWait = quiet(1, 1);                                       // e − 1
  const quietTry = 1 - Math.exp(-1);                                   // mean length of one attempt
  const quietTries = Math.exp(1);                                      // mean number of attempts
  const quietFast = quiet(3, 1);
  const quietHalf = quiet(1, 0.5);

  register(2, [
    {
      id: 'sp2-i1',
      title: L('Ein Abbau mit Vorsprung', 'An unwind with a head start'),
      difficulty: 1,
      tags: ['distribution', 'market-making'],
      prompt: L(T`<p>Du musst ${UNITS} Einheiten abbauen; jeder Fill baut eine ab. Fills kommen als Poisson-Prozess mit \(\lambda = 1\) pro Minute. Nach ${NOW} Minuten sind ${DONE} Einheiten bereits abgebaut. Wie wahrscheinlich ist der ganze Abbau bis Minute ${END} fertig?</p>`,
        T`<p>You must unwind ${UNITS} units; each fill unwinds one. Fills arrive as a Poisson process at \(\lambda = 1\) per minute. After ${NOW} minutes, ${DONE} units are already done. How likely is it that the whole unwind is complete by minute ${END}?</p>`),
      answer: headStart,
      answerText: m(T`1 - ${tex(1 + muLeft)}\,e^{-${tex(muLeft)}} ` + is(headStart, 3)),
      mistakes: [
        { value: noStart, message: L(T`Das ist \(P(S_${UNITS} \le ${END})\) vom Start aus. Du weißt aber schon, was in den ersten ${NOW} Minuten passiert ist.`, T`That is \(P(S_${UNITS} \le ${END})\) from the start. But you already know what happened in the first ${NOW} minutes.`) },
        { value: allLeft, message: L(T`Das wäre richtig, wenn noch alle ${UNITS} Einheiten offen wären. Es fehlen nur noch ${left}.`, T`That would be right if all ${UNITS} units were still open. Only ${left} are left.`) },
        { value: exactlyLeft, message: L(T`Das ist „genau ${left} Fills in den ${muLeft} Minuten“. Mehr Fills sind auch in Ordnung.`, T`That is “exactly ${left} fills in the ${muLeft} minutes”. More fills are fine as well.`) },
        { value: oneMore, message: L(T`Das ist „mindestens ein Fill“. Es fehlen aber noch ${left} Einheiten.`, T`That is “at least one fill”. But ${left} units are still missing.`) }
      ],
      hints: [
        L('Spielt es für die Zukunft eine Rolle, wann genau die ersten beiden Fills kamen?', 'Does it matter for the future when exactly the first two fills came?'),
        L(T`Ab Minute ${NOW} beginnt alles von vorn: ${left} Einheiten in ${muLeft} Minuten. Übersetze „der zweite Fill ab jetzt kommt innerhalb von ${muLeft} Minuten“ in eine Aussage über eine Anzahl.`, T`From minute ${NOW} on everything starts afresh: ${left} units in ${muLeft} minutes. Translate “the second fill from now comes within ${muLeft} minutes” into a statement about a count.`)
      ],
      steps: [
        L(T`Unabhängige Zuwächse und Gedächtnislosigkeit: Ab Minute ${NOW} läuft ein neuer Poisson-Prozess, die Vorgeschichte spielt keine Rolle.`, T`Independent increments and memorylessness: from minute ${NOW} a fresh Poisson process runs, and the history plays no role.`),
        L(T`Fertig bis Minute ${END} \(\Leftrightarrow\) mindestens ${left} Fills in den ${muLeft} Minuten danach; diese Anzahl ist Poisson-verteilt mit Mittelwert ${muLeft}.`, T`Done by minute ${END} \(\Leftrightarrow\) at least ${left} fills in the ${muLeft} minutes after; that count is Poisson with mean ${muLeft}.`),
        L(T`\(1 - e^{-${muLeft}}(1 + ${muLeft}) ${is(headStart, 3)}\).`, T`\(1 - e^{-${muLeft}}(1 + ${muLeft}) ${is(headStart, 3)}\).`)
      ],
      solution: L(T`<p>Was bis Minute ${NOW} geschah, ist für die Zukunft ohne Bedeutung: Die Anzahl der Fills ab Minute ${NOW} ist unabhängig von der Vergangenheit (unabhängige Zuwächse), und die Wartezeit auf den nächsten Fill ist gedächtnislos. Es bleibt: ${left} Einheiten in ${muLeft} Minuten. Der ${left}. Fill ab jetzt kommt rechtzeitig genau dann, wenn in diesen ${muLeft} Minuten mindestens ${left} Fills kommen – die Übersetzung \(\{S_n \le t\} = \{N(t) \ge n\}\). Die Anzahl ist Poisson-verteilt mit Mittelwert \(\lambda \cdot ${muLeft} = ${muLeft}\):</p>\[\begin{aligned}P(N \ge ${left}) &= 1 - e^{-${muLeft}}\,(1 + ${muLeft}) \\ &${is(headStart, 3)}.\end{aligned}\]<p>Plausibel: Für die restlichen ${left} Einheiten erwartest du genau \(${left}/\lambda = ${muLeft}\) Minuten, also die verbleibende Zeit. Die Wahrscheinlichkeit liegt etwas über ½, weil die Wartezeit auf den ${left}. Fill rechtsschief ist: Ihr Median liegt unter ihrem Mittelwert.</p>`,
        T`<p>What happened up to minute ${NOW} is irrelevant for the future: the number of fills from minute ${NOW} on is independent of the past (independent increments), and the wait for the next fill is memoryless. What is left: ${left} units in ${muLeft} minutes. The ${left}nd fill from now comes in time exactly when at least ${left} fills arrive in these ${muLeft} minutes – the translation \(\{S_n \le t\} = \{N(t) \ge n\}\). The count is Poisson with mean \(\lambda \cdot ${muLeft} = ${muLeft}\):</p>\[\begin{aligned}P(N \ge ${left}) &= 1 - e^{-${muLeft}}\,(1 + ${muLeft}) \\ &${is(headStart, 3)}.\end{aligned}\]<p>Sanity check: for the remaining ${left} units you expect exactly \(${left}/\lambda = ${muLeft}\) minutes, which is the time left. The probability is a little above ½ because the wait for the ${left}nd fill is skewed to the right: its median lies below its mean.</p>`),
      followUps: [
        { q: L('Wie lange dauert der ganze Abbau im Mittel, von Minute 0 an gerechnet, wenn du das jetzt weißt?', 'Knowing this, how long does the whole unwind take on average, counted from minute 0?'),
          a: L(T`\(${NOW} + ${left}/\lambda = ${expectedEnd}\) Minuten: Die ${NOW} Minuten sind vorbei, und für die übrigen ${left} Einheiten erwartest du \(E[S_${left}] = ${left}/\lambda\).`,
            T`\(${NOW} + ${left}/\lambda = ${expectedEnd}\) minutes: the ${NOW} minutes are over, and for the other ${left} units you expect \(E[S_${left}] = ${left}/\lambda\).`) },
        { q: L(T`Und wenn nach ${NOW} Minuten noch gar nichts abgebaut wäre?`, T`And if nothing at all had been unwound after ${NOW} minutes?`),
          a: L(T`Dann brauchst du ${UNITS} Fills in ${muLeft} Minuten: \(1 - e^{-2}\big(1 + 2 + 2 + \tfrac43\big) ${is(allLeft, 3)}\).`,
            T`Then you need ${UNITS} fills in ${muLeft} minutes: \(1 - e^{-2}\big(1 + 2 + 2 + \tfrac43\big) ${is(allLeft, 3)}\).`) }
      ]
    },
    {
      id: 'sp2-i2',
      title: L('Wie lange steht die Quote?', 'How long does the quote rest?'),
      difficulty: 2,
      tags: ['expectation', 'market-making'],
      prompt: L(T`<p>Du stellst eine Quote ins Buch. Fills kommen als Poisson-Prozess mit \(\lambda = ${tex(RLAM)}\) pro Minute. Kommt innerhalb von ${RC} Minuten kein Fill, ziehst du die Quote zurück. Wie lange steht die Quote im Mittel im Buch, bis zum Fill oder zum Rückzug?</p>`,
        T`<p>You post a quote. Fills arrive as a Poisson process at \(\lambda = ${tex(RLAM)}\) per minute. If no fill has come within ${RC} minutes, you cancel the quote. How long does the quote stay in the book on average, until the fill or the cancel?</p>`),
      answer: rest,
      percentHint: false,
      unit: L('Minuten', 'minutes'),
      answerText: m(T`${tex(restMean)}\,\big(1 - e^{-${tex(RLAM * RC)}}\big) ` + is(rest, 3)),
      mistakes: [
        { value: restMean, message: L(T`Das ist die mittlere Wartezeit auf einen Fill ohne Rückzug. Der Rückzug nach ${RC} Minuten schneidet die langen Wartezeiten ab.`, T`That is the mean wait for a fill without a cancel. Cancelling after ${RC} minutes cuts the long waits short.`) },
        { value: restWrong, message: L(T`Du hast im Fill-Zweig mit dem Mittelwert ${num(restMean)} gerechnet. Wer innerhalb von ${RC} Minuten gefüllt wird, wartet aber im Mittel kürzer als ${num(restMean)} Minuten.`, T`You used the mean ${num(restMean)} on the fill branch. But a quote filled within ${RC} minutes waits less than ${num(restMean)} minutes on average.`) }
      ],
      hints: [
        L(T`Schreib die ganze Wartezeit T auf den Fill (als ob du nie zurückziehst) als „Zeit bis Fill oder Rückzug“ plus „was nach ${RC} Minuten noch fehlt“.`, T`Write the whole wait T for the fill (as if you never cancelled) as “time until fill or cancel” plus “what is still missing after ${RC} minutes”.`),
        L(T`Gedächtnislosigkeit: Ist nach ${RC} Minuten noch kein Fill da, wie lange wartest du ab dann im Mittel noch?`, T`Memorylessness: if no fill has come after ${RC} minutes, how long do you still wait on average from then on?`),
        L(T`Nimm auf beiden Seiten den Erwartungswert und löse nach \(E[\min(T, ${RC})]\) auf.`, T`Take expectations on both sides and solve for \(E[\min(T, ${RC})]\).`)
      ],
      steps: [
        L(T`\(E[T] = E[\min(T, ${RC})] + P(T \gt ${RC}) \cdot E[T - ${RC} \mid T \gt ${RC}]\).`, T`\(E[T] = E[\min(T, ${RC})] + P(T \gt ${RC}) \cdot E[T - ${RC} \mid T \gt ${RC}]\).`),
        L(T`\(E[T] = ${tex(restMean)}\), \(P(T \gt ${RC}) = e^{-${tex(RLAM * RC)}}\), und gedächtnislos \(E[T - ${RC} \mid T \gt ${RC}] = ${tex(restMean)}\).`, T`\(E[T] = ${tex(restMean)}\), \(P(T \gt ${RC}) = e^{-${tex(RLAM * RC)}}\), and by memorylessness \(E[T - ${RC} \mid T \gt ${RC}] = ${tex(restMean)}\).`),
        L(T`\(E[\min(T, ${RC})] = ${tex(restMean)}\,\big(1 - e^{-${tex(RLAM * RC)}}\big) ${is(rest, 3)}\) Minuten.`, T`\(E[\min(T, ${RC})] = ${tex(restMean)}\,\big(1 - e^{-${tex(RLAM * RC)}}\big) ${is(rest, 3)}\) minutes.`)
      ],
      solution: L(T`<p>Sei T die Wartezeit auf den ersten Fill, als ob du nie zurückziehst: exponentialverteilt mit \(\lambda = ${tex(RLAM)}\), also \(E[T] = ${tex(restMean)}\) Minuten. Die Quote steht \(\min(T, ${RC})\) Minuten im Buch. Zerlege T: Zuerst vergeht \(\min(T, ${RC})\). Ist dann noch kein Fill da (Wahrscheinlichkeit \(e^{-${tex(RLAM * RC)}}\)), fehlt noch \(T - ${RC}\), und wegen der Gedächtnislosigkeit sind das im Mittel wieder \(1/\lambda = ${tex(restMean)}\) Minuten:</p>\[\begin{aligned}&E[T] = E[\min(T, ${RC})] + e^{-${tex(RLAM * RC)}} \cdot ${tex(restMean)} \\ \Rightarrow\;&E[\min(T, ${RC})] = ${tex(restMean)} - ${tex(restMean)}\,e^{-${tex(RLAM * RC)}} \\ &\quad${is(rest, 3)}.\end{aligned}\]<p>Allgemein gilt \(E[\min(T, c)] = \tfrac{1 - e^{-\lambda c}}{\lambda}\), ganz ohne Integral.</p><p>Plausibel: Das Ergebnis liegt unter \(1/\lambda = ${tex(restMean)}\) und unter c = ${RC}. Für sehr großes c geht es gegen \(1/\lambda\), für sehr kleines c gegen c, denn dann wird die Quote fast immer zurückgezogen.</p>`,
        T`<p>Let T be the wait for the first fill as if you never cancelled: exponential with \(\lambda = ${tex(RLAM)}\), so \(E[T] = ${tex(restMean)}\) minutes. The quote rests \(\min(T, ${RC})\) minutes in the book. Split T: first \(\min(T, ${RC})\) passes. If no fill has come by then (probability \(e^{-${tex(RLAM * RC)}}\)), \(T - ${RC}\) is still missing, and by memorylessness that is again \(1/\lambda = ${tex(restMean)}\) minutes on average:</p>\[\begin{aligned}&E[T] = E[\min(T, ${RC})] + e^{-${tex(RLAM * RC)}} \cdot ${tex(restMean)} \\ \Rightarrow\;&E[\min(T, ${RC})] = ${tex(restMean)} - ${tex(restMean)}\,e^{-${tex(RLAM * RC)}} \\ &\quad${is(rest, 3)}.\end{aligned}\]<p>In general \(E[\min(T, c)] = \tfrac{1 - e^{-\lambda c}}{\lambda}\), without any integral.</p><p>Sanity check: the result is below \(1/\lambda = ${tex(restMean)}\) and below c = ${RC}. For very large c it tends to \(1/\lambda\), for very small c to c, because then the quote is almost always cancelled.</p>`),
      followUps: [
        { q: L('Welcher Anteil der Quotes wird zurückgezogen, und wie lange stehen die gefüllten im Mittel?', 'What share of the quotes is cancelled, and how long do the filled ones rest on average?'),
          a: L(T`Zurückgezogen: \(e^{-${tex(RLAM * RC)}} ${is(restSurv, 3)}\). Die zurückgezogenen tragen je ${RC} Minuten bei, die gefüllten also \(${tex(rest, 3)} - ${RC}\,e^{-${tex(RLAM * RC)}} ${is(restFilledPart, 3)}\). Geteilt durch ihren Anteil \(1 - e^{-${tex(RLAM * RC)}}\): im Mittel \(${is(restFilled, 2)}\) Minuten – deutlich unter ${num(restMean)}.`,
            T`Cancelled: \(e^{-${tex(RLAM * RC)}} ${is(restSurv, 3)}\). The cancelled ones contribute ${RC} minutes each, so the filled ones contribute \(${tex(rest, 3)} - ${RC}\,e^{-${tex(RLAM * RC)}} ${is(restFilledPart, 3)}\). Divided by their share \(1 - e^{-${tex(RLAM * RC)}}\): on average \(${is(restFilled, 2)}\) minutes – well below ${num(restMean)}.`) },
        { q: L('Nach wie vielen Minuten musst du zurückziehen, damit die Quote im Mittel genau 1 Minute im Buch steht?', 'After how many minutes must you cancel so that the quote rests exactly 1 minute in the book on average?'),
          a: L(T`\(\tfrac{1 - e^{-${tex(RLAM)}c}}{${tex(RLAM)}} = 1\) heißt \(e^{-${tex(RLAM)}c} = ${tex(1 - RLAM)}\), also \(c = \tfrac{\ln 2}{${tex(RLAM)}} ${is(cancelForOne, 2)}\) Minuten.`,
            T`\(\tfrac{1 - e^{-${tex(RLAM)}c}}{${tex(RLAM)}} = 1\) means \(e^{-${tex(RLAM)}c} = ${tex(1 - RLAM)}\), so \(c = \tfrac{\ln 2}{${tex(RLAM)}} ${is(cancelForOne, 2)}\) minutes.`) }
      ]
    },
    {
      id: 'sp2-i3',
      title: L('Warten auf eine ruhige Minute', 'Waiting for a quiet minute'),
      difficulty: 3,
      tags: ['recursion', 'expectation'],
      prompt: L(T`<p>Du willst an deinem Quotierungssystem einen Wartungsschritt ausführen, und er braucht eine volle Minute, in der keine Order eintrifft. Orders kommen als Poisson-Prozess mit \(\lambda = 1\) pro Minute. Du beobachtest ab jetzt. Wie viele Minuten vergehen im Mittel, bis eine volle ruhige Minute abgeschlossen ist?</p>`,
        T`<p>You want to run a maintenance step on your quoting system, and it needs one full minute in which no order arrives. Orders arrive as a Poisson process at \(\lambda = 1\) per minute. You start watching now. How many minutes pass on average until a full quiet minute is complete?</p>`),
      answer: quietWait,
      percentHint: false,
      unit: L('Minuten', 'minutes'),
      answerText: m(T`e - 1 ` + is(quietWait, 3)),
      mistakes: [
        { value: 1, message: L('Das wäre nur die ruhige Minute selbst. Meist kommt vorher eine Order, und du musst von vorn anfangen.', 'That would be the quiet minute alone. Usually an order comes first, and you have to start again.') },
        { value: quietTries, message: L(T`Die Zahl der Versuche ist geometrisch mit Mittelwert \(1/e^{-1} = e\). Ein gescheiterter Versuch dauert aber keine volle Minute: Er endet schon mit der Order.`, T`The number of attempts is geometric with mean \(1/e^{-1} = e\). But a failed attempt does not last a full minute: it ends with the order.`) },
        { value: quietTry, message: L(T`Das ist die mittlere Dauer eines einzelnen Versuchs, \(E[\min(T, 1)]\). Meist braucht es mehrere Versuche.`, T`That is the mean length of a single attempt, \(E[\min(T, 1)]\). Usually it takes several attempts.`) }
      ],
      hints: [
        L('Bedinge auf den Zeitpunkt T der ersten Order: Was passiert, wenn T > 1, und was, wenn T ≤ 1?', 'Condition on the time T of the first order: what happens if T > 1, and what if T ≤ 1?'),
        L('Kommt eine Order zur Zeit T ≤ 1, fängst du bei T von vorn an. Wegen der Gedächtnislosigkeit ist die erwartete Restzeit dann wieder dieselbe wie jetzt.', 'If an order comes at time T ≤ 1, you start over at T. Because of memorylessness the expected remaining time is then the same as now.'),
        L(T`Du brauchst \(E[\min(T, 1)]\), die mittlere Dauer eines Versuchs. Die Gedächtnislosigkeit liefert sie ohne Integral: \(E[T] = E[\min(T, 1)] + P(T \gt 1)\,E[T]\).`, T`You need \(E[\min(T, 1)]\), the mean length of an attempt. Memorylessness gives it without an integral: \(E[T] = E[\min(T, 1)] + P(T \gt 1)\,E[T]\).`)
      ],
      steps: [
        L(T`Sei m die gesuchte Zeit. Ein Versuch dauert \(\min(T, 1)\) und scheitert mit \(P(T \le 1) = 1 - e^{-1}\).`, T`Let m be the time asked for. An attempt lasts \(\min(T, 1)\) and fails with \(P(T \le 1) = 1 - e^{-1}\).`),
        L(T`Erste-Schritt-Gleichung: \(m = E[\min(T, 1)] + (1 - e^{-1})\,m\).`, T`First-step equation: \(m = E[\min(T, 1)] + (1 - e^{-1})\,m\).`),
        L(T`\(E[\min(T, 1)] = 1 - e^{-1}\) aus der Gedächtnislosigkeit.`, T`\(E[\min(T, 1)] = 1 - e^{-1}\) from memorylessness.`),
        L(T`\(m = \tfrac{1 - e^{-1}}{e^{-1}} = e - 1 ${is(quietWait, 3)}\) Minuten.`, T`\(m = \tfrac{1 - e^{-1}}{e^{-1}} = e - 1 ${is(quietWait, 3)}\) minutes.`)
      ],
      solution: L(T`<p>Sei m die erwartete Zeit, bis eine ruhige Minute abgeschlossen ist. Schau auf die erste Order ab jetzt, zur Zeit T (exponentialverteilt mit \(\lambda = 1\)). Ist \(T \gt 1\), ist die ruhige Minute zur Zeit 1 fertig. Ist \(T \le 1\), scheitert der Versuch zur Zeit T, und weil der Prozess gedächtnislos ist, stehst du ab T vor genau derselben Aufgabe, mit erwarteter Restzeit m. Also</p>\[m = E[\min(T, 1)] + P(T \le 1)\cdot m.\]<p>Die mittlere Dauer eines Versuchs folgt aus der Gedächtnislosigkeit: \(E[T] = E[\min(T, 1)] + P(T \gt 1)\,E[T]\), also \(E[\min(T, 1)] = (1 - e^{-1})\,E[T] = 1 - e^{-1}\). Damit</p>\[\begin{aligned}m &= \frac{E[\min(T, 1)]}{P(T \gt 1)} = \frac{1 - e^{-1}}{e^{-1}} \\ &= e - 1 ${is(quietWait, 3)}\ \text{Minuten}.\end{aligned}\]<p>Allgemein ist \(m = \tfrac{e^{\lambda c} - 1}{\lambda}\) für ein ruhiges Fenster der Länge c. Kontrolle: Im Mittel braucht es \(1/e^{-1} = e\) Versuche, jeder dauert im Mittel \(1 - e^{-1}\) – zusammen wieder \(e\,(1 - e^{-1}) = e - 1\). Plausibel: m ist mindestens c = 1, und für \(\lambda \to 0\) geht m gegen c.</p>`,
        T`<p>Let m be the expected time until a quiet minute is complete. Look at the first order from now on, at time T (exponential with \(\lambda = 1\)). If \(T \gt 1\), the quiet minute is complete at time 1. If \(T \le 1\), the attempt fails at time T, and because the process is memoryless you face exactly the same task again from T on, with expected remaining time m. So</p>\[m = E[\min(T, 1)] + P(T \le 1)\cdot m.\]<p>The mean length of an attempt follows from memorylessness: \(E[T] = E[\min(T, 1)] + P(T \gt 1)\,E[T]\), so \(E[\min(T, 1)] = (1 - e^{-1})\,E[T] = 1 - e^{-1}\). Hence</p>\[\begin{aligned}m &= \frac{E[\min(T, 1)]}{P(T \gt 1)} = \frac{1 - e^{-1}}{e^{-1}} \\ &= e - 1 ${is(quietWait, 3)}\ \text{minutes}.\end{aligned}\]<p>In general \(m = \tfrac{e^{\lambda c} - 1}{\lambda}\) for a quiet window of length c. Check: on average it takes \(1/e^{-1} = e\) attempts, each lasting \(1 - e^{-1}\) on average – together again \(e\,(1 - e^{-1}) = e - 1\). Sanity check: m is at least c = 1, and for \(\lambda \to 0\) it tends to c.</p>`),
      followUps: [
        { q: L('Wie lange dauert es bei 3 Orders pro Minute?', 'How long does it take at 3 orders per minute?'),
          a: L(T`\(\tfrac{e^{3} - 1}{3} ${is(quietFast, 2)}\) Minuten, ${num(quietFast / quietWait, 1)}-mal so lange wie bei einer Order pro Minute: Die Wartezeit wächst exponentiell in \(\lambda c\).`,
            T`\(\tfrac{e^{3} - 1}{3} ${is(quietFast, 2)}\) minutes, ${num(quietFast / quietWait, 1)} times as long as at one order per minute: the wait grows exponentially in \(\lambda c\).`) },
        { q: L('Und wenn eine ruhige halbe Minute reicht, bei einer Order pro Minute?', 'And if a quiet half minute is enough, at one order per minute?'),
          a: L(T`\(e^{${tex(0.5)}} - 1 ${is(quietHalf, 3)}\) Minuten, etwa ${num(quietHalf * 60, 0)} Sekunden.`,
            T`\(e^{${tex(0.5)}} - 1 ${is(quietHalf, 3)}\) minutes, about ${num(quietHalf * 60, 0)} seconds.`) }
      ]
    }
  ]);

  // ---------- Level 3: Poisson – Mischen, Schätzen, Prüfen ----------

  // Filled on both sides: E[max(T_B, T_A)] = E[T_B] + E[T_A] − E[min(T_B, T_A)], with min exponential at rate 3.
  const BID = 2;
  const ASK = 1;
  const pBid = BID / (BID + ASK);
  const firstFill = 1 / (BID + ASK);                                   // E[min(T_B, T_A)] = 1/3
  const bothSides = 1 / BID + 1 / ASK - firstFill;                     // 7/6
  const bothSum = 1 / BID + 1 / ASK;                                   // the two waits added: 3/2
  const bothAfterFirst = pBid * (1 / ASK) + (1 - pBid) * (1 / BID);    // only what is missing after the first fill: 5/6
  const sameSide = pBid * pBid + (1 - pBid) * (1 - pBid);              // 5/9
  const sameNum = BID * BID + ASK * ASK;                               // 5
  const sameDen = (BID + ASK) * (BID + ASK);                           // 9
  const EVEN = (BID + ASK) / 2;                                        // the same total rate, split evenly: 1.5 each
  const bothEven = 2 / EVEN - 1 / (2 * EVEN);                          // 1 minute

  // Fills in bundles: each order brings 1 or 3 fills with probability 1/2; thinning splits the orders into
  // two independent Poisson streams M_1, M_3, and the fills of a minute are M_1 + 3 M_3.
  const ORDERS = 3;
  const half = ORDERS / 2;                                             // 1.5 orders per minute of each size
  const mixMean = half * 1 + half * 3;                                 // 6
  const mixVar = half * 1 + half * 9;                                  // 15
  const mixD = mixVar / mixMean;                                       // 2.5
  const mixPerOrder = mixVar / ORDERS;                                 // divided by the order rate instead: 5
  const pairMean = 2 * ORDERS;                                         // every order exactly 2 fills: F = 2M
  const pairVar = 4 * ORDERS;
  const pairD = pairVar / pairMean;                                    // 2
  const pairN = 360;
  const pairT = 60;
  const seNaive = Math.sqrt(pairN) / pairT;
  const seHonest = Math.sqrt(mixD * pairN) / pairT;                    // 0.5

  // Which programme finishes first: 3 bid fills against 2 ask fills, decided within 3 + 2 − 1 = 4 merged fills.
  const NEED_B = 3;
  const NEED_A = 2;
  const decide = NEED_B + NEED_A - 1;
  const raceWin = (p) => binom(decide, NEED_B, p) + binom(decide, decide, p);
  const raceTerms = [binom(decide, NEED_B, pBid), binom(decide, decide, pBid)];
  const race = sum(raceTerms);                                         // 16/27
  const raceRow = Math.pow(pBid, NEED_B);                              // three bid fills in a row
  const raceEven = raceWin(0.5);                                       // equal rates: 5/16
  // The bid share p that makes the race fair, by bisection; as a rate against 1 ask fill per minute.
  let fairLo = 0.5;
  let fairHi = 1;
  for (let i = 0; i < 60; i++) {
    const mid = (fairLo + fairHi) / 2;
    if (raceWin(mid) < 0.5) fairLo = mid; else fairHi = mid;
  }
  const raceFairP = fairLo;
  const raceFairRate = raceFairP / (1 - raceFairP);
  const meanBuy = NEED_B / BID;
  const meanSell = NEED_A / ASK;

  register(3, [
    {
      id: 'sp3-i1',
      title: L('Auf beiden Seiten gefüllt', 'Filled on both sides'),
      difficulty: 1,
      tags: ['expectation', 'market-making'],
      prompt: L(T`<p>Deine Bid-Fills kommen als Poisson-Prozess mit ${BID} pro Minute, deine Ask-Fills unabhängig davon mit ${ASK} pro Minute. Wie viele Minuten dauert es im Mittel, bis du auf beiden Seiten mindestens einmal gefüllt worden bist?</p>`,
        T`<p>Your bid fills arrive as a Poisson process at ${BID} per minute, your ask fills independently at ${ASK} per minute. How many minutes does it take on average until you have been filled at least once on each side?</p>`),
      answer: bothSides,
      percentHint: false,
      unit: L('Minuten', 'minutes'),
      answerText: m(T`\tfrac12 + 1 - \tfrac13 = \tfrac76 ` + is(bothSides, 3)),
      mistakes: [
        { value: 1 / ASK, message: L('Das ist die mittlere Wartezeit auf den Ask-Fill allein. Manchmal kommt der Bid-Fill aber erst danach.', 'That is the mean wait for the ask fill alone. But sometimes the bid fill comes even later.') },
        { value: bothSum, message: L('Du hast die beiden Wartezeiten addiert, als würdest du erst auf den Bid-Fill und danach auf den Ask-Fill warten. Beide Uhren laufen aber gleichzeitig.', 'You added the two waits, as if you waited for the bid fill first and for the ask fill afterwards. But both clocks run at the same time.') },
        { value: bothAfterFirst, message: L(T`Das ist nur, was nach dem ersten Fill im Mittel noch fehlt. Die Wartezeit auf den ersten Fill, im Mittel \(\tfrac13\) Minute, kommt dazu.`, T`That is only what is still missing on average after the first fill. The wait for the first fill, \(\tfrac13\) minute on average, comes on top.`) },
        { value: firstFill, message: L('Das ist die Wartezeit auf den ersten Fill, egal auf welcher Seite. Danach fehlt noch die andere Seite.', 'That is the wait for the first fill, on either side. After it the other side is still missing.') }
      ],
      hints: [
        L(T`Sei \(T_B\) die Wartezeit auf den ersten Bid-Fill und \(T_A\) die auf den ersten Ask-Fill. Welche Größe aus den beiden ist gesucht?`, T`Let \(T_B\) be the wait for the first bid fill and \(T_A\) the wait for the first ask fill. Which quantity built from the two are you after?`),
        L(T`Für zwei Zahlen ist \(\max + \min = \) Summe. Was weißt du über \(\min(T_B, T_A)\), den ersten Fill überhaupt?`, T`For two numbers, \(\max + \min = \) sum. What do you know about \(\min(T_B, T_A)\), the very first fill?`),
        L('Alternativ: Warte auf den ersten Fill und überlege, was danach noch fehlt.', 'Alternatively: wait for the first fill and think about what is still missing after it.')
      ],
      steps: [
        L(T`Gesucht ist \(E[\max(T_B, T_A)]\) mit unabhängigen exponentiellen \(T_B\) (Mittelwert \(\tfrac12\)) und \(T_A\) (Mittelwert 1).`, T`You need \(E[\max(T_B, T_A)]\) with independent exponential \(T_B\) (mean \(\tfrac12\)) and \(T_A\) (mean 1).`),
        L(T`Überlagerung: \(\min(T_B, T_A)\) ist exponentiell mit Rate ${BID + ASK}, Mittelwert \(\tfrac13\).`, T`Superposition: \(\min(T_B, T_A)\) is exponential with rate ${BID + ASK}, mean \(\tfrac13\).`),
        L(T`\(E[\max] = E[T_B] + E[T_A] - E[\min] = \tfrac12 + 1 - \tfrac13 = \tfrac76 ${is(bothSides, 3)}\) Minuten.`, T`\(E[\max] = E[T_B] + E[T_A] - E[\min] = \tfrac12 + 1 - \tfrac13 = \tfrac76 ${is(bothSides, 3)}\) minutes.`)
      ],
      solution: L(T`<p>Sei \(T_B\) die Wartezeit auf den ersten Bid-Fill (exponentiell mit Rate ${BID}, Mittelwert \(\tfrac12\) Minute) und \(T_A\) die auf den ersten Ask-Fill (Rate ${ASK}, Mittelwert 1 Minute). Beide Uhren laufen gleichzeitig; auf beiden Seiten gefüllt bist du zur Zeit \(\max(T_B, T_A)\). Für zwei Zahlen ist immer \(\max + \min = \) Summe, also</p>\[\begin{aligned}&E[\max(T_B, T_A)] \\ &\quad= E[T_B] + E[T_A] - E[\min(T_B, T_A)].\end{aligned}\]<p>Der erste Fill überhaupt ist der erste Fill des überlagerten Stroms mit Rate ${BID} + ${ASK} = ${BID + ASK}, also \(E[\min(T_B, T_A)] = \tfrac13\):</p>\[\begin{aligned}E[\max(T_B, T_A)] &= \tfrac12 + 1 - \tfrac13 \\ &= \tfrac76 ${is(bothSides, 3)}\ \text{Minuten}.\end{aligned}\]<p>Kontrolle über den ersten Fill: Er kommt im Mittel nach \(\tfrac13\) Minute. Mit \(\tfrac23\) ist es ein Bid-Fill; dann fehlt noch ein Ask-Fill, wegen der Gedächtnislosigkeit im Mittel 1 Minute. Mit \(\tfrac13\) ist es ein Ask-Fill; dann fehlt ein Bid-Fill, im Mittel \(\tfrac12\) Minute. Zusammen \(\tfrac13 + \tfrac23 \cdot 1 + \tfrac13 \cdot \tfrac12 = \tfrac76\).</p><p>Plausibel: Das liegt über 1 Minute, der Wartezeit auf die langsamere Seite allein, aber unter \(\tfrac12 + 1 = \tfrac32\), als liefen die Uhren nacheinander.</p>`,
        T`<p>Let \(T_B\) be the wait for the first bid fill (exponential with rate ${BID}, mean \(\tfrac12\) minute) and \(T_A\) the wait for the first ask fill (rate ${ASK}, mean 1 minute). Both clocks run at the same time; you have been filled on both sides at time \(\max(T_B, T_A)\). For two numbers, \(\max + \min = \) sum always holds, so</p>\[\begin{aligned}&E[\max(T_B, T_A)] \\ &\quad= E[T_B] + E[T_A] - E[\min(T_B, T_A)].\end{aligned}\]<p>The very first fill is the first fill of the merged stream with rate ${BID} + ${ASK} = ${BID + ASK}, so \(E[\min(T_B, T_A)] = \tfrac13\):</p>\[\begin{aligned}E[\max(T_B, T_A)] &= \tfrac12 + 1 - \tfrac13 \\ &= \tfrac76 ${is(bothSides, 3)}\ \text{minutes}.\end{aligned}\]<p>Check through the first fill: it comes after \(\tfrac13\) minute on average. With \(\tfrac23\) it is a bid fill; then an ask fill is still missing, 1 minute on average by memorylessness. With \(\tfrac13\) it is an ask fill; then a bid fill is missing, \(\tfrac12\) minute on average. Together \(\tfrac13 + \tfrac23 \cdot 1 + \tfrac13 \cdot \tfrac12 = \tfrac76\).</p><p>Sanity check: this is more than 1 minute, the wait for the slower side alone, but less than \(\tfrac12 + 1 = \tfrac32\), as if the clocks ran one after the other.</p>`),
      followUps: [
        { q: L('Wie wahrscheinlich liegen deine nächsten zwei Fills auf derselben Seite?', 'How likely is it that your next two fills are on the same side?'),
          a: L(T`Überlagert ist jeder Fill unabhängig mit \(\tfrac23\) ein Bid-Fill: \(\big(\tfrac23\big)^2 + \big(\tfrac13\big)^2 = \tfrac{${sameNum}}{${sameDen}} ${is(sameSide, 3)}\).`,
            T`Merged, each fill is a bid fill with \(\tfrac23\), independently: \(\big(\tfrac23\big)^2 + \big(\tfrac13\big)^2 = \tfrac{${sameNum}}{${sameDen}} ${is(sameSide, 3)}\).`) },
        { q: L(T`Dieselbe Gesamtrate von ${BID + ASK} Fills pro Minute, aber gleichmäßig verteilt: ${num(EVEN)} pro Minute auf jeder Seite. Wie lange dauert es jetzt?`, T`The same total rate of ${BID + ASK} fills per minute, but split evenly: ${num(EVEN)} per minute on each side. How long does it take now?`),
          a: L(T`\(\tfrac{1}{${tex(EVEN)}} + \tfrac{1}{${tex(EVEN)}} - \tfrac13 = ${tex(bothEven)}\) Minute, schneller als \(\tfrac76\). Bei fester Gesamtrate sind beide Seiten am schnellsten gefüllt, wenn der Fluss ausgeglichen ist; einseitiger Fluss lässt dein Inventar länger offen.`,
            T`\(\tfrac{1}{${tex(EVEN)}} + \tfrac{1}{${tex(EVEN)}} - \tfrac13 = ${tex(bothEven)}\) minute, faster than \(\tfrac76\). For a fixed total rate both sides are filled fastest when the flow is balanced; one-sided flow keeps your inventory open for longer.`) }
      ]
    },
    {
      id: 'sp3-i2',
      title: L('Fills in Paketen', 'Fills in bundles'),
      difficulty: 2,
      tags: ['variance', 'statistics'],
      prompt: L(T`<p>Marktorders erreichen deine Quotes als Poisson-Prozess mit ${ORDERS} pro Minute. Jede füllt dich, unabhängig von allem anderen, mit Wahrscheinlichkeit ½ einmal und mit ½ dreimal – je nachdem, wie tief sie in deine Preisstufen greift. Du zählst deine Fills Minute für Minute. Welchen Dispersionsindex \(D = \text{Varianz}/\text{Mittelwert}\) der Minutenzahlen erwartest du?</p>`,
        T`<p>Market orders reach your quotes as a Poisson process at ${ORDERS} per minute. Each one, independently of everything else, fills you once with probability ½ and three times with probability ½ – depending on how deep it reaches into your price levels. You count your fills minute by minute. What index of dispersion \(D = \text{variance}/\text{mean}\) of the minute counts do you expect?</p>`),
      answer: mixD,
      percentHint: false,
      answerText: m(T`\tfrac{${tex(mixVar)}}{${tex(mixMean)}} = ${tex(mixD)}`),
      mistakes: [
        { value: 1, message: L('Die Orders sind Poisson, die Fills aber nicht: Mehrere Fills auf einmal erhöhen die Streuung.', 'The orders are Poisson, but the fills are not: several fills at once increase the spread.') },
        { value: pairD, message: L(T`So wäre es, wenn jede Order genau ${num(pairD)} Fills brächte, so viele wie im Mittel. Dass die Paketgröße selbst schwankt, erhöht die Streuung zusätzlich.`, T`That is what you would get if every order brought exactly ${num(pairD)} fills, the average number. That the bundle size itself varies adds further spread.`) },
        { value: mixPerOrder, message: L(T`Das ist die Varianz \(${tex(mixVar)}\) geteilt durch die Rate der Orders. D teilt durch den Mittelwert der Fills, \(${tex(mixMean)}\).`, T`That is the variance \(${tex(mixVar)}\) divided by the rate of the orders. D divides by the mean number of fills, \(${tex(mixMean)}\).`) }
      ],
      hints: [
        L('Teile die Orders nach ihrer Größe auf: Orders mit einem Fill und Orders mit drei Fills. Was weißt du über diese beiden Ströme?', 'Split the orders by their size: orders with one fill and orders with three fills. What do you know about these two streams?'),
        L(T`Schreib die Fills einer Minute als \(M_1 + 3M_3\). Wie verhalten sich Varianzen bei einer Summe unabhängiger Größen und bei \(aX\)?`, T`Write the fills of a minute as \(M_1 + 3M_3\). How do variances behave for a sum of independent quantities and for \(aX\)?`)
      ],
      steps: [
        L(T`Ausdünnung: Orders mit einem Fill und Orders mit drei Fills sind unabhängige Poisson-Ströme mit je ${num(half)} pro Minute.`, T`Thinning: orders with one fill and orders with three fills are independent Poisson streams at ${num(half)} per minute each.`),
        L(T`Fills einer Minute \(F = M_1 + 3M_3\): \(E[F] = ${tex(half)} + 3 \cdot ${tex(half)} = ${tex(mixMean)}\).`, T`Fills of a minute \(F = M_1 + 3M_3\): \(E[F] = ${tex(half)} + 3 \cdot ${tex(half)} = ${tex(mixMean)}\).`),
        L(T`\(\operatorname{Var}(F) = ${tex(half)} + 9 \cdot ${tex(half)} = ${tex(mixVar)}\), weil die Ströme unabhängig sind und \(\operatorname{Var}(3X) = 9\operatorname{Var}(X)\).`, T`\(\operatorname{Var}(F) = ${tex(half)} + 9 \cdot ${tex(half)} = ${tex(mixVar)}\), because the streams are independent and \(\operatorname{Var}(3X) = 9\operatorname{Var}(X)\).`),
        L(T`\(D = ${tex(mixVar)}/${tex(mixMean)} = ${tex(mixD)}\), unabhängig von der Rate: Die Fills sind überdispers, obwohl die Orders Poisson sind.`, T`\(D = ${tex(mixVar)}/${tex(mixMean)} = ${tex(mixD)}\), whatever the rate: the fills are overdispersed although the orders are Poisson.`)
      ],
      solution: L(T`<p>Teile die Orders nach ihrer Größe auf. Jede Order hat unabhängig mit ½ einen Fill und mit ½ drei Fills – das ist eine Ausdünnung: Orders mit einem Fill kommen als Poisson-Strom mit \(${ORDERS} \cdot \tfrac12 = ${tex(half)}\) pro Minute, Orders mit drei Fills unabhängig davon ebenfalls mit \(${tex(half)}\) pro Minute. Mit ihren Anzahlen \(M_1\) und \(M_3\) in einer Minute sind deine Fills \(F = M_1 + 3M_3\). Bei Poisson sind Mittelwert und Varianz gleich; mit \(\operatorname{Var}(aX) = a^2\operatorname{Var}(X)\) und der Unabhängigkeit:</p>\[\begin{aligned}E[F] &= ${tex(half)} + 3 \cdot ${tex(half)} = ${tex(mixMean)}, \\ \operatorname{Var}(F) &= ${tex(half)} + 9 \cdot ${tex(half)} = ${tex(mixVar)}, \\ D &= \frac{${tex(mixVar)}}{${tex(mixMean)}} = ${tex(mixD)}.\end{aligned}\]<p>Allgemein ist \(D = E[K^2]/E[K]\) für die Zahl K der Fills pro Order, hier \(\tfrac{(1 + 9)/2}{(1 + 3)/2} = \tfrac52\); die Rate spielt keine Rolle. Ein Test auf „Poisson“ würde diese Fills ablehnen, obwohl der Strom der Orders Poisson ist.</p><p>Plausibel: Brächte jede Order genau einen Fill, wäre D = 1; brächte jede genau zwei, wäre \(D = ${tex(pairD)}\). Dass die Pakete verschieden groß sind, hebt D noch über die mittlere Paketgröße 2.</p>`,
        T`<p>Split the orders by their size. Each order independently has one fill with ½ and three fills with ½ – that is thinning: orders with one fill arrive as a Poisson stream at \(${ORDERS} \cdot \tfrac12 = ${tex(half)}\) per minute, and orders with three fills, independently, also at \(${tex(half)}\) per minute. With their counts \(M_1\) and \(M_3\) in a minute, your fills are \(F = M_1 + 3M_3\). For a Poisson count mean and variance are equal; with \(\operatorname{Var}(aX) = a^2\operatorname{Var}(X)\) and independence:</p>\[\begin{aligned}E[F] &= ${tex(half)} + 3 \cdot ${tex(half)} = ${tex(mixMean)}, \\ \operatorname{Var}(F) &= ${tex(half)} + 9 \cdot ${tex(half)} = ${tex(mixVar)}, \\ D &= \frac{${tex(mixVar)}}{${tex(mixMean)}} = ${tex(mixD)}.\end{aligned}\]<p>In general \(D = E[K^2]/E[K]\) for the number K of fills per order, here \(\tfrac{(1 + 9)/2}{(1 + 3)/2} = \tfrac52\); the rate plays no role. A check for “Poisson” would reject these fills although the stream of orders is Poisson.</p><p>Sanity check: if every order brought exactly one fill, D would be 1; if every order brought exactly two, \(D = ${tex(pairD)}\). That the bundles differ in size lifts D even above the average bundle size 2.</p>`),
      followUps: [
        { q: L('Und wenn jede Order genau zwei Fills brächte?', 'And if every order brought exactly two fills?'),
          a: L(T`Dann ist \(F = 2M\) mit M Poisson-verteilt mit Mittelwert ${ORDERS}: \(E[F] = ${pairMean}\), \(\operatorname{Var}(F) = 4 \cdot ${ORDERS} = ${pairVar}\), also \(D = ${tex(pairD)}\). Gleicher Mittelwert, weniger Streuung; passend dazu \(E[K^2]/E[K] = 4/2 = 2\).`,
            T`Then \(F = 2M\) with M Poisson with mean ${ORDERS}: \(E[F] = ${pairMean}\), \(\operatorname{Var}(F) = 4 \cdot ${ORDERS} = ${pairVar}\), so \(D = ${tex(pairD)}\). The same mean, less spread; consistently, \(E[K^2]/E[K] = 4/2 = 2\).`) },
        { q: L(T`Du zählst ${pairN} Fills in ${pairT} Minuten. Welchen Standardfehler der Fill-Rate gibst du ehrlicherweise an?`, T`You count ${pairN} fills in ${pairT} minutes. What standard error of the fill rate do you honestly report?`),
          a: L(T`Naiv \(\sqrt{${pairN}}/${pairT} ${is(seNaive, 3)}\) pro Minute. Mit \(D = ${tex(mixD)}\) ist die Varianz der Zählung ${num(mixD)}-mal so groß: \(\sqrt{${tex(mixD)} \cdot ${pairN}}/${pairT} ${is(seHonest, 3)}\) pro Minute. Das naive Intervall wäre \(\sqrt{${tex(mixD)}} ${is(Math.sqrt(mixD), 2)}\)-mal zu schmal.`,
            T`Naively \(\sqrt{${pairN}}/${pairT} ${is(seNaive, 3)}\) per minute. With \(D = ${tex(mixD)}\) the variance of the count is ${num(mixD)} times as large: \(\sqrt{${tex(mixD)} \cdot ${pairN}}/${pairT} ${is(seHonest, 3)}\) per minute. The naive interval would be \(\sqrt{${tex(mixD)}} ${is(Math.sqrt(mixD), 2)}\) times too narrow.`) }
      ]
    },
    {
      id: 'sp3-i3',
      title: L('Welches Programm ist zuerst fertig?', 'Which programme finishes first?'),
      difficulty: 3,
      tags: ['counting', 'market-making'],
      prompt: L(T`<p>Du fährst zwei Programme gleichzeitig: ${NEED_B} Lots über deinen Bid kaufen und ${NEED_A} Lots über deinen Ask verkaufen. Bid-Fills kommen als Poisson-Prozess mit ${BID} pro Minute, Ask-Fills unabhängig davon mit ${ASK} pro Minute, und jeder Fill erledigt ein Lot. Wie wahrscheinlich ist das Kaufprogramm zuerst fertig?</p>`,
        T`<p>You run two programmes at once: buy ${NEED_B} lots on your bid and sell ${NEED_A} lots on your ask. Bid fills arrive as a Poisson process at ${BID} per minute, ask fills independently at ${ASK} per minute, and each fill completes one lot. How likely is it that the buy programme finishes first?</p>`),
      answer: race,
      answerText: m(T`\tfrac{${Math.round(race * 27)}}{27} ` + is(race, 3)),
      mistakes: [
        { value: pBid, message: L('Das ist das Rennen um einen einzigen Fill. Das Kaufprogramm braucht drei Fills, das Verkaufsprogramm nur zwei.', 'That is the race for a single fill. The buy programme needs three fills, the sell programme only two.') },
        { value: raceRow, message: L('Das sind drei Bid-Fills direkt hintereinander. Ein einzelner Ask-Fill dazwischen schadet aber nicht.', 'That is three bid fills in a row. But a single ask fill in between does no harm.') },
        { value: raceTerms[0], message: L('Das ist „genau 3 der ersten 4 Fills auf dem Bid“. Auch vier Bid-Fills hintereinander lassen das Kaufprogramm gewinnen.', 'That is “exactly 3 of the first 4 fills on the bid”. Four bid fills in a row also let the buy programme win.') },
        { value: 1 - race, message: L('Das ist die Wahrscheinlichkeit, dass das Verkaufsprogramm zuerst fertig ist.', 'That is the probability that the sell programme finishes first.') }
      ],
      hints: [
        L(T`Überlagere die beiden Ströme: Jeder Fill ist unabhängig mit Wahrscheinlichkeit \(\tfrac23\) ein Bid-Fill.`, T`Merge the two streams: each fill is a bid fill with probability \(\tfrac23\), independently.`),
        L('Nach höchstens wie vielen Fills ist das Rennen entschieden?', 'After at most how many fills is the race decided?'),
        L('Stell dir vor, du schaust in jedem Fall auf die ersten 4 Fills. Woran erkennst du dort, dass das Kaufprogramm gewonnen hat?', 'Imagine you always look at the first 4 fills. How can you tell from them that the buy programme has won?')
      ],
      steps: [
        L(T`Überlagert ist jeder Fill unabhängig mit \(p = \tfrac23\) ein Bid-Fill.`, T`Merged, each fill is a bid fill with \(p = \tfrac23\), independently.`),
        L(T`Nach ${decide} Fills ist das Rennen sicher entschieden: Dann gab es ${NEED_B} Bid-Fills oder ${NEED_A} Ask-Fills.`, T`After ${decide} fills the race is surely decided: by then there were ${NEED_B} bid fills or ${NEED_A} ask fills.`),
        L(T`Kaufprogramm zuerst \(\Leftrightarrow\) mindestens ${NEED_B} Bid-Fills unter den ersten ${decide}.`, T`Buy programme first \(\Leftrightarrow\) at least ${NEED_B} bid fills among the first ${decide}.`),
        L(T`\(4\big(\tfrac23\big)^3\tfrac13 + \big(\tfrac23\big)^4 = \tfrac{32}{81} + \tfrac{16}{81} = \tfrac{16}{27} ${is(race, 3)}\).`, T`\(4\big(\tfrac23\big)^3\tfrac13 + \big(\tfrac23\big)^4 = \tfrac{32}{81} + \tfrac{16}{81} = \tfrac{16}{27} ${is(race, 3)}\).`)
      ],
      solution: L(T`<p>Überlagert kommen Fills mit Rate ${BID + ASK}, und jeder ist unabhängig mit \(p = \tfrac23\) ein Bid-Fill. Nach ${decide} = ${NEED_B} + ${NEED_A} − 1 Fills ist das Rennen sicher entschieden, denn ${NEED_B - 1} Bid- und ${NEED_A - 1} Ask-Fills sind höchstens ${decide - 1}. Das Kaufprogramm gewinnt genau dann, wenn unter den ersten ${decide} Fills mindestens ${NEED_B} Bid-Fills sind (ob danach noch Fills „gezählt“ werden, ändert nichts):</p>\[\begin{aligned}P &= \binom43\big(\tfrac23\big)^3\tfrac13 + \big(\tfrac23\big)^4 \\ &= \tfrac{32}{81} + \tfrac{16}{81} = \tfrac{16}{27} ${is(race, 3)}.\end{aligned}\]<p>Kontrolle durch Aufzählen der Reihenfolgen, die das Kaufprogramm gewinnen lassen: BBB mit \(\tfrac{8}{27}\) und ABBB, BABB, BBAB mit je \(\big(\tfrac23\big)^3\tfrac13 = \tfrac{8}{81}\): zusammen \(\tfrac{24}{81} + \tfrac{24}{81} = \tfrac{16}{27}\).</p><p>Plausibel: Bei gleichen Raten gewänne das Kaufprogramm nur mit \(\tfrac{5}{16} ${is(raceEven, 3)}\), weil es einen Fill mehr braucht. Die doppelte Rate dreht das Rennen.</p>`,
        T`<p>Merged, fills arrive at rate ${BID + ASK}, and each one is a bid fill with \(p = \tfrac23\), independently. After ${decide} = ${NEED_B} + ${NEED_A} − 1 fills the race is surely decided, because ${NEED_B - 1} bid fills and ${NEED_A - 1} ask fill make at most ${decide - 1}. The buy programme wins exactly when at least ${NEED_B} of the first ${decide} fills are bid fills (whether later fills are “counted” changes nothing):</p>\[\begin{aligned}P &= \binom43\big(\tfrac23\big)^3\tfrac13 + \big(\tfrac23\big)^4 \\ &= \tfrac{32}{81} + \tfrac{16}{81} = \tfrac{16}{27} ${is(race, 3)}.\end{aligned}\]<p>Check by listing the orders that let the buy programme win: BBB with \(\tfrac{8}{27}\), and ABBB, BABB, BBAB with \(\big(\tfrac23\big)^3\tfrac13 = \tfrac{8}{81}\) each: together \(\tfrac{24}{81} + \tfrac{24}{81} = \tfrac{16}{27}\).</p><p>Sanity check: with equal rates the buy programme would win only with \(\tfrac{5}{16} ${is(raceEven, 3)}\), because it needs one fill more. The doubled rate turns the race around.</p>`),
      followUps: [
        { q: L(T`Bei welcher Bid-Rate (Ask weiter ${ASK} pro Minute) wäre das Rennen ausgeglichen?`, T`At what bid rate (ask still ${ASK} per minute) would the race be even?`),
          a: L(T`Gesucht ist der Bid-Anteil p mit \(4p^3(1-p) + p^4 = \tfrac12\), also \(4p^3 - 3p^4 = \tfrac12\). Probieren oder Halbieren des Intervalls ergibt \(p ${is(raceFairP, 3)}\), also eine Bid-Rate von \(p/(1-p) ${is(raceFairRate, 2)}\) pro Minute.`,
            T`You need the bid share p with \(4p^3(1-p) + p^4 = \tfrac12\), that is \(4p^3 - 3p^4 = \tfrac12\). Trial and error or halving the interval gives \(p ${is(raceFairP, 3)}\), so a bid rate of \(p/(1-p) ${is(raceFairRate, 2)}\) per minute.`) },
        { q: L('Wie lange dauern die beiden Programme jeweils im Mittel?', 'How long does each programme take on average?'),
          a: L(T`Kaufen: \(E[S_${NEED_B}] = ${NEED_B}/${BID} = ${tex(meanBuy)}\) Minuten; verkaufen: \(${NEED_A}/${ASK} = ${tex(meanSell)}\) Minuten. Das Kaufprogramm ist im Mittel nur eine halbe Minute schneller und gewinnt doch bloß in ${pct(race, 0)} der Fälle – die Wartezeiten streuen stark.`,
            T`Buying: \(E[S_${NEED_B}] = ${NEED_B}/${BID} = ${tex(meanBuy)}\) minutes; selling: \(${NEED_A}/${ASK} = ${tex(meanSell)}\) minutes. The buy programme is only half a minute faster on average and wins in just ${pct(race, 0)} of the cases – the waiting times spread a lot.`) }
      ]
    }
  ]);

  // ---------- Level 4: Markov-Ketten – Übergänge ----------

  // One sell among the next two trades. Order of the states: buy, sell.
  const TR = [[0.7, 0.3], [0.4, 0.6]];
  const pathBBS = TR[0][0] * TR[0][1];                                 // buy → buy → sell
  const pathBSB = TR[0][1] * TR[1][0];                                 // buy → sell → buy
  const oneSell = pathBBS + pathBSB;                                   // 0.33
  const oneSellIndep = 2 * TR[0][1] * TR[0][0];                        // as if the trades were independent
  const secondSell = mul(TR, TR)[0][1];                                // 0.39
  const threeSells = TR[0][1] * TR[1][1] * TR[1][1];                   // 0.108

  // The lost second. Order: narrow, wide.
  const SPR = [[0.8, 0.2], [0.4, 0.6]];
  const SPR2 = mul(SPR, SPR);
  const SPR3 = mul(SPR2, SPR);
  const viaNarrow = SPR[0][0] * SPR[0][0];                             // narrow → narrow → narrow
  const viaWide = SPR[0][1] * SPR[1][0];                               // narrow → wide → narrow
  const lostWide = viaWide / SPR2[0][0];                               // 1/9
  const toWideNarrow = SPR[0][0] * SPR[0][1];                          // narrow → narrow → wide
  const toWideWide = SPR[0][1] * SPR[1][1];                            // narrow → wide → wide
  const lostWideEnd = toWideWide / SPR2[0][1];                         // 3/7
  const allNarrow3 = Math.pow(SPR[0][0], 3);
  const bothNarrow = allNarrow3 / SPR3[0][0];                          // 0.744

  // Thin at least once in three minutes, starting deep. Order: thin, normal, deep.
  const BOOK = [[0.5, 0.4, 0.1], [0.2, 0.6, 0.2], [0.1, 0.3, 0.6]];
  const QSUB = [[BOOK[1][1], BOOK[1][2]], [BOOK[2][1], BOOK[2][2]]];   // normal and deep only: the paths that avoid thin
  const avoid = [[0, 1]];                                              // P(normal, not yet thin), P(deep, not yet thin)
  for (let k = 0; k < 3; k++) avoid.push(mul([avoid[k]], QSUB)[0]);
  const neverThin = sum(avoid[3]);                                     // 0.666
  const thinOnce = 1 - neverThin;                                      // 0.334
  const thinIndep = 1 - Math.pow(1 - BOOK[2][0], 3);                   // 0.1 each minute, as if independent
  const BOOK2 = mul(BOOK, BOOK);
  const BOOK3 = mul(BOOK2, BOOK);
  const thinAt = [BOOK[2][0], BOOK2[2][0], BOOK3[2][0]];               // thin exactly at minute 1, 2, 3
  const thinSum = sum(thinAt);                                         // 0.478, the expected number of thin minutes
  // The same method for "never deep in three minutes, starting thin": strike out deep.
  const QDEEP = [[BOOK[0][0], BOOK[0][1]], [BOOK[1][0], BOOK[1][1]]];
  const avoidDeep = [[1, 0]];
  for (let k = 0; k < 3; k++) avoidDeep.push(mul([avoidDeep[k]], QDEEP)[0]);
  const neverDeep = sum(avoidDeep[3]);                                 // 0.649

  register(4, [
    {
      id: 'sp4-i1',
      title: L('Ein Verkauf unter den nächsten zwei', 'One sell among the next two trades'),
      difficulty: 1,
      tags: ['markov'],
      prompt: L(T`<p>Jeder Trade ist ein Kauf oder ein Verkauf, und die Art des nächsten Trades hängt nur vom letzten ab: Nach einem Kauf folgt mit Wahrscheinlichkeit ${num(TR[0][0])} wieder ein Kauf, nach einem Verkauf mit ${num(TR[1][1])} wieder ein Verkauf. Der letzte Trade war ein Kauf. Wie wahrscheinlich ist genau einer der nächsten beiden Trades ein Verkauf?</p>`,
        T`<p>Each trade is a buy or a sell, and the type of the next trade depends only on the last one: after a buy, another buy follows with probability ${num(TR[0][0])}; after a sell, another sell follows with ${num(TR[1][1])}. The last trade was a buy. How likely is it that exactly one of the next two trades is a sell?</p>`),
      answer: oneSell,
      answerText: m(T`${tex(pathBBS)} + ${tex(pathBSB)} = ${tex(oneSell)}`),
      mistakes: [
        { value: oneSellIndep, message: L(T`Das rechnet, als wären die Trades unabhängig mit \(P(\text{Verkauf}) = ${tex(TR[0][1])}\). Nach einem Verkauf folgt aber seltener ein Kauf.`, T`That treats the trades as independent with \(P(\text{sell}) = ${tex(TR[0][1])}\). But after a sell a buy is less likely.`) },
        { value: pathBBS, message: L('Das ist nur die Reihenfolge Kauf, dann Verkauf. Der Verkauf kann auch zuerst kommen.', 'That is only the order buy, then sell. The sell can also come first.') },
        { value: secondSell, message: L('Das ist „der übernächste Trade ist ein Verkauf“. Gefragt ist „genau einer der beiden“.', 'That is “the trade after next is a sell”. The question asks for “exactly one of the two”.') }
      ],
      hints: [
        L('Welche Folgen der nächsten zwei Trades enthalten genau einen Verkauf?', 'Which sequences of the next two trades contain exactly one sell?'),
        L('Multipliziere entlang jedes Pfades die Übergangswahrscheinlichkeiten, dann addiere die Pfade.', 'Multiply the transition probabilities along each path, then add the paths.')
      ],
      steps: [
        L('Zwei Pfade ab dem Kauf: Kauf → Verkauf und Verkauf → Kauf.', 'Two paths from the buy: buy → sell and sell → buy.'),
        L(T`\(${tex(TR[0][0])} \cdot ${tex(TR[0][1])} = ${tex(pathBBS)}\) und \(${tex(TR[0][1])} \cdot ${tex(TR[1][0])} = ${tex(pathBSB)}\).`, T`\(${tex(TR[0][0])} \cdot ${tex(TR[0][1])} = ${tex(pathBBS)}\) and \(${tex(TR[0][1])} \cdot ${tex(TR[1][0])} = ${tex(pathBSB)}\).`),
        L(T`Zusammen \(${tex(oneSell)}\).`, T`Together \(${tex(oneSell)}\).`)
      ],
      solution: L(T`<p>Vom Kauf aus gibt es zwei Pfade mit genau einem Verkauf unter den nächsten beiden Trades. Entlang eines Pfades wird multipliziert (Markov-Eigenschaft), über die Pfade addiert:</p>\[\begin{aligned}\text{K} \to \text{K} \to \text{V}:&\ \ ${tex(TR[0][0])} \cdot ${tex(TR[0][1])} = ${tex(pathBBS)} \\ \text{K} \to \text{V} \to \text{K}:&\ \ ${tex(TR[0][1])} \cdot ${tex(TR[1][0])} = ${tex(pathBSB)} \\ \text{zusammen}:&\ \ ${tex(oneSell)}\end{aligned}\]<p>Plausibel: Wären die Trades unabhängig mit \(P(\text{Verkauf}) = ${tex(TR[0][1])}\), käme \(2 \cdot ${tex(TR[0][1])} \cdot ${tex(TR[0][0])} = ${tex(oneSellIndep)}\) heraus. Hier bleiben Käufe gern Käufe und Verkäufe gern Verkäufe, deshalb sind gemischte Paare seltener.</p>`,
        T`<p>From the buy there are two paths with exactly one sell among the next two trades. Along a path you multiply (Markov property), across the paths you add:</p>\[\begin{aligned}\text{B} \to \text{B} \to \text{S}:&\ \ ${tex(TR[0][0])} \cdot ${tex(TR[0][1])} = ${tex(pathBBS)} \\ \text{B} \to \text{S} \to \text{B}:&\ \ ${tex(TR[0][1])} \cdot ${tex(TR[1][0])} = ${tex(pathBSB)} \\ \text{together}:&\ \ ${tex(oneSell)}\end{aligned}\]<p>Sanity check: if the trades were independent with \(P(\text{sell}) = ${tex(TR[0][1])}\), you would get \(2 \cdot ${tex(TR[0][1])} \cdot ${tex(TR[0][0])} = ${tex(oneSellIndep)}\). Here buys like to stay buys and sells like to stay sells, so mixed pairs are rarer.</p>`),
      followUps: [
        { q: L('Wie wahrscheinlich sind die nächsten drei Trades alle Verkäufe?', 'How likely is it that the next three trades are all sells?'),
          a: L(T`Ein Pfad: \(${tex(TR[0][1])} \cdot ${tex(TR[1][1])} \cdot ${tex(TR[1][1])} = ${tex(threeSells)}\).`, T`One path: \(${tex(TR[0][1])} \cdot ${tex(TR[1][1])} \cdot ${tex(TR[1][1])} = ${tex(threeSells)}\).`) },
        { q: L('Wie wahrscheinlich ist der übernächste Trade ein Verkauf, egal was dazwischen kommt?', 'How likely is it that the trade after next is a sell, whatever comes in between?'),
          a: L(T`Das ist der Eintrag \((P^2)_{12}\) (Zustand 1 = Kauf, 2 = Verkauf): \(${tex(TR[0][0])} \cdot ${tex(TR[0][1])} + ${tex(TR[0][1])} \cdot ${tex(TR[1][1])} = ${tex(secondSell)}\) – mehr als ${num(TR[0][1])}, weil ein erster Verkauf gern einen zweiten nach sich zieht.`,
            T`That is the entry \((P^2)_{12}\) (state 1 = buy, 2 = sell): \(${tex(TR[0][0])} \cdot ${tex(TR[0][1])} + ${tex(TR[0][1])} \cdot ${tex(TR[1][1])} = ${tex(secondSell)}\) – more than ${num(TR[0][1])}, because a first sell tends to bring a second one.`) }
      ]
    },
    {
      id: 'sp4-i2',
      title: L('Die verlorene Sekunde', 'The lost second'),
      difficulty: 2,
      tags: ['markov', 'conditional'],
      prompt: L(T`<p>Jede Sekunde ist der Spread eng oder weit, als Markov-Kette: Ein enger Spread wird mit Wahrscheinlichkeit ${num(SPR[0][1])} weit, ein weiter mit ${num(SPR[1][0])} wieder eng. Dein Log zeigt einen engen Spread in Sekunde 0 und in Sekunde 2, aber der Eintrag für Sekunde 1 fehlt. Wie wahrscheinlich war der Spread in Sekunde 1 weit?</p>`,
        T`<p>Each second the spread is narrow or wide, as a Markov chain: a narrow spread turns wide with probability ${num(SPR[0][1])}, a wide one turns narrow again with ${num(SPR[1][0])}. Your log shows a narrow spread at second 0 and at second 2, but the entry for second 1 is missing. How likely was the spread wide at second 1?</p>`),
      answer: lostWide,
      answerText: m(T`\tfrac{${tex(viaWide)}}{${tex(SPR2[0][0])}} = \tfrac19 ` + is(lostWide, 3)),
      mistakes: [
        { value: SPR[0][1], message: L('Das ist P(weit in Sekunde 1 | eng in Sekunde 0). Die Beobachtung „eng in Sekunde 2“ fehlt darin.', 'That is P(wide at second 1 | narrow at second 0). It leaves out the observation “narrow at second 2”.') },
        { value: viaWide, message: L('Das ist die Wahrscheinlichkeit des Pfades eng → weit → eng, noch nicht bedingt. Teile durch P(eng in Sekunde 2 | eng in Sekunde 0).', 'That is the probability of the path narrow → wide → narrow, not yet conditioned. Divide by P(narrow at second 2 | narrow at second 0).') },
        { value: SPR2[0][0], message: L('Das ist P(eng in Sekunde 2 | eng in Sekunde 0), der Nenner der Rechnung.', 'That is P(narrow at second 2 | narrow at second 0), the denominator of the calculation.') }
      ],
      hints: [
        L('Zwei Pfade führen von „eng“ in Sekunde 0 zu „eng“ in Sekunde 2. Welche?', 'Two paths lead from “narrow” at second 0 to “narrow” at second 2. Which?'),
        L('Bedingte Wahrscheinlichkeit: Welcher Anteil der Wahrscheinlichkeit aller Pfade, die in Sekunde 2 eng sind, entfällt auf den Pfad über „weit“?', 'Conditional probability: what share of the probability of all paths that are narrow at second 2 falls on the path through “wide”?')
      ],
      steps: [
        L(T`Pfade: eng → eng → eng mit \(${tex(SPR[0][0])}^2 = ${tex(viaNarrow)}\); eng → weit → eng mit \(${tex(SPR[0][1])} \cdot ${tex(SPR[1][0])} = ${tex(viaWide)}\).`, T`Paths: narrow → narrow → narrow with \(${tex(SPR[0][0])}^2 = ${tex(viaNarrow)}\); narrow → wide → narrow with \(${tex(SPR[0][1])} \cdot ${tex(SPR[1][0])} = ${tex(viaWide)}\).`),
        L(T`Zusammen \(P(X_2 = \text{eng} \mid X_0 = \text{eng}) = ${tex(SPR2[0][0])}\).`, T`Together \(P(X_2 = \text{narrow} \mid X_0 = \text{narrow}) = ${tex(SPR2[0][0])}\).`),
        L(T`\(P(X_1 = \text{weit} \mid X_0 = X_2 = \text{eng}) = \tfrac{${tex(viaWide)}}{${tex(SPR2[0][0])}} = \tfrac19 ${is(lostWide, 3)}\).`, T`\(P(X_1 = \text{wide} \mid X_0 = X_2 = \text{narrow}) = \tfrac{${tex(viaWide)}}{${tex(SPR2[0][0])}} = \tfrac19 ${is(lostWide, 3)}\).`)
      ],
      solution: L(T`<p>Gegeben ist der Start (eng in Sekunde 0); die Beobachtung „eng in Sekunde 2“ ist die Bedingung. Zwei Pfade passen dazu, ihre Wahrscheinlichkeiten sind Produkte entlang des Pfades:</p>\[\begin{aligned}\text{E} \to \text{E} \to \text{E}:&\ \ ${tex(SPR[0][0])} \cdot ${tex(SPR[0][0])} = ${tex(viaNarrow)} \\ \text{E} \to \text{W} \to \text{E}:&\ \ ${tex(SPR[0][1])} \cdot ${tex(SPR[1][0])} = ${tex(viaWide)}\end{aligned}\]<p>(E = eng, W = weit.)</p><p>Zusammen ist \(P(X_2 = \text{eng} \mid X_0 = \text{eng}) = (P^2)_{11} = ${tex(SPR2[0][0])}\). Nach der Definition der bedingten Wahrscheinlichkeit:</p>\[\begin{aligned}&P(X_1 = \text{W} \mid X_0 = \text{E},\ X_2 = \text{E}) \\ &\quad= \frac{${tex(viaWide)}}{${tex(SPR2[0][0])}} = \frac19 ${is(lostWide, 3)}.\end{aligned}\]<p>Plausibel: Das ist weniger als ${num(SPR[0][1])}, die Chance ohne die Beobachtung in Sekunde 2. Ein weiter Spread in Sekunde 1 hätte in Sekunde 2 wieder eng werden müssen, was nur mit ${num(SPR[1][0])} passiert – die spätere Beobachtung spricht also gegen „weit“.</p>`,
        T`<p>The start is given (narrow at second 0); the observation “narrow at second 2” is the condition. Two paths fit, and their probabilities are products along the path:</p>\[\begin{aligned}\text{N} \to \text{N} \to \text{N}:&\ \ ${tex(SPR[0][0])} \cdot ${tex(SPR[0][0])} = ${tex(viaNarrow)} \\ \text{N} \to \text{W} \to \text{N}:&\ \ ${tex(SPR[0][1])} \cdot ${tex(SPR[1][0])} = ${tex(viaWide)}\end{aligned}\]<p>(N = narrow, W = wide.)</p><p>Together \(P(X_2 = \text{narrow} \mid X_0 = \text{narrow}) = (P^2)_{11} = ${tex(SPR2[0][0])}\). By the definition of conditional probability:</p>\[\begin{aligned}&P(X_1 = \text{W} \mid X_0 = \text{N},\ X_2 = \text{N}) \\ &\quad= \frac{${tex(viaWide)}}{${tex(SPR2[0][0])}} = \frac19 ${is(lostWide, 3)}.\end{aligned}\]<p>Sanity check: this is less than ${num(SPR[0][1])}, the chance without the observation at second 2. A wide spread at second 1 would have had to turn narrow again at second 2, which happens only with ${num(SPR[1][0])} – so the later observation speaks against “wide”.</p>`),
      followUps: [
        { q: L('Und wenn das Log in Sekunde 2 einen weiten Spread zeigte?', 'And if the log showed a wide spread at second 2?'),
          a: L(T`Pfade eng → eng → weit (\(${tex(SPR[0][0])} \cdot ${tex(SPR[0][1])} = ${tex(toWideNarrow)}\)) und eng → weit → weit (\(${tex(SPR[0][1])} \cdot ${tex(SPR[1][1])} = ${tex(toWideWide)}\)): \(\tfrac{${tex(toWideWide)}}{${tex(SPR2[0][1])}} = \tfrac37 ${is(lostWideEnd, 3)}\). Jetzt spricht die spätere Beobachtung für „weit“.`,
            T`Paths narrow → narrow → wide (\(${tex(SPR[0][0])} \cdot ${tex(SPR[0][1])} = ${tex(toWideNarrow)}\)) and narrow → wide → wide (\(${tex(SPR[0][1])} \cdot ${tex(SPR[1][1])} = ${tex(toWideWide)}\)): \(\tfrac{${tex(toWideWide)}}{${tex(SPR2[0][1])}} = \tfrac37 ${is(lostWideEnd, 3)}\). Now the later observation speaks for “wide”.`) },
        { q: L('Sekunde 0 und Sekunde 3 eng, die Sekunden 1 und 2 fehlen. Wie wahrscheinlich waren beide eng?', 'Seconds 0 and 3 narrow, seconds 1 and 2 missing. How likely were both narrow?'),
          a: L(T`Pfad eng → eng → eng → eng: \(${tex(SPR[0][0])}^3 = ${tex(allNarrow3)}\); alle Pfade von eng nach eng in drei Schritten: \((P^3)_{11} = ${tex(SPR3[0][0])}\). Also \(\tfrac{${tex(allNarrow3)}}{${tex(SPR3[0][0])}} ${is(bothNarrow, 3)}\).`,
            T`Path narrow → narrow → narrow → narrow: \(${tex(SPR[0][0])}^3 = ${tex(allNarrow3)}\); all paths from narrow to narrow in three steps: \((P^3)_{11} = ${tex(SPR3[0][0])}\). So \(\tfrac{${tex(allNarrow3)}}{${tex(SPR3[0][0])}} ${is(bothNarrow, 3)}\).`) }
      ]
    },
    {
      id: 'sp4-i3',
      title: L('Mindestens einmal dünn', 'Thin at least once'),
      difficulty: 3,
      tags: ['markov', 'recursion'],
      prompt: L(T`<p>Ein Orderbuch ist dünn, normal oder tief und wechselt jede Minute nach</p>\[P = ${mat(BOOK)}\]<p>(Zeilen und Spalten in der Reihenfolge dünn, normal, tief). Jetzt ist es tief. Wie wahrscheinlich ist es in den nächsten drei Minuten mindestens einmal dünn?</p>`,
        T`<p>An order book is thin, normal or deep and changes each minute according to</p>\[P = ${mat(BOOK)}\]<p>(rows and columns in the order thin, normal, deep). It is deep now. How likely is it to be thin at least once in the next three minutes?</p>`),
      answer: thinOnce,
      answerText: m(T`1 - ${tex(neverThin)} = ${tex(thinOnce)}`),
      mistakes: [
        { value: thinAt[2], message: L(T`Das ist \((P^3)_{31}\), „dünn genau in Minute 3“. Gefragt ist „irgendwann in den drei Minuten“.`, T`That is \((P^3)_{31}\), “thin exactly at minute 3”. The question asks for “at some point in the three minutes”.`) },
        { value: thinIndep, message: L(T`Das rechnet jede Minute mit derselben Chance ${num(BOOK[2][0])} wie aus „tief“. Nach einer Minute ist das Buch aber oft schon normal, und von dort wird es leichter dünn.`, T`That uses the same chance ${num(BOOK[2][0])} as from “deep” in every minute. But after a minute the book is often normal already, and from there it turns thin more easily.`) },
        { value: thinSum, message: L('Die Ereignisse „dünn in Minute 1“, „in Minute 2“ und „in Minute 3“ überlappen sich: Ein Pfad, der zweimal dünn ist, wird doppelt gezählt.', 'The events “thin at minute 1”, “at minute 2” and “at minute 3” overlap: a path that is thin twice is counted twice.') }
      ],
      hints: [
        L('„Mindestens einmal“ – denk an das Gegenereignis „nie dünn“.', '“At least once” – think of the complement “never thin”.'),
        L('Verfolge nur die Pfade, die „dünn“ meiden: Streiche Zeile und Spalte „dünn“ aus der Matrix.', 'Follow only the paths that avoid “thin”: strike out the row and the column “thin” from the matrix.'),
        L('Rechne Minute für Minute die Wahrscheinlichkeiten aus, normal oder tief zu sein, ohne „dünn“ berührt zu haben.', 'Compute minute by minute the probabilities of being normal or deep without having touched “thin”.')
      ],
      steps: [
        L('Gegenereignis: drei Minuten lang nie dünn.', 'Complement: never thin for three minutes.'),
        L(T`Ohne „dünn“ bleibt \(Q = ${mat(QSUB)}\) auf (normal, tief).`, T`Without “thin”, \(Q = ${mat(QSUB)}\) on (normal, deep) remains.`),
        L(T`Start \(${vec(avoid[0])}\), dann \(${vec(avoid[1])}\), \(${vec(avoid[2])}\), \(${vec(avoid[3], 3)}\): nie dünn mit \(${tex(neverThin)}\).`, T`Start \(${vec(avoid[0])}\), then \(${vec(avoid[1])}\), \(${vec(avoid[2])}\), \(${vec(avoid[3], 3)}\): never thin with \(${tex(neverThin)}\).`),
        L(T`Mindestens einmal dünn: \(1 - ${tex(neverThin)} = ${tex(thinOnce)}\).`, T`Thin at least once: \(1 - ${tex(neverThin)} = ${tex(thinOnce)}\).`)
      ],
      solution: L(T`<p>Rechne das Gegenereignis „in den drei Minuten nie dünn“. Dafür zählen nur die Pfade, die zwischen normal und tief bleiben. Streicht man Zeile und Spalte „dünn“, bleibt</p>\[Q = ${mat(QSUB)}\]<p>auf (normal, tief); die Zeilen summieren sich nicht mehr zu 1, weil der fehlende Rest nach „dünn“ fließt. (Gleichwertig: Mach „dünn“ absorbierend, dann zählt jeder Pfad, der einmal dünn war, am Ende als dünn.) Minute für Minute, mit dem Start tief:</p>\[\begin{aligned}\text{jetzt}:&\ \ ${vec(avoid[0])} \\ \text{Minute 1}:&\ \ ${vec(avoid[1])} \\ \text{Minute 2}:&\ \ ${vec(avoid[2])} \\ \text{Minute 3}:&\ \ ${vec(avoid[3], 3)}\end{aligned}\]<p>Nie dünn: \(${tex(avoid[3][0], 3)} + ${tex(avoid[3][1], 3)} = ${tex(neverThin)}\). Also</p>\[\begin{aligned}&P(\text{mindestens einmal dünn}) \\ &\quad= 1 - ${tex(neverThin)} = ${tex(thinOnce)}.\end{aligned}\]<p>Plausibel: Das liegt über \(P(\text{dünn in Minute 3}) = (P^3)_{31} = ${tex(thinAt[2])}\), aber unter der Summe der drei Minutenwahrscheinlichkeiten \(${tex(thinAt[0])} + ${tex(thinAt[1])} + ${tex(thinAt[2])} = ${tex(thinSum)}\), die Pfade mit mehreren dünnen Minuten mehrfach zählt.</p>`,
        T`<p>Compute the complement “never thin in the three minutes”. Only the paths that stay between normal and deep count for it. Striking out the row and the column “thin” leaves</p>\[Q = ${mat(QSUB)}\]<p>on (normal, deep); the rows no longer add up to 1, because the missing rest flows to “thin”. (Equivalently: make “thin” absorbing; then every path that was thin once counts as thin at the end.) Minute by minute, starting deep:</p>\[\begin{aligned}\text{now}:&\ \ ${vec(avoid[0])} \\ \text{minute 1}:&\ \ ${vec(avoid[1])} \\ \text{minute 2}:&\ \ ${vec(avoid[2])} \\ \text{minute 3}:&\ \ ${vec(avoid[3], 3)}\end{aligned}\]<p>Never thin: \(${tex(avoid[3][0], 3)} + ${tex(avoid[3][1], 3)} = ${tex(neverThin)}\). So</p>\[\begin{aligned}&P(\text{thin at least once}) \\ &\quad= 1 - ${tex(neverThin)} = ${tex(thinOnce)}.\end{aligned}\]<p>Sanity check: this is above \(P(\text{thin at minute 3}) = (P^3)_{31} = ${tex(thinAt[2])}\), but below the sum of the three minute probabilities \(${tex(thinAt[0])} + ${tex(thinAt[1])} + ${tex(thinAt[2])} = ${tex(thinSum)}\), which counts paths with several thin minutes several times.</p>`),
      followUps: [
        { q: L(T`Was bedeutet dann die Summe \(${tex(thinAt[0])} + ${tex(thinAt[1])} + ${tex(thinAt[2])} = ${tex(thinSum)}\), wenn sie keine Wahrscheinlichkeit ist?`, T`What does the sum \(${tex(thinAt[0])} + ${tex(thinAt[1])} + ${tex(thinAt[2])} = ${tex(thinSum)}\) mean, then, if it is not a probability?`),
          a: L(T`Sie ist die erwartete Zahl dünner Minuten unter den nächsten drei: Mit Indikatoren \(I_k = 1\) für „dünn in Minute k“ ist \(E[I_1 + I_2 + I_3] = ${tex(thinAt[0])} + ${tex(thinAt[1])} + ${tex(thinAt[2])} = ${tex(thinSum)}\) (Linearität).`,
            T`It is the expected number of thin minutes among the next three: with indicators \(I_k = 1\) for “thin at minute k”, \(E[I_1 + I_2 + I_3] = ${tex(thinAt[0])} + ${tex(thinAt[1])} + ${tex(thinAt[2])} = ${tex(thinSum)}\) (linearity).`) },
        { q: L('Wie wahrscheinlich ist das Buch in den nächsten drei Minuten kein einziges Mal tief, wenn es jetzt dünn ist?', 'How likely is the book never deep in the next three minutes if it is thin now?'),
          a: L(T`Dasselbe Verfahren, diesmal mit „tief“ gestrichen: \(${mat(QDEEP)}\) auf (dünn, normal), Start \(${vec(avoidDeep[0])}\), dann \(${vec(avoidDeep[1])}\), \(${vec(avoidDeep[2])}\), \(${vec(avoidDeep[3], 3)}\). Nie tief also mit \(${tex(neverDeep, 3)}\).`,
            T`The same method, this time with “deep” struck out: \(${mat(QDEEP)}\) on (thin, normal), start \(${vec(avoidDeep[0])}\), then \(${vec(avoidDeep[1])}\), \(${vec(avoidDeep[2])}\), \(${vec(avoidDeep[3], 3)}\). So never deep with \(${tex(neverDeep, 3)}\).`) }
      ]
    }
  ]);

  // ---------- Level 5: Markov-Ketten – Langzeitverhalten ----------

  // Calm pays, hectic costs, and every switch from calm to hectic costs once. Order: calm, hectic.
  const CH = [[0.9, 0.1], [0.4, 0.6]];
  const piH = CH[0][1] / (CH[0][1] + CH[1][0]);                        // 0.2
  const piC = 1 - piH;
  const GAIN = 3;
  const LOSS = 5;
  const SWITCH = 10;
  const switches = piC * CH[0][1];                                     // switches calm → hectic per minute: 0.08
  const earnPlain = piC * GAIN - piH * LOSS;                           // 1.4 without the switch cost
  const earn = earnPlain - switches * SWITCH;                          // 0.6
  const earnRowSwitch = earnPlain - CH[0][1] * SWITCH;                 // 0.1 switches per minute, not weighted with π
  const earnPiSwitch = earnPlain - piH * SWITCH;                       // π_H taken as the switch rate
  const phaseC = 1 / CH[0][1];                                         // calm phases last 10 minutes
  const phaseH = 1 / CH[1][0];                                         // hectic phases 2.5 minutes
  const cycle = phaseC + phaseH;                                       // one switch per cycle: 12.5 minutes = 1/switches
  const perCycle = phaseC * GAIN - phaseH * LOSS - SWITCH;             // 7.5 per cycle
  const earnPulled = piC * GAIN - switches * SWITCH;                   // no quoting in hectic minutes: 1.6
  const breakEven = earnPlain / switches;                              // switch cost that eats the whole profit: 17.5

  // How long until the book is thin? Order: thin, normal, deep; deep turns thin only through normal.
  const BOOK5 = [[0.5, 0.5, 0], [0.2, 0.6, 0.2], [0, 0.5, 0.5]];
  // Expected minutes to thin from normal and from deep: first-step equations (I − Q) m = 1.
  const hitThin = (P) => solve([[1 - P[1][1], -P[1][2]], [-P[2][1], 1 - P[2][2]]], [1, 1]);
  const [mNormal, mDeep] = hitThin(BOOK5);                             // 7, 9
  const leaveDeep = 1 / (1 - BOOK5[2][2]);                             // m_deep = 2 + m_normal
  const subLeft = 1 - BOOK5[1][1] - BOOK5[1][2] * BOOK5[2][1] / (1 - BOOK5[2][2]);   // 0.2 · m_normal = …
  const subRight = 1 + BOOK5[1][2] * leaveDeep;                        // … 1.4
  const returnThin = 1 + BOOK5[0][1] * mNormal + BOOK5[0][2] * mDeep;  // 4.5
  // Stationary distribution of this birth–death chain from the balance between neighbours.
  const ratioNT = BOOK5[0][1] / BOOK5[1][0];                           // π_normal / π_thin
  const ratioDN = BOOK5[1][2] / BOOK5[2][1];                           // π_deep / π_normal
  const piThin = 1 / (1 + ratioNT + ratioNT * ratioDN);                // 2/9
  const BOOK5B = [[0.5, 0.5, 0], [0.2, 0.6, 0.2], [0.1, 0.4, 0.5]];
  const [mNormalB, mDeepB] = hitThin(BOOK5B);

  // Three venues: k = number of live quotes, up with (3 − k)/3, down with k/3; m_k = expected seconds to k = 3.
  const VEN = 3;
  const venRows = [0, 1, 2].map((k) => [0, 1, 2].map((j) => (j === k ? 1 : 0) - (j === k + 1 ? (VEN - k) / VEN : 0) - (j === k - 1 ? k / VEN : 0)));
  const venM = solve(venRows, [1, 1, 1]);                              // 10, 9, 7
  const venReturn = 1 + venM[2];                                       // back to "all live": 8 = 1/π
  const venConfigs = Math.pow(2, VEN);                                 // 8 equally likely configurations in the long run
  const ven2 = solve([[1, -1], [-1 / 2, 1]], [1, 1])[0];               // two venues: 4

  register(5, [
    {
      id: 'sp5-i1',
      title: L('Ruhe zahlt, der Wechsel kostet', 'Calm pays, the switch costs'),
      difficulty: 1,
      tags: ['markov', 'expectation', 'market-making'],
      prompt: L(T`<p>Jede Minute ist dein Markt ruhig oder hektisch, als Markov-Kette: Auf eine ruhige Minute folgt mit Wahrscheinlichkeit ${num(CH[0][1])} eine hektische, auf eine hektische mit ${num(CH[1][0])} eine ruhige. In einer ruhigen Minute verdient dein Quotieren ${eur(GAIN)}, in einer hektischen verliert es ${eur(LOSS)}. Außerdem kostet dich jeder Wechsel von ruhig zu hektisch einmalig ${eur(SWITCH)}, weil schnelle Händler deine alten Quotes treffen, bevor du sie anpasst. Wie viel verdienst du über einen langen Tag im Mittel pro Minute?</p>`,
        T`<p>Each minute your market is calm or hectic, as a Markov chain: a calm minute is followed by a hectic one with probability ${num(CH[0][1])}, a hectic minute by a calm one with ${num(CH[1][0])}. In a calm minute your quoting earns ${eur(GAIN)}, in a hectic minute it loses ${eur(LOSS)}. On top of that, every switch from calm to hectic costs you ${eur(SWITCH)} once, because fast traders hit your stale quotes before you adjust them. How much do you earn per minute on average over a long day?</p>`),
      answer: earn,
      percentHint: false,
      unit: L('€ pro Minute', '€ per minute'),
      answerText: L(fixed(earn, 2) + ' € pro Minute', '€' + fixed(earn, 2) + ' per minute'),
      mistakes: [
        { value: earnPlain, message: L('Die Kosten der Wechsel fehlen noch.', 'The cost of the switches is still missing.') },
        { value: earnRowSwitch, message: L(T`Mit ${num(CH[0][1])} wechselt der Markt nur aus einer <em>ruhigen</em> Minute heraus. Pro Minute insgesamt sind es \(\pi_R \cdot ${tex(CH[0][1])}\) Wechsel.`, T`The market switches with ${num(CH[0][1])} only out of a <em>calm</em> minute. Per minute overall there are \(\pi_C \cdot ${tex(CH[0][1])}\) switches.`) },
        { value: earnPiSwitch, message: L(T`\(\pi_H\) ist der Anteil der hektischen Minuten, nicht der Anteil der Wechsel: Die meisten hektischen Minuten folgen auf eine hektische.`, T`\(\pi_H\) is the share of hectic minutes, not the share of switches: most hectic minutes follow a hectic one.`) },
        { value: (GAIN - LOSS) / 2, message: L('Das behandelt ruhige und hektische Minuten als gleich häufig. Ruhige Minuten sind aber viel häufiger.', 'That treats calm and hectic minutes as equally frequent. But calm minutes are much more frequent.') }
      ],
      hints: [
        L('Über einen langen Tag zählen zwei Dinge: welcher Anteil der Minuten hektisch ist und wie oft pro Minute der Markt von ruhig zu hektisch wechselt.', 'Over a long day two things count: what share of the minutes is hectic, and how often per minute the market switches from calm to hectic.'),
        L('Im Gleichgewicht fließt pro Minute so viel Wahrscheinlichkeit von ruhig nach hektisch wie zurück. Was hat dieser Fluss mit der Zahl der Wechsel zu tun?', 'In equilibrium as much probability flows from calm to hectic each minute as flows back. What does this flow have to do with the number of switches?')
      ],
      steps: [
        L(T`Stationär: \(\pi_R \cdot ${tex(CH[0][1])} = \pi_H \cdot ${tex(CH[1][0])}\), also \(\pi_H = ${tex(piH)}\) und \(\pi_R = ${tex(piC)}\).`, T`Stationary: \(\pi_C \cdot ${tex(CH[0][1])} = \pi_H \cdot ${tex(CH[1][0])}\), so \(\pi_H = ${tex(piH)}\) and \(\pi_C = ${tex(piC)}\).`),
        L(T`Wechsel von ruhig zu hektisch pro Minute: \(\pi_R \cdot ${tex(CH[0][1])} = ${tex(switches)}\), also einer alle ${num(1 / switches)} Minuten.`, T`Switches from calm to hectic per minute: \(\pi_C \cdot ${tex(CH[0][1])} = ${tex(switches)}\), so one every ${num(1 / switches)} minutes.`),
        L(T`\(${tex(piC)} \cdot ${GAIN} - ${tex(piH)} \cdot ${LOSS} - ${tex(switches)} \cdot ${SWITCH} = ${tex(earn)}\), also ${eur(earn)} pro Minute.`, T`\(${tex(piC)} \cdot ${GAIN} - ${tex(piH)} \cdot ${LOSS} - ${tex(switches)} \cdot ${SWITCH} = ${tex(earn)}\), that is ${eur(earn)} per minute.`)
      ],
      solution: L(T`<p>Über einen langen Tag verbringt die Kette den Anteil \(\pi_H\) der Minuten im Zustand hektisch, wobei \(\pi\) die stationäre Verteilung ist. Bei zwei Zuständen genügt die Balance der Flüsse:</p>\[\begin{aligned}\pi_R \cdot ${tex(CH[0][1])} &= \pi_H \cdot ${tex(CH[1][0])} \\ \Rightarrow\; \pi_H &= \frac{${tex(CH[0][1])}}{${tex(CH[0][1])} + ${tex(CH[1][0])}} = ${tex(piH)}, \\ \pi_R &= 1 - \pi_H = ${tex(piC)}.\end{aligned}\]<p>Ein Wechsel von ruhig zu hektisch ist ein Paar aufeinanderfolgender Minuten „ruhig, dann hektisch“. Auf lange Sicht ist der Anteil \(\pi_R\) der Minuten ruhig, und auf jede davon folgt mit ${num(CH[0][1])} eine hektische: Das sind \(\pi_R \cdot ${tex(CH[0][1])} = ${tex(switches)}\) Wechsel pro Minute – genau der Fluss aus der Balance. Der mittlere Gewinn pro Minute ist also</p>\[\begin{aligned}&${tex(piC)} \cdot ${GAIN} - ${tex(piH)} \cdot ${LOSS} - ${tex(switches)} \cdot ${SWITCH} \\ &\quad= ${tex(piC * GAIN)} - ${tex(piH * LOSS)} - ${tex(switches * SWITCH)} = ${tex(earn)},\end{aligned}\]<p>also ${eur(earn)} pro Minute.</p><p>Kontrolle über Phasen (Prozesse 4): Eine ruhige Phase dauert im Mittel \(1/${tex(CH[0][1])} = ${tex(phaseC)}\) Minuten, eine hektische \(1/${tex(CH[1][0])} = ${tex(phaseH)}\). Eine ruhige und eine hektische Phase zusammen dauern \(${tex(cycle)}\) Minuten und enthalten genau einen Wechsel; sie bringen im Mittel \(${tex(phaseC)} \cdot ${GAIN} - ${tex(phaseH)} \cdot ${LOSS} - ${SWITCH} = ${tex(perCycle)}\) €, pro Minute \(${tex(perCycle)}/${tex(cycle)} = ${tex(perCycle / cycle)}\) € – wie oben. Plausibel: Die Wechsel fressen mehr als die Hälfte der ${eur(earnPlain)}, die ohne sie blieben.</p>`,
        T`<p>Over a long day the chain spends the share \(\pi_H\) of the minutes in the state hectic, where \(\pi\) is the stationary distribution. With two states the balance of flows is enough:</p>\[\begin{aligned}\pi_C \cdot ${tex(CH[0][1])} &= \pi_H \cdot ${tex(CH[1][0])} \\ \Rightarrow\; \pi_H &= \frac{${tex(CH[0][1])}}{${tex(CH[0][1])} + ${tex(CH[1][0])}} = ${tex(piH)}, \\ \pi_C &= 1 - \pi_H = ${tex(piC)}.\end{aligned}\]<p>A switch from calm to hectic is a pair of consecutive minutes “calm, then hectic”. In the long run the share \(\pi_C\) of the minutes is calm, and each of them is followed by a hectic one with ${num(CH[0][1])}: that makes \(\pi_C \cdot ${tex(CH[0][1])} = ${tex(switches)}\) switches per minute – exactly the flow from the balance. So the average profit per minute is</p>\[\begin{aligned}&${tex(piC)} \cdot ${GAIN} - ${tex(piH)} \cdot ${LOSS} - ${tex(switches)} \cdot ${SWITCH} \\ &\quad= ${tex(piC * GAIN)} - ${tex(piH * LOSS)} - ${tex(switches * SWITCH)} = ${tex(earn)},\end{aligned}\]<p>that is ${eur(earn)} per minute.</p><p>Check through phases (Processes 4): a calm phase lasts \(1/${tex(CH[0][1])} = ${tex(phaseC)}\) minutes on average, a hectic one \(1/${tex(CH[1][0])} = ${tex(phaseH)}\). A calm and a hectic phase together last \(${tex(cycle)}\) minutes and contain exactly one switch; on average they bring \(${tex(phaseC)} \cdot ${GAIN} - ${tex(phaseH)} \cdot ${LOSS} - ${SWITCH} = ${tex(perCycle)}\) €, per minute \(${tex(perCycle)}/${tex(cycle)} = ${tex(perCycle / cycle)}\) € – as above. Sanity check: the switches eat more than half of the ${eur(earnPlain)} that would be left without them.</p>`),
      followUps: [
        { q: L('Wie viele Minuten liegen im Mittel zwischen zwei Wechseln von ruhig zu hektisch?', 'On average, how many minutes lie between two switches from calm to hectic?'),
          a: L(T`\(1/${tex(switches)} = ${tex(1 / switches)}\) Minuten: genau eine ruhige Phase (im Mittel ${num(phaseC)} Minuten) und eine hektische (${num(phaseH)} Minuten).`,
            T`\(1/${tex(switches)} = ${tex(1 / switches)}\) minutes: exactly one calm phase (${num(phaseC)} minutes on average) and one hectic phase (${num(phaseH)} minutes).`) },
        { q: L(T`Lohnt es sich, in hektischen Minuten gar nicht zu quotieren (dann 0 € statt −${num(LOSS)} €)? Die Wechselkosten bleiben, weil du den Wechsel erst bemerkst, wenn er passiert ist.`, T`Is it worth not quoting at all in hectic minutes (then €0 instead of −€${num(LOSS)})? The switch cost stays, because you only notice a switch once it has happened.`),
          a: L(T`Ja: \(${tex(piC)} \cdot ${GAIN} - ${tex(switches)} \cdot ${SWITCH} = ${tex(earnPulled)}\), also ${eur(earnPulled)} statt ${eur(earn)} pro Minute.`,
            T`Yes: \(${tex(piC)} \cdot ${GAIN} - ${tex(switches)} \cdot ${SWITCH} = ${tex(earnPulled)}\), so ${eur(earnPulled)} instead of ${eur(earn)} per minute.`) },
        { q: L('Ab welchen Kosten pro Wechsel verdienst du in der ursprünglichen Aufgabe im Mittel nichts mehr?', 'In the original problem, from what cost per switch on do you earn nothing on average?'),
          a: L(T`\(${tex(earnPlain)} = ${tex(switches)} \cdot x\) heißt \(x = ${tex(breakEven)}\): Ab ${eur(breakEven)} pro Wechsel fressen die getroffenen alten Quotes den ganzen Gewinn.`,
            T`\(${tex(earnPlain)} = ${tex(switches)} \cdot x\) means \(x = ${tex(breakEven)}\): from ${eur(breakEven)} per switch on, the stale quotes that get hit eat the whole profit.`) }
      ]
    },
    {
      id: 'sp5-i2',
      title: L('Wie lange, bis das Buch dünn ist?', 'How long until the book is thin?'),
      difficulty: 2,
      tags: ['markov', 'recursion'],
      prompt: L(T`<p>Ein Orderbuch ist dünn, normal oder tief und wechselt jede Minute nach</p>\[P = ${mat(BOOK5)}\]<p>(Zeilen und Spalten in der Reihenfolge dünn, normal, tief). Jetzt ist es tief. Wie viele Minuten dauert es im Mittel, bis es zum ersten Mal dünn ist?</p>`,
        T`<p>An order book is thin, normal or deep and changes each minute according to</p>\[P = ${mat(BOOK5)}\]<p>(rows and columns in the order thin, normal, deep). It is deep now. How many minutes does it take on average until it is thin for the first time?</p>`),
      answer: mDeep,
      tol: { abs: 0.01, rel: 0 },
      percentHint: false,
      unit: L('Minuten', 'minutes'),
      mistakes: [
        { value: mNormal, message: L('Das ist die erwartete Zeit ab „normal“. Aus „tief“ musst du erst nach „normal“ kommen.', 'That is the expected time from “normal”. From “deep” you first have to get to “normal”.') },
        { value: leaveDeep, message: L('Das ist nur die mittlere Zeit, bis das Buch „tief“ verlässt.', 'That is only the mean time until the book leaves “deep”.') },
        { value: returnThin, message: L(T`Das ist die mittlere Rückkehrzeit nach „dünn“, \(1/\pi_{\text{dünn}}\), gestartet in „dünn“. Hier startest du in „tief“.`, T`That is the mean return time to “thin”, \(1/\pi_{\text{thin}}\), starting in “thin”. Here you start in “deep”.`) }
      ],
      hints: [
        L(T`Nenne \(m_{\text{normal}}\) und \(m_{\text{tief}}\) die erwarteten Minuten bis „dünn“ ab normal und ab tief.`, T`Call \(m_{\text{normal}}\) and \(m_{\text{deep}}\) the expected minutes until “thin” from normal and from deep.`),
        L('Bedinge auf den ersten Schritt: Eine Minute vergeht, danach bist du in einem Zustand mit seiner eigenen erwarteten Restzeit (in „dünn“ ist sie 0).', 'Condition on the first step: one minute passes, then you are in a state with its own expected remaining time (in “thin” it is 0).'),
        L('Das ergibt zwei lineare Gleichungen mit zwei Unbekannten.', 'This gives two linear equations in two unknowns.')
      ],
      steps: [
        L(T`\(m_{\text{tief}} = 1 + ${tex(BOOK5[2][1])}\,m_{\text{normal}} + ${tex(BOOK5[2][2])}\,m_{\text{tief}}\).`, T`\(m_{\text{deep}} = 1 + ${tex(BOOK5[2][1])}\,m_{\text{normal}} + ${tex(BOOK5[2][2])}\,m_{\text{deep}}\).`),
        L(T`\(m_{\text{normal}} = 1 + ${tex(BOOK5[1][1])}\,m_{\text{normal}} + ${tex(BOOK5[1][2])}\,m_{\text{tief}}\) („dünn“ trägt 0 bei).`, T`\(m_{\text{normal}} = 1 + ${tex(BOOK5[1][1])}\,m_{\text{normal}} + ${tex(BOOK5[1][2])}\,m_{\text{deep}}\) (“thin” contributes 0).`),
        L(T`Aus der ersten: \(m_{\text{tief}} = ${tex(leaveDeep)} + m_{\text{normal}}\); eingesetzt \(m_{\text{normal}} = ${tex(mNormal)}\), also \(m_{\text{tief}} = ${tex(mDeep)}\).`, T`From the first: \(m_{\text{deep}} = ${tex(leaveDeep)} + m_{\text{normal}}\); substituting gives \(m_{\text{normal}} = ${tex(mNormal)}\), so \(m_{\text{deep}} = ${tex(mDeep)}\).`)
      ],
      solution: L(T`<p>Sei \(m_{\text{normal}}\) bzw. \(m_{\text{tief}}\) die erwartete Zahl der Minuten bis zum ersten „dünn“. Bedinge auf die erste Minute: Sie vergeht in jedem Fall, danach zählt die erwartete Restzeit des neuen Zustands (in „dünn“ ist sie 0):</p>\[\begin{aligned}m_{\text{tief}} &= 1 + ${tex(BOOK5[2][1])}\,m_{\text{normal}} + ${tex(BOOK5[2][2])}\,m_{\text{tief}}, \\ m_{\text{normal}} &= 1 + ${tex(BOOK5[1][1])}\,m_{\text{normal}} + ${tex(BOOK5[1][2])}\,m_{\text{tief}}.\end{aligned}\]<p>Die erste Gleichung gibt \(${tex(1 - BOOK5[2][2])}\,m_{\text{tief}} = 1 + ${tex(BOOK5[2][1])}\,m_{\text{normal}}\), also \(m_{\text{tief}} = ${tex(leaveDeep)} + m_{\text{normal}}\). In die zweite eingesetzt:</p>\[\begin{aligned}${tex(1 - BOOK5[1][1])}\,m_{\text{normal}} &= 1 + ${tex(BOOK5[1][2])}\,(${tex(leaveDeep)} + m_{\text{normal}}) \\ ${tex(subLeft)}\,m_{\text{normal}} &= ${tex(subRight)} \\ m_{\text{normal}} &= ${tex(mNormal)}, \quad m_{\text{tief}} = ${tex(mDeep)}.\end{aligned}\]<p>Plausibel: Ein tiefes Buch muss erst nach „normal“, und „tief“ verlässt es im Mittel nach \(1/${tex(1 - BOOK5[2][2])} = ${tex(leaveDeep)}\) Minuten – genau der Unterschied \(m_{\text{tief}} - m_{\text{normal}} = ${tex(mDeep - mNormal)}\).</p>`,
        T`<p>Let \(m_{\text{normal}}\) and \(m_{\text{deep}}\) be the expected numbers of minutes until the first “thin”. Condition on the first minute: it passes in any case, and then the expected remaining time of the new state counts (in “thin” it is 0):</p>\[\begin{aligned}m_{\text{deep}} &= 1 + ${tex(BOOK5[2][1])}\,m_{\text{normal}} + ${tex(BOOK5[2][2])}\,m_{\text{deep}}, \\ m_{\text{normal}} &= 1 + ${tex(BOOK5[1][1])}\,m_{\text{normal}} + ${tex(BOOK5[1][2])}\,m_{\text{deep}}.\end{aligned}\]<p>The first equation gives \(${tex(1 - BOOK5[2][2])}\,m_{\text{deep}} = 1 + ${tex(BOOK5[2][1])}\,m_{\text{normal}}\), so \(m_{\text{deep}} = ${tex(leaveDeep)} + m_{\text{normal}}\). Substituted into the second:</p>\[\begin{aligned}${tex(1 - BOOK5[1][1])}\,m_{\text{normal}} &= 1 + ${tex(BOOK5[1][2])}\,(${tex(leaveDeep)} + m_{\text{normal}}) \\ ${tex(subLeft)}\,m_{\text{normal}} &= ${tex(subRight)} \\ m_{\text{normal}} &= ${tex(mNormal)}, \quad m_{\text{deep}} = ${tex(mDeep)}.\end{aligned}\]<p>Sanity check: a deep book must pass through “normal” first, and it leaves “deep” after \(1/${tex(1 - BOOK5[2][2])} = ${tex(leaveDeep)}\) minutes on average – exactly the difference \(m_{\text{deep}} - m_{\text{normal}} = ${tex(mDeep - mNormal)}\).</p>`),
      followUps: [
        { q: L('Wie lange dauert es im Mittel von einer dünnen Minute bis zur nächsten? Prüfe mit der stationären Verteilung.', 'How long does it take on average from one thin minute to the next? Check with the stationary distribution.'),
          a: L(T`Erster Schritt ab dünn: \(1 + ${tex(BOOK5[0][1])} \cdot m_{\text{normal}} = ${tex(returnThin)}\) Minuten. Die Kette ist eine Geburts- und Todeskette; die Balance zwischen Nachbarn gibt \(\pi = ${vec([piThin, piThin * ratioNT, piThin * ratioNT * ratioDN], 3)}\), und tatsächlich ist \(1/\pi_{\text{dünn}} = ${tex(1 / piThin)}\).`,
            T`First step from thin: \(1 + ${tex(BOOK5[0][1])} \cdot m_{\text{normal}} = ${tex(returnThin)}\) minutes. The chain is a birth–death chain; the balance between neighbours gives \(\pi = ${vec([piThin, piThin * ratioNT, piThin * ratioNT * ratioDN], 3)}\), and indeed \(1/\pi_{\text{thin}} = ${tex(1 / piThin)}\).`) },
        { q: L(T`Was ändert sich, wenn ein tiefes Buch mit ${num(BOOK5B[2][0])} direkt dünn werden kann (Zeile tief: \(${vec(BOOK5B[2])}\))?`, T`What changes if a deep book can turn thin directly with ${num(BOOK5B[2][0])} (row deep: \(${vec(BOOK5B[2])}\))?`),
          a: L(T`Dieselben Gleichungen mit der neuen Zeile: \(m_{\text{normal}} ${is(mNormalB, 2)}\) und \(m_{\text{tief}} ${is(mDeepB, 2)}\) Minuten. Der direkte Weg verkürzt die Wartezeit um mehr als zwei Minuten.`,
            T`The same equations with the new row: \(m_{\text{normal}} ${is(mNormalB, 2)}\) and \(m_{\text{deep}} ${is(mDeepB, 2)}\) minutes. The direct route shortens the wait by more than two minutes.`) }
      ]
    },
    {
      id: 'sp5-i3',
      title: L('Drei Handelsplätze', 'Three venues'),
      difficulty: 3,
      tags: ['markov', 'recursion', 'symmetry'],
      prompt: L(T`<p>Du quotierst auf drei Handelsplätzen; auf jedem ist deine Quote entweder aktiv oder zurückgezogen. Jede Sekunde wechselt genau einer der drei Plätze seinen Zustand, jeder mit Wahrscheinlichkeit \(\tfrac13\) (aktiv wird zurückgezogen, zurückgezogen wird aktiv). Jetzt sind alle drei Quotes zurückgezogen. Wie viele Sekunden dauert es im Mittel, bis zum ersten Mal alle drei gleichzeitig aktiv sind?</p>`,
        T`<p>You quote on three venues; on each one your quote is either live or pulled. Every second exactly one of the three venues flips its state, each with probability \(\tfrac13\) (live becomes pulled, pulled becomes live). Right now all three quotes are pulled. How many seconds does it take on average until all three are live at the same time for the first time?</p>`),
      answer: venM[0],
      tol: { abs: 0.01, rel: 0 },
      percentHint: false,
      unit: L('Sekunden', 'seconds'),
      mistakes: [
        { value: VEN, message: L('Mindestens 3 Sekunden braucht es, aber meist wird zwischendurch ein schon aktiver Platz wieder zurückgezogen.', 'It takes at least 3 seconds, but usually a venue that is already live gets pulled again in between.') },
        { value: venConfigs, message: L(T`Das ist die mittlere Rückkehrzeit in einen festen Zustand, \(1/\pi = 8\) bei acht gleich wahrscheinlichen Kombinationen. Gesucht ist die Zeit ab dem entgegengesetzten Zustand.`, T`That is the mean return time to a fixed state, \(1/\pi = 8\) with eight equally likely configurations. The question asks for the time from the opposite state.`) },
        { value: venM[2], message: L('Das ist die erwartete Zeit ab zwei aktiven Plätzen.', 'That is the expected time from two live venues.') }
      ],
      hints: [
        L('Acht Kombinationen sind viele. Welche einzelne Zahl beschreibt den Zustand gut genug?', 'Eight configurations are a lot. Which single number describes the state well enough?'),
        L('Zähle die aktiven Plätze k. Mit welcher Wahrscheinlichkeit steigt k in einer Sekunde, mit welcher fällt es?', 'Count the live venues k. With what probability does k go up in one second, and with what probability does it go down?'),
        L(T`Stelle Erste-Schritt-Gleichungen für \(m_0, m_1, m_2\) auf, mit \(m_3 = 0\).`, T`Set up first-step equations for \(m_0, m_1, m_2\), with \(m_3 = 0\).`)
      ],
      steps: [
        L(T`Symmetrie: Es zählt nur die Zahl k der aktiven Plätze; k steigt mit \(\tfrac{3-k}{3}\) und fällt mit \(\tfrac{k}{3}\).`, T`Symmetry: only the number k of live venues matters; k goes up with \(\tfrac{3-k}{3}\) and down with \(\tfrac{k}{3}\).`),
        L(T`\(m_0 = 1 + m_1\), \(m_1 = 1 + \tfrac13 m_0 + \tfrac23 m_2\), \(m_2 = 1 + \tfrac23 m_1\).`, T`\(m_0 = 1 + m_1\), \(m_1 = 1 + \tfrac13 m_0 + \tfrac23 m_2\), \(m_2 = 1 + \tfrac23 m_1\).`),
        L(T`Lösen: \(m_2 = ${tex(venM[2])}\), \(m_1 = ${tex(venM[1])}\), \(m_0 = ${tex(venM[0])}\) Sekunden.`, T`Solve: \(m_2 = ${tex(venM[2])}\), \(m_1 = ${tex(venM[1])}\), \(m_0 = ${tex(venM[0])}\) seconds.`),
        L(T`Kontrolle: Von „alle aktiv“ zurück nach „alle aktiv“ dauert es \(1 + m_2 = ${tex(venReturn)} = 1/\pi\).`, T`Check: from “all live” back to “all live” takes \(1 + m_2 = ${tex(venReturn)} = 1/\pi\).`)
      ],
      solution: L(T`<p>Welche Plätze aktiv sind, spielt keine Rolle, nur wie viele: Sei k die Zahl der aktiven Plätze. Wechselt einer der \(3 - k\) zurückgezogenen Plätze, steigt k (Wahrscheinlichkeit \(\tfrac{3-k}{3}\)), sonst fällt k (\(\tfrac{k}{3}\)). Sei \(m_k\) die erwartete Zahl der Sekunden bis k = 3, also \(m_3 = 0\). Bedingen auf die erste Sekunde:</p>\[\begin{aligned}m_0 &= 1 + m_1, \\ m_1 &= 1 + \tfrac13 m_0 + \tfrac23 m_2, \\ m_2 &= 1 + \tfrac23 m_1 + \tfrac13 \cdot 0.\end{aligned}\]<p>Setzt man die erste und die dritte Gleichung in die zweite ein: \(m_1 = 1 + \tfrac13(1 + m_1) + \tfrac23\big(1 + \tfrac23 m_1\big) = 2 + \tfrac79 m_1\), also \(m_1 = ${tex(venM[1])}\), \(m_2 = ${tex(venM[2])}\) und</p>\[m_0 = ${tex(venM[0])}\ \text{Sekunden}.\]<p>Kontrolle mit der stationären Verteilung: Jede der acht Kombinationen wird von genau drei Nachbarn mit je \(\tfrac13\) erreicht, die Spalten der 8×8-Matrix summieren sich also zu 1, und die Gleichverteilung \(\pi = \tfrac18\) ist stationär. Die mittlere Rückkehrzeit nach „alle aktiv“ ist daher 8 – und tatsächlich: ein Schritt nach k = 2, dann im Mittel \(m_2 = ${tex(venM[2])}\), zusammen \(${tex(venReturn)}\).</p>`,
        T`<p>Which venues are live does not matter, only how many: let k be the number of live venues. If one of the \(3 - k\) pulled venues flips, k goes up (probability \(\tfrac{3-k}{3}\)), otherwise k goes down (\(\tfrac{k}{3}\)). Let \(m_k\) be the expected number of seconds until k = 3, so \(m_3 = 0\). Conditioning on the first second:</p>\[\begin{aligned}m_0 &= 1 + m_1, \\ m_1 &= 1 + \tfrac13 m_0 + \tfrac23 m_2, \\ m_2 &= 1 + \tfrac23 m_1 + \tfrac13 \cdot 0.\end{aligned}\]<p>Substituting the first and the third equation into the second: \(m_1 = 1 + \tfrac13(1 + m_1) + \tfrac23\big(1 + \tfrac23 m_1\big) = 2 + \tfrac79 m_1\), so \(m_1 = ${tex(venM[1])}\), \(m_2 = ${tex(venM[2])}\) and</p>\[m_0 = ${tex(venM[0])}\ \text{seconds}.\]<p>Check with the stationary distribution: each of the eight configurations is reached from exactly three neighbours with \(\tfrac13\) each, so the columns of the 8×8 matrix add up to 1, and the uniform distribution \(\pi = \tfrac18\) is stationary. The mean return time to “all live” is therefore 8 – and indeed: one step to k = 2, then \(m_2 = ${tex(venM[2])}\) on average, together \(${tex(venReturn)}\).</p>`),
      followUps: [
        { q: L('Du startest bei „alle zurückgezogen“. Wie lange dauert es im Mittel, bis wieder alle drei zurückgezogen sind?', 'You start at “all pulled”. How long does it take on average until all three are pulled again?'),
          a: L(T`\(1/\pi = ${tex(venConfigs)}\) Sekunden, wegen der Gleichverteilung – ebenso für jede andere feste Kombination.`, T`\(1/\pi = ${tex(venConfigs)}\) seconds, because of the uniform distribution – and the same for every other fixed configuration.`) },
        { q: L('Und mit nur zwei Plätzen, von „beide zurückgezogen“ bis „beide aktiv“?', 'And with only two venues, from “both pulled” to “both live”?'),
          a: L(T`\(m_0 = 1 + m_1\) und \(m_1 = 1 + \tfrac12 m_0\) ergeben \(m_0 = ${tex(ven2)}\) Sekunden.`, T`\(m_0 = 1 + m_1\) and \(m_1 = 1 + \tfrac12 m_0\) give \(m_0 = ${tex(ven2)}\) seconds.`) }
      ]
    }
  ]);

  // ---------- Level 6: Irrfahrten und Martingale ----------

  // Limits and quiet minutes: each minute +1 or −1 with 0.4 each, unchanged with 0.2; limits ±3, start at +1.
  // The fills alone are a fair walk (ab fills to a limit); a fill takes 1/0.8 minutes on average.
  const MOVE = 0.4;
  const QUIET = 1 - 2 * MOVE;                                           // 0.2
  const LIM = 3;
  const POS = 1;
  const distUp = LIM - POS;                                             // b = 2
  const distDown = LIM + POS;                                           // a = 4
  const fillsToLimit = distUp * distDown;                               // ab = 8 fills
  const perFill = 1 / (2 * MOVE);                                       // 1.25 minutes from one fill to the next
  const limitTime = fillsToLimit * perFill;                             // 10 minutes
  const limitShrunk = fillsToLimit * 2 * MOVE;                          // multiplied by 0.8 instead of divided
  const limitSum = (distUp + distDown) * perFill;                       // a + b instead of ab
  const upFirst = distDown / (distUp + distDown);                       // 2/3, as without quiet minutes
  const fromFlat = LIM * LIM * perFill;                                 // starting flat: 11.25

  // Inventory with a drift: +1 with 0.6, −1 with 0.4; S_n − 0.2n is a martingale.
  const PUP = 0.6;
  const drift = PUP - (1 - PUP);                                        // 0.2
  const TARGET = 5;
  const hitTarget = TARGET / drift;                                     // 25
  const hitSlow = TARGET / (0.55 - 0.45);                               // 50
  const hitFar = 10 / drift;                                            // 50

  // Ever broke: (q/p)^{S_n} is a martingale; with a far target N the ruin probability tends to (q/p)^3.
  const START = 3;
  const ratio = (1 - PUP) / PUP;                                        // 2/3
  const ruin = Math.pow(ratio, START);                                  // 8/27
  const threeLosses = Math.pow(1 - PUP, START);                         // 0.064
  const capitalFor1 = Math.log(100) / Math.log(1 / ratio);             // 11.4
  const capitalNeeded = Math.ceil(capitalFor1);                         // 12
  const RICH = 10;
  const reachRich = (1 - Math.pow(ratio, START)) / (1 - Math.pow(ratio, RICH));

  register(6, [
    {
      id: 'sp6-i1',
      title: L('Limits und ruhige Minuten', 'Limits and quiet minutes'),
      difficulty: 1,
      tags: ['martingale', 'expectation', 'market-making'],
      prompt: L(T`<p>Jede Minute ändert sich dein Inventar: mit Wahrscheinlichkeit ${num(MOVE)} um +1 Lot (ein Bid-Fill), mit ${num(MOVE)} um −1 Lot (ein Ask-Fill), und mit ${num(QUIET)} bleibt es gleich (kein Fill), unabhängig von den anderen Minuten. Deine Risikolimits liegen bei +${LIM} und −${LIM} Lots; jetzt stehst du bei +${POS}. Wie viele Minuten dauert es im Mittel, bis dein Inventar eines der Limits erreicht?</p>`,
        T`<p>Each minute your inventory changes: by +1 lot with probability ${num(MOVE)} (a bid fill), by −1 lot with ${num(MOVE)} (an ask fill), and with ${num(QUIET)} it stays the same (no fill), independently of the other minutes. Your risk limits are +${LIM} and −${LIM} lots; you are at +${POS} now. How many minutes does it take on average until your inventory hits one of the limits?</p>`),
      answer: limitTime,
      tol: { abs: 0.01, rel: 0 },
      percentHint: false,
      unit: L('Minuten', 'minutes'),
      mistakes: [
        { value: fillsToLimit, message: L(T`Das ist die mittlere Zahl der <em>Fills</em> bis zu einem Limit, \(${distUp} \cdot ${distDown}\). Im Mittel bringt aber jede ${num(1 / QUIET)}. Minute keinen Fill.`, T`That is the mean number of <em>fills</em> until a limit, \(${distUp} \cdot ${distDown}\). But on average one minute in ${num(1 / QUIET)} brings no fill.`) },
        { value: limitShrunk, message: L(T`Ruhige Minuten verlängern die Wartezeit: Teile durch ${num(2 * MOVE)}, statt mit ${num(2 * MOVE)} zu multiplizieren.`, T`Quiet minutes make the wait longer: divide by ${num(2 * MOVE)} rather than multiply by it.`) },
        { value: fromFlat, message: L(T`Das gilt ab Inventar 0, mit ${LIM} Lots Abstand nach beiden Seiten. Du stehst bei +${POS}, näher am oberen Limit.`, T`That holds from inventory 0, with ${LIM} lots to either side. You are at +${POS}, closer to the upper limit.`) },
        { value: limitSum, message: L(T`Die mittlere Dauer hängt am Produkt der Abstände, \(ab\), nicht an ihrer Summe.`, T`The mean duration depends on the product of the distances, \(ab\), not on their sum.`) }
      ],
      hints: [
        L(T`Lass die ruhigen Minuten zuerst weg: Wie viele Fills dauert es im Mittel bis zu einem Limit? Wie weit sind die Limits von +${POS} entfernt?`, T`Leave out the quiet minutes first: how many fills does it take on average until a limit? How far away are the limits from +${POS}?`),
        L(T`Ob eine Minute einen Fill bringt, hängt nicht von seiner Richtung ab. Wie viele Minuten vergehen im Mittel von einem Fill bis zum nächsten?`, T`Whether a minute brings a fill does not depend on its direction. How many minutes pass on average from one fill to the next?`),
        L(T`Zur Kontrolle ein Martingal: Für welche Zahl c ist \(S_n^2 - c\,n\) ein faires Spiel?`, T`To check, a martingale: for which number c is \(S_n^2 - c\,n\) a fair game?`)
      ],
      steps: [
        L(T`Die Fills allein bilden eine faire Irrfahrt; von +${POS} aus liegen die Limits \(b = ${distUp}\) und \(a = ${distDown}\) entfernt, also im Mittel \(ab = ${fillsToLimit}\) Fills.`, T`The fills alone form a fair random walk; from +${POS} the limits are \(b = ${distUp}\) and \(a = ${distDown}\) away, so \(ab = ${fillsToLimit}\) fills on average.`),
        L(T`Die ruhigen Minuten verzögern nur: Von einem Fill zum nächsten vergehen im Mittel \(1/${tex(2 * MOVE)} = ${tex(perFill)}\) Minuten (geometrisch).`, T`The quiet minutes only delay: from one fill to the next, \(1/${tex(2 * MOVE)} = ${tex(perFill)}\) minutes pass on average (geometric).`),
        L(T`\(${fillsToLimit} \cdot ${tex(perFill)} = ${tex(limitTime)}\) Minuten.`, T`\(${fillsToLimit} \cdot ${tex(perFill)} = ${tex(limitTime)}\) minutes.`),
        L(T`Kontrolle: \(S_n^2 - ${tex(2 * MOVE)}\,n\) ist ein Martingal, an jedem Limit ist \(S_\tau^2 = ${LIM * LIM}\): \(${LIM * LIM} - ${tex(2 * MOVE)}\,E[\tau] = ${POS * POS}\).`, T`Check: \(S_n^2 - ${tex(2 * MOVE)}\,n\) is a martingale, and at either limit \(S_\tau^2 = ${LIM * LIM}\): \(${LIM * LIM} - ${tex(2 * MOVE)}\,E[\tau] = ${POS * POS}\).`)
      ],
      solution: L(T`<p>Schau zuerst nur auf die Minuten mit Fill. Ein Fill ist mit je ½ ein Bid- oder ein Ask-Fill, unabhängig davon, wann er kommt. Die Folge der Fills ist also eine faire Irrfahrt, und die ruhigen Minuten schieben ihre Schritte nur auseinander. Von +${POS} aus liegt das obere Limit \(b = ${distUp}\) entfernt, das untere \(a = ${distDown}\). Nach dem Ruin des Spielers dauert es im Mittel \(ab = ${fillsToLimit}\) Fills bis zu einem der Limits.</p><p>Jede Minute bringt mit ${num(2 * MOVE)} einen Fill; die Zahl der Minuten von einem Fill bis zum nächsten ist geometrisch verteilt mit Mittelwert \(1/${tex(2 * MOVE)} = ${tex(perFill)}\). Also</p>\[E[\tau] = ${fillsToLimit} \cdot ${tex(perFill)} = ${tex(limitTime)}\ \text{Minuten}.\]<p>Kontrolle mit einem Martingal: Ein Minutenschritt X hat \(E[X] = 0\) und \(E[X^2] = ${tex(2 * MOVE)}\), also wächst \(S_n^2\) im Mittel um ${num(2 * MOVE)} pro Minute, und \(S_n^2 - ${tex(2 * MOVE)}\,n\) ist ein faires Spiel (wie \(S_n^2 - n\) bei der einfachen Irrfahrt). Das Inventar bleibt bis zum Stopp zwischen den Limits, also darf man stoppen. An jedem der beiden Limits ist \(S_\tau^2 = ${LIM * LIM}\), am Start \(S_0^2 = ${POS * POS}\):</p>\[${LIM * LIM} - ${tex(2 * MOVE)}\,E[\tau] = ${POS * POS} \;\Rightarrow\; E[\tau] = \frac{${LIM * LIM - POS * POS}}{${tex(2 * MOVE)}} = ${tex(limitTime)}.\]<p>Plausibel: Die ruhigen Minuten ändern nichts daran, <em>welches</em> Limit zuerst kommt, nur wie lange es dauert; ohne sie wären es ${fillsToLimit} Minuten.</p>`,
        T`<p>First look only at the minutes with a fill. A fill is a bid or an ask fill with ½ each, independently of when it comes. So the sequence of fills is a fair random walk, and the quiet minutes only spread its steps apart. From +${POS} the upper limit is \(b = ${distUp}\) away, the lower one \(a = ${distDown}\). By gambler’s ruin it takes \(ab = ${fillsToLimit}\) fills on average to reach one of the limits.</p><p>Each minute brings a fill with ${num(2 * MOVE)}; the number of minutes from one fill to the next is geometric with mean \(1/${tex(2 * MOVE)} = ${tex(perFill)}\). So</p>\[E[\tau] = ${fillsToLimit} \cdot ${tex(perFill)} = ${tex(limitTime)}\ \text{minutes}.\]<p>Check with a martingale: one minute’s step X has \(E[X] = 0\) and \(E[X^2] = ${tex(2 * MOVE)}\), so \(S_n^2\) grows by ${num(2 * MOVE)} per minute on average, and \(S_n^2 - ${tex(2 * MOVE)}\,n\) is a fair game (like \(S_n^2 - n\) for the simple random walk). The inventory stays between the limits until it stops, so stopping is allowed. At either limit \(S_\tau^2 = ${LIM * LIM}\), and at the start \(S_0^2 = ${POS * POS}\):</p>\[${LIM * LIM} - ${tex(2 * MOVE)}\,E[\tau] = ${POS * POS} \;\Rightarrow\; E[\tau] = \frac{${LIM * LIM - POS * POS}}{${tex(2 * MOVE)}} = ${tex(limitTime)}.\]<p>Sanity check: the quiet minutes do not change <em>which</em> limit comes first, only how long it takes; without them it would be ${fillsToLimit} minutes.</p>`),
      followUps: [
        { q: L(T`Wie wahrscheinlich erreichst du zuerst das obere Limit +${LIM}?`, T`How likely are you to hit the upper limit +${LIM} first?`),
          a: L(T`\(\tfrac{a}{a+b} = \tfrac{${distDown}}{${distUp + distDown}} = \tfrac23\), genau wie ohne ruhige Minuten: Sie verzögern nur, die Richtung der Fills ändern sie nicht.`,
            T`\(\tfrac{a}{a+b} = \tfrac{${distDown}}{${distUp + distDown}} = \tfrac23\), just as without quiet minutes: they only delay, they do not change the direction of the fills.`) },
        { q: L('Und wenn du flach startest, bei Inventar 0?', 'And if you start flat, at inventory 0?'),
          a: L(T`Dann ist \(a = b = ${LIM}\): \(${LIM * LIM}\) Fills, also \(${LIM * LIM} \cdot ${tex(perFill)} = ${tex(fromFlat)}\) Minuten. Mit dem Martingal: \(${LIM * LIM} - ${tex(2 * MOVE)}\,E[\tau] = 0\).`,
            T`Then \(a = b = ${LIM}\): \(${LIM * LIM}\) fills, so \(${LIM * LIM} \cdot ${tex(perFill)} = ${tex(fromFlat)}\) minutes. With the martingale: \(${LIM * LIM} - ${tex(2 * MOVE)}\,E[\tau] = 0\).`) }
      ]
    },
    {
      id: 'sp6-i2',
      title: L('Inventar mit Drift', 'Inventory with a drift'),
      difficulty: 2,
      tags: ['martingale', 'expectation', 'market-making'],
      prompt: L(T`<p>Jeder Fill ändert dein Inventar um +1 mit Wahrscheinlichkeit ${num(PUP)} und um −1 mit Wahrscheinlichkeit ${num(1 - PUP)}, unabhängig von allen anderen Fills. Dein Inventar ist jetzt 0. Wie viele Fills dauert es im Mittel, bis es zum ersten Mal +${TARGET} erreicht?</p>`,
        T`<p>Each fill changes your inventory by +1 with probability ${num(PUP)} and by −1 with probability ${num(1 - PUP)}, independently of all other fills. Your inventory is 0 now. How many fills does it take on average until it reaches +${TARGET} for the first time?</p>`),
      answer: hitTarget,
      tol: { abs: 0.01, rel: 0 },
      percentHint: false,
      unit: L('Fills', 'fills'),
      mistakes: [
        { value: TARGET, message: L(T`So schnell geht es nur, wenn jeder Fill nach oben führt. Im Mittel kommst du pro Fill nur ${num(drift)} weiter.`, T`It is that fast only if every fill goes up. On average you get only ${num(drift)} further per fill.`) },
        { value: TARGET / PUP, message: L(T`Du hast nur die Schritte nach oben gezählt. Die Schritte nach unten müssen wieder aufgeholt werden: Es zählt die Differenz ${num(PUP)} − ${num(1 - PUP)}.`, T`You counted only the steps up. The steps down have to be made up again: what counts is the difference ${num(PUP)} − ${num(1 - PUP)}.`) }
      ],
      hints: [
        L('Um wie viel ändert sich das Inventar pro Fill im Mittel?', 'By how much does the inventory change per fill on average?'),
        L(T`Welche Größe ist ein faires Spiel? Probiere \(S_n - c\,n\) mit der passenden Zahl c.`, T`Which quantity is a fair game? Try \(S_n - c\,n\) with the right number c.`),
        L(T`Halte dieses faire Spiel in dem Moment an, in dem das Inventar +${TARGET} erreicht.`, T`Stop this fair game at the moment the inventory reaches +${TARGET}.`)
      ],
      steps: [
        L(T`Drift pro Fill: \(${tex(PUP)} - ${tex(1 - PUP)} = ${tex(drift)}\); also ist \(S_n - ${tex(drift)}\,n\) ein Martingal.`, T`Drift per fill: \(${tex(PUP)} - ${tex(1 - PUP)} = ${tex(drift)}\); so \(S_n - ${tex(drift)}\,n\) is a martingale.`),
        L(T`Gestoppt beim ersten Erreichen von +${TARGET} (Zeit τ): \(E[S_\tau - ${tex(drift)}\,\tau] = 0\).`, T`Stopped at the first visit to +${TARGET} (time τ): \(E[S_\tau - ${tex(drift)}\,\tau] = 0\).`),
        L(T`\(S_\tau = ${TARGET}\), also \(E[\tau] = ${TARGET}/${tex(drift)} = ${tex(hitTarget)}\) Fills.`, T`\(S_\tau = ${TARGET}\), so \(E[\tau] = ${TARGET}/${tex(drift)} = ${tex(hitTarget)}\) fills.`)
      ],
      solution: L(T`<p>Pro Fill ändert sich das Inventar im Mittel um \(${tex(PUP)} - ${tex(1 - PUP)} = ${tex(drift)}\). Zieht man diese Drift ab, entsteht ein faires Spiel: \(M_n = S_n - ${tex(drift)}\,n\) ist ein Martingal. Sei τ der erste Fill, nach dem das Inventar +${TARGET} ist. Das Stoppen bei τ ist hier erlaubt: Die Schritte sind beschränkt, und τ hat einen endlichen Erwartungswert, weil die Drift zum Ziel zieht. Also</p>\[\begin{aligned}E[S_\tau] - ${tex(drift)}\,E[\tau] &= M_0 = 0, \\ E[\tau] &= \frac{E[S_\tau]}{${tex(drift)}} = \frac{${TARGET}}{${tex(drift)}} = ${tex(hitTarget)}.\end{aligned}\]<p>Plausibel: Es ist, als liefe man ${TARGET} Schritte mit einer mittleren Geschwindigkeit von ${num(drift)} pro Fill. Bei \(p = 1\) wären es genau ${TARGET} Fills. Geht p gegen ½, wächst die Zeit über alle Grenzen: Die faire Irrfahrt erreicht +${TARGET} zwar sicher, aber ihre erwartete Wartezeit ist unendlich.</p>`,
        T`<p>Per fill the inventory changes by \(${tex(PUP)} - ${tex(1 - PUP)} = ${tex(drift)}\) on average. Subtracting this drift gives a fair game: \(M_n = S_n - ${tex(drift)}\,n\) is a martingale. Let τ be the first fill after which the inventory is +${TARGET}. Stopping at τ is allowed here: the steps are bounded, and τ has a finite expectation, because the drift pulls towards the target. So</p>\[\begin{aligned}E[S_\tau] - ${tex(drift)}\,E[\tau] &= M_0 = 0, \\ E[\tau] &= \frac{E[S_\tau]}{${tex(drift)}} = \frac{${TARGET}}{${tex(drift)}} = ${tex(hitTarget)}.\end{aligned}\]<p>Sanity check: it is like walking ${TARGET} steps at an average speed of ${num(drift)} per fill. With \(p = 1\) it would be exactly ${TARGET} fills. As p tends to ½ the time grows without bound: the fair walk does reach +${TARGET} for sure, but its expected waiting time is infinite.</p>`),
      followUps: [
        { q: L(T`Und bei ${num(0.55)} zu ${num(0.45)}?`, T`And with ${num(0.55)} against ${num(0.45)}?`),
          a: L(T`Drift ${num(0.1)}: \(${TARGET}/${tex(0.1)} = ${tex(hitSlow)}\) Fills – halbe Drift, doppelte Zeit.`, T`Drift ${num(0.1)}: \(${TARGET}/${tex(0.1)} = ${tex(hitSlow)}\) fills – half the drift, twice the time.`) },
        { q: L(T`Wie lange dauert es bis +10 (wieder ${num(PUP)} zu ${num(1 - PUP)})?`, T`How long does it take to reach +10 (again ${num(PUP)} against ${num(1 - PUP)})?`),
          a: L(T`\(10/${tex(drift)} = ${tex(hitFar)}\) Fills: Mit Drift wächst die Zeit linear mit dem Abstand. Im fairen Spiel mit zwei Grenzen wächst die Dauer dagegen mit dem Produkt der Abstände (\(ab\)).`,
            T`\(10/${tex(drift)} = ${tex(hitFar)}\) fills: with a drift the time grows linearly with the distance. In the fair game with two limits, by contrast, the duration grows with the product of the distances (\(ab\)).`) }
      ]
    },
    {
      id: 'sp6-i3',
      title: L('Jemals pleite?', 'Ever broke?'),
      difficulty: 3,
      tags: ['martingale', 'recursion'],
      prompt: L(T`<p>Deine Strategie gewinnt in jeder Runde 1 € mit Wahrscheinlichkeit ${num(PUP)} und verliert 1 € mit Wahrscheinlichkeit ${num(1 - PUP)}, unabhängig von den anderen Runden. Du startest mit ${START} € und spielst ewig weiter, außer du bist pleite. Wie wahrscheinlich bist du irgendwann pleite?</p>`,
        T`<p>Your strategy wins €1 with probability ${num(PUP)} and loses €1 with probability ${num(1 - PUP)} in each round, independently of the other rounds. You start with €${START} and keep playing for ever, unless you go broke. How likely is it that you ever go broke?</p>`),
      answer: ruin,
      answerText: m(T`\big(\tfrac23\big)^${START} = \tfrac{8}{27} ` + is(ruin, 3)),
      mistakes: [
        { value: 0, message: L('Die Drift ist positiv, aber am Anfang kann dich trotzdem eine Pechsträhne ruinieren, bevor die Drift wirkt.', 'The drift is positive, but early on a losing streak can still ruin you before the drift takes effect.') },
        { value: threeLosses, message: L(T`Das sind ${START} Verluste direkt hintereinander. Pleite gehen kannst du auch später, nach einem Auf und Ab.`, T`That is ${START} losses in a row. You can also go broke later, after some ups and downs.`) },
        { value: ratio, message: L(T`Das ist die Wahrscheinlichkeit, jemals 1 € unter den Start zu fallen. Für 0 € musst du das ${START}-mal schaffen.`, T`That is the probability of ever falling €1 below the start. To reach €0 you have to do that ${START} times.`) },
        { value: 1, message: L('Das gilt für ein faires Spiel, dort ist der Ruin auf Dauer sicher. Hier zieht die Drift nach oben.', 'That holds for a fair game, where ruin is certain in the long run. Here the drift pulls upwards.') }
      ],
      hints: [
        L(T`Im fairen Spiel war der Kontostand selbst das Martingal. Hier brauchst du eine Funktion des Kontostands: Probiere \(M_n = r^{S_n}\).`, T`In the fair game the balance itself was the martingale. Here you need a function of the balance: try \(M_n = r^{S_n}\).`),
        L(T`Welches \(r \ne 1\) macht \(E[M_{n+1} \mid \text{jetzt}] = M_n\)? Löse \(${tex(PUP)}\,r + ${tex(1 - PUP)}/r = 1\).`, T`Which \(r \ne 1\) makes \(E[M_{n+1} \mid \text{now}] = M_n\)? Solve \(${tex(PUP)}\,r + ${tex(1 - PUP)}/r = 1\).`),
        L('Halte bei 0 € oder bei einem fernen Ziel von N € an. Was passiert mit dem Ziel-Term, wenn N wächst?', 'Stop at €0 or at a distant target of €N. What happens to the target term as N grows?')
      ],
      steps: [
        L(T`\(r = \tfrac{${tex(1 - PUP)}}{${tex(PUP)}} = \tfrac23\) macht \(\big(\tfrac23\big)^{S_n}\) zum Martingal: \(${tex(PUP)} \cdot \tfrac23 + ${tex(1 - PUP)} \cdot \tfrac32 = 1\).`, T`\(r = \tfrac{${tex(1 - PUP)}}{${tex(PUP)}} = \tfrac23\) makes \(\big(\tfrac23\big)^{S_n}\) a martingale: \(${tex(PUP)} \cdot \tfrac23 + ${tex(1 - PUP)} \cdot \tfrac32 = 1\).`),
        L(T`Gestoppt bei 0 oder N: \(P_0 \cdot 1 + (1 - P_0)\big(\tfrac23\big)^N = \big(\tfrac23\big)^${START}\).`, T`Stopped at 0 or N: \(P_0 \cdot 1 + (1 - P_0)\big(\tfrac23\big)^N = \big(\tfrac23\big)^${START}\).`),
        L(T`Für \(N \to \infty\): \(P_0 = \big(\tfrac23\big)^${START} = \tfrac{8}{27} ${is(ruin, 3)}\).`, T`For \(N \to \infty\): \(P_0 = \big(\tfrac23\big)^${START} = \tfrac{8}{27} ${is(ruin, 3)}\).`)
      ],
      solution: L(T`<p>Das Spiel ist nicht fair, also ist der Kontostand \(S_n\) kein Martingal. Eine Funktion davon ist es: Für \(M_n = r^{S_n}\) gilt</p>\[\begin{aligned}&E[M_{n+1} \mid \text{jetzt}] \\ &\quad= M_n\,\big(${tex(PUP)}\,r + ${tex(1 - PUP)}\,r^{-1}\big),\end{aligned}\]<p>und der Faktor ist 1 für \(r = \tfrac{${tex(1 - PUP)}}{${tex(PUP)}} = \tfrac23\) (Probe: \(${tex(PUP)} \cdot \tfrac23 + ${tex(1 - PUP)} \cdot \tfrac32 = ${tex(PUP * ratio)} + ${tex((1 - PUP) / ratio)} = 1\)). Stoppe bei 0 € oder bei einem fernen Ziel N €. Dazwischen ist M beschränkt, also darf man stoppen; mit \(P_0\) = Wahrscheinlichkeit, zuerst bei 0 anzukommen:</p>\[P_0 \cdot \big(\tfrac23\big)^0 + (1 - P_0)\big(\tfrac23\big)^N = \big(\tfrac23\big)^${START}.\]<p>Lässt man das Ziel N wachsen, verschwindet \(\big(\tfrac23\big)^N\), und es bleibt</p>\[P(\text{jemals pleite}) = \big(\tfrac23\big)^${START} = \tfrac{8}{27} ${is(ruin, 3)}.\]<p>Kontrolle ohne Martingal: Sei x die Wahrscheinlichkeit, jemals 1 € unter den aktuellen Stand zu fallen. Erster Schritt: \(x = ${tex(1 - PUP)} + ${tex(PUP)}\,x^2\) (nach einem Gewinn musst du zweimal je 1 € fallen), mit den Lösungen 1 und \(\tfrac23\); das Martingal zeigt, dass \(\tfrac23\) die richtige ist. Pleite heißt dreimal je 1 € fallen, nacheinander und unabhängig: \(x^3 = \tfrac{8}{27}\). Plausibel: Im fairen Spiel wäre \(r = 1\) und der Ruin sicher; je mehr Startkapital, desto kleiner das Risiko.</p>`,
        T`<p>The game is not fair, so the balance \(S_n\) is not a martingale. A function of it is: for \(M_n = r^{S_n}\)</p>\[\begin{aligned}&E[M_{n+1} \mid \text{now}] \\ &\quad= M_n\,\big(${tex(PUP)}\,r + ${tex(1 - PUP)}\,r^{-1}\big),\end{aligned}\]<p>and the factor is 1 for \(r = \tfrac{${tex(1 - PUP)}}{${tex(PUP)}} = \tfrac23\) (check: \(${tex(PUP)} \cdot \tfrac23 + ${tex(1 - PUP)} \cdot \tfrac32 = ${tex(PUP * ratio)} + ${tex((1 - PUP) / ratio)} = 1\)). Stop at €0 or at a distant target of €N. In between, M is bounded, so stopping is allowed; with \(P_0\) = probability of arriving at 0 first:</p>\[P_0 \cdot \big(\tfrac23\big)^0 + (1 - P_0)\big(\tfrac23\big)^N = \big(\tfrac23\big)^${START}.\]<p>Letting the target N grow, \(\big(\tfrac23\big)^N\) vanishes, and what remains is</p>\[P(\text{ever broke}) = \big(\tfrac23\big)^${START} = \tfrac{8}{27} ${is(ruin, 3)}.\]<p>Check without the martingale: let x be the probability of ever falling €1 below the current level. First step: \(x = ${tex(1 - PUP)} + ${tex(PUP)}\,x^2\) (after a win you have to fall €1 twice), with the solutions 1 and \(\tfrac23\); the martingale shows that \(\tfrac23\) is the right one. Going broke means falling €1 three times, one after the other and independently: \(x^3 = \tfrac{8}{27}\). Sanity check: in a fair game r would be 1 and ruin certain; the more starting capital, the smaller the risk.</p>`),
      followUps: [
        { q: L('Wie viel Startkapital brauchst du, damit das Ruinrisiko unter 1 % liegt?', 'How much starting capital do you need for the risk of ruin to be below 1%?'),
          a: L(T`\(\big(\tfrac23\big)^k \lt ${tex(0.01)}\) heißt \(k \gt \tfrac{\ln 100}{\ln ${tex(1 / ratio)}} ${is(capitalFor1, 2)}\), also ${capitalNeeded} €.`, T`\(\big(\tfrac23\big)^k \lt ${tex(0.01)}\) means \(k \gt \tfrac{\ln 100}{\ln ${tex(1 / ratio)}} ${is(capitalFor1, 2)}\), so €${capitalNeeded}.`) },
        { q: L(T`Du hörst zusätzlich bei ${RICH} € auf. Wie wahrscheinlich erreichst du die ${RICH} €, bevor du pleite bist?`, T`You also stop at €${RICH}. How likely is it that you reach €${RICH} before going broke?`),
          a: L(T`Dieselbe Gleichung mit \(N = ${RICH}\): \(1 - P_0 = \tfrac{1 - (2/3)^{${START}}}{1 - (2/3)^{${RICH}}} ${is(reachRich, 3)}\).`, T`The same equation with \(N = ${RICH}\): \(1 - P_0 = \tfrac{1 - (2/3)^{${START}}}{1 - (2/3)^{${RICH}}} ${is(reachRich, 3)}\).`) }
      ]
    }
  ]);

  // ---------- Level 7: Brownsche Bewegung ----------

  // From half an hour to a trading session: σ² from the quadratic variation, then σ√t.
  const QV = 270;
  const QV_T = 30;
  const sigma7 = Math.sqrt(QV / QV_T);                                  // 3 cents per √minute
  const SESSION = 240;                                                  // 4 hours in minutes
  const sessionSd = sigma7 * Math.sqrt(SESSION);                       // 46.5 cents
  const halfHourSd = Math.sqrt(QV);                                     // 16.4 cents
  const TOUCH_A = 10;
  const TOUCH_T = 4;
  const touchZ = TOUCH_A / (sigma7 * Math.sqrt(TOUCH_T));               // 1.67
  const PHI_167 = 0.9525;                                               // Φ(1.67), given in the follow-up
  const touchTen = 2 * (1 - PHI_167);

  // Stopped out, then recovered: σ = 2 per √hour, 4 hours, stop 4 cents below; reflection at the stop.
  const SIG2 = 2;
  const HOURS = 4;
  const STOP = 4;
  const sd4h = SIG2 * Math.sqrt(HOURS);                                 // 4 cents
  const PHI_1 = 0.8413;
  const PHI_2 = 0.9772;
  const recovered = 1 - PHI_1;                                          // touched and ends above the stop
  const triggered = 2 * (1 - PHI_1);                                    // touched at all
  const deepLoss = 1 - PHI_2;                                           // ends at −8 or lower

  // The expected high: by reflection, P(max ≥ a) = 2P(σW_t ≥ a) = P(|σW_t| ≥ a), so the high of
  // σW over [0, t] is distributed like |σW_t| = σ√t |Z|, with E|Z| = √(2/π).
  const SIG3 = 2;
  const T3 = 25;
  const sd3 = SIG3 * Math.sqrt(T3);                                     // 10 cents
  const EABS = Math.sqrt(2 / Math.PI);                                  // E|Z| ≈ 0.798
  const high = sd3 * EABS;                                              // 7.98 cents
  const highPlus = sd3 / Math.sqrt(2 * Math.PI);                        // E[max(σW_t, 0)], half of it
  const highLinear = SIG3 * T3 * EABS;                                  // σt instead of σ√t
  const range3 = 2 * high;                                              // expected high minus low
  const Z75 = 0.6745;                                                   // Φ(0.6745) ≈ 3/4, given in the follow-up
  const medHigh = sd3 * Z75;                                            // median of the high

  register(7, [
    {
      id: 'sp7-i1',
      title: L('Von einer halben Stunde auf die Handelssitzung', 'From half an hour to a trading session'),
      difficulty: 1,
      tags: ['brownian', 'estimation'],
      prompt: L(T`<p>Über die letzten ${QV_T} Minuten addierst du die quadrierten Ein-Minuten-Änderungen des Mittelkurses und erhältst ${QV} Cent². Du modellierst den Mittelkurs als \(\sigma W_t\) (Cent, Minuten). Welche Standardabweichung der Kursänderung erwartest du über eine Handelssitzung von 4 Stunden?</p>`,
        T`<p>Over the last ${QV_T} minutes you add up the squared one-minute changes of the mid-price and get ${QV} cents². You model the mid-price as \(\sigma W_t\) (cents, minutes). What standard deviation of the price change do you expect over a trading session of 4 hours?</p>`),
      answer: sessionSd,
      percentHint: false,
      unit: L('Cent', 'cents'),
      answerText: m(T`${tex(sigma7)}\sqrt{${SESSION}} ` + is(sessionSd, 1)),
      mistakes: [
        { value: sigma7 * SESSION, message: L(T`Die Streuung wächst mit der Wurzel der Zeit, nicht linear: \(\sigma\sqrt t\) statt \(\sigma t\).`, T`The spread grows with the square root of time, not linearly: \(\sigma\sqrt t\) rather than \(\sigma t\).`) },
        { value: halfHourSd, message: L(T`Das ist die Standardabweichung über ${QV_T} Minuten. Die Handelssitzung dauert ${SESSION / QV_T}-mal so lange.`, T`That is the standard deviation over ${QV_T} minutes. The trading session lasts ${SESSION / QV_T} times as long.`) },
        { value: QV / QV_T * SESSION, message: L('Das ist die Varianz in Cent². Die Standardabweichung ist ihre Wurzel.', 'That is the variance in cents². The standard deviation is its square root.') },
        { value: sigma7 * Math.sqrt(4), message: L(T`Hier sind Stunden und Minuten vermischt: σ gilt pro \(\sqrt{\text{Minute}}\), und 4 Stunden sind ${SESSION} Minuten.`, T`Hours and minutes are mixed up here: σ is per \(\sqrt{\text{minute}}\), and 4 hours are ${SESSION} minutes.`) }
      ],
      hints: [
        L('Die Summe der quadrierten Änderungen über die Zeit t ist ungefähr σ²t (quadratische Variation). Was folgt daraus für σ?', 'The sum of the squared changes over the time t is roughly σ²t (quadratic variation). What does that tell you about σ?'),
        L(T`Über t Minuten hat die Änderung die Standardabweichung \(\sigma\sqrt t\). Achte auf die Einheit von t.`, T`Over t minutes the change has standard deviation \(\sigma\sqrt t\). Watch the unit of t.`)
      ],
      steps: [
        L(T`Quadratische Variation: \(\sigma^2 \cdot ${QV_T} \approx ${QV}\), also \(\sigma^2 \approx ${tex(QV / QV_T)}\) und \(\sigma \approx ${tex(sigma7)}\) Cent pro \(\sqrt{\text{Minute}}\).`, T`Quadratic variation: \(\sigma^2 \cdot ${QV_T} \approx ${QV}\), so \(\sigma^2 \approx ${tex(QV / QV_T)}\) and \(\sigma \approx ${tex(sigma7)}\) cents per \(\sqrt{\text{minute}}\).`),
        L(T`4 Stunden sind ${SESSION} Minuten: \(${tex(sigma7)}\sqrt{${SESSION}} ${is(sessionSd, 1)}\) Cent.`, T`4 hours are ${SESSION} minutes: \(${tex(sigma7)}\sqrt{${SESSION}} ${is(sessionSd, 1)}\) cents.`)
      ],
      solution: L(T`<p>Für \(\sigma W_t\) ist die Summe der quadrierten Änderungen über eine Zeitspanne t ungefähr \(\sigma^2 t\) – die quadratische Variation, und je feiner das Gitter, desto genauer. Also</p>\[\begin{aligned}\sigma^2 &\approx \frac{${QV}}{${QV_T}} = ${tex(QV / QV_T)}, \\ \sigma &\approx ${tex(sigma7)}\ \text{Cent pro}\ \sqrt{\text{Minute}}.\end{aligned}\]<p>Über t Minuten ist die Änderung \(\sigma W_t \sim N(0, \sigma^2 t)\), mit Standardabweichung \(\sigma\sqrt t\). Vier Stunden sind ${SESSION} Minuten:</p>\[${tex(sigma7)}\sqrt{${SESSION}} ${is(sessionSd, 1)}\ \text{Cent}.\]<p>Plausibel: Die Sitzung ist ${SESSION / QV_T}-mal so lang wie die halbe Stunde, also ist die Standardabweichung \(\sqrt{${SESSION / QV_T}} ${is(Math.sqrt(SESSION / QV_T), 2)}\)-mal so groß wie die halbstündige \(\sqrt{${QV}} ${is(halfHourSd, 1)}\): wieder \(${tex(sessionSd, 1)}\) Cent.</p>`,
        T`<p>For \(\sigma W_t\) the sum of the squared changes over a time span t is roughly \(\sigma^2 t\) – the quadratic variation, and the finer the grid, the more precisely. So</p>\[\begin{aligned}\sigma^2 &\approx \frac{${QV}}{${QV_T}} = ${tex(QV / QV_T)}, \\ \sigma &\approx ${tex(sigma7)}\ \text{cents per}\ \sqrt{\text{minute}}.\end{aligned}\]<p>Over t minutes the change is \(\sigma W_t \sim N(0, \sigma^2 t)\), with standard deviation \(\sigma\sqrt t\). Four hours are ${SESSION} minutes:</p>\[${tex(sigma7)}\sqrt{${SESSION}} ${is(sessionSd, 1)}\ \text{cents}.\]<p>Sanity check: the session is ${SESSION / QV_T} times as long as the half hour, so its standard deviation is \(\sqrt{${SESSION / QV_T}} ${is(Math.sqrt(SESSION / QV_T), 2)}\) times the half-hour one, \(\sqrt{${QV}} ${is(halfHourSd, 1)}\): again \(${tex(sessionSd, 1)}\) cents.</p>`),
      followUps: [
        { q: L(T`Deine Verkaufsorder liegt ${TOUCH_A} Cent über dem Mittelkurs. Wie wahrscheinlich wird sie in den nächsten ${TOUCH_T} Minuten berührt? Nutze \(\Phi(${tex(touchZ, 2)}) \approx ${tex(PHI_167)}\).`, T`Your sell order sits ${TOUCH_A} cents above the mid-price. How likely is it to be touched in the next ${TOUCH_T} minutes? Use \(\Phi(${tex(touchZ, 2)}) \approx ${tex(PHI_167)}\).`),
          a: L(T`In ${TOUCH_T} Minuten ist die Standardabweichung \(${tex(sigma7)}\sqrt{${TOUCH_T}} = ${tex(sigma7 * Math.sqrt(TOUCH_T))}\) Cent, ${TOUCH_A} Cent sind also \(${tex(touchZ, 2)}\) Standardabweichungen. Spiegelungsprinzip: \(2\big(1 - \Phi(${tex(touchZ, 2)})\big) ${is(touchTen, 3)}\).`,
            T`In ${TOUCH_T} minutes the standard deviation is \(${tex(sigma7)}\sqrt{${TOUCH_T}} = ${tex(sigma7 * Math.sqrt(TOUCH_T))}\) cents, so ${TOUCH_A} cents are \(${tex(touchZ, 2)}\) standard deviations. Reflection principle: \(2\big(1 - \Phi(${tex(touchZ, 2)})\big) ${is(touchTen, 3)}\).`) },
        { q: L(T`Warum quadrierst du die ${QV_T} Ein-Minuten-Änderungen, statt einfach die eine Änderung über die ganzen ${QV_T} Minuten zu quadrieren?`, T`Why do you square the ${QV_T} one-minute changes rather than simply squaring the single change over the whole ${QV_T} minutes?`),
          a: L(T`Beide schätzen im Mittel \(\sigma^2 \cdot ${QV_T}\). Eine einzige quadrierte Änderung ist aber eine sehr unsichere Schätzung; die Summe über ${QV_T} unabhängige Stücke mittelt die Zufälle weg. Das ist die quadratische Variation: Je feiner das Gitter, desto näher liegt die Summe an \(\sigma^2 t\).`,
            T`On average both estimate \(\sigma^2 \cdot ${QV_T}\). But a single squared change is a very uncertain estimate; the sum over ${QV_T} independent pieces averages the noise away. That is the quadratic variation: the finer the grid, the closer the sum lies to \(\sigma^2 t\).`) }
      ]
    },
    {
      id: 'sp7-i2',
      title: L('Ausgestoppt und wieder erholt', 'Stopped out, then recovered'),
      difficulty: 2,
      tags: ['brownian', 'symmetry'],
      prompt: L(T`<p>Du hältst eine Position mit einem Stop-Loss ${STOP} Cent unter dem aktuellen Mittelkurs. Der Mittelkurs bewegt sich wie \(${SIG2}\,W_t\) (Cent, Stunden), und der Handelstag dauert noch ${HOURS} Stunden. Wie wahrscheinlich wird dein Stop ausgelöst, der Kurs schließt den Tag aber trotzdem über dem Stop-Niveau? Nutze \(\Phi(1) \approx ${tex(PHI_1)}\).</p>`,
        T`<p>You hold a position with a stop-loss ${STOP} cents below the current mid-price. The mid-price moves as \(${SIG2}\,W_t\) (cents, hours), and the trading day has ${HOURS} hours left. How likely is it that your stop is triggered but the price still ends the day above the stop level? Use \(\Phi(1) \approx ${tex(PHI_1)}\).</p>`),
      answer: recovered,
      answerText: m(T`1 - \Phi(1) ` + is(recovered, 4)),
      mistakes: [
        { value: triggered, message: L('Das ist die Wahrscheinlichkeit, dass der Stop überhaupt ausgelöst wird. Nur in einem Teil dieser Fälle schließt der Kurs wieder darüber.', 'That is the probability that the stop is triggered at all. Only in some of these cases does the price end above it again.') },
        { value: PHI_1, message: L(T`Das ist \(P(X_${HOURS} \gt -${STOP})\): Der Kurs endet über dem Stop – mit oder ohne Berührung vorher.`, T`That is \(P(X_${HOURS} \gt -${STOP})\): the price ends above the stop – with or without touching it before.`) },
        { value: 0.5, message: L('Das ist die bedingte Wahrscheinlichkeit, gegeben der Stop wurde ausgelöst. Gefragt ist die Wahrscheinlichkeit für beides zusammen.', 'That is the conditional probability given that the stop was triggered. The question asks for the probability of both together.') }
      ],
      hints: [
        L(T`Spiegelungsprinzip: Spiegle den Pfad ab dem Moment, in dem er −${STOP} zum ersten Mal berührt.`, T`Reflection principle: reflect the path from the moment it first touches −${STOP}.`),
        L(T`Ein Pfad, der −${STOP} berührt und darüber endet, wird gespiegelt zu einem Pfad, der unter −${STOP} endet – und umgekehrt.`, T`A path that touches −${STOP} and ends above it becomes, when reflected, a path that ends below −${STOP} – and the other way round.`)
      ],
      steps: [
        L(T`Standardabweichung nach ${HOURS} Stunden: \(${SIG2}\sqrt{${HOURS}} = ${sd4h}\) Cent; der Stop liegt also 1 Standardabweichung entfernt.`, T`Standard deviation after ${HOURS} hours: \(${SIG2}\sqrt{${HOURS}} = ${sd4h}\) cents, so the stop lies 1 standard deviation away.`),
        L(T`Spiegelung an −${STOP} ab der ersten Berührung: P(berührt und endet über −${STOP}) = P(endet unter −${STOP}).`, T`Reflection at −${STOP} from the first touch: P(touched and ends above −${STOP}) = P(ends below −${STOP}).`),
        L(T`\(P(X_${HOURS} \lt -${STOP}) = 1 - \Phi(1) ${is(recovered, 4)}\) – die Hälfte aller ausgelösten Stops (\(${tex(triggered, 4)}\)).`, T`\(P(X_${HOURS} \lt -${STOP}) = 1 - \Phi(1) ${is(recovered, 4)}\) – half of all triggered stops (\(${tex(triggered, 4)}\)).`)
      ],
      solution: L(T`<p>Der Kurs \(X_t = ${SIG2}\,W_t\) hat nach ${HOURS} Stunden die Standardabweichung \(${SIG2}\sqrt{${HOURS}} = ${sd4h}\) Cent. Betrachte die Pfade, die −${STOP} berühren und über −${STOP} enden. Spiegelt man jeden davon ab seiner ersten Berührung an −${STOP}, endet er unter −${STOP}; umgekehrt hat jeder Pfad, der unter −${STOP} endet, die Grenze berührt und wird durch die Spiegelung zu einem, der darüber endet. Weil die Brownsche Bewegung nach der Berührung symmetrisch weiterläuft, haben beide Mengen dieselbe Wahrscheinlichkeit:</p>\[\begin{aligned}&P(\text{berührt},\ X_${HOURS} \gt -${STOP}) \\ &\quad= P(X_${HOURS} \lt -${STOP}) = 1 - \Phi\big(\tfrac{${STOP}}{${sd4h}}\big) \\ &\quad${is(recovered, 4)}.\end{aligned}\]<p>Plausibel: Ausgelöst wird der Stop mit \(2\big(1 - \Phi(1)\big) ${is(triggered, 4)}\) (Spiegelungsprinzip), und davon endet genau die Hälfte wieder darüber – nach der Berührung ist „hoch“ so wahrscheinlich wie „runter“. Etwa jeder sechste Tag bringt so einen ärgerlichen Stop.</p>`,
        T`<p>The price \(X_t = ${SIG2}\,W_t\) has standard deviation \(${SIG2}\sqrt{${HOURS}} = ${sd4h}\) cents after ${HOURS} hours. Consider the paths that touch −${STOP} and end above −${STOP}. Reflecting each of them at −${STOP} from its first touch makes it end below −${STOP}; conversely, every path that ends below −${STOP} has touched the level and turns, by reflection, into one that ends above it. Because Brownian motion runs on symmetrically after the touch, both sets have the same probability:</p>\[\begin{aligned}&P(\text{touched},\ X_${HOURS} \gt -${STOP}) \\ &\quad= P(X_${HOURS} \lt -${STOP}) = 1 - \Phi\big(\tfrac{${STOP}}{${sd4h}}\big) \\ &\quad${is(recovered, 4)}.\end{aligned}\]<p>Sanity check: the stop is triggered with \(2\big(1 - \Phi(1)\big) ${is(triggered, 4)}\) (reflection principle), and exactly half of that ends above again – after the touch “up” is as likely as “down”. Roughly one day in six brings such an annoying stop.</p>`),
      followUps: [
        { q: L(T`Wie wahrscheinlich wird der Stop ausgelöst und der Kurs endet sogar ${STOP} Cent unter dem Stop, also bei −${2 * STOP} oder tiefer? Nutze \(\Phi(2) \approx ${tex(PHI_2)}\).`, T`How likely is it that the stop is triggered and the price ends even ${STOP} cents below the stop, at −${2 * STOP} or lower? Use \(\Phi(2) \approx ${tex(PHI_2)}\).`),
          a: L(T`Wer bei −${2 * STOP} oder tiefer endet, hat −${STOP} sicher berührt. Also einfach \(P(X_${HOURS} \le -${2 * STOP}) = 1 - \Phi(2) ${is(deepLoss, 4)}\).`, T`A path that ends at −${2 * STOP} or lower has certainly touched −${STOP}. So it is simply \(P(X_${HOURS} \le -${2 * STOP}) = 1 - \Phi(2) ${is(deepLoss, 4)}\).`) },
        { q: L('Dein Stop wird nur zu jeder vollen Stunde geprüft. Wird die Wahrscheinlichkeit aus der Aufgabe größer oder kleiner?', 'Your stop is only checked on the hour. Does the probability from the problem get larger or smaller?'),
          a: L('Kleiner (oder gleich): Jeder Pfad, der zu einer vollen Stunde unter dem Stop liegt, hat ihn auch berührt, aber viele Berührungen zwischen den Prüfzeiten werden verpasst. Gerade die kurzen Ausflüge unter den Stop, nach denen sich der Kurs erholt, fallen weg.', 'Smaller (or equal): every path that is below the stop on the hour has also touched it, but many touches between the checks are missed. Exactly the short dips below the stop after which the price recovers drop out.') }
      ]
    },
    {
      id: 'sp7-i3',
      title: L('Das erwartete Hoch', 'The expected high'),
      difficulty: 3,
      tags: ['brownian', 'symmetry', 'expectation'],
      prompt: L(T`<p>Der Mittelkurs bewegt sich wie \(${SIG3}\,W_t\) (Cent, Minuten), gemessen ab seinem jetzigen Stand. Wie weit über dem jetzigen Mittelkurs liegt im Mittel der höchste Kurs der nächsten ${T3} Minuten? Nutze \(E|Z| = \sqrt{2/\pi} \approx ${tex(EABS, 3)}\) für eine standardnormalverteilte Zufallsvariable Z.</p>`,
        T`<p>The mid-price moves as \(${SIG3}\,W_t\) (cents, minutes), measured from where it is now. On average, how far above the current mid-price is the highest price of the next ${T3} minutes? Use \(E|Z| = \sqrt{2/\pi} \approx ${tex(EABS, 3)}\) for a standard normal random variable Z.</p>`),
      answer: high,
      percentHint: false,
      unit: L('Cent', 'cents'),
      answerText: m(T`${SIG3}\sqrt{${T3}}\,\sqrt{2/\pi} ` + is(high, 2)),
      mistakes: [
        { value: 0, message: L(T`Das ist der erwartete Kurs am Ende, \(E[${SIG3}W_{${T3}}] = 0\). Das Hoch liegt nie unter dem jetzigen Kurs, sein Mittelwert ist positiv.`, T`That is the expected price at the end, \(E[${SIG3}W_{${T3}}] = 0\). The high never lies below the current price, so its mean is positive.`) },
        { value: sd3, message: L(T`Das ist die Standardabweichung des Endkurses, \(${SIG3}\sqrt{${T3}}\). Das Hoch ist verteilt wie \(|${SIG3}W_{${T3}}|\), und dessen Mittelwert ist nur \(\sqrt{2/\pi}\)-mal so groß.`, T`That is the standard deviation of the end price, \(${SIG3}\sqrt{${T3}}\). The high is distributed like \(|${SIG3}W_{${T3}}|\), whose mean is only \(\sqrt{2/\pi}\) times as large.`) },
        { value: highPlus, message: L(T`Das ist \(E[\max(${SIG3}W_{${T3}}, 0)]\): der Endkurs, unten bei 0 abgeschnitten. Das Hoch ist größer, denn auch Pfade, die unter 0 enden, waren zwischendurch oft darüber.`, T`That is \(E[\max(${SIG3}W_{${T3}}, 0)]\): the end price, cut off at 0. The high is larger, because paths that end below 0 have often been above it in between.`) },
        { value: highLinear, message: L(T`Die Streuung wächst mit \(\sqrt t\), nicht mit t.`, T`The spread grows with \(\sqrt t\), not with t.`) }
      ],
      hints: [
        L(T`Sei \(M = \max_{s \le ${T3}} ${SIG3}W_s\) das Hoch. Was sagt das Spiegelungsprinzip über \(P(M \ge a)\) für ein \(a \gt 0\)?`, T`Let \(M = \max_{s \le ${T3}} ${SIG3}W_s\) be the high. What does the reflection principle say about \(P(M \ge a)\) for some \(a \gt 0\)?`),
        L(T`Vergleiche \(P(M \ge a) = 2\,P(${SIG3}W_{${T3}} \ge a)\) mit \(P(|${SIG3}W_{${T3}}| \ge a)\). Was folgt daraus für die Verteilung von M?`, T`Compare \(P(M \ge a) = 2\,P(${SIG3}W_{${T3}} \ge a)\) with \(P(|${SIG3}W_{${T3}}| \ge a)\). What does that tell you about the distribution of M?`)
      ],
      steps: [
        L(T`Spiegelungsprinzip: \(P(M \ge a) = 2\,P(${SIG3}W_{${T3}} \ge a) = P(|${SIG3}W_{${T3}}| \ge a)\) für jedes \(a \gt 0\).`, T`Reflection principle: \(P(M \ge a) = 2\,P(${SIG3}W_{${T3}} \ge a) = P(|${SIG3}W_{${T3}}| \ge a)\) for every \(a \gt 0\).`),
        L(T`Also ist M verteilt wie \(|${SIG3}W_{${T3}}|\), und \(E[M] = E|${SIG3}W_{${T3}}| = ${SIG3}\sqrt{${T3}}\,E|Z|\).`, T`So M is distributed like \(|${SIG3}W_{${T3}}|\), and \(E[M] = E|${SIG3}W_{${T3}}| = ${SIG3}\sqrt{${T3}}\,E|Z|\).`),
        L(T`\(${tex(sd3)}\sqrt{2/\pi} ${is(high, 2)}\) Cent.`, T`\(${tex(sd3)}\sqrt{2/\pi} ${is(high, 2)}\) cents.`)
      ],
      solution: L(T`<p>Sei \(M = \max_{s \le ${T3}} ${SIG3}W_s\) das Hoch der nächsten ${T3} Minuten, gemessen ab dem jetzigen Kurs; es ist \(M \ge 0\), weil der Pfad bei 0 startet. Für jedes \(a \gt 0\) gibt das Spiegelungsprinzip, zusammen mit der Symmetrie \(P(${SIG3}W_{${T3}} \le -a) = P(${SIG3}W_{${T3}} \ge a)\):</p>\[\begin{aligned}P(M \ge a) &= 2\,P(${SIG3}W_{${T3}} \ge a) \\ &= P(|${SIG3}W_{${T3}}| \ge a).\end{aligned}\]<p>M hat also dieselbe Verteilung wie \(|${SIG3}W_{${T3}}|\) und damit denselben Mittelwert. Mit \(${SIG3}W_{${T3}} = ${SIG3}\sqrt{${T3}}\,Z = ${tex(sd3)}\,Z\):</p>\[E[M] = ${tex(sd3)}\,E|Z| = ${tex(sd3)}\sqrt{2/\pi} ${is(high, 2)}\ \text{Cent}.\]<p>(Den Wert \(E|Z|\) kannst du auch selbst ausrechnen, mit der Dichte \(\tfrac{1}{\sqrt{2\pi}}e^{-z^2/2}\) von Z: \(E|Z| = \tfrac{2}{\sqrt{2\pi}}\int_0^\infty z\,e^{-z^2/2}\,dz = \tfrac{2}{\sqrt{2\pi}}\big[-e^{-z^2/2}\big]_0^\infty = \sqrt{2/\pi}\).)</p><p>Plausibel: Das Hoch liegt im Mittel unter der Standardabweichung des Endkurses, ${num(sd3)} Cent, aber genau doppelt so hoch wie \(E[\max(${SIG3}W_{${T3}}, 0)] = ${tex(sd3)}/\sqrt{2\pi} ${is(highPlus, 2)}\) Cent – auch Pfade, die unter 0 enden, waren zwischendurch oft darüber. Und es wächst wie \(\sqrt t\): In viermal so viel Zeit wäre es doppelt so hoch.</p>`,
        T`<p>Let \(M = \max_{s \le ${T3}} ${SIG3}W_s\) be the high of the next ${T3} minutes, measured from the current price; \(M \ge 0\), because the path starts at 0. For every \(a \gt 0\) the reflection principle, together with the symmetry \(P(${SIG3}W_{${T3}} \le -a) = P(${SIG3}W_{${T3}} \ge a)\), gives</p>\[\begin{aligned}P(M \ge a) &= 2\,P(${SIG3}W_{${T3}} \ge a) \\ &= P(|${SIG3}W_{${T3}}| \ge a).\end{aligned}\]<p>So M has the same distribution as \(|${SIG3}W_{${T3}}|\), and hence the same mean. With \(${SIG3}W_{${T3}} = ${SIG3}\sqrt{${T3}}\,Z = ${tex(sd3)}\,Z\):</p>\[E[M] = ${tex(sd3)}\,E|Z| = ${tex(sd3)}\sqrt{2/\pi} ${is(high, 2)}\ \text{cents}.\]<p>(You can also work out \(E|Z|\) yourself, with the density \(\tfrac{1}{\sqrt{2\pi}}e^{-z^2/2}\) of Z: \(E|Z| = \tfrac{2}{\sqrt{2\pi}}\int_0^\infty z\,e^{-z^2/2}\,dz = \tfrac{2}{\sqrt{2\pi}}\big[-e^{-z^2/2}\big]_0^\infty = \sqrt{2/\pi}\).)</p><p>Sanity check: on average the high lies below the standard deviation of the end price, ${num(sd3)} cents, but exactly twice as high as \(E[\max(${SIG3}W_{${T3}}, 0)] = ${tex(sd3)}/\sqrt{2\pi} ${is(highPlus, 2)}\) cents – paths that end below 0 have often been above it in between. And it grows like \(\sqrt t\): in four times the time it would be twice as high.</p>`),
      followUps: [
        { q: L(T`Wie groß ist im Mittel die Spanne der nächsten ${T3} Minuten, also Hoch minus Tief?`, T`On average, how large is the range of the next ${T3} minutes, that is high minus low?`),
          a: L(T`Das Tief ist \(-\max_{s \le ${T3}}(-${SIG3}W_s)\), und \(-W\) ist wieder eine Brownsche Bewegung: Das Tief liegt im Mittel ${num(high, 2)} Cent unter dem jetzigen Kurs. Mit der Linearität des Erwartungswerts, obwohl Hoch und Tief abhängig sind: \(2 \cdot ${tex(high, 2)} ${is(range3, 2)}\) Cent.`,
            T`The low is \(-\max_{s \le ${T3}}(-${SIG3}W_s)\), and \(-W\) is again a Brownian motion: the low lies ${num(high, 2)} cents below the current price on average. By linearity of expectation, although high and low are dependent: \(2 \cdot ${tex(high, 2)} ${is(range3, 2)}\) cents.`) },
        { q: L(T`Wo liegt der Median des Hochs? Nutze \(\Phi(${tex(Z75)}) \approx ${tex(0.75)}\).`, T`Where is the median of the high? Use \(\Phi(${tex(Z75)}) \approx ${tex(0.75)}\).`),
          a: L(T`\(P(M \le m) = P(|${tex(sd3)}Z| \le m) = 2\,\Phi(m/${tex(sd3)}) - 1 = \tfrac12\) heißt \(\Phi(m/${tex(sd3)}) = \tfrac34\), also \(m = ${tex(sd3)} \cdot ${tex(Z75)} ${is(medHigh, 2)}\) Cent – unter dem Mittelwert ${num(high, 2)}: Das Hoch ist rechtsschief verteilt.`,
            T`\(P(M \le m) = P(|${tex(sd3)}Z| \le m) = 2\,\Phi(m/${tex(sd3)}) - 1 = \tfrac12\) means \(\Phi(m/${tex(sd3)}) = \tfrac34\), so \(m = ${tex(sd3)} \cdot ${tex(Z75)} ${is(medHigh, 2)}\) cents – below the mean ${num(high, 2)}: the high is skewed to the right.`) }
      ]
    }
  ]);

  // ---------- Level 8: SDEs und Simulation ----------

  // When is the gap below one cent? The expected gap of an Ornstein–Uhlenbeck process is 12 e^{-θt}.
  const GAP = 12;
  const HALF = 2;
  const theta8 = Math.LN2 / HALF;                                       // 0.347 per day
  const gapTime = Math.log(GAP) / theta8;                               // 7.17 days
  const gapLinear = (GAP - 1) / (GAP / 2 / HALF);                       // closing a fixed 3 cents a day
  const gapWrongTheta = Math.log(GAP) * HALF;                           // θ = 1/half-life
  const SIG8 = 2;
  const gapSd = SIG8 / Math.sqrt(2 * theta8);                           // long-run standard deviation, 2.40
  const FAST = 3;
  const thetaFast = Math.log(GAP) / FAST;                               // expected gap 1 cent after 3 days
  const halfFast = Math.LN2 / thetaFast;

  // When does your ask reach the mid-price? r + h = s at q γσ²(T − t) = h.
  const GAMMA = 0.02;
  const SIG_AS = 3;
  const TAU = 2.5;
  const HSPREAD = 1.8;
  const shiftPerLot = GAMMA * SIG_AS * SIG_AS * TAU;                    // 0.45 cents per lot
  const askAtMid = HSPREAD / shiftPerLot;                               // 4 lots
  const askSigma = HSPREAD / (GAMMA * SIG_AS * TAU);                    // σ instead of σ²
  const askFull = 2 * HSPREAD / shiftPerLot;                            // the whole spread instead of h
  const TAU_LATE = 0.5;
  const shiftLate = GAMMA * SIG_AS * SIG_AS * TAU_LATE;
  const askLate = HSPREAD / shiftLate;                                  // 20 lots
  const KAPPA = 0.5;
  const fillRatio = Math.exp(KAPPA * 2 * HSPREAD);                      // ask at the mid, bid 2h below it
  const FEE = 0.3;
  const feeDistance = FEE + 1 / KAPPA;                                  // 2.3 cents

  // An Euler grid that is too coarse: X_{k+1} = a X_k + b Z_k has the long-run variance b²/(1 − a²).
  const TH = 0.5;
  const SG = 1;
  const eulerSd = (dt) => Math.sqrt(SG * SG * dt / (1 - Math.pow(1 - TH * dt, 2)));
  const DT = 1;
  const aCoef = 1 - TH * DT;                                            // 0.5
  const bCoef = SG * Math.sqrt(DT);                                     // 1
  const eulerVar = bCoef * bCoef / (1 - aCoef * aCoef);                 // 4/3
  const eulerAns = Math.sqrt(eulerVar);                                 // 1.155
  const exactSd = SG / Math.sqrt(2 * TH);                               // 1
  const eulerNoSquare = Math.sqrt(bCoef * bCoef / (1 - aCoef));         // the factor a not squared
  const DT_FINE = 0.1;
  const eulerFine = eulerSd(DT_FINE);                                   // 1.013
  const dtBreak = 2 / TH;                                               // 4 minutes: a = −1

  register(8, [
    {
      id: 'sp8-i1',
      title: L('Wann ist die Lücke unter einem Cent?', 'When is the gap below one cent?'),
      difficulty: 1,
      tags: ['calculus', 'expectation'],
      prompt: L(T`<p>Die Kursdifferenz zwischen zwei verwandten Aktien beträgt jetzt ${GAP} Cent. Sie wird wie ein Ornstein-Uhlenbeck-Prozess zu 0 zurückgezogen, mit einer Halbwertszeit von ${HALF} Tagen. Nach wie vielen Tagen ist die <em>erwartete</em> Differenz auf 1 Cent gesunken?</p>`,
        T`<p>The price gap between two related shares is ${GAP} cents now. It is pulled back to 0 like an Ornstein–Uhlenbeck process with a half-life of ${HALF} days. After how many days has the <em>expected</em> gap fallen to 1 cent?</p>`),
      answer: gapTime,
      percentHint: false,
      unit: L('Tage', 'days'),
      answerText: m(T`${HALF}\,\tfrac{\ln ${GAP}}{\ln 2} ` + is(gapTime, 2)),
      mistakes: [
        { value: gapLinear, message: L(T`Das rechnet mit einem festen Abbau von ${num(GAP / 2 / HALF)} Cent pro Tag. Die Lücke schrumpft aber jeden Tag um denselben <em>Faktor</em>, nicht um denselben Betrag.`, T`That assumes a fixed reduction of ${num(GAP / 2 / HALF)} cents a day. But the gap shrinks by the same <em>factor</em> each day, not by the same amount.`) },
        { value: 3 * HALF, message: L(T`Nach drei Halbwertszeiten ist die Lücke erst bei \(${GAP}/8 = ${tex(GAP / 8)}\) Cent.`, T`After three half-lives the gap is still \(${GAP}/8 = ${tex(GAP / 8)}\) cents.`) },
        { value: 4 * HALF, message: L(T`Nach vier Halbwertszeiten ist sie schon bei \(${GAP}/16 = ${tex(GAP / 16)}\) Cent. 1 Cent wird dazwischen erreicht.`, T`After four half-lives it is already at \(${GAP}/16 = ${tex(GAP / 16)}\) cents. 1 cent is reached in between.`) },
        { value: gapWrongTheta, message: L(T`Du hast \(\theta = 1/${HALF}\) gesetzt. Aus der Halbwertszeit folgt \(\theta = \ln 2/${HALF}\).`, T`You set \(\theta = 1/${HALF}\). The half-life gives \(\theta = \ln 2/${HALF}\).`) }
      ],
      hints: [
        L(T`Ohne Rauschen schrumpft die erwartete Lücke wie \(${GAP}\,e^{-\theta t}\). Wie hängt θ mit der Halbwertszeit zusammen?`, T`Without noise the expected gap shrinks like \(${GAP}\,e^{-\theta t}\). How is θ related to the half-life?`),
        L(T`Gleichwertig: \(${GAP} \cdot \big(\tfrac12\big)^{t/${HALF}}\). Setze das gleich 1 und logarithmiere.`, T`Equivalently: \(${GAP} \cdot \big(\tfrac12\big)^{t/${HALF}}\). Set this equal to 1 and take logarithms.`)
      ],
      steps: [
        L(T`\(\theta = \ln 2/${HALF} ${is(theta8, 3)}\) pro Tag.`, T`\(\theta = \ln 2/${HALF} ${is(theta8, 3)}\) per day.`),
        L(T`\(${GAP}\,e^{-\theta t} = 1 \Leftrightarrow t = \ln ${GAP}/\theta = ${HALF}\,\tfrac{\ln ${GAP}}{\ln 2} ${is(gapTime, 2)}\) Tage.`, T`\(${GAP}\,e^{-\theta t} = 1 \Leftrightarrow t = \ln ${GAP}/\theta = ${HALF}\,\tfrac{\ln ${GAP}}{\ln 2} ${is(gapTime, 2)}\) days.`)
      ],
      solution: L(T`<p>Beim Ornstein-Uhlenbeck-Prozess \(dX_t = -\theta X_t\,dt + \sigma\,dW_t\) schrumpft der Erwartungswert wie ohne Rauschen: \(E[X_t] = ${GAP}\,e^{-\theta t}\). Die Halbwertszeit ist \(\ln 2/\theta\), also</p>\[\theta = \frac{\ln 2}{${HALF}} ${is(theta8, 3)}\ \text{pro Tag}.\]<p>Gesucht ist t mit \(${GAP}\,e^{-\theta t} = 1\):</p>\[t = \frac{\ln ${GAP}}{\theta} = ${HALF} \cdot \frac{\ln ${GAP}}{\ln 2} ${is(gapTime, 2)}\ \text{Tage}.\]<p>Plausibel: Nach drei Halbwertszeiten (${3 * HALF} Tage) ist die Lücke bei ${num(GAP / 8)} Cent, nach vier (${4 * HALF} Tage) bei ${num(GAP / 16)} Cent – 1 Cent liegt dazwischen. In Halbwertszeiten gezählt ist \(\log_2 ${GAP} ${is(Math.log2(GAP), 2)}\) die Antwort, mal ${HALF} Tage.</p>`,
        T`<p>For the Ornstein–Uhlenbeck process \(dX_t = -\theta X_t\,dt + \sigma\,dW_t\) the expected value shrinks as it would without noise: \(E[X_t] = ${GAP}\,e^{-\theta t}\). The half-life is \(\ln 2/\theta\), so</p>\[\theta = \frac{\ln 2}{${HALF}} ${is(theta8, 3)}\ \text{per day}.\]<p>You need t with \(${GAP}\,e^{-\theta t} = 1\):</p>\[t = \frac{\ln ${GAP}}{\theta} = ${HALF} \cdot \frac{\ln ${GAP}}{\ln 2} ${is(gapTime, 2)}\ \text{days}.\]<p>Sanity check: after three half-lives (${3 * HALF} days) the gap is at ${num(GAP / 8)} cents, after four (${4 * HALF} days) at ${num(GAP / 16)} cents – 1 cent lies in between. Counted in half-lives the answer is \(\log_2 ${GAP} ${is(Math.log2(GAP), 2)}\), times ${HALF} days.</p>`),
      followUps: [
        { q: L(T`Das Rauschen ist \(\sigma = ${SIG8}\) Cent pro \(\sqrt{\text{Tag}}\). Liegt die Lücke nach dieser Zeit meistens unter 1 Cent?`, T`The noise is \(\sigma = ${SIG8}\) cents per \(\sqrt{\text{day}}\). Is the gap mostly below 1 cent after this time?`),
          a: L(T`Nein. Bei 1 Cent liegt nur der Erwartungswert, und das Rauschen streut symmetrisch um ihn (es entsteht aus normalverteilten Zuwächsen): Nur in der Hälfte der Fälle liegt die Lücke unter 1 Cent. Die Streuung ist nach gut drei Halbwertszeiten schon fast bei ihrem Langzeitwert \(\sigma/\sqrt{2\theta} = ${SIG8}/\sqrt{\ln 2} ${is(gapSd, 2)}\) Cent, mehr als doppelt so viel wie der Rest der Lücke.`,
            T`No. Only the expected value is at 1 cent, and the noise spreads symmetrically around it (it builds up from normal increments): the gap is below 1 cent in only half of the cases. After a little more than three half-lives the spread is already almost at its long-run value \(\sigma/\sqrt{2\theta} = ${SIG8}/\sqrt{\ln 2} ${is(gapSd, 2)}\) cents, more than twice what is left of the gap.`) },
        { q: L(T`Wie stark muss der Zug θ sein, damit die erwartete Lücke schon nach ${FAST} Tagen bei 1 Cent ist?`, T`How strong must the pull θ be for the expected gap to reach 1 cent after just ${FAST} days?`),
          a: L(T`\(\theta = \ln ${GAP}/${FAST} ${is(thetaFast, 3)}\) pro Tag, also eine Halbwertszeit von \(\ln 2/\theta ${is(halfFast, 2)}\) Tagen.`, T`\(\theta = \ln ${GAP}/${FAST} ${is(thetaFast, 3)}\) per day, that is a half-life of \(\ln 2/\theta ${is(halfFast, 2)}\) days.`) }
      ]
    },
    {
      id: 'sp8-i2',
      title: L('Ab wann steht dein Ask auf dem Mittelkurs?', 'When does your ask reach the mid-price?'),
      difficulty: 2,
      tags: ['market-making'],
      prompt: L(T`<p>Im Avellaneda-Stoikov-Modell quotierst du um den Reservationspreis \(r = s - q\,\gamma\,\sigma^2\,(T - t)\): Bid \(r - h\), Ask \(r + h\). Es sei \(\gamma = ${tex(GAMMA)}\), \(\sigma = ${SIG_AS}\) Cent pro \(\sqrt{\text{Minute}}\), \(T - t = ${tex(TAU)}\) Minuten und der halbe Spread \(h = ${tex(HSPREAD)}\) Cent. Ab welchem Inventar \(q\) (in Lots) liegt dein Ask auf oder unter dem Mittelkurs \(s\)?</p>`,
        T`<p>In the Avellaneda–Stoikov model you quote around the reservation price \(r = s - q\,\gamma\,\sigma^2\,(T - t)\): bid \(r - h\), ask \(r + h\). Let \(\gamma = ${tex(GAMMA)}\), \(\sigma = ${SIG_AS}\) cents per \(\sqrt{\text{minute}}\), \(T - t = ${tex(TAU)}\) minutes and the half-spread \(h = ${tex(HSPREAD)}\) cents. From which inventory \(q\) (in lots) on does your ask sit at or below the mid-price \(s\)?</p>`),
      answer: askAtMid,
      tol: { abs: 0.01, rel: 0 },
      percentHint: false,
      unit: L('Lots', 'lots'),
      mistakes: [
        { value: askSigma, message: L(T`Du hast \(\sigma\) statt \(\sigma^2\) eingesetzt.`, T`You used \(\sigma\) instead of \(\sigma^2\).`) },
        { value: askFull, message: L('Du hast den ganzen Spread 2h genommen. Der Ask liegt nur h über r.', 'You used the whole spread 2h. The ask lies only h above r.') },
        { value: -askAtMid, message: L(T`Bei \(q = -${tex(askAtMid)}\) (short) liegt der <em>Bid</em> auf dem Mittelkurs. Damit der Ask nach unten rutscht, musst du long sein.`, T`At \(q = -${tex(askAtMid)}\) (short) the <em>bid</em> sits at the mid-price. For the ask to slide down you must be long.`) }
      ],
      hints: [
        L(T`Wie weit liegt der Ask über dem Mittelkurs? Schreib \(r + h - s\) aus.`, T`How far above the mid-price is the ask? Write out \(r + h - s\).`),
        L('Um wie viele Cent verschiebt jedes Lot im Inventar deine Quotes?', 'By how many cents does each lot of inventory shift your quotes?')
      ],
      steps: [
        L(T`Ask minus Mittelkurs: \(r + h - s = h - q\,\gamma\sigma^2(T - t)\).`, T`Ask minus mid-price: \(r + h - s = h - q\,\gamma\sigma^2(T - t)\).`),
        L(T`Verschiebung pro Lot: \(${tex(GAMMA)} \cdot ${SIG_AS * SIG_AS} \cdot ${tex(TAU)} = ${tex(shiftPerLot)}\) Cent.`, T`Shift per lot: \(${tex(GAMMA)} \cdot ${SIG_AS * SIG_AS} \cdot ${tex(TAU)} = ${tex(shiftPerLot)}\) cents.`),
        L(T`\(${tex(shiftPerLot)}\,q \ge ${tex(HSPREAD)}\) ab \(q = ${tex(askAtMid)}\) Lots.`, T`\(${tex(shiftPerLot)}\,q \ge ${tex(HSPREAD)}\) from \(q = ${tex(askAtMid)}\) lots on.`)
      ],
      solution: L(T`<p>Der Ask liegt bei \(r + h\), also</p>\[\text{Ask} - s = h - q\,\gamma\,\sigma^2\,(T - t).\]<p>Jedes Lot verschiebt beide Quotes um \(\gamma\sigma^2(T - t) = ${tex(GAMMA)} \cdot ${SIG_AS * SIG_AS} \cdot ${tex(TAU)} = ${tex(shiftPerLot)}\) Cent nach unten. Der Ask erreicht den Mittelkurs, wenn diese Verschiebung den halben Spread aufzehrt:</p>\[${tex(shiftPerLot)}\,q = ${tex(HSPREAD)} \;\Rightarrow\; q = ${tex(askAtMid)}\ \text{Lots}.\]<p>Ab ${num(askAtMid)} Lots long bietest du also zum Mittelkurs oder darunter an – du willst das Inventar dringend loswerden. Plausibel: Mit weniger Restzeit oder kleinerem σ ist das Inventar weniger riskant, und es braucht mehr Lots für dieselbe Verschiebung; doppeltes σ dagegen viertelt die Zahl.</p>`,
        T`<p>The ask sits at \(r + h\), so</p>\[\text{ask} - s = h - q\,\gamma\,\sigma^2\,(T - t).\]<p>Each lot shifts both quotes down by \(\gamma\sigma^2(T - t) = ${tex(GAMMA)} \cdot ${SIG_AS * SIG_AS} \cdot ${tex(TAU)} = ${tex(shiftPerLot)}\) cents. The ask reaches the mid-price when this shift eats up the half-spread:</p>\[${tex(shiftPerLot)}\,q = ${tex(HSPREAD)} \;\Rightarrow\; q = ${tex(askAtMid)}\ \text{lots}.\]<p>From ${num(askAtMid)} lots long on, you offer at the mid-price or below – you urgently want to get rid of the inventory. Sanity check: with less time left or a smaller σ the inventory is less risky, and it takes more lots for the same shift; doubling σ, on the other hand, cuts the number to a quarter.</p>`),
      followUps: [
        { q: L(T`Kurz vor Schluss ist \(T - t = ${tex(TAU_LATE)}\) Minuten. Ab welchem Inventar liegt der Ask jetzt auf dem Mittelkurs?`, T`Shortly before the end, \(T - t = ${tex(TAU_LATE)}\) minutes. From which inventory on does the ask sit at the mid-price now?`),
          a: L(T`Verschiebung pro Lot \(${tex(GAMMA)} \cdot ${SIG_AS * SIG_AS} \cdot ${tex(TAU_LATE)} = ${tex(shiftLate)}\) Cent, also \(q = ${tex(HSPREAD)}/${tex(shiftLate)} = ${tex(askLate)}\) Lots. Im Modell zählt nur das Preisrisiko bis zum Ende; mit wenig Restzeit ist es klein.`,
            T`Shift per lot \(${tex(GAMMA)} \cdot ${SIG_AS * SIG_AS} \cdot ${tex(TAU_LATE)} = ${tex(shiftLate)}\) cents, so \(q = ${tex(HSPREAD)}/${tex(shiftLate)} = ${tex(askLate)}\) lots. In the model only the price risk until the end counts, and with little time left it is small.`) },
        { q: L(T`Bei \(q = ${tex(askAtMid)}\) kommen Fills mit Intensität \(A e^{-\kappa\delta}\), \(\kappa = ${tex(KAPPA)}\) pro Cent, wobei δ der Abstand zum Mittelkurs ist. Wie viel öfter wird dein Ask gefüllt als dein Bid?`, T`At \(q = ${tex(askAtMid)}\) fills arrive with intensity \(A e^{-\kappa\delta}\), \(\kappa = ${tex(KAPPA)}\) per cent, where δ is the distance from the mid-price. How many times as often is your ask filled as your bid?`),
          a: L(T`Der Ask liegt bei \(\delta = 0\), der Bid \(2h = ${tex(2 * HSPREAD)}\) Cent darunter: \(e^{${tex(KAPPA)} \cdot ${tex(2 * HSPREAD)}} = e^{${tex(KAPPA * 2 * HSPREAD)}} ${is(fillRatio, 2)}\)-mal so oft. So baut das Modell Inventar ab.`,
            T`The ask is at \(\delta = 0\), the bid \(2h = ${tex(2 * HSPREAD)}\) cents below the mid: \(e^{${tex(KAPPA)} \cdot ${tex(2 * HSPREAD)}} = e^{${tex(KAPPA * 2 * HSPREAD)}} ${is(fillRatio, 2)}\) times as often. That is how the model sheds inventory.`) },
        { q: L(T`Jeder Fill kostet dich eine Gebühr von ${num(FEE)} Cent. Welcher Abstand δ maximiert den erwarteten Gewinn pro Zeit \((\delta - ${tex(FEE)})\,A e^{-${tex(KAPPA)}\delta}\)?`, T`Each fill costs you a fee of ${num(FEE)} cents. Which distance δ maximises the expected profit per unit of time \((\delta - ${tex(FEE)})\,A e^{-${tex(KAPPA)}\delta}\)?`),
          a: L(T`Ableitung null setzen: \(A e^{-\kappa\delta}\big(1 - \kappa(\delta - ${tex(FEE)})\big) = 0\), also \(\delta = ${tex(FEE)} + 1/\kappa = ${tex(feeDistance)}\) Cent. Ohne Gebühr wäre es \(1/\kappa = ${tex(1 / KAPPA)}\); die Gebühr schiebt die Quote genau um ihren Betrag nach außen.`,
            T`Set the derivative to zero: \(A e^{-\kappa\delta}\big(1 - \kappa(\delta - ${tex(FEE)})\big) = 0\), so \(\delta = ${tex(FEE)} + 1/\kappa = ${tex(feeDistance)}\) cents. Without the fee it would be \(1/\kappa = ${tex(1 / KAPPA)}\); the fee pushes the quote out by exactly its amount.`) }
      ]
    },
    {
      id: 'sp8-i3',
      title: L('Ein zu grobes Euler-Gitter', 'An Euler grid that is too coarse'),
      difficulty: 3,
      tags: ['variance', 'calculus'],
      prompt: L(T`<p>Du simulierst einen Ornstein-Uhlenbeck-Prozess \(dX_t = -\theta X_t\,dt + \sigma\,dW_t\) mit \(\theta = ${tex(TH)}\) pro Minute und \(\sigma = ${SG}\), und zwar mit Euler-Maruyama und der Schrittweite \(\Delta t = ${DT}\) Minute: \(X_{k+1} = X_k - \theta X_k\,\Delta t + \sigma\sqrt{\Delta t}\,Z_k\) mit unabhängigen \(Z_k \sim N(0, 1)\). Bei welcher Standardabweichung pendeln sich die simulierten Werte auf lange Sicht ein? (Der echte Prozess pendelt sich bei \(\sigma/\sqrt{2\theta} = ${tex(exactSd)}\) ein.)</p>`,
        T`<p>You simulate an Ornstein–Uhlenbeck process \(dX_t = -\theta X_t\,dt + \sigma\,dW_t\) with \(\theta = ${tex(TH)}\) per minute and \(\sigma = ${SG}\), using Euler–Maruyama with the step \(\Delta t = ${DT}\) minute: \(X_{k+1} = X_k - \theta X_k\,\Delta t + \sigma\sqrt{\Delta t}\,Z_k\) with independent \(Z_k \sim N(0, 1)\). At what standard deviation do the simulated values settle in the long run? (The exact process settles at \(\sigma/\sqrt{2\theta} = ${tex(exactSd)}\).)</p>`),
      answer: eulerAns,
      percentHint: false,
      answerText: m(T`\sqrt{4/3} ` + is(eulerAns, 3)),
      mistakes: [
        { value: exactSd, message: L('Das ist die Langzeit-Streuung des echten Prozesses. Das grobe Gitter verändert sie.', 'That is the long-run spread of the exact process. The coarse grid changes it.') },
        { value: eulerVar, message: L('Das ist die Varianz. Gefragt ist die Standardabweichung.', 'That is the variance. The question asks for the standard deviation.') },
        { value: eulerNoSquare, message: L(T`Im Gleichgewicht gilt \(v = a^2 v + b^2\): Der Faktor a geht quadriert in die Varianz ein.`, T`In equilibrium \(v = a^2 v + b^2\): the factor a enters the variance squared.`) }
      ],
      hints: [
        L(T`Schreib einen Schritt als \(X_{k+1} = a\,X_k + b\,Z_k\) mit Zahlen a und b.`, T`Write one step as \(X_{k+1} = a\,X_k + b\,Z_k\) with numbers a and b.`),
        L(T`Auf lange Sicht ändert sich die Varianz von Schritt zu Schritt nicht mehr: \(\operatorname{Var}(X_{k+1}) = \operatorname{Var}(X_k) = v\).`, T`In the long run the variance no longer changes from step to step: \(\operatorname{Var}(X_{k+1}) = \operatorname{Var}(X_k) = v\).`),
        L(T`\(X_k\) und \(Z_k\) sind unabhängig, also addieren sich die Varianzen von \(aX_k\) und \(bZ_k\).`, T`\(X_k\) and \(Z_k\) are independent, so the variances of \(aX_k\) and \(bZ_k\) add up.`)
      ],
      steps: [
        L(T`\(a = 1 - \theta\Delta t = ${tex(aCoef)}\) und \(b = \sigma\sqrt{\Delta t} = ${tex(bCoef)}\).`, T`\(a = 1 - \theta\Delta t = ${tex(aCoef)}\) and \(b = \sigma\sqrt{\Delta t} = ${tex(bCoef)}\).`),
        L(T`Gleichgewicht: \(v = a^2 v + b^2\), also \(v = \tfrac{b^2}{1 - a^2} = \tfrac{1}{${tex(1 - aCoef * aCoef)}} = \tfrac43\).`, T`Equilibrium: \(v = a^2 v + b^2\), so \(v = \tfrac{b^2}{1 - a^2} = \tfrac{1}{${tex(1 - aCoef * aCoef)}} = \tfrac43\).`),
        L(T`Standardabweichung \(\sqrt{4/3} ${is(eulerAns, 3)}\): ${pct(eulerAns / exactSd - 1, 1)} zu breit – ein Diskretisierungsfehler.`, T`Standard deviation \(\sqrt{4/3} ${is(eulerAns, 3)}\): ${pct(eulerAns / exactSd - 1, 1)} too wide – a discretisation error.`)
      ],
      solution: L(T`<p>Ein Euler-Schritt ist</p>\[\begin{aligned}X_{k+1} &= (1 - \theta\Delta t)\,X_k + \sigma\sqrt{\Delta t}\,Z_k \\ &= a\,X_k + b\,Z_k\end{aligned}\]<p>mit \(a = 1 - ${tex(TH)} \cdot ${DT} = ${tex(aCoef)}\) und \(b = ${tex(bCoef)}\). Weil \(Z_k\) unabhängig von \(X_k\) ist, gilt \(\operatorname{Var}(X_{k+1}) = a^2\operatorname{Var}(X_k) + b^2\). Auf lange Sicht ist die Varianz ein Fixpunkt v dieser Gleichung:</p>\[\begin{aligned}v &= a^2 v + b^2 \\ \Rightarrow\; v &= \frac{b^2}{1 - a^2} = \frac{1}{1 - ${tex(aCoef * aCoef)}} = \frac43, \\ \sqrt v &${is(eulerAns, 3)}.\end{aligned}\]<p>Die Simulation streut also ${pct(eulerAns / exactSd - 1, 1)} breiter als der echte Prozess. Das ist ein Diskretisierungsfehler, kein Modellfehler: Mit feinerem Gitter verschwindet er. Allgemein ist \(v = \tfrac{\sigma^2\Delta t}{1 - (1 - \theta\Delta t)^2} = \tfrac{\sigma^2}{2\theta - \theta^2\Delta t}\), und für \(\Delta t \to 0\) kommt genau \(\sigma^2/(2\theta)\) heraus – die Kontrolle, dass die Formel stimmt.</p>`,
        T`<p>One Euler step is</p>\[\begin{aligned}X_{k+1} &= (1 - \theta\Delta t)\,X_k + \sigma\sqrt{\Delta t}\,Z_k \\ &= a\,X_k + b\,Z_k\end{aligned}\]<p>with \(a = 1 - ${tex(TH)} \cdot ${DT} = ${tex(aCoef)}\) and \(b = ${tex(bCoef)}\). Since \(Z_k\) is independent of \(X_k\), \(\operatorname{Var}(X_{k+1}) = a^2\operatorname{Var}(X_k) + b^2\). In the long run the variance is a fixed point v of this equation:</p>\[\begin{aligned}v &= a^2 v + b^2 \\ \Rightarrow\; v &= \frac{b^2}{1 - a^2} = \frac{1}{1 - ${tex(aCoef * aCoef)}} = \frac43, \\ \sqrt v &${is(eulerAns, 3)}.\end{aligned}\]<p>So the simulation spreads ${pct(eulerAns / exactSd - 1, 1)} wider than the exact process. That is a discretisation error, not a model error: it disappears with a finer grid. In general \(v = \tfrac{\sigma^2\Delta t}{1 - (1 - \theta\Delta t)^2} = \tfrac{\sigma^2}{2\theta - \theta^2\Delta t}\), and for \(\Delta t \to 0\) exactly \(\sigma^2/(2\theta)\) comes out – the check that the formula is right.</p>`),
      followUps: [
        { q: L(T`Und mit \(\Delta t = ${tex(DT_FINE)}\) Minuten?`, T`And with \(\Delta t = ${tex(DT_FINE)}\) minutes?`),
          a: L(T`\(a = ${tex(1 - TH * DT_FINE)}\), \(b^2 = ${tex(DT_FINE)}\): \(v = \tfrac{${tex(DT_FINE)}}{1 - ${tex(Math.pow(1 - TH * DT_FINE, 2))}}\), Standardabweichung \(${is(eulerFine, 4)}\) – nur noch gut 1 % zu breit.`,
            T`\(a = ${tex(1 - TH * DT_FINE)}\), \(b^2 = ${tex(DT_FINE)}\): \(v = \tfrac{${tex(DT_FINE)}}{1 - ${tex(Math.pow(1 - TH * DT_FINE, 2))}}\), standard deviation \(${is(eulerFine, 4)}\) – only a little over 1% too wide.`) },
        { q: L('Ab welcher Schrittweite bricht die Simulation ganz zusammen?', 'From which step size on does the simulation break down completely?'),
          a: L(T`Ein Gleichgewicht gibt es nur für \(|a| = |1 - \theta\Delta t| \lt 1\), also \(\Delta t \lt 2/\theta = ${tex(dtBreak)}\) Minuten. Bei \(\Delta t = ${tex(dtBreak)}\) ist \(a = -1\): Die Werte springen hin und her, und die Varianz wächst jeden Schritt um \(b^2\); darüber explodiert sie. Der echte Prozess hat diese Grenze nicht.`,
            T`An equilibrium exists only for \(|a| = |1 - \theta\Delta t| \lt 1\), that is \(\Delta t \lt 2/\theta = ${tex(dtBreak)}\) minutes. At \(\Delta t = ${tex(dtBreak)}\), \(a = -1\): the values jump back and forth, and the variance grows by \(b^2\) each step; beyond that it explodes. The exact process has no such limit.`) }
      ]
    }
  ]);
})(window.SL = window.SL || {});
