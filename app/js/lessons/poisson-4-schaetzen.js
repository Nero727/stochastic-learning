/* Lektion 4: Die Rate schätzen – Punktschätzer, Konfidenzintervall, Versuchsplanung. */
(function (SL) {
  'use strict';

  const T = String.raw;
  const L = SL.L;
  const { h, clear, typeset } = SL.ui;
  const { num, pct, tex } = SL.fmt;
  const S = SL.stats;
  const Z95 = 1.959964;

  // ---------- Calculation tasks ----------

  function estimate(rng) {
    const secs = rng.pick([45, 90, 120, 150, 180]);
    const count = rng.int(6, 30);
    const ans = count / (secs / 60);
    return {
      prompt: L(T`<p>Du beobachtest ein Orderbuch <strong>${secs} Sekunden</strong> lang und zählst <strong>${count} Marktorders</strong>. Wie lautet die Schätzung \(\hat\lambda\) der Rate – <strong>pro Minute</strong>?</p>`,
        T`<p>You watch an order book for <strong>${secs} seconds</strong> and count <strong>${count} market orders</strong>. What is the estimate \(\hat\lambda\) of the rate – <strong>per minute</strong>?</p>`),
      answer: ans,
      tol: { rel: 0.005, abs: 0.005 },
      unit: L('pro Minute', 'per minute'),
      percentHint: false,
      hints: [L(T`\(\hat\lambda = N/T\) mit \(T\) in Minuten.`, T`\(\hat\lambda = N/T\) with \(T\) in minutes.`)],
      solution: L(T`\(T = ${secs}/60 = ${tex(secs / 60, 4)}\) min, also \(\hat\lambda = ${count}/${tex(secs / 60, 4)} \approx ${tex(ans, 3)}\) pro Minute.`,
        T`\(T = ${secs}/60 = ${tex(secs / 60, 4)}\) min, so \(\hat\lambda = ${count}/${tex(secs / 60, 4)} \approx ${tex(ans, 3)}\) per minute.`),
      mistakes: [{ value: count / secs, message: L('Das ist die Rate pro Sekunde. Gefragt ist pro Minute.', 'That is the rate per second. The question asks for per minute.') }]
    };
  }

  function standardError(rng) {
    const minutes = rng.pick([5, 10, 20, 30]);
    let count;
    do { count = rng.int(10, 80); } while (count === minutes * minutes); // a standard error of 1 would equal the variance
    const ans = Math.sqrt(count) / minutes;
    return {
      prompt: L(T`<p>In <strong>${minutes} Minuten</strong> wurden <strong>${count} Orders</strong> gezählt. Schätze den <strong>Standardfehler</strong> von \(\hat\lambda = N/T\) (pro Minute).</p>`,
        T`<p><strong>${count} orders</strong> were counted in <strong>${minutes} minutes</strong>. Estimate the <strong>standard error</strong> of \(\hat\lambda = N/T\) (per minute).</p>`),
      answer: ans,
      tol: { rel: 0.01, abs: 0.002 },
      percentHint: false,
      hints: [L(T`\(\operatorname{Var}(\hat\lambda) = \lambda/T\). Ersetze \(\lambda\) durch \(\hat\lambda\).`, T`\(\operatorname{Var}(\hat\lambda) = \lambda/T\). Replace \(\lambda\) by \(\hat\lambda\).`)],
      solution: L(T`\(\widehat{\mathrm{SE}} = \sqrt{\hat\lambda/T} = \sqrt{N}/T = \sqrt{${count}}/${minutes} \approx ${tex(ans, 4)}\) pro Minute.`,
        T`\(\widehat{\mathrm{SE}} = \sqrt{\hat\lambda/T} = \sqrt{N}/T = \sqrt{${count}}/${minutes} \approx ${tex(ans, 4)}\) per minute.`),
      mistakes: [
        { value: count / (minutes * minutes), message: L('Das ist die geschätzte Varianz. Der Standardfehler ist ihre Wurzel.', 'That is the estimated variance. The standard error is its square root.') },
        { value: Math.sqrt(count / minutes), message: L(T`Das ist \(\sqrt{\hat\lambda}\). Es fehlt die Division durch \(T\) unter der Wurzel: \(\sqrt{\hat\lambda/T}\).`, T`That is \(\sqrt{\hat\lambda}\). The division by \(T\) under the root is missing: \(\sqrt{\hat\lambda/T}\).`) }
      ]
    };
  }

  function intervalBound(rng) {
    let minutes, count, est, half, upper, ans;
    do { // drawn again when the bound is within rounding of the 95% of the question (41 orders in 30 minutes)
      minutes = rng.pick([10, 15, 20, 30]);
      count = rng.int(20, 90);
      est = count / minutes;
      half = Z95 * Math.sqrt(count) / minutes;
      upper = rng.bernoulli(0.5);
      ans = upper ? est + half : est - half;
    } while (SL.ui.isCorrect(0.95, { answer: ans }));
    return {
      prompt: L(T`<p>In <strong>${minutes} Minuten</strong> wurden <strong>${count} Orders</strong> gezählt. Berechne die <strong>${upper ? 'obere' : 'untere'} Grenze</strong> des 95-%-Konfidenzintervalls für \(\lambda\) mit der Normalapproximation (pro Minute).</p>`,
        T`<p><strong>${count} orders</strong> were counted in <strong>${minutes} minutes</strong>. Compute the <strong>${upper ? 'upper' : 'lower'} bound</strong> of the 95% confidence interval for \(\lambda\) using the normal approximation (per minute).</p>`),
      answer: ans,
      tol: { rel: 0.005, abs: 0.005 },
      percentHint: false,
      hints: [L(T`\(\hat\lambda \pm 1{,}96\,\sqrt{N}/T\).`, T`\(\hat\lambda \pm 1.96\,\sqrt{N}/T\).`)],
      solution: L(T`\(\hat\lambda = ${count}/${minutes} \approx ${tex(est, 4)}\), halbe Breite \(1{,}96\sqrt{${count}}/${minutes} \approx ${tex(half, 4)}\). ${upper ? 'Obere' : 'Untere'} Grenze: \(${tex(est, 4)} ${upper ? '+' : '-'} ${tex(half, 4)} \approx ${tex(ans, 3)}\).`,
        T`\(\hat\lambda = ${count}/${minutes} \approx ${tex(est, 4)}\), half-width \(1.96\sqrt{${count}}/${minutes} \approx ${tex(half, 4)}\). ${upper ? 'Upper' : 'Lower'} bound: \(${tex(est, 4)} ${upper ? '+' : '-'} ${tex(half, 4)} \approx ${tex(ans, 3)}\).`),
      mistakes: [{ value: upper ? est - half : est + half, message: L('Das ist die andere Grenze.', 'That is the other bound.') }]
    };
  }

  function planning(rng) {
    const rate = rng.pick([2, 3, 4, 5, 6]);
    const rel = rng.pick([0.05, 0.1, 0.2]);
    const needed = Math.pow(Z95 / rel, 2);
    const ans = needed / rate;
    return {
      prompt: L(T`<p>Die Rate liegt ungefähr bei \(\lambda \approx ${tex(rate)}\) pro Minute. Wie viele Minuten musst du beobachten, damit das 95-%-Intervall (Normalapproximation) eine halbe Breite von etwa <strong>±${pct(rel, 0)} des Schätzwerts</strong> hat?</p>`,
        T`<p>The rate is roughly \(\lambda \approx ${tex(rate)}\) per minute. How many minutes must you observe so that the 95% interval (normal approximation) has a half-width of about <strong>±${pct(rel, 0)} of the estimate</strong>?</p>`),
      answer: ans,
      tol: { rel: 0.02, abs: 0.1 },
      unit: L('Minuten', 'minutes'),
      percentHint: false,
      hints: [
        L(T`Relative halbe Breite: \(1{,}96\sqrt{N}/T \,/\, (N/T) = 1{,}96/\sqrt{N}\). Es zählt nur die Anzahl der Ereignisse.`,
          T`Relative half-width: \(1.96\sqrt{N}/T \,/\, (N/T) = 1.96/\sqrt{N}\). Only the number of events matters.`),
        L(T`Löse \(1{,}96/\sqrt{N} = ${tex(rel, 2)}\) nach \(N\) auf und teile durch \(\lambda\).`, T`Solve \(1.96/\sqrt{N} = ${tex(rel, 2)}\) for \(N\) and divide by \(\lambda\).`)
      ],
      solution: L(T`\(N = (1{,}96/${tex(rel, 2)})^2 \approx ${tex(needed, 0)}\) Ereignisse nötig. Bei \(\lambda \approx ${tex(rate)}\) pro Minute dauert das \(${tex(needed, 0)}/${tex(rate)} \approx ${tex(ans, 1)}\) Minuten.`,
        T`\(N = (1.96/${tex(rel, 2)})^2 \approx ${tex(needed, 0)}\) events are needed. At \(\lambda \approx ${tex(rate)}\) per minute that takes \(${tex(needed, 0)}/${tex(rate)} \approx ${tex(ans, 1)}\) minutes.`),
      mistakes: [{ value: needed, message: L('Das ist die Anzahl der nötigen Ereignisse. Gefragt ist die Beobachtungsdauer.', 'That is the number of events needed. The question asks for the observation time.') }]
    };
  }

  function ruleOfThree(rng) {
    const minutes = rng.pick([10, 15, 20, 30, 60]);
    const ans = -Math.log(0.05) / minutes;
    return {
      prompt: L(T`<p>Du beobachtest eine Quote <strong>${minutes} Minuten</strong> lang und bekommst <strong>keinen einzigen Fill</strong>. Welche Fill-Rate \(\lambda\) (pro Minute) kannst du mit 95 % Sicherheit <strong>nach oben</strong> abgrenzen? Gesucht ist die einseitige obere Schranke.</p>`,
        T`<p>You watch a quote for <strong>${minutes} minutes</strong> and get <strong>not a single fill</strong>. Which fill rate \(\lambda\) (per minute) can you bound <strong>from above</strong> with 95% confidence? The one-sided upper bound is wanted.</p>`),
      answer: ans,
      tol: { rel: 0.01, abs: 0.0005 },
      percentHint: false,
      hints: [
        L(T`Die Normalapproximation versagt bei \(N = 0\) (Intervall \([0,0]\)). Rechne exakt.`, T`The normal approximation fails at \(N = 0\) (interval \([0,0]\)). Calculate exactly.`),
        L(T`Gesucht ist das größte \(\lambda\), für das \(P(N(T)=0) = e^{-\lambda T}\) noch mindestens 5 % ist.`, T`You want the largest \(\lambda\) for which \(P(N(T)=0) = e^{-\lambda T}\) is still at least 5%.`)
      ],
      solution: L(T`\(e^{-\lambda T} = 0{,}05 \Rightarrow \lambda = \ln(20)/T = 2{,}996/${minutes} \approx ${tex(ans, 4)}\) pro Minute. Faustregel („Dreierregel“): obere Schranke \(\approx 3/T\).`,
        T`\(e^{-\lambda T} = 0.05 \Rightarrow \lambda = \ln(20)/T = 2.996/${minutes} \approx ${tex(ans, 4)}\) per minute. Rule of thumb (“rule of three”): upper bound \(\approx 3/T\).`)
    };
  }

  function scaling(rng) {
    const minutes = rng.pick([5, 10, 15, 20]);
    const factor = rng.pick([2, 3, 4]);
    const ans = minutes * factor * factor;
    return {
      prompt: L(T`<p>Nach <strong>${minutes} Minuten</strong> Beobachtung hat dein Konfidenzintervall für \(\lambda\) eine bestimmte Breite. Wie viele Minuten musst du insgesamt beobachten, damit die Breite nur noch <strong>1/${factor}</strong> davon beträgt?</p>`,
        T`<p>After <strong>${minutes} minutes</strong> of observation your confidence interval for \(\lambda\) has a certain width. How many minutes must you observe in total so that the width shrinks to <strong>1/${factor}</strong> of that?</p>`),
      answer: ans,
      tol: { rel: 0.01, abs: 0.1 },
      unit: L('Minuten', 'minutes'),
      percentHint: false,
      hints: [L(T`Die Breite ist proportional zu \(1/\sqrt{T}\).`, T`The width is proportional to \(1/\sqrt{T}\).`)],
      solution: L(T`Breite \(\propto 1/\sqrt{T}\): Für den Faktor \(1/${factor}\) braucht man die \(${factor}^2 = ${factor * factor}\)-fache Dauer, also \(${minutes}\cdot ${factor * factor} = ${ans}\) Minuten.`,
        T`Width \(\propto 1/\sqrt{T}\): for the factor \(1/${factor}\) you need \(${factor}^2 = ${factor * factor}\) times the duration, i.e. \(${minutes}\cdot ${factor * factor} = ${ans}\) minutes.`),
      mistakes: [{ value: minutes * factor, message: L('Die Breite schrumpft nur mit der Wurzel der Beobachtungsdauer.', 'The width shrinks only with the square root of the observation time.') }]
    };
  }

  // ---------- Lesson ----------

  SL.registerLesson({
    id: 'poisson-schaetzen',
    module: 'poisson',
    order: 4,
    title: L('Die Rate schätzen', 'Estimating the rate'),
    summary: L('Aus beobachteten Ankünften eine Rate mit ehrlicher Unsicherheit schätzen – und planen, wie lange man dafür beobachten muss.',
      'Estimate a rate from observed arrivals with honest uncertainty – and plan how long you need to observe.'),
    objectives: [
      L(T`Den Schätzer \(\hat\lambda = N(T)/T\), seine Varianz und seinen Standardfehler herleiten.`, T`Derive the estimator \(\hat\lambda = N(T)/T\), its variance and its standard error.`),
      L('Ein 95-%-Intervall berechnen und seine Überdeckung per Simulation prüfen.', 'Compute a 95% interval and check its coverage by simulation.'),
      L('Erkennen, dass die Genauigkeit an der Anzahl der Ereignisse hängt.', 'Recognise that precision depends on the number of events.'),
      L('Grenzen kennen: kleine Zählungen, Überdispersion, Selektionsverzerrung.', 'Know the limits: small counts, overdispersion, selection bias.')
    ],
    reading: [
      { pdf: 'poissonI', note: L('Wiederholung: Erwartungswert und Varianz von N(t)', 'Review: expectation and variance of N(t)') },
      { pdf: 'etheridgeProb', note: L('Abschnitt 6: zentraler Grenzwertsatz, Tschebyschow', 'Section 6: central limit theorem, Chebyshev') },
      { pdf: 'grinstead', note: L('Kapitel 8–9: Gesetz der großen Zahlen, zentraler Grenzwertsatz', 'Chapters 8–9: law of large numbers, central limit theorem') }
    ],

    predict: {
      prompt: L(T`<p>Du beobachtest ein Orderbuch <strong>10 Minuten</strong> lang und zählst <strong>25 Marktorders</strong>. Deine Schätzung ist \(\hat\lambda = 2{,}5\) pro Minute.</p><p>Wie groß ist ungefähr die <strong>halbe Breite</strong> eines 95-%-Konfidenzintervalls für \(\lambda\)?</p>`,
        T`<p>You watch an order book for <strong>10 minutes</strong> and count <strong>25 market orders</strong>. Your estimate is \(\hat\lambda = 2.5\) per minute.</p><p>Roughly how large is the <strong>half-width</strong> of a 95% confidence interval for \(\lambda\)?</p>`),
      kind: 'choice',
      options: [
        { value: '0.1', label: L('± 0,1 pro Minute', '± 0.1 per minute') },
        { value: '0.3', label: L('± 0,3 pro Minute', '± 0.3 per minute') },
        { value: '1', label: L('± 1 pro Minute', '± 1 per minute') },
        { value: '2.5', label: L('± 2,5 pro Minute', '± 2.5 per minute') }
      ],
      describe: (v) => L('± ' + v.replace('.', ',') + ' pro Minute', '± ' + v + ' per minute'),
      feedback(v) {
        const head = L(T`<p>Richtig ist etwa <strong>± 1 pro Minute</strong>: \(1{,}96\cdot\sqrt{25}/10 \approx 0{,}98\). Das Intervall reicht also ungefähr von 1,5 bis 3,5 – relativ ±40 %.</p>`,
          T`<p>The answer is about <strong>± 1 per minute</strong>: \(1.96\cdot\sqrt{25}/10 \approx 0.98\). So the interval runs roughly from 1.5 to 3.5 – ±40% in relative terms.</p>`);
        const texts = {
          0.1: L('<p>Deine Schätzung war viel zu optimistisch. 25 Ereignisse klingen nach Daten, tragen aber nur eine relative Genauigkeit von etwa 1,96/√25 ≈ 39 %. Für ±4 % (also ±0,1) bräuchtest du rund 2400 Ereignisse.</p>',
            '<p>Your estimate was far too optimistic. 25 events sound like data, but they carry a relative precision of only about 1.96/√25 ≈ 39%. For ±4% (i.e. ±0.1) you would need around 2400 events.</p>'),
          0.3: L('<p>Zu optimistisch. Die relative Genauigkeit hängt nur an der Anzahl der Ereignisse: 1,96/√25 ≈ 39 %. Für ±0,3 (±12 %) bräuchtest du gut 260 Ereignisse, also über eine Stunde Beobachtung.</p>',
            '<p>Too optimistic. The relative precision depends only on the number of events: 1.96/√25 ≈ 39%. For ±0.3 (±12%) you would need a good 260 events – more than an hour of observation.</p>'),
          1: L('<p>Gut eingeschätzt. Merke dir die Faustregel: relative halbe Breite ≈ 2/√N.</p>',
            '<p>Well judged. Remember the rule of thumb: relative half-width ≈ 2/√N.</p>'),
          2.5: L('<p>Zu pessimistisch – das Intervall würde dann bis 0 reichen. Mit 25 Ereignissen ist die Rate immerhin auf etwa ±40 % bestimmt.</p>',
            '<p>Too pessimistic – the interval would then reach down to 0. With 25 events the rate is at least pinned down to about ±40%.</p>')
        };
        return head + texts[v];
      }
    },

    experiment: {
      intro: L('<p>Hier kennst du die wahre Rate – in der Praxis nie. Jedes Experiment simuliert eine Beobachtung der Länge T, schätzt λ und bildet ein Intervall. Wie oft überdeckt das Intervall die Wahrheit? Probiere besonders kurze Fenster mit kleiner Rate.</p>',
        '<p>Here you know the true rate – in practice you never do. Each experiment simulates an observation of length T, estimates λ and forms an interval. How often does the interval cover the truth? Try especially short windows with a small rate.</p>'),
      render(el, ctx) {
        let rate = 2.5;
        let horizon = 10;
        let level = 0.95;
        let method = 'normal';
        let runs = [];

        const reset = () => {
          runs = [];
          draw();
        };
        const rateS = SL.ui.slider({ label: L(T`Wahre Rate \(\lambda\) pro Minute`, T`True rate \(\lambda\) per minute`), min: 0.5, max: 10, step: 0.5, value: rate, format: (v) => num(v, 1), onInput: (v) => { rate = v; reset(); } });
        const horS = SL.ui.slider({ label: L(T`Beobachtungsdauer \(T\)`, T`Observation time \(T\)`), min: 1, max: 60, step: 1, value: horizon, format: (v) => v + ' min', onInput: (v) => { horizon = v; reset(); } });
        const levelS = SL.ui.segmented({
          label: L('Konfidenzniveau', 'Confidence level'),
          value: level,
          options: [{ value: 0.9, label: L('90 %', '90%') }, { value: 0.95, label: L('95 %', '95%') }, { value: 0.99, label: L('99 %', '99%') }],
          onChange: (v) => { level = v; reset(); }
        });
        const methodS = SL.ui.segmented({
          label: L('Intervall', 'Interval'),
          value: method,
          options: [{ value: 'normal', label: L('Normalapproximation', 'Normal approximation') }, { value: 'exact', label: L('Exakt (Garwood)', 'Exact (Garwood)') }],
          onChange: (v) => { method = v; reset(); }
        });

        const forestBox = h('div', { class: 'chart-wrap' });
        const tableBox = h('div', { class: 'table-scroll' });
        const note = h('div');
        const widthBox = h('div', { class: 'chart-wrap' });

        function run(n) {
          const rng = SL.random.createRng();
          for (let i = 0; i < n; i += 1) {
            const count = rng.poisson(rate * horizon);
            const ci = S.poissonRateCI(count, horizon, level, method);
            runs.push({ est: count / horizon, lo: ci.lo, hi: ci.hi, hit: ci.lo <= rate && rate <= ci.hi });
          }
          ctx.markRun();
          draw();
        }

        el.appendChild(h('div', { class: 'controls' }, rateS.el, horS.el));
        el.appendChild(h('div', { class: 'controls' }, levelS.el, methodS.el));
        el.appendChild(h('div', { class: 'actions' },
          SL.ui.button(L('+ 50 Experimente', '+ 50 experiments'), () => run(50), 'btn-primary'),
          SL.ui.button(L('+ 1000 Experimente', '+ 1000 experiments'), () => run(1000)),
          SL.ui.button(L('Zurücksetzen', 'Reset'), reset, 'btn-ghost')));
        el.appendChild(h('div', { class: 'chart-title' }, L('Die letzten 40 Intervalle', 'The last 40 intervals')));
        el.appendChild(forestBox);
        el.appendChild(SL.ui.legend([
          { cls: 'c-ok', label: L('überdeckt λ', 'covers λ') },
          { cls: 'c-bad', label: L('verfehlt λ', 'misses λ') },
          { cls: 'c-theory', label: L('wahre Rate λ', 'true rate λ') }
        ]));
        el.appendChild(tableBox);
        el.appendChild(note);
        el.appendChild(h('div', { class: 'chart-title' }, L('Halbe Breite des Intervalls in Abhängigkeit von der Beobachtungsdauer', 'Half-width of the interval versus observation time')));
        el.appendChild(widthBox);

        function draw() {
          const z = S.normalQuantile(1 - (1 - level) / 2);
          const sdT = Math.sqrt(rate / horizon);
          const lo = Math.max(0, rate - 4.5 * sdT);
          const hi = rate + 4.5 * sdT;
          const shown = runs.slice(-40);
          clear(forestBox);
          const chart = SL.Chart(forestBox, { x: [lo, hi], y: [0, 41], height: 300, xLabel: L('λ pro Minute', 'λ per minute'), yAxis: false, grid: false });
          chart.segments(shown.map((r, i) => ({ x1: r.lo, x2: r.hi, y: i + 1, cls: r.hit ? 'c-ok' : 'c-bad' })));
          chart.dots(shown.map((r, i) => [r.est, i + 1]), { cls: 'c-muted', r: 2.2 });
          chart.vline(rate, { cls: 'c-theory' });

          clear(tableBox);
          const n = runs.length;
          const hits = runs.filter((r) => r.hit).length;
          const meanWidth = n ? S.mean(runs.map((r) => r.hi - r.lo)) : NaN;
          tableBox.appendChild(SL.ui.statTable(['', 'Simulation', L('Soll / Theorie', 'Target / theory')], [
            [L('Experimente', 'Experiments'), String(n), '–'],
            [L('Überdeckungsrate', 'Coverage rate'), n ? pct(hits / n, 1) : '–', pct(level, 0)],
            [L('Mittlere Breite (pro min)', 'Mean width (per min)'), num(meanWidth, 3), '≈ ' + num(2 * z * sdT, 3)],
            [L('Mittelwert von λ̂', 'Mean of λ̂'), n ? num(S.mean(runs.map((r) => r.est)), 3) : '–', num(rate, 3)],
            [L('Erwartete Anzahl Ereignisse λT', 'Expected number of events λT'), '–', num(rate * horizon, 1)]
          ]));

          clear(note);
          if (rate * horizon < 10) {
            note.appendChild(SL.ui.callout('warn', L('Erwartet werden nur ' + num(rate * horizon, 1) + ' Ereignisse. Bei so kleinen Zählungen wird die Normalapproximation unzuverlässig – vergleiche die Überdeckung mit dem exakten Intervall.',
              'Only ' + num(rate * horizon, 1) + ' events are expected. With counts this small the normal approximation becomes unreliable – compare the coverage with the exact interval.')));
          }

          clear(widthBox);
          const curve = [];
          for (let t = 1; t <= 60; t += 0.5) curve.push([t, z * Math.sqrt(rate / t)]);
          const wc = SL.Chart(widthBox, { x: [0, 60], y: [0, z * Math.sqrt(rate) * 1.05], height: 200, xLabel: L('Beobachtungsdauer T in Minuten', 'Observation time T in minutes'), yLabel: L('halbe Breite', 'half-width') })
            .line(curve, { cls: 'c-emp' })
            .dots([[horizon, z * Math.sqrt(rate / horizon)]], { cls: 'c-theory', r: 5 });
          wc.text(horizon + 1.2, z * Math.sqrt(rate / horizon) + 0.04 * z * Math.sqrt(rate), L('aktuelles T', 'current T'));
        }
        draw();
      }
    },

    explain: {
      selfPrompt: L('<p>Erkläre, wovon die Genauigkeit einer geschätzten Rate abhängt. Warum genügen 10 Minuten bei einem lebhaften Markt, während man bei einem ruhigen Markt viel länger beobachten muss? Und was hilft mehr Beobachtungszeit nicht?</p>',
        '<p>Explain what the precision of an estimated rate depends on. Why are 10 minutes enough in a busy market, while in a quiet market you have to observe much longer? And what can more observation time not fix?</p>'),
      html: L(T`
<h3>Der Schätzer</h3>
<p>Wer \(N(T)\) Ankünfte in der Zeit \(T\) zählt, schätzt</p>
\[\hat\lambda = \frac{N(T)}{T}, \qquad E[\hat\lambda] = \lambda, \qquad \operatorname{Var}(\hat\lambda) = \frac{\lambda T}{T^2} = \frac{\lambda}{T}.\]
<p>Der Schätzer ist erwartungstreu, und er ist auch der Maximum-Likelihood-Schätzer: Für beobachtete Zeitpunkte ist die Likelihood \(\lambda^{n} e^{-\lambda T}\), maximal bei \(\lambda = n/T\). Die genauen Zeitpunkte liefern also keine zusätzliche Information über \(\lambda\) – die Anzahl genügt (wenn das Modell stimmt).</p>

<h3>Das Intervall</h3>
<p>Für genügend viele Ereignisse ist \(\hat\lambda\) näherungsweise normalverteilt (zentraler Grenzwertsatz). Mit dem geschätzten Standardfehler \(\sqrt{\hat\lambda/T} = \sqrt{N}/T\) erhält man</p>
\[\hat\lambda \pm z\,\frac{\sqrt{N}}{T}, \qquad z = 1{,}96 \text{ für } 95\,\%.\]
<p>Die <strong>relative</strong> halbe Breite ist \(z/\sqrt{N}\): Sie hängt nur an der Anzahl der Ereignisse. Für ±10 % bei 95 % braucht man \((1{,}96/0{,}1)^2 \approx 384\) Ereignisse – egal, wie lange das dauert. Weil die Breite mit \(1/\sqrt{T}\) schrumpft, kostet jede Halbierung die vierfache Beobachtungszeit.</p>

<div class="definition">
  <div class="box-title">Kleine Zählungen: exaktes Intervall</div>
  <p>Bei wenigen Ereignissen unterschreitet die Normalapproximation ihr Niveau; bei \(N=0\) liefert sie sogar \([0, 0]\). Das exakte (Garwood-)Intervall nutzt den Zusammenhang zwischen Poisson- und Gammaverteilung:</p>
  \[\Big[\tfrac{1}{2T}\chi^2_{2N;\,\alpha/2},\; \tfrac{1}{2T}\chi^2_{2N+2;\,1-\alpha/2}\Big].\]
  <p>Für \(N = 0\) ist die einseitige 95-%-Obergrenze \(\ln(20)/T \approx 3/T\) – die „Dreierregel“.</p>
</div>

<h3>Was ein Intervall nicht leistet</h3>
<p>Das Intervall gilt <em>innerhalb</em> des Modells. Es setzt eine konstante Rate und unabhängige Ankünfte voraus:</p>
<ul>
  <li><strong>Gebündelte Ankünfte</strong> (Überdispersion) machen die echte Unsicherheit größer – das Poisson-Intervall ist dann zu schmal.</li>
  <li><strong>Selektionsverzerrung</strong> verschwindet nicht durch mehr Daten: Wer nur in der lebhaften Eröffnungsphase zählt, schätzt präzise die falsche Rate.</li>
  <li><strong>Abhängigkeit</strong> verringert die effektive Anzahl unabhängiger Beobachtungen; sie muss modelliert werden.</li>
</ul>

<div class="pitfall">
  <div class="box-title">Typische Fehler</div>
  <ul>
    <li>Standardfehler \(\sqrt{\hat\lambda}\) statt \(\sqrt{\hat\lambda/T}\) – die Beobachtungsdauer gehört unter die Wurzel.</li>
    <li>Ein 95-%-Intervall als „λ liegt mit 95 % darin“ lesen. Zufällig ist das Intervall, nicht λ: 95 % solcher Intervalle überdecken die Wahrheit.</li>
    <li>Zeiteinheiten von Zählung und Rate nicht angleichen.</li>
  </ul>
</div>
<div class="bridge">
  <div class="box-title">Brücke zum Market Making</div>
  <p>Fill-Raten und die Parameter \(A, \kappa\) der Fill-Intensität werden aus Daten geschätzt. Ihre Unsicherheit wandert direkt in die optimalen Quotes. Ehrliche Unsicherheitsangaben – und der Blick auf Überdispersion und Selektion – sind deshalb Teil jeder Backtest-Kalibrierung.</p>
</div>`, T`
<h3>The estimator</h3>
<p>If you count \(N(T)\) arrivals in time \(T\), you estimate</p>
\[\hat\lambda = \frac{N(T)}{T}, \qquad E[\hat\lambda] = \lambda, \qquad \operatorname{Var}(\hat\lambda) = \frac{\lambda T}{T^2} = \frac{\lambda}{T}.\]
<p>The estimator is unbiased, and it is also the maximum likelihood estimator: for observed arrival times the likelihood is \(\lambda^{n} e^{-\lambda T}\), maximal at \(\lambda = n/T\). So the exact times carry no additional information about \(\lambda\) – the count is enough (if the model is right).</p>

<h3>The interval</h3>
<p>With enough events, \(\hat\lambda\) is approximately normal (central limit theorem). With the estimated standard error \(\sqrt{\hat\lambda/T} = \sqrt{N}/T\) you get</p>
\[\hat\lambda \pm z\,\frac{\sqrt{N}}{T}, \qquad z = 1.96 \text{ for } 95\%.\]
<p>The <strong>relative</strong> half-width is \(z/\sqrt{N}\): it depends only on the number of events. For ±10% at 95% you need \((1.96/0.1)^2 \approx 384\) events – however long that takes. Because the width shrinks like \(1/\sqrt{T}\), every halving costs four times the observation time.</p>

<div class="definition">
  <div class="box-title">Small counts: the exact interval</div>
  <p>With few events the normal approximation falls short of its nominal level; at \(N=0\) it even yields \([0, 0]\). The exact (Garwood) interval uses the link between the Poisson and gamma distributions:</p>
  \[\Big[\tfrac{1}{2T}\chi^2_{2N;\,\alpha/2},\; \tfrac{1}{2T}\chi^2_{2N+2;\,1-\alpha/2}\Big].\]
  <p>For \(N = 0\) the one-sided 95% upper bound is \(\ln(20)/T \approx 3/T\) – the “rule of three”.</p>
</div>

<h3>What an interval does not do</h3>
<p>The interval holds <em>within</em> the model. It assumes a constant rate and independent arrivals:</p>
<ul>
  <li><strong>Clustered arrivals</strong> (overdispersion) make the real uncertainty larger – the Poisson interval is then too narrow.</li>
  <li><strong>Selection bias</strong> does not disappear with more data: if you count only during the busy opening phase, you estimate the wrong rate precisely.</li>
  <li><strong>Dependence</strong> reduces the effective number of independent observations; it must be modelled.</li>
</ul>

<div class="pitfall">
  <div class="box-title">Common mistakes</div>
  <ul>
    <li>Standard error \(\sqrt{\hat\lambda}\) instead of \(\sqrt{\hat\lambda/T}\) – the observation time belongs under the root.</li>
    <li>Reading a 95% interval as “λ lies in it with 95% probability”. The interval is random, not λ: 95% of such intervals cover the truth.</li>
    <li>Not matching the time units of the count and the rate.</li>
  </ul>
</div>
<div class="bridge">
  <div class="box-title">Bridge to market making</div>
  <p>Fill rates and the parameters \(A, \kappa\) of the fill intensity are estimated from data. Their uncertainty feeds straight into the optimal quotes. Honest statements of uncertainty – and an eye on overdispersion and selection – are therefore part of every backtest calibration.</p>
</div>`)
    },

    calculate: {
      required: 3,
      generators: [estimate, standardError, intervalBound, planning, ruleOfThree, scaling]
    },

    apply: {
      build(rng) {
        const trueRate = Math.round(rng.between(1.5, 4.5) * 10) / 10;
        const minutes = 15;
        const times = SL.random.poissonArrivals(rng, trueRate, minutes);
        const n = times.length;
        const est = n / minutes;
        const half = Z95 * Math.sqrt(n) / minutes;
        const target = 0.2;
        const planT = Z95 * Z95 * est / (target * target);
        const secs = times.map((t) => (t * 60).toFixed(1));
        const csv = secs.join(', ');
        return {
          intro: L(T`<p><strong>Szenario.</strong> Du sollst die Rate der Marktorders in einem neuen Markt schätzen. Du hast <strong>${minutes} Minuten</strong> lang beobachtet; unten stehen die Ankunftszeitpunkte in Sekunden seit Beobachtungsbeginn. Werte sie aus – am besten selbst in Python.</p>`,
            T`<p><strong>Scenario.</strong> You are to estimate the rate of market orders in a new market. You observed for <strong>${minutes} minutes</strong>; below are the arrival times in seconds since the start of observation. Analyse them – ideally yourself in Python.</p>`),
          render(el) {
            SL.timeline(el, [{ times, label: 'Orders', cls: 'c-emp' }], minutes, { xLabel: L('Zeit in Minuten', 'Time in minutes') });
            el.appendChild(h('div', { class: 'code-head' }, h('span', { class: 'muted small' }, L('Ankunftszeiten in Sekunden', 'Arrival times in seconds')), SL.ui.copyButton(csv, L('Daten kopieren', 'Copy data'))));
            el.appendChild(h('div', { class: 'data-block' }, csv));
            const reveal = h('div');
            el.appendChild(h('div', { class: 'actions' }, SL.ui.button(L('Wahre Rate aufdecken (erst nach den Aufgaben)', 'Reveal the true rate (only after the tasks)'), (e) => {
              const covered = est - half <= trueRate && trueRate <= est + half;
              reveal.appendChild(SL.ui.callout(covered ? 'ok' : 'warn', L('Die simulierte wahre Rate war <strong>λ = ' + num(trueRate, 1) + ' pro Minute</strong>. Dein 95-%-Intervall [' + num(est - half, 2) + '; ' + num(est + half, 2) + '] hat sie ' + (covered ? 'überdeckt.' : '<strong>nicht</strong> überdeckt – das passiert in etwa 5 % der Fälle.'),
                'The simulated true rate was <strong>λ = ' + num(trueRate, 1) + ' per minute</strong>. Your 95% interval [' + num(est - half, 2) + '; ' + num(est + half, 2) + '] ' + (covered ? 'covered it.' : 'did <strong>not</strong> cover it – that happens in about 5% of cases.'))));
              e.target.remove();
            }, 'btn-ghost')));
            el.appendChild(reveal);
          },
          tasks: [
            {
              prompt: L(T`<p>Schätze die Rate \(\hat\lambda\) pro Minute.</p>`, T`<p>Estimate the rate \(\hat\lambda\) per minute.</p>`),
              answer: est,
              tol: { rel: 0.004, abs: 0.002 },
              percentHint: false,
              unit: L('pro Minute', 'per minute'),
              hints: [L('Zähle die Ankünfte (in Python: len(...)) und teile durch die Beobachtungsdauer in Minuten.', 'Count the arrivals (in Python: len(...)) and divide by the observation time in minutes.')],
              solution: L(T`\(N = ${n}\), \(\hat\lambda = ${n}/${minutes} \approx ${tex(est, 4)}\) pro Minute.`, T`\(N = ${n}\), \(\hat\lambda = ${n}/${minutes} \approx ${tex(est, 4)}\) per minute.`),
              mistakes: [{ value: n / (minutes * 60), message: L('Das ist die Rate pro Sekunde.', 'That is the rate per second.') }]
            },
            {
              prompt: L('<p>Berechne die <strong>untere Grenze</strong> des 95-%-Intervalls (Normalapproximation).</p>', '<p>Compute the <strong>lower bound</strong> of the 95% interval (normal approximation).</p>'),
              answer: est - half,
              tol: { rel: 0.005, abs: 0.005 },
              percentHint: false,
              hints: [L(T`\(\hat\lambda - 1{,}96\sqrt{N}/T\).`, T`\(\hat\lambda - 1.96\sqrt{N}/T\).`)],
              solution: L(T`\(${tex(est, 4)} - 1{,}96\cdot\sqrt{${n}}/${minutes} = ${tex(est, 4)} - ${tex(half, 4)} \approx ${tex(est - half, 3)}\).`,
                T`\(${tex(est, 4)} - 1.96\cdot\sqrt{${n}}/${minutes} = ${tex(est, 4)} - ${tex(half, 4)} \approx ${tex(est - half, 3)}\).`)
            },
            {
              prompt: L('<p>Berechne die <strong>obere Grenze</strong> des 95-%-Intervalls.</p>', '<p>Compute the <strong>upper bound</strong> of the 95% interval.</p>'),
              answer: est + half,
              tol: { rel: 0.005, abs: 0.005 },
              percentHint: false,
              hints: [L(T`\(\hat\lambda + 1{,}96\sqrt{N}/T\).`, T`\(\hat\lambda + 1.96\sqrt{N}/T\).`)],
              solution: T`\(${tex(est, 4)} + ${tex(half, 4)} \approx ${tex(est + half, 3)}\).`
            },
            {
              prompt: L(T`<p>Wie viele Minuten müsstest du insgesamt beobachten, damit die halbe Breite des 95-%-Intervalls bei dieser Rate höchstens <strong>${num(target)} pro Minute</strong> beträgt? Setze \(\hat\lambda\) für \(\lambda\) ein.</p>`,
                T`<p>How many minutes would you need to observe in total so that, at this rate, the half-width of the 95% interval is at most <strong>${num(target)} per minute</strong>? Use \(\hat\lambda\) for \(\lambda\).</p>`),
              answer: planT,
              tol: { rel: 0.02, abs: 0.5 },
              unit: L('Minuten', 'minutes'),
              percentHint: false,
              hints: [L(T`Löse \(1{,}96\sqrt{\hat\lambda/T} = ${tex(target)}\) nach \(T\) auf.`, T`Solve \(1.96\sqrt{\hat\lambda/T} = ${tex(target)}\) for \(T\).`)],
              solution: L(T`\(T = 1{,}96^2\,\hat\lambda/${tex(target)}^2 = 3{,}8415\cdot ${tex(est, 4)}/${tex(target * target, 2)} \approx ${tex(planT, 1)}\) Minuten.`,
                T`\(T = 1.96^2\,\hat\lambda/${tex(target)}^2 = 3.8415\cdot ${tex(est, 4)}/${tex(target * target, 2)} \approx ${tex(planT, 1)}\) minutes.`)
            }
          ]
        };
      },
      lab: {
        title: L('Überdeckung prüfen und Bootstrap', 'Checking coverage, and the bootstrap'),
        text: L('<p>Prüfe per Simulation, wie oft das Normalintervall die wahre Rate überdeckt – auch bei sehr kurzen Fenstern. Vergleiche anschließend mit einem Bootstrap-Intervall aus Wartezeiten.</p>',
          '<p>Check by simulation how often the normal interval covers the true rate – including for very short windows. Then compare with a bootstrap interval from waiting times.</p>'),
        code: L([
          'import numpy as np',
          '',
          'rng = np.random.default_rng(11)',
          'lam, z, reps = 2.5, 1.96, 100_000',
          '',
          'for T in [0.5, 1, 2, 5, 10, 30]:',
          '    N = rng.poisson(lam * T, reps)',
          '    est, half = N / T, z * np.sqrt(N) / T',
          '    covered = (est - half <= lam) & (lam <= est + half)',
          '    print(f"T = {T:>4} min, erwartete Anzahl {lam * T:5.1f}: Überdeckung {covered.mean():.3f}")',
          '',
          '# Bootstrap aus 25 beobachteten Wartezeiten',
          'gaps = rng.exponential(1 / lam, 25)',
          'boot = [1 / rng.choice(gaps, gaps.size).mean() for _ in range(5000)]',
          'print("Schätzung 1/mittlere Wartezeit:", 1 / gaps.mean())',
          'print("Bootstrap-95%-Intervall:", np.percentile(boot, [2.5, 97.5]))'
        ].join('\n'), [
          'import numpy as np',
          '',
          'rng = np.random.default_rng(11)',
          'lam, z, reps = 2.5, 1.96, 100_000',
          '',
          'for T in [0.5, 1, 2, 5, 10, 30]:',
          '    N = rng.poisson(lam * T, reps)',
          '    est, half = N / T, z * np.sqrt(N) / T',
          '    covered = (est - half <= lam) & (lam <= est + half)',
          '    print(f"T = {T:>4} min, expected count {lam * T:5.1f}: coverage {covered.mean():.3f}")',
          '',
          '# Bootstrap from 25 observed waiting times',
          'gaps = rng.exponential(1 / lam, 25)',
          'boot = [1 / rng.choice(gaps, gaps.size).mean() for _ in range(5000)]',
          'print("Estimate 1/mean waiting time:", 1 / gaps.mean())',
          'print("Bootstrap 95% interval:", np.percentile(boot, [2.5, 97.5]))'
        ].join('\n'))
      },
      reflection: {
        random: L('Anzahl und Zeitpunkte der Orders im Beobachtungsfenster – und damit der Schätzwert λ̂ und das Intervall selbst.',
          'The number and timing of the orders in the observation window – and so the estimate λ̂ and the interval itself.'),
        info: L('Nur die 15 Minuten Daten. Die wahre Rate ist unbekannt; das Intervall beschreibt die Unsicherheit unter der Annahme, dass das Modell stimmt.',
          'Only the 15 minutes of data. The true rate is unknown; the interval describes the uncertainty assuming the model is right.'),
        assumptions: L('Konstante Rate im Fenster, unabhängige Ankünfte, genügend Ereignisse für die Normalapproximation – und ein Beobachtungsfenster, das für die Zeit repräsentativ ist, in der du die Rate verwenden willst.',
          'A constant rate in the window, independent arrivals, enough events for the normal approximation – and an observation window that is representative of the time in which you want to use the rate.'),
        falsify: L('Zählungen in Teilfenstern schwanken stärker, als Poisson erlaubt (dann ist das Intervall zu schmal), die Rate ändert sich über den Tag, oder Schätzungen aus anderen Tagen liegen deutlich häufiger als in 5 % der Fälle außerhalb des Intervalls.',
          'Counts in sub-windows vary more than Poisson allows (then the interval is too narrow), the rate changes over the day, or estimates from other days fall outside the interval much more often than in 5% of cases.')
      }
    }
  });
})(window.SL = window.SL || {});
