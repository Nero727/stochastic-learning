/* Curriculum from 00_Math_Fundamentals/README.md (weeks 1–8), its extension (weeks 9–12) and the registry of the original five-phase lessons. */
(function (SL) {
  'use strict';

  const L = SL.L;
  const PDF_DIR = '../00_Math_Fundamentals/';

  SL.pdfs = {
    etheridgeProb: { file: '01_Etheridge_Elementary_Probability.pdf', title: 'Etheridge – Elementary Probability' },
    grinstead: { file: '02_Grinstead_Snell_Introduction_to_Probability.pdf', title: 'Grinstead & Snell – Introduction to Probability' },
    poissonI: { file: '03_MIT_6.041SC_Poisson_Process_I.pdf', title: 'MIT 6.041SC – Poisson Process I' },
    poissonII: { file: '04_MIT_6.041SC_Poisson_Process_II.pdf', title: 'MIT 6.041SC – Poisson Process II' },
    markovI: { file: '05_MIT_6.041SC_Markov_Chains_I.pdf', title: 'MIT 6.041SC – Markov Chains I' },
    markovII: { file: '06_MIT_6.041SC_Markov_Chains_II.pdf', title: 'MIT 6.041SC – Markov Chains II' },
    markovIII: { file: '07_MIT_6.041SC_Markov_Chains_III.pdf', title: 'MIT 6.041SC – Markov Chains III' },
    brownian: { file: '08_Etheridge_Brownian_Motion.pdf', title: 'Etheridge – Brownian Motion' },
    ito: { file: '09_Etheridge_Martingales_and_Ito.pdf', title: 'Etheridge – Martingales and Itô' },
    sheets: { file: '10_Etheridge_Problem_Sheets.pdf', title: 'Etheridge – Problem Sheets' }
  };

  SL.pdfHref = (key) => PDF_DIR + SL.pdfs[key].file;

  SL.links = {
    stat110: { href: 'https://stat110.hsites.harvard.edu/', title: 'Harvard Stat 110' },
    mit6041: { href: 'https://ocw.mit.edu/courses/6-041sc-probabilistic-systems-analysis-and-applied-probability-fall-2013/', title: L('MIT 6.041SC (Kursseite)', 'MIT 6.041SC (course page)') }
  };

  SL.phases = [
    {
      id: 'predict',
      label: L('Vorhersagen', 'Predict'),
      lead: L('Lege dich fest, bevor du simulierst. Falsche Vorhersagen sind ausdrücklich erwünscht – sie zeigen, wo deine Intuition nachjustiert werden muss.',
        'Commit to an answer before you simulate. Wrong predictions are welcome – they show where your intuition needs adjusting.')
    },
    {
      id: 'experiment',
      label: L('Experimentieren', 'Experiment'),
      lead: L('Verändere die Parameter und beobachte, was passiert. Vergleiche das Ergebnis mit deiner Vorhersage.',
        'Change the parameters and watch what happens. Compare the result with your prediction.')
    },
    {
      id: 'explain',
      label: L('Erklären', 'Explain'),
      lead: L('Formuliere zuerst selbst, was du gesehen hast – ohne nachzuschlagen. Vergleiche danach mit der Erklärung.',
        'First put into your own words what you saw – without looking anything up. Then compare with the explanation.')
    },
    {
      id: 'calculate',
      label: L('Berechnen', 'Calculate'),
      lead: L('Rechne von Hand. Gib Ergebnisse auf mindestens drei signifikante Stellen an – oder direkt als Ausdruck wie <code>1-exp(-2)</code>. Auch <code>4,3 %</code> wird verstanden.',
        'Work by hand. Give results to at least three significant digits – or directly as an expression such as <code>1-exp(-2)</code>. <code>4.3%</code> is understood as well.')
    },
    {
      id: 'apply',
      label: L('Anwenden', 'Apply'),
      lead: L('Wende das Gelernte ohne Anleitung auf eine Market-Making-Situation an und prüfe die Modellannahmen.',
        'Apply what you learned to a market-making situation without guidance, and check the model assumptions.')
    }
  ];

  SL.workingStandard = [
    { id: 'random', q: L('Was ist zufällig?', 'What is random?') },
    { id: 'info', q: L('Welche Information ist zum Entscheidungszeitpunkt verfügbar?', 'What information is available at the time of the decision?') },
    { id: 'assumptions', q: L('Welche Annahmen machen die Rechnung gültig?', 'Which assumptions make the calculation valid?') },
    { id: 'falsify', q: L('Welche Beobachtung würde zeigen, dass das Modell unzureichend ist?', 'What observation would show that the model is inadequate?') }
  ];

  SL.checkpoint = [
    { id: 'bayes', text: L('Eine bedingte Wahrscheinlichkeit mit der Bayes-Regel berechnen.', "Calculate a conditional probability using Bayes' rule.") },
    { id: 'moments', text: L('Erwartungswert und Varianz einer einfachen Zufallsvariable berechnen.', 'Compute the expectation and variance of a simple random variable.') },
    { id: 'poisson-exp', text: L('Den Zusammenhang zwischen homogenem Poisson-Prozess und u.i.v. exponentialverteilten Zwischenankunftszeiten erklären.', 'Explain the relationship between a homogeneous Poisson process and i.i.d. exponential inter-arrival times.') },
    { id: 'markov-step', text: L('Einen Wahrscheinlichkeitsvektor mit einer Übergangsmatrix multiplizieren.', 'Multiply a probability vector by a transition matrix.') },
    { id: 'random-walk', text: L('Eine Irrfahrt simulieren und ihre Ergebnisse zusammenfassen.', 'Simulate a random walk and summarise its outcomes.') },
    { id: 'read-sim', text: L('Eine kurze Python-Simulation lesen und Zustände, Parameter, Zufallseingaben und berichtete Statistik benennen.', 'Read a short Python simulation and identify its states, parameters, random inputs and reported statistic.') }
  ];

  SL.weeks = [
    {
      week: 1,
      title: L('Algebra, Analysis und Kombinatorik auffrischen', 'Algebra, calculus and counting refresh'),
      topics: L('Funktionen, Logarithmen, Exponentialfunktion, Summen, Ableitungen, einfache Integrale, Permutationen und Kombinationen.',
        'Functions, logarithms, exponentials, sums, derivatives, simple integrals, permutations and combinations.'),
      ready: L(String.raw`Du kannst erklären, warum eine Wahrscheinlichkeitsdichte zu eins integrieren muss, und \(e^{-\lambda t}\) ableiten.`,
        String.raw`You can explain why a probability density must integrate to one and can differentiate \(e^{-\lambda t}\).`),
      sources: [],
      links: ['stat110']
    },
    {
      week: 2,
      title: L('Wahrscheinlichkeitsregeln und Bedingen', 'Probability rules and conditioning'),
      topics: L('Ereignisse, Unabhängigkeit, bedingte Wahrscheinlichkeit, Satz von der totalen Wahrscheinlichkeit, Bayes-Regel.',
        "Events, independence, conditional probability, the law of total probability, Bayes' rule."),
      ready: L(String.raw`Du kannst \(P(A\mid B)\) von \(P(B\mid A)\) unterscheiden und erklären, warum für unabhängige Ereignisse \(P(A\mid B)=P(A)\) gilt, falls \(P(B)>0\).`,
        String.raw`You can distinguish \(P(A\mid B)\) from \(P(B\mid A)\) and explain why independent events satisfy \(P(A\mid B)=P(A)\) when \(P(B)>0\).`),
      sources: ['etheridgeProb', 'grinstead'],
      links: ['stat110']
    },
    {
      week: 3,
      title: L('Zufallsvariablen und Erwartungswert', 'Random variables and expectation'),
      topics: L('Zähl- und Dichtefunktionen, Verteilungsfunktion, Erwartungswert, Varianz, Kovarianz; Bernoulli-, Binomial-, geometrische, Poisson-, Exponential- und Normalverteilung.',
        'Mass and density functions, distribution functions, expectation, variance, covariance; Bernoulli, binomial, geometric, Poisson, exponential and normal distributions.'),
      ready: L('Du kannst für Anzahlen, Wartezeiten und verrauschte Messwerte eine plausible Verteilung wählen – und begründen.',
        'You can choose a plausible distribution for counts, waiting times and noisy measurements – and say why.'),
      sources: ['etheridgeProb', 'grinstead'],
      links: ['stat110']
    },
    {
      week: 4,
      title: L('Gemeinsame Verteilungen, bedingte Erwartung, Grenzwertsätze', 'Joint distributions, conditional expectation, limit theorems'),
      topics: L('Gemeinsame und Randverteilungen, bedingter Erwartungswert, Gesetz der großen Zahlen, zentraler Grenzwertsatz, Bootstrap.',
        'Joint and marginal distributions, conditional expectation, the law of large numbers, the central limit theorem, the bootstrap.'),
      ready: L('Du kannst erklären, warum mehr effektive Beobachtungen den Stichprobenfehler verringern – aber keine Selektionsverzerrung beseitigen, und warum Abhängigkeit modelliert werden muss.',
        'You can explain why more effective observations reduce sampling error – but do not remove selection bias, and why dependence must be modelled.'),
      sources: ['etheridgeProb', 'grinstead'],
      links: ['stat110']
    },
    {
      week: 5,
      title: L('Poisson-Prozesse und Wartezeiten', 'Poisson processes and waiting times'),
      topics: L('Zählprozesse, unabhängige und stationäre Zuwächse, Ankunftsraten, exponentielle Zwischenankunftszeiten, Überlagerung und Ausdünnung.',
        'Counting processes, independent and stationary increments, arrival rates, exponential inter-arrival times, superposition and thinning.'),
      ready: L('Du kannst zwischen Poisson-Zählmodell und exponentiellen Wartezeiten wechseln und mindestens zwei Gründe nennen, warum Order-Ankünfte nicht Poisson sein könnten.',
        'You can move between a Poisson count model and exponential waiting times and can name at least two reasons why order arrivals may not be Poisson.'),
      sources: ['poissonI', 'poissonII'],
      links: ['mit6041']
    },
    {
      week: 6,
      title: L('Markov-Ketten', 'Markov chains'),
      topics: L('Übergangsmatrizen, Markov-Eigenschaft, Kommunikationsklassen, Irreduzibilität, Rekurrenz und Transienz, invariante Verteilungen, Ergodizität.',
        'Transition matrices, the Markov property, communication classes, irreducibility, recurrence and transience, invariant distributions, ergodicity.'),
      ready: L('Du kannst den Unterschied zwischen der stationären Verteilung und der Verteilung der Kette zu einem festen Zeitpunkt erklären.',
        'You can explain the difference between a stationary distribution and the distribution of the chain at a particular time.'),
      sources: ['etheridgeProb', 'markovI', 'markovII', 'markovIII', 'grinstead'],
      links: ['mit6041']
    },
    {
      week: 7,
      title: L('Filtrationen, Irrfahrten und Martingale', 'Filtrations, random walks and martingales'),
      topics: L('Informationsmengen über die Zeit, adaptierte Prozesse, Irrfahrten, Stoppzeiten und die Martingal-Idee.',
        'Information over time, adapted processes, random walks, stopping times and the martingale idea.'),
      ready: L('Du kannst sagen, was „fair gegeben die aktuelle Information“ bedeutet, ohne ein Martingal mit einem konstanten oder risikolosen Prozess gleichzusetzen.',
        'You can say what “fair given current information” means without equating a martingale with a constant or riskless process.'),
      sources: ['grinstead', 'ito', 'sheets'],
      links: []
    },
    {
      week: 8,
      title: L('Brownsche Bewegung, SDE-Intuition und Simulation', 'Brownian motion, SDE intuition and simulation'),
      topics: L(String.raw`Brownsche Zuwächse und Skalierung, quadratische Variation, \(dX_t=\mu\,dt+\sigma\,dW_t\), Euler–Maruyama, Ornstein–Uhlenbeck-Prozess.`,
        String.raw`Brownian increments and scaling, quadratic variation, \(dX_t=\mu\,dt+\sigma\,dW_t\), Euler–Maruyama, the Ornstein–Uhlenbeck process.`),
      ready: L('Du kannst Drift von Diffusion unterscheiden und erklären, warum ein feineres Simulationsgitter ein unpassendes Modell nicht korrekt macht.',
        'You can distinguish drift from diffusion and explain why a finer simulation grid does not make an inappropriate model correct.'),
      sources: ['brownian', 'ito', 'sheets'],
      links: []
    },
    // Weeks 9–12 extend the eight-week plan with the area "Statistik und Märkte" (docs/SYLLABUS.md, Area 4).
    {
      week: 9,
      extension: true,
      title: L('Schätzen und Testen', 'Estimation and hypothesis tests'),
      topics: L('Schätzer, Standardfehler, Verzerrung und mittlerer quadratischer Fehler, Momentenmethode, Likelihood und Maximum-Likelihood; Nullhypothese, p-Wert, Fehler 1. und 2. Art, Teststärke, z-Test, viele Tests zugleich.',
        'Estimators, standard errors, bias and mean squared error, the method of moments, likelihood and maximum likelihood; null hypothesis, p-value, type I and type II errors, power, the z-test, multiple testing.'),
      ready: L('Du kannst zu einer geschätzten Fill-Rate einen Standardfehler angeben und erklären, warum ein p-Wert nicht die Wahrscheinlichkeit ist, dass die Nullhypothese stimmt.',
        'You can attach a standard error to an estimated fill rate and explain why a p-value is not the probability that the null hypothesis is true.'),
      sources: [],
      links: []
    },
    {
      week: 10,
      extension: true,
      title: L('Regression, Zeitreihen und Backtests', 'Regression, time series and backtests'),
      topics: L(String.raw`Kleinste Quadrate, Steigung und Achsenabschnitt, Residuen, \(R^2\), Standardfehler der Steigung; Renditen und Log-Renditen, Autokorrelation, realisierte Volatilität, Sharpe-Ratio, Drawdown, In-Sample und Out-of-Sample.`,
        String.raw`Least squares, slope and intercept, residuals, \(R^2\), the standard error of the slope; returns and log returns, autocorrelation, realised volatility, the Sharpe ratio, drawdown, in-sample and out-of-sample.`),
      ready: L('Du kannst eine Regressionssteigung samt ihrer Unsicherheit deuten und drei Gründe nennen, warum ein Backtest besser aussehen kann, als die Strategie ist.',
        'You can interpret a regression slope together with its uncertainty and name three reasons why a backtest can look better than the strategy is.'),
      sources: [],
      links: []
    },
    {
      week: 11,
      extension: true,
      title: L('Itô-Kalkül und geometrische Brownsche Bewegung', 'Itô calculus and geometric Brownian motion'),
      topics: L(String.raw`Die Regel \((dW)^2 = dt\), das Itô-Integral, die Itô-Formel; \(dS = \mu S\,dt + \sigma S\,dW\), Lognormalverteilung, Mittelwert und Median, exakte Simulation, Schätzen von \(\sigma\) und \(\mu\).`,
        String.raw`The rule \((dW)^2 = dt\), the Itô integral, Itô's formula; \(dS = \mu S\,dt + \sigma S\,dW\), the lognormal distribution, mean and median, exact simulation, estimating \(\sigma\) and \(\mu\).`),
      ready: L(String.raw`Du kannst \(d(W_t^2)\) mit der Itô-Formel ausrechnen und erklären, warum der Median einer geometrischen Brownschen Bewegung unter ihrem Erwartungswert liegt.`,
        String.raw`You can work out \(d(W_t^2)\) with Itô's formula and explain why the median of a geometric Brownian motion lies below its mean.`),
      sources: ['ito', 'sheets'],
      links: []
    },
    {
      week: 12,
      extension: true,
      title: L('Optionen und optimales Market Making', 'Options and optimal market making'),
      topics: L('Calls und Puts, Put-Call-Parität, Replikation und risikoneutrale Wahrscheinlichkeit, Black–Scholes-Formel, Greeks; Risikoaversion, Reservationspreis und optimaler Spread nach Avellaneda und Stoikov, Simulation von Quotierungsstrategien.',
        'Calls and puts, put–call parity, replication and risk-neutral probability, the Black–Scholes formula, the Greeks; risk aversion, the reservation price and the optimal spread after Avellaneda and Stoikov, simulating quoting strategies.'),
      ready: L('Du kannst erklären, warum die reale Wahrscheinlichkeit nicht in den Optionspreis eingeht, und begründen, in welche Richtung ein Market Maker mit Inventar seine Quotes verschiebt.',
        'You can explain why the real-world probability does not enter the option price and justify in which direction a market maker with inventory shifts the quotes.'),
      sources: [],
      links: []
    }
  ];

  // The original five-phase lessons keep their own order for "next lesson" links.
  SL.modules = {
    poisson: { id: 'poisson', lessons: [] }
  };

  SL.lessons = {};

  SL.registerLesson = function (def) {
    SL.lessons[def.id] = def;
    const mod = SL.modules[def.module];
    mod.lessons.push(def.id);
    mod.lessons.sort((a, b) => SL.lessons[a].order - SL.lessons[b].order);
  };

  SL.phaseDone = function (lesson, st, phaseId) {
    switch (phaseId) {
      case 'predict': return st.prediction !== null;
      case 'experiment': return st.experimentRuns > 0;
      case 'explain': return st.explainRevealed;
      case 'calculate': return st.calcSolved >= (lesson.calculate.required || 3);
      case 'apply': return !!(st.apply && st.apply.done);
      default: return false;
    }
  };

  SL.lessonProgress = function (lessonId) {
    const lesson = SL.lessons[lessonId];
    const st = SL.store.lesson(lessonId);
    const done = SL.phases.filter((p) => SL.phaseDone(lesson, st, p.id)).length;
    return { done, total: SL.phases.length, complete: done === SL.phases.length };
  };

  SL.firstOpenPhase = function (lessonId) {
    const lesson = SL.lessons[lessonId];
    const st = SL.store.lesson(lessonId);
    const open = SL.phases.find((p) => !SL.phaseDone(lesson, st, p.id));
    return open ? open.id : SL.phases[0].id;
  };
})(window.SL = window.SL || {});
