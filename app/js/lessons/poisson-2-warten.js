/* Lektion 2: Wartezeiten zwischen Ankünften – Exponentialverteilung und Gedächtnislosigkeit. */
(function (SL) {
  'use strict';

  const T = String.raw;
  const L = SL.L;
  const { h, clear, typeset } = SL.ui;
  const { num, pct, tex } = SL.fmt;
  const S = SL.stats;

  // ---------- Calculation tasks ----------

  function survival(rng) {
    let rate;
    let secs;
    let mu;
    do {
      rate = rng.pick([1, 2, 3, 4, 6]);
      secs = rng.pick([10, 15, 20, 30, 45]);
      mu = rate * secs / 60;
    } while (mu < 0.2 || mu > 2.5);
    const ans = Math.exp(-mu);
    return {
      prompt: L(T`<p>Marktorders kommen mit \(\lambda = ${tex(rate)}\) pro Minute. Wie wahrscheinlich ist es, dass du nach der letzten Order <strong>länger als ${secs} Sekunden</strong> auf die nächste warten musst?</p>`,
        T`<p>Market orders arrive at \(\lambda = ${tex(rate)}\) per minute. What is the probability that after the last order you have to wait <strong>longer than ${secs} seconds</strong> for the next one?</p>`),
      answer: ans,
      hints: [
        T`\(P(T > t) = P(N(t) = 0)\).`,
        L('Rechne die Sekunden in Minuten um, bevor du λ·t bildest.', 'Convert the seconds into minutes before you form λ·t.')
      ],
      solution: T`\(t = ${secs}/60\) min. \[P(T > t) = e^{-\lambda t} = e^{-${tex(rate)}\cdot ${secs}/60} = e^{-${tex(mu)}} \approx ${tex(ans, 4)}.\]`,
      mistakes: [{ value: 1 - ans, message: L(T`Das ist \(P(T \le t)\) – gefragt ist, dass du länger wartest.`, T`That is \(P(T \le t)\) – the question asks for a longer wait.`) }]
    };
  }

  function median(rng) {
    const rate = rng.pick([0.5, 1, 1.5, 2, 3, 4]);
    const ans = 60 * Math.LN2 / rate;
    return {
      prompt: L(T`<p>Fills kommen mit \(\lambda = ${tex(rate)}\) pro Minute. Wie groß ist der <strong>Median</strong> der Wartezeit bis zum nächsten Fill – in <strong>Sekunden</strong>?</p>`,
        T`<p>Fills arrive at \(\lambda = ${tex(rate)}\) per minute. What is the <strong>median</strong> waiting time until the next fill – in <strong>seconds</strong>?</p>`),
      answer: ans,
      tol: { rel: 0.01, abs: 0.1 },
      unit: L('Sekunden', 'seconds'),
      percentHint: false,
      hints: [L(T`Der Median \(m\) erfüllt \(P(T \le m) = 1/2\), also \(e^{-\lambda m} = 1/2\).`, T`The median \(m\) satisfies \(P(T \le m) = 1/2\), i.e. \(e^{-\lambda m} = 1/2\).`)],
      solution: L(T`\(m = \ln 2/\lambda = 0{,}6931/${tex(rate)}\) min \(\approx ${tex(ans, 1)}\) s. Der Median liegt deutlich unter dem Mittelwert \(1/\lambda = ${tex(60 / rate, 1)}\) s, weil die Verteilung rechtsschief ist.`,
        T`\(m = \ln 2/\lambda = 0.6931/${tex(rate)}\) min \(\approx ${tex(ans, 1)}\) s. The median lies well below the mean \(1/\lambda = ${tex(60 / rate, 1)}\) s because the distribution is right-skewed.`),
      mistakes: [
        { value: 60 / rate, message: L('Das ist der Erwartungswert 1/λ. Der Median ist kleiner.', 'That is the expected value 1/λ. The median is smaller.') },
        { value: Math.LN2 / rate, message: L('Das Ergebnis ist in Minuten – gefragt sind Sekunden.', 'That result is in minutes – the question asks for seconds.') }
      ]
    };
  }

  function between(rng) {
    const rate = rng.pick([0.5, 1, 2, 3]);
    const a = rng.pick([0.25, 0.5, 1]);
    const b = a + rng.pick([0.5, 1, 1.5]);
    const ans = Math.exp(-rate * a) - Math.exp(-rate * b);
    return {
      prompt: L(T`<p>Bei \(\lambda = ${tex(rate)}\) Ankünften pro Minute: Wie groß ist die Wahrscheinlichkeit, dass die Wartezeit bis zur nächsten Ankunft <strong>zwischen ${tex(a)} und ${tex(b)} Minuten</strong> liegt?</p>`,
        T`<p>With \(\lambda = ${tex(rate)}\) arrivals per minute: what is the probability that the waiting time until the next arrival lies <strong>between ${tex(a)} and ${tex(b)} minutes</strong>?</p>`),
      answer: ans,
      hints: [T`\(P(a < T \le b) = P(T > a) - P(T > b)\).`],
      solution: T`\[P(${tex(a)} < T \le ${tex(b)}) = e^{-${tex(rate * a)}} - e^{-${tex(rate * b)}} \approx ${tex(Math.exp(-rate * a), 4)} - ${tex(Math.exp(-rate * b), 4)} = ${tex(ans, 4)}.\]`,
      mistakes: [{ value: Math.exp(-rate * (b - a)), message: L(T`Das ist \(P(T > b - a)\). Bilde die Differenz zweier Überlebenswahrscheinlichkeiten.`, T`That is \(P(T > b - a)\). Take the difference of two survival probabilities.`) }]
    };
  }

  function memoryless(rng) {
    let rate, waited, u, ans;
    do { // drawn again when the answer happens to repeat the rate (1 − e^(−1.6) ≈ 0.80 for λ = 0.8)
      rate = rng.pick([0.2, 0.3, 0.5, 0.8, 1]);
      waited = rng.pick([3, 4, 5, 8, 10]);
      u = rng.pick([1, 2, 3]);
      ans = 1 - Math.exp(-rate * u);
    } while (SL.ui.isCorrect(rate, { answer: ans }));
    return {
      prompt: L(T`<p>Fills kommen als Poisson-Prozess mit \(\lambda = ${tex(rate)}\) pro Minute. Seit <strong>${waited} Minuten</strong> gab es keinen Fill. Wie groß ist die Wahrscheinlichkeit für mindestens einen Fill ${u === 1 ? 'in der <strong>nächsten Minute</strong>' : `in den <strong>nächsten ${u} Minuten</strong>`}?</p>`,
        T`<p>Fills arrive as a Poisson process with \(\lambda = ${tex(rate)}\) per minute. There has been no fill for <strong>${waited} minutes</strong>. What is the probability of at least one fill in the <strong>${u === 1 ? 'next minute' : `next ${u} minutes`}</strong>?</p>`),
      answer: ans,
      hints: [L(T`Gedächtnislosigkeit: \(P(T \le s + u \mid T > s) = P(T \le u)\).`, T`Memorylessness: \(P(T \le s + u \mid T > s) = P(T \le u)\).`)],
      solution: L(T`Die bisherige Wartezeit spielt keine Rolle: \[P(T \le ${waited} + ${u} \mid T > ${waited}) = 1 - e^{-${tex(rate)}\cdot ${u}} \approx ${tex(ans, 4)}.\]`,
        T`The time already waited plays no role: \[P(T \le ${waited} + ${u} \mid T > ${waited}) = 1 - e^{-${tex(rate)}\cdot ${u}} \approx ${tex(ans, 4)}.\]`),
      mistakes: [
        { value: 1 - Math.exp(-rate * (waited + u)), message: L('Die bereits verstrichenen Minuten zählen im Poisson-Modell nicht mit.', 'The minutes that have already passed do not count in the Poisson model.') },
        { value: Math.exp(-rate * u), message: L('Das ist die Wahrscheinlichkeit, weiter ohne Fill zu bleiben.', 'That is the probability of staying without a fill.') }
      ]
    };
  }

  function erlang(rng) {
    const rate = rng.pick([1, 1.5, 2, 3]);
    const n = rng.pick([2, 3]);
    const t = rng.pick([1, 2]);
    const mu = rate * t;
    const ans = S.erlangCdf(n, rate, t);
    const ord = n === 2 ? '2nd' : '3rd';
    const terms = n === 2 ? T`1 + ${tex(mu)}` : T`1 + ${tex(mu)} + \tfrac{${tex(mu)}^2}{2}`;
    return {
      prompt: L(T`<p>Orders kommen mit \(\lambda = ${tex(rate)}\) pro Minute. Wie wahrscheinlich ist es, dass die <strong>${n}. Order</strong> innerhalb der ersten \(${tex(t)}\) Minute${t === 1 ? '' : 'n'} ankommt, also \(P(S_${n} \le ${tex(t)})\)?</p>`,
        T`<p>Orders arrive at \(\lambda = ${tex(rate)}\) per minute. What is the probability that the <strong>${ord} order</strong> arrives within the first \(${tex(t)}\) minute${t === 1 ? '' : 's'}, i.e. \(P(S_${n} \le ${tex(t)})\)?</p>`),
      answer: ans,
      hints: [
        L(T`Die ${n}. Ankunft liegt vor \(t\) genau dann, wenn bis \(t\) mindestens ${n} Ankünfte stattfinden: \(P(S_${n} \le t) = P(N(t) \ge ${n})\).`,
          T`The ${ord} arrival comes before \(t\) exactly when at least ${n} arrivals happen by \(t\): \(P(S_${n} \le t) = P(N(t) \ge ${n})\).`),
        L(T`Gegenereignis: höchstens ${n - 1} Ankünfte.`, T`Complement: at most ${n - 1} arrivals.`)
      ],
      solution: T`\(\mu = \lambda t = ${tex(mu)}\). \[P(S_${n} \le ${tex(t)}) = 1 - e^{-${tex(mu)}}\big(${terms}\big) \approx ${tex(ans, 4)}.\]`,
      mistakes: [
        { value: S.poissonPmf(n, mu), message: L(T`Das ist \(P(N(t) = ${n})\). Die ${n}. Ankunft liegt auch dann vor \(t\), wenn mehr als ${n} Orders kommen.`, T`That is \(P(N(t) = ${n})\). The ${ord} arrival also comes before \(t\) when more than ${n} orders arrive.`) },
        { value: Math.pow(1 - Math.exp(-mu), n), message: L('Die Wartezeiten addieren sich – sie müssen nicht einzeln kürzer als t sein.', 'The waiting times add up – they do not each have to be shorter than t.') }
      ]
    };
  }

  function quantile(rng) {
    const rate = rng.pick([0.5, 1, 2, 4]);
    const level = rng.pick([0.9, 0.95, 0.99]);
    const ans = -Math.log(1 - level) / rate;
    return {
      prompt: L(T`<p>Bei \(\lambda = ${tex(rate)}\) Orders pro Minute: Wie lange (in Minuten) musst du mindestens beobachten, damit mit Wahrscheinlichkeit <strong>${pct(level, 0)}</strong> wenigstens eine Order angekommen ist?</p>`,
        T`<p>With \(\lambda = ${tex(rate)}\) orders per minute: how long (in minutes) do you have to observe so that at least one order has arrived with probability <strong>${pct(level, 0)}</strong>?</p>`),
      answer: ans,
      tol: { rel: 0.01, abs: 0.005 },
      unit: L('Minuten', 'minutes'),
      percentHint: false,
      hints: [L(T`Löse \(1 - e^{-\lambda t} = ${tex(level, 2)}\) nach \(t\) auf.`, T`Solve \(1 - e^{-\lambda t} = ${tex(level, 2)}\) for \(t\).`)],
      solution: L(T`\(e^{-\lambda t} = ${tex(1 - level, 2)} \Rightarrow t = -\ln(${tex(1 - level, 2)})/\lambda = ${tex(-Math.log(1 - level), 4)}/${tex(rate)} \approx ${tex(ans, 3)}\) Minuten.`,
        T`\(e^{-\lambda t} = ${tex(1 - level, 2)} \Rightarrow t = -\ln(${tex(1 - level, 2)})/\lambda = ${tex(-Math.log(1 - level), 4)}/${tex(rate)} \approx ${tex(ans, 3)}\) minutes.`)
    };
  }

  // ---------- Experiment pieces ----------

  function block(title, text) {
    return h('div', { class: 'experiment-block' }, h('h3', null, title), text ? h('p', { class: 'muted', html: text }) : null);
  }

  function densityChart(box, values, rate, opts) {
    const hi = opts.hi;
    const bins = 30;
    const hist = S.histogram(values, 0, hi, bins);
    const dens = hist.counts.map((c) => (values.length ? c / (values.length * hist.width) : 0));
    const curve = [];
    for (let i = 0; i <= 120; i += 1) {
      const x = (hi * i) / 120;
      curve.push([x, opts.density(x)]);
    }
    const yMax = Math.max(rate, ...dens) * 1.12;
    SL.Chart(box, { x: [0, hi], y: [0, yMax], height: opts.height || 220, xLabel: opts.xLabel, yLabel: L('Dichte', 'Density') })
      .hist(hist.edges, dens, { cls: opts.cls || 'c-emp' })
      .line(curve, { cls: 'c-theory' });
  }

  // ---------- Lesson ----------

  SL.registerLesson({
    id: 'poisson-warten',
    module: 'poisson',
    order: 2,
    title: L('Wartezeiten zwischen Ankünften', 'Waiting times between arrivals'),
    summary: L('Dieselbe Zufälligkeit von der anderen Seite betrachtet: Wie lange dauert es bis zur nächsten Order – und warum wartet man „zu lange“?',
      'The same randomness seen from the other side: how long until the next order – and why do you seem to wait “too long”?'),
    objectives: [
      L(T`Herleiten, warum die Zwischenankunftszeiten \(\mathrm{Exp}(\lambda)\)-verteilt sind.`, T`Derive why the inter-arrival times follow an \(\mathrm{Exp}(\lambda)\) distribution.`),
      L('Zwischen Zählsicht und Wartezeitsicht wechseln.', 'Switch between the counting view and the waiting-time view.'),
      L('Gedächtnislosigkeit anwenden und das Wartezeit-Paradoxon erklären.', 'Apply memorylessness and explain the inspection paradox.'),
      L(T`Mit der Ankunftszeit \(S_n\) der \(n\)-ten Order rechnen.`, T`Work with the arrival time \(S_n\) of the \(n\)-th order.`)
    ],
    reading: [
      { pdf: 'poissonI', note: L('Interarrival times (S. 2)', 'Interarrival times (p. 2)') },
      { pdf: 'poissonII', note: L('Erlang-Verteilung, Random incidence', 'Erlang distribution, random incidence') },
      { pdf: 'grinstead', note: L('Abschnitt 5.2: Exponentialdichte, Gedächtnislosigkeit', 'Section 5.2: exponential density, memorylessness') },
      { pdf: 'etheridgeProb', note: L('Abschnitt 5: Exponentialverteilung', 'Section 5: exponential distribution') }
    ],

    predict: {
      prompt: L(T`<p>Marktorders kommen als Poisson-Prozess mit \(\lambda = 2\) pro Minute – im Mittel also <strong>alle 30 Sekunden</strong> eine.</p><p>Du öffnest das Orderbuch zu einem <strong>zufälligen Zeitpunkt</strong>. Wie lange wartest du im Mittel auf die nächste Marktorder?</p>`,
        T`<p>Market orders arrive as a Poisson process with \(\lambda = 2\) per minute – so on average <strong>one every 30 seconds</strong>.</p><p>You open the order book at a <strong>random moment</strong>. On average, how long do you wait for the next market order?</p>`),
      kind: 'choice',
      options: [
        { value: '15', label: L('Etwa 15 Sekunden – im Mittel landet man in der Mitte einer Lücke.', 'About 15 seconds – on average you land in the middle of a gap.') },
        { value: '30', label: L('Etwa 30 Sekunden – so lange wie der mittlere Abstand.', 'About 30 seconds – as long as the mean gap.') },
        { value: '60', label: L('Etwa 60 Sekunden.', 'About 60 seconds.') },
        { value: 'depends', label: L('Das hängt davon ab, wie lange die letzte Order schon her ist.', 'That depends on how long ago the last order was.') }
      ],
      feedback(v) {
        const texts = L({
          15: 'Das ist die häufigste Intuition – und sie ist falsch. Die Halbierung stimmt nur, wenn alle Lücken gleich lang wären. Ein zufälliger Zeitpunkt landet aber bevorzugt in <em>langen</em> Lücken, weil sie mehr Zeit abdecken. Das gleicht die Halbierung genau aus: Die Lücke, in der du landest, ist im Mittel 60 s lang, deine Restwartezeit im Mittel 30 s.',
          30: 'Richtig. Die Restwartezeit ist ab jedem Zeitpunkt wieder exponentialverteilt mit Mittelwert 1/λ = 30 s. Bemerkenswert bleibt: Die Lücke, in die du fällst, ist im Mittel doppelt so lang wie eine typische Lücke – nämlich 60 s.',
          60: 'Zu lang, aber nicht aus der Luft gegriffen: 60 s ist die mittlere Länge der Lücke, in die ein zufälliger Beobachter fällt. Die Hälfte davon liegt im Mittel schon hinter dir; die Restwartezeit beträgt 30 s.',
          depends: 'Im Poisson-Modell gerade nicht: Die Exponentialverteilung ist gedächtnislos. Egal, wie lange die letzte Order her ist – die Restwartezeit ist immer Exp(λ)-verteilt, im Mittel 30 s. Bei echten Daten (z. B. gebündelten Ankünften) kann die Vergangenheit dagegen sehr wohl zählen.'
        }, {
          15: 'This is the most common intuition – and it is wrong. Halving would only be right if all gaps were equally long. A random moment, however, tends to land in <em>long</em> gaps, because they cover more time. That exactly offsets the halving: the gap you land in is 60 s long on average, and your remaining waiting time is 30 s on average.',
          30: 'Correct. From any moment on, the remaining waiting time is again exponential with mean 1/λ = 30 s. Still remarkable: the gap you fall into is on average twice as long as a typical gap – namely 60 s.',
          60: 'Too long, but not plucked out of thin air: 60 s is the mean length of the gap a random observer falls into. On average, half of it already lies behind you; the remaining waiting time is 30 s.',
          depends: 'Not in the Poisson model: the exponential distribution is memoryless. No matter how long ago the last order was, the remaining waiting time always follows Exp(λ), 30 s on average. With real data (e.g. clustered arrivals), however, the past can certainly matter.'
        });
        return '<p>' + texts[v] + '</p>' + L('<p>Teil C des Experiments hat das direkt gemessen: zufällige Beobachtungszeitpunkte, Restwartezeit und Länge der getroffenen Lücke.</p>',
          '<p>Part C of the experiment measured this directly: random observation times, remaining waiting time and length of the gap that was hit.</p>');
      }
    },

    experiment: {
      intro: L('<p>Drei Versuche mit derselben Rate. Erst baust du einen Pfad aus Wartezeiten, dann prüfst du die Verteilung der Wartezeiten, zuletzt wirfst du zufällige Beobachter auf die Zeitachse.</p>',
        '<p>Three experiments with the same rate. First you build a path from waiting times, then you check the distribution of the waiting times, and finally you drop random observers onto the time axis.</p>'),
      render(el, ctx) {
        let rate = 2;
        const rateS = SL.ui.slider({
          label: L(T`Rate \(\lambda\) pro Minute (gilt für alle drei Versuche)`, T`Rate \(\lambda\) per minute (applies to all three experiments)`),
          min: 0.5,
          max: 5,
          step: 0.5,
          value: rate,
          format: (v) => num(v, 1) + ' / min',
          onInput: (v) => {
            rate = v;
            pathTimes = [];
            drawPath();
            gaps = null;
            drawDist();
            observerResult = null;
            drawObserver();
          }
        });
        el.appendChild(h('div', { class: 'controls' }, rateS.el));

        // A: path from waiting times
        const pathBox = h('div', { class: 'chart-wrap' });
        const pathTable = h('div', { class: 'table-scroll' });
        let pathTimes = [];
        const horizon = 10;
        el.appendChild(block(L('A · Ein Pfad aus Wartezeiten', 'A · A path from waiting times'),
          L(T`Ziehe Wartezeiten \(T_1, T_2, \dots \sim \mathrm{Exp}(\lambda)\) und addiere sie: \(S_n = T_1 + \dots + T_n\) ist der Zeitpunkt der \(n\)-ten Ankunft. Der Zählprozess \(N(t)\) springt an jedem \(S_n\) um eins.`,
            T`Draw waiting times \(T_1, T_2, \dots \sim \mathrm{Exp}(\lambda)\) and add them up: \(S_n = T_1 + \dots + T_n\) is the time of the \(n\)-th arrival. The counting process \(N(t)\) jumps by one at every \(S_n\).`)));
        el.appendChild(h('div', { class: 'actions' }, SL.ui.button(L('Neuen Pfad simulieren', 'Simulate a new path'), () => {
          pathTimes = SL.random.poissonArrivals(SL.random.createRng(), rate, horizon);
          ctx.markRun();
          drawPath();
        }, 'btn-primary')));
        el.appendChild(pathBox);
        el.appendChild(SL.ui.legend([{ cls: 'c-emp', label: L('N(t), simuliert', 'N(t), simulated') }, { cls: 'c-theory', label: L('Erwartung λt', 'Expectation λt') }]));
        el.appendChild(pathTable);

        function drawPath() {
          clear(pathBox);
          clear(pathTable);
          const yMax = Math.max(rate * horizon * 1.25, pathTimes.length + 1, 4);
          const steps = [[0, 0]].concat(pathTimes.map((t, i) => [t, i + 1]));
          const c = SL.Chart(pathBox, { x: [0, horizon], y: [0, yMax], height: 230, xLabel: L('Zeit t in Minuten', 'Time t in minutes'), yLabel: 'N(t)' })
            .line([[0, 0], [horizon, rate * horizon]], { cls: 'c-theory' });
          if (pathTimes.length) c.step(steps, { cls: 'c-emp', until: horizon }).marks(pathTimes, { cls: 'c-emp', lo: 0, hi: yMax * 0.04 });
          if (!pathTimes.length) return;
          const g = [pathTimes[0]].concat(S.gaps(pathTimes)).slice(0, 6);
          pathTable.appendChild(SL.ui.statTable(['n', L('Wartezeit T<sub>n</sub> (min)', 'Waiting time T<sub>n</sub> (min)'), L('Ankunft S<sub>n</sub> (min)', 'Arrival S<sub>n</sub> (min)')],
            g.map((x, i) => [String(i + 1), num(x, 3), num(pathTimes[i], 3)])));
          pathTable.appendChild(h('p', { class: 'muted small' }, L(pathTimes.length + ' Ankünfte in ' + horizon + ' Minuten (erwartet: ' + num(rate * horizon, 1) + ').',
            pathTimes.length + ' arrivals in ' + horizon + ' minutes (expected: ' + num(rate * horizon, 1) + ').')));
        }

        // B: distribution and memorylessness
        let gaps = null;
        let waited = 0.5;
        const distBox = h('div', { class: 'two-col' });
        const distTable = h('div', { class: 'table-scroll' });
        const waitS = SL.ui.slider({
          label: L(T`Bereits gewartet: \(s\)`, T`Already waited: \(s\)`),
          min: 0,
          max: 2,
          step: 0.1,
          value: waited,
          format: (v) => num(v, 1) + ' min',
          onInput: (v) => { waited = v; drawDist(); }
        });
        el.appendChild(block(L('B · Verteilung der Wartezeiten und Gedächtnislosigkeit', 'B · Distribution of waiting times and memorylessness'),
          L(T`Links alle Wartezeiten. Rechts nur die Fälle, in denen schon \(s\) Minuten ohne Ankunft vergangen sind – und davon die <em>restliche</em> Wartezeit \(T - s\). Vergleiche die beiden Bilder.`,
            T`Left: all waiting times. Right: only the cases in which \(s\) minutes have already passed without an arrival – and of those the <em>remaining</em> waiting time \(T - s\). Compare the two pictures.`)));
        el.appendChild(h('div', { class: 'actions' }, SL.ui.button(L('20 000 Wartezeiten simulieren', 'Simulate 20,000 waiting times'), () => {
          const rng = SL.random.createRng();
          gaps = Array.from({ length: 20000 }, () => rng.exponential(rate));
          ctx.markRun();
          drawDist();
        }, 'btn-primary')));
        el.appendChild(h('div', { class: 'controls' }, waitS.el));
        el.appendChild(distBox);
        el.appendChild(SL.ui.legend([{ cls: 'c-emp', label: 'Simulation' }, { cls: 'c-alt', label: L('Restwartezeit T − s, falls T > s', 'Remaining waiting time T − s, if T > s') }, { cls: 'c-theory', label: L(T`Dichte \(\lambda e^{-\lambda t}\)`, T`Density \(\lambda e^{-\lambda t}\)`) }]));
        el.appendChild(distTable);

        function drawDist() {
          clear(distBox);
          clear(distTable);
          const hi = 4 / rate;
          const all = gaps || [];
          const rest = all.filter((g) => g > waited).map((g) => g - waited);
          const left = h('div');
          const right = h('div');
          distBox.append(left, right);
          left.appendChild(h('div', { class: 'chart-title' }, L('Alle Wartezeiten T', 'All waiting times T')));
          right.appendChild(h('div', { class: 'chart-title' }, L('Restwartezeit T − s, falls schon s gewartet', 'Remaining waiting time T − s, given s already waited')));
          const density = (x) => rate * Math.exp(-rate * x);
          densityChart(left, all, rate, { hi, density, xLabel: L('Minuten', 'Minutes'), cls: 'c-emp' });
          densityChart(right, rest, rate, { hi, density, xLabel: L('Minuten', 'Minutes'), cls: 'c-alt' });
          if (!all.length) return;
          distTable.appendChild(SL.ui.statTable(['', 'Simulation', L('Theorie', 'Theory')], [
            [L('Mittlere Wartezeit (min)', 'Mean waiting time (min)'), num(S.mean(all), 3), num(1 / rate, 3)],
            ['Median (min)', num(S.median(all), 3), num(Math.LN2 / rate, 3)],
            [L('Standardabweichung (min)', 'Standard deviation (min)'), num(S.sd(all), 3), num(1 / rate, 3)],
            [L('Mittlere Restwartezeit nach s (min)', 'Mean remaining waiting time after s (min)'), rest.length ? num(S.mean(rest), 3) : '–', num(1 / rate, 3)],
            [L('Fälle mit T > s', 'Cases with T > s'), num(rest.length, 0), num(20000 * Math.exp(-rate * waited), 0)]
          ]));
          typeset(distTable);
        }

        // C: random observers
        let observerResult = null;
        const obsBox = h('div', { class: 'chart-wrap' });
        const obsTable = h('div', { class: 'table-scroll' });
        el.appendChild(block(L('C · Der zufällige Beobachter', 'C · The random observer'),
          L('Simuliere einen langen Pfad und setze 5000 Beobachter zu zufälligen Zeitpunkten darauf. Jeder misst, wie lange er auf die nächste Ankunft wartet und wie lang die Lücke ist, in der er gelandet ist.',
            'Simulate a long path and place 5000 observers on it at random moments. Each one measures how long they wait for the next arrival and how long the gap they landed in is.')));
        el.appendChild(h('div', { class: 'actions' }, SL.ui.button(L('Beobachter platzieren', 'Place observers'), () => {
          const rng = SL.random.createRng();
          const times = SL.random.poissonArrivals(rng, rate, 4000 / rate);
          const last = times[times.length - 1];
          const residual = [];
          const covering = [];
          for (let i = 0; i < 5000; i += 1) {
            const t = rng.uniform() * last;
            let lo = 0;
            let hi = times.length - 1;
            while (lo < hi) {
              const mid = (lo + hi) >> 1;
              if (times[mid] < t) lo = mid + 1;
              else hi = mid;
            }
            const prev = lo > 0 ? times[lo - 1] : 0;
            residual.push(times[lo] - t);
            covering.push(times[lo] - prev);
          }
          observerResult = { residual, covering, typical: S.gaps(times) };
          ctx.markRun();
          drawObserver();
        }, 'btn-primary')));
        el.appendChild(obsBox);
        el.appendChild(SL.ui.legend([
          { cls: 'c-alt2', label: L('Lücken, in denen Beobachter landen', 'Gaps in which observers land') },
          { cls: 'c-theory', label: L(T`typische Lücke: \(\lambda e^{-\lambda x}\)`, T`typical gap: \(\lambda e^{-\lambda x}\)`) },
          { cls: 'c-emp', label: L(T`längengewichtet: \(\lambda^2 x\, e^{-\lambda x}\)`, T`length-biased: \(\lambda^2 x\, e^{-\lambda x}\)`) }
        ]));
        el.appendChild(obsTable);

        function drawObserver() {
          clear(obsBox);
          clear(obsTable);
          const hi = 5 / rate;
          const r = observerResult;
          const values = r ? r.covering : [];
          const hist = S.histogram(values, 0, hi, 30);
          const dens = hist.counts.map((c) => (values.length ? c / (values.length * hist.width) : 0));
          const typical = [];
          const biased = [];
          for (let i = 0; i <= 120; i += 1) {
            const x = (hi * i) / 120;
            typical.push([x, rate * Math.exp(-rate * x)]);
            biased.push([x, rate * rate * x * Math.exp(-rate * x)]);
          }
          SL.Chart(obsBox, { x: [0, hi], y: [0, rate * 1.1], height: 220, xLabel: L('Länge der Lücke in Minuten', 'Gap length in minutes'), yLabel: L('Dichte', 'Density') })
            .hist(hist.edges, dens, { cls: 'c-alt2' })
            .line(typical, { cls: 'c-theory' })
            .line(biased, { cls: 'c-emp' });
          if (!r) return;
          obsTable.appendChild(SL.ui.statTable(['', 'Simulation', L('Theorie', 'Theory')], [
            [L('Mittlere Restwartezeit des Beobachters', "Observer's mean remaining waiting time"), num(60 * S.mean(r.residual), 1) + ' s', num(60 / rate, 1) + ' s'],
            [L('Mittlere Länge seiner Lücke', "Mean length of the observer's gap"), num(60 * S.mean(r.covering), 1) + ' s', num(120 / rate, 1) + ' s'],
            [L('Mittlere Länge einer typischen Lücke', 'Mean length of a typical gap'), num(60 * S.mean(r.typical), 1) + ' s', num(60 / rate, 1) + ' s']
          ]));
          if (rate === 2) {
            const label = L({ 15: 'etwa 15 s', 30: 'etwa 30 s', 60: 'etwa 60 s', depends: '„hängt von der letzten Order ab“' },
              { 15: 'about 15 s', 30: 'about 30 s', 60: 'about 60 s', depends: '“depends on the last order”' })[ctx.state.prediction];
            obsTable.appendChild(h('div', { class: 'observation', html: L('Deine Vorhersage: <strong>' + label + '</strong>. Gemessene mittlere Restwartezeit: <strong>' + num(60 * S.mean(r.residual), 1) + ' s</strong>.',
              'Your prediction: <strong>' + label + '</strong>. Measured mean remaining waiting time: <strong>' + num(60 * S.mean(r.residual), 1) + ' s</strong>.') }));
          }
        }

        drawPath();
        drawDist();
        drawObserver();
      }
    },

    explain: {
      selfPrompt: L('<p>Erkläre in eigenen Worten: Warum wartet ein zufällig ankommender Beobachter im Mittel 30 und nicht 15 Sekunden, obwohl Orders im Mittel alle 30 Sekunden kommen? Und was bedeutet „gedächtnislos“ für jemanden, der schon fünf Minuten auf einen Fill wartet?</p>',
        '<p>Explain in your own words: why does an observer who turns up at a random moment wait 30 and not 15 seconds on average, even though orders arrive every 30 seconds on average? And what does “memoryless” mean for someone who has already been waiting five minutes for a fill?</p>'),
      html: L(T`
<h3>Von Anzahlen zu Wartezeiten</h3>
<p>Die erste Ankunft kommt genau dann später als \(t\), wenn bis \(t\) nichts passiert ist:</p>
\[\{T_1 > t\} = \{N(t) = 0\} \quad\Longrightarrow\quad P(T_1 > t) = e^{-\lambda t}.\]
<p>Das ist die Exponentialverteilung mit Rate \(\lambda\): Dichte \(f(t) = \lambda e^{-\lambda t}\), Erwartungswert \(1/\lambda\), Varianz \(1/\lambda^2\), Median \(\ln 2/\lambda\).</p>
<p>Wegen unabhängiger und stationärer Zuwächse beginnt nach jeder Ankunft alles von vorn. Deshalb sind alle Zwischenankunftszeiten \(T_1, T_2, \dots\) unabhängig und \(\mathrm{Exp}(\lambda)\)-verteilt. Umgekehrt erzeugen u.i.v. exponentielle Wartezeiten einen Poisson-Prozess – genau so arbeitet der Simulator in dieser App.</p>

<div class="definition">
  <div class="box-title">Zwei Sichten auf dasselbe Objekt</div>
  <p><strong>Zählsicht:</strong> \(N(t) \sim \mathrm{Poisson}(\lambda t)\), unabhängige Zuwächse.<br>
  <strong>Wartezeitsicht:</strong> \(T_1, T_2, \dots\) u.i.v. \(\mathrm{Exp}(\lambda)\), \(S_n = T_1 + \dots + T_n\).<br>
  Verbindung: \(\{S_n \le t\} = \{N(t) \ge n\}\).</p>
</div>

<h3>Gedächtnislosigkeit</h3>
\[P(T > s + u \mid T > s) = \frac{e^{-\lambda(s+u)}}{e^{-\lambda s}} = e^{-\lambda u} = P(T > u).\]
<p>Wer schon \(s\) Minuten gewartet hat, steht genauso da wie jemand, der gerade erst anfängt. „Jetzt ist ein Fill überfällig“ ist im Poisson-Modell ein Spielerfehlschluss. Die Exponentialverteilung ist die einzige stetige Verteilung mit dieser Eigenschaft.</p>

<h3>Das Wartezeit-Paradoxon</h3>
<p>Ein zufälliger Zeitpunkt fällt bevorzugt in lange Lücken – eine doppelt so lange Lücke ist doppelt so wahrscheinlich „getroffen“. Die getroffene Lücke hat deshalb die längengewichtete Dichte</p>
\[\frac{x\, f(x)}{E[T]} = \lambda^2 x\, e^{-\lambda x}, \qquad \text{Mittelwert } \frac{2}{\lambda}.\]
<p>Wegen der Gedächtnislosigkeit ist die Restwartezeit ab dem Beobachtungszeitpunkt \(\mathrm{Exp}(\lambda)\)-verteilt (Mittel \(1/\lambda\)), und auch die Zeit seit der letzten Ankunft ist ungefähr \(\mathrm{Exp}(\lambda)\). Zusammen ergibt das \(2/\lambda\). Im MIT-Skript heißt das <em>random incidence</em>.</p>

<h3>Die Ankunftszeit der n-ten Order</h3>
<p>\(S_n\) ist Summe von \(n\) unabhängigen \(\mathrm{Exp}(\lambda)\)-Zeiten, also Erlang-verteilt mit \(E[S_n] = n/\lambda\). Am einfachsten rechnet man über die Zählsicht:</p>
\[P(S_n \le t) = P(N(t) \ge n) = 1 - \sum_{k=0}^{n-1} e^{-\lambda t}\frac{(\lambda t)^k}{k!}.\]

<div class="pitfall">
  <div class="box-title">Typische Fehler</div>
  <ul>
    <li>Rate und Mittelwert verwechseln: \(\mathrm{Exp}(\lambda)\) hat Mittelwert \(1/\lambda\). NumPy erwartet <code>rng.exponential(scale=1/lam)</code>, nicht <code>lam</code>.</li>
    <li>Bereits verstrichene Wartezeit mitrechnen – im Poisson-Modell zählt sie nicht.</li>
    <li>„Die 3. Order kommt vor \(t\)“ mit „genau 3 Orders bis \(t\)“ verwechseln.</li>
  </ul>
</div>
<div class="bridge">
  <div class="box-title">Brücke zum Market Making</div>
  <p>Echte Fills sind oft nicht gedächtnislos: Steht deine Order in einer Queue, rückt sie mit jeder Ausführung und Stornierung vor dir nach vorn. Ob ein Fill wahrscheinlicher wird, hängt dann von deiner Queue-Position und vom Marktzustand ab – nicht von der verstrichenen Zeit an sich. Queue-Modelle in der Market-Making-Literatur bilden das ab, statt nur eine konstante Fill-Rate anzunehmen. Das Poisson-Modell bleibt der Referenzpunkt, an dem man solche Effekte misst.</p>
</div>`, T`
<h3>From counts to waiting times</h3>
<p>The first arrival comes later than \(t\) exactly when nothing has happened by time \(t\):</p>
\[\{T_1 > t\} = \{N(t) = 0\} \quad\Longrightarrow\quad P(T_1 > t) = e^{-\lambda t}.\]
<p>This is the exponential distribution with rate \(\lambda\): density \(f(t) = \lambda e^{-\lambda t}\), mean \(1/\lambda\), variance \(1/\lambda^2\), median \(\ln 2/\lambda\).</p>
<p>Because of independent and stationary increments, everything starts afresh after each arrival. Hence all inter-arrival times \(T_1, T_2, \dots\) are independent and follow \(\mathrm{Exp}(\lambda)\). Conversely, i.i.d. exponential waiting times generate a Poisson process – which is exactly how the simulator in this app works.</p>

<div class="definition">
  <div class="box-title">Two views of the same object</div>
  <p><strong>Counting view:</strong> \(N(t) \sim \mathrm{Poisson}(\lambda t)\), independent increments.<br>
  <strong>Waiting-time view:</strong> \(T_1, T_2, \dots\) i.i.d. \(\mathrm{Exp}(\lambda)\), \(S_n = T_1 + \dots + T_n\).<br>
  Link: \(\{S_n \le t\} = \{N(t) \ge n\}\).</p>
</div>

<h3>Memorylessness</h3>
\[P(T > s + u \mid T > s) = \frac{e^{-\lambda(s+u)}}{e^{-\lambda s}} = e^{-\lambda u} = P(T > u).\]
<p>Someone who has already waited \(s\) minutes is in exactly the same position as someone who is just starting. “A fill is overdue by now” is a gambler's fallacy in the Poisson model. The exponential distribution is the only continuous distribution with this property.</p>

<h3>The inspection paradox</h3>
<p>A random moment tends to fall into long gaps – a gap twice as long is twice as likely to be “hit”. The gap that is hit therefore has the length-biased density</p>
\[\frac{x\, f(x)}{E[T]} = \lambda^2 x\, e^{-\lambda x}, \qquad \text{mean } \frac{2}{\lambda}.\]
<p>By memorylessness, the remaining waiting time from the moment of observation follows \(\mathrm{Exp}(\lambda)\) (mean \(1/\lambda\)), and the time since the last arrival is also approximately \(\mathrm{Exp}(\lambda)\). Together this gives \(2/\lambda\). In the MIT notes this is called <em>random incidence</em>.</p>

<h3>The arrival time of the n-th order</h3>
<p>\(S_n\) is the sum of \(n\) independent \(\mathrm{Exp}(\lambda)\) times, so it has an Erlang distribution with \(E[S_n] = n/\lambda\). The easiest way to compute with it is via the counting view:</p>
\[P(S_n \le t) = P(N(t) \ge n) = 1 - \sum_{k=0}^{n-1} e^{-\lambda t}\frac{(\lambda t)^k}{k!}.\]

<div class="pitfall">
  <div class="box-title">Common mistakes</div>
  <ul>
    <li>Confusing rate and mean: \(\mathrm{Exp}(\lambda)\) has mean \(1/\lambda\). NumPy expects <code>rng.exponential(scale=1/lam)</code>, not <code>lam</code>.</li>
    <li>Counting the waiting time that has already elapsed – in the Poisson model it does not count.</li>
    <li>Confusing “the 3rd order comes before \(t\)” with “exactly 3 orders by \(t\)”.</li>
  </ul>
</div>
<div class="bridge">
  <div class="box-title">Bridge to market making</div>
  <p>Real fills are often not memoryless: if your order sits in a queue, it moves forward with every execution and cancellation ahead of it. Whether a fill becomes more likely then depends on your queue position and on the state of the market – not on the elapsed time as such. Queue models in the market-making literature capture this instead of assuming only a constant fill rate. The Poisson model remains the reference point against which such effects are measured.</p>
</div>`)
    },

    calculate: {
      required: 3,
      generators: [survival, median, between, memoryless, erlang, quantile]
    },

    apply: {
      build(rng) {
        const rate = rng.pick([0.3, 0.4, 0.5, 0.6]);
        const waited = rng.pick([4, 5, 6]);
        const u = rng.pick([1, 2]);
        const horizon = rng.pick([8, 10]);
        const pNext = 1 - Math.exp(-rate * u);
        const p3 = 1 - S.poissonCdf(2, rate * horizon);
        return {
          intro: L(T`<p><strong>Szenario.</strong> Deine Limit-Order steht im Buch. Ihre (Teil-)Ausführungen – Fills – kommen vereinfacht als Poisson-Prozess mit <strong>\(\lambda = ${tex(rate)}\) pro Minute</strong>. Du willst eine Position von 3 Einheiten abbauen; jeder Fill baut eine Einheit ab.</p>`,
            T`<p><strong>Scenario.</strong> Your limit order is resting in the book. Its (partial) executions – fills – arrive, in a simplified model, as a Poisson process with <strong>\(\lambda = ${tex(rate)}\) per minute</strong>. You want to unwind a position of 3 units; each fill unwinds one unit.</p>`),
          tasks: [
            {
              prompt: L('<p>Wie lange dauert es im Mittel bis zum ersten Fill (in Minuten)?</p>', '<p>On average, how long does it take until the first fill (in minutes)?</p>'),
              answer: 1 / rate,
              tol: { rel: 0.01, abs: 0.01 },
              unit: L('Minuten', 'minutes'),
              percentHint: false,
              hints: [T`\(E[T] = 1/\lambda\).`],
              solution: L(T`\(E[T_1] = 1/\lambda = 1/${tex(rate)} \approx ${tex(1 / rate, 3)}\) Minuten.`, T`\(E[T_1] = 1/\lambda = 1/${tex(rate)} \approx ${tex(1 / rate, 3)}\) minutes.`)
            },
            {
              prompt: L(T`<p>Seit <strong>${waited} Minuten</strong> gab es keinen Fill. Ein Kollege meint, ein Fill sei „jetzt überfällig“. Wie groß ist im Modell die Wahrscheinlichkeit für einen Fill ${u === 1 ? 'in der <strong>nächsten Minute</strong>' : `in den <strong>nächsten ${u} Minuten</strong>`}?</p>`,
                T`<p>There has been no fill for <strong>${waited} minutes</strong>. A colleague says a fill is “overdue by now”. In the model, what is the probability of a fill in the <strong>${u === 1 ? 'next minute' : `next ${u} minutes`}</strong>?</p>`),
              answer: pNext,
              hints: [L('Gedächtnislosigkeit.', 'Memorylessness.')],
              solution: L(T`\(P = 1 - e^{-${tex(rate)}\cdot ${u}} \approx ${tex(pNext, 4)}\) – genauso groß wie zu Beginn. Die ${waited} Minuten spielen im Modell keine Rolle.`,
                T`\(P = 1 - e^{-${tex(rate)}\cdot ${u}} \approx ${tex(pNext, 4)}\) – just as large as at the start. The ${waited} minutes play no role in the model.`),
              mistakes: [{ value: 1 - Math.exp(-rate * (waited + u)), message: L('Die bereits gewarteten Minuten zählen nicht.', 'The minutes already waited do not count.') }]
            },
            {
              prompt: L(T`<p>Wie wahrscheinlich ist es, dass deine Position innerhalb von <strong>${horizon} Minuten</strong> vollständig abgebaut ist (mindestens 3 Fills)?</p>`,
                T`<p>What is the probability that your position is fully unwound within <strong>${horizon} minutes</strong> (at least 3 fills)?</p>`),
              answer: p3,
              hints: [L(T`\(P(S_3 \le t) = P(N(t) \ge 3)\) mit \(\mu = \lambda t\).`, T`\(P(S_3 \le t) = P(N(t) \ge 3)\) with \(\mu = \lambda t\).`)],
              solution: T`\(\mu = ${tex(rate)}\cdot ${horizon} = ${tex(rate * horizon)}\). \[P(N \ge 3) = 1 - e^{-${tex(rate * horizon)}}\Big(1 + ${tex(rate * horizon)} + \frac{${tex(rate * horizon)}^2}{2}\Big) \approx ${tex(p3, 4)}.\]`,
              mistakes: [{ value: S.poissonPmf(3, rate * horizon), message: L('Mehr als 3 Fills bauen die Position ebenfalls ab – gefragt ist „mindestens 3“.', 'More than 3 fills also unwind the position – the question asks for “at least 3”.') }]
            },
            {
              prompt: L('<p>Wie lange dauert der vollständige Abbau (3 Fills) im Mittel, in Minuten?</p>', '<p>On average, how long does it take to unwind the whole position (3 fills), in minutes?</p>'),
              answer: 3 / rate,
              tol: { rel: 0.01, abs: 0.01 },
              unit: L('Minuten', 'minutes'),
              percentHint: false,
              hints: [L(T`\(S_3 = T_1 + T_2 + T_3\) und der Erwartungswert ist linear.`, T`\(S_3 = T_1 + T_2 + T_3\), and expectation is linear.`)],
              solution: L(T`\(E[S_3] = 3/\lambda = 3/${tex(rate)} \approx ${tex(3 / rate, 3)}\) Minuten.`, T`\(E[S_3] = 3/\lambda = 3/${tex(rate)} \approx ${tex(3 / rate, 3)}\) minutes.`)
            }
          ]
        };
      },
      lab: {
        title: L('Wartezeiten, Gedächtnislosigkeit, Wartezeit-Paradoxon', 'Waiting times, memorylessness, inspection paradox'),
        text: L('<p>Erzeuge viele Wartezeiten, prüfe Mittelwert und Median, teste die Gedächtnislosigkeit und wiederhole Versuch C mit zufälligen Beobachtern. Achte auf das <code>scale</code>-Argument von NumPy.</p>',
          '<p>Generate many waiting times, check the mean and median, test memorylessness and repeat experiment C with random observers. Watch out for the <code>scale</code> argument of NumPy.</p>'),
        code: L([
          'import numpy as np',
          '',
          'rng = np.random.default_rng(7)',
          'lam = 2.0                                   # Ankünfte pro Minute',
          'gaps = rng.exponential(1 / lam, 200_000)    # NumPy erwartet scale = 1/lambda',
          'arrivals = np.cumsum(gaps)',
          '',
          'print("Mittlere Wartezeit:", gaps.mean(), " Theorie:", 1 / lam)',
          'print("Median:", np.median(gaps), " Theorie:", np.log(2) / lam)',
          '',
          '# Gedächtnislosigkeit: P(T > s+u | T > s) = P(T > u)',
          's, u = 0.5, 0.25',
          'print("P(T > s+u | T > s):", np.mean(gaps[gaps > s] > s + u), " P(T > u):", np.mean(gaps > u))',
          '',
          '# Wartezeit-Paradoxon: zufällige Beobachtungszeitpunkte',
          'obs = rng.uniform(0, arrivals[-1], 50_000)',
          'idx = np.searchsorted(arrivals, obs)        # nächste Ankunft nach dem Beobachter',
          'prev = np.where(idx > 0, arrivals[idx - 1], 0.0)',
          'print("Restwartezeit:", 60 * (arrivals[idx] - obs).mean(), "s  Theorie:", 60 / lam)',
          'print("Getroffene Lücke:", 60 * (arrivals[idx] - prev).mean(), "s  Theorie:", 120 / lam)'
        ].join('\n'), [
          'import numpy as np',
          '',
          'rng = np.random.default_rng(7)',
          'lam = 2.0                                   # arrivals per minute',
          'gaps = rng.exponential(1 / lam, 200_000)    # NumPy expects scale = 1/lambda',
          'arrivals = np.cumsum(gaps)',
          '',
          'print("Mean waiting time:", gaps.mean(), " theory:", 1 / lam)',
          'print("Median:", np.median(gaps), " theory:", np.log(2) / lam)',
          '',
          '# Memorylessness: P(T > s+u | T > s) = P(T > u)',
          's, u = 0.5, 0.25',
          'print("P(T > s+u | T > s):", np.mean(gaps[gaps > s] > s + u), " P(T > u):", np.mean(gaps > u))',
          '',
          '# Inspection paradox: random observation times',
          'obs = rng.uniform(0, arrivals[-1], 50_000)',
          'idx = np.searchsorted(arrivals, obs)        # next arrival after the observer',
          'prev = np.where(idx > 0, arrivals[idx - 1], 0.0)',
          'print("Remaining wait:", 60 * (arrivals[idx] - obs).mean(), "s  theory:", 60 / lam)',
          'print("Gap hit:", 60 * (arrivals[idx] - prev).mean(), "s  theory:", 120 / lam)'
        ].join('\n'))
      },
      reflection: {
        random: L('Die Wartezeiten zwischen den Fills und damit die Zeitpunkte S₁, S₂, S₃, zu denen die Position abgebaut wird.',
          'The waiting times between the fills and hence the times S₁, S₂, S₃ at which the position is unwound.'),
        info: L('Du kennst die bisherigen Fills, die verstrichene Zeit und deine Queue-Position. Im Poisson-Modell ist die verstrichene Wartezeit für die Zukunft irrelevant – in der Realität ist sie es oft nicht.',
          'You know the fills so far, the elapsed time and your queue position. In the Poisson model the elapsed waiting time is irrelevant for the future – in reality it often is not.'),
        assumptions: L('Konstante Fill-Rate, unabhängige Fills und Gedächtnislosigkeit: Die Fill-Chance hängt weder von der bisherigen Wartezeit noch von der Position in der Queue oder vom Preis ab.',
          'A constant fill rate, independent fills and memorylessness: the chance of a fill depends neither on the time waited so far nor on the position in the queue or on the price.'),
        falsify: L('Wartezeiten, deren Histogramm nicht exponentiell aussieht (z. B. Variationskoeffizient deutlich ≠ 1), eine Fill-Rate, die mit dem Vorrücken in der Queue steigt, oder Fills, die sich nach Preisbewegungen häufen.',
          'Waiting times whose histogram does not look exponential (e.g. a coefficient of variation clearly ≠ 1), a fill rate that rises as you move up the queue, or fills that cluster after price moves.')
      }
    }
  });
})(window.SL = window.SL || {});
