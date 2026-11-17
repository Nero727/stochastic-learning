/* Course structure: four areas with eight levels each, card lessons, interview problems, and unlock rules. */
(function (SL) {
  'use strict';

  const T = String.raw;
  const L = SL.L;

  // Each level: title, curriculum week, planned lesson titles. `legacy` lists lessons in the original
  // five-phase format; card lessons register themselves via SL.registerCardLesson. `prefix` starts the
  // ids of an area's lessons and interview problems (wz1-funktionen, m3-i2).
  SL.areas = [
    {
      id: 'werkzeuge',
      prefix: 'wz',
      title: L('Mathematische Werkzeuge', 'Mathematical Toolkit'),
      short: L('Werkzeuge', 'Toolkit'),
      mark: 'ƒ',
      blurb: L('Exponentialfunktion, Logarithmus, Summen, Ableitungen, Integrale, Kombinatorik und Matrizen – das Handwerkszeug für alles Weitere.',
        'Exponentials, logarithms, sums, derivatives, integrals, combinatorics and matrices – the tools for everything that follows.'),
      levels: [
        { title: L('Funktionen und Exponentialfunktion', 'Functions and the exponential'), week: 1, planned: [L('Funktionen als Maschinen', 'Functions as machines'), L('Wachstum mit festem Faktor', 'Growth by a fixed factor'), L('Die Zahl e', 'The number e'), L(T`Exponentieller Zerfall \(e^{-\lambda t}\)`, T`Exponential decay \(e^{-\lambda t}\)`), L('Exponentialfunktionen vergleichen', 'Comparing exponentials')] },
        { title: L('Logarithmen', 'Logarithms'), week: 1, planned: [L('Der Logarithmus als Umkehrung', 'The logarithm as an inverse'), L('Rechenregeln', 'Rules of logarithms'), L('Der natürliche Logarithmus', 'The natural logarithm'), L('Gleichungen mit e lösen', 'Solving equations with e'), L('Halbwertszeiten', 'Half-lives')] },
        { title: L('Summen und Reihen', 'Sums and series'), week: 1, planned: [L('Das Summenzeichen lesen', 'Reading the summation sign'), L('Arithmetische Summen', 'Arithmetic sums'), L('Geometrische Summen', 'Geometric sums'), L('Die unendliche geometrische Reihe', 'The infinite geometric series'), L(T`Die Reihe für \(e^x\)`, T`The series for \(e^x\)`)] },
        { title: L('Ableitungen', 'Derivatives'), week: 1, planned: [L('Änderungsrate und Steigung', 'Rate of change and slope'), L('Ableitungsregeln', 'Rules of differentiation'), L(T`Ableitung von \(e^x\) und \(\ln x\)`, T`Derivatives of \(e^x\) and \(\ln x\)`), L('Die Kettenregel', 'The chain rule'), L('Maxima und Minima finden', 'Finding maxima and minima')] },
        { title: L('Integrale', 'Integrals'), week: 1, planned: [L('Fläche unter einer Kurve', 'Area under a curve'), L('Stammfunktionen', 'Antiderivatives'), L(T`Das Integral von \(e^{-\lambda t}\)`, T`The integral of \(e^{-\lambda t}\)`), L('Dichten integrieren zu eins', 'Densities integrate to one'), L('Uneigentliche Integrale', 'Improper integrals')] },
        { title: L('Kombinatorik', 'Combinatorics'), week: 1, planned: [L('Das Multiplikationsprinzip', 'The multiplication principle'), L('Permutationen', 'Permutations'), L('Kombinationen und Binomialkoeffizient', 'Combinations and the binomial coefficient'), L('Ziehen mit und ohne Zurücklegen', 'Drawing with and without replacement'), L('Das Pascalsche Dreieck', "Pascal's triangle")] },
        { title: L('Vektoren und Matrizen', 'Vectors and matrices'), week: 6, planned: [L('Vektoren als Listen', 'Vectors as lists'), L('Matrix mal Vektor', 'Matrix times vector'), L('Matrix mal Matrix', 'Matrix times matrix'), L('Stochastische Matrizen', 'Stochastic matrices'), L('Lineare Gleichungssysteme', 'Systems of linear equations')] },
        { title: L('Matrizen in Aktion', 'Matrices in action'), week: 6, planned: [L('Matrixpotenzen', 'Matrix powers'), L('Fixvektoren', 'Fixed vectors'), L('Eigenwerte anschaulich', 'Eigenvalues, intuitively'), L('Fixvektoren berechnen', 'Computing fixed vectors'), L('Ausblick: Markov-Ketten', 'Outlook: Markov chains')] }
      ]
    },
    {
      id: 'wahrscheinlichkeit',
      prefix: 'w',
      title: L('Wahrscheinlichkeit', 'Probability'),
      short: L('Wahrscheinlichkeit', 'Probability'),
      mark: 'P',
      blurb: L('Vom Münzwurf bis zum zentralen Grenzwertsatz: Ereignisse, Bedingen, Zufallsvariablen, Verteilungen und ehrliche Unsicherheit.',
        'From coin tosses to the central limit theorem: events, conditioning, random variables, distributions and honest uncertainty.'),
      levels: [
        { title: L('Zufall und Ereignisse', 'Chance and events'), week: 2, planned: [L('Was ist Zufall?', 'What is chance?'), L('Ergebnisse und Ereignisse', 'Outcomes and events'), L('Das Gegenereignis', 'The complement'), L('Und, oder: Schnitt und Vereinigung', 'And, or: intersection and union'), L('Wahrscheinlichkeiten im Orderbuch', 'Probabilities in the order book')] },
        { title: L('Bedingte Wahrscheinlichkeit und Unabhängigkeit', 'Conditional probability and independence'), week: 2, planned: [L('Den Ergebnisraum einschränken', 'Narrowing the sample space'), L(T`Die Formel für \(P(A\mid B)\)`, T`The formula for \(P(A\mid B)\)`), L(T`\(P(A\mid B)\) ist nicht \(P(B\mid A)\)`, T`\(P(A\mid B)\) is not \(P(B\mid A)\)`), L('Unabhängige Ereignisse', 'Independent events'), L('Mehrstufige Experimente', 'Multi-stage experiments')] },
        { title: L('Bayes und Baumdiagramme', 'Bayes and tree diagrams'), week: 2, planned: [L('Baumdiagramme', 'Tree diagrams'), L('Die totale Wahrscheinlichkeit', 'The law of total probability'), L('Die Bayes-Regel', "Bayes' rule"), L('Seltene Ereignisse und falsche Alarme', 'Rare events and false alarms'), L('Informierte Händler erkennen', 'Spotting informed traders')] },
        { title: L('Zufallsvariablen und Erwartungswert', 'Random variables and expectation'), week: 3, planned: [L('Zufallsvariablen', 'Random variables'), L('Verteilungen als Tabellen und Bilder', 'Distributions as tables and pictures'), L('Der Erwartungswert als Schwerpunkt', 'Expectation as a centre of mass'), L('Linearität des Erwartungswerts', 'Linearity of expectation'), L('Erwartet heißt nicht typisch', 'Expected does not mean typical')] },
        { title: L('Varianz und diskrete Verteilungen', 'Variance and discrete distributions'), week: 3, planned: [L('Streuung messen', 'Measuring spread'), L('Varianz berechnen', 'Computing variance'), L('Bernoulli und Binomial', 'Bernoulli and binomial'), L('Die geometrische Verteilung', 'The geometric distribution'), L('Die Poisson-Verteilung', 'The Poisson distribution'), L('Welche Verteilung passt?', 'Which distribution fits?')] },
        { title: L('Stetige Verteilungen', 'Continuous distributions'), week: 3, planned: [L('Dichten statt Wahrscheinlichkeiten', 'Densities instead of probabilities'), L('Die Verteilungsfunktion', 'The distribution function'), L('Die Gleichverteilung', 'The uniform distribution'), L('Die Exponentialverteilung', 'The exponential distribution'), L('Die Normalverteilung', 'The normal distribution'), L('Simulieren mit Zufallszahlen', 'Simulating with random numbers')] },
        { title: L('Mehrere Zufallsvariablen', 'Several random variables'), week: 4, planned: [L('Gemeinsame Verteilungen', 'Joint distributions'), L('Randverteilungen', 'Marginal distributions'), L('Unabhängige Zufallsvariablen', 'Independent random variables'), L('Kovarianz und Korrelation', 'Covariance and correlation'), L('Der bedingte Erwartungswert', 'Conditional expectation'), L('Summen von Zufallsvariablen', 'Sums of random variables')] },
        { title: L('Grenzwertsätze und Bootstrap', 'Limit theorems and the bootstrap'), week: 4, planned: [L('Das Gesetz der großen Zahlen', 'The law of large numbers'), L('Der zentrale Grenzwertsatz', 'The central limit theorem'), L('Konfidenzintervalle', 'Confidence intervals'), L('Der Bootstrap', 'The bootstrap'), L('Abhängigkeit und Selektionsverzerrung', 'Dependence and selection bias')] }
      ]
    },
    {
      id: 'prozesse',
      prefix: 'sp',
      title: L('Stochastische Prozesse', 'Stochastic Processes'),
      short: L('Prozesse', 'Processes'),
      mark: 'N(t)',
      blurb: L('Poisson-Prozesse, Markov-Ketten, Martingale und Brownsche Bewegung – mit Blick auf Orderflow und Market Making.',
        'Poisson processes, Markov chains, martingales and Brownian motion – with an eye on order flow and market making.'),
      levels: [
        { title: L('Poisson: Ankünfte zählen', 'Poisson: counting arrivals'), week: 5, planned: [], legacy: ['poisson-zaehlen'] },
        { title: L('Poisson: Wartezeiten', 'Poisson: waiting times'), week: 5, planned: [], legacy: ['poisson-warten'] },
        { title: L('Poisson: Mischen, Schätzen, Prüfen', 'Poisson: merging, estimating, testing'), week: 5, planned: [], legacy: ['poisson-mischen', 'poisson-schaetzen', 'poisson-pruefen'] },
        { title: L('Markov-Ketten: Übergänge', 'Markov chains: transitions'), week: 6, planned: [L('Zustände und Übergänge', 'States and transitions'), L('Übergangsmatrizen', 'Transition matrices'), L('Mehrere Schritte', 'Several steps'), L('Die Verteilung nach n Schritten', 'The distribution after n steps'), L('Ein Orderbuch als Markov-Kette', 'An order book as a Markov chain')] },
        { title: L('Markov-Ketten: Langzeitverhalten', 'Markov chains: long-run behaviour'), week: 6, planned: [L('Kommunikationsklassen', 'Communication classes'), L('Rekurrenz und Transienz', 'Recurrence and transience'), L('Die stationäre Verteilung', 'The stationary distribution'), L('Konvergenz ins Gleichgewicht', 'Convergence to equilibrium'), L('Stationär heißt nicht „zu einem festen Zeitpunkt“', 'Stationary does not mean “at a fixed time”')] },
        { title: L('Irrfahrten und Martingale', 'Random walks and martingales'), week: 7, planned: [L('Die einfache Irrfahrt', 'The simple random walk'), L('Information über die Zeit', 'Information over time'), L('Faire Spiele: Martingale', 'Fair games: martingales'), L('Stoppzeiten', 'Stopping times'), L('Der Ruin des Spielers', "Gambler's ruin")] },
        { title: L('Brownsche Bewegung', 'Brownian motion'), week: 8, planned: [L('Von der Irrfahrt zur Brownschen Bewegung', 'From random walk to Brownian motion'), L('Zuwächse und Skalierung', 'Increments and scaling'), L('Quadratische Variation', 'Quadratic variation'), L('Das Spiegelungsprinzip', 'The reflection principle'), L('Treffzeiten', 'Hitting times')] },
        { title: L('SDEs und Simulation', 'SDEs and simulation'), week: 8, planned: [L('Drift und Diffusion', 'Drift and diffusion'), 'Euler–Maruyama', L('Feinere Gitter, gleiches Modell', 'Finer grid, same model'), 'Ornstein–Uhlenbeck', L('Ausblick: Avellaneda–Stoikov', 'Outlook: Avellaneda–Stoikov')] }
      ]
    },
    {
      // Weeks 9–12, an extension of the eight-week plan.
      id: 'maerkte',
      prefix: 'm',
      title: L('Statistik und Märkte', 'Statistics and Markets'),
      short: L('Märkte', 'Markets'),
      mark: 'σ',
      blurb: L('Schätzen, Testen und Regression, Zeitreihen und Backtests, Itô-Kalkül, Optionen und optimales Market Making – von den Daten bis zum hergeleiteten Modell von Avellaneda und Stoikov.',
        'Estimation, testing and regression, time series and backtests, Itô calculus, options and optimal market making – from data to the derived model of Avellaneda and Stoikov.'),
      levels: [
        { title: L('Schätzen', 'Estimation'), week: 9, planned: [L('Schätzer und ihre Streuung', 'Estimators and their spread'), L('Verzerrung und Varianz', 'Bias and variance'), L('Die Momentenmethode', 'The method of moments'), L('Die Likelihood', 'The likelihood'), L('Maximum-Likelihood', 'Maximum likelihood')] },
        { title: L('Hypothesentests', 'Hypothesis tests'), week: 9, planned: [L('Zufall oder Effekt?', 'Chance or effect?'), L('Der p-Wert', 'The p-value'), L('Zwei Arten von Fehlern', 'Two kinds of error'), L('Ist der Mittelwert wirklich positiv?', 'Is the mean really positive?'), L('Viele Tests, viele Zufallstreffer', 'Many tests, many lucky hits')] },
        { title: L('Regression', 'Regression'), week: 10, planned: [L('Eine Gerade durch Punkte', 'A line through points'), L('Die Steigung berechnen', 'Computing the slope'), L('Wie gut passt die Gerade?', 'How good is the fit?'), L('Wie sicher ist die Steigung?', 'How certain is the slope?'), L('Fallen der Regression', 'Pitfalls of regression')] },
        { title: L('Zeitreihen und Backtests', 'Time series and backtests'), week: 10, planned: [L('Renditen und Log-Renditen', 'Returns and log returns'), L('Autokorrelation', 'Autocorrelation'), L('Realisierte Volatilität', 'Realised volatility'), L('Sharpe-Ratio und Drawdown', 'Sharpe ratio and drawdown'), L('Ehrliche Backtests', 'Honest backtests')] },
        { title: L('Itô-Kalkül', 'Itô calculus'), week: 11, planned: [L(T`Die Regel \((dW)^2 = dt\)`, T`The rule \((dW)^2 = dt\)`), L('Das Itô-Integral', 'The Itô integral'), L('Die Itô-Formel', "Itô's formula"), L('Itô für Prozesse', 'Itô for processes'), L('Itô anwenden', 'Applying Itô')] },
        { title: L('Geometrische Brownsche Bewegung', 'Geometric Brownian motion'), week: 11, planned: [L('Prozentuale Schwankungen', 'Percentage moves'), L('Die Lösung', 'The solution'), L('Mittelwert und Median', 'Mean and median'), L('GBM simulieren', 'Simulating GBM'), L(T`\(\sigma\) ist leicht, \(\mu\) ist schwer`, T`\(\sigma\) is easy, \(\mu\) is hard`)] },
        { title: L('Optionen und Black–Scholes', 'Options and Black–Scholes'), week: 12, planned: [L('Calls, Puts und Auszahlungen', 'Calls, puts and payoffs'), L('Kein Arbitrage und Put-Call-Parität', 'No arbitrage and put–call parity'), L('Nachbauen statt Raten', 'Replicating instead of guessing'), L('Die Black–Scholes-Formel lesen', 'Reading the Black–Scholes formula'), L('Delta, Gamma, Vega, Theta', 'Delta, gamma, vega, theta')] },
        { title: L('Optimales Market Making', 'Optimal market making'), week: 12, planned: [L('Risikoaversion', 'Risk aversion'), L('Der Reservationspreis, hergeleitet', 'The reservation price, derived'), L('Der optimale Spread', 'The optimal spread'), L('Strategie gegen Strategie', 'Strategy against strategy'), L('Vom Modell zur Praxis', 'From model to practice')] }
      ]
    }
  ];

  // Levels in other areas whose ideas a level builds on. Shown as a recommendation, not enforced;
  // the order inside an area is enforced by unlocking.
  const REQUIRES = {
    'wahrscheinlichkeit-4': ['werkzeuge-3'],
    'wahrscheinlichkeit-5': ['werkzeuge-1', 'werkzeuge-6'],
    'wahrscheinlichkeit-6': ['werkzeuge-4', 'werkzeuge-5'],
    'prozesse-1': ['werkzeuge-2', 'wahrscheinlichkeit-5'],
    'prozesse-2': ['wahrscheinlichkeit-6'],
    'prozesse-3': ['wahrscheinlichkeit-8'],
    'prozesse-4': ['werkzeuge-7', 'wahrscheinlichkeit-2'],
    'prozesse-5': ['werkzeuge-8'],
    'prozesse-6': ['wahrscheinlichkeit-4', 'wahrscheinlichkeit-7'],
    'prozesse-7': ['wahrscheinlichkeit-6'],
    'prozesse-8': ['werkzeuge-4'],
    'maerkte-1': ['werkzeuge-4', 'wahrscheinlichkeit-8', 'prozesse-3'],
    'maerkte-2': ['wahrscheinlichkeit-8'],
    'maerkte-3': ['werkzeuge-4', 'wahrscheinlichkeit-7'],
    'maerkte-4': ['prozesse-7'],
    'maerkte-5': ['werkzeuge-5', 'prozesse-8'],
    'maerkte-6': ['wahrscheinlichkeit-6'],
    'maerkte-7': ['wahrscheinlichkeit-6'],
    'maerkte-8': ['werkzeuge-4', 'prozesse-8']
  };

  SL.areas.forEach((area) => {
    area.levels.forEach((level, i) => {
      level.n = i + 1;
      level.area = area.id;
      level.id = area.id + '-' + level.n;
      level.lessons = [];
      level.legacy = level.legacy || [];
      level.practice = [];
      level.interview = [];
      level.requires = REQUIRES[level.id] || [];
    });
  });

  SL.areaById = (id) => SL.areas.find((a) => a.id === id);
  SL.levelById = (id) => {
    for (const area of SL.areas) {
      const level = area.levels.find((l) => l.id === id);
      if (level) return level;
    }
    return null;
  };
  SL.levelOf = (areaId, n) => SL.areaById(areaId).levels[n - 1];

  // All levels in the order of the weekly plan (weeks 1–8 and the extension 9–12): by week, then area, then level number.
  SL.studyOrder = function () {
    const areaIndex = (level) => SL.areas.findIndex((a) => a.id === level.area);
    return SL.areas.reduce((all, a) => all.concat(a.levels), [])
      .sort((x, y) => x.week - y.week || areaIndex(x) - areaIndex(y) || x.n - y.n);
  };

  // ---------- Registry ----------

  SL.cardLessons = {};

  SL.registerCardLesson = function (def) {
    SL.cardLessons[def.id] = def;
    const level = SL.levelOf(def.area, def.level);
    level.lessons.push(def.id);
    level.lessons.sort((a, b) => SL.cardLessons[a].order - SL.cardLessons[b].order);
  };

  // generators: [{ difficulty: 1 | 2 | 3, gen: rng => task }]
  SL.registerPractice = function (areaId, n, generators) {
    SL.levelOf(areaId, n).practice.push(...generators);
  };

  // What a level is good for in market making, read at its end.
  // def: { title (plain text), summary (one sentence), situation, contributes, later } – HTML, TeX allowed except in the title.
  SL.registerBridge = function (areaId, n, def) {
    SL.levelOf(areaId, n).bridge = def;
  };

  // Open multi-step problems in the style of a trading interview; the schema is in docs/AUTHORING.md.
  // Level files register them at their end, the files in js/interview/ after all levels are loaded.
  SL.registerInterview = function (areaId, n, problems) {
    const area = SL.areaById(areaId);
    const level = area && area.levels[n - 1];
    if (!level) throw new Error('registerInterview: there is no level ' + areaId + ' ' + n);
    level.interview.push(...problems);
  };

  // The interview problems of a level (the level or its id), in the order they were registered.
  SL.interviewProblems = function (level) {
    const found = typeof level === 'string' ? SL.levelById(level) : level;
    return found && found.interview ? found.interview.slice() : [];
  };

  // Where an interview problem sits: its level and its index in the level; null for an unknown id.
  SL.locateInterview = function (id) {
    for (const area of SL.areas) {
      for (const level of area.levels) {
        const index = level.interview.findIndex((p) => p.id === id);
        if (index >= 0) return { problem: level.interview[index], level, index };
      }
    }
    return null;
  };

  // Practice tasks of a level; levels with only five-phase lessons reuse their calculation tasks.
  SL.practiceGenerators = function (level) {
    if (level.practice.length) return level.practice;
    const out = [];
    level.legacy.forEach((id) => {
      const lesson = SL.lessons[id];
      if (lesson) lesson.calculate.generators.forEach((gen) => out.push({ difficulty: 2, gen }));
    });
    return out;
  };

  // ---------- Progress and unlocking ----------

  SL.cardLessonComplete = (id) => !!(SL.store.state.cards[id] && SL.store.state.cards[id].completed);

  // Card lessons first; five-phase lessons follow. Once a level has card lessons, its
  // five-phase lessons are optional deep dives and do not block completion.
  SL.levelItems = function (level) {
    const cards = level.lessons.map((id) => {
      const lesson = SL.cardLessons[id];
      return { kind: 'cards', id, title: lesson.title, minutes: lesson.minutes, cards: lesson.cards.length, href: '#/l/' + id, complete: SL.cardLessonComplete(id), optional: false };
    });
    const optional = level.lessons.length > 0;
    const legacy = level.legacy.filter((id) => SL.lessons[id]).map((id) => ({
      kind: 'legacy',
      id,
      title: SL.lessons[id].title,
      minutes: 45,
      href: '#/lektion/' + id,
      complete: SL.lessonProgress(id).complete,
      optional
    }));
    return cards.concat(legacy);
  };

  SL.requiredItems = (level) => SL.levelItems(level).filter((it) => !it.optional);

  SL.levelBuilt = (level) => level.lessons.length + level.legacy.length > 0;

  SL.levelComplete = function (level) {
    if (!SL.levelBuilt(level)) return false;
    if (SL.store.state.levels[level.id] && SL.store.state.levels[level.id].testPassed) return true;
    return SL.requiredItems(level).every((it) => it.complete);
  };

  // A level opens when the closest earlier level that has content is complete.
  SL.levelUnlocked = function (level) {
    const area = SL.areaById(level.area);
    for (let i = level.n - 2; i >= 0; i -= 1) {
      const prev = area.levels[i];
      if (SL.levelBuilt(prev)) return SL.levelComplete(prev);
    }
    return true;
  };

  // Required lessons open one after another; optional deep dives open with the level.
  SL.itemUnlocked = function (level, index) {
    if (!SL.levelUnlocked(level)) return false;
    const items = SL.levelItems(level);
    if (items[index].optional) return true;
    const before = items.slice(0, index).filter((it) => !it.optional);
    return before.length === 0 || before[before.length - 1].complete;
  };

  // Where a card lesson sits: its level and its index in the level.
  SL.locateCardLesson = function (id) {
    const lesson = SL.cardLessons[id];
    const level = SL.levelOf(lesson.area, lesson.level);
    return { lesson, level, index: level.lessons.indexOf(id) };
  };

  SL.locateLegacyLesson = function (id) {
    for (const area of SL.areas) {
      for (const level of area.levels) {
        const index = level.legacy.indexOf(id);
        if (index >= 0) return { level, index: level.lessons.length + index };
      }
    }
    return null;
  };

  SL.areaProgress = function (area) {
    let done = 0;
    let total = 0;
    area.levels.forEach((level) => {
      SL.requiredItems(level).forEach((it) => {
        total += 1;
        if (it.complete || SL.levelComplete(level)) done += 1;
      });
    });
    return { done, total, levelsBuilt: area.levels.filter(SL.levelBuilt).length };
  };

  function firstOpenIn(level) {
    if (!SL.levelBuilt(level) || SL.levelComplete(level) || !SL.levelUnlocked(level)) return null;
    const next = SL.requiredItems(level).find((it) => !it.complete);
    return next ? { href: next.href, title: next.title, level } : null;
  }

  // The next thing to do: the last lesson worked on if unfinished, else the first open lesson
  // in the order of the weekly plan. A lesson that was only opened does not count as "worked on".
  // Planned levels without content are passed over, so the new area never blocks the path.
  SL.nextUp = function () {
    const last = SL.store.state.last;
    if (last) {
      const cards = SL.store.state.cards[last.id];
      const legacy = SL.store.state.lessons[last.id];
      if (last.kind === 'cards' && SL.cardLessons[last.id] && cards && Object.keys(cards.done).length && !SL.cardLessonComplete(last.id)) {
        const loc = SL.locateCardLesson(last.id);
        return { href: '#/l/' + last.id, title: loc.lesson.title, level: loc.level };
      }
      if (last.kind === 'legacy' && SL.lessons[last.id] && legacy && legacy.prediction !== null && !SL.lessonProgress(last.id).complete) {
        const loc = SL.locateLegacyLesson(last.id);
        return { href: '#/lektion/' + last.id, title: SL.lessons[last.id].title, level: loc.level };
      }
    }
    for (const level of SL.studyOrder()) {
      const next = firstOpenIn(level);
      if (next) return next;
    }
    return null;
  };

  // The way onward from a level's pages (lesson end, "What for?", practice, test). A complete level leads
  // to the first open lesson of the next level in the order of the weekly plan that is unlocked and
  // unfinished, also across areas; a level with lessons left leads to those first. Without either it
  // is what SL.nextUp() suggests; null once the whole course is done.
  SL.nextAfter = function (level) {
    if (!SL.levelComplete(level)) return firstOpenIn(level) || SL.nextUp();
    const order = SL.studyOrder();
    for (const later of order.slice(order.indexOf(level) + 1)) {
      const next = firstOpenIn(later);
      if (next) return next;
    }
    return SL.nextUp();
  };

  SL.nextInArea = function (area) {
    for (const level of area.levels) {
      const next = firstOpenIn(level);
      if (next) return next;
    }
    return null;
  };

  // ---------- Today: what the home page suggests ----------

  const own = (obj, key) => !!obj && typeof obj === 'object' && Object.prototype.hasOwnProperty.call(obj, key);

  // One interview problem to try: not yet solved and its solution not opened, from a complete level, in the
  // order of the weekly plan; one already begun comes first. Null without the interview page or such a problem.
  function suggestedInterview() {
    if (!SL.routeFor || !SL.routeFor('interview')) return null;
    const data = SL.store.extra('interview');
    const records = data && data.problems && typeof data.problems === 'object' ? data.problems : {};
    let first = null;
    for (const level of SL.studyOrder()) {
      if (!SL.levelComplete(level)) continue;
      const problems = SL.interviewProblems(level);
      for (let i = 0; i < problems.length; i += 1) {
        const r = own(records, problems[i].id) ? records[problems[i].id] : null;
        if (r && (r.solved || r.viewed)) continue;
        const pick = { problem: problems[i], level, href: '#/interview/' + level.id + '/' + (i + 1) };
        if (r) return pick;
        if (!first) first = pick;
      }
    }
    return first;
  }

  /*
   * The "Today" card of the home page: { started, next, resume, review, interview, streak }.
   * - started: false for a learner without any progress, who is shown "start here" instead.
   * - next: SL.nextUp(); resume: true if it is a lesson already begun.
   * - review: { title, mark, text, href } of the mixed review while levels are due (text: the status of its
   *   tool, "3 Level fällig"), else null.
   * - interview: { problem, level, href } from suggestedInterview(), or null.
   * Features may be missing; their parts are then null.
   */
  SL.todayPlan = function () {
    const st = SL.store.state;
    const started = Object.keys(st.cards).some((id) => st.cards[id] && (st.cards[id].started || Object.keys(st.cards[id].done || {}).length > 0)) ||
      Object.keys(st.lessons).some((id) => st.lessons[id] && st.lessons[id].prediction !== null) ||
      Object.keys(st.levels).some((id) => st.levels[id] && (st.levels[id].testPassed || st.levels[id].practiceSolved > 0)) ||
      Object.keys(st.activity).length > 0;
    const next = SL.nextUp();
    const id = next ? next.href.replace(/^#\/(l|lektion)\//, '') : '';
    const resume = !!next && ((own(st.cards, id) && Object.keys(st.cards[id].done || {}).length > 0) ||
      (own(st.lessons, id) && st.lessons[id].prediction !== null));
    const mix = SL.tools ? SL.tools().find((t) => t.id === 'mix') : null;
    const due = mix ? SL.toolStatus(mix) : '';
    return {
      started,
      next,
      resume,
      review: due ? { title: mix.title, mark: mix.mark, text: due, href: mix.href } : null,
      interview: suggestedInterview(),
      streak: SL.store.streak()
    };
  };
})(window.SL = window.SL || {});
