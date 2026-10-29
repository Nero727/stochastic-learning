# Syllabus: three areas, eight levels each

Each level lists what it **assumes** (earlier levels it may build on), what it
**introduces**, and its lessons with id, title and content. The order of study
follows the eight-week plan in `00_Math_Fundamentals/README.md`: Werkzeuge 1–6
(week 1), Wahrscheinlichkeit 1–3 (week 2), 4–6 (week 3), 7–8 (week 4),
Prozesse 1–3 (week 5), Werkzeuge 7–8 and Prozesse 4–5 (week 6), Prozesse 6
(week 7), Prozesse 7–8 (week 8). Lesson titles are given in German / English.

Notation used across the course: \(P(A)\), \(A \cap B\), \(A \cup B\), \(\bar A\)
for the complement, \(P(A \mid B)\), \(E[X]\), \(\operatorname{Var}(X)\), \(\lambda\)
for rates, \(N(t)\) for counting processes, row vectors for distributions with
\(p_{n+1} = p_n P\), \(W_t\) for Brownian motion.

---

## Area 1: Mathematische Werkzeuge / Mathematical Toolkit (prefix `wz`, files `werkzeuge-<n>.js`)

A refresher for school and first-semester mathematics, always with a view to
probability. Learners who know the material can skip a level with its test.

### Level 1 – Funktionen und Exponentialfunktion / Functions and the exponential (week 1)
Assumes: arithmetic, powers with integer exponents. Introduces: functions,
\(f(x)\) notation, graphs, growth by a fixed factor, \(a^x\), \(e\), \(e^{-\lambda t}\).

1. `wz1-funktionen` Funktionen als Maschinen / Functions as machines – input → output, tables, \(f(x)\) notation, reading values off a graph; a machine widget with a slider for x.
2. `wz1-wachstum` Wachstum mit festem Faktor / Growth by a fixed factor – doubling and halving, \(a^x\), linear vs. exponential growth, "how many doublings until …".
3. `wz1-e` Die Zahl e / The number e – compounding \((1+1/n)^n \to e \approx 2.718\) with a slider for n; \(e^x\).
4. `wz1-zerfall` Exponentieller Zerfall / Exponential decay – \(e^{-\lambda t}\), the role of \(\lambda\), reading decay curves; bridge: the chance that no order arrives in time t is \(e^{-\lambda t}\).
5. `wz1-vergleich` Exponentialfunktionen vergleichen / Comparing exponentials – rules \(a^{x+y}=a^x a^y\), \((a^x)^y = a^{xy}\), \(e^a e^b = e^{a+b}\); which grows faster; exponentials vs. powers.

### Level 2 – Logarithmen / Logarithms (week 1)
Assumes: Werkzeuge 1. Introduces: \(\log_a\), rules, \(\ln\), solving exponential equations, half-lives.

1. `wz2-umkehrung` Der Logarithmus als Umkehrung / The logarithm as an inverse – "how often must I multiply?", \(\log_2\), \(\log_{10}\).
2. `wz2-regeln` Rechenregeln / Rules of logarithms – \(\log(ab)\), \(\log(a^k)\), \(\log(1/a)\).
3. `wz2-ln` Der natürliche Logarithmus / The natural logarithm – \(\ln e = 1\), \(\ln 1 = 0\), negative logs of numbers below 1; entering `ln(…)` in answers.
4. `wz2-gleichungen` Gleichungen mit e lösen / Solving equations with e – \(e^{-\lambda t} = p \Rightarrow t = -\ln p/\lambda\), \(2^x = 100\).
5. `wz2-halbwertszeit` Halbwertszeiten / Half-lives – \(t_{1/2} = \ln 2/\lambda\), doubling times, rule of 70; bridge: median waiting time for an order.

### Level 3 – Summen und Reihen / Sums and series (week 1)
Assumes: Werkzeuge 1–2. Introduces: \(\sum\) notation, arithmetic and geometric sums, infinite geometric series, the series for \(e^x\).

1. `wz3-summenzeichen` Das Summenzeichen lesen / Reading the summation sign – index, bounds, evaluating small sums, writing sums in \(\sum\) form.
2. `wz3-arithmetisch` Arithmetische Summen / Arithmetic sums – \(1+\dots+n = n(n+1)/2\) (Gauss), averages.
3. `wz3-geometrisch` Geometrische Summen / Geometric sums – \(1+q+\dots+q^{n-1} = (1-q^n)/(1-q)\).
4. `wz3-unendlich` Die unendliche geometrische Reihe / The infinite geometric series – \(\sum q^k = 1/(1-q)\) for \(|q|<1\); partial sums widget.
5. `wz3-exp-reihe` Die Reihe für e^x / The series for e^x – \(e^x = \sum x^k/k!\), partial sums converge; preview: Poisson probabilities sum to 1.

### Level 4 – Ableitungen / Derivatives (week 1)
Assumes: Werkzeuge 1–3. Introduces: slope, derivative, rules, derivatives of \(e^x\) and \(\ln x\), chain rule, extrema.

1. `wz4-steigung` Änderungsrate und Steigung / Rate of change and slope – secant vs. tangent; zoom widget.
2. `wz4-regeln` Ableitungsregeln / Rules of differentiation – power rule, sums, constant factors.
3. `wz4-exp-ln` Ableitung von e^x und ln x / Derivatives of e^x and ln x – \((e^{-\lambda t})' = -\lambda e^{-\lambda t}\).
4. `wz4-kettenregel` Die Kettenregel / The chain rule – \(e^{kx}\), \((g(x))^n\), \(\ln(g(x))\).
5. `wz4-extrema` Maxima und Minima finden / Finding maxima and minima – \(f'(x)=0\); maximise \(p(1-p)\); preview of maximum likelihood: \(\lambda^n e^{-\lambda T}\) is largest at \(\lambda = n/T\).

### Level 5 – Integrale / Integrals (week 1)
Assumes: Werkzeuge 1–4. Introduces: area under a curve, antiderivatives, the fundamental theorem, densities, improper integrals.

1. `wz5-flaeche` Fläche unter einer Kurve / Area under a curve – rectangles (Riemann sums) widget.
2. `wz5-stammfunktion` Stammfunktionen / Antiderivatives – reversing differentiation, \(\int_a^b f = F(b)-F(a)\).
3. `wz5-exp-integral` Das Integral von e^{-λt} / The integral of e^{-λt} – \(\int_0^t \lambda e^{-\lambda s}\,ds = 1 - e^{-\lambda t}\).
4. `wz5-dichten` Dichten integrieren zu eins / Densities integrate to one – find the constant c, probabilities as areas.
5. `wz5-uneigentlich` Uneigentliche Integrale / Improper integrals – \(\int_0^\infty \lambda e^{-\lambda t}\,dt = 1\) via \(e^{-\lambda T} \to 0\); mean of the exponential \(1/\lambda\) as a given result checked numerically.

### Level 6 – Kombinatorik / Combinatorics (week 1)
Assumes: arithmetic. Introduces: multiplication principle, permutations, \(n!\), combinations, \(\binom{n}{k}\), drawing with/without replacement, Pascal's triangle.

1. `wz6-multiplikation` Das Multiplikationsprinzip / The multiplication principle – outfits, codes, tree diagrams.
2. `wz6-permutationen` Permutationen / Permutations – arrangements, \(n!\).
3. `wz6-kombinationen` Kombinationen und Binomialkoeffizient / Combinations and the binomial coefficient – committees, lottery.
4. `wz6-ziehen` Ziehen mit und ohne Zurücklegen / Drawing with and without replacement – ordered vs. unordered, the four counting cases.
5. `wz6-pascal` Das Pascalsche Dreieck / Pascal's triangle – recursion, coin sequences with k heads, preview of the binomial distribution.

### Level 7 – Vektoren und Matrizen / Vectors and matrices (week 6)
Assumes: arithmetic. Introduces: vectors, probability vectors, matrix–vector and matrix–matrix products, stochastic matrices, linear systems.

1. `wz7-vektoren` Vektoren als Listen / Vectors as lists – components, probability vectors (non-negative, sum 1).
2. `wz7-matrix-vektor` Matrix mal Vektor / Matrix times vector – row vector times matrix \(pP\) (the Markov convention), column view as an aside.
3. `wz7-matrix-matrix` Matrix mal Matrix / Matrix times matrix – the product, \(P^2\), order matters.
4. `wz7-stochastisch` Stochastische Matrizen / Stochastic matrices – rows sum to 1, checking validity, reading an entry as a probability.
5. `wz7-lgs` Lineare Gleichungssysteme / Systems of linear equations – 2×2 and 3×3 by substitution; preview: \(\pi = \pi P\) with \(\sum \pi_i = 1\).

### Level 8 – Matrizen in Aktion / Matrices in action (week 6)
Assumes: Werkzeuge 7. Introduces: matrix powers, fixed vectors, eigenvalues intuitively, computing stationary vectors.

1. `wz8-potenzen` Matrixpotenzen / Matrix powers – iterate \(p, pP, pP^2, \dots\) with a widget.
2. `wz8-fixvektoren` Fixvektoren / Fixed vectors – a distribution that no longer changes, \(\pi P = \pi\).
3. `wz8-eigenwerte` Eigenwerte anschaulich / Eigenvalues, intuitively – vectors that are only scaled; 2×2 examples; eigenvalue 1 of stochastic matrices.
4. `wz8-fix-berechnen` Fixvektoren berechnen / Computing fixed vectors – 2- and 3-state examples via a linear system.
5. `wz8-ausblick` Ausblick: Markov-Ketten / Outlook: Markov chains – a thin/normal/deep order-book model; how fast the iteration converges.

---

## Area 2: Wahrscheinlichkeit / Probability (prefix `w`, files `wahrscheinlichkeit-<n>.js`)

### Level 1 – Zufall und Ereignisse / Chance and events (week 2) — DONE
`w1-zufall`, `w1-ereignisse`, `w1-gegenereignis`, `w1-und-oder`, `w1-orderbuch`.
Introduced: probability as long-run frequency, sample space Ω, events as sets,
the Laplace rule, the 6×6 dice grid, the complement \(\bar A\), \(A\cap B\),
\(A\cup B\), the addition rule, disjoint events, a 2×2 table of 200 orders
(buy/sell × small/large: 70/30/80/20). Its last card previews conditional
probability ("the order is large – rather a buy?").

### Level 2 – Bedingte Wahrscheinlichkeit und Unabhängigkeit / Conditional probability and independence (week 2)
Assumes: Wahrscheinlichkeit 1. Introduces: \(P(A\mid B)\), multiplication rule, independence, multi-stage experiments.

1. `w2-einschraenken` Den Ergebnisraum einschränken / Narrowing the sample space – count within the condition on the dice grid and in the order table (pick up the level-1 teaser).
2. `w2-formel` Die Formel für P(A|B) / The formula for P(A|B) – \(P(A\mid B) = P(A\cap B)/P(B)\), multiplication rule.
3. `w2-umkehren` P(A|B) ist nicht P(B|A) / P(A|B) is not P(B|A) – reversing conditions, e.g. P(large | buy) vs. P(buy | large); the prosecutor's fallacy.
4. `w2-unabhaengig` Unabhängige Ereignisse / Independent events – \(P(A\cap B) = P(A)P(B) \Leftrightarrow P(A\mid B) = P(A)\); disjoint ≠ independent.
5. `w2-mehrstufig` Mehrstufige Experimente / Multi-stage experiments – drawing without replacement, chains of conditional probabilities.

### Level 3 – Bayes und Baumdiagramme / Bayes and tree diagrams (week 2)
Assumes: Wahrscheinlichkeit 2. Introduces: tree diagrams, the law of total probability, Bayes' rule, base rates.

1. `w3-baum` Baumdiagramme / Tree diagrams – multiply along paths, add across paths.
2. `w3-total` Die totale Wahrscheinlichkeit / The law of total probability.
3. `w3-bayes` Die Bayes-Regel / Bayes' rule – also with natural frequencies (out of 1000).
4. `w3-alarme` Seltene Ereignisse und falsche Alarme / Rare events and false alarms – base-rate neglect, test or alert examples.
5. `w3-informiert` Informierte Händler erkennen / Spotting informed traders – share of informed traders, \(P(\text{informed} \mid \text{buy})\), adverse selection and why market makers widen spreads (Glosten–Milgrom intuition).

### Level 4 – Zufallsvariablen und Erwartungswert / Random variables and expectation (week 3)
Assumes: Wahrscheinlichkeit 1–3, Werkzeuge 3. Introduces: random variables, distributions, \(E[X]\), linearity.

1. `w4-zufallsvariable` Zufallsvariablen / Random variables – a number attached to each outcome (sum of dice, profit), notation \(\{X = k\}\).
2. `w4-verteilung` Verteilungen als Tabellen und Bilder / Distributions as tables and pictures – pmf, bar charts, probabilities sum to 1.
3. `w4-schwerpunkt` Der Erwartungswert als Schwerpunkt / Expectation as a centre of mass – balance point and long-run average, simulation.
4. `w4-linearitaet` Linearität des Erwartungswerts / Linearity of expectation – \(E[aX+b]\), \(E[X+Y]\) even for dependent X, Y; indicators (expected number of sixes).
5. `w4-typisch` Erwartet heißt nicht typisch / Expected does not mean typical – skewed distributions, rare large payoffs; a market maker's expected PnL vs. its risk.

### Level 5 – Varianz und diskrete Verteilungen / Variance and discrete distributions (week 3)
Assumes: Wahrscheinlichkeit 4, Werkzeuge 1, 3 and 6. Introduces: variance, standard deviation, Bernoulli, binomial, geometric and Poisson distributions. Six lessons.

1. `w5-streuung` Streuung messen / Measuring spread – same mean, different spread; deviations.
2. `w5-varianz` Varianz berechnen / Computing variance – \(E[(X-\mu)^2] = E[X^2]-\mu^2\), standard deviation, \(\operatorname{Var}(aX+b)\).
3. `w5-binomial` Bernoulli und Binomial / Bernoulli and binomial – \(\binom{n}{k}p^k(1-p)^{n-k}\), mean \(np\), variance \(np(1-p)\).
4. `w5-geometrisch` Die geometrische Verteilung / The geometric distribution – waiting for the first success, mean \(1/p\), discrete memorylessness.
5. `w5-poisson` Die Poisson-Verteilung / The Poisson distribution – limit of the binomial, mean = variance = λ, sums to 1 via the series for \(e^\lambda\).
6. `w5-welche` Welche Verteilung passt? / Which distribution fits? – fixed n → binomial, waiting for success → geometric, counts in time → Poisson.

### Level 6 – Stetige Verteilungen / Continuous distributions (week 3)
Assumes: Wahrscheinlichkeit 5, Werkzeuge 4–5. Introduces: densities, CDFs, uniform, exponential and normal distributions, simulation by inversion. Six lessons.

1. `w6-dichte` Dichten statt Wahrscheinlichkeiten / Densities instead of probabilities – histogram bins shrinking to a density, \(P(X = x) = 0\), probability as area.
2. `w6-verteilungsfunktion` Die Verteilungsfunktion / The distribution function – \(F(x) = P(X\le x)\), \(P(a<X\le b) = F(b)-F(a)\).
3. `w6-gleich` Die Gleichverteilung / The uniform distribution – mean \((a+b)/2\), random numbers.
4. `w6-exponential` Die Exponentialverteilung / The exponential distribution – density \(\lambda e^{-\lambda x}\), mean \(1/\lambda\), memorylessness, waiting times.
5. `w6-normal` Die Normalverteilung / The normal distribution – bell curve, 68–95–99.7 rule, standardising with z.
6. `w6-simulieren` Simulieren mit Zufallszahlen / Simulating with random numbers – inversion \(-\ln U/\lambda\) and why it works.

### Level 7 – Mehrere Zufallsvariablen / Several random variables (week 4)
Assumes: Wahrscheinlichkeit 4–6. Introduces: joint and marginal distributions, independence of random variables, covariance, correlation, conditional expectation, sums. Six lessons.

1. `w7-gemeinsam` Gemeinsame Verteilungen / Joint distributions – tables of \(P(X=x, Y=y)\).
2. `w7-rand` Randverteilungen / Marginal distributions – row and column sums.
3. `w7-unabhaengig` Unabhängige Zufallsvariablen / Independent random variables – the product rule for every cell.
4. `w7-kovarianz` Kovarianz und Korrelation / Covariance and correlation – sign and strength; uncorrelated ≠ independent; correlation ≠ causation.
5. `w7-bedingt` Der bedingte Erwartungswert / Conditional expectation – \(E[X\mid Y=y]\) from a table, the law of total expectation.
6. `w7-summen` Summen von Zufallsvariablen / Sums of random variables – expectations add, variances add if independent, the \(\sqrt n\) scaling.

### Level 8 – Grenzwertsätze und Bootstrap / Limit theorems and the bootstrap (week 4)
Assumes: Wahrscheinlichkeit 4–7. Introduces: law of large numbers, central limit theorem, confidence intervals, bootstrap, dependence and selection bias.

1. `w8-lln` Das Gesetz der großen Zahlen / The law of large numbers – running means, proportions vs. counts.
2. `w8-zgs` Der zentrale Grenzwertsatz / The central limit theorem – sums and means become normal; simulation.
3. `w8-konfidenz` Konfidenzintervalle / Confidence intervals – \(\bar x \pm 1.96\, s/\sqrt n\) and what 95 % coverage means.
4. `w8-bootstrap` Der Bootstrap / The bootstrap – resampling, percentile intervals; widget.
5. `w8-abhaengigkeit` Abhängigkeit und Selektionsverzerrung / Dependence and selection bias – correlated observations, effective sample size, survivorship and selection bias.

---

## Area 3: Stochastische Prozesse / Stochastic processes (prefix `sp`, files `prozesse-<n>.js`)

Levels 1–3 already contain the five original Poisson lessons in a long
five-phase format. The new card lessons become the main path; the old lessons
stay as optional deep dives. Reuse the simulators in `SL.random`
(`poissonArrivals`, `hawkesArrivals`, …) and `SL.timeline` for arrivals.

### Level 1 – Poisson: Ankünfte zählen / Poisson: counting arrivals (week 5)
Assumes: Wahrscheinlichkeit 5, Werkzeuge 1–2. Introduces: counting processes, Poisson counts in windows, increments.

1. `sp1-zaehlprozess` Zählprozesse / Counting processes – arrivals on a timeline, the step function \(N(t)\), increments \(N(t)-N(s)\).
2. `sp1-fenster` Ankünfte in einem Fenster / Arrivals in a window – \(N(t) \sim \text{Poisson}(\lambda t)\), λ as a rate, units.
3. `sp1-mindestens` Mindestens eine Ankunft / At least one arrival – \(1 - e^{-\lambda t}\), "at most k".
4. `sp1-zuwaechse` Unabhängige Zuwächse / Independent increments – disjoint windows, \(P(N(1)=a, N(3)=a+b)\).
5. `sp1-grenzwert` Vom Münzwurf zum Poisson-Prozess / From coin tosses to the Poisson process – many tiny slots, binomial → Poisson, the definition.

### Level 2 – Poisson: Wartezeiten / Poisson: waiting times (week 5)
Assumes: Prozesse 1, Wahrscheinlichkeit 6. Introduces: exponential inter-arrival times, memorylessness, the inspection paradox, Erlang arrival times.

1. `sp2-erste` Die erste Ankunft / The first arrival – \(\{T_1 > t\} = \{N(t) = 0\}\), exponential distribution.
2. `sp2-abstaende` Abstände zwischen Ankünften / Gaps between arrivals – i.i.d. exponential gaps build the process (simulation).
3. `sp2-gedaechtnislos` Gedächtnislosigkeit / Memorylessness – "overdue" fills are a gambler's fallacy in this model.
4. `sp2-paradoxon` Das Wartezeit-Paradoxon / The inspection paradox – random observers wait \(1/\lambda\), not half a gap.
5. `sp2-erlang` Die n-te Ankunft / The n-th arrival – \(P(S_n \le t) = P(N(t)\ge n)\), \(E[S_n] = n/\lambda\).

### Level 3 – Poisson: Mischen, Schätzen, Prüfen / Poisson: merging, estimating, testing (week 5)
Assumes: Prozesse 2, Wahrscheinlichkeit 8. Introduces: superposition, thinning, rate estimation, model checks.

1. `sp3-mischen` Ströme überlagern / Merging streams – superposition, \(\lambda_1/(\lambda_1+\lambda_2)\) for "who comes first".
2. `sp3-ausduennen` Ausdünnen / Thinning – thinned streams are Poisson and independent; fill intensity \(A e^{-\kappa\delta}\).
3. `sp3-schaetzen` Die Rate schätzen / Estimating the rate – \(\hat\lambda = N/T\), standard error \(\sqrt N/T\), confidence interval, planning the observation time.
4. `sp3-pruefen` Ist es Poisson? / Is it Poisson? – index of dispersion, coefficient of variation, looking at the time course.
5. `sp3-gruende` Warum Orderflow selten Poisson ist / Why order flow is rarely Poisson – intraday patterns, clustering (Hawkes), state dependence, and what models do instead.

### Level 4 – Markov-Ketten: Übergänge / Markov chains: transitions (week 6)
Assumes: Werkzeuge 7, Wahrscheinlichkeit 2. Introduces: states, transition matrix, Markov property, n-step probabilities.

1. `sp4-zustaende` Zustände und Übergänge / States and transitions – state diagrams, the Markov property (only the present matters).
2. `sp4-matrix` Übergangsmatrizen / Transition matrices – entries \(P_{ij}\), rows sum to 1.
3. `sp4-schritte` Mehrere Schritte / Several steps – summing over paths, \((P^2)_{ij}\).
4. `sp4-verteilung` Die Verteilung nach n Schritten / The distribution after n steps – \(p_n = p_0 P^n\), simulation vs. calculation.
5. `sp4-orderbuch` Ein Orderbuch als Markov-Kette / An order book as a Markov chain – thin/normal/deep states, simulate and interpret.

### Level 5 – Markov-Ketten: Langzeitverhalten / Markov chains: long-run behaviour (week 6)
Assumes: Prozesse 4, Werkzeuge 8. Introduces: classes, irreducibility, absorption, recurrence/transience, stationary distribution, convergence.

1. `sp5-klassen` Kommunikationsklassen / Communication classes – who can reach whom, irreducible chains, absorbing states.
2. `sp5-rekurrenz` Rekurrenz und Transienz / Recurrence and transience – return probabilities in finite chains.
3. `sp5-stationaer` Die stationäre Verteilung / The stationary distribution – solve \(\pi P = \pi\) for 2 and 3 states.
4. `sp5-konvergenz` Konvergenz ins Gleichgewicht / Convergence to equilibrium – long-run fractions of time, periodicity as a caveat.
5. `sp5-zeitpunkt` Stationär heißt nicht „zu einem festen Zeitpunkt“ / Stationary does not mean "at a fixed time" – start-state effects, time to mix (the week-6 readiness question).

### Level 6 – Irrfahrten und Martingale / Random walks and martingales (week 7)
Assumes: Wahrscheinlichkeit 4 and 7. Introduces: simple random walk, information over time, martingales, stopping times, gambler's ruin.

1. `sp6-irrfahrt` Die einfache Irrfahrt / The simple random walk – paths, mean and variance after n steps, \(\sqrt n\).
2. `sp6-information` Information über die Zeit / Information over time – what is known at time n (filtration, intuitively).
3. `sp6-martingal` Faire Spiele: Martingale / Fair games: martingales – \(E[X_{n+1}\mid \text{information}] = X_n\); examples and non-examples (biased walk, \(S_n^2\), \(S_n^2 - n\)).
4. `sp6-stoppzeiten` Stoppzeiten / Stopping times – allowed and forbidden stopping rules; optional stopping intuition.
5. `sp6-ruin` Der Ruin des Spielers / Gambler's ruin – \(P(\text{reach } b \text{ before } -a) = a/(a+b)\), expected duration \(ab\); inventory limits as an analogy.

### Level 7 – Brownsche Bewegung / Brownian motion (week 8)
Assumes: Prozesse 6, Wahrscheinlichkeit 6 and 8. Introduces: Brownian motion as a limit, increments and scaling, quadratic variation, reflection principle, hitting times.

1. `sp7-grenzwert` Von der Irrfahrt zur Brownschen Bewegung / From random walk to Brownian motion – steps of size \(\sqrt{\Delta t}\), zooming in.
2. `sp7-zuwaechse` Zuwächse und Skalierung / Increments and scaling – \(W_t - W_s \sim N(0, t-s)\), independent increments, \(W_{ct} \sim \sqrt c\, W_t\).
3. `sp7-quadvar` Quadratische Variation / Quadratic variation – sums of squared increments approach t; total variation explodes.
4. `sp7-spiegelung` Das Spiegelungsprinzip / The reflection principle – \(P(\max_{s\le t} W_s \ge a) = 2P(W_t \ge a)\).
5. `sp7-treffzeiten` Treffzeiten / Hitting times – reaching a level before time t; stop-loss and limit analogies.

### Level 8 – SDEs und Simulation / SDEs and simulation (week 8)
Assumes: Prozesse 7, Werkzeuge 4. Introduces: drift and diffusion, Euler–Maruyama, discretisation vs. model error, Ornstein–Uhlenbeck, an outlook on Avellaneda–Stoikov.

1. `sp8-drift-diffusion` Drift und Diffusion / Drift and diffusion – \(dX_t = \mu\,dt + \sigma\,dW_t\) with sliders.
2. `sp8-euler` Euler–Maruyama / Euler–Maruyama – one step at a time, implementing the update rule.
3. `sp8-gitter` Feinere Gitter, gleiches Modell / Finer grid, same model – discretisation error vs. model error (the week-8 readiness question).
4. `sp8-ou` Ornstein–Uhlenbeck / Ornstein–Uhlenbeck – mean reversion with θ, μ, σ; half-life \(\ln 2/\theta\); inventory and fair-value analogies.
5. `sp8-avellaneda` Ausblick: Avellaneda–Stoikov / Outlook: Avellaneda–Stoikov – mid-price as Brownian motion, fill intensities \(A e^{-\kappa\delta}\), inventory skew and the reservation price \(r = s - q\gamma\sigma^2(T-t)\) as an outlook.
