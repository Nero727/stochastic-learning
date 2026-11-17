/* Lektion 3: Überlagern und Ausdünnen – Kauf- und Verkaufsorders, Fills als ausgedünnter Prozess. */
(function (SL) {
  'use strict';

  const T = String.raw;
  const L = SL.L;
  const { h, clear, typeset } = SL.ui;
  const { num, pct, tex } = SL.fmt;
  const S = SL.stats;

  // ---------- Calculation tasks ----------

  function mergedNone(rng) {
    const l1 = rng.pick([0.5, 1, 1.5, 2]);
    const l2 = rng.pick([1, 2, 2.5, 3]);
    const secs = rng.pick([10, 15, 20, 30]);
    const mu = (l1 + l2) * secs / 60;
    const ans = Math.exp(-mu);
    return {
      prompt: L(T`<p>Kauforders kommen mit \(\lambda_K = ${tex(l1)}\), Verkaufsorders unabhängig davon mit \(\lambda_V = ${tex(l2)}\) pro Minute. Wie wahrscheinlich ist es, dass in den nächsten <strong>${secs} Sekunden</strong> überhaupt keine Order ankommt?</p>`,
        T`<p>Buy orders arrive at \(\lambda_{\mathrm{buy}} = ${tex(l1)}\) and, independently, sell orders at \(\lambda_{\mathrm{sell}} = ${tex(l2)}\) per minute. What is the probability that no order at all arrives in the next <strong>${secs} seconds</strong>?</p>`),
      answer: ans,
      hints: [L(T`Die Überlagerung ist ein Poisson-Prozess mit Rate \(\lambda_K + \lambda_V\).`, T`The superposition is a Poisson process with rate \(\lambda_{\mathrm{buy}} + \lambda_{\mathrm{sell}}\).`)],
      solution: L(T`\(\lambda = ${tex(l1)} + ${tex(l2)} = ${tex(l1 + l2)}\) pro Minute, \(t = ${secs}/60\) min. \[P(\text{keine Order}) = e^{-${tex(l1 + l2)}\cdot ${secs}/60} = e^{-${tex(mu)}} \approx ${tex(ans, 4)}.\]`,
        T`\(\lambda = ${tex(l1)} + ${tex(l2)} = ${tex(l1 + l2)}\) per minute, \(t = ${secs}/60\) min. \[P(\text{no order}) = e^{-${tex(l1 + l2)}\cdot ${secs}/60} = e^{-${tex(mu)}} \approx ${tex(ans, 4)}.\]`),
      mistakes: [{ value: Math.exp(-l1 * secs / 60) + Math.exp(-l2 * secs / 60), message: L('Für „keine Order“ müssen beide Ströme gleichzeitig leer bleiben – die Wahrscheinlichkeiten werden multipliziert, nicht addiert.', 'For “no order” both streams must stay empty at the same time – the probabilities are multiplied, not added.') }]
    };
  }

  function nextType(rng) {
    const l1 = rng.pick([1, 2, 3, 4]);
    let l2;
    do { l2 = rng.pick([1, 2, 5, 6]); } while (l2 === l1); // equal rates would give ½ at a glance
    const ans = l1 / (l1 + l2);
    return {
      prompt: L(T`<p>Kauforders kommen mit \(\lambda_K = ${tex(l1)}\), Verkaufsorders mit \(\lambda_V = ${tex(l2)}\) pro Minute (unabhängige Poisson-Prozesse). Wie wahrscheinlich ist es, dass die <strong>nächste</strong> Order eine <strong>Kauforder</strong> ist?</p>`,
        T`<p>Buy orders arrive at \(\lambda_{\mathrm{buy}} = ${tex(l1)}\) and sell orders at \(\lambda_{\mathrm{sell}} = ${tex(l2)}\) per minute (independent Poisson processes). What is the probability that the <strong>next</strong> order is a <strong>buy order</strong>?</p>`),
      answer: ans,
      hints: [L(T`Wettrennen zweier Exponentialzeiten: \(P(T_K < T_V) = \lambda_K/(\lambda_K + \lambda_V)\).`,
        T`A race between two exponential times: \(P(T_{\mathrm{buy}} < T_{\mathrm{sell}}) = \lambda_{\mathrm{buy}}/(\lambda_{\mathrm{buy}} + \lambda_{\mathrm{sell}})\).`)],
      solution: L(T`\[P(T_K < T_V) = \int_0^\infty \lambda_K e^{-\lambda_K t}\, e^{-\lambda_V t}\,dt = \frac{\lambda_K}{\lambda_K + \lambda_V} = \frac{${tex(l1)}}{${tex(l1 + l2)}} \approx ${tex(ans, 4)}.\]`,
        T`\[P(T_{\mathrm{buy}} < T_{\mathrm{sell}}) = \int_0^\infty \lambda_{\mathrm{buy}} e^{-\lambda_{\mathrm{buy}} t}\, e^{-\lambda_{\mathrm{sell}} t}\,dt = \frac{\lambda_{\mathrm{buy}}}{\lambda_{\mathrm{buy}} + \lambda_{\mathrm{sell}}} = \frac{${tex(l1)}}{${tex(l1 + l2)}} \approx ${tex(ans, 4)}.\]`),
      mistakes: [{ value: l1 / l2, message: L('Teile durch die Gesamtrate, nicht durch die andere Rate.', 'Divide by the total rate, not by the other rate.') }]
    };
  }

  function sameSideRun(rng) {
    const l1 = rng.pick([2, 3, 4]);
    let l2;
    do { l2 = rng.pick([1, 2, 3]); } while (l2 === l1); // equal rates would give ½ per fill at a glance, a coin-toss run
    const k = rng.pick([3, 4, 5]);
    const q = l1 / (l1 + l2);
    const ans = Math.pow(q, k);
    return {
      prompt: L(T`<p>Bid-Fills kommen mit \(${tex(l1)}\), Ask-Fills mit \(${tex(l2)}\) pro Minute (unabhängige Poisson-Prozesse). Wie wahrscheinlich ist es, dass die <strong>nächsten ${k} Fills alle auf der Bid-Seite</strong> liegen – dein Inventar also um ${k} Einheiten wächst?</p>`,
        T`<p>Bid fills arrive at \(${tex(l1)}\) and ask fills at \(${tex(l2)}\) per minute (independent Poisson processes). What is the probability that the <strong>next ${k} fills are all on the bid side</strong> – so that your inventory grows by ${k} units?</p>`),
      answer: ans,
      hints: [
        L('Im überlagerten Prozess ist jede Ankunft unabhängig von allen anderen mit fester Wahrscheinlichkeit eine Bid-Ankunft.', 'In the merged process each arrival is, independently of all others, a bid arrival with a fixed probability.'),
        L(T`Diese Wahrscheinlichkeit ist \(\lambda_B/(\lambda_B + \lambda_A)\).`, T`This probability is \(\lambda_B/(\lambda_B + \lambda_A)\).`)
      ],
      solution: L(T`Jeder Fill ist unabhängig mit Wahrscheinlichkeit \(q = ${tex(l1)}/${tex(l1 + l2)} \approx ${tex(q, 4)}\) ein Bid-Fill. \[P = q^{${k}} \approx ${tex(ans, 4)}.\]`,
        T`Each fill is, independently, a bid fill with probability \(q = ${tex(l1)}/${tex(l1 + l2)} \approx ${tex(q, 4)}\). \[P = q^{${k}} \approx ${tex(ans, 4)}.\]`),
      mistakes: [{ value: q, message: L('Das ist die Wahrscheinlichkeit für einen einzelnen Fill. Gefragt sind ' + k + ' hintereinander.', 'That is the probability for a single fill. The question asks for ' + k + ' in a row.') }]
    };
  }

  function thinnedNone(rng) {
    let rate, p, t, ans;
    do { // drawn again when the answer happens to repeat p (e^(−1.6) ≈ 0.20)
      rate = rng.pick([6, 8, 10, 12]);
      p = rng.pick([0.1, 0.2, 0.25, 0.3]);
      t = rng.pick([0.5, 1, 2]);
      ans = Math.exp(-p * rate * t);
    } while (SL.ui.isCorrect(p, { answer: ans }));
    return {
      prompt: L(T`<p>Marktorders kommen mit \(\lambda = ${tex(rate)}\) pro Minute. Jede trifft unabhängig mit Wahrscheinlichkeit \(p = ${tex(p)}\) deine Quote. Wie wahrscheinlich ist es, dass du in \(${tex(t)}\) Minute${t === 1 ? '' : 'n'} <strong>keinen einzigen Fill</strong> bekommst?</p>`,
        T`<p>Market orders arrive at \(\lambda = ${tex(rate)}\) per minute. Each one hits your quote independently with probability \(p = ${tex(p)}\). What is the probability that you get <strong>not a single fill</strong> in \(${tex(t)}\) minute${t === 1 ? '' : 's'}?</p>`),
      answer: ans,
      hints: [L(T`Die Fills bilden einen Poisson-Prozess mit Rate \(p\lambda\).`, T`The fills form a Poisson process with rate \(p\lambda\).`)],
      solution: L(T`Fill-Rate \(p\lambda = ${tex(p * rate)}\) pro Minute. \[P(\text{kein Fill}) = e^{-${tex(p * rate)}\cdot ${tex(t)}} \approx ${tex(ans, 4)}.\]`,
        T`Fill rate \(p\lambda = ${tex(p * rate)}\) per minute. \[P(\text{no fill}) = e^{-${tex(p * rate)}\cdot ${tex(t)}} \approx ${tex(ans, 4)}.\]`),
      mistakes: [
        { value: Math.exp(-rate * t), message: L('Das ist die Wahrscheinlichkeit für gar keine Order. Es zählen nur die Orders, die deine Quote treffen.', 'That is the probability of no order at all. Only the orders that hit your quote count.') },
        { value: Math.pow(1 - p, rate * t), message: L(T`Hier wurde die Anzahl der Orders als fest \(=\lambda t\) behandelt. Sie ist aber zufällig.`, T`Here the number of orders was treated as fixed at \(\lambda t\). But it is random.`) }
      ]
    };
  }

  function conditionalBinomial(rng) {
    let n, p, k, ans;
    do { // drawn again when the Poisson slip gives the same three digits as the binomial answer
      n = rng.pick([4, 5, 6, 8]);
      p = rng.pick([0.2, 0.25, 0.3, 0.4]);
      k = rng.int(1, 3);
      ans = S.binomialPmf(k, n, p);
    } while (Number(ans.toPrecision(3)) === Number(S.poissonPmf(k, n * p).toPrecision(3)));
    const choose = S.factorial(n) / (S.factorial(k) * S.factorial(n - k));
    return {
      prompt: L(T`<p>In einer Minute kamen genau <strong>${n} Marktorders</strong> an. Jede trifft unabhängig mit Wahrscheinlichkeit \(p = ${tex(p)}\) deine Quote. Wie wahrscheinlich ist es, dass davon <strong>genau ${k}</strong> deine Quote getroffen haben?</p>`,
        T`<p>Exactly <strong>${n} market orders</strong> arrived in one minute. Each one hits your quote independently with probability \(p = ${tex(p)}\). What is the probability that <strong>exactly ${k}</strong> of them hit your quote?</p>`),
      answer: ans,
      hints: [L('Die Gesamtzahl ist jetzt bekannt – es bleibt ein Bernoulli-Experiment mit fester Anzahl.', 'The total is now known – what remains is a Bernoulli experiment with a fixed number of trials.')],
      solution: L(T`Gegeben \(N = ${n}\) ist die Anzahl der Treffer \(\mathrm{Bin}(${n}, ${tex(p)})\): \[\binom{${n}}{${k}}\, ${tex(p)}^{${k}}\, ${tex(1 - p)}^{${n - k}} = ${choose}\cdot ${tex(Math.pow(p, k), 4)}\cdot ${tex(Math.pow(1 - p, n - k), 4)} \approx ${tex(ans, 4)}.\] Bedingt auf die Gesamtzahl verschwindet die Poisson-Struktur.`,
        T`Given \(N = ${n}\), the number of hits is \(\mathrm{Bin}(${n}, ${tex(p)})\): \[\binom{${n}}{${k}}\, ${tex(p)}^{${k}}\, ${tex(1 - p)}^{${n - k}} = ${choose}\cdot ${tex(Math.pow(p, k), 4)}\cdot ${tex(Math.pow(1 - p, n - k), 4)} \approx ${tex(ans, 4)}.\] Conditioning on the total removes the Poisson structure.`),
      mistakes: [{ value: S.poissonPmf(k, n * p), message: L('Die Gesamtzahl ist bekannt – dann ist die Trefferzahl binomial-, nicht Poisson-verteilt.', 'The total is known – then the number of hits is binomial, not Poisson.') }]
    };
  }

  function fillIntensity(rng) {
    const A = rng.pick([4, 6, 8, 10]);
    const kappa = rng.pick([0.3, 0.5, 0.7]);
    const delta = rng.pick([1, 2, 3]);
    const secs = rng.pick([10, 20, 30]);
    const lam = A * Math.exp(-kappa * delta);
    const ans = 1 - Math.exp(-lam * secs / 60);
    return {
      prompt: L(T`<p>Marktorders kommen mit \(A = ${tex(A)}\) pro Minute. Eine Order reicht mit Wahrscheinlichkeit \(e^{-\kappa\delta}\) mindestens \(\delta\) Ticks tief ins Buch, mit \(\kappa = ${tex(kappa)}\). Deine Quote steht \(\delta = ${delta}\) ${delta === 1 ? 'Tick' : 'Ticks'} vom Mittelkurs entfernt. Wie wahrscheinlich ist mindestens ein Fill in den nächsten <strong>${secs} Sekunden</strong>?</p>`,
        T`<p>Market orders arrive at \(A = ${tex(A)}\) per minute. An order reaches at least \(\delta\) ticks deep into the book with probability \(e^{-\kappa\delta}\), with \(\kappa = ${tex(kappa)}\). Your quote sits \(\delta = ${delta}\) ${delta === 1 ? 'tick' : 'ticks'} from the mid-price. What is the probability of at least one fill in the next <strong>${secs} seconds</strong>?</p>`),
      answer: ans,
      hints: [
        L(T`Ausdünnung: Fill-Rate \(\lambda(\delta) = A e^{-\kappa\delta}\).`, T`Thinning: fill rate \(\lambda(\delta) = A e^{-\kappa\delta}\).`),
        L(T`Dann \(P(N \ge 1) = 1 - e^{-\lambda(\delta)t}\) mit \(t\) in Minuten.`, T`Then \(P(N \ge 1) = 1 - e^{-\lambda(\delta)t}\) with \(t\) in minutes.`)
      ],
      solution: L(T`\(\lambda(\delta) = ${tex(A)}\, e^{-${tex(kappa)}\cdot ${delta}} \approx ${tex(lam, 4)}\) pro Minute. \[P(N\ge 1) = 1 - e^{-${tex(lam, 4)}\cdot ${secs}/60} \approx ${tex(ans, 4)}.\]`,
        T`\(\lambda(\delta) = ${tex(A)}\, e^{-${tex(kappa)}\cdot ${delta}} \approx ${tex(lam, 4)}\) per minute. \[P(N\ge 1) = 1 - e^{-${tex(lam, 4)}\cdot ${secs}/60} \approx ${tex(ans, 4)}.\]`),
      mistakes: [{ value: 1 - Math.exp(-A * secs / 60), message: L(T`Nicht jede Order erreicht deine Quote – erst ausdünnen mit \(e^{-\kappa\delta}\).`, T`Not every order reaches your quote – thin first with \(e^{-\kappa\delta}\).`) }]
    };
  }

  // ---------- Experiment pieces ----------

  function block(title, text) {
    return h('div', { class: 'experiment-block' }, h('h3', null, title), text ? h('p', { class: 'muted', html: text }) : null);
  }

  // ---------- Lesson ----------

  SL.registerLesson({
    id: 'poisson-mischen',
    module: 'poisson',
    order: 3,
    title: L('Überlagern und Ausdünnen', 'Merging and thinning'),
    summary: L('Kauf- und Verkaufsorders zusammenführen, nur die Orders zählen, die deine Quote treffen – und dabei eine überraschende Unabhängigkeit entdecken.',
      'Merge buy and sell orders, count only the orders that hit your quote – and discover a surprising independence along the way.'),
    objectives: [
      L('Unabhängige Poisson-Prozesse überlagern und die Gesamtrate bestimmen.', 'Merge independent Poisson processes and find the total rate.'),
      L(T`Das Wettrennen zweier Exponentialzeiten: \(P(T_1 < T_2) = \lambda_1/(\lambda_1+\lambda_2)\).`, T`The race between two exponential times: \(P(T_1 < T_2) = \lambda_1/(\lambda_1+\lambda_2)\).`),
      L('Ausdünnung anwenden: Fills als Poisson-Prozess mit Rate pλ.', 'Apply thinning: fills as a Poisson process with rate pλ.'),
      L(T`Die Fill-Intensität \(A e^{-\kappa\delta}\) aus dem Avellaneda–Stoikov-Modell als Ausdünnung lesen.`, T`Read the fill intensity \(A e^{-\kappa\delta}\) of the Avellaneda–Stoikov model as thinning.`)
    ],
    reading: [
      { pdf: 'poissonII', note: L('Merging and splitting, Beispiele', 'Merging and splitting, examples') },
      { pdf: 'poissonI', note: L('Wiederholung: Definition', 'Review: definition') }
    ],

    predict: {
      prompt: L(T`<p>Pro Minute kommen im Mittel <strong>10 Marktorders</strong> als Poisson-Prozess. Jede trifft unabhängig mit Wahrscheinlichkeit <strong>30 %</strong> deine Quote (ein Fill), die übrigen 70 % nicht.</p><p>In einer bestimmten Minute gab es <strong>ungewöhnlich viele Fills</strong>. Was folgt daraus für die Anzahl der Orders in dieser Minute, die deine Quote <em>nicht</em> getroffen haben?</p>`,
        T`<p>On average <strong>10 market orders</strong> arrive per minute as a Poisson process. Each one hits your quote independently with probability <strong>30%</strong> (a fill); the other 70% do not.</p><p>In a particular minute there were <strong>unusually many fills</strong>. What does that tell you about the number of orders in that minute that did <em>not</em> hit your quote?</p>`),
      kind: 'choice',
      options: [
        { value: 'fewer', label: L('Es waren vermutlich <strong>weniger</strong> – die Fills fehlen bei den anderen.', 'There were probably <strong>fewer</strong> – the fills are missing from the others.') },
        { value: 'none', label: L('Gar nichts – beide Anzahlen sind <strong>unabhängig</strong>.', 'Nothing at all – the two counts are <strong>independent</strong>.') },
        { value: 'more', label: L('Es waren vermutlich <strong>mehr</strong> – es war eben eine geschäftige Minute.', 'There were probably <strong>more</strong> – it was simply a busy minute.') }
      ],
      feedback(v) {
        const texts = {
          fewer: L('Diese Intuition stimmt bei einer <em>festen</em> Gesamtzahl: Bei genau 10 Orders bedeutet jeder zusätzliche Fill einen Nicht-Treffer weniger. Beim Poisson-Prozess ist die Gesamtzahl aber selbst zufällig, und die beiden Effekte heben sich exakt auf.',
            'This intuition holds for a <em>fixed</em> total: with exactly 10 orders, every extra fill means one miss fewer. In a Poisson process, however, the total is itself random, and the two effects cancel exactly.'),
          none: L('Richtig – und das ist eine echte Besonderheit des Poisson-Prozesses. Getroffene und nicht getroffene Orders bilden zwei <em>unabhängige</em> Poisson-Prozesse. Bei fester Gesamtzahl wären sie negativ, bei schwankender Rate positiv korreliert.',
            'Correct – and this is a genuine peculiarity of the Poisson process. Orders that hit and orders that miss form two <em>independent</em> Poisson processes. With a fixed total they would be negatively correlated, with a fluctuating rate positively.'),
          more: L('Diese Intuition ist berechtigt, wenn die Rate selbst schwankt – ruhige und hektische Minuten. Im Poisson-Modell mit konstanter Rate gibt es aber keine „geschäftigen Minuten“: Treffer und Nicht-Treffer sind unabhängig. Deine Intuition wird in Lektion 5 wichtig, als Hinweis darauf, dass echte Daten oft nicht Poisson sind.',
            'This intuition is justified when the rate itself fluctuates – quiet and hectic minutes. In the Poisson model with a constant rate, however, there are no “busy minutes”: hits and misses are independent. Your intuition will matter in lesson 5, as a sign that real data are often not Poisson.')
        };
        return '<p>' + texts[v] + '</p>' + L('<p>Teil B des Experiments zeigt alle drei Welten nebeneinander: Poisson, feste Gesamtzahl und schwankende Rate.</p>',
          '<p>Part B of the experiment shows all three worlds side by side: Poisson, a fixed total and a fluctuating rate.</p>');
      }
    },

    experiment: {
      intro: L('<p>Teil A führt zwei Ströme zusammen, Teil B dünnt einen Strom aus. In Teil B kannst du das Poisson-Modell mit zwei Alternativen vergleichen.</p>',
        '<p>Part A merges two streams, part B thins one stream. In part B you can compare the Poisson model with two alternatives.</p>'),
      render(el, ctx) {
        // A: superposition
        let l1 = 2;
        let l2 = 3;
        let merged = null;
        const tlBox = h('div', { class: 'chart-wrap' });
        const mergeTable = h('div', { class: 'table-scroll' });
        const gapBox = h('div', { class: 'chart-wrap' });
        const s1 = SL.ui.slider({ label: L(T`Kauforders \(\lambda_K\) pro Minute`, T`Buy orders \(\lambda_{\mathrm{buy}}\) per minute`), min: 0.5, max: 6, step: 0.5, value: l1, format: (v) => num(v, 1), onInput: (v) => { l1 = v; merged = null; drawMerge(); } });
        const s2 = SL.ui.slider({ label: L(T`Verkaufsorders \(\lambda_V\) pro Minute`, T`Sell orders \(\lambda_{\mathrm{sell}}\) per minute`), min: 0.5, max: 6, step: 0.5, value: l2, format: (v) => num(v, 1), onInput: (v) => { l2 = v; merged = null; drawMerge(); } });
        el.appendChild(block(L('A · Zwei Ströme überlagern', 'A · Merging two streams'),
          L('Kauf- und Verkaufsorders kommen unabhängig voneinander. Wie sieht der zusammengeführte Strom aus – und wer kommt als Nächstes?',
            'Buy and sell orders arrive independently of each other. What does the merged stream look like – and who comes next?')));
        el.appendChild(h('div', { class: 'controls' }, s1.el, s2.el));
        el.appendChild(h('div', { class: 'actions' }, SL.ui.button(L('Simulieren (2000 Minuten)', 'Simulate (2000 minutes)'), () => {
          const rng = SL.random.createRng();
          const horizon = 2000;
          const buys = SL.random.poissonArrivals(rng, l1, horizon);
          const sells = SL.random.poissonArrivals(rng, l2, horizon);
          const all = buys.map((t) => [t, 1]).concat(sells.map((t) => [t, 0])).sort((a, b) => a[0] - b[0]);
          merged = { buys, sells, all, horizon };
          ctx.markRun();
          drawMerge();
        }, 'btn-primary')));
        el.appendChild(h('div', { class: 'chart-title' }, L('Die ersten 10 Minuten', 'The first 10 minutes')));
        el.appendChild(tlBox);
        el.appendChild(mergeTable);
        el.appendChild(h('div', { class: 'chart-title' }, L('Abstände im zusammengeführten Strom', 'Gaps in the merged stream')));
        el.appendChild(gapBox);
        el.appendChild(SL.ui.legend([{ cls: 'c-emp', label: 'Simulation' }, { cls: 'c-theory', label: L(T`Dichte von \(\mathrm{Exp}(\lambda_K+\lambda_V)\)`, T`Density of \(\mathrm{Exp}(\lambda_{\mathrm{buy}}+\lambda_{\mathrm{sell}})\)`) }]));

        function drawMerge() {
          clear(tlBox);
          clear(mergeTable);
          clear(gapBox);
          const show = 10;
          const m = merged;
          const cut = (xs) => (m ? xs.filter((t) => t < show) : []);
          SL.timeline(tlBox, [
            { times: cut(m ? m.buys : []), label: L('Käufe', 'Buys'), cls: 'c-emp' },
            { times: cut(m ? m.sells : []), label: L('Verkäufe', 'Sells'), cls: 'c-theory' },
            { times: cut(m ? m.all.map((x) => x[0]) : []), label: L('zusammen', 'merged'), cls: 'c-alt2' }
          ], show, { xLabel: L('Zeit in Minuten', 'Time in minutes') });
          const total = l1 + l2;
          const hi = 4 / total;
          const gapsAll = m ? S.gaps(m.all.map((x) => x[0])) : [];
          const hist = S.histogram(gapsAll, 0, hi, 30);
          const dens = hist.counts.map((c) => (gapsAll.length ? c / (gapsAll.length * hist.width) : 0));
          const curve = Array.from({ length: 101 }, (_, i) => [hi * i / 100, total * Math.exp(-total * hi * i / 100)]);
          SL.Chart(gapBox, { x: [0, hi], y: [0, total * 1.12], height: 200, xLabel: L('Abstand in Minuten', 'Gap in minutes'), yLabel: L('Dichte', 'Density') })
            .hist(hist.edges, dens, { cls: 'c-emp' })
            .line(curve, { cls: 'c-theory' });
          if (!m) return;
          let buyNext = 0;
          for (let i = 0; i < m.all.length; i += 1) buyNext += m.all[i][1];
          mergeTable.appendChild(SL.ui.statTable(['', 'Simulation', L('Theorie', 'Theory')], [
            [L('Rate des zusammengeführten Stroms (pro min)', 'Rate of the merged stream (per min)'), num(m.all.length / m.horizon, 3), num(total, 3)],
            [L('Anteil Käufe an allen Orders', 'Share of buys among all orders'), pct(buyNext / m.all.length, 1), pct(l1 / total, 1)],
            [L('Mittlerer Abstand (s)', 'Mean gap (s)'), num(60 * S.mean(gapsAll), 2), num(60 / total, 2)]
          ]));
        }

        // B: thinning
        let rate = 10;
        let p = 0.3;
        let mode = 'poisson';
        let thin = null;
        const s3 = SL.ui.slider({ label: L(T`Orders pro Minute \(\lambda\)`, T`Orders per minute \(\lambda\)`), min: 2, max: 20, step: 1, value: rate, format: (v) => String(v), onInput: (v) => { rate = v; thin = null; drawThin(); } });
        const s4 = SL.ui.slider({ label: L(T`Trefferwahrscheinlichkeit \(p\)`, T`Hit probability \(p\)`), min: 0.05, max: 0.95, step: 0.05, value: p, format: (v) => pct(v, 0), onInput: (v) => { p = v; thin = null; drawThin(); } });
        const modeS = SL.ui.segmented({
          label: L('Modell für die Anzahl der Orders pro Minute', 'Model for the number of orders per minute'),
          value: mode,
          options: [
            { value: 'poisson', label: L('Poisson (konstante Rate)', 'Poisson (constant rate)') },
            { value: 'fixed', label: L('Feste Gesamtzahl', 'Fixed total') },
            { value: 'mixed', label: L('Schwankende Rate', 'Fluctuating rate') }
          ],
          onChange: (v) => { mode = v; thin = null; drawThin(); }
        });
        const thinBox = h('div', { class: 'two-col' });
        const thinTable = h('div', { class: 'table-scroll' });
        const thinNote = h('div');
        el.appendChild(block(L('B · Ausdünnen: nur die Treffer zählen', 'B · Thinning: counting only the hits'),
          L('Simuliere viele Minuten. Jede Order trifft unabhängig mit Wahrscheinlichkeit p deine Quote. „Feste Gesamtzahl“: jede Minute genau λ Orders. „Schwankende Rate“: jede Minute zufällig ruhig (λ/2) oder hektisch (3λ/2).',
            'Simulate many minutes. Each order hits your quote independently with probability p. “Fixed total”: exactly λ orders every minute. “Fluctuating rate”: each minute is randomly quiet (λ/2) or hectic (3λ/2).')));
        el.appendChild(h('div', { class: 'controls' }, s3.el, s4.el));
        el.appendChild(modeS.el);
        el.appendChild(h('div', { class: 'actions' }, SL.ui.button(L('5000 Minuten simulieren', 'Simulate 5000 minutes'), () => {
          const rng = SL.random.createRng();
          const K = [];
          const D = [];
          for (let i = 0; i < 5000; i += 1) {
            let n;
            if (mode === 'fixed') n = rate;
            else if (mode === 'mixed') n = rng.poisson(rng.bernoulli(0.5) ? rate / 2 : 1.5 * rate);
            else n = rng.poisson(rate);
            let k = 0;
            for (let j = 0; j < n; j += 1) if (rng.bernoulli(p)) k += 1;
            K.push(k);
            D.push(n - k);
          }
          thin = { K, D, mode };
          ctx.markRun();
          drawThin();
        }, 'btn-primary')));
        el.appendChild(thinBox);
        el.appendChild(thinTable);
        el.appendChild(thinNote);

        function drawThin() {
          clear(thinBox);
          clear(thinTable);
          clear(thinNote);
          const left = h('div');
          const right = h('div');
          thinBox.append(left, right);
          left.appendChild(h('div', { class: 'chart-title' }, L('Fills pro Minute', 'Fills per minute')));
          right.appendChild(h('div', { class: 'chart-title' }, L('Mittlere Nicht-Treffer, gegeben k Fills', 'Mean misses, given k fills')));
          const mu = p * rate;
          const maxK = Math.ceil(mu + 4 * Math.sqrt(mu) + 2);
          const t = thin;
          const tallied = t ? S.tally(t.K, maxK) : { counts: new Array(maxK + 1).fill(0) };
          const n = t ? t.K.length : 0;
          const emp = tallied.counts.map((c, k) => ({ x: k, y: n ? c / n : 0 }));
          const theo = tallied.counts.map((_, k) => [k, S.poissonPmf(k, mu)]);
          const yMax = Math.max(0.05, ...emp.map((e) => e.y), ...theo.map((x) => x[1])) * 1.15;
          SL.Chart(left, { x: [-0.7, maxK + 0.7], y: [0, yMax], height: 220, integerX: true, xLabel: 'Fills k', yFormat: (v) => pct(v, 0) })
            .bars(emp, { cls: 'c-emp', width: 0.7 })
            .dots(theo, { cls: 'c-theory', r: 3.5 });
          left.appendChild(SL.ui.legend([{ cls: 'c-emp', label: 'Simulation' }, { cls: 'c-theory', label: 'Poisson(pλ)' }]));

          const cond = [];
          if (t) {
            const sums = {};
            const cnt = {};
            t.K.forEach((k, i) => {
              sums[k] = (sums[k] || 0) + t.D[i];
              cnt[k] = (cnt[k] || 0) + 1;
            });
            Object.keys(cnt).forEach((k) => { if (cnt[k] >= 30) cond.push({ x: Number(k), y: sums[k] / cnt[k] }); });
          }
          const dMax = Math.max(rate * (1 - p) * 2, 1, ...cond.map((c) => c.y)) * 1.1;
          const chart = SL.Chart(right, { x: [-0.7, maxK + 0.7], y: [0, dMax], height: 220, integerX: true, xLabel: L('Fills k in der Minute', 'Fills k in the minute') })
            .bars(cond, { cls: 'c-alt2', width: 0.7 });
          chart.hline((1 - p) * rate, { cls: 'c-theory', label: L('Unabhängigkeit: (1−p)λ', 'Independence: (1−p)λ') });
          right.appendChild(SL.ui.legend([{ cls: 'c-alt2', label: L('Mittelwert der Nicht-Treffer (≥ 30 Minuten je k)', 'Mean number of misses (≥ 30 minutes per k)') }]));

          if (!t) return;
          const corr = S.correlation(t.K, t.D);
          thinTable.appendChild(SL.ui.statTable(['', 'Simulation', L('Poisson-Theorie', 'Poisson theory')], [
            [L('Mittelwert Fills pro Minute', 'Mean fills per minute'), num(S.mean(t.K), 3), num(mu, 3)],
            [L('Varianz Fills pro Minute', 'Variance of fills per minute'), num(S.variance(t.K), 3), num(mu, 3)],
            [L('Korrelation Fills / Nicht-Treffer', 'Correlation fills / misses'), Number.isFinite(corr) ? num(corr, 3) : '–', '0']
          ]));
          const msg = {
            poisson: L('Poisson: Die Balken rechts liegen auf der Linie – wie viele Fills es gab, verrät nichts über die Nicht-Treffer. Die Varianz der Fills entspricht ihrem Mittelwert.',
              'Poisson: the bars on the right lie on the line – the number of fills tells you nothing about the misses. The variance of the fills equals their mean.'),
            fixed: L('Feste Gesamtzahl: Jeder Fill ist ein Nicht-Treffer weniger – perfekt negative Korrelation. Die Fills sind binomial, ihre Varianz ist kleiner als ihr Mittelwert.',
              'Fixed total: every fill is one miss fewer – perfect negative correlation. The fills are binomial; their variance is smaller than their mean.'),
            mixed: L('Schwankende Rate: Viele Fills deuten auf eine hektische Minute hin, also auch auf viele Nicht-Treffer – positive Korrelation. Die Fills sind überdispers: Varianz größer als Mittelwert.',
              'Fluctuating rate: many fills point to a hectic minute, and so to many misses as well – positive correlation. The fills are overdispersed: variance larger than the mean.')
          }[t.mode];
          thinNote.appendChild(h('div', { class: 'observation' }, msg));
        }

        drawMerge();
        drawThin();
      }
    },

    explain: {
      selfPrompt: L('<p>Erkläre, warum Treffer und Nicht-Treffer beim Poisson-Prozess unabhängig sind, obwohl sie aus demselben Strom stammen. Was ändert sich, wenn die Gesamtzahl fest ist – und was, wenn die Rate schwankt?</p>',
        '<p>Explain why hits and misses are independent in a Poisson process even though they come from the same stream. What changes if the total is fixed – and what if the rate fluctuates?</p>'),
      html: L(T`
<h3>Überlagerung</h3>
<p>Sind \(N_1\) und \(N_2\) unabhängige Poisson-Prozesse mit Raten \(\lambda_1, \lambda_2\), dann ist \(N_1 + N_2\) ein Poisson-Prozess mit Rate \(\lambda_1 + \lambda_2\). Grund: Zuwächse bleiben unabhängig, und die Summe unabhängiger Poisson-Variablen ist wieder Poisson-verteilt.</p>
<p>Wer kommt zuerst? Die Wartezeit bis zur nächsten Order ist \(\min(T_1, T_2)\) mit</p>
\[P(\min(T_1,T_2) > t) = e^{-\lambda_1 t}\, e^{-\lambda_2 t} = e^{-(\lambda_1+\lambda_2)t}, \qquad P(T_1 < T_2) = \frac{\lambda_1}{\lambda_1+\lambda_2}.\]
<p>Mehr noch: Im überlagerten Strom ist <em>jede</em> Ankunft unabhängig von allen anderen mit Wahrscheinlichkeit \(\lambda_1/(\lambda_1+\lambda_2)\) vom Typ 1.</p>

<h3>Ausdünnung</h3>
<div class="definition">
  <div class="box-title">Satz (Ausdünnung)</div>
  <p>Behält man jede Ankunft eines Poisson-Prozesses mit Rate \(\lambda\) unabhängig mit Wahrscheinlichkeit \(p\), so sind die behaltenen Ankünfte ein Poisson-Prozess mit Rate \(p\lambda\), die verworfenen einer mit Rate \((1-p)\lambda\) – und beide sind <strong>unabhängig</strong>.</p>
</div>
<p>Für ein Zeitfenster der Länge \(t\) sieht man die Unabhängigkeit direkt: Mit \(K\) Treffern und \(D\) Nicht-Treffern ist</p>
\[P(K=k, D=d) = e^{-\lambda t}\frac{(\lambda t)^{k+d}}{(k+d)!}\binom{k+d}{k}p^k(1-p)^d = e^{-p\lambda t}\frac{(p\lambda t)^k}{k!}\cdot e^{-(1-p)\lambda t}\frac{((1-p)\lambda t)^d}{d!}.\]
<p>Die gemeinsame Verteilung zerfällt in ein Produkt – das ist Unabhängigkeit. Zwei Kräfte heben sich dabei genau auf: Bei gegebener Gesamtzahl sind \(K\) und \(D\) negativ abhängig (fester Kuchen), aber eine große Gesamtzahl macht beide größer.</p>
<ul>
  <li><strong>Feste Gesamtzahl:</strong> nur der „feste Kuchen“ wirkt – negative Korrelation, Fills binomial (Varianz &lt; Mittelwert).</li>
  <li><strong>Schwankende Rate:</strong> zusätzliche Schwankung der Gesamtzahl – positive Korrelation, Fills überdispers (Varianz &gt; Mittelwert).</li>
</ul>
<p>Bedingt man auf die Gesamtzahl \(N(t)=n\), ist \(K\) übrigens binomial: \(K \mid N=n \sim \mathrm{Bin}(n, p)\).</p>

<div class="pitfall">
  <div class="box-title">Typische Fehler</div>
  <ul>
    <li>Die Anzahl der Orders als fest \(\lambda t\) behandeln und \((1-p)^{\lambda t}\) rechnen statt \(e^{-p\lambda t}\).</li>
    <li>Bei „keine Order aus beiden Strömen“ Wahrscheinlichkeiten addieren statt multiplizieren.</li>
    <li>\(\lambda_1/\lambda_2\) statt \(\lambda_1/(\lambda_1+\lambda_2)\) als Wahrscheinlichkeit für „Typ 1 zuerst“.</li>
  </ul>
</div>
<div class="bridge">
  <div class="box-title">Brücke zum Market Making: Avellaneda–Stoikov</div>
  <p>Im Modell von Avellaneda und Stoikov ist die Fill-Intensität einer Quote im Abstand \(\delta\) vom Mittelkurs \(\lambda(\delta) = A e^{-\kappa\delta}\). Das ist eine Ausdünnung: Marktorders kommen mit Rate \(A\), und nur der Anteil \(e^{-\kappa\delta}\), der tief genug ins Buch reicht, trifft deine Quote. Bid- und Ask-Fills sind zwei solche ausgedünnten Ströme; ihre Überlagerung bestimmt, wie sich dein Inventar entwickelt. Schiebst du die Quotes asymmetrisch (Skew), änderst du \(\lambda_B/(\lambda_B+\lambda_A)\) – die Wahrscheinlichkeit, dass der nächste Fill dein Inventar vergrößert.</p>
</div>`, T`
<h3>Superposition</h3>
<p>If \(N_1\) and \(N_2\) are independent Poisson processes with rates \(\lambda_1, \lambda_2\), then \(N_1 + N_2\) is a Poisson process with rate \(\lambda_1 + \lambda_2\). Reason: the increments stay independent, and the sum of independent Poisson variables is again Poisson.</p>
<p>Who comes first? The waiting time until the next order is \(\min(T_1, T_2)\) with</p>
\[P(\min(T_1,T_2) > t) = e^{-\lambda_1 t}\, e^{-\lambda_2 t} = e^{-(\lambda_1+\lambda_2)t}, \qquad P(T_1 < T_2) = \frac{\lambda_1}{\lambda_1+\lambda_2}.\]
<p>Even more: in the merged stream <em>each</em> arrival is, independently of all others, of type 1 with probability \(\lambda_1/(\lambda_1+\lambda_2)\).</p>

<h3>Thinning</h3>
<div class="definition">
  <div class="box-title">Theorem (thinning)</div>
  <p>If each arrival of a Poisson process with rate \(\lambda\) is kept independently with probability \(p\), the kept arrivals form a Poisson process with rate \(p\lambda\), the discarded ones a Poisson process with rate \((1-p)\lambda\) – and the two are <strong>independent</strong>.</p>
</div>
<p>For a time window of length \(t\) you can see the independence directly: with \(K\) hits and \(D\) misses,</p>
\[P(K=k, D=d) = e^{-\lambda t}\frac{(\lambda t)^{k+d}}{(k+d)!}\binom{k+d}{k}p^k(1-p)^d = e^{-p\lambda t}\frac{(p\lambda t)^k}{k!}\cdot e^{-(1-p)\lambda t}\frac{((1-p)\lambda t)^d}{d!}.\]
<p>The joint distribution factorises into a product – that is independence. Two forces cancel exactly: given the total, \(K\) and \(D\) are negatively dependent (a fixed pie), but a large total makes both larger.</p>
<ul>
  <li><strong>Fixed total:</strong> only the “fixed pie” acts – negative correlation, fills binomial (variance &lt; mean).</li>
  <li><strong>Fluctuating rate:</strong> extra variation of the total – positive correlation, fills overdispersed (variance &gt; mean).</li>
</ul>
<p>Incidentally, conditioning on the total \(N(t)=n\) makes \(K\) binomial: \(K \mid N=n \sim \mathrm{Bin}(n, p)\).</p>

<div class="pitfall">
  <div class="box-title">Common mistakes</div>
  <ul>
    <li>Treating the number of orders as fixed at \(\lambda t\) and computing \((1-p)^{\lambda t}\) instead of \(e^{-p\lambda t}\).</li>
    <li>Adding probabilities instead of multiplying them for “no order from either stream”.</li>
    <li>Using \(\lambda_1/\lambda_2\) instead of \(\lambda_1/(\lambda_1+\lambda_2)\) as the probability that “type 1 comes first”.</li>
  </ul>
</div>
<div class="bridge">
  <div class="box-title">Bridge to market making: Avellaneda–Stoikov</div>
  <p>In the Avellaneda–Stoikov model the fill intensity of a quote at distance \(\delta\) from the mid-price is \(\lambda(\delta) = A e^{-\kappa\delta}\). That is thinning: market orders arrive at rate \(A\), and only the fraction \(e^{-\kappa\delta}\) that reaches deep enough into the book hits your quote. Bid and ask fills are two such thinned streams; their superposition determines how your inventory evolves. If you shift your quotes asymmetrically (skew), you change \(\lambda_B/(\lambda_B+\lambda_A)\) – the probability that the next fill increases your inventory.</p>
</div>`)
    },

    calculate: {
      required: 3,
      generators: [mergedNone, nextType, sameSideRun, thinnedNone, conditionalBinomial, fillIntensity]
    },

    apply: {
      build(rng) {
        const A = rng.pick([4, 6, 8]);
        const kappa = rng.pick([0.4, 0.5, 0.6]);
        const dAsk = 1;
        const dBid = dAsk + rng.pick([1, 2]);
        const lAsk = A * Math.exp(-kappa * dAsk);
        const lBid = A * Math.exp(-kappa * dBid);
        const total = lAsk + lBid;
        const pAsk = lAsk / total;
        const pNone = Math.exp(-total * 0.5);
        const drift = lBid - lAsk;
        return {
          intro: L(T`<p><strong>Szenario.</strong> Marktkauf- und Marktverkaufsorders kommen unabhängig voneinander mit je \(A = ${tex(A)}\) pro Minute. Eine Order reicht mit Wahrscheinlichkeit \(e^{-\kappa\delta}\) mindestens \(\delta\) Ticks tief, mit \(\kappa = ${tex(kappa)}\) pro Tick.</p><p>Du hast zu viel Inventar und quotest deshalb asymmetrisch: <strong>Ask ${dAsk} Tick</strong> über dem Mittelkurs (damit du eher verkaufst), <strong>Bid ${dBid} Ticks</strong> darunter. Ein Ask-Fill verkauft eine Einheit (Inventar −1), ein Bid-Fill kauft eine (Inventar +1).</p>`,
            T`<p><strong>Scenario.</strong> Market buy and market sell orders arrive independently of each other, each at \(A = ${tex(A)}\) per minute. An order reaches at least \(\delta\) ticks deep with probability \(e^{-\kappa\delta}\), with \(\kappa = ${tex(kappa)}\) per tick.</p><p>You hold too much inventory and therefore quote asymmetrically: <strong>ask ${dAsk} tick</strong> above the mid-price (so that you are more likely to sell), <strong>bid ${dBid} ticks</strong> below it. An ask fill sells one unit (inventory −1), a bid fill buys one (inventory +1).</p>`),
          tasks: [
            {
              prompt: L('<p>Wie hoch ist die Fill-Rate an deinem <strong>Ask</strong> (pro Minute)?</p>', '<p>What is the fill rate at your <strong>ask</strong> (per minute)?</p>'),
              answer: lAsk,
              tol: { rel: 0.01, abs: 0.005 },
              percentHint: false,
              hints: [T`\(\lambda_A = A e^{-\kappa \delta_A}\).`],
              solution: L(T`\(\lambda_A = ${tex(A)}\, e^{-${tex(kappa)}\cdot ${dAsk}} \approx ${tex(lAsk, 4)}\) pro Minute.`, T`\(\lambda_A = ${tex(A)}\, e^{-${tex(kappa)}\cdot ${dAsk}} \approx ${tex(lAsk, 4)}\) per minute.`)
            },
            {
              prompt: L('<p>Wie hoch ist die Fill-Rate an deinem <strong>Bid</strong> (pro Minute)?</p>', '<p>What is the fill rate at your <strong>bid</strong> (per minute)?</p>'),
              answer: lBid,
              tol: { rel: 0.01, abs: 0.005 },
              percentHint: false,
              hints: [T`\(\lambda_B = A e^{-\kappa \delta_B}\).`],
              solution: L(T`\(\lambda_B = ${tex(A)}\, e^{-${tex(kappa)}\cdot ${dBid}} \approx ${tex(lBid, 4)}\) pro Minute.`, T`\(\lambda_B = ${tex(A)}\, e^{-${tex(kappa)}\cdot ${dBid}} \approx ${tex(lBid, 4)}\) per minute.`)
            },
            {
              prompt: L('<p>Mit welcher Wahrscheinlichkeit ist der <strong>nächste Fill</strong> ein Ask-Fill, baut also Inventar ab?</p>', '<p>What is the probability that the <strong>next fill</strong> is an ask fill, i.e. reduces inventory?</p>'),
              answer: pAsk,
              hints: [L(T`Wettrennen: \(\lambda_A/(\lambda_A + \lambda_B)\).`, T`Race: \(\lambda_A/(\lambda_A + \lambda_B)\).`)],
              solution: L(T`\[\frac{\lambda_A}{\lambda_A+\lambda_B} = \frac{${tex(lAsk, 4)}}{${tex(total, 4)}} \approx ${tex(pAsk, 4)}.\] Ohne Skew wären es 50 %.`,
                T`\[\frac{\lambda_A}{\lambda_A+\lambda_B} = \frac{${tex(lAsk, 4)}}{${tex(total, 4)}} \approx ${tex(pAsk, 4)}.\] Without the skew it would be 50%.`)
            },
            {
              prompt: L('<p>Wie wahrscheinlich ist es, dass du in den nächsten <strong>30 Sekunden</strong> überhaupt keinen Fill bekommst?</p>', '<p>What is the probability that you get no fill at all in the next <strong>30 seconds</strong>?</p>'),
              answer: pNone,
              hints: [L(T`Alle Fills zusammen: Poisson-Prozess mit Rate \(\lambda_A+\lambda_B\).`, T`All fills together: a Poisson process with rate \(\lambda_A+\lambda_B\).`)],
              solution: L(T`\(P = e^{-(\lambda_A+\lambda_B)\cdot 0{,}5} = e^{-${tex(total * 0.5, 4)}} \approx ${tex(pNone, 4)}\).`, T`\(P = e^{-(\lambda_A+\lambda_B)\cdot 0.5} = e^{-${tex(total * 0.5, 4)}} \approx ${tex(pNone, 4)}\).`),
              mistakes: [{ value: Math.exp(-total * 30), message: L('Die Raten sind pro Minute – 30 Sekunden sind 0,5 Minuten.', 'The rates are per minute – 30 seconds are 0.5 minutes.') }]
            },
            {
              prompt: L('<p>Um wie viele Einheiten ändert sich dein Inventar im Mittel <strong>pro Minute</strong>? (Vorzeichen beachten: Abbau ist negativ.)</p>', '<p>By how many units does your inventory change on average <strong>per minute</strong>? (Mind the sign: a reduction is negative.)</p>'),
              answer: drift,
              tol: { rel: 0.01, abs: 0.005 },
              percentHint: false,
              hints: [L('Bid-Fills zählen +1, Ask-Fills −1. Erwartungswert der Differenz zweier Zählprozesse.', 'Bid fills count +1, ask fills −1. Expected value of the difference of two counting processes.')],
              solution: L(T`\(E[\Delta I] = \lambda_B - \lambda_A \approx ${tex(lBid, 4)} - ${tex(lAsk, 4)} = ${tex(drift, 4)}\) Einheiten pro Minute. Der Skew baut im Mittel Inventar ab.`,
                T`\(E[\Delta I] = \lambda_B - \lambda_A \approx ${tex(lBid, 4)} - ${tex(lAsk, 4)} = ${tex(drift, 4)}\) units per minute. On average the skew reduces inventory.`),
              mistakes: [{ value: -drift, message: L('Vorzeichen prüfen: Ask-Fills verkaufen und senken das Inventar.', 'Check the sign: ask fills sell and reduce inventory.') }]
            }
          ]
        };
      },
      lab: {
        title: L('Ausdünnung und drei Welten der Abhängigkeit', 'Thinning and three worlds of dependence'),
        text: L('<p>Reproduziere Teil B: Poisson-Gesamtzahl, feste Gesamtzahl und schwankende Rate. Prüfe zusätzlich das Wettrennen zweier Exponentialzeiten.</p>',
          '<p>Reproduce part B: a Poisson total, a fixed total and a fluctuating rate. Also check the race between two exponential times.</p>'),
        code: L([
          'import numpy as np',
          '',
          'rng = np.random.default_rng(3)',
          'lam, p, minutes = 10.0, 0.3, 50_000',
          '',
          'n = rng.poisson(lam, minutes)          # Orders pro Minute',
          'k = rng.binomial(n, p)                 # davon Fills (Ausdünnung)',
          'print("Fills: Mittel", k.mean(), " Varianz", k.var(ddof=1), " Theorie", p * lam)',
          'print("Korrelation (Poisson):", np.corrcoef(k, n - k)[0, 1])',
          '',
          '# Feste Gesamtzahl: genau 10 Orders pro Minute',
          'k_fix = rng.binomial(10, p, minutes)',
          'print("Korrelation (feste Gesamtzahl):", np.corrcoef(k_fix, 10 - k_fix)[0, 1])',
          '',
          '# Schwankende Rate: ruhige (5) und hektische (15) Minuten',
          'n_mix = rng.poisson(rng.choice([5.0, 15.0], minutes))',
          'k_mix = rng.binomial(n_mix, p)',
          'print("Korrelation (schwankende Rate):", np.corrcoef(k_mix, n_mix - k_mix)[0, 1])',
          '',
          '# Überlagerung: Wer kommt zuerst?',
          'lam_buy, lam_sell = 2.0, 3.0',
          't_buy = rng.exponential(1 / lam_buy, minutes)',
          't_sell = rng.exponential(1 / lam_sell, minutes)',
          'print("P(Kauf zuerst):", np.mean(t_buy < t_sell), " Theorie:", lam_buy / (lam_buy + lam_sell))',
          'print("Mittel des Minimums:", np.minimum(t_buy, t_sell).mean(), " Theorie:", 1 / (lam_buy + lam_sell))'
        ].join('\n'), [
          'import numpy as np',
          '',
          'rng = np.random.default_rng(3)',
          'lam, p, minutes = 10.0, 0.3, 50_000',
          '',
          'n = rng.poisson(lam, minutes)          # orders per minute',
          'k = rng.binomial(n, p)                 # of which fills (thinning)',
          'print("Fills: mean", k.mean(), " variance", k.var(ddof=1), " theory", p * lam)',
          'print("Correlation (Poisson):", np.corrcoef(k, n - k)[0, 1])',
          '',
          '# Fixed total: exactly 10 orders per minute',
          'k_fix = rng.binomial(10, p, minutes)',
          'print("Correlation (fixed total):", np.corrcoef(k_fix, 10 - k_fix)[0, 1])',
          '',
          '# Fluctuating rate: quiet (5) and hectic (15) minutes',
          'n_mix = rng.poisson(rng.choice([5.0, 15.0], minutes))',
          'k_mix = rng.binomial(n_mix, p)',
          'print("Correlation (fluctuating rate):", np.corrcoef(k_mix, n_mix - k_mix)[0, 1])',
          '',
          '# Superposition: who comes first?',
          'lam_buy, lam_sell = 2.0, 3.0',
          't_buy = rng.exponential(1 / lam_buy, minutes)',
          't_sell = rng.exponential(1 / lam_sell, minutes)',
          'print("P(buy first):", np.mean(t_buy < t_sell), " theory:", lam_buy / (lam_buy + lam_sell))',
          'print("Mean of the minimum:", np.minimum(t_buy, t_sell).mean(), " theory:", 1 / (lam_buy + lam_sell))'
        ].join('\n'))
      },
      reflection: {
        random: L('Ankunftszeiten und Größe der Marktorders auf beiden Seiten – und damit, welche deiner Quotes wann gefüllt wird und wie sich das Inventar bewegt.',
          'Arrival times and sizes of the market orders on both sides – and so which of your quotes gets filled when, and how your inventory moves.'),
        info: L('Deine aktuellen Quote-Abstände, dein Inventar und geschätzte Parameter A und κ. Unbekannt sind die künftigen Orders – und ob die Gegenseite besser informiert ist als du.',
          'Your current quote distances, your inventory and the estimated parameters A and κ. Unknown: the future orders – and whether the other side is better informed than you.'),
        assumptions: L('Kauf- und Verkaufsorders sind unabhängige Poisson-Prozesse mit konstanter Rate; jede Order reicht unabhängig mit Wahrscheinlichkeit e^{−κδ} bis δ; A und κ hängen weder von deinen Quotes noch vom Marktzustand ab; keine Teilausführungen.',
          'Buy and sell orders are independent Poisson processes with constant rates; each order independently reaches depth δ with probability e^{−κδ}; A and κ depend neither on your quotes nor on the state of the market; no partial fills.'),
        falsify: L('Bid- und Ask-Fills sind korreliert (beide Seiten gleichzeitig aktiv, etwa nach News), die Fill-Rate fällt mit δ nicht exponentiell, oder Fills kommen einseitig in Schüben, gefolgt von Preisbewegungen gegen dich (adverse Selektion).',
          'Bid and ask fills are correlated (both sides active at once, e.g. after news), the fill rate does not fall exponentially in δ, or fills arrive one-sided in bursts, followed by price moves against you (adverse selection).')
      }
    }
  });
})(window.SL = window.SL || {});
