/* Statistik und Märkte, Level 1: Schätzen. Five card lessons, the level's practice tasks, its market-making link and three interview problems. */
(function (SL) {
  'use strict';

  const T = String.raw;
  const L = SL.L;
  const W = SL.widgets;
  const S = SL.stats;
  const { h, clear } = SL.ui;
  const { tex, num, pct } = SL.fmt;
  const AREA = 'maerkte';

  // Counts are exact integers.
  const COUNT = { abs: 0.01, rel: 0 };
  // The 95 % quantile used since Wahrscheinlichkeit 8.
  const Z = 1.96;

  // Diagnosed mistakes that lie within 2 % of the answer or repeat an earlier one are dropped,
  // so that an answer rounded to three significant digits is still accepted.
  function distinct(answer, mistakes) {
    return mistakes.filter((m, i) => Number.isFinite(m.value) && Math.abs(m.value - answer) > 0.02 * Math.abs(answer) + 1e-12
      && mistakes.findIndex((o) => Math.abs(o.value - m.value) < 1e-12) === i);
  }

  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  const sum = (xs) => xs.reduce((a, x) => a + x, 0);
  const sqDev = (xs) => { const m = sum(xs) / xs.length; return sum(xs.map((x) => (x - m) * (x - m))); };
  // Whole numbers: German writes four digits without a separator (2000), English groups them (2,000).
  const int = (x) => (SL.lang !== 'en' && Math.abs(x) < 10000 ? String(x) : num(x, 0));
  // A list of numbers in running text: German separates decimals with a semicolon.
  const list = (xs, d) => xs.map((x) => num(x, d === undefined ? 3 : d)).join(SL.lang === 'en' || xs.every(Number.isInteger) ? ', ' : '; ');
  // A result inside TeX: "= 4" when the shown digits are exact, "≈ 4,1667" otherwise.
  const eq = (x, d) => (Math.abs(x * Math.pow(10, d) - Math.round(x * Math.pow(10, d))) < 1e-6 ? '= ' : '\\approx ') + tex(x, d);
  // A number of percentage points in running text, singular for exactly 1.
  const points = (x) => { const s = num(x, 1); return s + (s === '1' ? L(' Prozentpunkt', ' percentage point') : L(' Prozentpunkte', ' percentage points')); };
  // Small positive numbers for widget readouts: 0.117, or 2.3 · 10⁻⁵ when below 0.001.
  const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
  function sci(x) {
    if (!(x > 0)) return num(0);
    if (x >= 0.001) return num(x, 3);
    const e = Math.floor(Math.log10(x));
    return num(x / Math.pow(10, e), 1) + ' · 10' + String(e).split('').map((c) => SUP[c]).join('');
  }

  // Sequences are stored as K/Z; the displayed letters follow the language (H/T in English).
  const coinHtml = (seq) => '<span class="coins coins-inline">' +
    seq.split('').map((c) => '<span class="coin coin-' + (c === 'K' ? 'k' : 'z') + '">' + W.coinLetter(c) + '</span>').join('') + '</span>';

  // ---------- Shared widget helpers ----------

  // A chart container that is already attached, because SL.Chart measures its width.
  function chartBox(el) {
    const box = h('div', { class: 'chart-wrap' });
    el.appendChild(box);
    return box;
  }

  function simButtons(items) {
    return h('div', { class: 'sim-buttons' }, items.map(([label, fn, primary]) => SL.ui.button(label, fn, primary ? 'btn-primary' : '')));
  }

  function setGoal(el, n, target, de, en) {
    el.textContent = n < target
      ? L('Noch ' + int(target - n) + ' ' + de + ' bis zum Ziel von ' + int(target) + '.', int(target - n) + ' more ' + en + ' to reach the goal of ' + int(target) + '.')
      : L('Ziel erreicht.', 'Goal reached.');
  }

  // Shares of a list of values in bins of width w centred on multiples of w.
  function binShares(values, w) {
    const counts = new Map();
    values.forEach((v) => { const k = Math.round(v / w); counts.set(k, (counts.get(k) || 0) + 1); });
    return Array.from(counts, ([k, c]) => ({ x: k * w, y: c / values.length }));
  }

  const PER_MIN = L('pro Minute', 'per minute');
  const SECONDS = L('Sekunden', 'seconds');

  // =====================================================================
  // Lesson 1: Estimators and their spread
  // =====================================================================

  const L1_P = 0.15;
  const L1_NA = 20;
  const L1_NB = 2000;
  const L1_SD_A = Math.sqrt(L1_P * (1 - L1_P) / L1_NA);
  const L1_SD_B = Math.sqrt(L1_P * (1 - L1_P) / L1_NB);
  const L1_FACTOR = Math.sqrt(L1_NB / L1_NA);
  const L1_DESK_B = 280 / L1_NB;
  const L1_HALF_B = Z * Math.sqrt(L1_DESK_B * (1 - L1_DESK_B) / L1_NB);
  const L1_TRADES = 400;
  const L1_S = 3;
  const L1_SE_MEAN = L1_S / Math.sqrt(L1_TRADES);
  const L1_NH_K = 36;
  const L1_NH_N = 400;
  const L1_NH_P = L1_NH_K / L1_NH_N;
  const L1_NH_SE = Math.sqrt(L1_NH_P * (1 - L1_NH_P) / L1_NH_N);
  // Quotes needed for a standard error of at most 0.01 at p = 0.15: p(1 − p)/0.01², exactly 1275.
  const L1_PLAN = Math.ceil(Math.round(L1_P * (1 - L1_P) / 0.0001 * 1e6) / 1e6);

  // Many desks, each watching n quotes with true fill probability 0.15: the estimates p̂ = k/n as a histogram.
  function deskSim(el, api) {
    const TARGET = 200;
    const runs = { 20: [], 2000: [] };
    let n = L1_NA;
    const seg = SL.ui.segmented({
      label: L('Quotes pro Desk', 'Quotes per desk'),
      options: [{ value: L1_NA, label: 'n = 20' }, { value: L1_NB, label: L('n = 2000', 'n = 2,000') }],
      value: n,
      onChange: (v) => { n = v; draw(); }
    });
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const goal = h('p', { class: 'sim-goal' });
    el.append(seg.el, simButtons([[L('100 Desks', '100 desks'), () => run(100), true], [L('1 Desk', '1 desk'), () => run(1)]]), box,
      SL.ui.legend([{ cls: 'c-emp', label: L('Anteil der Desks mit dieser Schätzung p̂', 'share of desks with this estimate p̂') }, { cls: 'c-theory', label: L('wahres p = 0,15', 'true p = 0.15') }]),
      stats, goal);

    function run(m) {
      for (let d = 0; d < m; d += 1) {
        let k = 0;
        for (let i = 0; i < n; i += 1) if (api.rng.bernoulli(L1_P)) k += 1;
        runs[n].push(k / n);
      }
      draw();
      if (runs[L1_NA].length >= TARGET) api.done();
    }

    function draw() {
      clear(box);
      const values = runs[n];
      const w = n === L1_NA ? 0.05 : 0.005;
      const items = values.length ? binShares(values, w) : [];
      const top = Math.max(0.1, ...items.map((it) => it.y)) * 1.15;
      SL.Chart(box, { x: [-0.03, 0.6], y: [0, top], height: 190, xLabel: L('geschätzte Fill-Wahrscheinlichkeit p̂', 'estimated fill probability p̂'), yFormat: (v) => pct(v, 0) })
        .bars(items, { cls: 'c-emp', width: w * 0.85 })
        .vline(L1_P, { cls: 'c-theory' });
      const parts = [L1_NA, L1_NB].filter((k) => runs[k].length >= 2).map((k) => L(
        'n = ' + int(k) + ': ' + int(runs[k].length) + ' Desks; Mittelwert der Schätzungen ' + num(S.mean(runs[k]), 3) + '; Standardabweichung ' + num(S.sd(runs[k]), 3),
        'n = ' + int(k) + ': ' + int(runs[k].length) + ' desks; mean of the estimates ' + num(S.mean(runs[k]), 3) + '; standard deviation ' + num(S.sd(runs[k]), 3)));
      stats.textContent = parts.length ? parts.join(' — ') : L('Mittelwert und Standardabweichung erscheinen ab 2 Desks.', 'Mean and standard deviation appear from 2 desks on.');
      setGoal(goal, runs[L1_NA].length, TARGET, 'Desks mit n = 20', 'desks with n = 20');
    }
    draw();
  }

  SL.registerCardLesson({
    id: 'm1-schaetzer',
    area: AREA,
    level: 1,
    order: 1,
    title: L('Schätzer und ihre Streuung', 'Estimators and their spread'),
    minutes: 11,
    cards: [
      {
        type: 'predict',
        body: L('<p>Zwei Desks schätzen, wie oft eine Quote zwei Ticks vom Mittelkurs gefüllt wird. Desk A hat 20 Quotes beobachtet, davon wurden 3 gefüllt: 15 %. Desk B hat 2000 Quotes beobachtet, davon 280 gefüllt: 14 %.</p><p>Morgen zählen beide noch einmal, mit neuen Quotes. Wessen Zahl wird sich stärker ändern?</p>',
          '<p>Two desks estimate how often a quote two ticks from the mid-price gets filled. Desk A watched 20 quotes, 3 of which were filled: 15%. Desk B watched 2,000 quotes, 280 of which were filled: 14%.</p><p>Tomorrow both count again, with new quotes. Whose number will change more?</p>'),
        options: [
          { value: 'a', label: L('Die von Desk A', 'Desk A’s'), why: L('So sehen es die meisten. Aber um wie viel – um einen Prozentpunkt oder um zehn?', 'Most people see it that way. But by how much – one percentage point or ten?') },
          { value: 'b', label: L('Die von Desk B', 'Desk B’s'), why: L('Desk B hat hundertmal so viele Quotes gesehen – ein paar Fills mehr oder weniger fallen bei 2000 kaum ins Gewicht.', 'Desk B saw a hundred times as many quotes – a few fills more or fewer hardly matter out of 2,000.') },
          { value: 'same', label: L('Beide gleich stark', 'Both equally'), why: L('Beide zählen dieselbe Art von Quotes – aber bei 20 Quotes verschiebt schon ein einziger Fill mehr die Zahl um 5 Prozentpunkte.', 'Both count the same kind of quote – but with 20 quotes a single extra fill moves the number by 5 percentage points.') }
        ],
        explain: L('<p>In dieser Lektion misst du, wie stark eine Schätzung von Zählung zu Zählung schwankt – und wie das von der Zahl der Quotes abhängt.</p>',
          '<p>In this lesson you measure how much an estimate varies from count to count – and how that depends on the number of quotes.</p>')
      },
      {
        type: 'number',
        body: L('<p>Desk A: 3 von 20 Quotes wurden gefüllt. Welcher Anteil der Quotes wurde gefüllt?</p>', '<p>Desk A: 3 of 20 quotes were filled. What share of the quotes was filled?</p>'),
        answer: 3 / 20,
        answerText: L('3/20 = 0,15', '3/20 = 0.15'),
        mistakes: [{ value: 17 / 20, message: L('Das ist der Anteil der Quotes, die nicht gefüllt wurden.', 'That is the share of quotes that were not filled.') }],
        explain: L(T`<p>\(\hat p = \tfrac{3}{20} = 0{,}15\). Das Dach heißt „geschätzt“. Die wahre Fill-Wahrscheinlichkeit \(p\) der Quote kennt niemand: \(p\) ist der <strong>Parameter</strong>, eine feste, unbekannte Zahl. \(\hat p\) ist eine <strong>Schätzung</strong> dafür, berechnet aus den Daten.</p>`,
          T`<p>\(\hat p = \tfrac{3}{20} = 0.15\). The hat means “estimated”. Nobody knows the true fill probability \(p\) of the quote: \(p\) is the <strong>parameter</strong>, a fixed, unknown number. \(\hat p\) is an <strong>estimate</strong> of it, computed from the data.</p>`)
      },
      {
        type: 'choice',
        given: L(T`\(\hat p\) ist der Anteil gefüllter Quotes unter 20 beobachteten; die wahre Fill-Wahrscheinlichkeit \(p\) ist fest, aber unbekannt.`,
          T`\(\hat p\) is the share of filled quotes among 20 observed ones; the true fill probability \(p\) is fixed but unknown.`),
        body: L(T`<p>Morgen beobachtet Desk A 20 neue Quotes. Was gilt für das neue \(\hat p\), bevor gezählt ist?</p>`, T`<p>Tomorrow desk A watches 20 new quotes. What holds for the new \(\hat p\) before the count?</p>`),
        options: [
          { value: 'same', label: L('Es ist wieder genau 0,15', 'It is exactly 0.15 again'), why: L('Welche der 20 Quotes gefüllt werden, ist Zufall – also auch ihr Anteil.', 'Which of the 20 quotes get filled is random – and so is their share.') },
          { value: 'p', label: L('Es ist genau das wahre p', 'It is exactly the true p'), why: L('Das wäre schön. Aber auch mit dem wahren p schwankt die Zahl der Fills von Tag zu Tag.', 'That would be nice. But even with the true p the number of fills varies from day to day.') },
          { value: 'random', label: L('Es ist zufällig: Es hängt davon ab, welche Quotes gefüllt werden', 'It is random: it depends on which quotes get filled') }
        ],
        answer: 'random',
        explain: L('<p>Eine Zahl, die aus zufälligen Daten berechnet wird, ist selbst zufällig. Die Rechenregel – hier „gefüllte Quotes geteilt durch alle“ – heißt <strong>Schätzer</strong>. Angewandt auf die heutigen Daten liefert sie einen Schätzwert, morgen einen anderen.</p>',
          '<p>A number computed from random data is itself random. The rule – here “filled quotes divided by all quotes” – is called an <strong>estimator</strong>. Applied to today’s data it gives one estimate, tomorrow another.</p>')
      },
      {
        type: 'choice',
        body: L(T`<p>Ein Schätzer ist jede Rechenregel, die aus den Daten eine Zahl macht. Du hast 25 Spreads notiert und willst den langfristigen mittleren Spread \(\mu\) schätzen. Was ist <strong>kein</strong> Schätzer für \(\mu\)?</p>`,
          T`<p>An estimator is any rule that turns the data into a number. You noted 25 spreads and want to estimate the long-run mean spread \(\mu\). Which of these is <strong>not</strong> an estimator of \(\mu\)?</p>`),
        options: [
          { value: 'mean', label: L('Der Mittelwert der 25 Spreads', 'The mean of the 25 spreads'), why: L('Doch – das ist der naheliegendste Schätzer.', 'It is – the most natural estimator.') },
          { value: 'first', label: L('Einfach der erste notierte Spread', 'Simply the first spread you noted'), why: L('Auch das ist ein Schätzer – ein schlechter, weil er 24 Werte wegwirft. Gut oder schlecht ist eine andere Frage als „Schätzer oder nicht“.', 'That is an estimator too – a poor one, since it throws away 24 values. Good or bad is a different question from “estimator or not”.') },
          { value: 'median', label: L('Der Median der 25 Spreads', 'The median of the 25 spreads'), why: L('Doch: Er wird aus den Daten berechnet.', 'It is: it is computed from the data.') },
          { value: 'mu', label: L('Der wahre langfristige Mittelwert μ', 'The true long-run mean μ') }
        ],
        answer: 'mu',
        explain: L(T`<p>\(\mu\) ist der Parameter selbst – unbekannt und nicht aus den Daten berechenbar. Schätzer gibt es viele. Diese und die nächste Lektion fragen, woran man einen guten erkennt.</p>`,
          T`<p>\(\mu\) is the parameter itself – unknown and not computable from the data. There are many estimators. This lesson and the next ask how to tell a good one.</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Hier kennt das Widget die Wahrheit: \(p = 0{,}15\). Jeder Klick lässt 100 Desks je \(n\) Quotes beobachten, und jeder Desk meldet sein \(\hat p\). Sammle mindestens 200 Desks mit \(n = 20\), dann schalte auf \(n = 2000\) um.</p>`,
          T`<p>Here the widget knows the truth: \(p = 0.15\). Each click lets 100 desks watch \(n\) quotes each, and every desk reports its \(\hat p\). Collect at least 200 desks with \(n = 20\), then switch to \(n = 2000\).</p>`),
        widget: deskSim,
        explain: L(T`<p>Die Balken zeigen die <strong>Stichprobenverteilung</strong> von \(\hat p\): wie sich die Schätzungen über viele Wiederholungen verteilen. Bei \(n = 20\) liegen sie breit um 0,15, bei \(n = 2000\) eng.</p>`,
          T`<p>The bars show the <strong>sampling distribution</strong> of \(\hat p\): how the estimates spread over many repetitions. With \(n = 20\) they scatter widely around 0.15, with \(n = 2000\) tightly.</p>`)
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`Simulation: wahre Fill-Wahrscheinlichkeit 0,15; viele Desks beobachten je 20 Quotes und melden \(\hat p\); angezeigt wurden Mittelwert und Standardabweichung der Schätzungen.`,
          T`Simulation: true fill probability 0.15; many desks each watch 20 quotes and report \(\hat p\); the mean and standard deviation of the estimates were shown.`),
        body: L(T`<p>Wie groß war bei \(n = 20\) ungefähr die Standardabweichung der Schätzungen \(\hat p\)?</p>`, T`<p>Roughly how large was the standard deviation of the estimates \(\hat p\) with \(n = 20\)?</p>`),
        options: [
          { value: 'tiny', label: L('etwa 0,008', 'about 0.008'), why: L('So eng lagen die Schätzungen erst bei 2000 Quotes.', 'The estimates were that tight only with 2,000 quotes.') },
          { value: 'mid', label: L('etwa 0,08', 'about 0.08') },
          { value: 'wide', label: L('etwa 0,3', 'about 0.3'), why: L('So weit streuten die Schätzungen nicht – schau auf die Statistik unter dem Bild.', 'The estimates did not scatter that widely – look at the statistics below the picture.') }
        ],
        answer: 'mid',
        layout: 'grid',
        explain: L('<p>Etwa 0,08, also 8 Prozentpunkte – mehr als die Hälfte der Schätzung selbst. Die Standardabweichung eines Schätzers heißt sein <strong>Standardfehler</strong>.</p>',
          '<p>About 0.08, that is 8 percentage points – more than half of the estimate itself. The standard deviation of an estimator is called its <strong>standard error</strong>.</p>')
      },
      {
        type: 'number',
        body: L(T`<p>Das lässt sich vorhersagen. Die Zahl \(k\) der Fills unter \(n\) Quotes ist binomialverteilt mit Varianz \(np(1-p)\) (Wahrscheinlichkeit 5). Für \(\hat p = k/n\) gilt daher</p>\[\operatorname{Var}(\hat p) = \frac{np(1-p)}{n^2} = \frac{p(1-p)}{n}.\]<p>Wie groß ist die Standardabweichung von \(\hat p\) für \(p = 0{,}15\) und \(n = 20\)?</p>`,
          T`<p>This can be predicted. The number \(k\) of fills among \(n\) quotes is binomial with variance \(np(1-p)\) (Probability 5). For \(\hat p = k/n\) it follows that</p>\[\operatorname{Var}(\hat p) = \frac{np(1-p)}{n^2} = \frac{p(1-p)}{n}.\]<p>What is the standard deviation of \(\hat p\) for \(p = 0.15\) and \(n = 20\)?</p>`),
        answer: L1_SD_A,
        mistakes: [
          { value: L1_P * (1 - L1_P) / L1_NA, message: L('Das ist die Varianz. Die Standardabweichung ist ihre Wurzel.', 'That is the variance. The standard deviation is its square root.') },
          { value: Math.sqrt(L1_P * (1 - L1_P)), message: L('Hier fehlt das n = 20 unter dem Bruchstrich.', 'The n = 20 under the fraction bar is missing here.') },
          { value: L1_P * (1 - L1_P) / Math.sqrt(L1_NA), message: L('Die Wurzel gehört über den ganzen Bruch p(1 − p)/n.', 'The root belongs over the whole fraction p(1 − p)/n.') }
        ],
        scaffold: {
          body: L(T`<p>Wie groß ist \(p(1-p)\) für \(p = 0{,}15\)?</p>`, T`<p>What is \(p(1-p)\) for \(p = 0.15\)?</p>`),
          options: [
            { value: 'a', label: L('0,1275', '0.1275') },
            { value: 'b', label: L('0,0225', '0.0225'), why: L('Das ist p · p. Gesucht ist p mal (1 − p) = 0,15 · 0,85.', 'That is p · p. You need p times (1 − p) = 0.15 · 0.85.') },
            { value: 'c', label: L('0,85', '0.85'), why: L('Das ist nur 1 − p.', 'That is only 1 − p.') }
          ],
          answer: 'a',
          explain: L(T`\(0{,}15 \cdot 0{,}85 = 0{,}1275\).`, T`\(0.15 \cdot 0.85 = 0.1275\).`)
        },
        explain: L(T`<p>\(\sqrt{0{,}1275/20} = \sqrt{0{,}006375} \approx ${tex(L1_SD_A, 3)}\) – wie in der Simulation. Allgemein: \(\operatorname{SD}(\hat p) = \sqrt{p(1-p)/n}\).</p>`,
          T`<p>\(\sqrt{0.1275/20} = \sqrt{0.006375} \approx ${tex(L1_SD_A, 3)}\) – as in the simulation. In general: \(\operatorname{SD}(\hat p) = \sqrt{p(1-p)/n}\).</p>`)
      },
      {
        type: 'number',
        given: L(T`\(\operatorname{SD}(\hat p) = \sqrt{p(1-p)/n}\) mit der wahren Fill-Wahrscheinlichkeit \(p = 0{,}15\).`, T`\(\operatorname{SD}(\hat p) = \sqrt{p(1-p)/n}\) with the true fill probability \(p = 0.15\).`),
        body: L(T`<p>Desk B beobachtet 2000 statt 20 Quotes, also hundertmal so viele. Um welchen Faktor ist die Standardabweichung von \(\hat p\) bei Desk B kleiner als bei Desk A?</p>`,
          T`<p>Desk B watches 2,000 instead of 20 quotes, a hundred times as many. By what factor is the standard deviation of \(\hat p\) smaller for desk B than for desk A?</p>`),
        answer: L1_FACTOR,
        tol: COUNT,
        percentHint: false,
        mistakes: [{ value: L1_NB / L1_NA, message: L('Die Varianz wird hundertmal kleiner – die Standardabweichung nur um die Wurzel daraus.', 'The variance becomes a hundred times smaller – the standard deviation only by its square root.') }],
        scaffold: {
          body: L(T`<p>Um welchen Faktor wird die Varianz \(p(1-p)/n\) kleiner, wenn \(n\) hundertmal so groß wird?</p>`, T`<p>By what factor does the variance \(p(1-p)/n\) shrink when \(n\) becomes a hundred times as large?</p>`),
          options: [{ value: 100, label: '100' }, { value: 10, label: '10', why: L('Die Varianz hat n direkt im Nenner – ohne Wurzel.', 'The variance has n directly in the denominator – without a root.') }, { value: 2000, label: L('2000', '2,000'), why: L('Gefragt ist der Faktor zwischen 20 und 2000 Quotes.', 'The question is about the factor between 20 and 2,000 quotes.') }],
          answer: 100,
          explain: L('Faktor 100 für die Varianz.', 'A factor of 100 for the variance.')
        },
        explain: L(T`<p>\(\sqrt{100} = 10\): \(${tex(L1_SD_A, 3)}\) bei Desk A, \(${tex(L1_SD_B, 4)}\) bei Desk B. Hundertmal so viele Daten machen eine Schätzung nur zehnmal genauer – das \(\sqrt n\)-Gesetz aus Wahrscheinlichkeit 7.</p>`,
          T`<p>\(\sqrt{100} = 10\): \(${tex(L1_SD_A, 3)}\) for desk A, \(${tex(L1_SD_B, 4)}\) for desk B. A hundred times as much data makes an estimate only ten times more precise – the \(\sqrt n\) law from Probability 7.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Dasselbe gilt für jeden Mittelwert: Für \(n\) unabhängige Werte mit Standardabweichung \(\sigma\) ist \(\operatorname{SD}(\bar x) = \sigma/\sqrt n\). Da du \(\sigma\) nicht kennst, setzt du die Standardabweichung \(s\) deiner Daten ein: Standardfehler \(s/\sqrt n\).</p><p>Gewinn pro Trade über 400 Trades: Mittelwert 0,4 Ticks, \(s = 3\) Ticks. Wie groß ist der Standardfehler des Mittelwerts?</p>`,
          T`<p>The same holds for any mean: for \(n\) independent values with standard deviation \(\sigma\), \(\operatorname{SD}(\bar x) = \sigma/\sqrt n\). Since you don’t know \(\sigma\), you plug in the standard deviation \(s\) of your data: standard error \(s/\sqrt n\).</p><p>Profit per trade over 400 trades: mean 0.4 ticks, \(s = 3\) ticks. What is the standard error of the mean?</p>`),
        answer: L1_SE_MEAN,
        unit: L('Ticks', 'ticks'),
        percentHint: false,
        mistakes: [
          { value: L1_S / L1_TRADES, message: L('Teile durch √n = 20, nicht durch n = 400.', 'Divide by √n = 20, not by n = 400.') },
          { value: L1_S, message: L('Das ist die Streuung einzelner Trades. Der Mittelwert streut viel weniger.', 'That is the spread of single trades. The mean varies much less.') },
          { value: L1_S * L1_S / L1_TRADES, message: L('Das ist die Varianz des Mittelwerts. Der Standardfehler ist ihre Wurzel.', 'That is the variance of the mean. The standard error is its square root.') },
          { value: 0.4 / Math.sqrt(L1_TRADES), message: L('Der Standardfehler hängt an der Streuung s, nicht am Mittelwert.', 'The standard error depends on the spread s, not on the mean.') }
        ],
        scaffold: {
          body: L(T`<p>Wie groß ist \(\sqrt{400}\)?</p>`, T`<p>What is \(\sqrt{400}\)?</p>`),
          options: [{ value: 20, label: '20' }, { value: 200, label: '200', why: L('Das ist die Hälfte, nicht die Wurzel.', 'That is half, not the square root.') }, { value: 40, label: '40', why: L('40 · 40 = 1600.', '40 · 40 = 1,600.') }],
          answer: 20,
          explain: L(T`\(20 \cdot 20 = 400\).`, T`\(20 \cdot 20 = 400\).`)
        },
        explain: L(T`<p>\(3/\sqrt{400} = 3/20 = ${tex(L1_SE_MEAN)}\) Ticks. Der Mittelwert 0,4 liegt also etwa \(${tex(0.4 / L1_SE_MEAN, 1)}\) Standardfehler über 0. Ob das Zufall sein kann, prüft Märkte 2.</p>`,
          T`<p>\(3/\sqrt{400} = 3/20 = ${tex(L1_SE_MEAN)}\) ticks. So the mean of 0.4 lies about \(${tex(0.4 / L1_SE_MEAN, 1)}\) standard errors above 0. Whether that can be chance is the subject of Markets 2.</p>`)
      },
      {
        type: 'choice',
        given: L(T`Desk A: 3 Fills bei 20 Quotes, \(\hat p = 0{,}15\), Standardfehler \(\sqrt{0{,}15 \cdot 0{,}85/20} \approx ${tex(L1_SD_A, 2)}\).`,
          T`Desk A: 3 fills in 20 quotes, \(\hat p = 0.15\), standard error \(\sqrt{0.15 \cdot 0.85/20} \approx ${tex(L1_SD_A, 2)}\).`),
        body: L('<p>Ein 95-%-Intervall reicht ungefähr von Schätzwert − 1,96 Standardfehler bis Schätzwert + 1,96 Standardfehler (Wahrscheinlichkeit 8). Desk A will mit seinen 20 Quotes festlegen, wie weit vom Mittelkurs es quotiert. Was folgt daraus?</p>',
          '<p>A 95% interval runs roughly from estimate − 1.96 standard errors to estimate + 1.96 standard errors (Probability 8). Desk A wants to use its 20 quotes to decide how far from the mid-price to quote. What follows?</p>'),
        options: [
          { value: 'fine', label: L('Die Fill-Wahrscheinlichkeit ist auf etwa einen Prozentpunkt genau bekannt', 'The fill probability is known to within about one percentage point'), why: L('So genau ist erst Desk B mit 2000 Quotes. Bei 20 Quotes ist die halbe Breite 1,96 · 0,08 ≈ 0,16.', 'Only desk B with 2,000 quotes is that precise. With 20 quotes the half-width is 1.96 · 0.08 ≈ 0.16.') },
          { value: 'vague', label: L('Sie kann irgendwo zwischen etwa 0 % und 30 % liegen – zu ungenau für die Wahl des Abstands', 'It could be anywhere between about 0% and 30% – too imprecise to choose the distance') },
          { value: 'exact', label: L('Sie ist 15 %, denn so viele Quotes wurden gefüllt', 'It is 15%, because that many quotes were filled'), why: L('15 % ist nur die Schätzung aus diesen 20 Quotes. Morgen kommt eine andere heraus.', '15% is only the estimate from these 20 quotes. Tomorrow will give another.') }
        ],
        answer: 'vague',
        explain: L(T`<p>\(0{,}15 \pm 1{,}96 \cdot ${tex(L1_SD_A, 2)} \approx 0{,}15 \pm ${tex(Z * L1_SD_A, 2)}\). Mit so wenigen Fills ist selbst diese Näherung grob. Desk B kommt auf \(${tex(L1_DESK_B, 2)} \pm ${tex(L1_HALF_B, 3)}\) – damit lässt sich arbeiten. Wer seine Quotes nach einer Fill-Rate ausrichtet, braucht viele beobachtete Quotes.</p>`,
          T`<p>\(0.15 \pm 1.96 \cdot ${tex(L1_SD_A, 2)} \approx 0.15 \pm ${tex(Z * L1_SD_A, 2)}\). With so few fills even this approximation is rough. Desk B gets \(${tex(L1_DESK_B, 2)} \pm ${tex(L1_HALF_B, 3)}\) – something to work with. If you set your quotes by a fill rate, you need many observed quotes.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Bei einem anderen Abstand wurden 36 von 400 Quotes gefüllt. Wie groß ist der Standardfehler von \(\hat p\)?</p>`, T`<p>At another distance, 36 of 400 quotes were filled. What is the standard error of \(\hat p\)?</p>`),
        answer: L1_NH_SE,
        mistakes: distinct(L1_NH_SE, [
          { value: L1_NH_P * (1 - L1_NH_P) / L1_NH_N, message: L('Das ist die Varianz. Der Standardfehler ist ihre Wurzel.', 'That is the variance. The standard error is its square root.') },
          { value: Math.sqrt(L1_NH_P * (1 - L1_NH_P)), message: L('Hier fehlt das n = 400.', 'The n = 400 is missing here.') },
          { value: L1_NH_P / Math.sqrt(L1_NH_N), message: L(T`Unter die Wurzel gehört \(\hat p(1 - \hat p)\), nicht nur \(\hat p\) davor.`, T`\(\hat p(1 - \hat p)\) belongs under the root, not just \(\hat p\) in front of it.`) },
          { value: Math.sqrt(L1_NH_P / L1_NH_N), message: L(T`Der Faktor \(1 - \hat p = 0{,}91\) fehlt unter der Wurzel.`, T`The factor \(1 - \hat p = 0.91\) is missing under the root.`) }
        ]),
        explain: L(T`<p>\(\hat p = 36/400 = 0{,}09\) und \(\text{SE} = \sqrt{0{,}09 \cdot 0{,}91/400} \approx ${tex(L1_NH_SE, 4)}\), also etwa 1,4 Prozentpunkte.</p>`,
          T`<p>\(\hat p = 36/400 = 0.09\) and \(\text{SE} = \sqrt{0.09 \cdot 0.91/400} \approx ${tex(L1_NH_SE, 4)}\), so about 1.4 percentage points.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Die Fill-Wahrscheinlichkeit liegt ungefähr bei 15 %. Wie viele Quotes musst du mindestens beobachten, damit der Standardfehler von \(\hat p\) höchstens einen Prozentpunkt (0,01) beträgt?</p>`,
          T`<p>The fill probability is roughly 15%. How many quotes must you watch at least, so that the standard error of \(\hat p\) is at most one percentage point (0.01)?</p>`),
        answer: L1_PLAN,
        tol: COUNT,
        percentHint: false,
        unit: L('Quotes', 'quotes'),
        mistakes: [
          { value: L1_P * (1 - L1_P) / 0.01, message: L('Die Bedingung ist √(p(1 − p)/n) ≤ 0,01 – quadriere beide Seiten: n ≥ p(1 − p)/0,01².', 'The condition is √(p(1 − p)/n) ≤ 0.01 – square both sides: n ≥ p(1 − p)/0.01².') },
          { value: Math.sqrt(L1_P * (1 - L1_P)) / 0.01, message: L('Quadriere die ganze Bedingung: n ≥ p(1 − p)/0,01², ohne Wurzel.', 'Square the whole condition: n ≥ p(1 − p)/0.01², without a root.') },
          { value: 0.25 / 0.0001, message: L('Das ist der ungünstigste Fall p = 0,5. Hier ist p ≈ 0,15 bekannt.', 'That is the worst case p = 0.5. Here p ≈ 0.15 is known.') }
        ],
        explain: L(T`<p>\(\sqrt{0{,}1275/n} \le 0{,}01 \iff n \ge 0{,}1275/0{,}0001 = ${L1_PLAN}\). Die Genauigkeit wächst nur mit \(\sqrt n\): Für einen Prozentpunkt brauchst du über tausend Quotes.</p>`,
          T`<p>\(\sqrt{0.1275/n} \le 0.01 \iff n \ge 0.1275/0.0001 = ${L1_PLAN}\). Precision grows only with \(\sqrt n\): one percentage point takes more than a thousand quotes.</p>`)
      }
    ]
  });

  // =====================================================================
  // Lesson 2: Bias and variance
  // =====================================================================

  const COIN_VAR = 0.25;
  // Two tosses of a fair 0/1 coin: the variance with divisor n is 0 (HH, TT) or 1/4 (HT, TH).
  const L2_BY_N = [0, 0.25, 0.25, 0];
  const L2_BY_N1 = L2_BY_N.map((v) => v * 2);
  const L2_MEAN_N = sum(L2_BY_N) / 4;
  const L2_MSE_N = sum(L2_BY_N.map((v) => (v - COIN_VAR) * (v - COIN_VAR))) / 4;
  const L2_MSE_N1 = sum(L2_BY_N1.map((v) => (v - COIN_VAR) * (v - COIN_VAR))) / 4;
  const L2_BIAS = 0.3;
  const L2_SD = 0.5;
  const L2_MSE = L2_BIAS * L2_BIAS + L2_SD * L2_SD;
  const DIE_VAR = 35 / 12;
  const L2_NH_A = 0.5 * 0.5;
  const L2_NH_B = 0.2 * 0.2 + 0.3 * 0.3;
  const L2_DATA = [2, -1, 0, 3];
  const L2_S2 = sqDev(L2_DATA) / (L2_DATA.length - 1);

  // Twelve estimates of two estimators on a target: A centred but wide, B tight but off-centre.
  function dartboards(el) {
    const rng = SL.random.createRng(7);
    const box = chartBox(el);
    const width = box.clientWidth || 320;
    const pad = 8;
    // Keep the targets round: the plot's height follows its width.
    const height = Math.round(2 * pad + (width - 2 * pad) * 6.6 / 13.2);
    const chart = SL.Chart(box, { x: [-3.3, 9.9], y: [-3.3, 3.3], height, axes: false, margin: { top: pad, right: pad, bottom: pad, left: pad } });
    const circle = (cx, r) => range(0, 72).map((i) => [cx + r * Math.cos(i * Math.PI / 36), r * Math.sin(i * Math.PI / 36)]);
    [0, 6.6].forEach((cx) => [1, 2, 3].forEach((r) => chart.line(circle(cx, r), { cls: 'c-muted' })));
    const clip = (v) => Math.max(-2.9, Math.min(2.9, v));
    const a = range(1, 12).map(() => [clip(1.15 * rng.normal()), clip(1.15 * rng.normal())]);
    const b = range(1, 12).map(() => [6.6 + 0.85 + 0.3 * rng.normal(), 0.55 + 0.3 * rng.normal()]);
    chart.dots([[0, 0], [6.6, 0]], { cls: 'c-theory', r: 3 });
    chart.dots(a, { cls: 'c-emp', r: 4 });
    chart.dots(b, { cls: 'c-alt', r: 4 });
    chart.text(-3.1, 2.9, 'A', { anchor: 'start' });
    chart.text(3.5, 2.9, 'B', { anchor: 'start' });
    el.appendChild(SL.ui.legend([{ cls: 'c-emp', label: L('Schätzer A', 'estimator A') }, { cls: 'c-alt', label: L('Schätzer B', 'estimator B') }, { cls: 'c-theory', label: L('wahrer Wert', 'true value') }]));
  }

  // Samples of n die rolls; both variance versions averaged over all samples against the true 35/12.
  function varianceSim(el, api) {
    const TARGET = 500;
    const N0 = 5;
    let n = N0;
    let last = null;
    const tally = {};
    const slider = SL.ui.slider({ label: L('Würfe pro Stichprobe n', 'Rolls per sample n'), min: 2, max: 10, step: 1, value: n, format: (v) => String(v), onInput: (v) => { n = v; last = null; draw(); } });
    const recent = h('div', { class: 'sim-last', 'aria-live': 'polite' });
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats' });
    const goal = h('p', { class: 'sim-goal' });
    el.append(h('div', { class: 'controls' }, slider.el),
      simButtons([[L('100 Stichproben', '100 samples'), () => run(100), true], [L('1 Stichprobe', '1 sample'), () => run(1)]]),
      recent, box,
      SL.ui.legend([{ cls: 'c-emp', label: L('Mittel der Schätzungen', 'mean of the estimates') }, { cls: 'c-theory', label: L('wahre Varianz 35/12 ≈ 2,92', 'true variance 35/12 ≈ 2.92') }]),
      stats, goal);

    function run(m) {
      const t = tally[n] || (tally[n] = { count: 0, byN: 0, byN1: 0 });
      for (let j = 0; j < m; j += 1) {
        const xs = range(1, n).map(() => api.rng.int(1, 6));
        const ss = sqDev(xs);
        t.byN += ss / n;
        t.byN1 += ss / (n - 1);
        t.count += 1;
        last = xs;
      }
      draw();
      if (tally[N0] && tally[N0].count >= TARGET) api.done();
    }

    function draw() {
      clear(recent);
      if (last) {
        const ss = sqDev(last);
        recent.append(h('span', { class: 'muted small' }, L('Letzte Stichprobe:', 'Last sample:')), W.dice(last),
          h('span', { class: 'muted small' }, L('÷ n: ' + num(ss / n, 2) + '; ÷ (n − 1): ' + num(ss / (n - 1), 2), '÷ n: ' + num(ss / n, 2) + '; ÷ (n − 1): ' + num(ss / (n - 1), 2))));
      }
      const t = tally[n];
      const items = t ? [{ x: 1, y: t.byN / t.count }, { x: 2, y: t.byN1 / t.count }] : [];
      clear(box);
      SL.Chart(box, { x: [0.4, 2.6], y: [0, 4], height: 190, xTicks: [1, 2], xFormat: (v) => (v === 1 ? L('geteilt durch n', 'divided by n') : L('geteilt durch n − 1', 'divided by n − 1')), yLabel: L('Mittel', 'mean') })
        .bars(items, { cls: 'c-emp', width: 0.5 })
        .hline(DIE_VAR, { cls: 'c-theory', label: num(DIE_VAR, 2) });
      stats.textContent = t
        ? L('n = ' + n + ': ' + int(t.count) + ' Stichproben; Mittel geteilt durch n: ' + num(t.byN / t.count, 2) + '; geteilt durch n − 1: ' + num(t.byN1 / t.count, 2) + '; wahr: ' + num(DIE_VAR, 2),
          'n = ' + n + ': ' + int(t.count) + ' samples; mean divided by n: ' + num(t.byN / t.count, 2) + '; divided by n − 1: ' + num(t.byN1 / t.count, 2) + '; true: ' + num(DIE_VAR, 2))
        : L('Noch keine Stichprobe mit n = ' + n + '.', 'No sample with n = ' + n + ' yet.');
      setGoal(goal, tally[N0] ? tally[N0].count : 0, TARGET, 'Stichproben mit n = 5', 'samples with n = 5');
    }
    draw();
  }

  const COIN_GIVEN = L('Eine faire Münze liefert 1 (Kopf) oder 0 (Zahl); ihre wahre Varianz ist 0,25. Sie wird zweimal geworfen.',
    'A fair coin gives 1 (heads) or 0 (tails); its true variance is 0.25. It is tossed twice.');

  SL.registerCardLesson({
    id: 'm1-bias',
    area: AREA,
    level: 1,
    order: 2,
    title: L('Verzerrung und Varianz', 'Bias and variance'),
    minutes: 11,
    cards: [
      {
        type: 'predict',
        body: L('<p>Zwei Schätzer wurden je zwölfmal auf neue Daten angewandt. Jeder Punkt ist eine Schätzung, die Mitte der Scheibe ist der wahre Wert. Welchen Schätzer hättest du lieber?</p>',
          '<p>Two estimators were each applied to fresh data twelve times. Each dot is one estimate, the centre of the target is the true value. Which estimator would you rather have?</p>'),
        widget: dartboards,
        options: [
          { value: 'a', label: L('A: im Mittel genau in der Mitte, aber weit gestreut', 'A: centred on average, but widely scattered'), why: L('Im Mittel stimmt A. Bei einer einzelnen Schätzung hilft dir das aber wenig, wenn sie weit danebenliegen kann.', 'A is right on average. But that helps little with a single estimate if it can land far off.') },
          { value: 'b', label: L('B: eng beisammen, aber neben der Mitte', 'B: tightly grouped, but off-centre'), why: L('B liegt fast immer nah dran – nur nie genau in der Mitte. Ob das besser ist, hängt davon ab, wie weit daneben.', 'B is almost always close – just never exactly in the centre. Whether that is better depends on how far off it is.') },
          { value: 'depends', label: L('Kommt darauf an', 'It depends'), why: L('Es kommt darauf an, wie groß Versatz und Streuung sind. Diese Lektion macht daraus eine Zahl.', 'It depends on how large the offset and the scatter are. This lesson turns that into a number.') }
        ],
        explain: L('<p>A ist <strong>erwartungstreu</strong>: im Mittel richtig, aber stark gestreut. B ist <strong>verzerrt</strong>: im Mittel daneben, aber stabil. Am Ende der Lektion vergleichst du beides in einer einzigen Zahl.</p>',
          '<p>A is <strong>unbiased</strong>: right on average, but widely scattered. B is <strong>biased</strong>: off on average, but stable. By the end of the lesson you compare both with a single number.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Ein Kollege schätzt den mittleren Spread eines Tages immer aus der hektischsten Minute des Tages, in der der Spread am größten ist. Liegt seine Schätzung über viele Tage im Mittel richtig?</p>',
          '<p>A colleague always estimates a day’s mean spread from the most hectic minute of the day, when the spread is widest. Over many days, is his estimate right on average?</p>'),
        options: [
          { value: 'yes', label: L('Ja – Zufallsfehler gleichen sich über viele Tage aus', 'Yes – random errors cancel out over many days'), why: L('Zufällige Fehler gleichen sich aus, ein Fehler, der immer in dieselbe Richtung zeigt, aber nicht.', 'Random errors cancel out, but an error that always points the same way does not.') },
          { value: 'high', label: L('Nein – sie liegt im Mittel zu hoch', 'No – it is too high on average') },
          { value: 'low', label: L('Nein – sie liegt im Mittel zu niedrig', 'No – it is too low on average'), why: L('Er misst ausgerechnet dann, wenn der Spread am größten ist.', 'He measures exactly when the spread is widest.') }
        ],
        answer: 'high',
        explain: L(T`<p>Die mittlere Abweichung eines Schätzers \(\hat\theta\) vom wahren Wert \(\theta\) heißt <strong>Verzerrung</strong> oder Bias:</p>\[\text{Bias} = E[\hat\theta] - \theta.\]<p>Ist sie null, heißt der Schätzer <strong>erwartungstreu</strong>. Mehr Tage helfen dem Kollegen nicht: Seine Verzerrung bleibt.</p>`,
          T`<p>The average deviation of an estimator \(\hat\theta\) from the true value \(\theta\) is called its <strong>bias</strong>:</p>\[\text{Bias} = E[\hat\theta] - \theta.\]<p>If it is zero, the estimator is called <strong>unbiased</strong>. More days don’t help the colleague: his bias stays.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Ist der Anteil \(\hat p = k/n\) erwartungstreu für die Fill-Wahrscheinlichkeit \(p\)? Die Zahl \(k\) der Fills unter \(n\) Quotes ist binomialverteilt mit \(E[k] = np\).</p>`,
          T`<p>Is the share \(\hat p = k/n\) an unbiased estimator of the fill probability \(p\)? The number \(k\) of fills among \(n\) quotes is binomial with \(E[k] = np\).</p>`),
        options: [
          { value: 'yes', label: L(T`Ja: \(E[\hat p] = E[k]/n = p\)`, T`Yes: \(E[\hat p] = E[k]/n = p\)`) },
          { value: 'large', label: L('Nur für große n', 'Only for large n'), why: L('Die Rechnung E[k/n] = E[k]/n = p gilt für jedes n, auch für n = 1.', 'The calculation E[k/n] = E[k]/n = p holds for every n, even n = 1.') },
          { value: 'no', label: L('Nein – man müsste durch n − 1 teilen', 'No – you would have to divide by n − 1'), why: L('Beim Anteil nicht. Das n − 1 gehört zu einer anderen Schätzung, der du gleich begegnest.', 'Not for the share. The n − 1 belongs to another estimate that you’ll meet shortly.') }
        ],
        answer: 'yes',
        explain: L(T`<p>Linearität (Wahrscheinlichkeit 4): \(E[k/n] = E[k]/n = np/n = p\). Genauso ist der Mittelwert \(\bar x\) erwartungstreu für \(\mu\). Erwartungstreu heißt aber nicht genau: Bei 20 Quotes und \(p = 0{,}15\) hat \(\hat p\) einen Standardfehler von 8 Prozentpunkten.</p>`,
          T`<p>Linearity (Probability 4): \(E[k/n] = E[k]/n = np/n = p\). In the same way the mean \(\bar x\) is unbiased for \(\mu\). But unbiased does not mean precise: with 20 quotes and \(p = 0.15\), \(\hat p\) has a standard error of 8 percentage points.</p>`)
      },
      {
        type: 'number',
        given: COIN_GIVEN,
        body: L('<p>Jetzt die Varianz. Die beiden Würfe ergeben 1 und 0. Berechne die Varianz dieser Daten als mittlere quadrierte Abweichung vom Mittelwert der Daten.</p>',
          '<p>Now the variance. The two tosses give 1 and 0. Compute the variance of these data as the average squared deviation from the mean of the data.</p>'),
        answer: 0.25,
        percentHint: false,
        hint: L('Der Mittelwert ist 0,5; beide Werte weichen um 0,5 davon ab.', 'The mean is 0.5; both values deviate from it by 0.5.'),
        mistakes: [
          { value: 0.5, message: L('Das ist die Summe der beiden Quadrate. Teile noch durch 2.', 'That is the sum of the two squares. Divide by 2 as well.') },
          { value: 0, message: L('Die beiden Werte sind verschieden, also gibt es Abweichungen vom Mittelwert.', 'The two values differ, so there are deviations from the mean.') }
        ],
        explain: L(T`<p>\(\bar x = 0{,}5\), Abweichungen \(\pm 0{,}5\), Quadrate je \(0{,}25\), Mittel \(0{,}25\). Bei Kopf, Kopf (1 und 1) käme dagegen 0 heraus – keine Abweichung vom eigenen Mittelwert.</p>`,
          T`<p>\(\bar x = 0.5\), deviations \(\pm 0.5\), squares \(0.25\) each, mean \(0.25\). With heads, heads (1 and 1), however, you’d get 0 – no deviation from their own mean.</p>`)
      },
      {
        type: 'number',
        given: L('Faire Münze (1 = Kopf, 0 = Zahl), wahre Varianz 0,25, zwei Würfe. Geschätzt wird die Varianz als mittlere quadrierte Abweichung vom Mittelwert der Daten, also geteilt durch n = 2.',
          'Fair coin (1 = heads, 0 = tails), true variance 0.25, two tosses. The variance is estimated as the average squared deviation from the mean of the data, that is divided by n = 2.'),
        body: L('<p>Die vier gleich wahrscheinlichen Ausgänge ergeben diese Schätzungen: ', '<p>The four equally likely outcomes give these estimates: ') +
          coinHtml('KK') + L(' → 0; ', ' → 0, ') + coinHtml('KZ') + L(' → 0,25; ', ' → 0.25, ') + coinHtml('ZK') + L(' → 0,25; ', ' → 0.25, ') + coinHtml('ZZ') +
          L(' → 0. Welchen Wert hat die Schätzung im Mittel?</p>', ' → 0. What is the estimate on average?</p>'),
        answer: L2_MEAN_N,
        percentHint: false,
        mistakes: [
          { value: COIN_VAR, message: L('Das ist der wahre Wert – die Schätzung trifft ihn im Mittel gerade nicht. Mittle über alle vier Ausgänge.', 'That is the true value – on average the estimate misses it. Average over all four outcomes.') },
          { value: 0.5, message: L('Das ist die Summe. Teile durch die 4 gleich wahrscheinlichen Ausgänge.', 'That is the sum. Divide by the 4 equally likely outcomes.') }
        ],
        scaffold: {
          body: L('<p>Wie viele der vier gleich wahrscheinlichen Ausgänge liefern die Schätzung 0,25?</p>', '<p>How many of the four equally likely outcomes give the estimate 0.25?</p>'),
          options: [{ value: 2, label: '2' }, { value: 1, label: '1', why: L('Kopf-Zahl und Zahl-Kopf sind zwei verschiedene Ausgänge.', 'Heads-tails and tails-heads are two different outcomes.') }, { value: 4, label: '4', why: L('Bei zweimal Kopf oder zweimal Zahl ist die Schätzung 0.', 'With two heads or two tails the estimate is 0.') }],
          answer: 2,
          explain: L('Zwei von vier, also mit Wahrscheinlichkeit ½.', 'Two of four, so with probability ½.')
        },
        explain: L(T`<p>\(\tfrac14\,(0 + 0{,}25 + 0{,}25 + 0) = ${tex(L2_MEAN_N, 3)}\) – nur die Hälfte der wahren Varianz 0,25. Diese Schätzung ist verzerrt: Bias \(= ${tex(L2_MEAN_N, 3)} - 0{,}25 = ${tex(L2_MEAN_N - COIN_VAR, 3)}\).</p>`,
          T`<p>\(\tfrac14\,(0 + 0.25 + 0.25 + 0) = ${tex(L2_MEAN_N, 3)}\) – only half the true variance 0.25. This estimate is biased: bias \(= ${tex(L2_MEAN_N, 3)} - 0.25 = ${tex(L2_MEAN_N - COIN_VAR, 3)}\).</p>`)
      },
      {
        type: 'choice',
        given: L('Faire Münze, wahre Varianz 0,25: Aus zwei Würfen ergibt die mittlere quadrierte Abweichung vom Mittelwert der Daten im Mittel nur 0,125.',
          'Fair coin, true variance 0.25: from two tosses, the average squared deviation from the mean of the data comes out at only 0.125 on average.'),
        body: L('<p>Warum liegt diese Schätzung im Mittel zu niedrig?</p>', '<p>Why is this estimate too low on average?</p>'),
        options: [
          { value: 'fit', label: L('Der Mittelwert der Daten liegt mitten in den Daten – näher an ihnen als der wahre Mittelwert. Die Abweichungen fallen zu klein aus.', 'The mean of the data sits in the middle of the data – closer to them than the true mean. The deviations come out too small.') },
          { value: 'luck', label: L('Pech mit den Würfen – mit anderen Würfen läge sie im Mittel richtig', 'Bad luck with the tosses – with other tosses it would be right on average'), why: L('Gemittelt wurde über alle vier Ausgänge. Das ist kein Pech, sondern der Erwartungswert.', 'The average was taken over all four outcomes. That is not bad luck but the expected value.') },
          { value: 'coin', label: L('Die Münze ist nicht fair', 'The coin is not fair'), why: L('Die Rechnung setzt eine faire Münze voraus – und liefert trotzdem 0,125.', 'The calculation assumes a fair coin – and still gives 0.125.') }
        ],
        answer: 'fit',
        explain: L(T`<p>Vom wahren Mittelwert 0,5 aus gemessen, wichen auch bei zweimal Kopf beide Werte um 0,5 ab. Der Datenmittelwert rückt aber zu den Daten hin. Allgemein gilt für \(n\) unabhängige Werte mit Varianz \(\sigma^2\): \(E\big[\sum (x_i - \bar x)^2\big] = (n-1)\,\sigma^2\). Darum teilt man durch \(n - 1\):</p>\[s^2 = \frac{1}{n-1}\sum_{i=1}^{n} (x_i - \bar x)^2\]<p>ist erwartungstreu und heißt <strong>Stichprobenvarianz</strong>.</p>`,
          T`<p>Measured from the true mean 0.5, both values would deviate by 0.5 even with two heads. But the mean of the data moves towards the data. In general, for \(n\) independent values with variance \(\sigma^2\), \(E\big[\sum (x_i - \bar x)^2\big] = (n-1)\,\sigma^2\). That is why one divides by \(n - 1\):</p>\[s^2 = \frac{1}{n-1}\sum_{i=1}^{n} (x_i - \bar x)^2\]<p>is unbiased and is called the <strong>sample variance</strong>.</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Prüfe es mit einem fairen Würfel, wahre Varianz \(\tfrac{35}{12} \approx 2{,}92\). Jede Stichprobe besteht aus \(n\) Würfen; aus ihr wird die Varianz einmal geteilt durch \(n\) und einmal geteilt durch \(n - 1\) berechnet. Die Balken zeigen das Mittel über alle Stichproben. Sammle mindestens 500 Stichproben mit \(n = 5\).</p>`,
          T`<p>Check it with a fair die, true variance \(\tfrac{35}{12} \approx 2.92\). Each sample consists of \(n\) rolls; from it the variance is computed once divided by \(n\) and once divided by \(n - 1\). The bars show the mean over all samples. Collect at least 500 samples with \(n = 5\).</p>`),
        widget: varianceSim,
        explain: L(T`<p>Die Version „geteilt durch \(n - 1\)“ landet bei 2,92, die andere darunter. Probiere auch \(n = 2\) und \(n = 10\).</p>`,
          T`<p>The version “divided by \(n - 1\)” lands at 2.92, the other one below. Also try \(n = 2\) and \(n = 10\).</p>`)
      },
      {
        type: 'choice',
        replay: true,
        given: L('Simulation: Stichproben aus je 5 Würfen eines fairen Würfels (wahre Varianz 2,92); die Varianz wurde geteilt durch n und geteilt durch n − 1 berechnet und über alle Stichproben gemittelt.',
          'Simulation: samples of 5 rolls each of a fair die (true variance 2.92); the variance was computed divided by n and divided by n − 1 and averaged over all samples.'),
        body: L(T`<p>Wo landete bei \(n = 5\) das Mittel der Version „geteilt durch \(n\)“?</p>`, T`<p>Where did the mean of the version “divided by \(n\)” land with \(n = 5\)?</p>`),
        options: [
          { value: 'true', label: L('bei etwa 2,92', 'at about 2.92'), why: L('Dort landete die Version geteilt durch n − 1.', 'That is where the version divided by n − 1 landed.') },
          { value: 'four5', label: L('bei etwa 2,33', 'at about 2.33') },
          { value: 'half', label: L('bei etwa 1,46', 'at about 1.46'), why: L('So tief liegt sie nur bei n = 2, wo der Faktor ½ ist.', 'It is that low only at n = 2, where the factor is ½.') }
        ],
        answer: 'four5',
        layout: 'grid',
        explain: L(T`<p>Etwa \(\tfrac45 \cdot 2{,}92 \approx ${tex(0.8 * DIE_VAR, 2)}\). Geteilt durch \(n\) liefert im Mittel \(\tfrac{n-1}{n}\,\sigma^2\). Bei \(n = 2\) ist das die Hälfte, bei \(n = 100\) nur noch 1 % zu wenig: Die Verzerrung verschwindet mit wachsendem \(n\).</p>`,
          T`<p>About \(\tfrac45 \cdot 2.92 \approx ${tex(0.8 * DIE_VAR, 2)}\). Dividing by \(n\) gives \(\tfrac{n-1}{n}\,\sigma^2\) on average. At \(n = 2\) that is half, at \(n = 100\) only 1% too little: the bias vanishes as \(n\) grows.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Wie gut ist ein Schätzer insgesamt? Man misst seinen <strong>mittleren quadratischen Fehler</strong></p>\[\text{MSE} = E\big[(\hat\theta - \theta)^2\big] = \text{Bias}^2 + \operatorname{Var}(\hat\theta).\]<p>Ein Schätzer hat Bias 0,3 und Standardabweichung 0,5. Wie groß ist sein MSE?</p>`,
          T`<p>How good is an estimator overall? One measures its <strong>mean squared error</strong></p>\[\text{MSE} = E\big[(\hat\theta - \theta)^2\big] = \text{Bias}^2 + \operatorname{Var}(\hat\theta).\]<p>An estimator has bias 0.3 and standard deviation 0.5. What is its MSE?</p>`),
        answer: L2_MSE,
        percentHint: false,
        mistakes: [
          { value: (L2_BIAS + L2_SD) * (L2_BIAS + L2_SD), message: L('Erst quadrieren, dann addieren: Bias² + Varianz.', 'Square first, then add: bias² + variance.') },
          { value: L2_BIAS + L2_SD * L2_SD, message: L('Der Bias muss quadriert werden.', 'The bias has to be squared.') },
          { value: L2_BIAS * L2_BIAS + L2_SD, message: L('Die Varianz ist das Quadrat der Standardabweichung: 0,25.', 'The variance is the square of the standard deviation: 0.25.') },
          { value: L2_SD * L2_SD, message: L('Das ist nur die Varianz – der Bias fehlt.', 'That is only the variance – the bias is missing.') }
        ],
        scaffold: {
          body: L('<p>Wie groß ist die Varianz bei Standardabweichung 0,5?</p>', '<p>What is the variance for a standard deviation of 0.5?</p>'),
          options: [{ value: 'a', label: L('0,25', '0.25') }, { value: 'b', label: L('0,5', '0.5'), why: L('Das ist die Standardabweichung selbst.', 'That is the standard deviation itself.') }, { value: 'c', label: L('0,71', '0.71'), why: L('Das ist die Wurzel. Die Varianz ist das Quadrat.', 'That is the square root. The variance is the square.') }],
          answer: 'a',
          explain: L(T`\(0{,}5^2 = 0{,}25\).`, T`\(0.5^2 = 0.25\).`)
        },
        explain: L(T`<p>\(0{,}3^2 + 0{,}5^2 = 0{,}09 + 0{,}25 = ${tex(L2_MSE)}\). Warum die Formel gilt: \(\hat\theta - \theta = (\hat\theta - E[\hat\theta]) + \text{Bias}\); beim Quadrieren hat der gemischte Term den Erwartungswert 0. Die Wurzel \(\sqrt{${tex(L2_MSE)}} \approx ${tex(Math.sqrt(L2_MSE), 2)}\) ist ein typischer Fehler in der Einheit der Schätzung.</p>`,
          T`<p>\(0.3^2 + 0.5^2 = 0.09 + 0.25 = ${tex(L2_MSE)}\). Why the formula holds: \(\hat\theta - \theta = (\hat\theta - E[\hat\theta]) + \text{bias}\); when squared, the cross term has expected value 0. The root \(\sqrt{${tex(L2_MSE)}} \approx ${tex(Math.sqrt(L2_MSE), 2)}\) is a typical error in the unit of the estimate.</p>`)
      },
      {
        type: 'number',
        given: L(T`Faire Münze, zwei Würfe, wahre Varianz 0,25. „Geteilt durch \(n\)“ liefert 0 (zweimal dieselbe Seite) oder 0,25 (zwei verschiedene Seiten), je mit Wahrscheinlichkeit ½.`,
          T`Fair coin, two tosses, true variance 0.25. “Divided by \(n\)” gives 0 (the same side twice) or 0.25 (two different sides), each with probability ½.`),
        body: L(T`<p>Die erwartungstreue Version \(s^2\) liefert 0 oder 0,5 – sie liegt also immer um 0,25 daneben, ihr MSE ist \(0{,}25^2 = 0{,}0625\). Wie groß ist der MSE der Version „geteilt durch \(n\)“?</p>`,
          T`<p>The unbiased version \(s^2\) gives 0 or 0.5 – so it is always 0.25 off, and its MSE is \(0.25^2 = 0.0625\). What is the MSE of the version “divided by \(n\)”?</p>`),
        answer: L2_MSE_N,
        percentHint: false,
        mistakes: [
          { value: L2_MSE_N1, message: L('Das ist der MSE von s². Rechne für die Version geteilt durch n: Wie weit liegt sie in jedem Fall daneben?', 'That is the MSE of s². Work it out for the version divided by n: how far off is it in each case?') },
          { value: L2_MEAN_N, message: L('Das ist das Mittel der Schätzung. Der MSE mittelt die quadrierten Fehler.', 'That is the mean of the estimate. The MSE averages the squared errors.') },
          { value: L2_MSE_N / 2, message: L('Das ist nur Bias² (oder nur die Varianz). Der MSE ist beides zusammen.', 'That is only bias² (or only the variance). The MSE is both together.') }
        ],
        scaffold: {
          body: L('<p>Um wie viel liegt die Version „geteilt durch n“ daneben, wenn zweimal dieselbe Seite fällt?</p>', '<p>By how much is the version “divided by n” off when the same side comes up twice?</p>'),
          options: [{ value: 'a', label: L('um 0,25', 'by 0.25') }, { value: 'b', label: L('gar nicht', 'not at all'), why: L('Sie liefert dann 0, der wahre Wert ist 0,25.', 'It then gives 0, while the true value is 0.25.') }, { value: 'c', label: L('um 0,125', 'by 0.125'), why: L('Ihr Bias ist −0,125, also der Fehler im Mittel – nicht der Fehler in diesem Fall.', 'Its bias is −0.125, the error on average – not the error in this case.') }],
          answer: 'a',
          explain: L('Sie liefert 0 statt 0,25. Bei zwei verschiedenen Seiten trifft sie genau.', 'It gives 0 instead of 0.25. With two different sides it is exactly right.')
        },
        explain: L(T`<p>Mit Wahrscheinlichkeit ½ liegt sie um 0,25 daneben, sonst gar nicht: \(\text{MSE} = \tfrac12 \cdot 0{,}25^2 = ${tex(L2_MSE_N, 5)}\). Probe: \(\text{Bias}^2 + \operatorname{Var} = 0{,}125^2 + 0{,}125^2 = ${tex(L2_MSE_N, 5)}\). Der verzerrte Schätzer hat den <em>halben</em> MSE des erwartungstreuen: Verzerrung kann sich lohnen, wenn sie viel Streuung spart.</p>`,
          T`<p>With probability ½ it is off by 0.25, otherwise not at all: \(\text{MSE} = \tfrac12 \cdot 0.25^2 = ${tex(L2_MSE_N, 5)}\). Check: \(\text{bias}^2 + \operatorname{Var} = 0.125^2 + 0.125^2 = ${tex(L2_MSE_N, 5)}\). The biased estimator has <em>half</em> the MSE of the unbiased one: bias can pay off if it saves a lot of scatter.</p>`)
      },
      {
        type: 'choice',
        noHelp: true,
        body: L('<p>Schätzer A ist erwartungstreu mit Standardabweichung 0,5. Schätzer B hat Bias 0,2 und Standardabweichung 0,3. Welcher hat den kleineren mittleren quadratischen Fehler?</p>',
          '<p>Estimator A is unbiased with standard deviation 0.5. Estimator B has bias 0.2 and standard deviation 0.3. Which has the smaller mean squared error?</p>'),
        options: [
          { value: 'a', label: L('A, weil er erwartungstreu ist', 'A, because it is unbiased'), why: L('Erwartungstreu allein entscheidet nicht. Rechne beide aus: Bias² + Standardabweichung².', 'Being unbiased alone does not decide it. Work out both: bias² + standard deviation².') },
          { value: 'b', label: L('B', 'B') },
          { value: 'same', label: L('Beide gleich', 'Both the same'), why: L('Rechne beide aus – sie unterscheiden sich deutlich.', 'Work out both – they differ clearly.') }
        ],
        answer: 'b',
        explain: L(T`<p>\(\text{MSE}_A = 0{,}5^2 = ${tex(L2_NH_A)}\), \(\text{MSE}_B = 0{,}2^2 + 0{,}3^2 = ${tex(L2_NH_B)}\). B gewinnt – wie die enge, versetzte Gruppe vom Anfang der Lektion. Erwartungstreue ist eine schöne Eigenschaft, aber nicht das einzige Ziel.</p>`,
          T`<p>\(\text{MSE}_A = 0.5^2 = ${tex(L2_NH_A)}\), \(\text{MSE}_B = 0.2^2 + 0.3^2 = ${tex(L2_NH_B)}\). B wins – like the tight, off-centre group from the start of the lesson. Unbiasedness is a nice property, but not the only goal.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Die Preisänderungen in vier Minuten waren 2, −1, 0 und 3 Ticks. Wie groß ist die erwartungstreue Stichprobenvarianz \(s^2\)?</p>`,
          T`<p>The price changes over four minutes were 2, −1, 0 and 3 ticks. What is the unbiased sample variance \(s^2\)?</p>`),
        answer: L2_S2,
        percentHint: false,
        mistakes: [
          { value: sqDev(L2_DATA) / L2_DATA.length, message: L('Das ist geteilt durch n = 4. Erwartungstreu ist geteilt durch n − 1 = 3.', 'That is divided by n = 4. The unbiased version divides by n − 1 = 3.') },
          { value: sqDev(L2_DATA), message: L('Das ist die Summe der quadrierten Abweichungen. Teile noch durch n − 1.', 'That is the sum of the squared deviations. Divide by n − 1 as well.') },
          { value: Math.sqrt(L2_S2), message: L('Das ist s. Gefragt ist s².', 'That is s. The question asks for s².') },
          { value: sum(L2_DATA.map((x) => x * x)) / (L2_DATA.length - 1), message: L('Die Abweichungen werden vom Mittelwert 1 aus gemessen, nicht von 0.', 'The deviations are measured from the mean 1, not from 0.') }
        ],
        explain: L(T`<p>\(\bar x = 1\); Abweichungen \(1; -2; -1; 2\); Quadrate \(1 + 4 + 1 + 4 = 10\); \(s^2 = 10/3 \approx ${tex(L2_S2, 3)}\). Geteilt durch 4 wären es 2,5 – im Mittel ein Viertel zu wenig.</p>`,
          T`<p>\(\bar x = 1\); deviations \(1, -2, -1, 2\); squares \(1 + 4 + 1 + 4 = 10\); \(s^2 = 10/3 \approx ${tex(L2_S2, 3)}\). Divided by 4 it would be 2.5 – a quarter too little on average.</p>`)
      }
    ]
  });

  // =====================================================================
  // Lesson 3: The method of moments
  // =====================================================================

  const L3_WAITS = [4, 9, 31, 6, 10];
  const L3_N = L3_WAITS.length;
  const L3_MEAN = sum(L3_WAITS) / L3_N;
  const L3_MAX = Math.max(...L3_WAITS);
  const L3_MOM = 2 * L3_MEAN;
  const L3_CORR = (L3_N + 1) / L3_N * L3_MAX;
  const L3_COUNTS = [3, 5, 2, 4, 6];
  const L3_LAMBDA = sum(L3_COUNTS) / L3_COUNTS.length;
  const L3_GAPS = [4, 10, 6, 12, 8];
  const L3_GAP_MEAN = sum(L3_GAPS) / L3_GAPS.length;
  const L3_GAP_RATE = 60 / L3_GAP_MEAN;
  const L3_JENSEN = (1 / 5 + 1 / 15) / 2;
  const L3_NH_A = 60 / 40;
  const L3_LAT = [2, 7, 5, 3];
  const L3_NH_B = (L3_LAT.length + 1) / L3_LAT.length * Math.max(...L3_LAT);
  // Exact values for n = 5 values, uniform on [0, b = 10]: SD of 2x̄, mean and √MSE of the maximum M, SD of (n+1)/n · M.
  const U_B = 10;
  const U_N = 5;
  const U_SD_MOM = U_B / Math.sqrt(3 * U_N);
  const U_MEAN_MAX = U_N / (U_N + 1) * U_B;
  const U_RMSE_MAX = U_B * Math.sqrt(2 / ((U_N + 1) * (U_N + 2)));
  const U_SD_CORR = U_B / Math.sqrt(U_N * (U_N + 2));
  const WAITS_GIVEN = L('Wartezeiten gleichverteilt zwischen 0 und unbekanntem b Sekunden; fünf Beobachtungen: 4, 9, 31, 6 und 10 Sekunden.',
    'Waiting times uniform between 0 and an unknown b seconds; five observations: 4, 9, 31, 6 and 10 seconds.');

  // Samples of five values, uniform on [0, 10]: three estimators of the upper end b side by side.
  function uniformSim(el, api) {
    const TARGET = 500;
    const est = [
      { key: 'mom', label: L('2 · x̄ (Momentenmethode)', '2 · x̄ (method of moments)'), cls: 'c-emp', values: [], f: (xs) => 2 * S.mean(xs) },
      { key: 'max', label: L('M (größter Wert)', 'M (largest value)'), cls: 'c-alt2', values: [], f: (xs) => Math.max(...xs) },
      { key: 'corr', label: L('6/5 · M (korrigiert)', '6/5 · M (corrected)'), cls: 'c-alt', values: [], f: (xs) => (U_N + 1) / U_N * Math.max(...xs) }
    ];
    const boxes = est.map(() => h('div', { class: 'chart-wrap' }));
    const table = h('div');
    const goal = h('p', { class: 'sim-goal' });
    el.append(simButtons([[L('100 Stichproben', '100 samples'), () => run(100), true], [L('1 Stichprobe', '1 sample'), () => run(1)]]));
    est.forEach((e, i) => el.append(h('div', { class: 'chart-title' }, e.label), boxes[i]));
    el.append(table, goal);

    function run(m) {
      for (let j = 0; j < m; j += 1) {
        const xs = range(1, U_N).map(() => U_B * api.rng.uniform());
        est.forEach((e) => e.values.push(e.f(xs)));
      }
      draw();
      if (est[0].values.length >= TARGET) api.done();
    }

    function draw() {
      const n = est[0].values.length;
      est.forEach((e, i) => {
        clear(boxes[i]);
        const items = n ? binShares(e.values, 0.5) : [];
        SL.Chart(boxes[i], { x: [0, 20.5], y: [0, 0.3], height: 110, yTicks: [0, 0.1, 0.2, 0.3], yFormat: (v) => pct(v, 0), xLabel: i === est.length - 1 ? L('Schätzung von b', 'estimate of b') : undefined })
          .bars(items, { cls: e.cls, width: 0.42 })
          .vline(U_B, { cls: 'c-theory' });
      });
      clear(table);
      if (n >= 2) {
        const rmse = (vs) => Math.sqrt(S.mean(vs.map((v) => (v - U_B) * (v - U_B))));
        table.appendChild(SL.ui.statTable([L('Schätzer', 'Estimator'), L('Mittelwert', 'Mean'), L('Std.-abw.', 'SD'), '√MSE'],
          // Short row names (the chart titles above carry the long ones), so the table fits at 320 px in German too.
          est.map((e) => [e.label.split(' (')[0], num(S.mean(e.values), 2), num(S.sd(e.values), 2), num(rmse(e.values), 2)])));
      } else {
        table.appendChild(h('p', { class: 'sim-stats' }, L('Wahrer Wert b = 10 (senkrechte Linie). Die Tabelle erscheint ab 2 Stichproben.', 'True value b = 10 (vertical line). The table appears from 2 samples on.')));
      }
      setGoal(goal, n, TARGET, 'Stichproben', 'samples');
    }
    draw();
  }

  SL.registerCardLesson({
    id: 'm1-momente',
    area: AREA,
    level: 1,
    order: 3,
    title: L('Die Momentenmethode', 'The method of moments'),
    minutes: 11,
    cards: [
      {
        type: 'estimate',
        body: L(T`<p>Eine Börse hält in festen Abständen von \(b\) Sekunden eine Auktion ab; \(b\) verrät sie nicht. Deine Orders kommen zu zufälligen Zeitpunkten an und warten bis zur nächsten Auktion – gleichverteilt zwischen 0 und \(b\) Sekunden. Fünf Wartezeiten: 4, 9, 31, 6 und 10 Sekunden. Wie groß ist \(b\)? Schätze.</p>`,
          T`<p>An exchange holds an auction at fixed intervals of \(b\) seconds; it doesn’t reveal \(b\). Your orders arrive at random moments and wait for the next auction – uniformly between 0 and \(b\) seconds. Five waiting times: 4, 9, 31, 6 and 10 seconds. How large is \(b\)? Estimate.</p>`),
        slider: { label: L('Dein b', 'Your b'), min: 10, max: 60, step: 1, value: 30, format: (v) => v + ' s' },
        feedback(v) {
          const tip = v < L3_MAX
            ? L(' Moment: Eine Order hat 31 Sekunden gewartet – kann b kleiner sein?', ' Wait: one order waited 31 seconds – can b be smaller than that?')
            : '';
          return L('Dein Tipp: b = <strong>' + v + ' s</strong>. Merk ihn dir – am Ende der Lektion vergleichst du ihn mit zwei Rechenregeln.',
            'Your guess: b = <strong>' + v + ' s</strong>. Remember it – by the end of the lesson you compare it with two rules.') + tip;
        }
      },
      {
        type: 'number',
        body: L(T`<p>Erst etwas Einfacheres. Die Zahl der Marktorders pro Minute ist Poisson-verteilt mit unbekanntem \(\lambda\), und es gilt \(E[N] = \lambda\). In fünf Minuten zählst du 3, 5, 2, 4 und 6 Orders. Wie lautet deine Schätzung für \(\lambda\)?</p>`,
          T`<p>Something simpler first. The number of market orders per minute is Poisson with unknown \(\lambda\), and \(E[N] = \lambda\). In five minutes you count 3, 5, 2, 4 and 6 orders. What is your estimate of \(\lambda\)?</p>`),
        answer: L3_LAMBDA,
        unit: PER_MIN,
        percentHint: false,
        mistakes: [{ value: sum(L3_COUNTS), message: L('Das ist die Gesamtzahl in fünf Minuten. Gefragt ist pro Minute.', 'That is the total in five minutes. The question asks per minute.') }],
        explain: L(T`<p>\(\hat\lambda = \bar x = \tfrac{20}{5} = ${tex(L3_LAMBDA)}\) pro Minute. Das ist die <strong>Momentenmethode</strong>: Setze den theoretischen Mittelwert gleich dem Mittelwert der Daten und löse nach dem Parameter auf. Hier steht \(\lambda\) schon allein: \(\lambda = \bar x\).</p>`,
          T`<p>\(\hat\lambda = \bar x = \tfrac{20}{5} = ${tex(L3_LAMBDA)}\) per minute. This is the <strong>method of moments</strong>: set the theoretical mean equal to the mean of the data and solve for the parameter. Here \(\lambda\) already stands alone: \(\lambda = \bar x\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Die Abstände zwischen Marktorders sind exponentialverteilt mit Rate \(\lambda\); ihr Mittelwert ist \(1/\lambda\) (Wahrscheinlichkeit 6). Der mittlere beobachtete Abstand ist 20 Sekunden. Was liefert die Momentenmethode?</p>`,
          T`<p>The gaps between market orders are exponential with rate \(\lambda\); their mean is \(1/\lambda\) (Probability 6). The mean observed gap is 20 seconds. What does the method of moments give?</p>`),
        options: [
          { value: 'twenty', label: L(T`\(\hat\lambda = 20\) pro Sekunde`, T`\(\hat\lambda = 20\) per second`), why: L('20 Sekunden ist der mittlere Abstand, also 1/λ – nicht λ.', '20 seconds is the mean gap, so 1/λ – not λ.') },
          { value: 'three', label: L(T`\(\hat\lambda = 1/20\) pro Sekunde, also 3 pro Minute`, T`\(\hat\lambda = 1/20\) per second, that is 3 per minute`) },
          { value: 'twentymin', label: L(T`\(\hat\lambda = 20\) pro Minute`, T`\(\hat\lambda = 20\) per minute`), why: L('Bei 20 Orders pro Minute lägen im Mittel nur 3 Sekunden zwischen zwei Orders.', 'At 20 orders per minute only 3 seconds would pass between two orders on average.') }
        ],
        answer: 'three',
        explain: L(T`<p>\(1/\lambda = \bar x\) ergibt \(\hat\lambda = 1/\bar x = 1/20\) pro Sekunde \(= 3\) pro Minute. Achte auf die Einheit: Abstände in Sekunden liefern eine Rate pro Sekunde.</p>`,
          T`<p>\(1/\lambda = \bar x\) gives \(\hat\lambda = 1/\bar x = 1/20\) per second \(= 3\) per minute. Mind the unit: gaps in seconds give a rate per second.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Du misst fünf Abstände zwischen Fills an deiner Quote: 4, 10, 6, 12 und 8 Sekunden. Schätze die Fill-Rate mit der Momentenmethode, <strong>pro Minute</strong>.</p>',
          '<p>You measure five gaps between fills at your quote: 4, 10, 6, 12 and 8 seconds. Estimate the fill rate with the method of moments, <strong>per minute</strong>.</p>'),
        answer: L3_GAP_RATE,
        unit: PER_MIN,
        percentHint: false,
        mistakes: [
          { value: L3_GAP_MEAN, message: L('Das ist der mittlere Abstand in Sekunden, also 1/λ.', 'That is the mean gap in seconds, that is 1/λ.') },
          { value: 1 / L3_GAP_MEAN, message: L('Das ist die Rate pro Sekunde. Gefragt ist pro Minute.', 'That is the rate per second. The question asks per minute.') },
          { value: L3_GAP_MEAN / 60, message: L('Das sind Minuten pro Fill. Die Rate ist der Kehrwert.', 'Those are minutes per fill. The rate is the reciprocal.') }
        ],
        scaffold: {
          body: L('<p>Wie groß ist der mittlere Abstand?</p>', '<p>What is the mean gap?</p>'),
          options: [{ value: 'a', label: L('8 Sekunden', '8 seconds') }, { value: 'b', label: L('40 Sekunden', '40 seconds'), why: L('Das ist die Summe der fünf Abstände.', 'That is the sum of the five gaps.') }, { value: 'c', label: L('6 Sekunden', '6 seconds'), why: L('Addiere alle fünf und teile durch 5.', 'Add all five and divide by 5.') }],
          answer: 'a',
          explain: L('40 / 5 = 8 Sekunden.', '40 / 5 = 8 seconds.')
        },
        explain: L(T`<p>\(\bar x = 40/5 = 8\) s, also \(\hat\lambda = 1/8\) pro Sekunde \(= 60/8 = ${tex(L3_GAP_RATE)}\) pro Minute.</p>`,
          T`<p>\(\bar x = 40/5 = 8\) s, so \(\hat\lambda = 1/8\) per second \(= 60/8 = ${tex(L3_GAP_RATE)}\) per minute.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Ist \(1/\bar x\) erwartungstreu für \(\lambda\)? Ein Gedankenexperiment: Der wahre mittlere Abstand sei 10 s, also \(\lambda = 0{,}1\) pro Sekunde. Dein \(\bar x\) fällt mit Wahrscheinlichkeit ½ auf 5 s und mit ½ auf 15 s – im Mittel also richtig. Welchen Wert hat \(1/\bar x\) im Mittel, pro Sekunde?</p>`,
          T`<p>Is \(1/\bar x\) an unbiased estimator of \(\lambda\)? A thought experiment: the true mean gap is 10 s, so \(\lambda = 0.1\) per second. Your \(\bar x\) comes out at 5 s with probability ½ and at 15 s with probability ½ – right on average. What is \(1/\bar x\) on average, per second?</p>`),
        answer: L3_JENSEN,
        percentHint: false,
        mistakes: [
          { value: 0.1, message: L('Das ist 1 geteilt durch den Mittelwert von x̄. Gefragt ist der Mittelwert von 1/x̄: Bilde erst 1/5 und 1/15, dann das Mittel.', 'That is 1 divided by the mean of x̄. The question asks for the mean of 1/x̄: take 1/5 and 1/15 first, then average.') },
          { value: 2 * L3_JENSEN, message: L('Das ist die Summe 1/5 + 1/15. Jeder Fall hat Wahrscheinlichkeit ½.', 'That is the sum 1/5 + 1/15. Each case has probability ½.') }
        ],
        explain: L(T`<p>\(\tfrac12\big(\tfrac15 + \tfrac1{15}\big) = \tfrac{2}{15} \approx ${tex(L3_JENSEN, 3)}\) – mehr als 0,1. Kleine \(\bar x\) erzeugen große Raten, die das Mittel nach oben ziehen. Obwohl \(\bar x\) erwartungstreu ist, ist \(1/\bar x\) es nicht. Für \(n \ge 2\) unabhängige exponentielle Abstände ist \(1/\bar x\) im Mittel \(\tfrac{n}{n-1}\)-mal zu groß – die Verzerrung verschwindet mit wachsendem \(n\).</p>`,
          T`<p>\(\tfrac12\big(\tfrac15 + \tfrac1{15}\big) = \tfrac{2}{15} \approx ${tex(L3_JENSEN, 3)}\) – more than 0.1. Small values of \(\bar x\) produce large rates that pull the mean up. Although \(\bar x\) is unbiased, \(1/\bar x\) is not. For \(n \ge 2\) independent exponential gaps, \(1/\bar x\) is \(\tfrac{n}{n-1}\) times too large on average – the bias vanishes as \(n\) grows.</p>`)
      },
      {
        type: 'number',
        given: WAITS_GIVEN,
        body: L(T`<p>Zurück zur Auktion. Für die Gleichverteilung zwischen 0 und \(b\) ist \(E[W] = b/2\) (Wahrscheinlichkeit 6). Was liefert die Momentenmethode für \(b\)?</p>`,
          T`<p>Back to the auction. For the uniform distribution between 0 and \(b\), \(E[W] = b/2\) (Probability 6). What does the method of moments give for \(b\)?</p>`),
        answer: L3_MOM,
        unit: SECONDS,
        percentHint: false,
        mistakes: [
          { value: L3_MEAN, message: L('Das ist x̄, also die Schätzung für b/2. Löse nach b auf.', 'That is x̄, the estimate of b/2. Solve for b.') },
          { value: L3_MEAN / 2, message: L('Andersherum: Aus b/2 = x̄ folgt b = 2 · x̄.', 'The other way round: b/2 = x̄ gives b = 2 · x̄.') },
          { value: L3_MAX, message: L('Das ist die größte Wartezeit. Die Momentenmethode benutzt nur den Mittelwert.', 'That is the largest waiting time. The method of moments uses only the mean.') }
        ],
        scaffold: {
          body: L('<p>Welche Gleichung legt die Momentenmethode hier fest?</p>', '<p>Which equation does the method of moments set up here?</p>'),
          options: [
            { value: 'half', label: T`\(b/2 = \bar x\)` },
            { value: 'eq', label: T`\(b = \bar x\)`, why: L('Der theoretische Mittelwert ist b/2, nicht b.', 'The theoretical mean is b/2, not b.') },
            { value: 'max', label: T`\(b = \max(x_i)\)`, why: L('Die Momentenmethode setzt Mittelwerte gleich, nicht Maxima.', 'The method of moments equates means, not maxima.') }
          ],
          answer: 'half',
          explain: L('Theoretischer Mittelwert gleich Mittelwert der Daten.', 'Theoretical mean equals the mean of the data.')
        },
        explain: L(T`<p>\(\bar x = 60/5 = 12\), also \(\hat b = 2\bar x = ${tex(L3_MOM)}\) Sekunden.</p>`, T`<p>\(\bar x = 60/5 = 12\), so \(\hat b = 2\bar x = ${tex(L3_MOM)}\) seconds.</p>`)
      },
      {
        type: 'choice',
        given: L(T`Wartezeiten gleichverteilt zwischen 0 und unbekanntem \(b\) Sekunden; Beobachtungen 4, 9, 31, 6 und 10 Sekunden; die Momentenmethode liefert \(\hat b = 2\bar x = 24\) Sekunden.`,
          T`Waiting times uniform between 0 and an unknown \(b\) seconds; observations 4, 9, 31, 6 and 10 seconds; the method of moments gives \(\hat b = 2\bar x = 24\) seconds.`),
        body: L(T`<p>Was stimmt mit \(\hat b = 24\) nicht?</p>`, T`<p>What is wrong with \(\hat b = 24\)?</p>`),
        options: [
          { value: 'impossible', label: L('Eine Order hat 31 s gewartet, also ist b mindestens 31. Die Schätzung 24 ist unmöglich.', 'One order waited 31 s, so b is at least 31. The estimate 24 is impossible.') },
          { value: 'fine', label: L('Nichts – die Momentenmethode ist hier erwartungstreu', 'Nothing – the method of moments is unbiased here'), why: L('Erwartungstreu ist 2 · x̄ tatsächlich. Trotzdem kann eine einzelne Schätzung unmöglich sein – schau auf die größte Wartezeit.', '2 · x̄ is indeed unbiased. Still, a single estimate can be impossible – look at the largest waiting time.') },
          { value: 'model', label: L('Die Daten können nicht gleichverteilt sein', 'The data cannot be uniform'), why: L('Doch: Unter der Gleichverteilung sind beliebige fünf Werte zwischen 0 und b möglich. Vier kleine neben einem großen sind eher ungewöhnlich, widersprechen dem Modell aber nicht. Unmöglich ist hier nur die Schätzung 24.', 'They can: under a uniform distribution any five values between 0 and b are possible. Four small ones next to a large one are rather unusual, but they do not contradict the model. What is impossible here is only the estimate 24.') }
        ],
        answer: 'impossible',
        explain: L(T`<p>Die größte Beobachtung \(M = \max(x_1, \dots, x_n)\) ist eine harte Untergrenze für \(b\). Der Mittelwert wirft diese Information weg. Die nächste Simulation vergleicht \(2\bar x\) mit Schätzern aus \(M\).</p>`,
          T`<p>The largest observation \(M = \max(x_1, \dots, x_n)\) is a hard lower bound for \(b\). The mean throws this information away. The next simulation compares \(2\bar x\) with estimators built from \(M\).</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Das Widget kennt die Wahrheit: \(b = 10\). Jede Stichprobe besteht aus \(n = 5\) gleichverteilten Werten. Verglichen werden \(2\bar x\), das Maximum \(M\) und das korrigierte Maximum \(\tfrac{n+1}{n}M = \tfrac65 M\). Sammle mindestens 500 Stichproben.</p>`,
          T`<p>The widget knows the truth: \(b = 10\). Each sample consists of \(n = 5\) uniform values. It compares \(2\bar x\), the maximum \(M\) and the corrected maximum \(\tfrac{n+1}{n}M = \tfrac65 M\). Collect at least 500 samples.</p>`),
        widget: uniformSim,
        explain: L(T`<p>\(M\) liegt immer unter 10, \(2\bar x\) streut am weitesten. Die Tabelle zeigt für jeden Schätzer Mittelwert, Standardabweichung und den typischen Fehler \(\sqrt{\text{MSE}}\).</p>`,
          T`<p>\(M\) always lies below 10, \(2\bar x\) scatters most widely. The table shows each estimator’s mean, standard deviation and typical error \(\sqrt{\text{MSE}}\).</p>`)
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`Simulation: viele Stichproben aus je 5 Werten, gleichverteilt zwischen 0 und \(b = 10\); verglichen wurden \(2\bar x\), \(M\) und \(\tfrac65 M\) nach Mittelwert, Standardabweichung und \(\sqrt{\text{MSE}}\).`,
          T`Simulation: many samples of 5 values each, uniform between 0 and \(b = 10\); \(2\bar x\), \(M\) and \(\tfrac65 M\) were compared by mean, standard deviation and \(\sqrt{\text{MSE}}\).`),
        body: L(T`<p>Welcher Schätzer hatte den kleinsten typischen Fehler \(\sqrt{\text{MSE}}\)?</p>`, T`<p>Which estimator had the smallest typical error \(\sqrt{\text{MSE}}\)?</p>`),
        options: [
          { value: 'mom', label: T`\(2\bar x\)`, why: L('Im Mittel richtig, aber am weitesten gestreut – schau auf die Spalte √MSE.', 'Right on average, but the most widely scattered – look at the √MSE column.') },
          { value: 'max', label: T`\(M\)`, why: L('M streut wenig, liegt aber im Mittel bei etwa 8,3 statt 10 – die Verzerrung kostet.', 'M scatters little but averages about 8.3 instead of 10 – the bias costs.') },
          { value: 'corr', label: T`\(\tfrac65 M\)` }
        ],
        answer: 'corr',
        layout: 'grid',
        explain: L(T`<p>Die exakten Werte für \(n = 5\), \(b = 10\): \(2\bar x\) ist erwartungstreu mit Standardabweichung \(b/\sqrt{3n} \approx ${tex(U_SD_MOM, 2)}\). \(M\) hat den Mittelwert \(\tfrac{n}{n+1}\,b \approx ${tex(U_MEAN_MAX, 2)}\) und \(\sqrt{\text{MSE}} \approx ${tex(U_RMSE_MAX, 2)}\) – trotz Verzerrung besser als \(2\bar x\). \(\tfrac65 M\) ist erwartungstreu mit Standardabweichung \(b/\sqrt{n(n+2)} \approx ${tex(U_SD_CORR, 2)}\) – der klare Sieger.</p>`,
          T`<p>The exact values for \(n = 5\), \(b = 10\): \(2\bar x\) is unbiased with standard deviation \(b/\sqrt{3n} \approx ${tex(U_SD_MOM, 2)}\). \(M\) has mean \(\tfrac{n}{n+1}\,b \approx ${tex(U_MEAN_MAX, 2)}\) and \(\sqrt{\text{MSE}} \approx ${tex(U_RMSE_MAX, 2)}\) – better than \(2\bar x\) despite its bias. \(\tfrac65 M\) is unbiased with standard deviation \(b/\sqrt{n(n+2)} \approx ${tex(U_SD_CORR, 2)}\) – the clear winner.</p>`)
      },
      {
        type: 'number',
        given: WAITS_GIVEN,
        body: L(T`<p>Warum der Faktor \(\tfrac{n+1}{n}\)? \(n\) zufällige Punkte zerlegen die Strecke von 0 bis \(b\) in \(n + 1\) Lücken, die im Mittel gleich lang sind. Das Maximum liegt deshalb im Mittel eine Lücke unter \(b\): \(E[M] = \tfrac{n}{n+1}\,b\). Wie groß ist \(\tfrac{n+1}{n}M\) für die Wartezeiten der Auktion?</p>`,
          T`<p>Why the factor \(\tfrac{n+1}{n}\)? \(n\) random points cut the stretch from 0 to \(b\) into \(n + 1\) gaps that are equally long on average. So the maximum lies one gap below \(b\) on average: \(E[M] = \tfrac{n}{n+1}\,b\). What is \(\tfrac{n+1}{n}M\) for the auction’s waiting times?</p>`),
        answer: L3_CORR,
        unit: SECONDS,
        percentHint: false,
        mistakes: [
          { value: L3_MAX, message: L('Das ist M selbst – im Mittel zu klein.', 'That is M itself – too small on average.') },
          { value: L3_MOM, message: L('Das ist 2 · x̄.', 'That is 2 · x̄.') },
          { value: L3_N / (L3_N + 1) * L3_MAX, message: L('Der Faktor ist umgekehrt: (n + 1)/n = 6/5.', 'The factor is the other way round: (n + 1)/n = 6/5.') }
        ],
        explain: L(T`<p>\(\tfrac65 \cdot 31 = ${tex(L3_CORR)}\) Sekunden. Vergleiche mit deinem Tipp vom Anfang. Die Momentenmethode ist schnell und oft gut, aber sie nutzt nur Mittelwerte. Wo eine einzelne Beobachtung viel verrät, wie hier das Maximum, geht es besser.</p>`,
          T`<p>\(\tfrac65 \cdot 31 = ${tex(L3_CORR)}\) seconds. Compare with your guess from the start. The method of moments is quick and often good, but it uses only means. Where a single observation reveals a lot, as the maximum does here, you can do better.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Die Abstände zwischen deinen Fills sind exponentialverteilt und betrugen im Mittel 40 Sekunden. Schätze die Fill-Rate mit der Momentenmethode, pro Minute.</p>',
          '<p>The gaps between your fills are exponential and averaged 40 seconds. Estimate the fill rate with the method of moments, per minute.</p>'),
        answer: L3_NH_A,
        unit: PER_MIN,
        percentHint: false,
        mistakes: [
          { value: 40, message: L('Das ist der mittlere Abstand, also 1/λ.', 'That is the mean gap, that is 1/λ.') },
          { value: 1 / 40, message: L('Das ist die Rate pro Sekunde. Gefragt ist pro Minute.', 'That is the rate per second. The question asks per minute.') },
          { value: 40 / 60, message: L('Das sind Minuten pro Fill. Die Rate ist der Kehrwert.', 'Those are minutes per fill. The rate is the reciprocal.') }
        ],
        explain: L(T`<p>\(\hat\lambda = 1/\bar x = 1/40\) pro Sekunde \(= 60/40 = ${tex(L3_NH_A)}\) pro Minute.</p>`, T`<p>\(\hat\lambda = 1/\bar x = 1/40\) per second \(= 60/40 = ${tex(L3_NH_A)}\) per minute.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Die Bestätigungszeit der Börse ist gleichverteilt zwischen 0 und unbekanntem \(b\) Millisekunden. Vier Messungen: 2, 7, 5 und 3 ms. Wie groß ist die erwartungstreue Schätzung \(\tfrac{n+1}{n}M\)?</p>`,
          T`<p>The exchange’s acknowledgement time is uniform between 0 and an unknown \(b\) milliseconds. Four measurements: 2, 7, 5 and 3 ms. What is the unbiased estimate \(\tfrac{n+1}{n}M\)?</p>`),
        answer: L3_NH_B,
        unit: 'ms',
        percentHint: false,
        mistakes: distinct(L3_NH_B, [
          { value: 2 * sum(L3_LAT) / L3_LAT.length, message: L('Das ist 2 · x̄, die Momentenmethode.', 'That is 2 · x̄, the method of moments.') },
          { value: Math.max(...L3_LAT), message: L('Das ist M selbst – im Mittel zu klein.', 'That is M itself – too small on average.') },
          { value: 6 / 5 * Math.max(...L3_LAT), message: L('Hier ist n = 4, der Faktor also 5/4.', 'Here n = 4, so the factor is 5/4.') }
        ]),
        explain: L(T`<p>\(n = 4\), \(M = 7\): \(\tfrac54 \cdot 7 = ${tex(L3_NH_B)}\) ms. Die Momentenmethode gäbe \(2 \cdot 4{,}25 = 8{,}5\) ms.</p>`,
          T`<p>\(n = 4\), \(M = 7\): \(\tfrac54 \cdot 7 = ${tex(L3_NH_B)}\) ms. The method of moments would give \(2 \cdot 4.25 = 8.5\) ms.</p>`)
      }
    ]
  });

  // =====================================================================
  // Lesson 4: The likelihood
  // =====================================================================

  const binom = (k, n, p) => S.binomialPmf(k, n, p);
  const logLik = (k, n, p) => k * Math.log(p) + (n - k) * Math.log(1 - p);
  const L4_L05 = binom(7, 10, 0.5);
  const L4_L07 = binom(7, 10, 0.7);
  const L4_L01 = binom(7, 10, 0.1);
  const L4_LL07 = logLik(7, 10, 0.7);
  const L4_LL05 = logLik(7, 10, 0.5);
  const L4_RATIO = Math.exp(L4_LL07 - L4_LL05);
  const L4_RATIO_100 = Math.exp(logLik(70, 100, 0.7) - logLik(70, 100, 0.5));
  const L4_NH_A = Math.exp(logLik(4, 5, 0.8) - logLik(4, 5, 0.5));
  const L4_NH_B = logLik(3, 5, 0.6) - logLik(3, 5, 0.4);
  // Mantissa and exponent of the likelihood at p = 0.1, for the explanation.
  const L4_E01 = Math.floor(Math.log10(L4_L01));
  const L4_M01 = L4_L01 / Math.pow(10, L4_E01);

  // The likelihood of k heads in n tosses as a curve, divided by its top; a slider moves p.
  function likelihoodWidget(el) {
    const sets = { small: { k: 7, n: 10 }, big: { k: 70, n: 100 } };
    let key = 'small';
    let p = 0.5;
    const seg = SL.ui.segmented({
      label: L('Daten', 'Data'),
      options: [{ value: 'small', label: L('7 von 10', '7 of 10') }, { value: 'big', label: L('70 von 100', '70 of 100') }],
      value: key,
      onChange: (v) => { key = v; draw(); }
    });
    const slider = SL.ui.slider({ label: 'p', min: 0.01, max: 0.99, step: 0.01, value: p, format: (v) => num(v, 2), onInput: (v) => { p = v; draw(); } });
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    el.append(h('div', { class: 'controls' }, seg.el, slider.el), box,
      SL.ui.legend([{ cls: 'c-emp', label: L('gewählte Daten', 'chosen data') }, { cls: 'c-muted', label: L('die anderen Daten', 'the other data') }]), stats);
    const rel = (d, x) => Math.exp(logLik(d.k, d.n, x) - logLik(d.k, d.n, d.k / d.n));
    const curve = (d) => range(1, 199).map((i) => [i / 200, rel(d, i / 200)]);

    function draw() {
      const d = sets[key];
      const other = sets[key === 'small' ? 'big' : 'small'];
      clear(box);
      SL.Chart(box, { x: [0, 1], y: [0, 1.1], height: 200, yTicks: [0, 0.5, 1], xLabel: L('Wahrscheinlichkeit p für Kopf', 'probability p of heads'), yLabel: L('L(p) / größter Wert', 'L(p) / largest value') })
        .line(curve(other), { cls: 'c-muted' })
        .line(curve(d), { cls: 'c-emp' })
        .dots([[p, rel(d, p)]], { cls: 'c-theory', r: 5 });
      stats.textContent = L('p = ' + num(p, 2) + ': L(p) = ' + sci(binom(d.k, d.n, p)) + '; im Verhältnis zum Gipfel ' + num(rel(d, p), 3),
        'p = ' + num(p, 2) + ': L(p) = ' + sci(binom(d.k, d.n, p)) + '; relative to the peak ' + num(rel(d, p), 3));
    }
    draw();
  }

  SL.registerCardLesson({
    id: 'm1-likelihood',
    area: AREA,
    level: 1,
    order: 4,
    title: L('Die Likelihood', 'The likelihood'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L(T`<p>Eine Münze zeigt in 10 Würfen 7-mal Kopf. Welche Münze würde dieses Ergebnis eher erzeugen: eine faire (\(p = 0{,}5\)) oder eine, die mit \(p = 0{,}7\) Kopf zeigt?</p>`,
          T`<p>A coin shows 7 heads in 10 tosses. Which coin would produce this result more readily: a fair one (\(p = 0.5\)) or one that shows heads with \(p = 0.7\)?</p>`),
        options: [
          { value: 'fair', label: L('Die faire Münze', 'The fair coin'), why: L('Möglich ist das Ergebnis mit beiden Münzen. Die Frage ist, mit welcher es wahrscheinlicher ist.', 'The result is possible with both coins. The question is with which one it is more likely.') },
          { value: 'seven', label: L(T`Die mit \(p = 0{,}7\)`, T`The one with \(p = 0.7\)`), why: L('Das ist die Intuition – gleich rechnest du nach, um wie viel.', 'That is the intuition – next you work out by how much.') },
          { value: 'same', label: L('Beide gleich', 'Both equally'), why: L('Beide können 7 von 10 erzeugen – aber nicht gleich oft.', 'Both can produce 7 out of 10 – but not equally often.') }
        ],
        explain: L('<p>Diese Lektion vergleicht Parameterwerte danach, wie wahrscheinlich sie die beobachteten Daten machen.</p>',
          '<p>This lesson compares parameter values by how likely they make the observed data.</p>')
      },
      {
        type: 'choice',
        body: L(T`<p>Dieselben Daten: 7-mal Kopf in 10 Würfen. Welcher dieser Werte für \(p\) erklärt sie am <strong>schlechtesten</strong>?</p>`,
          T`<p>The same data: 7 heads in 10 tosses. Which of these values of \(p\) explains them <strong>worst</strong>?</p>`),
        options: [
          { value: 1, label: L(T`\(p = 0{,}1\)`, T`\(p = 0.1\)`) },
          { value: 5, label: L(T`\(p = 0{,}5\)`, T`\(p = 0.5\)`), why: L('Bei p = 0,5 sind 7 von 10 nicht ungewöhnlich.', 'With p = 0.5, 7 out of 10 is not unusual.') },
          { value: 7, label: L(T`\(p = 0{,}7\)`, T`\(p = 0.7\)`), why: L('Bei p = 0,7 erwartest du im Mittel genau 7 von 10.', 'With p = 0.7 you expect exactly 7 out of 10 on average.') }
        ],
        answer: 1,
        layout: 'grid',
        explain: L(T`<p>Bei \(p = 0{,}1\) bräuchte es sieben seltene Treffer: Die Wahrscheinlichkeit für 7 von 10 ist dann nur etwa \(${tex(L4_M01, 1)} \cdot 10^{${L4_E01}}\).</p>`,
          T`<p>With \(p = 0.1\) it would take seven rare hits: the probability of 7 out of 10 is then only about \(${tex(L4_M01, 1)} \cdot 10^{${L4_E01}}\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Rechne nach, mit der Binomialverteilung (Wahrscheinlichkeit 5):</p>\[P(7 \text{ von } 10 \mid p) = \binom{10}{7}\, p^7 (1-p)^3, \qquad \binom{10}{7} = 120.\]<p>Wie groß ist diese Wahrscheinlichkeit für \(p = 0{,}5\)?</p>`,
          T`<p>Work it out with the binomial distribution (Probability 5):</p>\[P(7 \text{ of } 10 \mid p) = \binom{10}{7}\, p^7 (1-p)^3, \qquad \binom{10}{7} = 120.\]<p>What is this probability for \(p = 0.5\)?</p>`),
        answer: L4_L05,
        mistakes: [{ value: 1 / 1024, message: L('Das ist die Wahrscheinlichkeit einer einzelnen Folge. Siebenmal Kopf kann in 120 verschiedenen Reihenfolgen kommen.', 'That is the probability of a single sequence. Seven heads can come in 120 different orders.') }],
        scaffold: {
          body: L(T`<p>Wie groß ist \(0{,}5^7 \cdot 0{,}5^3\)?</p>`, T`<p>What is \(0.5^7 \cdot 0.5^3\)?</p>`),
          options: [{ value: 'a', label: T`\(\tfrac{1}{1024}\)` }, { value: 'b', label: T`\(\tfrac{1}{128}\)`, why: L('Das ist nur 0,5⁷. Es kommen noch drei Faktoren 0,5 dazu.', 'That is only 0.5⁷. Three more factors of 0.5 come on top.') }, { value: 'c', label: T`\(\tfrac{1}{10}\)`, why: L('Exponenten addieren sich: 0,5⁷ · 0,5³ = 0,5¹⁰.', 'Exponents add up: 0.5⁷ · 0.5³ = 0.5¹⁰.') }],
          answer: 'a',
          explain: L(T`\(0{,}5^{10} = \tfrac{1}{1024}\).`, T`\(0.5^{10} = \tfrac{1}{1024}\).`)
        },
        explain: L(T`<p>\(120 \cdot 0{,}5^{10} = \tfrac{120}{1024} \approx ${tex(L4_L05, 3)}\).</p>`, T`<p>\(120 \cdot 0.5^{10} = \tfrac{120}{1024} \approx ${tex(L4_L05, 3)}\).</p>`)
      },
      {
        type: 'number',
        given: L(T`\(P(7 \text{ von } 10 \mid p) = 120\,p^7(1-p)^3\); für \(p = 0{,}5\) ergab sich \(${tex(L4_L05, 3)}\).`, T`\(P(7 \text{ of } 10 \mid p) = 120\,p^7(1-p)^3\); for \(p = 0.5\) it came to \(${tex(L4_L05, 3)}\).`),
        body: L(T`<p>Und für \(p = 0{,}7\)?</p>`, T`<p>And for \(p = 0.7\)?</p>`),
        answer: L4_L07,
        mistakes: [
          { value: L4_L07 / 120, message: L('Der Faktor 120 fehlt.', 'The factor 120 is missing.') },
          { value: binom(3, 10, 0.7), message: L(T`Vertauscht: Kopf hat \(p = 0{,}7\) und kam 7-mal, also \(0{,}7^7 \cdot 0{,}3^3\).`, T`Swapped: heads has \(p = 0.7\) and came up 7 times, so \(0.7^7 \cdot 0.3^3\).`) }
        ],
        explain: L(T`<p>\(120 \cdot 0{,}7^7 \cdot 0{,}3^3 \approx ${tex(L4_L07, 3)}\) – gut doppelt so viel wie bei der fairen Münze.</p>`, T`<p>\(120 \cdot 0.7^7 \cdot 0.3^3 \approx ${tex(L4_L07, 3)}\) – more than twice as much as for the fair coin.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Die Wahrscheinlichkeit der beobachteten Daten, als Funktion des Parameters gelesen, heißt <strong>Likelihood</strong>: \(L(p) = P(\text{Daten} \mid p)\). Die Daten stehen fest, \(p\) wird variiert. Bei 7-mal Kopf in 10 Würfen ist \(L(0{,}7) \approx ${tex(L4_L07, 3)}\). Was bedeutet das?</p>`,
          T`<p>The probability of the observed data, read as a function of the parameter, is called the <strong>likelihood</strong>: \(L(p) = P(\text{data} \mid p)\). The data are fixed, \(p\) is varied. With 7 heads in 10 tosses, \(L(0.7) \approx ${tex(L4_L07, 3)}\). What does that mean?</p>`),
        options: [
          { value: 'prob', label: L(T`Mit Wahrscheinlichkeit \(${tex(L4_L07, 3)}\) ist \(p = 0{,}7\)`, T`With probability \(${tex(L4_L07, 3)}\), \(p = 0.7\)`), why: L('Der häufigste Fehler: L ist keine Wahrscheinlichkeit für p. Die Fläche unter der Kurve L(p) von p = 0 bis 1 ist hier nur 1/11, nicht 1 – L ist keine Verteilung für p.', 'The most common mistake: L is not a probability for p. The area under the curve L(p) from p = 0 to 1 is only 1/11 here, not 1 – L is not a distribution for p.') },
          { value: 'data', label: L(T`Wäre \(p = 0{,}7\), dann kämen 7 von 10 mit Wahrscheinlichkeit \(${tex(L4_L07, 3)}\)`, T`If \(p\) were 0.7, 7 out of 10 would come up with probability \(${tex(L4_L07, 3)}\)`) },
          { value: 'share', label: L(T`Der Anteil \(${tex(L4_L07, 3)}\) der Würfe zeigt Kopf`, T`The share \(${tex(L4_L07, 3)}\) of the tosses shows heads`), why: L('Kopf zeigten 70 % der Würfe. Die Likelihood ist eine Wahrscheinlichkeit für das ganze Ergebnis.', 'Heads came up in 70% of the tosses. The likelihood is a probability for the whole result.') }
        ],
        answer: 'data',
        explain: L(T`<p>Die Likelihood vergleicht Erklärungen: \(p = 0{,}7\) macht die Daten etwa \(${tex(L4_RATIO, 1)}\)-mal so wahrscheinlich wie \(p = 0{,}5\). Eine Wahrscheinlichkeit dafür, dass \(p = 0{,}7\) <em>ist</em>, bräuchte zusätzlich die Bayes-Regel und eine Vorab-Verteilung für \(p\) (Wahrscheinlichkeit 3).</p>`,
          T`<p>The likelihood compares explanations: \(p = 0.7\) makes the data about \(${tex(L4_RATIO, 1)}\) times as likely as \(p = 0.5\). A probability that \(p\) <em>is</em> 0.7 would also need Bayes’ rule and a prior distribution for \(p\) (Probability 3).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Hier ist \(L(p)\) für alle \(p\) als Kurve, geteilt durch ihren größten Wert. Bewege den Regler. Bei welchem \(p\) ist die Likelihood am größten?</p>`,
          T`<p>Here is \(L(p)\) for all \(p\) as a curve, divided by its largest value. Move the slider. At which \(p\) is the likelihood largest?</p>`),
        widget: likelihoodWidget,
        options: [
          { value: 5, label: L('0,5', '0.5'), why: L('Dort steigt die Kurve noch – schau auf die Anzeige.', 'The curve is still rising there – look at the readout.') },
          { value: 7, label: L('0,7', '0.7') },
          { value: 8, label: L('0,8', '0.8'), why: L('Rechts von 0,7 fällt die Kurve schon wieder.', 'To the right of 0.7 the curve is already falling again.') }
        ],
        answer: 7,
        layout: 'grid',
        explain: L(T`<p>Bei \(p = 0{,}7\) – dem beobachteten Anteil. Der Wert mit der größten Likelihood heißt <strong>Maximum-Likelihood-Schätzung</strong>. Wie man ihn ausrechnet, ohne zu probieren, zeigt die nächste Lektion.</p>`,
          T`<p>At \(p = 0.7\) – the observed share. The value with the largest likelihood is called the <strong>maximum likelihood estimate</strong>. The next lesson shows how to compute it without trial and error.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Schalte auf 70-mal Kopf in 100 Würfen um (die graue Kurve zeigt dann 7 von 10). Was ändert sich?</p>', '<p>Switch to 70 heads in 100 tosses (the grey curve then shows 7 of 10). What changes?</p>'),
        widget: likelihoodWidget,
        options: [
          { value: 'narrow', label: L('Der Gipfel bleibt bei 0,7, die Kurve wird viel schmaler', 'The peak stays at 0.7, the curve becomes much narrower') },
          { value: 'shift', label: L('Der Gipfel wandert nach rechts', 'The peak moves to the right'), why: L('Der Anteil ist wieder 70 % – der Gipfel bleibt, wo er war.', 'The share is 70% again – the peak stays where it was.') },
          { value: 'wide', label: L('Die Kurve wird breiter', 'The curve becomes wider'), why: L('Mehr Daten schließen mehr Werte von p aus. Schau, wie die Kurve bei 0,5 schon fast null ist.', 'More data rule out more values of p. See how the curve is already almost zero at 0.5.') }
        ],
        answer: 'narrow',
        explain: L(T`<p>Mehr Daten, schärfere Likelihood: Bei 70 von 100 ist \(p = 0{,}7\) etwa \(${tex(Math.round(L4_RATIO_100 / 100) * 100)}\)-mal so plausibel wie \(p = 0{,}5\), bei 7 von 10 nur \(${tex(L4_RATIO, 1)}\)-mal. Die Breite der Kurve schrumpft wie \(1/\sqrt n\) – der Standardfehler aus Lektion 1 in neuer Gestalt.</p>`,
          T`<p>More data, a sharper likelihood: with 70 of 100, \(p = 0.7\) is about \(${tex(Math.round(L4_RATIO_100 / 100) * 100)}\) times as plausible as \(p = 0.5\); with 7 of 10 only \(${tex(L4_RATIO, 1)}\) times. The width of the curve shrinks like \(1/\sqrt n\) – the standard error from lesson 1 in a new form.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Die Würfe sind unabhängig, also ist die Likelihood ein Produkt: ein Faktor \(p\) für jeden Kopf, \(1 - p\) für jede Zahl. Bei 10 000 Würfen wären das 10 000 Faktoren unter 1 – so winzig, dass ein Rechner auf 0 rundet. Der Logarithmus macht aus dem Produkt eine Summe:</p>\[\ell(p) = \ln L(p) = \ln 120 + 7\ln p + 3\ln(1-p).\]<p>Berechne \(7\ln p + 3\ln(1-p)\) für \(p = 0{,}7\).</p>`,
          T`<p>The tosses are independent, so the likelihood is a product: a factor \(p\) for each head, \(1 - p\) for each tail. With 10,000 tosses that would be 10,000 factors below 1 – so tiny that a computer rounds to 0. The logarithm turns the product into a sum:</p>\[\ell(p) = \ln L(p) = \ln 120 + 7\ln p + 3\ln(1-p).\]<p>Compute \(7\ln p + 3\ln(1-p)\) for \(p = 0.7\).</p>`),
        answer: L4_LL07,
        percentHint: false,
        mistakes: [
          { value: logLik(3, 10, 0.7), message: L(T`Vertauscht: \(\ln 0{,}7\) gehört zu den 7 Köpfen, \(\ln 0{,}3\) zu den 3 Zahlen.`, T`Swapped: \(\ln 0.7\) belongs to the 7 heads, \(\ln 0.3\) to the 3 tails.`) },
          { value: Math.log(L4_L07), message: L(T`Das ist \(\ell(0{,}7)\) samt \(\ln 120\). Gefragt war nur \(7\ln p + 3\ln(1-p)\).`, T`That is \(\ell(0.7)\) including \(\ln 120\). Only \(7\ln p + 3\ln(1-p)\) was asked for.`) },
          { value: L4_LL07 / Math.LN10, message: L('Das ist der Zehnerlogarithmus. Gemeint ist der natürliche Logarithmus ln.', 'That is the base-10 logarithm. The natural logarithm ln is meant.') }
        ],
        scaffold: {
          body: L(T`<p>Wie groß ist \(\ln 0{,}7\) ungefähr?</p>`, T`<p>Roughly what is \(\ln 0.7\)?</p>`),
          options: [
            { value: 'a', label: L('−0,357', '−0.357') },
            { value: 'b', label: L('0,357', '0.357'), why: L('Der Logarithmus einer Zahl unter 1 ist negativ.', 'The logarithm of a number below 1 is negative.') },
            { value: 'c', label: L('−0,155', '−0.155'), why: L('Das ist der Zehnerlogarithmus.', 'That is the base-10 logarithm.') }
          ],
          answer: 'a',
          explain: L(T`\(\ln 0{,}7 \approx -0{,}357\), denn \(e^{-0{,}357} \approx 0{,}7\).`, T`\(\ln 0.7 \approx -0.357\), since \(e^{-0.357} \approx 0.7\).`)
        },
        explain: L(T`<p>\(7 \cdot (${tex(Math.log(0.7), 4)}) + 3 \cdot (${tex(Math.log(0.3), 4)}) \approx ${tex(L4_LL07, 3)}\). Für \(p = 0{,}5\) ist es \(10\ln 0{,}5 \approx ${tex(L4_LL05, 3)}\). Größer ist besser, auch bei negativen Zahlen: \(p = 0{,}7\) gewinnt.</p>`,
          T`<p>\(7 \cdot (${tex(Math.log(0.7), 4)}) + 3 \cdot (${tex(Math.log(0.3), 4)}) \approx ${tex(L4_LL07, 3)}\). For \(p = 0.5\) it is \(10\ln 0.5 \approx ${tex(L4_LL05, 3)}\). Larger is better, even for negative numbers: \(p = 0.7\) wins.</p>`)
      },
      {
        type: 'choice',
        given: L(T`\(\ell(p) = \ln 120 + 7\ln p + 3\ln(1-p)\) für 7-mal Kopf in 10 Würfen.`, T`\(\ell(p) = \ln 120 + 7\ln p + 3\ln(1-p)\) for 7 heads in 10 tosses.`),
        body: L(T`<p>Spielt der Summand \(\ln 120\) eine Rolle, wenn du entscheiden willst, welches \(p\) die Daten besser erklärt?</p>`, T`<p>Does the term \(\ln 120\) matter when you want to decide which \(p\) explains the data better?</p>`),
        options: [
          { value: 'no', label: L('Nein – er ist für jedes p derselbe und verschiebt die Kurve nur', 'No – it is the same for every p and only shifts the curve') },
          { value: 'yes', label: L('Ja – ohne ihn stimmen die Wahrscheinlichkeiten nicht', 'Yes – without it the probabilities are wrong'), why: L('Als Wahrscheinlichkeit der Daten braucht man ihn. Beim Vergleich von p-Werten fällt er heraus, weil er nicht von p abhängt.', 'You need it for the probability of the data. When comparing values of p it drops out, because it does not depend on p.') },
          { value: 'some', label: L('Nur für große p', 'Only for large p'), why: L('120 hängt überhaupt nicht von p ab.', '120 does not depend on p at all.') }
        ],
        answer: 'no',
        explain: L(T`<p>Beim Vergleich zählt nur der Unterschied \(\ell(0{,}7) - \ell(0{,}5)\), und darin hebt sich \(\ln 120\) auf. Deshalb lässt man solche Konstanten meist weg.</p>`,
          T`<p>When comparing, only the difference \(\ell(0.7) - \ell(0.5)\) counts, and in it \(\ln 120\) cancels. That is why such constants are usually left out.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Statt mit Logarithmen kannst du auch mit dem <strong>Likelihood-Verhältnis</strong> vergleichen. Bei 7-mal Kopf in 10 Würfen ist</p>\[\frac{L(0{,}7)}{L(0{,}5)} = \frac{0{,}7^7 \cdot 0{,}3^3}{0{,}5^{10}},\]<p>die 120 kürzt sich weg. Wie groß ist das Verhältnis?</p>`,
          T`<p>Instead of logarithms you can also compare with the <strong>likelihood ratio</strong>. With 7 heads in 10 tosses,</p>\[\frac{L(0.7)}{L(0.5)} = \frac{0.7^7 \cdot 0.3^3}{0.5^{10}},\]<p>the 120 cancels. How large is the ratio?</p>`),
        answer: L4_RATIO,
        percentHint: false,
        mistakes: [
          { value: 0.7 / 0.5, message: L('Das ist das Verhältnis für einen einzelnen Kopf. Die Daten bestehen aus 10 Würfen.', 'That is the ratio for a single head. The data consist of 10 tosses.') },
          { value: 1 / L4_RATIO, message: L('Andersherum: L(0,7) steht oben.', 'The other way round: L(0.7) is on top.') }
        ],
        explain: L(T`<p>\(\approx ${tex(L4_RATIO, 2)}\) – derselbe Wert wie \(${tex(L4_L07, 3)}/${tex(L4_L05, 3)}\) und wie \(e^{${tex(L4_LL07, 3)} - (${tex(L4_LL05, 3)})}\). Logarithmen werden subtrahiert, Likelihoods geteilt – beides vergleicht dasselbe.</p>`,
          T`<p>\(\approx ${tex(L4_RATIO, 2)}\) – the same value as \(${tex(L4_L07, 3)}/${tex(L4_L05, 3)}\) and as \(e^{${tex(L4_LL07, 3)} - (${tex(L4_LL05, 3)})}\). Logarithms are subtracted, likelihoods divided – both compare the same thing.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Von 5 Quotes wurden 4 gefüllt, unabhängig voneinander, jede mit Fill-Wahrscheinlichkeit \(p\). Wie groß ist das Likelihood-Verhältnis \(L(0{,}8)/L(0{,}5)\)?</p>`,
          T`<p>Of 5 quotes, 4 were filled, independently of each other, each with fill probability \(p\). What is the likelihood ratio \(L(0.8)/L(0.5)\)?</p>`),
        answer: L4_NH_A,
        percentHint: false,
        mistakes: [
          { value: 0.8 / 0.5, message: L('Das ist das Verhältnis für einen einzelnen Fill. Es gab 4 Fills und 1 ungefüllte Quote.', 'That is the ratio for a single fill. There were 4 fills and 1 unfilled quote.') },
          { value: 1 / L4_NH_A, message: L('Andersherum: L(0,8) steht oben.', 'The other way round: L(0.8) is on top.') },
          { value: Math.pow(0.8 / 0.5, 4), message: L('Die ungefüllte Quote fehlt: Faktor 0,2/0,5.', 'The unfilled quote is missing: a factor of 0.2/0.5.') }
        ],
        explain: L(T`<p>\(\frac{0{,}8^4 \cdot 0{,}2}{0{,}5^5} = \frac{0{,}08192}{0{,}03125} \approx ${tex(L4_NH_A, 3)}\). Der Binomialkoeffizient \(\binom54 = 5\) kürzt sich weg.</p>`,
          T`<p>\(\frac{0.8^4 \cdot 0.2}{0.5^5} = \frac{0.08192}{0.03125} \approx ${tex(L4_NH_A, 3)}\). The binomial coefficient \(\binom54 = 5\) cancels.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Drei von fünf Quotes wurden gefüllt. Berechne den Unterschied der Log-Likelihoods \(\ell(0{,}6) - \ell(0{,}4)\).</p>`, T`<p>Three of five quotes were filled. Compute the difference of the log-likelihoods \(\ell(0.6) - \ell(0.4)\).</p>`),
        answer: L4_NH_B,
        percentHint: false,
        mistakes: [
          { value: Math.exp(L4_NH_B), message: L('Das ist das Verhältnis L(0,6)/L(0,4). Gefragt ist der Unterschied der Logarithmen.', 'That is the ratio L(0.6)/L(0.4). The question asks for the difference of the logarithms.') },
          { value: -L4_NH_B, message: L('Vorzeichen: 0,6 erklärt 3 von 5 besser als 0,4.', 'Mind the sign: 0.6 explains 3 of 5 better than 0.4.') }
        ],
        explain: L(T`<p>\(\ell(0{,}6) - \ell(0{,}4) = 3\ln\tfrac{0{,}6}{0{,}4} + 2\ln\tfrac{0{,}4}{0{,}6} = (3 - 2)\ln 1{,}5 \approx ${tex(L4_NH_B, 3)}\). Das Verhältnis \(L(0{,}6)/L(0{,}4)\) ist entsprechend \(1{,}5\).</p>`,
          T`<p>\(\ell(0.6) - \ell(0.4) = 3\ln\tfrac{0.6}{0.4} + 2\ln\tfrac{0.4}{0.6} = (3 - 2)\ln 1.5 \approx ${tex(L4_NH_B, 3)}\). Correspondingly, the ratio \(L(0.6)/L(0.4)\) is \(1.5\).</p>`)
      }
    ]
  });

  // =====================================================================
  // Lesson 5: Maximum likelihood
  // =====================================================================

  const L5_POI_N = 42;
  const L5_POI_T = 30;
  const L5_POI = L5_POI_N / L5_POI_T;
  const L5_EXP_N = 8;
  const L5_EXP_SUM = 120;
  const L5_EXP = 60 * L5_EXP_N / L5_EXP_SUM;
  const L5_NORMAL = [2, 5, 4, 9];
  const L5_MU = sum(L5_NORMAL) / L5_NORMAL.length;
  const L5_MEDIAN = S.median(L5_NORMAL);
  // Fill counts at two distances, 20 minutes each, and the fitted fill intensity A e^{−κδ}.
  const L5_N1 = 36;
  const L5_N3 = 12;
  const L5_T = 20;
  const L5_KAPPA = Math.log((L5_N1 / L5_T) / (L5_N3 / L5_T)) / (3 - 1);
  const L5_A = (L5_N1 / L5_T) * Math.exp(L5_KAPPA * 1);
  // The simulation's truth and the expected fill counts in 20 minutes at 1 and 3 ticks.
  const K_A = 3;
  const K_KAPPA = 0.5;
  const K_D = [1, 3];
  const K_MEAN = K_D.map((d) => K_A * Math.exp(-K_KAPPA * d) * 20);
  const K_REL = K_MEAN.map((m) => 1 / Math.sqrt(m));
  // Exact standard deviation of κ̂ = ½ ln(N₁/N₃) at T = 20, both counts Poisson; a zero count is left out, as in the widget.
  const K_SD = (() => {
    const pmf = (m, top) => range(1, top).reduce((ps, k) => { ps.push(ps[k - 1] * m / k); return ps; }, [Math.exp(-m)]);
    const p1 = pmf(K_MEAN[0], 120);
    const p3 = pmf(K_MEAN[1], 80);
    let w = 0;
    let s = 0;
    let s2 = 0;
    for (let a = 1; a <= 120; a += 1) {
      for (let b = 1; b <= 80; b += 1) {
        const q = p1[a] * p3[b];
        const v = Math.log(a / b) / (K_D[1] - K_D[0]);
        w += q;
        s += q * v;
        s2 += q * v * v;
      }
    }
    return Math.sqrt(s2 / w - (s / w) * (s / w));
  })();
  const L5_NH_A = (30 + 40) / (1 + 4);
  const L5_NH_A_AVG = (30 / 1 + 40 / 4) / 2;
  const L5_WAITS = [3, 1, 4, 2];
  const L5_NH_B = L5_WAITS.length / sum(L5_WAITS);

  // The likelihood of 12 fills in 50 quotes with its highest point marked; the tangent is left out, since it is the answer.
  function peakPicture(el) {
    const rel = (p) => Math.exp(logLik(12, 50, p) - logLik(12, 50, 0.24));
    SL.Chart(chartBox(el), { x: [0, 0.6], y: [0, 1.15], height: 180, yTicks: [0, 0.5, 1], xLabel: L('Fill-Wahrscheinlichkeit p', 'fill probability p'), yLabel: L('L(p) / größter Wert', 'L(p) / largest value') })
      .line(range(1, 119).map((i) => [i / 200, rel(i / 200)]), { cls: 'c-emp' })
      .dots([[0.24, 1]], { cls: 'c-theory', r: 4 });
  }

  // L(b) for uniform waiting times with largest value 31: zero below 31, falling like b^−5 above.
  function uniformLikelihood(el) {
    const pts = [[20, 0], [L3_MAX, 0], [L3_MAX, 1]].concat(range(1, 58).map((i) => [L3_MAX + i * 0.5, Math.pow(L3_MAX / (L3_MAX + i * 0.5), L3_N)]));
    SL.Chart(chartBox(el), { x: [20, 60], y: [0, 1.15], height: 180, yTicks: [0, 0.5, 1], xLabel: L('b in Sekunden', 'b in seconds'), yLabel: L('L(b) / L(31)', 'L(b) / L(31)') })
      .line(pts, { cls: 'c-emp' })
      .vline(L3_MOM, { cls: 'c-muted', label: L('2x̄ = 24', '2x̄ = 24') });
  }

  // Repeated experiments: T minutes at 1 tick and T minutes at 3 ticks, κ̂ = ln(N₁/N₃)/2, as a histogram.
  function kappaSim(el, api) {
    const TARGET = 100;
    const T0 = 20;
    let T = T0;
    const results = {};
    const seg = SL.ui.segmented({
      label: L('Minuten pro Abstand T', 'Minutes per distance T'),
      options: [10, 20, 40, 80].map((v) => ({ value: v, label: String(v) })),
      value: T,
      onChange: (v) => { T = v; draw(); }
    });
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const goal = h('p', { class: 'sim-goal' });
    el.append(seg.el, simButtons([[L('20 Experimente', '20 experiments'), () => run(20), true], [L('1 Experiment', '1 experiment'), () => run(1)]]), box,
      SL.ui.legend([{ cls: 'c-emp', label: L('Schätzungen κ̂', 'estimates κ̂') }, { cls: 'c-theory', label: L('wahres κ = 0,5', 'true κ = 0.5') }]), stats, goal);

    function run(m) {
      const r = results[T] || (results[T] = { values: [], skipped: 0, last: null });
      for (let j = 0; j < m; j += 1) {
        const n1 = api.rng.poisson(K_A * Math.exp(-K_KAPPA * K_D[0]) * T);
        const n3 = api.rng.poisson(K_A * Math.exp(-K_KAPPA * K_D[1]) * T);
        r.last = [n1, n3];
        if (n1 > 0 && n3 > 0) r.values.push(Math.log(n1 / n3) / (K_D[1] - K_D[0]));
        else r.skipped += 1;
      }
      draw();
      if (results[T0] && results[T0].values.length >= TARGET) api.done();
    }

    function draw() {
      const r = results[T];
      const values = r ? r.values : [];
      const items = values.length ? binShares(values, 0.05) : [];
      clear(box);
      SL.Chart(box, { x: [-0.3, 1.3], y: [0, Math.max(0.1, ...items.map((it) => it.y)) * 1.15], height: 190, xLabel: L('geschätztes κ̂ pro Tick', 'estimated κ̂ per tick'), yFormat: (v) => pct(v, 0) })
        .bars(items, { cls: 'c-emp', width: 0.042 })
        .vline(K_KAPPA, { cls: 'c-theory' });
      const parts = [];
      if (r && r.last) parts.push(L('Letztes Experiment: ' + r.last[0] + ' Fills bei 1 Tick, ' + r.last[1] + ' bei 3 Ticks', 'Last experiment: ' + r.last[0] + ' fills at 1 tick, ' + r.last[1] + ' at 3 ticks'));
      if (values.length >= 2) {
        parts.push(L('T = ' + T + ': ' + values.length + ' Experimente; Mittelwert ' + num(S.mean(values), 2) + '; Standardabweichung ' + num(S.sd(values), 2),
          'T = ' + T + ': ' + values.length + ' experiments; mean ' + num(S.mean(values), 2) + '; standard deviation ' + num(S.sd(values), 2)));
      }
      if (r && r.skipped) parts.push(L(r.skipped + ' ohne Fill bei einem Abstand – dort ist κ̂ nicht bestimmt', r.skipped + ' without a fill at one distance – κ̂ is undefined there'));
      stats.textContent = parts.length ? parts.join('. ') + '.' : L('Noch kein Experiment.', 'No experiment yet.');
      setGoal(goal, results[T0] ? results[T0].values.length : 0, TARGET, 'Experimente mit T = 20', 'experiments with T = 20');
    }
    draw();
  }

  SL.registerCardLesson({
    id: 'm1-mle',
    area: AREA,
    level: 1,
    order: 5,
    title: L('Maximum-Likelihood', 'Maximum likelihood'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L(T`<p>Von 50 Quotes wurden 12 gefüllt. Welche Fill-Wahrscheinlichkeit \(p\) macht diese Daten am wahrscheinlichsten?</p>`, T`<p>Of 50 quotes, 12 were filled. Which fill probability \(p\) makes these data most likely?</p>`),
        options: [
          { value: 'share', label: L(T`\(p = 12/50 = 0{,}24\)`, T`\(p = 12/50 = 0.24\)`), why: L('Die naheliegende Vermutung – in dieser Lektion beweist du sie mit der Ableitung.', 'The natural guess – in this lesson you prove it with the derivative.') },
          { value: 'half', label: L(T`\(p = 0{,}5\)`, T`\(p = 0.5\)`), why: L('Bei 0,5 erwartest du 25 Fills, nicht 12.', 'At 0.5 you would expect 25 fills, not 12.') },
          { value: 'other', label: L('Etwas anderes, das man ausrechnen muss', 'Something else that has to be worked out'), why: L('Ausrechnen muss man es tatsächlich – aber das Ergebnis ist schlicht.', 'It does have to be worked out – but the result is simple.') }
        ],
        explain: L('<p>Die <strong>Maximum-Likelihood-Schätzung</strong> ist der Parameterwert, bei dem die Likelihood am größten ist. Du findest ihn wie jeden Gipfel.</p>',
          '<p>The <strong>maximum likelihood estimate</strong> is the parameter value at which the likelihood is largest. You find it like any other peak.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Erinnerung an Werkzeuge 4: Was gilt an der höchsten Stelle einer glatten Kurve, wenn sie nicht am Rand liegt?</p>', '<p>A reminder of Toolkit 4: what holds at the highest point of a smooth curve, if it is not at the edge?</p>'),
        widget: peakPicture,
        options: [
          { value: 'zero', label: L('Die Steigung ist 0', 'The slope is 0') },
          { value: 'steep', label: L('Die Steigung ist am größten', 'The slope is largest'), why: L('Am steilsten ist es an den Flanken, nicht oben.', 'It is steepest on the flanks, not at the top.') },
          { value: 'one', label: L('Der Funktionswert ist 1', 'The value is 1'), why: L('Eine Likelihood ist meist viel kleiner als 1, auch am Gipfel. Das Bild zeigt sie geteilt durch ihren größten Wert.', 'A likelihood is usually much smaller than 1, even at its peak. The picture shows it divided by its largest value.') }
        ],
        answer: 'zero',
        explain: L(T`<p>Am Gipfel ist die Tangente waagrecht: \(\ell'(p) = 0\). Weil \(\ln\) wachsend ist, haben \(L\) und \(\ell = \ln L\) ihren Gipfel an derselben Stelle – und \(\ell\), eine Summe, lässt sich viel leichter ableiten als das Produkt \(L\).</p>`,
          T`<p>At the peak the tangent is horizontal: \(\ell'(p) = 0\). Because \(\ln\) is increasing, \(L\) and \(\ell = \ln L\) have their peak at the same place – and \(\ell\), a sum, is much easier to differentiate than the product \(L\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Bei 7-mal Kopf in 10 Würfen ist, ohne Konstante, \(\ell(p) = 7\ln p + 3\ln(1-p)\). Leite ab und setze \(\ell'(p) = 0\). Für welches \(p\) gilt das?</p>`,
          T`<p>With 7 heads in 10 tosses, leaving out the constant, \(\ell(p) = 7\ln p + 3\ln(1-p)\). Differentiate and set \(\ell'(p) = 0\). For which \(p\) does this hold?</p>`),
        answer: 0.7,
        mistakes: [
          { value: 0.3, message: L('Das ist der Anteil der Zahl-Würfe.', 'That is the share of tails.') },
          { value: 3 / 7, message: L(T`Aus \(\tfrac7p = \tfrac{3}{1-p}\) folgt \(7(1-p) = 3p\), nicht \(p = \tfrac37\).`, T`\(\tfrac7p = \tfrac{3}{1-p}\) gives \(7(1-p) = 3p\), not \(p = \tfrac37\).`) }
        ],
        scaffold: {
          body: L(T`<p>Was ist die Ableitung von \(3\ln(1-p)\) nach \(p\)?</p>`, T`<p>What is the derivative of \(3\ln(1-p)\) with respect to \(p\)?</p>`),
          options: [
            { value: 'a', label: T`\(-\frac{3}{1-p}\)` },
            { value: 'b', label: T`\(\frac{3}{1-p}\)`, why: L('Kettenregel: Die innere Ableitung von 1 − p ist −1.', 'Chain rule: the inner derivative of 1 − p is −1.') },
            { value: 'c', label: T`\(\frac{3}{p}\)`, why: L('Abgeleitet wird ln(1 − p), nicht ln p.', 'You differentiate ln(1 − p), not ln p.') }
          ],
          answer: 'a',
          explain: L(T`\(\big(\ln(1-p)\big)' = \frac{1}{1-p} \cdot (-1)\), also \(\ell'(p) = \frac7p - \frac{3}{1-p}\).`, T`\(\big(\ln(1-p)\big)' = \frac{1}{1-p} \cdot (-1)\), so \(\ell'(p) = \frac7p - \frac{3}{1-p}\).`)
        },
        explain: L(T`<p>\(\frac7p = \frac{3}{1-p} \iff 7(1-p) = 3p \iff 7 = 10p\), also \(\hat p = 0{,}7\). Allgemein liefern \(k\) Erfolge in \(n\) Versuchen \(\hat p = k/n\): Der beobachtete Anteil ist zugleich die Maximum-Likelihood-Schätzung.</p>`,
          T`<p>\(\frac7p = \frac{3}{1-p} \iff 7(1-p) = 3p \iff 7 = 10p\), so \(\hat p = 0.7\). In general, \(k\) successes in \(n\) trials give \(\hat p = k/n\): the observed share is also the maximum likelihood estimate.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Fills kommen als Poisson-Prozess mit Rate \(\lambda\) (Prozesse 1). In \(T = 30\) Minuten zählst du \(N = 42\) Fills. Aus \(P(N) = e^{-\lambda T}\frac{(\lambda T)^N}{N!}\) wird ohne Konstanten</p>\[\ell(\lambda) = N\ln\lambda - \lambda T.\]<p>Für welches \(\lambda\) ist \(\ell'(\lambda) = 0\)?</p>`,
          T`<p>Fills arrive as a Poisson process with rate \(\lambda\) (Processes 1). In \(T = 30\) minutes you count \(N = 42\) fills. From \(P(N) = e^{-\lambda T}\frac{(\lambda T)^N}{N!}\), leaving out constants,</p>\[\ell(\lambda) = N\ln\lambda - \lambda T.\]<p>For which \(\lambda\) is \(\ell'(\lambda) = 0\)?</p>`),
        answer: L5_POI,
        unit: PER_MIN,
        percentHint: false,
        mistakes: [
          { value: L5_POI_T / L5_POI_N, message: L('Andersherum: Aus N/λ = T folgt λ = N/T.', 'The other way round: N/λ = T gives λ = N/T.') },
          { value: L5_POI_N, message: L('Das ist die Anzahl in 30 Minuten, nicht pro Minute.', 'That is the count in 30 minutes, not per minute.') }
        ],
        scaffold: {
          body: L(T`<p>Wie lautet \(\ell'(\lambda)\)?</p>`, T`<p>What is \(\ell'(\lambda)\)?</p>`),
          options: [
            { value: 'a', label: T`\(\frac{N}{\lambda} - T\)` },
            { value: 'b', label: T`\(N\lambda - T\)`, why: L(T`Die Ableitung von \(\ln\lambda\) ist \(1/\lambda\).`, T`The derivative of \(\ln\lambda\) is \(1/\lambda\).`) },
            { value: 'c', label: T`\(\frac{N}{\lambda} - \lambda\)`, why: L(T`Die Ableitung von \(\lambda T\) nach \(\lambda\) ist \(T\).`, T`The derivative of \(\lambda T\) with respect to \(\lambda\) is \(T\).`) }
          ],
          answer: 'a',
          explain: L(T`\((N\ln\lambda)' = N/\lambda\) und \((\lambda T)' = T\).`, T`\((N\ln\lambda)' = N/\lambda\) and \((\lambda T)' = T\).`)
        },
        explain: L(T`<p>\(\frac{N}{\lambda} - T = 0 \Rightarrow \hat\lambda = \frac NT = \frac{42}{30} = ${tex(L5_POI)}\) pro Minute – der Schätzer aus Prozesse 3, jetzt hergeleitet. Sein Standardfehler von dort, \(\sqrt N/T \approx ${tex(Math.sqrt(L5_POI_N) / L5_POI_T, 2)}\), sagt, wie schmal der Gipfel ist.</p>`,
          T`<p>\(\frac{N}{\lambda} - T = 0 \Rightarrow \hat\lambda = \frac NT = \frac{42}{30} = ${tex(L5_POI)}\) per minute – the estimator from Processes 3, now derived. Its standard error from there, \(\sqrt N/T \approx ${tex(Math.sqrt(L5_POI_N) / L5_POI_T, 2)}\), tells how narrow the peak is.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Jetzt die Abstände selbst: \(n\) unabhängige, exponentialverteilte Abstände \(t_1, \dots, t_n\) mit Dichte \(\lambda e^{-\lambda t}\). Bei stetigen Daten ist die Likelihood das Produkt der Dichten, also</p>\[\ell(\lambda) = n\ln\lambda - \lambda\,(t_1 + \dots + t_n).\]<p>Acht Abstände ergeben zusammen 120 Sekunden. Wie groß ist \(\hat\lambda\), pro Minute?</p>`,
          T`<p>Now the gaps themselves: \(n\) independent exponential gaps \(t_1, \dots, t_n\) with density \(\lambda e^{-\lambda t}\). For continuous data the likelihood is the product of the densities, so</p>\[\ell(\lambda) = n\ln\lambda - \lambda\,(t_1 + \dots + t_n).\]<p>Eight gaps add up to 120 seconds. What is \(\hat\lambda\), per minute?</p>`),
        answer: L5_EXP,
        unit: PER_MIN,
        percentHint: false,
        mistakes: [
          { value: L5_EXP_N / L5_EXP_SUM, message: L('Das ist die Rate pro Sekunde. Gefragt ist pro Minute.', 'That is the rate per second. The question asks per minute.') },
          { value: L5_EXP_SUM / L5_EXP_N, message: L('Das ist der mittlere Abstand in Sekunden, also 1/λ.', 'That is the mean gap in seconds, that is 1/λ.') },
          { value: L5_EXP_SUM / L5_EXP_N / 60, message: L('Das sind Minuten pro Fill. Die Rate ist der Kehrwert.', 'Those are minutes per fill. The rate is the reciprocal.') }
        ],
        explain: L(T`<p>\(\ell'(\lambda) = \frac n\lambda - \sum t_i = 0 \Rightarrow \hat\lambda = \frac{n}{\sum t_i} = \frac{8}{120}\) pro Sekunde \(= ${tex(L5_EXP)}\) pro Minute. Das ist \(1/\bar t\): Hier liefern Momentenmethode und Maximum-Likelihood dasselbe.</p>`,
          T`<p>\(\ell'(\lambda) = \frac n\lambda - \sum t_i = 0 \Rightarrow \hat\lambda = \frac{n}{\sum t_i} = \frac{8}{120}\) per second \(= ${tex(L5_EXP)}\) per minute. That is \(1/\bar t\): here the method of moments and maximum likelihood agree.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Normalverteilte Daten mit bekanntem \(\sigma\): Die Dichte ist proportional zu \(e^{-(x-\mu)^2/(2\sigma^2)}\), also</p>\[\ell(\mu) = -\frac{1}{2\sigma^2}\sum_{i=1}^n (x_i - \mu)^2 + \text{Konstante}.\]<p>Die Daten sind 2, 5, 4 und 9. Welches \(\mu\) maximiert \(\ell\)?</p>`,
          T`<p>Normal data with known \(\sigma\): the density is proportional to \(e^{-(x-\mu)^2/(2\sigma^2)}\), so</p>\[\ell(\mu) = -\frac{1}{2\sigma^2}\sum_{i=1}^n (x_i - \mu)^2 + \text{constant}.\]<p>The data are 2, 5, 4 and 9. Which \(\mu\) maximises \(\ell\)?</p>`),
        answer: L5_MU,
        percentHint: false,
        mistakes: [
          { value: L5_MEDIAN, message: L('Das ist der Median. Die Summe der quadrierten Abstände wird beim Mittelwert am kleinsten.', 'That is the median. The sum of squared distances is smallest at the mean.') },
          { value: sum(L5_NORMAL), message: L('Das ist die Summe. Teile durch die Zahl der Werte.', 'That is the sum. Divide by the number of values.') }
        ],
        scaffold: {
          body: L(T`<p>\(\ell(\mu)\) möglichst groß machen heißt …</p>`, T`<p>Making \(\ell(\mu)\) as large as possible means …</p>`),
          options: [
            { value: 'min', label: L(T`… \(\sum (x_i - \mu)^2\) möglichst klein machen`, T`… making \(\sum (x_i - \mu)^2\) as small as possible`) },
            { value: 'max', label: L(T`… \(\sum (x_i - \mu)^2\) möglichst groß machen`, T`… making \(\sum (x_i - \mu)^2\) as large as possible`), why: L('Vor der Summe steht ein Minus.', 'There is a minus sign in front of the sum.') },
            { value: 'sigma', label: L(T`… \(\sigma\) möglichst klein wählen`, T`… choosing \(\sigma\) as small as possible`), why: L('σ ist bekannt. Gesucht ist μ.', 'σ is known. You are looking for μ.') }
          ],
          answer: 'min',
          explain: L(T`Wegen des Minuszeichens: kleinste Summe der Quadrate.`, T`Because of the minus sign: the smallest sum of squares.`)
        },
        explain: L(T`<p>\(\ell'(\mu) = \frac{1}{\sigma^2}\sum (x_i - \mu) = 0 \Rightarrow \sum x_i = n\mu \Rightarrow \hat\mu = \bar x = \tfrac{20}{4} = ${tex(L5_MU)}\). Maximum-Likelihood heißt hier: die quadrierten Abstände minimieren – „kleinste Quadrate“, die dir in Märkte 3 wieder begegnen.</p>`,
          T`<p>\(\ell'(\mu) = \frac{1}{\sigma^2}\sum (x_i - \mu) = 0 \Rightarrow \sum x_i = n\mu \Rightarrow \hat\mu = \bar x = \tfrac{20}{4} = ${tex(L5_MU)}\). Maximum likelihood here means: minimise the squared distances – “least squares”, which you’ll meet again in Markets 3.</p>`)
      },
      {
        type: 'choice',
        given: WAITS_GIVEN,
        body: L(T`<p>Und die Auktion aus Lektion 3? Jede Dichte ist \(1/b\), aber nur, wenn \(b\) mindestens so groß ist wie die Wartezeit, sonst 0. Also ist \(L(b) = (1/b)^5\) für \(b \ge 31\) und \(L(b) = 0\) für \(b < 31\). Wo liegt das Maximum?</p>`,
          T`<p>And the auction from lesson 3? Each density is \(1/b\), but only if \(b\) is at least as large as the waiting time, otherwise 0. So \(L(b) = (1/b)^5\) for \(b \ge 31\) and \(L(b) = 0\) for \(b < 31\). Where is the maximum?</p>`),
        widget: uniformLikelihood,
        options: [
          { value: 31, label: L(T`bei \(b = 31\)`, T`at \(b = 31\)`) },
          { value: 24, label: L(T`bei \(b = 24\), wie bei der Momentenmethode`, T`at \(b = 24\), as with the method of moments`), why: L('Bei b = 24 ist L = 0: Die Wartezeit von 31 Sekunden wäre unmöglich.', 'At b = 24, L = 0: the waiting time of 31 seconds would be impossible.') },
          { value: 37, label: L(T`bei \(b = 37{,}2\)`, T`at \(b = 37.2\)`), why: L('Für b ab 31 fällt (1/b)⁵ – jedes größere b ist schlechter als 31.', 'From b = 31 on, (1/b)⁵ falls – every larger b is worse than 31.') }
        ],
        answer: 31,
        explain: L(T`<p>\(\hat b = M = 31\). Hier ist die Ableitung am Gipfel <em>nicht</em> null: Der Gipfel liegt am Rand, wo die Likelihood springt. Und aus Lektion 3 weißt du: \(M\) ist im Mittel zu klein. Maximum-Likelihood ist nicht automatisch erwartungstreu; erst die Korrektur \(\tfrac{n+1}{n}M\) ist es.</p>`,
          T`<p>\(\hat b = M = 31\). Here the derivative at the peak is <em>not</em> zero: the peak lies at the edge, where the likelihood jumps. And from lesson 3 you know that \(M\) is too small on average. Maximum likelihood is not automatically unbiased; only the correction \(\tfrac{n+1}{n}M\) is.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Ein Ausblick auf Märkte 8: Fills im Abstand \(\delta\) kommen mit Rate \(\lambda(\delta) = A e^{-\kappa\delta}\) (Prozesse 3). Du quotierst 20 Minuten bei \(\delta = 1\) Tick und bekommst 36 Fills, dann 20 Minuten bei \(\delta = 3\) Ticks und bekommst 12. Die geschätzten Raten sind \(N/T\), und es gilt \(\lambda(1)/\lambda(3) = e^{2\kappa}\). Wie groß ist \(\hat\kappa\), pro Tick?</p>`,
          T`<p>A look ahead to Markets 8: fills at distance \(\delta\) arrive at rate \(\lambda(\delta) = A e^{-\kappa\delta}\) (Processes 3). You quote for 20 minutes at \(\delta = 1\) tick and get 36 fills, then 20 minutes at \(\delta = 3\) ticks and get 12. The estimated rates are \(N/T\), and \(\lambda(1)/\lambda(3) = e^{2\kappa}\). What is \(\hat\kappa\), per tick?</p>`),
        answer: L5_KAPPA,
        percentHint: false,
        mistakes: [
          { value: Math.log(L5_N1 / L5_N3), message: L('Der Abstand wächst um 2 Ticks: Teile den Logarithmus noch durch 2.', 'The distance grows by 2 ticks: divide the logarithm by 2 as well.') },
          { value: (L5_N1 / L5_N3) / 2, message: L(T`Aus \(e^{2\kappa} = 3\) folgt \(\kappa = \tfrac{\ln 3}{2}\) – der Logarithmus fehlt.`, T`\(e^{2\kappa} = 3\) gives \(\kappa = \tfrac{\ln 3}{2}\) – the logarithm is missing.`) },
          { value: Math.log(L5_N1 / L5_N3) / 3, message: L('Teile durch den Unterschied der Abstände, 3 − 1 = 2.', 'Divide by the difference of the distances, 3 − 1 = 2.') }
        ],
        scaffold: {
          body: L(T`<p>Wie groß ist das Verhältnis der geschätzten Raten \(\hat\lambda(1)/\hat\lambda(3)\)?</p>`, T`<p>What is the ratio of the estimated rates \(\hat\lambda(1)/\hat\lambda(3)\)?</p>`),
          options: [{ value: 3, label: '3' }, { value: 24, label: '24', why: L('Das ist die Differenz der Fill-Zahlen. Gefragt ist das Verhältnis.', 'That is the difference of the fill counts. The ratio is asked for.') }, { value: 0.33, label: L('1/3', '1/3'), why: L('Andersherum: Die nähere Quote wird öfter gefüllt.', 'The other way round: the closer quote is filled more often.') }],
          answer: 3,
          explain: L(T`\(\frac{36/20}{12/20} = \frac{1{,}8}{0{,}6} = 3\).`, T`\(\frac{36/20}{12/20} = \frac{1.8}{0.6} = 3\).`)
        },
        explain: L(T`<p>\(\hat\lambda(1) = 1{,}8\) und \(\hat\lambda(3) = 0{,}6\) pro Minute, Verhältnis 3. Aus \(e^{2\hat\kappa} = 3\) folgt \(\hat\kappa = \tfrac{\ln 3}{2} \approx ${tex(L5_KAPPA, 3)}\) pro Tick und \(\hat A = 1{,}8\,e^{\hat\kappa} \approx ${tex(L5_A, 2)}\) pro Minute. Mit zwei Abständen und zwei Parametern geht das Modell genau durch beide geschätzten Raten – deshalb sind das auch die Maximum-Likelihood-Schätzungen von \(\kappa\) und \(A\).</p>`,
          T`<p>\(\hat\lambda(1) = 1.8\) and \(\hat\lambda(3) = 0.6\) per minute, a ratio of 3. \(e^{2\hat\kappa} = 3\) gives \(\hat\kappa = \tfrac{\ln 3}{2} \approx ${tex(L5_KAPPA, 3)}\) per tick and \(\hat A = 1.8\,e^{\hat\kappa} \approx ${tex(L5_A, 2)}\) per minute. With two distances and two parameters the model passes exactly through both estimated rates – which is why these are also the maximum likelihood estimates of \(\kappa\) and \(A\).</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Wie genau ist so ein \(\hat\kappa\)? Das Widget kennt die Wahrheit: \(A = 3\) pro Minute, \(\kappa = 0{,}5\) pro Tick. Jedes Experiment quotiert \(T\) Minuten bei 1 Tick und \(T\) Minuten bei 3 Ticks und berechnet \(\hat\kappa = \tfrac12\ln(N_1/N_3)\). Sammle mindestens 100 Experimente mit \(T = 20\) und probiere dann längere Zeiten.</p>`,
          T`<p>How precise is such a \(\hat\kappa\)? The widget knows the truth: \(A = 3\) per minute, \(\kappa = 0.5\) per tick. Each experiment quotes for \(T\) minutes at 1 tick and \(T\) minutes at 3 ticks and computes \(\hat\kappa = \tfrac12\ln(N_1/N_3)\). Collect at least 100 experiments with \(T = 20\), then try longer times.</p>`),
        widget: kappaSim,
        explain: L(T`<p>Die Schätzungen streuen deutlich um 0,5. Mit viermal so langem \(T\) wird das Histogramm etwa halb so breit.</p>`,
          T`<p>The estimates scatter clearly around 0.5. With four times as long a \(T\), the histogram becomes about half as wide.</p>`)
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`Simulation: wahre Werte \(A = 3\) pro Minute und \(\kappa = 0{,}5\) pro Tick; je 20 Minuten bei 1 und bei 3 Ticks; aus den Fill-Zahlen wurde \(\hat\kappa = \tfrac12\ln(N_1/N_3)\) berechnet, viele Male wiederholt.`,
          T`Simulation: true values \(A = 3\) per minute and \(\kappa = 0.5\) per tick; 20 minutes each at 1 and at 3 ticks; from the fill counts \(\hat\kappa = \tfrac12\ln(N_1/N_3)\) was computed, repeated many times.`),
        body: L(T`<p>Wie groß war bei \(T = 20\) ungefähr die Standardabweichung der Schätzungen \(\hat\kappa\)?</p>`, T`<p>Roughly how large was the standard deviation of the estimates \(\hat\kappa\) with \(T = 20\)?</p>`),
        options: [
          { value: 'tiny', label: L('etwa 0,02', 'about 0.02'), why: L('So genau wird κ̂ erst mit einem Vielfachen an Zeit – schau auf die Statistik unter dem Bild.', 'κ̂ gets that precise only with many times the time – look at the statistics below the picture.') },
          { value: 'mid', label: L('etwa ' + num(K_SD, 2), 'about ' + num(K_SD, 2)) },
          { value: 'big', label: L('etwa 0,5', 'about 0.5'), why: L('Dann wäre κ̂ oft null oder doppelt so groß wie 0,5. So schlimm ist es nicht.', 'Then κ̂ would often be zero or twice 0.5. It is not that bad.') }
        ],
        answer: 'mid',
        layout: 'grid',
        explain: L(T`<p>Etwa ${num(K_SD, 2)} – ein Drittel des wahren Werts. Eine geschätzte Rate ist relativ etwa um \(1/\sqrt N\) unsicher (Prozesse 3): bei im Mittel \(${tex(K_MEAN[0], 0)}\) und \(${tex(K_MEAN[1], 0)}\) Fills um \(${tex(100 * K_REL[0], 0)}\,\%\) und \(${tex(100 * K_REL[1], 0)}\,\%\). Beide Fehler stecken im Verhältnis, geteilt durch die 2 Ticks Abstand. Für \(\kappa\) brauchst du viele Fills – gerade bei der weiten Quote, wo sie selten sind. Märkte 8 setzt dieses \(\kappa\) in den optimalen Spread ein.</p>`,
          T`<p>About ${num(K_SD, 2)} – a third of the true value. An estimated rate is uncertain by about \(1/\sqrt N\) in relative terms (Processes 3): with \(${tex(K_MEAN[0], 0)}\) and \(${tex(K_MEAN[1], 0)}\) fills on average, by \(${tex(100 * K_REL[0], 0)}\%\) and \(${tex(100 * K_REL[1], 0)}\%\). Both errors enter the ratio, divided by the 2 ticks of distance. For \(\kappa\) you need many fills – especially at the wide quote, where they are rare. Markets 8 puts this \(\kappa\) into the optimal spread.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Gestern bekam deine Quote 30 Fills in 1 Stunde, heute 40 Fills in 4 Stunden – nimm an, es ist derselbe Poisson-Prozess. Wie lautet die Maximum-Likelihood-Schätzung der Rate aus beiden Tagen, pro Stunde?</p>',
          '<p>Yesterday your quote got 30 fills in 1 hour, today 40 fills in 4 hours – assume it is the same Poisson process. What is the maximum likelihood estimate of the rate from both days, per hour?</p>'),
        answer: L5_NH_A,
        unit: L('pro Stunde', 'per hour'),
        percentHint: false,
        mistakes: [
          { value: L5_NH_A_AVG, message: L('Das ist der Mittelwert der Tagesraten 30 und 10. Die Likelihood beider Tage addiert Fills und Zeiten.', 'That is the mean of the daily rates 30 and 10. The likelihood of both days adds up fills and times.') },
          { value: (30 + 40) / 2, message: L('Teile durch die gesamte Zeit von 5 Stunden.', 'Divide by the total time of 5 hours.') }
        ],
        explain: L(T`<p>Beide Tage zusammen: \(\ell(\lambda) = 30\ln\lambda - \lambda + 40\ln\lambda - 4\lambda = 70\ln\lambda - 5\lambda\), also \(\hat\lambda = 70/5 = ${tex(L5_NH_A)}\) pro Stunde. Das Mittel der Tagesraten 30 und 10 gäbe ${num(L5_NH_A_AVG)} – es zählt die eine Stunde von gestern so viel wie die vier von heute.</p>`,
          T`<p>Both days together: \(\ell(\lambda) = 30\ln\lambda - \lambda + 40\ln\lambda - 4\lambda = 70\ln\lambda - 5\lambda\), so \(\hat\lambda = 70/5 = ${tex(L5_NH_A)}\) per hour. The mean of the daily rates 30 and 10 would give ${num(L5_NH_A_AVG)} – it counts yesterday’s single hour as much as today’s four.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Viermal zählst du, wie viele Quotes du bis zum ersten Fill stellen musst: 3, 1, 4 und 2 Quotes. Jede Quote wird unabhängig mit Wahrscheinlichkeit \(p\) gefüllt (geometrische Verteilung, Wahrscheinlichkeit 5). Wie lautet die Maximum-Likelihood-Schätzung von \(p\)?</p>`,
          T`<p>Four times you count how many quotes you need until the first fill: 3, 1, 4 and 2 quotes. Each quote is filled independently with probability \(p\) (geometric distribution, Probability 5). What is the maximum likelihood estimate of \(p\)?</p>`),
        answer: L5_NH_B,
        mistakes: [
          { value: sum(L5_WAITS) / L5_WAITS.length, message: L('Das ist die mittlere Zahl der Quotes bis zum Fill, nicht p.', 'That is the mean number of quotes until a fill, not p.') },
          { value: L5_WAITS.length / (sum(L5_WAITS) - L5_WAITS.length), message: L('Das sind Fills geteilt durch ungefüllte Quotes. Teile durch alle Quotes.', 'That is fills divided by unfilled quotes. Divide by all quotes.') }
        ],
        explain: L(T`<p>Jede Zählung \(x\) trägt \((1-p)^{x-1}p\) bei. Zusammen 10 Quotes, davon 4 gefüllt und 6 nicht: \(\ell(p) = 4\ln p + 6\ln(1-p)\), also \(\hat p = 4/10 = ${tex(L5_NH_B)}\) – wieder der Anteil gefüllter Quotes, hier \(1/\bar x\).</p>`,
          T`<p>Each count \(x\) contributes \((1-p)^{x-1}p\). Together 10 quotes, 4 of them filled and 6 not: \(\ell(p) = 4\ln p + 6\ln(1-p)\), so \(\hat p = 4/10 = ${tex(L5_NH_B)}\) – again the share of filled quotes, here \(1/\bar x\).</p>`)
      }
    ]
  });

  // =====================================================================
  // Practice tasks (difficulty 1–3)
  // =====================================================================

  // Draws from a list until a condition holds; the fallback keeps every seed sensible.
  function until(draw, ok, fallback) {
    for (let i = 0; i < 200; i += 1) {
      const x = draw();
      if (ok(x)) return x;
    }
    return fallback;
  }

  // Difficulty 1

  function seMeanTask(rng) {
    const n = rng.pick([25, 36, 49, 64, 100, 144, 225, 400]);
    const s = rng.pick([0.6, 0.8, 1.2, 1.5, 2, 2.5, 3, 4]);
    const profit = rng.bernoulli(0.5);
    const root = Math.sqrt(n);
    const ans = s / root;
    const unit = profit ? L('Ticks', 'ticks') : L('Cent', 'cents');
    return {
      prompt: profit
        ? L(T`<p>Du hast den Gewinn von ${n} unabhängigen Trades notiert; seine Standardabweichung ist \(s = ${tex(s)}\) Ticks. Wie groß ist der Standardfehler des mittleren Gewinns pro Trade?</p>`,
          T`<p>You noted the profit of ${n} independent trades; its standard deviation is \(s = ${tex(s)}\) ticks. What is the standard error of the mean profit per trade?</p>`)
        : L(T`<p>Du hast den Spread zu ${n} zufälligen Zeitpunkten notiert; seine Standardabweichung ist \(s = ${tex(s)}\) Cent. Wie groß ist der Standardfehler des mittleren Spreads?</p>`,
          T`<p>You noted the spread at ${n} random moments; its standard deviation is \(s = ${tex(s)}\) cents. What is the standard error of the mean spread?</p>`),
      answer: ans,
      unit,
      percentHint: false,
      hints: [L(T`Standardfehler des Mittelwerts: \(s/\sqrt n\).`, T`Standard error of the mean: \(s/\sqrt n\).`)],
      solution: L(T`\(s/\sqrt n = ${tex(s)}/\sqrt{${n}} = ${tex(s)}/${root} ${eq(ans, 4)}\).`, T`\(s/\sqrt n = ${tex(s)}/\sqrt{${n}} = ${tex(s)}/${root} ${eq(ans, 4)}\).`),
      mistakes: distinct(ans, [
        { value: s / n, message: L('Teile durch √n, nicht durch n.', 'Divide by √n, not by n.') },
        { value: s, message: L('Das ist die Streuung einzelner Werte. Der Mittelwert streut viel weniger.', 'That is the spread of single values. The mean varies much less.') },
        { value: s * s / n, message: L('Das ist die Varianz des Mittelwerts. Der Standardfehler ist ihre Wurzel.', 'That is the variance of the mean. The standard error is its square root.') }
      ])
    };
  }

  function momentsCountTask(rng) {
    const k = rng.int(5, 7);
    const lam = rng.pick([2, 3, 4, 5, 6, 8]);
    const counts = range(1, k).map(() => rng.poisson(lam));
    if (sum(counts) === 0) counts[0] = 1;
    const total = sum(counts);
    const ans = total / k;
    return {
      prompt: L(T`<p>Die Zahl der Marktorders pro Minute ist Poisson-verteilt mit unbekanntem \(\lambda\), und \(E[N] = \lambda\). In ${k} Minuten zählst du ${list(counts)} Orders. Schätze \(\lambda\) mit der Momentenmethode.</p>`,
        T`<p>The number of market orders per minute is Poisson with unknown \(\lambda\), and \(E[N] = \lambda\). In ${k} minutes you count ${list(counts)} orders. Estimate \(\lambda\) with the method of moments.</p>`),
      answer: ans,
      unit: PER_MIN,
      percentHint: false,
      hints: [L(T`Setze \(E[N] = \lambda\) gleich dem Mittelwert der Zählungen.`, T`Set \(E[N] = \lambda\) equal to the mean of the counts.`)],
      solution: L(T`\(\hat\lambda = \bar x = ${total}/${k} ${eq(ans, 3)}\) pro Minute.`, T`\(\hat\lambda = \bar x = ${total}/${k} ${eq(ans, 3)}\) per minute.`),
      mistakes: distinct(ans, [{ value: total, message: L('Das ist die Gesamtzahl. Teile durch die Zahl der Minuten.', 'That is the total. Divide by the number of minutes.') }])
    };
  }

  function mseTask(rng) {
    let bias, sd, b, ans;
    do { // drawn again when the MSE happens to repeat a given number (0.2² + 0.4² = 0.2)
      bias = rng.pick([0.1, 0.2, 0.3, 0.4, 0.5]) * (rng.bernoulli(0.5) ? 1 : -1);
      sd = rng.pick([0.2, 0.3, 0.4, 0.6, 0.8]);
      b = Math.abs(bias);
      ans = Math.round((b * b + sd * sd) * 1e6) / 1e6;
    } while ([b, sd].some((x) => SL.ui.isCorrect(x, { answer: ans })));
    return {
      prompt: L(T`<p>Ein Schätzer hat die Verzerrung \(${tex(bias)}\) und die Standardabweichung \(${tex(sd)}\). Wie groß ist sein mittlerer quadratischer Fehler (MSE)?</p>`,
        T`<p>An estimator has bias \(${tex(bias)}\) and standard deviation \(${tex(sd)}\). What is its mean squared error (MSE)?</p>`),
      answer: ans,
      percentHint: false,
      hints: [L(T`\(\text{MSE} = \text{Bias}^2 + \text{Varianz}\), und die Varianz ist das Quadrat der Standardabweichung.`, T`\(\text{MSE} = \text{bias}^2 + \text{variance}\), and the variance is the square of the standard deviation.`)],
      solution: L(T`\((${tex(bias)})^2 + ${tex(sd)}^2 = ${tex(b * b)} + ${tex(sd * sd)} = ${tex(ans)}\). Das Vorzeichen des Bias spielt keine Rolle.`,
        T`\((${tex(bias)})^2 + ${tex(sd)}^2 = ${tex(b * b)} + ${tex(sd * sd)} = ${tex(ans)}\). The sign of the bias does not matter.`),
      mistakes: distinct(ans, [
        { value: (b + sd) * (b + sd), message: L('Erst quadrieren, dann addieren: Bias² + Varianz.', 'Square first, then add: bias² + variance.') },
        { value: b + sd * sd, message: L('Der Bias muss quadriert werden.', 'The bias has to be squared.') },
        { value: b * b + sd, message: L('Die Varianz ist das Quadrat der Standardabweichung.', 'The variance is the square of the standard deviation.') },
        { value: sd * sd, message: L('Das ist nur die Varianz – der Bias fehlt.', 'That is only the variance – the bias is missing.') }
      ])
    };
  }

  function varCorrectionTask(rng) {
    const n = rng.int(3, 12);
    const v = rng.pick([1.2, 2, 2.4, 3, 4.5, 6, 8]);
    const ans = v * n / (n - 1);
    return {
      prompt: L(T`<p>Aus ${n} Messungen hast du die Varianz als mittlere quadrierte Abweichung berechnet, also geteilt durch \(n\): \(${tex(v)}\). Wie groß ist die erwartungstreue Stichprobenvarianz \(s^2\)?</p>`,
        T`<p>From ${n} measurements you computed the variance as the average squared deviation, that is divided by \(n\): \(${tex(v)}\). What is the unbiased sample variance \(s^2\)?</p>`),
      answer: ans,
      percentHint: false,
      hints: [L(T`Die Summe der quadrierten Abweichungen ist \(n \cdot ${tex(v)}\); \(s^2\) teilt sie durch \(n - 1\).`, T`The sum of squared deviations is \(n \cdot ${tex(v)}\); \(s^2\) divides it by \(n - 1\).`)],
      solution: L(T`\(s^2 = \frac{n}{n-1} \cdot ${tex(v)} = \frac{${n}}{${n - 1}} \cdot ${tex(v)} ${eq(ans, 4)}\).`, T`\(s^2 = \frac{n}{n-1} \cdot ${tex(v)} = \frac{${n}}{${n - 1}} \cdot ${tex(v)} ${eq(ans, 4)}\).`),
      mistakes: distinct(ans, [
        { value: v * (n - 1) / n, message: L('Andersherum: s² ist größer als die Version geteilt durch n.', 'The other way round: s² is larger than the version divided by n.') },
        { value: v, message: L('Das ist die Version geteilt durch n – sie ist im Mittel zu klein.', 'That is the version divided by n – it is too small on average.') }
      ])
    };
  }

  // Difficulty 2

  function seShareTask(rng) {
    const n = rng.pick([50, 80, 100, 200, 250, 400, 500, 1000]);
    const p = rng.pick([0.05, 0.08, 0.1, 0.12, 0.15, 0.2, 0.25, 0.3, 0.4]);
    const k = Math.max(3, Math.round(p * n));
    const ph = k / n;
    const ans = Math.sqrt(ph * (1 - ph) / n);
    return {
      prompt: L(T`<p>Von ${int(n)} Quotes wurden ${k} gefüllt. Wie groß ist der Standardfehler der geschätzten Fill-Wahrscheinlichkeit \(\hat p\)?</p>`,
        T`<p>Of ${int(n)} quotes, ${k} were filled. What is the standard error of the estimated fill probability \(\hat p\)?</p>`),
      answer: ans,
      hints: [L(T`Erst \(\hat p = k/n\), dann \(\sqrt{\hat p(1-\hat p)/n}\).`, T`First \(\hat p = k/n\), then \(\sqrt{\hat p(1-\hat p)/n}\).`)],
      solution: L(T`\(\hat p = ${k}/${n} ${eq(ph, 4)}\), \(\text{SE} = \sqrt{${tex(ph, 4)} \cdot ${tex(1 - ph, 4)}/${n}} ${eq(ans, 4)}\).`,
        T`\(\hat p = ${k}/${n} ${eq(ph, 4)}\), \(\text{SE} = \sqrt{${tex(ph, 4)} \cdot ${tex(1 - ph, 4)}/${n}} ${eq(ans, 4)}\).`),
      mistakes: distinct(ans, [
        { value: ph * (1 - ph) / n, message: L('Das ist die Varianz. Der Standardfehler ist ihre Wurzel.', 'That is the variance. The standard error is its square root.') },
        { value: Math.sqrt(ph * (1 - ph)), message: L('Hier fehlt das n unter dem Bruchstrich.', 'The n under the fraction bar is missing here.') },
        { value: Math.sqrt(ph / n), message: L(T`Der Faktor \(1 - \hat p\) fehlt unter der Wurzel.`, T`The factor \(1 - \hat p\) is missing under the root.`) }
      ])
    };
  }

  function sampleVarTask(rng) {
    const n = rng.int(4, 6);
    const xs = until(() => range(1, n).map(() => rng.int(-3, 6)), (d) => sum(d) % n === 0 && new Set(d).size > 1, [2, -1, 0, 3].concat(n > 4 ? [1] : []).concat(n > 5 ? [1] : []));
    const ss = sqDev(xs);
    const m = sum(xs) / n;
    const ans = ss / (n - 1);
    const devs = xs.map((x) => x - m);
    return {
      prompt: L(T`<p>Die Preisänderungen in ${n} Minuten waren ${list(xs)} Ticks. Berechne die erwartungstreue Stichprobenvarianz \(s^2\).</p>`,
        T`<p>The price changes over ${n} minutes were ${list(xs)} ticks. Compute the unbiased sample variance \(s^2\).</p>`),
      answer: ans,
      percentHint: false,
      hints: [
        L(T`Erst den Mittelwert \(\bar x\), dann die quadrierten Abweichungen davon addieren.`, T`First the mean \(\bar x\), then add up the squared deviations from it.`),
        L(T`Teile die Summe durch \(n - 1 = ${n - 1}\).`, T`Divide the sum by \(n - 1 = ${n - 1}\).`)
      ],
      solution: L(T`\(\bar x = ${tex(m)}\); Abweichungen \(${devs.map((d) => tex(d)).join(';\\ ')}\); Summe der Quadrate \(${tex(ss)}\); \(s^2 = ${tex(ss)}/${n - 1} ${eq(ans, 4)}\).`,
        T`\(\bar x = ${tex(m)}\); deviations \(${devs.map((d) => tex(d)).join(',\\ ')}\); sum of squares \(${tex(ss)}\); \(s^2 = ${tex(ss)}/${n - 1} ${eq(ans, 4)}\).`),
      mistakes: distinct(ans, [
        { value: ss / n, message: L('Das ist geteilt durch n. Erwartungstreu ist geteilt durch n − 1.', 'That is divided by n. The unbiased version divides by n − 1.') },
        { value: ss, message: L('Das ist die Summe der Quadrate. Teile noch durch n − 1.', 'That is the sum of squares. Divide by n − 1 as well.') },
        { value: Math.sqrt(ans), message: L('Das ist s. Gefragt ist s².', 'That is s. The question asks for s².') },
        { value: sum(xs.map((x) => x * x)) / (n - 1), message: L('Die Abweichungen werden vom Mittelwert aus gemessen, nicht von 0.', 'The deviations are measured from the mean, not from 0.') }
      ])
    };
  }

  function uniformTask(rng) {
    const n = rng.int(4, 6);
    const b = rng.pick([8, 10, 12, 15, 20, 30]);
    const xs = rng.shuffle(range(1, b - 1)).slice(0, n);
    const m = sum(xs) / n;
    const M = Math.max(...xs);
    const mom = 2 * m;
    const corr = (n + 1) / n * M;
    const moments = rng.bernoulli(0.5);
    const ans = moments ? mom : corr;
    const latency = rng.bernoulli(0.5);
    const unitText = latency ? 'ms' : L('s', 's');
    const setup = latency
      ? L(T`<p>Die Bestätigungszeit einer Börse ist gleichverteilt zwischen 0 und unbekanntem \(b\) Millisekunden. ${n} Messungen: ${list(xs)} ms.</p>`,
        T`<p>An exchange’s acknowledgement time is uniform between 0 and an unknown \(b\) milliseconds. ${n} measurements: ${list(xs)} ms.</p>`)
      : L(T`<p>Die Wartezeit deiner Orders bis zur nächsten Auktion ist gleichverteilt zwischen 0 und unbekanntem \(b\) Sekunden. ${n} Wartezeiten: ${list(xs)} s.</p>`,
        T`<p>The waiting time of your orders until the next auction is uniform between 0 and an unknown \(b\) seconds. ${n} waiting times: ${list(xs)} s.</p>`);
    const impossible = mom < M
      ? L(' Hier ist 2x̄ sogar kleiner als die größte Beobachtung – eine unmögliche Schätzung.', ' Here 2x̄ is even smaller than the largest observation – an impossible estimate.')
      : '';
    return {
      prompt: setup + (moments
        ? L(T`<p>Schätze \(b\) mit der Momentenmethode (\(E[X] = b/2\)).</p>`, T`<p>Estimate \(b\) with the method of moments (\(E[X] = b/2\)).</p>`)
        : L(T`<p>Wie groß ist die erwartungstreue Schätzung \(\tfrac{n+1}{n}M\) aus der größten Beobachtung \(M\)?</p>`, T`<p>What is the unbiased estimate \(\tfrac{n+1}{n}M\) from the largest observation \(M\)?</p>`)),
      answer: ans,
      unit: unitText,
      percentHint: false,
      hints: moments
        ? [L(T`Setze \(b/2 = \bar x\) und löse nach \(b\) auf.`, T`Set \(b/2 = \bar x\) and solve for \(b\).`)]
        : [L(T`Hier ist \(n = ${n}\); suche den größten Wert \(M\).`, T`Here \(n = ${n}\); find the largest value \(M\).`)],
      solution: (moments
        ? L(T`\(\bar x = ${sum(xs)}/${n} ${eq(m, 4)}\), also \(\hat b = 2\bar x ${eq(mom, 4)}\). Zum Vergleich: \(\tfrac{n+1}{n}M = \tfrac{${n + 1}}{${n}} \cdot ${M} ${eq(corr, 4)}\).`,
          T`\(\bar x = ${sum(xs)}/${n} ${eq(m, 4)}\), so \(\hat b = 2\bar x ${eq(mom, 4)}\). For comparison: \(\tfrac{n+1}{n}M = \tfrac{${n + 1}}{${n}} \cdot ${M} ${eq(corr, 4)}\).`)
        : L(T`\(M = ${M}\), also \(\tfrac{${n + 1}}{${n}} \cdot ${M} ${eq(corr, 4)}\). Zum Vergleich: \(2\bar x ${eq(mom, 4)}\).`,
          T`\(M = ${M}\), so \(\tfrac{${n + 1}}{${n}} \cdot ${M} ${eq(corr, 4)}\). For comparison: \(2\bar x ${eq(mom, 4)}\).`)) + impossible,
      mistakes: distinct(ans, moments
        ? [
          { value: m, message: L('Das ist x̄, die Schätzung für b/2. Verdopple.', 'That is x̄, the estimate of b/2. Double it.') },
          { value: M, message: L('Das ist die größte Beobachtung. Die Momentenmethode benutzt den Mittelwert.', 'That is the largest observation. The method of moments uses the mean.') },
          { value: corr, message: L('Das ist der korrigierte Maximum-Schätzer – gefragt war die Momentenmethode.', 'That is the corrected maximum estimator – the method of moments was asked for.') }
        ]
        : [
          { value: M, message: L('Das ist M selbst – im Mittel zu klein.', 'That is M itself – too small on average.') },
          { value: mom, message: L('Das ist 2 · x̄, die Momentenmethode.', 'That is 2 · x̄, the method of moments.') },
          { value: n / (n - 1) * M, message: L('Der Faktor ist (n + 1)/n.', 'The factor is (n + 1)/n.') },
          { value: n / (n + 1) * M, message: L('Andersherum: (n + 1)/n ist größer als 1.', 'The other way round: (n + 1)/n is larger than 1.') }
        ])
    };
  }

  function likRatioTask(rng) {
    const PS = [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8];
    const ratio = (k, n, a, b) => Math.exp(logLik(k, n, a) - logLik(k, n, b));
    const c = until(() => {
      const n = rng.int(5, 10);
      const k = rng.int(2, n - 1);
      return { n, k, p1: rng.pick(PS), p2: rng.pick(PS) };
    }, (x) => Math.abs(x.p1 - x.p2) >= 0.2 && ratio(x.k, x.n, x.p1, x.p2) > 0.05 && ratio(x.k, x.n, x.p1, x.p2) < 50 && Math.abs(Math.log(ratio(x.k, x.n, x.p1, x.p2))) > 0.1 &&
      ![x.p1, x.p2].some((p) => SL.ui.isCorrect(p, { answer: ratio(x.k, x.n, x.p1, x.p2) })), // not a ratio that repeats a given p
    { n: 8, k: 6, p1: 0.7, p2: 0.5 });
    const ans = ratio(c.k, c.n, c.p1, c.p2);
    const f = c.n - c.k;
    return {
      prompt: L(T`<p>Von ${c.n} Quotes wurden ${c.k} gefüllt, unabhängig voneinander, jede mit Fill-Wahrscheinlichkeit \(p\). Wie groß ist das Likelihood-Verhältnis \(L(${tex(c.p1)})/L(${tex(c.p2)})\)?</p>`,
        T`<p>Of ${c.n} quotes, ${c.k} were filled, independently of each other, each with fill probability \(p\). What is the likelihood ratio \(L(${tex(c.p1)})/L(${tex(c.p2)})\)?</p>`),
      answer: ans,
      percentHint: false,
      hints: [
        L(T`\(L(p) \propto p^{${c.k}}(1-p)^{${f}}\); der Binomialkoeffizient kürzt sich weg.`, T`\(L(p) \propto p^{${c.k}}(1-p)^{${f}}\); the binomial coefficient cancels.`),
        L(T`Verhältnis: \(\left(\tfrac{p_1}{p_2}\right)^{${c.k}} \left(\tfrac{1-p_1}{1-p_2}\right)^{${f}}\).`, T`Ratio: \(\left(\tfrac{p_1}{p_2}\right)^{${c.k}} \left(\tfrac{1-p_1}{1-p_2}\right)^{${f}}\).`)
      ],
      solution: T`\(\left(\tfrac{${tex(c.p1)}}{${tex(c.p2)}}\right)^{${c.k}} \left(\tfrac{${tex(1 - c.p1)}}{${tex(1 - c.p2)}}\right)^{${f}} ${eq(ans, 4)}\).`,
      mistakes: distinct(ans, [
        { value: c.p1 / c.p2, message: L('Das ist das Verhältnis für einen einzelnen Fill.', 'That is the ratio for a single fill.') },
        { value: 1 / ans, message: L('Andersherum: L(' + num(c.p1) + ') steht oben.', 'The other way round: L(' + num(c.p1) + ') is on top.') },
        { value: Math.pow(c.p1 / c.p2, c.k), message: L('Die ungefüllten Quotes fehlen: Faktor ((1 − p₁)/(1 − p₂)) hoch ' + f + '.', 'The unfilled quotes are missing: a factor of ((1 − p₁)/(1 − p₂)) to the power ' + f + '.') }
      ])
    };
  }

  function gapRateTask(rng) {
    const n = rng.int(6, 15);
    const mean = rng.pick([4, 5, 6, 8, 10, 12, 15, 20, 24, 30]);
    // The total varies around n · mean, so the answers are not a handful of round rates that repeat.
    const total = Math.max(2 * n, Math.round(n * mean * (0.8 + 0.4 * rng.uniform())));
    const ans = 60 * n / total;
    return {
      prompt: L(T`<p>${n} unabhängige, exponentialverteilte Abstände zwischen Fills dauerten zusammen ${total} Sekunden. Wie lautet die Maximum-Likelihood-Schätzung der Fill-Rate, <strong>pro Minute</strong>?</p>`,
        T`<p>${n} independent exponential gaps between fills lasted ${total} seconds in total. What is the maximum likelihood estimate of the fill rate, <strong>per minute</strong>?</p>`),
      answer: ans,
      unit: PER_MIN,
      percentHint: false,
      hints: [
        L(T`\(\ell(\lambda) = n\ln\lambda - \lambda \sum t_i\); setze die Ableitung gleich 0.`, T`\(\ell(\lambda) = n\ln\lambda - \lambda \sum t_i\); set the derivative to 0.`),
        L('Das Ergebnis ist pro Sekunde – rechne in Minuten um.', 'The result is per second – convert to minutes.')
      ],
      solution: L(T`\(\hat\lambda = n/\sum t_i = ${n}/${total}\) pro Sekunde \(= 60 \cdot ${n}/${total} ${eq(ans, 4)}\) pro Minute.`,
        T`\(\hat\lambda = n/\sum t_i = ${n}/${total}\) per second \(= 60 \cdot ${n}/${total} ${eq(ans, 4)}\) per minute.`),
      mistakes: distinct(ans, [
        { value: n / total, message: L('Das ist die Rate pro Sekunde. Gefragt ist pro Minute.', 'That is the rate per second. The question asks per minute.') },
        { value: total / n, message: L('Das ist der mittlere Abstand in Sekunden, also 1/λ.', 'That is the mean gap in seconds, that is 1/λ.') },
        { value: total / n / 60, message: L('Das sind Minuten pro Fill. Die Rate ist der Kehrwert.', 'Those are minutes per fill. The rate is the reciprocal.') }
      ])
    };
  }

  function compareMseTask(rng) {
    const c = until(() => ({ sdA: rng.pick([0.3, 0.4, 0.5, 0.6, 0.8, 1]), bias: rng.pick([0.1, 0.2, 0.3, 0.4, 0.5, 0.6]), sdB: rng.pick([0.1, 0.2, 0.3, 0.4, 0.5, 0.6]) }),
      (x) => Math.abs(x.sdA * x.sdA - (x.bias * x.bias + x.sdB * x.sdB)) >= 0.02 && x.sdB < x.sdA, { sdA: 0.5, bias: 0.2, sdB: 0.3 });
    const mA = Math.round(c.sdA * c.sdA * 1e6) / 1e6;
    const mB = Math.round((c.bias * c.bias + c.sdB * c.sdB) * 1e6) / 1e6;
    const answer = mA < mB ? 'a' : 'b';
    const numbers = L(T`\(\text{MSE}_A = ${tex(c.sdA)}^2 = ${tex(mA)}\), \(\text{MSE}_B = ${tex(c.bias)}^2 + ${tex(c.sdB)}^2 = ${tex(mB)}\).`,
      T`\(\text{MSE}_A = ${tex(c.sdA)}^2 = ${tex(mA)}\), \(\text{MSE}_B = ${tex(c.bias)}^2 + ${tex(c.sdB)}^2 = ${tex(mB)}\).`);
    return {
      type: 'choice',
      prompt: L(T`<p>Schätzer A ist erwartungstreu mit Standardabweichung \(${tex(c.sdA)}\). Schätzer B hat die Verzerrung \(${tex(c.bias)}\) und die Standardabweichung \(${tex(c.sdB)}\). Welcher hat den kleineren mittleren quadratischen Fehler?</p>`,
        T`<p>Estimator A is unbiased with standard deviation \(${tex(c.sdA)}\). Estimator B has bias \(${tex(c.bias)}\) and standard deviation \(${tex(c.sdB)}\). Which has the smaller mean squared error?</p>`),
      options: [
        { value: 'a', label: L('A', 'A'), why: L('Rechne beide aus: ', 'Work out both: ') + numbers },
        { value: 'b', label: L('B', 'B'), why: L('Rechne beide aus: ', 'Work out both: ') + numbers },
        { value: 'same', label: L('Beide gleich', 'Both the same'), why: L('Die beiden Werte unterscheiden sich: ', 'The two values differ: ') + numbers }
      ],
      answer,
      hints: [L(T`\(\text{MSE} = \text{Bias}^2 + \text{Standardabweichung}^2\).`, T`\(\text{MSE} = \text{bias}^2 + \text{standard deviation}^2\).`)],
      solution: numbers + ' ' + (answer === 'a'
        ? L('A gewinnt: Die Verzerrung von B kostet mehr, als ihre geringere Streuung spart.', 'A wins: B’s bias costs more than its smaller scatter saves.')
        : L('B gewinnt: Die geringere Streuung spart mehr, als die Verzerrung kostet.', 'B wins: the smaller scatter saves more than the bias costs.'))
    };
  }

  // Difficulty 3

  function kappaTask(rng) {
    const c = until(() => {
      const d1 = rng.pick([1, 2]);
      const gap = rng.pick([1, 2]);
      const T1 = rng.pick([10, 15, 20, 30]);
      const T2 = rng.pick([10, 20, 30, 40, 60]);
      const A = rng.pick([2, 3, 4, 5]);
      const kappa = rng.pick([0.3, 0.4, 0.5, 0.6, 0.8]);
      const noise = () => 0.85 + 0.3 * rng.uniform();
      const N1 = Math.max(1, Math.round(A * Math.exp(-kappa * d1) * T1 * noise()));
      const N2 = Math.max(1, Math.round(A * Math.exp(-kappa * (d1 + gap)) * T2 * noise()));
      return { d1, d2: d1 + gap, gap, T1, T2, N1, N2 };
    }, (x) => x.N1 >= 5 && x.N2 >= 3 && x.N1 / x.T1 > 1.15 * x.N2 / x.T2, { d1: 1, d2: 2, gap: 1, T1: 20, T2: 20, N1: 30, N2: 18 });
    const r1 = c.N1 / c.T1;
    const r2 = c.N2 / c.T2;
    const kappa = Math.log(r1 / r2) / c.gap;
    const A = r1 * Math.exp(kappa * c.d1);
    const askA = rng.bernoulli(0.4);
    const ans = askA ? A : kappa;
    const ticks = (d) => (d === 1 ? L('1 Tick', '1 tick') : L(d + ' Ticks', d + ' ticks'));
    return {
      prompt: L(T`<p>Fills im Abstand \(\delta\) kommen im Modell mit Rate \(A e^{-\kappa\delta}\). Bei ${ticks(c.d1)} bekommst du ${c.N1} Fills in ${c.T1} Minuten, bei ${ticks(c.d2)} ${c.N2} Fills in ${c.T2} Minuten. Wie lautet die Maximum-Likelihood-Schätzung von ${askA ? T`\(A\), pro Minute` : T`\(\kappa\), pro Tick`}?</p>`,
        T`<p>In the model, fills at distance \(\delta\) arrive at rate \(A e^{-\kappa\delta}\). At ${ticks(c.d1)} you get ${c.N1} fills in ${c.T1} minutes, at ${ticks(c.d2)} ${c.N2} fills in ${c.T2} minutes. What is the maximum likelihood estimate of ${askA ? T`\(A\), per minute` : T`\(\kappa\), per tick`}?</p>`),
      answer: ans,
      unit: askA ? PER_MIN : L('pro Tick', 'per tick'),
      percentHint: false,
      hints: [
        L(T`Erst die beiden Raten \(\hat\lambda = N/T\) – achte auf die verschiedenen Zeiten.`, T`First the two rates \(\hat\lambda = N/T\) – mind the different times.`),
        L(T`\(\hat\lambda(${c.d1})/\hat\lambda(${c.d2}) = e^{${c.gap === 1 ? '' : c.gap}\kappa}\); logarithmieren.`, T`\(\hat\lambda(${c.d1})/\hat\lambda(${c.d2}) = e^{${c.gap === 1 ? '' : c.gap}\kappa}\); take logarithms.`)
      ].concat(askA ? [L(T`Dann \(A = \hat\lambda(${c.d1})\,e^{\hat\kappa \cdot ${c.d1}}\).`, T`Then \(A = \hat\lambda(${c.d1})\,e^{\hat\kappa \cdot ${c.d1}}\).`)] : []),
      solution: L(T`\(\hat\lambda(${c.d1}) = ${c.N1}/${c.T1} ${eq(r1, 4)}\), \(\hat\lambda(${c.d2}) = ${c.N2}/${c.T2} ${eq(r2, 4)}\) pro Minute. \(\hat\kappa = \ln\big(\hat\lambda(${c.d1})/\hat\lambda(${c.d2})\big)${c.gap === 1 ? '' : '/' + c.gap} ${eq(kappa, 4)}\) pro Tick` +
        (askA ? T`, \(\hat A = \hat\lambda(${c.d1})\,e^{\hat\kappa \cdot ${c.d1}} ${eq(A, 4)}\) pro Minute.` : '.'),
      T`\(\hat\lambda(${c.d1}) = ${c.N1}/${c.T1} ${eq(r1, 4)}\), \(\hat\lambda(${c.d2}) = ${c.N2}/${c.T2} ${eq(r2, 4)}\) per minute. \(\hat\kappa = \ln\big(\hat\lambda(${c.d1})/\hat\lambda(${c.d2})\big)${c.gap === 1 ? '' : '/' + c.gap} ${eq(kappa, 4)}\) per tick` +
        (askA ? T`, \(\hat A = \hat\lambda(${c.d1})\,e^{\hat\kappa \cdot ${c.d1}} ${eq(A, 4)}\) per minute.` : '.')),
      mistakes: distinct(ans, askA
        ? [
          { value: r1, message: L('Das ist die Rate beim Abstand ' + c.d1 + '. A ist die Rate bei δ = 0: Multipliziere mit e^(κ̂ · ' + c.d1 + ').', 'That is the rate at distance ' + c.d1 + '. A is the rate at δ = 0: multiply by e^(κ̂ · ' + c.d1 + ').') },
          { value: r1 * Math.exp(-kappa * c.d1), message: L('Vorzeichen: Zurück zu δ = 0 wird die Rate größer, also mal e^(+κ̂δ).', 'Mind the sign: going back to δ = 0 the rate gets larger, so multiply by e^(+κ̂δ).') }
        ]
        : [
          { value: Math.log(c.N1 / c.N2) / c.gap, message: L('Die Zeiten sind verschieden: Vergleiche Raten N/T, nicht Fill-Zahlen.', 'The times differ: compare rates N/T, not fill counts.') },
          { value: Math.log(r1 / r2), message: L('Teile noch durch den Unterschied der Abstände, ' + c.gap + ' Ticks.', 'Divide by the difference of the distances as well, ' + c.gap + ' ticks.') },
          { value: (r1 / r2) / c.gap, message: L('Der Logarithmus fehlt: Aus dem Verhältnis wird κ erst mit ln.', 'The logarithm is missing: κ comes from the ratio only through ln.') }
        ])
    };
  }

  function geometricTask(rng) {
    const m = rng.int(3, 6);
    const p = rng.pick([0.2, 0.25, 0.3, 0.4, 0.5]);
    const draw = () => range(1, m).map(() => { let x = 1; while (!rng.bernoulli(p) && x < 15) x += 1; return x; });
    const waits = until(draw, (w) => sum(w) > m, [3, 1, 4, 2]);
    const total = sum(waits);
    const n = waits.length;
    const ans = n / total;
    return {
      prompt: L(T`<p>${n}-mal zählst du, wie viele Quotes du bis zum ersten Fill stellen musst: ${list(waits)} Quotes. Jede Quote wird unabhängig mit Wahrscheinlichkeit \(p\) gefüllt. Wie lautet die Maximum-Likelihood-Schätzung von \(p\)?</p>`,
        T`<p>${n} times you count how many quotes you need until the first fill: ${list(waits)} quotes. Each quote is filled independently with probability \(p\). What is the maximum likelihood estimate of \(p\)?</p>`),
      answer: ans,
      hints: [
        L(T`Eine Zählung \(x\) hat die Wahrscheinlichkeit \((1-p)^{x-1}p\): \(x - 1\) ungefüllte Quotes, dann ein Fill.`, T`A count \(x\) has probability \((1-p)^{x-1}p\): \(x - 1\) unfilled quotes, then a fill.`),
        L(T`Zusammen: \(\ell(p) = ${n}\ln p + ${total - n}\ln(1-p)\).`, T`Together: \(\ell(p) = ${n}\ln p + ${total - n}\ln(1-p)\).`)
      ],
      solution: L(T`${total} Quotes, davon ${n} gefüllt: \(\ell'(p) = \tfrac{${n}}{p} - \tfrac{${total - n}}{1-p} = 0\) ergibt \(\hat p = ${n}/${total} ${eq(ans, 4)}\), also \(1/\bar x\).`,
        T`${total} quotes, ${n} of them filled: \(\ell'(p) = \tfrac{${n}}{p} - \tfrac{${total - n}}{1-p} = 0\) gives \(\hat p = ${n}/${total} ${eq(ans, 4)}\), that is \(1/\bar x\).`),
      mistakes: distinct(ans, [
        { value: total / n, message: L('Das ist die mittlere Zahl der Quotes bis zum Fill, nicht p.', 'That is the mean number of quotes until a fill, not p.') },
        { value: n / (total - n), message: L('Das sind Fills geteilt durch ungefüllte Quotes. Teile durch alle Quotes.', 'That is fills divided by unfilled quotes. Divide by all quotes.') }
      ])
    };
  }

  function pooledRateTask(rng) {
    const c = until(() => {
      const t1 = rng.pick([30, 45, 60, 90, 120]);
      const t2 = rng.pick([2, 3, 4, 5]);
      const r1 = rng.pick([20, 24, 30, 36, 40]);
      const r2 = rng.pick([6, 8, 10, 12, 16]);
      return { t1, t2, n1: Math.round(r1 * t1 / 60) + rng.int(-2, 2), n2: r2 * t2 + rng.int(-3, 3) };
    // Equal durations would make the mean of the two daily rates the right answer, so they are left out.
    }, (x) => x.n1 > 0 && x.n2 > 0 && x.t1 !== 60 * x.t2, { t1: 60, t2: 4, n1: 30, n2: 40 });
    const hours = c.t1 / 60 + c.t2;
    const ans = (c.n1 + c.n2) / hours;
    const avg = (c.n1 / (c.t1 / 60) + c.n2 / c.t2) / 2;
    return {
      prompt: L(T`<p>Gestern bekam deine Quote ${c.n1} Fills in ${c.t1} Minuten, heute ${c.n2} Fills in ${c.t2} Stunden. Nimm an, es ist derselbe Poisson-Prozess. Wie lautet die Maximum-Likelihood-Schätzung der Rate aus beiden Tagen, <strong>pro Stunde</strong>?</p>`,
        T`<p>Yesterday your quote got ${c.n1} fills in ${c.t1} minutes, today ${c.n2} fills in ${c.t2} hours. Assume it is the same Poisson process. What is the maximum likelihood estimate of the rate from both days, <strong>per hour</strong>?</p>`),
      answer: ans,
      unit: L('pro Stunde', 'per hour'),
      percentHint: false,
      hints: [
        L(T`Die Log-Likelihood beider Tage ist \((N_1 + N_2)\ln\lambda - \lambda(T_1 + T_2)\).`, T`The log-likelihood of both days is \((N_1 + N_2)\ln\lambda - \lambda(T_1 + T_2)\).`),
        L('Rechne beide Zeiten in Stunden um.', 'Convert both times into hours.')
      ],
      solution: L(T`\(\hat\lambda = \frac{${c.n1} + ${c.n2}}{${tex(c.t1 / 60, 4)} + ${c.t2}} = \frac{${c.n1 + c.n2}}{${tex(hours, 4)}} ${eq(ans, 4)}\) pro Stunde. Der Mittelwert der beiden Tagesraten, \(\tfrac12\big(\tfrac{${c.n1}}{${tex(c.t1 / 60, 4)}} + \tfrac{${c.n2}}{${c.t2}}\big) ${eq(avg, 3)}\), gewichtet die Tage falsch.`,
        T`\(\hat\lambda = \frac{${c.n1} + ${c.n2}}{${tex(c.t1 / 60, 4)} + ${c.t2}} = \frac{${c.n1 + c.n2}}{${tex(hours, 4)}} ${eq(ans, 4)}\) per hour. The mean of the two daily rates, \(\tfrac12\big(\tfrac{${c.n1}}{${tex(c.t1 / 60, 4)}} + \tfrac{${c.n2}}{${c.t2}}\big) ${eq(avg, 3)}\), weights the days wrongly.`),
      mistakes: distinct(ans, [
        { value: avg, message: L('Das ist der Mittelwert der beiden Raten. Die Likelihood addiert Fills und Zeiten.', 'That is the mean of the two rates. The likelihood adds up fills and times.') },
        { value: (c.n1 + c.n2) / (c.t1 + c.t2), message: L('Minuten und Stunden wurden vermischt. Rechne beide Zeiten in Stunden um.', 'Minutes and hours were mixed. Convert both times into hours.') }
      ])
    };
  }

  function planTask(rng) {
    const p = rng.pick([0.05, 0.08, 0.1, 0.12, 0.15, 0.2, 0.25, 0.3]);
    const half = rng.bernoulli(0.5);
    const target = half ? rng.pick([0.02, 0.03, 0.05]) : rng.pick([0.005, 0.01, 0.02]);
    const factor = half ? Z * Z : 1;
    const need = Math.round(factor * p * (1 - p) / (target * target) * 1e6) / 1e6;
    const ans = Math.ceil(need);
    const ask = half
      ? L(T`die halbe Breite des 95-%-Intervalls für \(p\) höchstens \(${tex(target)}\) beträgt`, T`the half-width of the 95% interval for \(p\) is at most \(${tex(target)}\)`)
      : L(T`der Standardfehler von \(\hat p\) höchstens \(${tex(target)}\) beträgt`, T`the standard error of \(\hat p\) is at most \(${tex(target)}\)`);
    return {
      prompt: L(T`<p>Die Fill-Wahrscheinlichkeit deiner Quote liegt ungefähr bei ${pct(p, 0)}. Wie viele Quotes musst du mindestens beobachten, damit ${ask}?</p>`,
        T`<p>The fill probability of your quote is roughly ${pct(p, 0)}. How many quotes must you watch at least, so that ${ask}?</p>`),
      answer: ans,
      tol: COUNT,
      percentHint: false,
      unit: L('Quotes', 'quotes'),
      hints: half
        ? [L(T`Halbe Breite: \(1{,}96\sqrt{p(1-p)/n}\).`, T`Half-width: \(1.96\sqrt{p(1-p)/n}\).`), L('Quadriere die Bedingung und löse nach n auf; runde auf.', 'Square the condition, solve for n and round up.')]
        : [L(T`\(\sqrt{p(1-p)/n} \le ${tex(target)}\).`, T`\(\sqrt{p(1-p)/n} \le ${tex(target)}\).`), L('Quadriere die Bedingung und löse nach n auf; runde auf.', 'Square the condition, solve for n and round up.')],
      solution: half
        ? L(T`\(n \ge 1{,}96^2 \cdot ${tex(p)} \cdot ${tex(1 - p)}/${tex(target)}^2 ${eq(need, 2)}\), also mindestens ${int(ans)} Quotes.`,
          T`\(n \ge 1.96^2 \cdot ${tex(p)} \cdot ${tex(1 - p)}/${tex(target)}^2 ${eq(need, 2)}\), so at least ${int(ans)} quotes.`)
        : L(T`\(n \ge ${tex(p)} \cdot ${tex(1 - p)}/${tex(target)}^2 ${eq(need, 2)}\), also mindestens ${int(ans)} Quotes.`,
          T`\(n \ge ${tex(p)} \cdot ${tex(1 - p)}/${tex(target)}^2 ${eq(need, 2)}\), so at least ${int(ans)} quotes.`),
      mistakes: distinct(ans, [
        { value: Math.sqrt(factor) * p * (1 - p) / target, message: L('Quadriere die ganze Bedingung: Das Ziel steht im Quadrat unter dem Bruchstrich.', 'Square the whole condition: the target appears squared under the fraction bar.') },
        { value: Math.ceil(factor * 0.25 / (target * target) - 1e-9), message: L('Das ist der ungünstigste Fall p = 0,5. Hier ist p ungefähr bekannt.', 'That is the worst case p = 0.5. Here p is roughly known.') }
      ].concat(half ? [
        { value: Math.ceil(p * (1 - p) / (target * target) - 1e-9), message: L('Für die halbe Breite fehlt der Faktor 1,96².', 'For the half-width the factor 1.96² is missing.') },
        { value: Math.ceil(Z * p * (1 - p) / (target * target) - 1e-9), message: L('Auch die 1,96 wird quadriert.', 'The 1.96 is squared too.') }
      ] : []))
    };
  }

  SL.registerPractice(AREA, 1, [
    { difficulty: 1, gen: seMeanTask },
    { difficulty: 1, gen: momentsCountTask },
    { difficulty: 1, gen: mseTask },
    { difficulty: 1, gen: varCorrectionTask },
    { difficulty: 2, gen: seShareTask },
    { difficulty: 2, gen: sampleVarTask },
    { difficulty: 2, gen: uniformTask },
    { difficulty: 2, gen: likRatioTask },
    { difficulty: 2, gen: gapRateTask },
    { difficulty: 2, gen: compareMseTask },
    { difficulty: 3, gen: kappaTask },
    { difficulty: 3, gen: geometricTask },
    { difficulty: 3, gen: pooledRateTask },
    { difficulty: 3, gen: planTask }
  ]);

  // =====================================================================
  // Market-making link
  // =====================================================================

  const MM_K = 14;
  const MM_N = 200;
  const MM_P = MM_K / MM_N;
  const MM_SE = Math.sqrt(MM_P * (1 - MM_P) / MM_N);
  const MM_LO = MM_P - Z * MM_SE;
  const MM_HI = MM_P + Z * MM_SE;

  // Task 1: the standard error of a fill probability.
  function bridgeFillSE(rng) {
    const n = rng.pick([100, 150, 200, 250, 300, 400, 500]);
    const p = rng.pick([0.04, 0.06, 0.08, 0.1, 0.15, 0.2, 0.3]);
    const k = Math.max(3, Math.round(p * n));
    const ph = k / n;
    const ans = Math.sqrt(ph * (1 - ph) / n);
    return {
      prompt: L(T`<p>Du quotierst zwei Ticks vom Mittelkurs. Von ${n} Quotes wurden ${k} gefüllt. Wie groß ist der Standardfehler deiner geschätzten Fill-Wahrscheinlichkeit \(\hat p\)?</p>`,
        T`<p>You quote two ticks from the mid-price. Of ${n} quotes, ${k} were filled. What is the standard error of your estimated fill probability \(\hat p\)?</p>`),
      answer: ans,
      hints: [L(T`\(\hat p = k/n\), Standardfehler \(\sqrt{\hat p(1-\hat p)/n}\).`, T`\(\hat p = k/n\), standard error \(\sqrt{\hat p(1-\hat p)/n}\).`)],
      solution: L(T`\(\hat p = ${k}/${n} ${eq(ph, 4)}\), \(\text{SE} = \sqrt{${tex(ph, 4)} \cdot ${tex(1 - ph, 4)}/${n}} ${eq(ans, 4)}\) – rund ${points(100 * ans)}.`,
        T`\(\hat p = ${k}/${n} ${eq(ph, 4)}\), \(\text{SE} = \sqrt{${tex(ph, 4)} \cdot ${tex(1 - ph, 4)}/${n}} ${eq(ans, 4)}\) – about ${points(100 * ans)}.`),
      mistakes: distinct(ans, [
        { value: ph * (1 - ph) / n, message: L('Das ist die Varianz. Der Standardfehler ist ihre Wurzel.', 'That is the variance. The standard error is its square root.') },
        { value: Math.sqrt(ph * (1 - ph)), message: L('Hier fehlt das n unter dem Bruchstrich.', 'The n under the fraction bar is missing here.') },
        { value: ph / Math.sqrt(n), message: L(T`Unter die Wurzel gehört \(\hat p(1-\hat p)\).`, T`\(\hat p(1-\hat p)\) belongs under the root.`) }
      ])
    };
  }

  // Task 2: κ from fill counts at one and two ticks.
  function bridgeKappa(rng) {
    const c = until(() => {
      const T0 = rng.pick([20, 30, 40, 60]);
      const A = rng.pick([2, 3, 4]);
      const k = rng.pick([0.4, 0.5, 0.6, 0.7]);
      const noise = () => 0.9 + 0.2 * rng.uniform();
      return { T0, n1: Math.round(A * Math.exp(-k) * T0 * noise()), n2: Math.round(A * Math.exp(-2 * k) * T0 * noise()) };
    }, (x) => x.n2 >= 3 && x.n1 > 1.2 * x.n2, { T0: 30, n1: 50, n2: 30 });
    const ans = Math.log(c.n1 / c.n2);
    return {
      prompt: L(T`<p>Du quotierst ${c.T0} Minuten lang einen Tick vom Mittelkurs und bekommst ${c.n1} Fills, dann ${c.T0} Minuten lang zwei Ticks entfernt und bekommst ${c.n2}. Im Modell kommen Fills im Abstand \(\delta\) mit Rate \(A e^{-\kappa\delta}\). Wie lautet die Maximum-Likelihood-Schätzung \(\hat\kappa\), pro Tick?</p>`,
        T`<p>You quote one tick from the mid-price for ${c.T0} minutes and get ${c.n1} fills, then two ticks away for ${c.T0} minutes and get ${c.n2}. In the model, fills at distance \(\delta\) arrive at rate \(A e^{-\kappa\delta}\). What is the maximum likelihood estimate \(\hat\kappa\), per tick?</p>`),
      answer: ans,
      unit: L('pro Tick', 'per tick'),
      percentHint: false,
      hints: [
        L(T`Die Raten werden mit \(N/T\) geschätzt; ihr Verhältnis ist \(\lambda(1)/\lambda(2) = e^{\kappa}\).`, T`The rates are estimated by \(N/T\); their ratio is \(\lambda(1)/\lambda(2) = e^{\kappa}\).`),
        L('Bei gleicher Zeit ist das Verhältnis der Raten das Verhältnis der Fill-Zahlen.', 'With equal times, the ratio of the rates is the ratio of the fill counts.')
      ],
      solution: L(T`\(\frac{${c.n1}/${c.T0}}{${c.n2}/${c.T0}} = \frac{${c.n1}}{${c.n2}} = e^{\hat\kappa}\), also \(\hat\kappa = \ln\frac{${c.n1}}{${c.n2}} ${eq(ans, 4)}\) pro Tick. Jede der beiden Raten ist relativ um etwa \(1/\sqrt N\) unsicher, hier um ${pct(1 / Math.sqrt(c.n1), 0)} und ${pct(1 / Math.sqrt(c.n2), 0)} – entsprechend unsicher ist auch \(\hat\kappa\).`,
        T`\(\frac{${c.n1}/${c.T0}}{${c.n2}/${c.T0}} = \frac{${c.n1}}{${c.n2}} = e^{\hat\kappa}\), so \(\hat\kappa = \ln\frac{${c.n1}}{${c.n2}} ${eq(ans, 4)}\) per tick. Each of the two rates is uncertain by about \(1/\sqrt N\) in relative terms, here by ${pct(1 / Math.sqrt(c.n1), 0)} and ${pct(1 / Math.sqrt(c.n2), 0)} – and \(\hat\kappa\) is correspondingly uncertain.`),
      mistakes: distinct(ans, [
        { value: c.n1 / c.n2, message: L(T`Das ist \(e^{\hat\kappa}\). Der Logarithmus fehlt.`, T`That is \(e^{\hat\kappa}\). The logarithm is missing.`) },
        { value: Math.log(c.n1 / c.n2) / 2, message: L('Teile durch den Unterschied der Abstände (1 Tick), nicht durch den Abstand 2.', 'Divide by the difference of the distances (1 tick), not by the distance 2.') },
        { value: (c.n1 - c.n2) / c.T0, message: L('Das ist die Differenz der Raten. κ steckt im Verhältnis.', 'That is the difference of the rates. κ sits in the ratio.') }
      ])
    };
  }

  // Task 3 (decision): does the 95 % interval of the fill probability clear the break-even level?
  function bridgeDecision(rng) {
    const n = rng.pick([400, 600, 800, 1000]);
    const p0 = rng.pick([0.04, 0.05, 0.06]);
    const verdict = (k) => {
      const ph = k / n;
      const half = Z * Math.sqrt(ph * (1 - ph) / n);
      return ph - half > p0 ? 'keep' : ph + half < p0 ? 'stop' : 'more';
    };
    // Both ends of the interval at least 0.3 percentage points from the threshold, so that rounding cannot flip the verdict.
    const clear = (k) => {
      const ph = k / n;
      const half = Z * Math.sqrt(ph * (1 - ph) / n);
      return Math.abs(ph - half - p0) >= 0.003 && Math.abs(ph + half - p0) >= 0.003;
    };
    const want = rng.pick(['keep', 'more', 'stop']);
    const candidates = range(8, Math.round(0.15 * n)).filter((k) => verdict(k) === want && clear(k));
    const k = candidates.length ? rng.pick(candidates) : Math.round(p0 * n);
    const ph = k / n;
    const se = Math.sqrt(ph * (1 - ph) / n);
    const lo = ph - Z * se;
    const hi = ph + Z * se;
    const answer = verdict(k);
    const range95 = L(T`\(\hat p = ${k}/${n} ${eq(ph, 4)}\), \(\text{SE} ${eq(se, 4)}\), 95-%-Intervall etwa \([${tex(lo, 4)};\ ${tex(hi, 4)}]\).`,
      T`\(\hat p = ${k}/${n} ${eq(ph, 4)}\), \(\text{SE} ${eq(se, 4)}\), 95% interval about \([${tex(lo, 4)},\ ${tex(hi, 4)}]\).`);
    return {
      type: 'choice',
      prompt: L(T`<p>Eine Quote zwei Ticks vom Mittelkurs lohnt sich für dich nur, wenn sie mit mehr als ${pct(p0, 0)} Wahrscheinlichkeit gefüllt wird. Von ${int(n)} solchen Quotes wurden ${k} gefüllt. Was folgt aus dem 95-%-Intervall für die Fill-Wahrscheinlichkeit?</p>`,
        T`<p>A quote two ticks from the mid-price pays for you only if it is filled with probability above ${pct(p0, 0)}. Of ${int(n)} such quotes, ${k} were filled. What follows from the 95% interval for the fill probability?</p>`),
      options: [
        { value: 'keep', label: L('Das ganze Intervall liegt über der Schwelle: weiter so quotieren', 'The whole interval lies above the threshold: keep quoting like this'), why: L('Prüfe die untere Grenze des Intervalls gegen ' + pct(p0, 0) + '.', 'Check the lower end of the interval against ' + pct(p0, 0) + '.') },
        { value: 'more', label: L('Das Intervall enthält die Schwelle: mehr Quotes beobachten, bevor du entscheidest', 'The interval contains the threshold: watch more quotes before you decide'), why: L('Liegt die Schwelle wirklich zwischen den beiden Grenzen? Rechne sie aus.', 'Does the threshold really lie between the two ends? Work them out.') },
        { value: 'stop', label: L('Das ganze Intervall liegt unter der Schwelle: diese Quote aufgeben', 'The whole interval lies below the threshold: give up this quote'), why: L('Prüfe die obere Grenze des Intervalls gegen ' + pct(p0, 0) + '.', 'Check the upper end of the interval against ' + pct(p0, 0) + '.') }
      ],
      answer,
      hints: [L(T`95-%-Intervall: \(\hat p \pm 1{,}96\sqrt{\hat p(1-\hat p)/n}\); vergleiche beide Grenzen mit der Schwelle.`, T`95% interval: \(\hat p \pm 1.96\sqrt{\hat p(1-\hat p)/n}\); compare both ends with the threshold.`)],
      solution: range95 + ' ' + {
        keep: L('Auch die untere Grenze liegt über ' + pct(p0, 0) + ': Die Daten sprechen klar für die Quote.', 'Even the lower end lies above ' + pct(p0, 0) + ': the data clearly favour the quote.'),
        more: L('Die Schwelle ' + pct(p0, 0) + ' liegt im Intervall: Die Daten reichen für keine der beiden Entscheidungen.', 'The threshold ' + pct(p0, 0) + ' lies inside the interval: the data are not enough for either decision.'),
        stop: L('Auch die obere Grenze liegt unter ' + pct(p0, 0) + ': Die Quote lohnt sich nach diesen Daten nicht.', 'Even the upper end lies below ' + pct(p0, 0) + ': by these data the quote does not pay.')
      }[answer]
    };
  }

  SL.registerBridge(AREA, 1, {
    title: L('Wie sicher ist deine Fill-Rate?', 'How sure is your fill rate?'),
    summary: L('Jede Zahl, die du aus deinen Fills schätzt, ist selbst zufällig: Der Standardfehler sagt, wie weit du ihr trauen kannst, und Maximum-Likelihood, wie du die Parameter deines Modells schätzt.',
      'Every number you estimate from your fills is itself random: the standard error tells you how far to trust it, and maximum likelihood how to estimate your model’s parameters.'),
    situation: L(`<p>Du quotierst zwei Ticks vom Mittelkurs. Von ${MM_N} Quotes wurden ${MM_K} gefüllt, also ${pct(MM_P, 0)}. Deine Strategie lohnt sich nur, wenn mehr als 5 % gefüllt werden. Wie sicher sind die ${pct(MM_P, 0)}?</p>`,
      `<p>You quote two ticks from the mid-price. Of ${MM_N} quotes, ${MM_K} were filled, that is ${pct(MM_P, 0)}. Your strategy pays only if more than 5% get filled. How sure are those ${pct(MM_P, 0)}?</p>`),
    contributes: L(T`<p>\(\hat p = ${MM_K}/${MM_N} = ${tex(MM_P)}\) ist erwartungstreu, aber selbst zufällig. Sein Standardfehler ist</p>\[\sqrt{\frac{${tex(MM_P)} \cdot ${tex(1 - MM_P)}}{${MM_N}}} \approx ${tex(MM_SE, 3)},\]<p>das 95-%-Intervall reicht also etwa von ${pct(MM_LO, 1)} bis ${pct(MM_HI, 1)}: Die 5 % sind nicht ausgeschlossen. Dieselbe Logik liefert \(\kappa\): Fill-Raten bei zwei Abständen, per Maximum-Likelihood geschätzt, ergeben \(\hat\kappa\) – mit einem Fehler, der nur mit vielen Fills klein wird.</p>`,
      T`<p>\(\hat p = ${MM_K}/${MM_N} = ${tex(MM_P)}\) is unbiased, but itself random. Its standard error is</p>\[\sqrt{\frac{${tex(MM_P)} \cdot ${tex(1 - MM_P)}}{${MM_N}}} \approx ${tex(MM_SE, 3)},\]<p>so the 95% interval runs from about ${pct(MM_LO, 1)} to ${pct(MM_HI, 1)}: the 5% is not ruled out. The same logic gives \(\kappa\): fill rates at two distances, estimated by maximum likelihood, yield \(\hat\kappa\) – with an error that only many fills make small.</p>`),
    later: L(T`<p>In Märkte 3 schätzt du per Regression, wie stark sich der Preis nach einseitigem Orderflow bewegt. In Märkte 8 setzt du geschätzte \(\sigma\), \(A\) und \(\kappa\) in den optimalen Spread ein – und weißt, wie unsicher sie sind.</p>`,
      T`<p>In Markets 3 you estimate by regression how far the price moves after one-sided order flow. In Markets 8 you put estimated \(\sigma\), \(A\) and \(\kappa\) into the optimal spread – knowing how uncertain they are.</p>`),
    tasks: [bridgeFillSE, bridgeKappa, bridgeDecision]
  });

  // =====================================================================
  // Interview problems
  // =====================================================================

  // Chosen so that every diagnosed estimate (2x̄ = 8.75, min + max = 8.1, M = 7.4) lies well away from the answer 9.25 and its roundings.
  const I1_DATA = [3.6, 7.4, 5.8, 0.7];
  const I1_N = I1_DATA.length;
  const I1_MAX = Math.max(...I1_DATA);
  const I1_MOM = 2 * sum(I1_DATA) / I1_N;
  const I1_ANS = (I1_N + 1) / I1_N * I1_MAX;
  // Relative standard deviations of the two unbiased estimators for n = 4, and the n each needs for 5 %.
  const I1_SD_MOM = 1 / Math.sqrt(3 * I1_N);
  const I1_SD_CORR = 1 / Math.sqrt(I1_N * (I1_N + 2));
  // Smallest plus largest value is unbiased too; its relative standard deviation is √(2/((n+1)(n+2))).
  const I1_MINMAX = Math.min(...I1_DATA) + I1_MAX;
  const I1_SD_MINMAX = Math.sqrt(2 / ((I1_N + 1) * (I1_N + 2)));
  const I1_N_CORR = range(1, 100).find((n) => 1 / Math.sqrt(n * (n + 2)) <= 0.05);
  const I1_N_MOM = range(1, 1000).find((n) => 1 / Math.sqrt(3 * n) <= 0.05);

  const I2_K = 14;
  const I2_N = 200;
  const I2_P = I2_K / I2_N;
  const I2_SE = Math.sqrt(I2_P * (1 - I2_P) / I2_N);
  // Integer arithmetic: p(1 − p)/0.01² = 14 · 186/200² · 10⁴ = 651 exactly.
  const I2_ANS = Math.ceil(Math.round(I2_P * (1 - I2_P) / 0.0001 * 1e6) / 1e6);
  const I2_HALF = Math.ceil(Math.round(Z * Z * I2_P * (1 - I2_P) / 0.0001 * 1e6) / 1e6);
  const I2_UPPER = I2_P + Z * I2_SE;
  const I2_CAUTIOUS = Math.ceil(Math.round(I2_UPPER * (1 - I2_UPPER) / 0.0001 * 1e6) / 1e6);

  const I3_FILLS = [10, 25, 5, 40, 20];
  const I3_CANCEL = 3;
  const I3_CUT = 60;
  const I3_EXPOSURE = sum(I3_FILLS) + I3_CANCEL * I3_CUT;
  const I3_ANS = 60 * I3_FILLS.length / I3_EXPOSURE;
  const I3_NAIVE = 60 * I3_FILLS.length / sum(I3_FILLS);
  const I3_ALL = 60 * (I3_FILLS.length + I3_CANCEL) / I3_EXPOSURE;
  const I3_BINARY = Math.log((I3_FILLS.length + I3_CANCEL) / I3_CANCEL);

  SL.registerInterview(AREA, 1, [
    {
      id: 'm1-i1',
      title: L('Die unbekannte Obergrenze', 'The unknown upper limit'),
      difficulty: 1,
      tags: ['estimation', 'statistics'],
      prompt: L(T`<p>Ein Broker sagt, die Bestätigungszeit seiner Orders sei gleichverteilt zwischen 0 und einem Maximum von \(b\) Millisekunden – \(b\) nennt er nicht. Du misst vier Zeiten: 3,6; 7,4; 5,8 und 0,7 ms.</p><p>Den Mittelwert zu verdoppeln ist erwartungstreu, aber es geht besser. Welche erwartungstreue Schätzung von \(b\) streut am wenigsten, und welchen Wert hat sie hier?</p>`,
        T`<p>A broker says the acknowledgement time of his orders is uniform between 0 and a maximum of \(b\) milliseconds – he won’t say what \(b\) is. You measure four times: 3.6, 7.4, 5.8 and 0.7 ms.</p><p>Doubling the mean is unbiased, but you can do better. Which unbiased estimate of \(b\) scatters least, and what is its value here?</p>`),
      answer: I1_ANS,
      unit: 'ms',
      percentHint: false,
      mistakes: [
        { value: I1_MOM, message: L('Das ist 2 · x̄ – erwartungstreu, aber nicht die genauere Schätzung.', 'That is 2 · x̄ – unbiased, but not the more precise estimate.') },
        { value: I1_MAX, message: L('Das ist das Maximum selbst. Es liegt immer unter b, ist also im Mittel zu klein.', 'That is the maximum itself. It always lies below b, so it is too small on average.') },
        { value: I1_N / (I1_N - 1) * I1_MAX, message: L('Der Faktor ist (n + 1)/n = 5/4, nicht n/(n − 1).', 'The factor is (n + 1)/n = 5/4, not n/(n − 1).') },
        { value: I1_MINMAX, message: L('Das ist kleinster plus größter Wert – auch erwartungstreu, streut aber mehr als nötig.',
          'That is smallest plus largest value – unbiased too, but it scatters more than necessary.') }
      ],
      hints: [
        L('Welche einzelne Messung verrät am meisten über b?', 'Which single measurement tells you most about b?'),
        L('Das Maximum M liegt immer unter b. Wie weit darunter, im Mittel?', 'The maximum M always lies below b. How far below, on average?'),
        L(T`\(n\) zufällige Punkte teilen \([0, b]\) in \(n + 1\) im Mittel gleich lange Lücken.`, T`\(n\) random points cut \([0, b]\) into \(n + 1\) gaps of equal average length.`)
      ],
      steps: [
        L('Erkennt, dass das Maximum M = 7,4 ms eine Untergrenze für b ist und mehr verrät als der Mittelwert.', 'Sees that the maximum M = 7.4 ms is a lower bound for b and reveals more than the mean.'),
        L('Begründet E[M] = n/(n + 1) · b, etwa mit den n + 1 im Mittel gleich langen Lücken.', 'Justifies E[M] = n/(n + 1) · b, for instance with the n + 1 gaps of equal average length.'),
        L('Korrigiert die Verzerrung: (n + 1)/n · M = 5/4 · ' + num(I1_MAX) + ' = ' + num(I1_ANS) + ' ms.', 'Corrects the bias: (n + 1)/n · M = 5/4 · ' + num(I1_MAX) + ' = ' + num(I1_ANS) + ' ms.'),
        L('Vergleicht mit 2x̄ = ' + num(I1_MOM) + ' ms und begründet, warum die Schätzung aus M weniger streut.', 'Compares with 2x̄ = ' + num(I1_MOM) + ' ms and explains why the estimate from M scatters less.')
      ],
      solution: L(T`<p>\(2\bar x = ${tex(I1_MOM)}\) ms ist erwartungstreu, streut aber stark. Das Maximum \(M = ${tex(I1_MAX)}\) ms ist eine harte Untergrenze: \(b \ge ${tex(I1_MAX)}\). Vier zufällige Punkte teilen \([0, b]\) in fünf im Mittel gleich lange Lücken, also \(E[M] = \tfrac45\,b\). Die Korrektur</p>\[\tfrac{n+1}{n}M = \tfrac54 \cdot ${tex(I1_MAX)} = ${tex(I1_ANS)} \text{ ms}\]<p>ist erwartungstreu. Ihre Standardabweichung ist \(b/\sqrt{n(n+2)} \approx ${tex(I1_SD_CORR, 3)}\,b\), die von \(2\bar x\) dagegen \(b/\sqrt{3n} \approx ${tex(I1_SD_MOM, 3)}\,b\). Man kann zeigen, dass keine erwartungstreue Schätzung von \(b\) weniger streut. Auch kleinster plus größter Wert, hier \(${tex(I1_MINMAX)}\) ms, ist erwartungstreu, streut aber mit etwa \(${tex(I1_SD_MINMAX, 3)}\,b\) mehr.</p>`,
        T`<p>\(2\bar x = ${tex(I1_MOM)}\) ms is unbiased but scatters a lot. The maximum \(M = ${tex(I1_MAX)}\) ms is a hard lower bound: \(b \ge ${tex(I1_MAX)}\). Four random points cut \([0, b]\) into five gaps of equal average length, so \(E[M] = \tfrac45\,b\). The correction</p>\[\tfrac{n+1}{n}M = \tfrac54 \cdot ${tex(I1_MAX)} = ${tex(I1_ANS)} \text{ ms}\]<p>is unbiased. Its standard deviation is \(b/\sqrt{n(n+2)} \approx ${tex(I1_SD_CORR, 3)}\,b\), whereas that of \(2\bar x\) is \(b/\sqrt{3n} \approx ${tex(I1_SD_MOM, 3)}\,b\). One can show that no unbiased estimate of \(b\) scatters less. Smallest plus largest value, here \(${tex(I1_MINMAX)}\) ms, is unbiased too, but at about \(${tex(I1_SD_MINMAX, 3)}\,b\) it scatters more.</p>`),
      followUps: [
        {
          q: L('Was ist die Maximum-Likelihood-Schätzung von b?', 'What is the maximum likelihood estimate of b?'),
          a: L(T`Das Maximum \(M = ${tex(I1_MAX)}\) ms: \(L(b) = b^{-4}\) für \(b \ge M\) und 0 darunter, also liegt der Gipfel am Rand. Sie ist im Mittel um \(b/5\) zu klein.`,
            T`The maximum \(M = ${tex(I1_MAX)}\) ms: \(L(b) = b^{-4}\) for \(b \ge M\) and 0 below, so the peak lies at the edge. It is too small by \(b/5\) on average.`)
        },
        {
          q: L('Kann die Schätzung 2x̄ unmöglich sein?', 'Can the estimate 2x̄ be impossible?'),
          a: L(T`Ja, wenn \(2\bar x < M\). Hier nicht (\(${tex(I1_MOM)} > ${tex(I1_MAX)}\)), aber bei den Messungen 1, 1, 1 und 9 wäre \(2\bar x = 6 < 9\).`,
            T`Yes, if \(2\bar x < M\). Not here (\(${tex(I1_MOM)} > ${tex(I1_MAX)}\)), but with the measurements 1, 1, 1 and 9, \(2\bar x = 6 < 9\).`)
        },
        {
          q: L('Wie viele Messungen braucht jede der beiden Schätzungen, damit ihre Standardabweichung höchstens 5 % von b beträgt?', 'How many measurements does each of the two estimates need for its standard deviation to be at most 5% of b?'),
          a: L(T`Korrigiertes Maximum: \(n(n+2) \ge 400\), also \(n = ${I1_N_CORR}\). Doppelter Mittelwert: \(3n \ge 400\), also \(n = ${I1_N_MOM}\). Das Maximum wird wie \(1/n\) genauer, der Mittelwert nur wie \(1/\sqrt n\).`,
            T`Corrected maximum: \(n(n+2) \ge 400\), so \(n = ${I1_N_CORR}\). Doubled mean: \(3n \ge 400\), so \(n = ${I1_N_MOM}\). The maximum gets more precise like \(1/n\), the mean only like \(1/\sqrt n\).`)
        }
      ]
    },
    {
      id: 'm1-i2',
      title: L('Genug Quotes für einen Prozentpunkt', 'Enough quotes for one percentage point'),
      difficulty: 2,
      tags: ['estimation', 'market-making', 'variance'],
      prompt: L('<p>Du quotierst zwei Ticks vom Mittelkurs. Von 200 Quotes wurden 14 gefüllt. Deine Chefin will die Fill-Wahrscheinlichkeit mit einem Standardfehler von höchstens einem Prozentpunkt kennen.</p><p>Wie groß sind Schätzung und Standardfehler jetzt? Und wie viele Quotes brauchst du <strong>insgesamt</strong>, wenn die Fill-Wahrscheinlichkeit bei deiner jetzigen Schätzung bleibt?</p>',
        '<p>You quote two ticks from the mid-price. Of 200 quotes, 14 were filled. Your boss wants to know the fill probability with a standard error of at most one percentage point.</p><p>What are the estimate and its standard error now? And how many quotes do you need <strong>in total</strong>, if the fill probability stays at your current estimate?</p>'),
      answer: I2_ANS,
      tol: COUNT,
      percentHint: false,
      unit: L('Quotes', 'quotes'),
      mistakes: [
        { value: I2_ANS - I2_N, message: L('Das sind die zusätzlichen Quotes. Gefragt ist die Gesamtzahl.', 'Those are the additional quotes. The question asks for the total.') },
        { value: I2_N * I2_SE / 0.01, message: L('Der Standardfehler schrumpft nur wie 1/√n: Der Faktor zwischen jetzigem und gewünschtem Fehler muss quadriert werden.', 'The standard error shrinks only like 1/√n: the factor between the current and the desired error has to be squared.') },
        { value: 0.25 / 0.0001, message: L('Das ist der ungünstigste Fall p = 0,5. Du kennst p ungefähr: 7 %.', 'That is the worst case p = 0.5. You know p roughly: 7%.') }
      ],
      hints: [
        L(T`Der Standardfehler eines Anteils ist \(\sqrt{\hat p(1-\hat p)/n}\).`, T`The standard error of a share is \(\sqrt{\hat p(1-\hat p)/n}\).`),
        L(T`Setze \(\sqrt{0{,}07 \cdot 0{,}93/n} \le 0{,}01\) und löse nach \(n\) auf.`, T`Set \(\sqrt{0.07 \cdot 0.93/n} \le 0.01\) and solve for \(n\).`),
        L(T`Der Fehler schrumpft nur wie \(1/\sqrt n\).`, T`The error shrinks only like \(1/\sqrt n\).`)
      ],
      steps: [
        L(T`\(\hat p = 14/200 = 0{,}07\) und \(\text{SE} = \sqrt{0{,}07 \cdot 0{,}93/200} \approx 1{,}8\) Prozentpunkte.`, T`\(\hat p = 14/200 = 0.07\) and \(\text{SE} = \sqrt{0.07 \cdot 0.93/200} \approx 1.8\) percentage points.`),
        L(T`Bedingung \(\sqrt{0{,}0651/n} \le 0{,}01\), also \(n \ge 0{,}0651/0{,}0001 = 651\).`, T`Condition \(\sqrt{0.0651/n} \le 0.01\), so \(n \ge 0.0651/0.0001 = 651\).`),
        L('Antwort: 651 Quotes insgesamt, also 451 weitere – nicht 200 · 1,8.', 'Answer: 651 quotes in total, that is 451 more – not 200 · 1.8.'),
        L('Nennt die Annahmen: unabhängige Quotes, dieselbe Fill-Wahrscheinlichkeit über die Zeit, und dass sich p̂ beim Weiterzählen noch ändern kann.', 'States the assumptions: independent quotes, the same fill probability over time, and that p̂ may still change as you keep counting.')
      ],
      solution: L(T`<p>\(\hat p = ${tex(I2_P)}\), \(\text{SE} = \sqrt{${tex(I2_P)} \cdot ${tex(1 - I2_P)}/200} \approx ${tex(I2_SE, 4)}\), also etwa 1,8 Prozentpunkte. Für einen Prozentpunkt:</p>\[\sqrt{\frac{0{,}0651}{n}} \le 0{,}01 \iff n \ge \frac{0{,}0651}{0{,}0001} = ${I2_ANS}.\]<p>Du brauchst ${I2_ANS} Quotes insgesamt, also ${I2_ANS - I2_N} weitere. Der Fehler muss von \(${tex(I2_SE, 3)}\) auf \(0{,}01\) schrumpfen, um den Faktor \(${tex(I2_SE / 0.01, 2)}\). Weil er nur wie \(1/\sqrt n\) fällt, braucht es das Quadrat dieses Faktors an Daten: \(${I2_ANS}/${I2_N} \approx ${tex(I2_ANS / I2_N, 1)}\)-mal so viele Quotes.</p>`,
        T`<p>\(\hat p = ${tex(I2_P)}\), \(\text{SE} = \sqrt{${tex(I2_P)} \cdot ${tex(1 - I2_P)}/200} \approx ${tex(I2_SE, 4)}\), so about 1.8 percentage points. For one percentage point:</p>\[\sqrt{\frac{0.0651}{n}} \le 0.01 \iff n \ge \frac{0.0651}{0.0001} = ${I2_ANS}.\]<p>You need ${I2_ANS} quotes in total, that is ${I2_ANS - I2_N} more. The error has to shrink from \(${tex(I2_SE, 3)}\) to \(0.01\), by a factor of \(${tex(I2_SE / 0.01, 2)}\). Because it falls only like \(1/\sqrt n\), the data must grow by the square of that factor: \(${I2_ANS}/${I2_N} \approx ${tex(I2_ANS / I2_N, 1)}\) times as many quotes.</p>`),
      followUps: [
        {
          q: L('Passt eine Fill-Wahrscheinlichkeit von 10 % noch zu den 200 Quotes?', 'Is a fill probability of 10% still consistent with the 200 quotes?'),
          a: L(T`Das 95-%-Intervall \(0{,}07 \pm 1{,}96 \cdot ${tex(I2_SE, 4)}\) reicht etwa von ${pct(I2_P - Z * I2_SE, 1)} bis ${pct(I2_UPPER, 1)}. 10 % liegt knapp darin, ist also nicht ausgeschlossen.`,
            T`The 95% interval \(0.07 \pm 1.96 \cdot ${tex(I2_SE, 4)}\) runs from about ${pct(I2_P - Z * I2_SE, 1)} to ${pct(I2_UPPER, 1)}. 10% lies just inside, so it is not ruled out.`)
        },
        {
          q: L('Und wenn sie die halbe Breite des 95-%-Intervalls auf einen Prozentpunkt drücken will?', 'And if she wants the half-width of the 95% interval down to one percentage point?'),
          a: L(T`Dann gilt \(1{,}96\sqrt{0{,}0651/n} \le 0{,}01\), also \(n \ge 1{,}96^2 \cdot 651 \approx ${tex(Z * Z * 651, 1)}\): ${int(I2_HALF)} Quotes.`,
            T`Then \(1.96\sqrt{0.0651/n} \le 0.01\), so \(n \ge 1.96^2 \cdot 651 \approx ${tex(Z * Z * 651, 1)}\): ${int(I2_HALF)} quotes.`)
        },
        {
          q: L('Warum planst du mit 7 % und nicht mit dem ungünstigsten Fall p = 0,5?', 'Why plan with 7% rather than with the worst case p = 0.5?'),
          a: L(T`\(p(1-p)\) ist bei 0,5 am größten und verlangte 2500 Quotes – bei einer Fill-Wahrscheinlichkeit um 7 % viel zu vorsichtig. Wer vorsichtig sein will, plant mit der oberen Intervallgrenze von etwa ${pct(I2_UPPER, 1)}: dann ${I2_CAUTIOUS} Quotes.`,
            T`\(p(1-p)\) is largest at 0.5 and would demand 2,500 quotes – far too cautious for a fill probability around 7%. To be careful, plan with the upper end of the interval, about ${pct(I2_UPPER, 1)}: then ${I2_CAUTIOUS} quotes.`)
        }
      ]
    },
    {
      id: 'm1-i3',
      title: L('Fill-Zeiten mit zurückgezogenen Quotes', 'Fill times with withdrawn quotes'),
      difficulty: 3,
      tags: ['estimation', 'calculus', 'market-making'],
      prompt: L(T`<p>Du stellst 8 Quotes nacheinander und ziehst jede nach 60 Sekunden zurück, wenn sie bis dahin nicht gefüllt wurde. 5 Quotes wurden gefüllt, nach 10, 25, 5, 40 und 20 Sekunden; 3 wurden nach 60 Sekunden ungefüllt zurückgezogen.</p><p>Nimm an, die Zeit bis zum Fill ist exponentialverteilt mit Rate \(\lambda\), unabhängig von Quote zu Quote. Wie lautet die Maximum-Likelihood-Schätzung von \(\lambda\), pro Minute?</p>`,
        T`<p>You post 8 quotes one after another and withdraw each after 60 seconds if it has not been filled by then. 5 quotes were filled, after 10, 25, 5, 40 and 20 seconds; 3 were withdrawn unfilled after 60 seconds.</p><p>Assume the time to a fill is exponential with rate \(\lambda\), independent from quote to quote. What is the maximum likelihood estimate of \(\lambda\), per minute?</p>`),
      answer: I3_ANS,
      unit: PER_MIN,
      percentHint: false,
      mistakes: [
        { value: I3_NAIVE, message: L('Hier fehlen die zurückgezogenen Quotes. Auch sie tragen Information: 60 Sekunden ohne Fill.', 'The withdrawn quotes are missing here. They carry information too: 60 seconds without a fill.') },
        { value: I3_ALL, message: L('Die zurückgezogenen Quotes wurden wie Fills gezählt. Sie wurden aber nicht gefüllt.', 'The withdrawn quotes were counted as fills. But they were not filled.') },
        { value: I3_ANS / 60, message: L('Das ist die Rate pro Sekunde. Gefragt ist pro Minute.', 'That is the rate per second. The question asks per minute.') },
        { value: I3_BINARY, message: L('Das nutzt nur, ob eine Quote innerhalb von 60 Sekunden gefüllt wurde, nicht wann. Die Maximum-Likelihood-Schätzung verwendet die Zeiten.', 'That uses only whether a quote was filled within 60 seconds, not when. The maximum likelihood estimate uses the times.') }
      ],
      hints: [
        L('Eine zurückgezogene Quote ist auch eine Beobachtung: Sie war nach 60 Sekunden noch nicht gefüllt. Wie wahrscheinlich ist das?', 'A withdrawn quote is an observation too: it was still unfilled after 60 seconds. How likely is that?'),
        L(T`Gefüllt nach \(t\): Dichte \(\lambda e^{-\lambda t}\). Ungefüllt nach 60 s: \(P(T > 60) = e^{-60\lambda}\). Multipliziere alle acht Faktoren.`, T`Filled after \(t\): density \(\lambda e^{-\lambda t}\). Unfilled after 60 s: \(P(T > 60) = e^{-60\lambda}\). Multiply all eight factors.`),
        L(T`Logarithmiere und setze \(\ell'(\lambda) = 0\).`, T`Take logarithms and set \(\ell'(\lambda) = 0\).`)
      ],
      steps: [
        L('Erkennt, dass die 3 zurückgezogenen Quotes nicht weggelassen werden dürfen: Sie zeigen T > 60 s.', 'Sees that the 3 withdrawn quotes must not be dropped: they show T > 60 s.'),
        L(T`Stellt die Likelihood auf: \(\lambda^5 e^{-\lambda(10 + 25 + 5 + 40 + 20)} \cdot (e^{-60\lambda})^3\).`, T`Sets up the likelihood: \(\lambda^5 e^{-\lambda(10 + 25 + 5 + 40 + 20)} \cdot (e^{-60\lambda})^3\).`),
        L(T`\(\ell(\lambda) = 5\ln\lambda - 280\lambda\), \(\ell'(\lambda) = 5/\lambda - 280 = 0\), also \(\hat\lambda = 5/280\) pro Sekunde.`, T`\(\ell(\lambda) = 5\ln\lambda - 280\lambda\), \(\ell'(\lambda) = 5/\lambda - 280 = 0\), so \(\hat\lambda = 5/280\) per second.`),
        L('Rechnet in Minuten um (etwa 1,07 pro Minute) und deutet das Ergebnis: Fills geteilt durch die gesamte beobachtete Wartezeit.', 'Converts to minutes (about 1.07 per minute) and interprets the result: fills divided by the total observed waiting time.')
      ],
      solution: L(T`<p>Eine gefüllte Quote nach \(t\) Sekunden trägt \(\lambda e^{-\lambda t}\) bei, eine zurückgezogene \(P(T > 60) = e^{-60\lambda}\). Zusammen:</p>\[L(\lambda) = \lambda^5 e^{-${sum(I3_FILLS)}\lambda} \cdot e^{-${I3_CANCEL * I3_CUT}\lambda}, \qquad \ell(\lambda) = 5\ln\lambda - ${I3_EXPOSURE}\lambda.\]<p>\(\ell'(\lambda) = 5/\lambda - ${I3_EXPOSURE} = 0\) ergibt \(\hat\lambda = 5/${I3_EXPOSURE}\) pro Sekunde \(\approx ${tex(I3_ANS, 3)}\) pro Minute. Das ist „Fills geteilt durch die gesamte beobachtete Wartezeit“ – dieselbe Logik wie \(N/T\) beim Poisson-Prozess. Wer die zurückgezogenen Quotes weglässt, erhält \(5/${sum(I3_FILLS)}\) pro Sekunde, also ${num(I3_NAIVE, 2)} pro Minute, und überschätzt die Rate fast um das Dreifache.</p>`,
        T`<p>A quote filled after \(t\) seconds contributes \(\lambda e^{-\lambda t}\), a withdrawn one \(P(T > 60) = e^{-60\lambda}\). Together:</p>\[L(\lambda) = \lambda^5 e^{-${sum(I3_FILLS)}\lambda} \cdot e^{-${I3_CANCEL * I3_CUT}\lambda}, \qquad \ell(\lambda) = 5\ln\lambda - ${I3_EXPOSURE}\lambda.\]<p>\(\ell'(\lambda) = 5/\lambda - ${I3_EXPOSURE} = 0\) gives \(\hat\lambda = 5/${I3_EXPOSURE}\) per second \(\approx ${tex(I3_ANS, 3)}\) per minute. That is “fills divided by the total observed waiting time” – the same logic as \(N/T\) for the Poisson process. Dropping the withdrawn quotes gives \(5/${sum(I3_FILLS)}\) per second, that is ${num(I3_NAIVE, 2)} per minute, and overstates the rate almost threefold.</p>`),
      followUps: [
        {
          q: L('Was, wenn du nur wüsstest, ob jede Quote innerhalb von 60 Sekunden gefüllt wurde, aber nicht wann?', 'What if you only knew whether each quote was filled within 60 seconds, but not when?'),
          a: L(T`Dann ist jede Quote ein Bernoulli-Versuch mit \(p = 1 - e^{-\lambda \cdot 1\,\text{min}}\). Aus \(\hat p = 5/8\) folgt \(\hat\lambda = \ln(8/3) \approx ${tex(I3_BINARY, 2)}\) pro Minute – plausibel, aber etwas ungenauer, weil die Zeiten weggeworfen werden.`,
            T`Then each quote is a Bernoulli trial with \(p = 1 - e^{-\lambda \cdot 1\,\text{min}}\). \(\hat p = 5/8\) gives \(\hat\lambda = \ln(8/3) \approx ${tex(I3_BINARY, 2)}\) per minute – plausible, but somewhat less precise, because the times are thrown away.`)
        },
        {
          q: L('Warum ist „Fills geteilt durch gesamte Wartezeit“ auch ohne Rechnung einleuchtend?', 'Why does “fills divided by total waiting time” make sense even without calculation?'),
          a: L('Gedächtnislosigkeit (Prozesse 2): Jede Sekunde, die eine Quote im Buch steht, ist gleich viel Gelegenheit für einen Fill – egal, ob sie später gefüllt wird oder nicht. Man zählt Ereignisse pro beobachteter Zeit, wie N/T in Prozesse 3.',
            'Memorylessness (Processes 2): every second a quote sits in the book is the same opportunity for a fill – whether or not it is filled later. You count events per observed time, like N/T in Processes 3.')
        },
        {
          q: L('Welche Annahme ist im echten Markt am fragwürdigsten?', 'Which assumption is most questionable in a real market?'),
          a: L('Die konstante Rate: Fills kommen gebündelt, und der Abstand zum Mittelkurs ändert sich während der 60 Sekunden. Außerdem darf das Zurückziehen nicht von Information abhängen, die mit dem Fill zusammenhängt – sonst ist die Likelihood falsch.',
            'The constant rate: fills come in clusters, and the distance to the mid-price changes during the 60 seconds. Also, the withdrawal must not depend on information linked to the fill – otherwise the likelihood is wrong.')
        }
      ]
    }
  ]);
})(window.SL = window.SL || {});
