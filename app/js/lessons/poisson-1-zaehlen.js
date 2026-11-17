/* Lektion 1: Ankünfte in einem Zeitfenster – die Poisson-Verteilung. */
(function (SL) {
  'use strict';

  const T = String.raw;
  const L = SL.L;
  const { h, clear, typeset } = SL.ui;
  const { num, pct, tex } = SL.fmt;
  const S = SL.stats;

  // ---------- Calculation tasks ----------

  function exactCount(rng) {
    let rate;
    let t;
    do { // at most 6 orders expected, and k not far below the mean: "exactly 0 in 3 minutes at 4 per minute" is almost impossible
      rate = rng.pick([0.5, 1, 1.5, 2, 2.5, 3, 4]);
      t = rng.pick([0.5, 1, 2, 3]);
    } while (rate * t > 6);
    const mu = rate * t;
    const k = rng.int(Math.max(0, Math.round(mu) - 3), Math.min(6, Math.round(mu) + 2));
    const ans = S.poissonPmf(k, mu);
    return {
      prompt: L(T`<p>Orders kommen als Poisson-Prozess mit \(\lambda = ${tex(rate)}\) pro Minute an. Wie groß ist die Wahrscheinlichkeit, dass in einem Fenster von \(${tex(t)}\) ${t === 1 ? 'Minute' : 'Minuten'} <strong>genau ${k}</strong> ${k === 1 ? 'Order ankommt' : 'Orders ankommen'}?</p>`,
        T`<p>Orders arrive as a Poisson process with \(\lambda = ${tex(rate)}\) per minute. What is the probability that <strong>exactly ${k}</strong> ${k === 1 ? 'order arrives' : 'orders arrive'} in a window of \(${tex(t)}\) ${t === 1 ? 'minute' : 'minutes'}?</p>`),
      answer: ans,
      hints: [
        L(T`Berechne zuerst die erwartete Anzahl \(\mu = \lambda t\).`, T`First compute the expected number \(\mu = \lambda t\).`),
        T`\(P(N=k) = e^{-\mu}\,\mu^k / k!\)`
      ],
      solution: L(T`\(\mu = \lambda t = ${tex(rate)}\cdot ${tex(t)} = ${tex(mu)}\), also \[P(N=${k}) = e^{-${tex(mu)}}\,\frac{${tex(mu)}^{${k}}}{${k}!} \approx ${tex(ans, 4)}.\]`,
        T`\(\mu = \lambda t = ${tex(rate)}\cdot ${tex(t)} = ${tex(mu)}\), so \[P(N=${k}) = e^{-${tex(mu)}}\,\frac{${tex(mu)}^{${k}}}{${k}!} \approx ${tex(ans, 4)}.\]`),
      mistakes: t !== 1 ? [{ value: S.poissonPmf(k, rate), message: L('Hast du die Rate mit der Fensterlänge multipliziert?', 'Did you multiply the rate by the window length?') }] : []
    };
  }

  function atLeastOne(rng) {
    let rate;
    let secs;
    let mu;
    do {
      rate = rng.pick([3, 6, 9, 12, 30]);
      secs = rng.pick([5, 10, 15, 20, 30]);
      mu = rate * secs / 60;
    } while (mu < 0.25 || mu > 4);
    const ans = 1 - Math.exp(-mu);
    return {
      prompt: L(T`<p>Marktorders kommen mit \(\lambda = ${tex(rate)}\) pro <strong>Minute</strong>. Wie wahrscheinlich ist es, dass in den nächsten <strong>${secs} Sekunden</strong> mindestens eine Marktorder ankommt?</p>`,
        T`<p>Market orders arrive at \(\lambda = ${tex(rate)}\) per <strong>minute</strong>. What is the probability that at least one market order arrives in the next <strong>${secs} seconds</strong>?</p>`),
      answer: ans,
      hints: [
        L('Gleiche zuerst die Einheiten an: Wie viele Minuten sind ' + secs + ' Sekunden?', 'First make the units match: how many minutes are ' + secs + ' seconds?'),
        L(T`Rechne über das Gegenereignis: \(P(N\ge 1) = 1 - P(N=0)\).`, T`Use the complement: \(P(N\ge 1) = 1 - P(N=0)\).`)
      ],
      solution: L(T`\(t = ${secs}/60\) min, also \(\mu = ${tex(rate)}\cdot ${secs}/60 = ${tex(mu)}\). \[P(N\ge 1) = 1 - e^{-${tex(mu)}} \approx ${tex(ans, 4)}.\]`,
        T`\(t = ${secs}/60\) min, so \(\mu = ${tex(rate)}\cdot ${secs}/60 = ${tex(mu)}\). \[P(N\ge 1) = 1 - e^{-${tex(mu)}} \approx ${tex(ans, 4)}.\]`),
      mistakes: [
        { value: Math.exp(-mu), message: L('Das ist P(N = 0) – gefragt ist das Gegenereignis.', 'That is P(N = 0) – the question asks for the complement.') },
        { value: S.poissonPmf(1, mu), message: L('Das ist P(N = 1). „Mindestens eine“ umfasst auch 2, 3, … Orders.', 'That is P(N = 1). “At least one” also includes 2, 3, … orders.') }
      ]
    };
  }

  function atMost(rng) {
    let rate;
    let t;
    do {
      rate = rng.pick([1.5, 2, 2.5, 3, 4, 5]);
      t = rng.pick([1, 2]);
    } while (rate * t > 8);
    const mu = rate * t;
    const k = rng.int(1, 3);
    const terms = [];
    for (let i = 0; i <= k; i += 1) terms.push(S.poissonPmf(i, mu));
    const ans = S.sum(terms);
    const parts = terms.map((_, i) => T`\frac{${tex(mu)}^{${i}}}{${i}!}`).join(' + ');
    return {
      prompt: L(T`<p>Bei \(\lambda = ${tex(rate)}\) Orders pro Minute: Wie groß ist die Wahrscheinlichkeit, dass in \(${tex(t)}\) Minute${t === 1 ? '' : 'n'} <strong>höchstens ${k}</strong> ${k === 1 ? 'Order ankommt' : 'Orders ankommen'}?</p>`,
        T`<p>With \(\lambda = ${tex(rate)}\) orders per minute: what is the probability that <strong>at most ${k}</strong> ${k === 1 ? 'order arrives' : 'orders arrive'} in \(${tex(t)}\) minute${t === 1 ? '' : 's'}?</p>`),
      answer: ans,
      hints: [
        L(T`„Höchstens ${k}“ heißt \(N \in \{0, \dots, ${k}\}\). Addiere die Einzelwahrscheinlichkeiten.`, T`“At most ${k}” means \(N \in \{0, \dots, ${k}\}\). Add up the individual probabilities.`),
        L(T`Klammere \(e^{-\mu}\) aus: \(e^{-\mu}\big(1 + \mu + \mu^2/2! + \dots\big)\).`, T`Factor out \(e^{-\mu}\): \(e^{-\mu}\big(1 + \mu + \mu^2/2! + \dots\big)\).`)
      ],
      solution: T`\(\mu = ${tex(mu)}\). \[P(N\le ${k}) = e^{-${tex(mu)}}\Big(${parts}\Big) \approx ${tex(ans, 4)}.\]`,
      mistakes: [
        { value: S.poissonPmf(k, mu), message: L('Das ist P(N = ' + k + ') – gefragt ist „höchstens“.', 'That is P(N = ' + k + ') – the question asks for “at most”.') },
        { value: S.poissonCdf(k - 1, mu), message: L('Der Summand für k = ' + k + ' fehlt.', 'The term for k = ' + k + ' is missing.') }
      ]
    };
  }

  function increments(rng) {
    let rate, a, b, p1, p2, ans;
    do { // drawn again when the overlapping-intervals slip happens to give the same three digits
      rate = rng.pick([1, 1.5, 2]);
      a = rng.int(0, 3);
      b = rng.int(0, 3);
      p1 = S.poissonPmf(a, rate);
      p2 = S.poissonPmf(b, 2 * rate);
      ans = p1 * p2;
    } while (Number(ans.toPrecision(3)) === Number((p1 * S.poissonPmf(a + b, 3 * rate)).toPrecision(3)));
    return {
      prompt: L(T`<p>Orders kommen mit \(\lambda = ${tex(rate)}\) pro Minute. Wie groß ist \(P\big(N(1) = ${a},\; N(3) = ${a + b}\big)\), also: genau ${a} ${a === 1 ? 'Order' : 'Orders'} in der ersten Minute und insgesamt ${a + b} nach drei Minuten?</p>`,
        T`<p>Orders arrive at \(\lambda = ${tex(rate)}\) per minute. What is \(P\big(N(1) = ${a},\; N(3) = ${a + b}\big)\), i.e. exactly ${a} ${a === 1 ? 'order' : 'orders'} in the first minute and ${a + b} in total after three minutes?</p>`),
      answer: ans,
      hints: [
        L(T`Zerlege in disjunkte Intervalle: \(N(1)\) und den Zuwachs \(N(3) - N(1)\).`, T`Split into disjoint intervals: \(N(1)\) and the increment \(N(3) - N(1)\).`),
        L(T`Die Zuwächse sind unabhängig, und \(N(3)-N(1) \sim \mathrm{Poisson}(2\lambda)\).`, T`The increments are independent, and \(N(3)-N(1) \sim \mathrm{Poisson}(2\lambda)\).`)
      ],
      solution: L(T`\(\{N(1)=${a}, N(3)=${a + b}\} = \{N(1)=${a}\}\cap\{N(3)-N(1)=${b}\}\). Wegen unabhängiger und stationärer Zuwächse: \[P = e^{-${tex(rate)}}\frac{${tex(rate)}^{${a}}}{${a}!}\cdot e^{-${tex(2 * rate)}}\frac{${tex(2 * rate)}^{${b}}}{${b}!} \approx ${tex(p1, 4)}\cdot ${tex(p2, 4)} \approx ${tex(ans, 4)}.\]`,
        T`\(\{N(1)=${a}, N(3)=${a + b}\} = \{N(1)=${a}\}\cap\{N(3)-N(1)=${b}\}\). By independent and stationary increments: \[P = e^{-${tex(rate)}}\frac{${tex(rate)}^{${a}}}{${a}!}\cdot e^{-${tex(2 * rate)}}\frac{${tex(2 * rate)}^{${b}}}{${b}!} \approx ${tex(p1, 4)}\cdot ${tex(p2, 4)} \approx ${tex(ans, 4)}.\]`),
      mistakes: [
        { value: p1 * S.poissonPmf(a + b, 3 * rate), message: L(T`\(N(3)\) und \(N(1)\) überlappen sich – nur disjunkte Zuwächse sind unabhängig.`, T`\(N(3)\) and \(N(1)\) overlap – only disjoint increments are independent.`) }
      ]
    };
  }

  function spread(rng) {
    const rate = rng.pick([2, 3, 4, 5, 6, 8]);
    const t = rng.pick([1, 2, 5, 10]);
    const mu = rate * t;
    const ans = Math.sqrt(mu);
    return {
      prompt: L(T`<p>Fills kommen mit \(\lambda = ${tex(rate)}\) pro Minute. Wie groß ist die <strong>Standardabweichung</strong> der Anzahl der Fills in \(${tex(t)}\) ${t === 1 ? 'Minute' : 'Minuten'}?</p>`,
        T`<p>Fills arrive at \(\lambda = ${tex(rate)}\) per minute. What is the <strong>standard deviation</strong> of the number of fills in \(${tex(t)}\) ${t === 1 ? 'minute' : 'minutes'}?</p>`),
      answer: ans,
      tol: { rel: 0.01, abs: 0.01 },
      hints: [L(T`Beim Poisson-Prozess gilt \(\operatorname{Var}(N(t)) = \lambda t\).`, T`For a Poisson process, \(\operatorname{Var}(N(t)) = \lambda t\).`)],
      solution: L(T`\(\operatorname{Var}(N(t)) = \lambda t = ${tex(mu)}\), also \(\sigma = \sqrt{${tex(mu)}} \approx ${tex(ans, 3)}\). Relativ zum Mittelwert: \(\sigma/\mu = 1/\sqrt{\mu} \approx ${tex(1 / ans, 3)}\) – längere Fenster schwanken relativ weniger.`,
        T`\(\operatorname{Var}(N(t)) = \lambda t = ${tex(mu)}\), so \(\sigma = \sqrt{${tex(mu)}} \approx ${tex(ans, 3)}\). Relative to the mean: \(\sigma/\mu = 1/\sqrt{\mu} \approx ${tex(1 / ans, 3)}\) – longer windows fluctuate less in relative terms.`),
      mistakes: [{ value: mu, message: L('Das ist die Varianz. Gefragt ist ihre Wurzel.', 'That is the variance. The question asks for its square root.') }],
      percentHint: false
    };
  }

  // ---------- Lesson ----------

  SL.registerLesson({
    id: 'poisson-zaehlen',
    module: 'poisson',
    order: 1,
    title: L('Ankünfte in einem Zeitfenster', 'Arrivals in a time window'),
    summary: L('Wie viele Orders kommen in einer Minute? Die Poisson-Verteilung als Grenzfall vieler seltener, unabhängiger Ereignisse.',
      'How many orders arrive in a minute? The Poisson distribution as the limit of many rare, independent events.'),
    objectives: [
      L('Die Poisson-Verteilung als Grenzwert der Binomialverteilung verstehen.', 'Understand the Poisson distribution as a limit of the binomial distribution.'),
      L(T`\(P(N(t)=k)\), \(P(N(t)\ge 1)\) und \(P(N(t)\le k)\) sicher berechnen.`, T`Compute \(P(N(t)=k)\), \(P(N(t)\ge 1)\) and \(P(N(t)\le k)\) with confidence.`),
      L('Unabhängige und stationäre Zuwächse anwenden.', 'Apply independent and stationary increments.'),
      L('Varianz = Mittelwert als Fingerabdruck des Modells kennen.', 'Know variance = mean as the fingerprint of the model.')
    ],
    reading: [
      { pdf: 'poissonI', note: L('Definition, Zählverteilung (S. 1)', 'Definition, count distribution (p. 1)') },
      { pdf: 'etheridgeProb', note: L('Abschnitt 3: Binomial- und Poisson-Verteilung', 'Section 3: binomial and Poisson distributions') },
      { pdf: 'grinstead', note: L('Abschnitt 5.1: Poisson-Verteilung', 'Section 5.1: Poisson distribution') }
    ],

    predict: {
      prompt: L(T`<p>An einem Orderbuch kommen Marktorders zufällig und unabhängig voneinander an, im Mittel <strong>\(\lambda = 3\) pro Minute</strong>.</p><p>Wie groß ist die Wahrscheinlichkeit, dass in einer bestimmten Minute <strong>überhaupt keine</strong> Marktorder ankommt?</p>`,
        T`<p>Market orders arrive at an order book randomly and independently of each other, on average <strong>\(\lambda = 3\) per minute</strong>.</p><p>What is the probability that <strong>no market order at all</strong> arrives in a given minute?</p>`),
      kind: 'slider',
      slider: { label: L('Deine Schätzung für P(keine Order)', 'Your estimate for P(no order)'), min: 0, max: 50, step: 1, value: 20, format: (v) => v + L(' %', '%') },
      describe: (v) => v + L(' %', '%'),
      feedback(v) {
        const truth = 100 * Math.exp(-3);
        const diff = v - truth;
        let verdict;
        if (Math.abs(diff) <= 2.5) verdict = L('Sehr nah dran – deine Intuition für seltene Ereignisse ist gut kalibriert.', 'Very close – your intuition for rare events is well calibrated.');
        else if (diff > 0) verdict = L('Du hast die Wahrscheinlichkeit überschätzt. Für eine leere Minute müsste <em>jeder</em> der vielen kleinen Zeitabschnitte der Minute leer bleiben – das ist bei drei erwarteten Orders selten.', 'You overestimated the probability. For an empty minute, <em>every</em> one of the many small time slices in the minute would have to stay empty – that is rare when three orders are expected.');
        else verdict = L('Du hast die Wahrscheinlichkeit unterschätzt. Auch bei drei erwarteten Orders ist eine leere Minute keineswegs unmöglich – sie kommt etwa jede zwanzigste Minute vor.', 'You underestimated the probability. Even with three expected orders, an empty minute is far from impossible – it happens about once every twenty minutes.');
        return L(T`<p>Deine Vorhersage: <strong>${v} %</strong>. Wahrer Wert: \(P(N=0) = e^{-3} \approx 4{,}98\,\%\), also ungefähr jede 20. Minute.</p><p>${verdict}</p>`,
          T`<p>Your prediction: <strong>${v}%</strong>. True value: \(P(N=0) = e^{-3} \approx 4.98\%\), so roughly one minute in 20.</p><p>${verdict}</p>`);
      }
    },

    experiment: {
      intro: L('<p>Jedes simulierte Zeitfenster erzeugt Ankünfte aus zufälligen Wartezeiten und zählt sie. Sammle viele Fenster und vergleiche die Häufigkeiten mit der Poisson-Verteilung.</p><ol><li>Simuliere mindestens 1000 Fenster mit \\(\\lambda = 3\\) und \\(t = 1\\). Wie oft war das Fenster leer?</li><li>Verdopple \\(t\\). Was passiert mit Mittelwert und Varianz?</li><li>Vergleiche \\(\\lambda = 6,\\ t = 0{,}5\\) mit \\(\\lambda = 3,\\ t = 1\\). Was fällt auf?</li></ol>',
        '<p>Each simulated time window generates arrivals from random waiting times and counts them. Collect many windows and compare the frequencies with the Poisson distribution.</p><ol><li>Simulate at least 1000 windows with \\(\\lambda = 3\\) and \\(t = 1\\). How often was the window empty?</li><li>Double \\(t\\). What happens to the mean and the variance?</li><li>Compare \\(\\lambda = 6,\\ t = 0.5\\) with \\(\\lambda = 3,\\ t = 1\\). What do you notice?</li></ol>'),
      render(el, ctx) {
        let rate = 3;
        let width = 1;
        let counts = [];
        let lastTimes = null;

        const reset = () => {
          counts = [];
          lastTimes = null;
          draw();
        };
        const rateS = SL.ui.slider({ label: L(T`Rate \(\lambda\) pro Minute`, T`Rate \(\lambda\) per minute`), min: 0.5, max: 10, step: 0.5, value: rate, format: (v) => num(v, 1), onInput: (v) => { rate = v; reset(); } });
        const widthS = SL.ui.slider({ label: L(T`Fensterlänge \(t\)`, T`Window length \(t\)`), min: 0.5, max: 5, step: 0.5, value: width, format: (v) => num(v, 1) + ' min', onInput: (v) => { width = v; reset(); } });

        function simulate(n) {
          const rng = SL.random.createRng();
          for (let i = 0; i < n; i += 1) {
            lastTimes = SL.random.poissonArrivals(rng, rate, width);
            counts.push(lastTimes.length);
          }
          ctx.markRun();
          draw();
        }

        const lineBox = h('div', { class: 'chart-wrap' });
        const histBox = h('div', { class: 'chart-wrap' });
        const tableBox = h('div', { class: 'table-scroll' });
        const note = h('div');

        el.appendChild(h('div', { class: 'controls' }, rateS.el, widthS.el));
        el.appendChild(h('div', { class: 'actions' },
          SL.ui.button(L('1 Fenster', '1 window'), () => simulate(1)),
          SL.ui.button(L('+ 100 Fenster', '+ 100 windows'), () => simulate(100)),
          SL.ui.button(L('+ 1000 Fenster', '+ 1000 windows'), () => simulate(1000), 'btn-primary'),
          SL.ui.button(L('Zurücksetzen', 'Reset'), reset, 'btn-ghost')));
        el.appendChild(h('div', { class: 'chart-title' }, L('Letztes simuliertes Fenster', 'Last simulated window')));
        el.appendChild(lineBox);
        el.appendChild(h('div', { class: 'chart-title' }, L('Wie oft kamen k Orders? Simulation vs. Poisson-Verteilung', 'How often did k orders arrive? Simulation vs. Poisson distribution')));
        el.appendChild(histBox);
        el.appendChild(SL.ui.legend([
          { cls: 'c-emp', label: L('Simulation (relative Häufigkeit)', 'Simulation (relative frequency)') },
          { cls: 'c-theory', label: T`Poisson(\(\lambda t\))` }
        ]));
        el.appendChild(tableBox);
        el.appendChild(note);

        function draw() {
          const mu = rate * width;
          clear(lineBox);
          SL.timeline(lineBox, [{ times: lastTimes || [], label: !lastTimes ? L('noch leer', 'empty so far') : lastTimes.length === 1 ? L('1 Ankunft', '1 arrival') : lastTimes.length + L(' Ankünfte', ' arrivals'), cls: 'c-emp' }], width, { xLabel: L('Zeit in Minuten', 'Time in minutes'), labelWidth: 100 });

          const maxK = Math.max(6, Math.ceil(mu + 4 * Math.sqrt(mu) + 1));
          const tallied = S.tally(counts, maxK);
          const n = counts.length;
          const emp = tallied.counts.map((c, k) => ({ x: k, y: n ? c / n : 0 }));
          const theory = tallied.counts.map((_, k) => [k, S.poissonPmf(k, mu)]);
          const yMax = Math.max(0.05, ...emp.map((e) => e.y), ...theory.map((p) => p[1])) * 1.15;
          clear(histBox);
          SL.Chart(histBox, { x: [-0.7, maxK + 0.7], y: [0, yMax], height: 250, integerX: true, xLabel: L('Anzahl k im Fenster', 'Number k in the window'), yLabel: L('Anteil', 'Share'), yFormat: (v) => pct(v, 0) })
            .bars(emp, { cls: 'c-emp', width: 0.7 })
            .dots(theory, { cls: 'c-theory', r: 4 });

          clear(tableBox);
          const m = n ? S.mean(counts) : NaN;
          const v = n > 1 ? S.variance(counts) : NaN;
          tableBox.appendChild(SL.ui.statTable(['', 'Simulation', L('Poisson-Theorie', 'Poisson theory')], [
            [L('Simulierte Fenster', 'Simulated windows'), String(n), '–'],
            [L('Anteil leerer Fenster', 'Share of empty windows'), n ? pct(tallied.counts[0] / n, 2) : '–', pct(Math.exp(-mu), 2)],
            [L('Mittelwert der Anzahl', 'Mean count'), num(m, 3), num(mu, 3)],
            [L('Varianz der Anzahl', 'Variance of the count'), num(v, 3), num(mu, 3)]
          ]));

          clear(note);
          const pred = ctx.state.prediction;
          if (rate === 3 && width === 1 && n >= 300) {
            note.appendChild(h('div', { class: 'observation', html: L('Deine Vorhersage war <strong>' + pred + ' %</strong>. In ' + n + ' simulierten Minuten waren <strong>' + pct(tallied.counts[0] / n, 1) + '</strong> leer.',
              'Your prediction was <strong>' + pred + '%</strong>. In ' + n + ' simulated minutes, <strong>' + pct(tallied.counts[0] / n, 1) + '</strong> were empty.') }));
          } else if (!(rate === 3 && width === 1)) {
            note.appendChild(h('div', { class: 'observation', html: L('Zum Prüfen deiner Vorhersage: λ = 3 und t = 1 einstellen und mindestens 300 Fenster simulieren.', 'To check your prediction: set λ = 3 and t = 1 and simulate at least 300 windows.') }));
          }
          typeset(el);
        }
        draw();
      }
    },

    explain: {
      selfPrompt: L(T`<p>Erkläre in zwei, drei Sätzen: Warum ist eine leere Minute bei \(\lambda = 3\) selten (rund 5 %), aber keineswegs unmöglich? Und warum hängt die Verteilung nur vom Produkt \(\lambda t\) ab?</p>`,
        T`<p>Explain in two or three sentences: why is an empty minute at \(\lambda = 3\) rare (about 5%) but far from impossible? And why does the distribution depend only on the product \(\lambda t\)?</p>`),
      html: L(T`
<h3>Vom Münzwurf zum Poisson-Prozess</h3>
<p>Zerlege das Zeitfenster \([0,t]\) in \(n\) winzige Abschnitte der Länge \(t/n\) und nimm an:</p>
<ul>
  <li>In jedem Abschnitt kommt mit Wahrscheinlichkeit \(\lambda t/n\) eine Order an, zwei oder mehr praktisch nie.</li>
  <li>Die Abschnitte beeinflussen einander nicht.</li>
</ul>
<p>Dann ist die Anzahl binomialverteilt mit \(n\) Versuchen und Erfolgswahrscheinlichkeit \(p = \lambda t/n\). Für immer feinere Zerlegungen gilt</p>
\[\binom{n}{k}\Big(\frac{\lambda t}{n}\Big)^{k}\Big(1-\frac{\lambda t}{n}\Big)^{n-k} \;\xrightarrow{\;n\to\infty\;}\; e^{-\lambda t}\,\frac{(\lambda t)^{k}}{k!}.\]
<div class="widget" data-widget="binomial"></div>
<p>Speziell für \(k = 0\) müssen alle \(n\) Abschnitte leer bleiben: \((1-\lambda t/n)^n \to e^{-\lambda t}\). Bei \(\lambda t = 3\) ist das \(e^{-3} \approx 0{,}0498\). Jeder einzelne Abschnitt ist sehr wahrscheinlich leer – aber dass <em>alle</em> leer bleiben, ist selten.</p>

<div class="definition">
  <div class="box-title">Definition: Poisson-Prozess mit Rate \(\lambda > 0\)</div>
  <p>Ein Zählprozess \((N(t))_{t\ge 0}\) mit</p>
  <ol>
    <li>\(N(0) = 0\),</li>
    <li><strong>unabhängigen Zuwächsen:</strong> Anzahlen in disjunkten Intervallen sind unabhängig,</li>
    <li><strong>stationären Zuwächsen:</strong> \(N(s+t) - N(s) \sim \mathrm{Poisson}(\lambda t)\) für alle \(s, t \ge 0\).</li>
  </ol>
</div>
<p>Daraus folgt</p>
\[P(N(t)=k) = e^{-\lambda t}\,\frac{(\lambda t)^k}{k!}, \qquad E[N(t)] = \operatorname{Var}(N(t)) = \lambda t.\]
<p>Die Verteilung hängt nur von der erwarteten Anzahl \(\mu = \lambda t\) ab: 6 Orders pro Minute über eine halbe Minute verhalten sich genauso wie 3 Orders pro Minute über eine ganze Minute.</p>
<p><strong>Varianz gleich Mittelwert</strong> ist der Fingerabdruck des Poisson-Modells. In Lektion 5 prüfst du damit echte Daten.</p>

<div class="pitfall">
  <div class="box-title">Typische Fehler</div>
  <ul>
    <li>Einheiten nicht angleichen: \(\lambda\) pro Minute, \(t\) in Sekunden – erst umrechnen, dann \(\mu = \lambda t\) bilden.</li>
    <li>„Mindestens eine“ direkt aufsummieren: einfacher über das Gegenereignis, \(P(N \ge 1) = 1 - e^{-\lambda t}\).</li>
    <li>Überlappende Intervalle als unabhängig behandeln: \(N(1)\) und \(N(3)\) sind abhängig, \(N(1)\) und \(N(3) - N(1)\) nicht.</li>
  </ul>
</div>
<div class="bridge">
  <div class="box-title">Brücke zum Market Making</div>
  <p>In Modellen wie Avellaneda–Stoikov kommen die Marktorders, die eine Quote treffen, als Poisson-Prozess an. Die Anzahl der Fills zwischen zwei Quote-Updates ist dann Poisson-verteilt – und damit auch, wie weit sich dein Inventar bewegen kann, bevor du reagierst.</p>
</div>`, T`
<h3>From coin tosses to the Poisson process</h3>
<p>Split the time window \([0,t]\) into \(n\) tiny slices of length \(t/n\) and assume:</p>
<ul>
  <li>In each slice an order arrives with probability \(\lambda t/n\); two or more practically never.</li>
  <li>The slices do not influence each other.</li>
</ul>
<p>Then the count is binomial with \(n\) trials and success probability \(p = \lambda t/n\). For ever finer splits,</p>
\[\binom{n}{k}\Big(\frac{\lambda t}{n}\Big)^{k}\Big(1-\frac{\lambda t}{n}\Big)^{n-k} \;\xrightarrow{\;n\to\infty\;}\; e^{-\lambda t}\,\frac{(\lambda t)^{k}}{k!}.\]
<div class="widget" data-widget="binomial"></div>
<p>In particular, for \(k = 0\) all \(n\) slices must stay empty: \((1-\lambda t/n)^n \to e^{-\lambda t}\). With \(\lambda t = 3\) this is \(e^{-3} \approx 0.0498\). Each single slice is very likely to be empty – but that <em>all</em> of them stay empty is rare.</p>

<div class="definition">
  <div class="box-title">Definition: Poisson process with rate \(\lambda > 0\)</div>
  <p>A counting process \((N(t))_{t\ge 0}\) with</p>
  <ol>
    <li>\(N(0) = 0\),</li>
    <li><strong>independent increments:</strong> counts in disjoint intervals are independent,</li>
    <li><strong>stationary increments:</strong> \(N(s+t) - N(s) \sim \mathrm{Poisson}(\lambda t)\) for all \(s, t \ge 0\).</li>
  </ol>
</div>
<p>It follows that</p>
\[P(N(t)=k) = e^{-\lambda t}\,\frac{(\lambda t)^k}{k!}, \qquad E[N(t)] = \operatorname{Var}(N(t)) = \lambda t.\]
<p>The distribution depends only on the expected number \(\mu = \lambda t\): 6 orders per minute over half a minute behave exactly like 3 orders per minute over a whole minute.</p>
<p><strong>Variance equals mean</strong> is the fingerprint of the Poisson model. In lesson 5 you use it to test real data.</p>

<div class="pitfall">
  <div class="box-title">Common mistakes</div>
  <ul>
    <li>Not matching units: \(\lambda\) per minute, \(t\) in seconds – convert first, then form \(\mu = \lambda t\).</li>
    <li>Adding up “at least one” directly: it is easier via the complement, \(P(N \ge 1) = 1 - e^{-\lambda t}\).</li>
    <li>Treating overlapping intervals as independent: \(N(1)\) and \(N(3)\) are dependent, \(N(1)\) and \(N(3) - N(1)\) are not.</li>
  </ul>
</div>
<div class="bridge">
  <div class="box-title">Bridge to market making</div>
  <p>In models such as Avellaneda–Stoikov, the market orders that hit a quote arrive as a Poisson process. The number of fills between two quote updates is then Poisson distributed – and so is how far your inventory can move before you react.</p>
</div>`),
      widgets: {
        binomial(el) {
          const mu = 3;
          const chartBox = h('div');
          const info = h('p', { class: 'muted small' });
          el.appendChild(h('div', { class: 'box-title' }, L('Ausprobieren: Binomial(n, 3/n) nähert sich Poisson(3)', 'Try it: Binomial(n, 3/n) approaches Poisson(3)')));
          const s = SL.ui.slider({ label: L('Anzahl Teilabschnitte n', 'Number of slices n'), min: 4, max: 200, step: 1, value: 5, format: (v) => String(v), onInput: draw });
          el.appendChild(s.el);
          el.appendChild(chartBox);
          el.appendChild(SL.ui.legend([{ cls: 'c-emp', label: 'Binomial(n, 3/n)' }, { cls: 'c-theory', label: 'Poisson(3)' }]));
          el.appendChild(info);
          function draw(n) {
            const p = mu / n;
            const ks = Array.from({ length: 11 }, (_, k) => k);
            // Poisson(3) puts negligible mass beyond k = 60.
            let tv = 0;
            for (let k = 0; k <= 60; k += 1) tv += Math.abs(S.binomialPmf(k, n, p) - S.poissonPmf(k, mu));
            clear(chartBox);
            SL.Chart(chartBox, { x: [-0.7, 10.7], y: [0, 0.45], height: 210, integerX: true, xLabel: L('Anzahl k', 'Number k'), yFormat: (v) => pct(v, 0) })
              .bars(ks.map((k) => ({ x: k, y: S.binomialPmf(k, n, p) })), { cls: 'c-emp', width: 0.7 })
              .dots(ks.map((k) => [k, S.poissonPmf(k, mu)]), { cls: 'c-theory', r: 4 });
            info.textContent = 'p = 3/n = ' + num(p, 4) + L(' · P(leer) = (1 − p)^n = ', ' · P(empty) = (1 − p)^n = ') + num(Math.pow(1 - p, n), 4) +
              ' (Poisson: ' + num(Math.exp(-mu), 4) + ')' + L(' · Abstand der Verteilungen (Totalvariation): ', ' · distance between the distributions (total variation): ') + num(tv / 2, 4);
          }
          draw(5);
        }
      }
    },

    calculate: {
      required: 3,
      generators: [exactCount, atLeastOne, atMost, increments, spread]
    },

    apply: {
      build(rng) {
        const rate = rng.pick([0.8, 1.2, 1.5, 2]);
        const interval = rng.pick([2, 3]);
        const mu = rate * interval;
        const pAtLeast3 = 1 - S.poissonCdf(2, mu);
        const emptyPerHour = (60 / interval) * Math.exp(-mu);
        const half = Math.LN2 / rate;
        return {
          intro: L(T`<p><strong>Szenario.</strong> Du betreibst einen einfachen Market Maker auf einer Seite des Orderbuchs. Marktorders, die deine Quote treffen, kommen als Poisson-Prozess mit <strong>\(\lambda = ${tex(rate)}\) pro Minute</strong>. Du passt deine Quotes alle <strong>${interval} Minuten</strong> an. Jeder Fill verändert dein Inventar um eine Einheit.</p>`,
            T`<p><strong>Scenario.</strong> You run a simple market maker on one side of the order book. Market orders that hit your quote arrive as a Poisson process with <strong>\(\lambda = ${tex(rate)}\) per minute</strong>. You update your quotes every <strong>${interval} minutes</strong>. Each fill changes your inventory by one unit.</p>`),
          tasks: [
            {
              prompt: L('<p>Wie viele Fills erwartest du zwischen zwei Quote-Updates?</p>', '<p>How many fills do you expect between two quote updates?</p>'),
              answer: mu,
              tol: { rel: 0.01, abs: 0.01 },
              percentHint: false,
              hints: [L(T`Erwartete Anzahl \(= \lambda \cdot\) Intervalllänge.`, T`Expected number \(= \lambda \cdot\) interval length.`)],
              solution: T`\(E[N] = \lambda \cdot ${interval} = ${tex(mu)}\).`
            },
            {
              prompt: L('<p>Mit welcher Wahrscheinlichkeit bewegt sich dein Inventar zwischen zwei Updates um <strong>mindestens 3 Einheiten</strong> (also mindestens 3 Fills)?</p>',
                '<p>With what probability does your inventory move by <strong>at least 3 units</strong> between two updates (i.e. at least 3 fills)?</p>'),
              answer: pAtLeast3,
              hints: [L(T`Gegenereignis: höchstens 2 Fills, \(P(N\le 2) = e^{-\mu}(1 + \mu + \mu^2/2)\).`, T`Complement: at most 2 fills, \(P(N\le 2) = e^{-\mu}(1 + \mu + \mu^2/2)\).`)],
              solution: T`\(\mu = ${tex(mu)}\): \[P(N\ge 3) = 1 - e^{-${tex(mu)}}\Big(1 + ${tex(mu)} + \frac{${tex(mu)}^2}{2}\Big) \approx ${tex(pAtLeast3, 4)}.\]`,
              mistakes: [{ value: 1 - S.poissonCdf(3, mu), message: L('„Mindestens 3“ schließt 3 mit ein – das Gegenereignis ist „höchstens 2“.', '“At least 3” includes 3 – the complement is “at most 2”.') }]
            },
            {
              prompt: L('<p>Eine Stunde hat ' + (60 / interval) + ' Update-Intervalle. Wie viele davon bleiben im Mittel <strong>ganz ohne Fill</strong>?</p>',
                '<p>An hour has ' + (60 / interval) + ' update intervals. On average, how many of them stay <strong>completely without a fill</strong>?</p>'),
              answer: emptyPerHour,
              tol: { rel: 0.02, abs: 0.01 },
              percentHint: false,
              hints: [L('Erwartungswert einer Summe von Indikatoren: Anzahl Intervalle × Wahrscheinlichkeit, dass ein Intervall leer ist.', 'Expectation of a sum of indicators: number of intervals × probability that an interval is empty.')],
              solution: L(T`\(P(\text{leer}) = e^{-${tex(mu)}} \approx ${tex(Math.exp(-mu), 4)}\), also \(${60 / interval}\cdot ${tex(Math.exp(-mu), 4)} \approx ${tex(emptyPerHour, 3)}\) leere Intervalle pro Stunde.`,
                T`\(P(\text{empty}) = e^{-${tex(mu)}} \approx ${tex(Math.exp(-mu), 4)}\), so \(${60 / interval}\cdot ${tex(Math.exp(-mu), 4)} \approx ${tex(emptyPerHour, 3)}\) empty intervals per hour.`)
            },
            {
              prompt: L('<p>Bei welcher Intervalllänge (in Minuten) wäre die Wahrscheinlichkeit, dass zwischen zwei Updates <strong>mindestens ein</strong> Fill passiert, genau 50 %?</p>',
                '<p>For which interval length (in minutes) would the probability of <strong>at least one</strong> fill between two updates be exactly 50%?</p>'),
              answer: half,
              tol: { rel: 0.01, abs: 0.005 },
              percentHint: false,
              unit: L('Minuten', 'minutes'),
              hints: [L(T`Löse \(1 - e^{-\lambda T} = 0{,}5\) nach \(T\) auf.`, T`Solve \(1 - e^{-\lambda T} = 0.5\) for \(T\).`)],
              solution: L(T`\(e^{-\lambda T} = 1/2 \Rightarrow T = \ln 2 / \lambda = 0{,}6931/${tex(rate)} \approx ${tex(half, 3)}\) Minuten.`,
                T`\(e^{-\lambda T} = 1/2 \Rightarrow T = \ln 2 / \lambda = 0.6931/${tex(rate)} \approx ${tex(half, 3)}\) minutes.`)
            }
          ]
        };
      },
      lab: {
        title: L('Zählverteilung selbst simulieren', 'Simulate the count distribution yourself'),
        text: L('<p>Baue das Experiment selbst nach: Ankünfte aus exponentiellen Wartezeiten erzeugen, pro Fenster zählen und mit der Poisson-Verteilung vergleichen. Erweiterung: Vergleiche mit <code>rng.poisson(lam * t, n_windows)</code> und zeichne beide Häufigkeiten.</p>',
          '<p>Rebuild the experiment yourself: generate arrivals from exponential waiting times, count them per window and compare with the Poisson distribution. Extension: compare with <code>rng.poisson(lam * t, n_windows)</code> and plot both frequencies.</p>'),
        code: L([
          'import numpy as np',
          'from math import exp, factorial',
          '',
          'rng = np.random.default_rng(42)',
          'lam, t, n_windows = 3.0, 1.0, 10_000',
          '',
          '# Ankünfte über exponentielle Wartezeiten erzeugen und je Fenster zählen',
          'counts = np.empty(n_windows, dtype=int)',
          'for i in range(n_windows):',
          '    time, k = rng.exponential(1 / lam), 0',
          '    while time < t:',
          '        k += 1',
          '        time += rng.exponential(1 / lam)',
          '    counts[i] = k',
          '',
          'print("Anteil leerer Fenster:", np.mean(counts == 0), " Theorie:", exp(-lam * t))',
          'print("Mittelwert:", counts.mean(), " Varianz:", counts.var(ddof=1), " Theorie:", lam * t)',
          '',
          'for k in range(8):',
          '    theo = exp(-lam * t) * (lam * t) ** k / factorial(k)',
          '    print(f"k={k}:  Simulation {np.mean(counts == k):.4f}   Poisson {theo:.4f}")'
        ].join('\n'), [
          'import numpy as np',
          'from math import exp, factorial',
          '',
          'rng = np.random.default_rng(42)',
          'lam, t, n_windows = 3.0, 1.0, 10_000',
          '',
          '# Generate arrivals from exponential waiting times and count them per window',
          'counts = np.empty(n_windows, dtype=int)',
          'for i in range(n_windows):',
          '    time, k = rng.exponential(1 / lam), 0',
          '    while time < t:',
          '        k += 1',
          '        time += rng.exponential(1 / lam)',
          '    counts[i] = k',
          '',
          'print("Share of empty windows:", np.mean(counts == 0), " theory:", exp(-lam * t))',
          'print("Mean:", counts.mean(), " variance:", counts.var(ddof=1), " theory:", lam * t)',
          '',
          'for k in range(8):',
          '    theo = exp(-lam * t) * (lam * t) ** k / factorial(k)',
          '    print(f"k={k}:  simulation {np.mean(counts == k):.4f}   Poisson {theo:.4f}")'
        ].join('\n'))
      },
      reflection: {
        random: L('Die Ankunftszeitpunkte der Marktorders, die deine Quote treffen – und damit die Anzahl der Fills pro Intervall und die Inventaränderung.',
          'The arrival times of the market orders that hit your quote – and hence the number of fills per interval and the change in inventory.'),
        info: L('Zum Update-Zeitpunkt kennst du die bisherigen Fills und dein Inventar, nicht aber die Ankünfte im nächsten Intervall. Auch λ ist nur geschätzt.',
          'At the time of the update you know the fills so far and your inventory, but not the arrivals in the next interval. λ, too, is only an estimate.'),
        assumptions: L('Konstante Rate im Intervall, unabhängige Ankünfte, nie zwei Fills gleichzeitig – und die Rate hängt nicht von deinen eigenen Quotes oder vom Marktzustand ab.',
          'A constant rate within the interval, independent arrivals, never two fills at once – and a rate that depends neither on your own quotes nor on the state of the market.'),
        falsify: L('Die Varianz der Fill-Anzahlen pro Intervall ist deutlich größer als ihr Mittelwert, Fills häufen sich nach Preissprüngen, oder die Rate hängt sichtbar von der Tageszeit ab.',
          'The variance of the fill counts per interval is clearly larger than their mean, fills cluster after price jumps, or the rate visibly depends on the time of day.')
      }
    }
  });
})(window.SL = window.SL || {});
