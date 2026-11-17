/* Stochastische Prozesse, Level 3: Poisson – Mischen, Schätzen, Prüfen. Five card lessons and the level's practice tasks. */
(function (SL) {
  'use strict';

  const T = String.raw;
  const L = SL.L;
  const W = SL.widgets;
  const S = SL.stats;
  const R = SL.random;
  const { h, clear } = SL.ui;
  const { tex, num, pct } = SL.fmt;
  const AREA = 'prozesse';

  // Counts are exact integers.
  const COUNT = { abs: 0.01, rel: 0 };
  // The 95 % quantile used throughout Wahrscheinlichkeit 8.
  const Z = 1.96;

  // Diagnosed mistakes that coincide with the answer are dropped; near misses stay, the checker tells them apart.
  function distinct(answer, mistakes) {
    return mistakes.filter((m) => Number.isFinite(m.value) && Math.abs(m.value - answer) > 1e-9);
  }

  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  const before = (times, t) => times.filter((x) => x < t);

  // ---------- Shared drawing helpers ----------

  // A chart container that is already attached, because SL.Chart measures its width.
  function chartBox(el) {
    const box = h('div', { class: 'chart-wrap' });
    el.appendChild(box);
    return box;
  }

  const TIME_AXIS = L('Zeit in Minuten', 'Time in minutes');

  // Arrival streams as rows of tick marks on a shared time axis.
  // rows: [{ label, times, cls }] or [{ label, parts: [{ times, cls }] }] for a row in several colours.
  function drawStreams(box, rows, horizon, opts) {
    clear(box);
    const chart = SL.timeline(box, rows.map((r) => ({ times: r.times || [], cls: r.cls || 'c-emp', label: r.label })), horizon,
      Object.assign({ xLabel: TIME_AXIS }, opts));
    rows.forEach((r, i) => {
      const base = rows.length - i - 1;
      (r.parts || []).forEach((p) => chart.marks(p.times, { cls: p.cls, lo: base + 0.18, hi: base + 0.82 }));
    });
    return chart;
  }

  // Counts per window as bars over time, with the mean as a dashed line.
  function drawCountsOverTime(box, counts, width, opts) {
    clear(box);
    const o = opts || {};
    const mean = S.mean(counts);
    const top = Math.max(4, ...counts) * 1.12;
    const chart = SL.Chart(box, { x: [0, counts.length * width * (o.scale || 1)], y: [0, top], height: o.height || 170, xLabel: o.xLabel || TIME_AXIS, yLabel: L('Anzahl', 'Count') })
      .bars(counts.map((c, i) => ({ x: (i + 0.5) * width * (o.scale || 1), y: c })), { cls: o.cls || 'c-emp', width: width * (o.scale || 1) * 0.85 })
      .hline(mean, { cls: 'c-theory', label: L('Mittelwert', 'mean') });
    return chart;
  }

  const BUYS = L('Käufe', 'Buys');
  const SELLS = L('Verkäufe', 'Sells');
  const MERGED = L('zusammen', 'merged');
  const PER_MIN = L('pro Minute', 'per minute');

  // =====================================================================
  // Lesson 1: Merging streams
  // =====================================================================

  const LB = 2;
  const LS = 3;
  const L1_TOTAL = LB + LS;
  const L1_GAP = 60 / L1_TOTAL;
  const L1_NONE = Math.exp(-L1_TOTAL * 0.5);
  const L1_BUY = LB / L1_TOTAL;
  const L1_SELL = LS / L1_TOTAL;
  const L1_TWO_SELLS = L1_SELL * L1_SELL;
  const L1_NH_A = Math.exp(-(1 + 2 + 3) / 3);
  const L1_NH_B = 0.5 / (1.5 + 0.5);

  // Ten fixed minutes of buys and sells for the opening question.
  function twoStreams(el) {
    const rng = R.createRng(2024);
    const buys = R.poissonArrivals(rng, LB, 10);
    const sells = R.poissonArrivals(rng, LS, 10);
    drawStreams(chartBox(el), [
      { label: BUYS, times: buys, cls: 'c-emp' },
      { label: SELLS, times: sells, cls: 'c-alt' }
    ], 10);
  }

  // Two independent Poisson streams with adjustable rates, the merged stream in both colours,
  // and the gaps of the merged stream against the exponential density with the total rate.
  function mergeSim(el, api) {
    const RUN = 100;
    const TARGET = 3;
    let lb = LB;
    let ls = LS;
    let runs = 0;
    let data = null;
    const reset = () => { data = null; draw(); };
    const sB = SL.ui.slider({ label: L('Kauforders pro Minute', 'Buy orders per minute'), min: 0.5, max: 6, step: 0.5, value: lb, format: (v) => num(v, 1), onInput: (v) => { lb = v; reset(); } });
    const sS = SL.ui.slider({ label: L('Verkaufsorders pro Minute', 'Sell orders per minute'), min: 0.5, max: 6, step: 0.5, value: ls, format: (v) => num(v, 1), onInput: (v) => { ls = v; reset(); } });
    const lineBox = h('div', { class: 'chart-wrap' });
    const histBox = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const goal = h('p', { class: 'sim-goal' });
    el.append(h('div', { class: 'controls' }, sB.el, sS.el),
      h('div', { class: 'sim-buttons' }, SL.ui.button(L('100 Minuten simulieren', 'Simulate 100 minutes'), run, 'btn-primary')),
      h('div', { class: 'chart-title' }, L('Die ersten 10 Minuten', 'The first 10 minutes')), lineBox,
      h('div', { class: 'chart-title' }, L('Abstände im zusammengeführten Strom', 'Gaps in the merged stream')), histBox,
      SL.ui.legend([{ cls: 'c-alt2', label: L('simulierte Abstände', 'simulated gaps') }, { cls: 'c-theory', label: L('Exponentialdichte mit der Gesamtrate', 'Exponential density with the total rate') }]),
      stats, goal);

    function run() {
      const buys = R.poissonArrivals(api.rng, lb, RUN);
      const sells = R.poissonArrivals(api.rng, ls, RUN);
      const all = buys.concat(sells).sort((a, b) => a - b);
      if (!data) data = { gaps: [], count: 0, minutes: 0 };
      S.gaps(all).forEach((g) => data.gaps.push(g * 60));
      data.count += all.length;
      data.minutes += RUN;
      data.buys = before(buys, 10);
      data.sells = before(sells, 10);
      runs += 1;
      draw();
      if (runs >= TARGET) api.done();
    }

    function draw() {
      const total = lb + ls;
      drawStreams(lineBox, [
        { label: BUYS, times: data ? data.buys : [], cls: 'c-emp' },
        { label: SELLS, times: data ? data.sells : [], cls: 'c-alt' },
        { label: MERGED, parts: data ? [{ times: data.buys, cls: 'c-emp' }, { times: data.sells, cls: 'c-alt' }] : [] }
      ], 10);
      clear(histBox);
      const perSec = total / 60;
      const hi = 4 / perSec;
      const gaps = data ? data.gaps : [];
      const hist = S.histogram(gaps, 0, hi, 24);
      const dens = hist.counts.map((c) => (gaps.length ? c / (gaps.length * hist.width) : 0));
      const curve = range(0, 100).map((i) => [hi * i / 100, perSec * Math.exp(-perSec * hi * i / 100)]);
      SL.Chart(histBox, { x: [0, hi], y: [0, Math.max(perSec, ...dens) * 1.12], height: 180, xLabel: L('Abstand in Sekunden', 'Gap in seconds'), yAxis: false, grid: false })
        .hist(hist.edges, dens, { cls: 'c-alt2' })
        .line(curve, { cls: 'c-theory' });
      stats.textContent = data
        ? L(data.minutes + ' Minuten; ' + data.count + ' Orders; zusammen ' + num(data.count / data.minutes, 2) + ' pro Minute (' + num(lb, 1) + ' + ' + num(ls, 1) + ' = ' + num(total, 1) + '); mittlerer Abstand ' + num(S.mean(data.gaps), 1) + ' s (60/' + num(total, 1) + ' = ' + num(60 / total, 1) + ' s)',
          data.minutes + ' minutes; ' + data.count + ' orders; merged ' + num(data.count / data.minutes, 2) + ' per minute (' + num(lb, 1) + ' + ' + num(ls, 1) + ' = ' + num(total, 1) + '); mean gap ' + num(S.mean(data.gaps), 1) + ' s (60/' + num(total, 1) + ' = ' + num(60 / total, 1) + ' s)')
        : L('Noch nicht simuliert.', 'Not simulated yet.');
      goal.textContent = runs < TARGET
        ? L('Noch ' + (TARGET - runs) + (TARGET - runs === 1 ? ' Lauf' : ' Läufe') + ' bis zum Ziel.', (TARGET - runs) + (TARGET - runs === 1 ? ' more run' : ' more runs') + ' to reach the goal.')
        : L('Ziel erreicht.', 'Goal reached.');
    }
    draw();
  }

  // Many races between the waiting time for the next buy (rate 2) and the next sell (rate 3).
  function raceSim(el, api) {
    W.repeatTrials(el, api, {
      target: 500,
      theory: L1_BUY,
      label: L('Kauf zuerst', 'buy first'),
      missLabel: L('Verkauf zuerst', 'sell first'),
      trial(rng) {
        const tb = rng.exponential(LB) * 60;
        const ts = rng.exponential(LS) * 60;
        return {
          hit: tb < ts,
          view: h('span', { class: 'small' }, L('Kauf nach ' + num(tb, 0) + ' s, Verkauf nach ' + num(ts, 0) + ' s', 'buy after ' + num(tb, 0) + ' s, sell after ' + num(ts, 0) + ' s'))
        };
      }
    });
  }

  SL.registerCardLesson({
    id: 'sp3-mischen',
    area: AREA,
    level: 3,
    order: 1,
    title: L('Ströme überlagern', 'Merging streams'),
    minutes: 11,
    cards: [
      {
        type: 'predict',
        body: L('<p>An deiner Quote kommen Kauforders mit im Mittel 2 pro Minute an und, unabhängig davon, Verkaufsorders mit 3 pro Minute – zwei Poisson-Prozesse. Unten siehst du zehn Minuten davon.</p><p>Wie lange wartest du im Mittel auf die nächste Order, egal welcher Art?</p>',
          '<p>At your quote, buy orders arrive at 2 per minute on average and, independently, sell orders at 3 per minute – two Poisson processes. Below you see ten minutes of them.</p><p>On average, how long do you wait for the next order of either kind?</p>'),
        widget: twoStreams,
        options: [
          { value: 12, label: L('12 Sekunden', '12 seconds'), why: L('Mal sehen, ob das stimmt – wir zählen gleich nach.', 'Let’s see whether that holds – we’ll count shortly.') },
          { value: 20, label: L('20 Sekunden, wie beim schnelleren Strom', '20 seconds, as for the faster stream'), why: L('Der schnellere Strom liefert im Mittel alle 20 Sekunden eine Order. Die Kauforders kommen aber noch dazu.', 'The faster stream delivers an order every 20 seconds on average. But the buy orders come on top of that.') },
          { value: 25, label: L('25 Sekunden, der Mittelwert aus 30 s und 20 s', '25 seconds, the average of 30 s and 20 s'), why: L('Naheliegend: Kauforders kommen im Mittel alle 30 s, Verkaufsorders alle 20 s. Ob man die Wartezeiten mitteln darf, prüfen wir gleich.', 'A natural idea: buy orders come every 30 s on average, sell orders every 20 s. Whether you may average the waiting times, we’ll check shortly.') },
          { value: 50, label: L('50 Sekunden, 30 s plus 20 s', '50 seconds, 30 s plus 20 s'), why: L('Das wäre, als wartetest du erst auf eine Kauforder und danach auf eine Verkaufsorder. Gefragt ist die nächste Order, egal welche.', 'That would be like waiting first for a buy and then for a sell. The question is about the next order, whichever it is.') }
        ],
        explain: L('<p>Statt Wartezeiten zu mitteln, zählen wir zuerst die Orders.</p>', '<p>Instead of averaging waiting times, let’s count the orders first.</p>')
      },
      {
        type: 'number',
        given: L('An deiner Quote kommen Kauforders mit im Mittel 2 pro Minute an, unabhängig davon Verkaufsorders mit 3 pro Minute – zwei Poisson-Prozesse.',
          'At your quote, buy orders arrive at 2 per minute on average and, independently, sell orders at 3 per minute – two Poisson processes.'),
        body: L('<p>Wie viele Orders – Käufe und Verkäufe zusammen – kommen im Mittel pro Minute an?</p>', '<p>How many orders – buys and sells together – arrive per minute on average?</p>'),
        answer: L1_TOTAL,
        tol: COUNT,
        percentHint: false,
        hint: L('Beide Ströme liefern gleichzeitig ihre Orders.', 'Both streams deliver their orders at the same time.'),
        mistakes: [
          { value: 2.5, message: L('Die Raten werden nicht gemittelt: In einer Minute kommen im Mittel 2 Käufe <em>und</em> 3 Verkäufe.', 'The rates are not averaged: in one minute, 2 buys <em>and</em> 3 sells arrive on average.') },
          { value: 6, message: L('Die Anzahlen werden addiert, nicht multipliziert.', 'The counts are added, not multiplied.') }
        ],
        explain: L(T`<p>\(2 + 3 = 5\) Orders pro Minute – Erwartungswerte addieren sich.</p>`, T`<p>\(2 + 3 = 5\) orders per minute – expected values add.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Im zusammengeführten Strom kommen also im Mittel 5 Orders pro Minute. Wie viele <strong>Sekunden</strong> liegen dann im Mittel zwischen zwei aufeinanderfolgenden Orders?</p>',
          '<p>So the merged stream brings 5 orders per minute on average. How many <strong>seconds</strong> lie between two successive orders on average?</p>'),
        answer: L1_GAP,
        unit: L('Sekunden', 'seconds'),
        percentHint: false,
        mistakes: [
          { value: 25, message: L('Das ist der Mittelwert aus 30 s und 20 s. Rechne mit den 5 Orders pro Minute: 60 Sekunden teilen sich in 5 Abstände.', 'That is the average of 30 s and 20 s. Work with the 5 orders per minute: 60 seconds split into 5 gaps.') },
          { value: 0.2, message: L('Das ist der Abstand in Minuten. Gefragt sind Sekunden.', 'That is the gap in minutes. The question asks for seconds.') },
          { value: 300, message: L('Andersherum: Je mehr Orders pro Minute, desto kürzer die Abstände.', 'The other way round: the more orders per minute, the shorter the gaps.') }
        ],
        scaffold: {
          body: L('<p>Im Mittel 5 Orders pro Minute. Wie lang ist dann der mittlere Abstand, in Minuten?</p>', '<p>On average 5 orders per minute. How long is the mean gap, in minutes?</p>'),
          options: [
            { value: 'fifth', label: L('1/5 Minute', '1/5 minute') },
            { value: 'five', label: L('5 Minuten', '5 minutes'), why: L('Dann käme nur alle 5 Minuten eine Order – viel zu selten.', 'Then an order would come only every 5 minutes – far too rarely.') },
            { value: 'half', label: L('1/2 Minute', '1/2 minute'), why: L('Dann kämen nur 2 Orders pro Minute.', 'Then only 2 orders would arrive per minute.') }
          ],
          answer: 'fifth',
          explain: L('Fünf Abstände teilen sich eine Minute.', 'Five gaps share one minute.')
        },
        explain: L(T`<p>\(60/5 = 12\) Sekunden. Zwei Ströme zusammen sind dichter als jeder einzelne – die Wartezeit muss also kürzer sein als bei beiden, kürzer als 20 s. Wartezeiten zu mitteln führt in die Irre.</p>`,
          T`<p>\(60/5 = 12\) seconds. Two streams together are denser than either one – so the wait must be shorter than for both, shorter than 20 s. Averaging waiting times leads you astray.</p>`)
      },
      {
        type: 'sim',
        body: L('<p>Ist der zusammengeführte Strom wieder ein Poisson-Prozess? Stelle die Raten ein und simuliere mindestens dreimal. Oben siehst du die ersten zehn Minuten, in der Zeile „zusammen“ in beiden Farben. Darunter die Abstände im zusammengeführten Strom und die Dichte einer Exponentialverteilung mit der Gesamtrate.</p>',
          '<p>Is the merged stream a Poisson process again? Set the rates and simulate at least three times. At the top you see the first ten minutes, in the row “merged” in both colours. Below are the gaps in the merged stream and the density of an exponential distribution with the total rate.</p>'),
        widget: mergeSim,
        explain: L('<p>Die Balken folgen der Kurve – für jede Einstellung der Regler.</p>', '<p>The bars follow the curve – for every setting of the sliders.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L('Simulation: Kauf- und Verkaufsorders kommen als zwei unabhängige Poisson-Ströme (Raten per Regler, anfangs 2 und 3 pro Minute) und werden zu einem Strom zusammengeführt; das Histogramm zeigt die Abstände zwischen aufeinanderfolgenden Orders in diesem Strom.',
          'Simulation: buy and sell orders arrive as two independent Poisson streams (rates set by sliders, initially 2 and 3 per minute) and are merged into one stream; the histogram shows the gaps between successive orders in this stream.'),
        body: L('<p>Was zeigt das Histogramm der Abstände im zusammengeführten Strom?</p>', '<p>What does the histogram of the gaps in the merged stream show?</p>'),
        options: [
          { value: 'exp', label: L('Sie sind exponentialverteilt, mit der Summe der beiden Raten', 'They are exponential, with the sum of the two rates') },
          { value: 'mix', label: L('Eine Mischung: mal Abstände wie bei den Käufen, mal wie bei den Verkäufen', 'A mixture: sometimes gaps like the buys’, sometimes like the sells’'), why: L('Die Balken folgen einer einzigen Exponentialkurve – der mit der Gesamtrate.', 'The bars follow a single exponential curve – the one with the total rate.') },
          { value: 'regular', label: L('Regelmäßiger als exponentiell: Die Lücken des einen Stroms füllt der andere', 'More regular than exponential: one stream fills the gaps of the other'), why: L('Kurze Abstände sind am häufigsten, genau wie bei einer Exponentialverteilung. Von Regelmäßigkeit keine Spur.', 'Short gaps are the most frequent, exactly as for an exponential distribution. No sign of regularity.') }
        ],
        answer: 'exp',
        explain: L(T`<p>Der zusammengeführte Strom ist wieder ein Poisson-Prozess, mit Rate \(\lambda_1 + \lambda_2\). Das heißt <strong>Überlagerung</strong>. Der Grund: Zuwächse in disjunkten Fenstern bleiben unabhängig, und in jedem Fenster ist die Summe zweier unabhängiger Poisson-Anzahlen wieder Poisson-verteilt.</p>`,
          T`<p>The merged stream is a Poisson process again, with rate \(\lambda_1 + \lambda_2\). This is called <strong>superposition</strong>. The reason: increments in disjoint windows stay independent, and in every window the sum of two independent Poisson counts is again Poisson distributed.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Wie wahrscheinlich kommt in den nächsten <strong>30 Sekunden</strong> gar keine Order – weder ein Kauf (2 pro Minute) noch ein Verkauf (3 pro Minute)?</p>',
          '<p>How likely is it that no order at all arrives in the next <strong>30 seconds</strong> – neither a buy (2 per minute) nor a sell (3 per minute)?</p>'),
        answer: L1_NONE,
        answerText: L('e^(−2,5) ≈ ', 'e^(−2.5) ≈ ') + num(L1_NONE, 3),
        hint: L('Beide Ströme müssen gleichzeitig still bleiben.', 'Both streams have to stay quiet at the same time.'),
        mistakes: [
          { value: Math.exp(-1) + Math.exp(-1.5), message: L('„Gar keine Order“ heißt: kein Kauf <em>und</em> kein Verkauf. Bei unabhängigen Strömen wird multipliziert, nicht addiert.', '“No order at all” means: no buy <em>and</em> no sell. For independent streams you multiply, you don’t add.') },
          { value: Math.exp(-5), message: L('Die Raten gelten pro Minute; 30 Sekunden sind eine halbe Minute.', 'The rates are per minute; 30 seconds are half a minute.') },
          { value: 1 - L1_NONE, message: L('Das ist die Wahrscheinlichkeit für mindestens eine Order.', 'That is the probability of at least one order.') }
        ],
        scaffold: {
          body: L('<p>Wie wahrscheinlich kommt in 30 Sekunden keine einzige Kauforder (2 pro Minute)?</p>', '<p>How likely is it that not a single buy order (2 per minute) arrives in 30 seconds?</p>'),
          options: [
            { value: 'a', label: T`\(e^{-1}\)` },
            { value: 'b', label: T`\(e^{-2}\)`, why: L('30 Sekunden sind eine halbe Minute: λt = 2 · 0,5.', '30 seconds are half a minute: λt = 2 · 0.5.') },
            { value: 'c', label: T`\(1 - e^{-1}\)`, why: L('Das ist die Wahrscheinlichkeit für mindestens eine Kauforder.', 'That is the probability of at least one buy order.') }
          ],
          answer: 'a',
          explain: L(T`\(\lambda t = 2 \cdot 0{,}5 = 1\). Für die Verkaufsorders entsprechend \(e^{-1{,}5}\).`, T`\(\lambda t = 2 \cdot 0.5 = 1\). For the sell orders, likewise \(e^{-1.5}\).`)
        },
        explain: L(T`<p>\(e^{-1} \cdot e^{-1{,}5} = e^{-2{,}5} \approx ${tex(L1_NONE, 3)}\) – genau dasselbe wie für einen einzigen Poisson-Strom mit Rate 5: \(e^{-5 \cdot 0{,}5}\). Die Überlagerung in einer Zeile.</p>`,
          T`<p>\(e^{-1} \cdot e^{-1.5} = e^{-2.5} \approx ${tex(L1_NONE, 3)}\) – exactly the same as for a single Poisson stream with rate 5: \(e^{-5 \cdot 0.5}\). Superposition in one line.</p>`)
      },
      {
        type: 'number',
        given: L('Kauf- und Verkaufsorders kommen als zwei unabhängige Poisson-Prozesse.', 'Buy and sell orders arrive as two independent Poisson processes.'),
        body: L('<p>Von den 5 Orders pro Minute sind im Mittel 2 Käufe. Wie wahrscheinlich ist die <strong>nächste</strong> Order ein Kauf?</p>',
          '<p>Of the 5 orders per minute, 2 are buys on average. How likely is the <strong>next</strong> order a buy?</p>'),
        answer: L1_BUY,
        mistakes: [
          { value: LB / LS, message: L('Das ist das Verhältnis von Käufen zu Verkäufen, 2 : 3. Gefragt ist der Anteil der Käufe an allen Orders.', 'That is the ratio of buys to sells, 2 : 3. The question asks for the share of buys among all orders.') },
          { value: 0.5, message: L('Beide Seiten sind nicht gleich schnell – Verkaufsorders kommen häufiger.', 'The two sides are not equally fast – sell orders arrive more often.') },
          { value: L1_SELL, message: L('Das ist die Wahrscheinlichkeit für einen Verkauf.', 'That is the probability of a sell.') }
        ],
        explain: L(T`<p>\(\tfrac{2}{2 + 3} = 0{,}4\). Stell es dir als Wettrennen zweier Uhren vor: Die Kauf-Uhr klingelt nach einer exponentiellen Wartezeit mit Rate 2, die Verkaufs-Uhr nach einer mit Rate 3. Wer zuerst klingelt, liefert die nächste Order.</p>`,
          T`<p>\(\tfrac{2}{2 + 3} = 0.4\). Think of it as a race between two clocks: the buy clock rings after an exponential waiting time with rate 2, the sell clock after one with rate 3. Whichever rings first delivers the next order.</p>`)
      },
      {
        type: 'sim',
        body: L('<p>Lass die beiden Uhren gegeneinander laufen, mindestens 500-mal. In jedem Rennen ziehst du eine Wartezeit bis zur nächsten Kauforder (Rate 2) und eine bis zur nächsten Verkaufsorder (Rate 3). Gezählt wird, wie oft der Kauf gewinnt. Der Strich in der Leiste markiert 40 %.</p>',
          '<p>Let the two clocks race each other, at least 500 times. In each race you draw a waiting time until the next buy order (rate 2) and one until the next sell order (rate 3). We count how often the buy wins. The line in the bar marks 40%.</p>'),
        widget: raceSim,
        explain: L('<p>Der Anteil der Kauf-Siege landet bei etwa 40 %.</p>', '<p>The share of buy wins lands at about 40%.</p>')
      },
      {
        type: 'choice',
        body: L(T`<p>Die Kauf-Uhr gewann etwa so oft, wie es ihrem Anteil an der Gesamtrate entspricht. Allgemein: Zwei unabhängige Poisson-Ströme haben Raten \(\lambda_1\) und \(\lambda_2\). Wie wahrscheinlich kommt die nächste Ankunft aus Strom 1?</p>`,
          T`<p>The buy clock won about as often as its share of the total rate. In general: two independent Poisson streams have rates \(\lambda_1\) and \(\lambda_2\). How likely does the next arrival come from stream 1?</p>`),
        options: [
          { value: 'share', label: T`\(\dfrac{\lambda_1}{\lambda_1 + \lambda_2}\)` },
          { value: 'ratio', label: T`\(\dfrac{\lambda_1}{\lambda_2}\)`, why: L(T`Bei \(\lambda_1 = 3\) und \(\lambda_2 = 1\) käme 3 heraus – mehr als 1. Teile durch die Gesamtrate.`, T`With \(\lambda_1 = 3\) and \(\lambda_2 = 1\) this would give 3 – more than 1. Divide by the total rate.`) },
          { value: 'half', label: T`\(\tfrac12\)`, why: L('Das gilt nur, wenn beide Ströme gleich schnell sind. Der schnellere gewinnt öfter.', 'That only holds if both streams are equally fast. The faster one wins more often.') }
        ],
        answer: 'share',
        layout: 'grid',
        explain: L(T`<p>\[P(\text{Strom 1 zuerst}) = \frac{\lambda_1}{\lambda_1 + \lambda_2}.\] Der schnellere Strom gewinnt öfter, aber nicht immer.</p>`,
          T`<p>\[P(\text{stream 1 first}) = \frac{\lambda_1}{\lambda_1 + \lambda_2}.\] The faster stream wins more often, but not always.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Mehr noch: Im zusammengeführten Strom ist jede Order – unabhängig von allen anderen – mit Wahrscheinlichkeit 0,4 ein Kauf, wie bei einer gezinkten Münze.</p><p>Jede Verkaufsorder trifft deinen Bid: Du kaufst, dein Inventar steigt um 1. Wie wahrscheinlich steigt es bei den nächsten <strong>zwei</strong> Orders beide Male?</p>',
          '<p>What’s more: in the merged stream every order is – independently of all others – a buy with probability 0.4, like a biased coin.</p><p>Every sell order hits your bid: you buy, and your inventory rises by 1. How likely does it rise with <strong>both</strong> of the next two orders?</p>'),
        answer: L1_TWO_SELLS,
        mistakes: [
          { value: L1_SELL, message: L('Das gilt für eine einzelne Order. Es müssen zwei Verkäufe hintereinander sein.', 'That holds for a single order. It has to be two sells in a row.') },
          { value: L1_BUY * L1_BUY, message: L('Das wären zwei Käufe. Dein Inventar steigt bei Verkaufsorders.', 'That would be two buys. Your inventory rises with sell orders.') },
          { value: 2 * L1_SELL, message: L('Eine Wahrscheinlichkeit über 1 kann nicht stimmen. Für „beide Male“ wird multipliziert.', 'A probability above 1 can’t be right. For “both times” you multiply.') }
        ],
        scaffold: {
          body: L('<p>Wie wahrscheinlich ist eine einzelne Order ein Verkauf?</p>', '<p>How likely is a single order a sell?</p>'),
          options: [
            { value: 0.6, label: L('0,6', '0.6') },
            { value: 0.4, label: L('0,4', '0.4'), why: L('Das ist die Wahrscheinlichkeit für einen Kauf.', 'That is the probability of a buy.') },
            { value: 0.5, label: L('0,5', '0.5'), why: L('Verkäufe kommen häufiger als Käufe: 3 von 5 Orders.', 'Sells come more often than buys: 3 out of 5 orders.') }
          ],
          answer: 0.6,
          explain: L('Und das zweimal hintereinander, unabhängig.', 'And that twice in a row, independently.')
        },
        explain: L(T`<p>\(0{,}6 \cdot 0{,}6 = 0{,}36\). Einseitige Serien sind also nicht selten – sie schieben dein Inventar in eine Richtung, ohne dass sich am Markt etwas geändert hätte.</p>`,
          T`<p>\(0.6 \cdot 0.6 = 0.36\). One-sided runs are not rare, then – they push your inventory in one direction without anything having changed in the market.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Dieselbe Aktie wird an drei Börsen gehandelt. Marktorders kommen dort unabhängig mit 1, 2 und 3 pro Minute an (jeweils Poisson). Wie wahrscheinlich kommt in den nächsten <strong>20 Sekunden</strong> an keiner der drei Börsen eine Order?</p>',
          '<p>The same stock trades on three exchanges. Market orders arrive there independently at 1, 2 and 3 per minute (each Poisson). How likely is it that no order arrives on any of the three exchanges in the next <strong>20 seconds</strong>?</p>'),
        answer: L1_NH_A,
        answerText: 'e^(−2) ≈ ' + num(L1_NH_A, 3),
        mistakes: [
          { value: Math.exp(-6), message: L('Die Raten gelten pro Minute; 20 Sekunden sind ein Drittel davon.', 'The rates are per minute; 20 seconds are a third of that.') },
          { value: Math.exp(-1 / 3) + Math.exp(-2 / 3) + Math.exp(-1), message: L('„Keine Order“ heißt: überall still. Multiplizieren statt addieren.', '“No order” means: quiet everywhere. Multiply instead of adding.') },
          { value: 1 - L1_NH_A, message: L('Das ist die Wahrscheinlichkeit für mindestens eine Order.', 'That is the probability of at least one order.') }
        ],
        explain: L(T`<p>Gesamtrate \(1 + 2 + 3 = 6\) pro Minute, \(t = \tfrac13\) Minute: \(e^{-6 \cdot 1/3} = e^{-2} \approx ${tex(L1_NH_A, 3)}\).</p>`,
          T`<p>Total rate \(1 + 2 + 3 = 6\) per minute, \(t = \tfrac13\) minute: \(e^{-6 \cdot 1/3} = e^{-2} \approx ${tex(L1_NH_A, 3)}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Bid-Fills kommen bei dir mit 1,5 pro Minute, Ask-Fills unabhängig davon mit 0,5 pro Minute. Wie wahrscheinlich ist dein nächster Fill ein Ask-Fill?</p>',
          '<p>Your bid fills arrive at 1.5 per minute and, independently, your ask fills at 0.5 per minute. How likely is your next fill an ask fill?</p>'),
        answer: L1_NH_B,
        mistakes: [
          { value: 0.5 / 1.5, message: L('Teile durch die Gesamtrate 1,5 + 0,5, nicht durch die Rate der Bid-Fills.', 'Divide by the total rate 1.5 + 0.5, not by the rate of the bid fills.') },
          { value: 1 - L1_NH_B, message: L('Das ist die Wahrscheinlichkeit für einen Bid-Fill.', 'That is the probability of a bid fill.') }
        ],
        explain: L(T`<p>\(\tfrac{0{,}5}{1{,}5 + 0{,}5} = 0{,}25\). Drei von vier Fills sind also Käufe am Bid – ohne Gegensteuern wächst dein Inventar.</p>`,
          T`<p>\(\tfrac{0.5}{1.5 + 0.5} = 0.25\). So three out of four fills are buys at your bid – unless you counter-steer, your inventory grows.</p>`)
      }
    ]
  });

  // =====================================================================
  // Lesson 2: Thinning
  // =====================================================================

  const LAM = 10;
  const HIT = 0.3;
  const L2_FILLS = LAM * HIT;
  const L2_MISSES = LAM * (1 - HIT);
  const L2_NONE = Math.exp(-L2_FILLS);
  const L2_FIXED = Math.pow(1 - HIT, LAM);
  const A_MM = 8;
  const KAPPA = 0.5;
  const DELTA = 2;
  const L2_SHARE = Math.exp(-KAPPA * DELTA);
  const L2_RATE = A_MM * L2_SHARE;
  const L2_NH_A = Math.exp(-12 * 0.25 * 0.5);
  const L2_NH_B = 6 * Math.exp(-0.4 * 3);

  const FILLS = L('Fills', 'Fills');
  const MISSED = L('vorbei', 'missed');

  // 10 orders per minute, each kept with probability p: two minutes as timelines and
  // the fills per minute against the Poisson distribution with mean p·10.
  function thinSim(el, api) {
    const RUN = 200;
    const TARGET = 2;
    let p = HIT;
    let runs = 0;
    let data = null;
    const sP = SL.ui.slider({ label: L('Trefferwahrscheinlichkeit p', 'Hit probability p'), min: 0.05, max: 0.95, step: 0.05, value: p, format: (v) => pct(v, 0), onInput: (v) => { p = v; data = null; draw(); } });
    const lineBox = h('div', { class: 'chart-wrap' });
    const barBox = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const goal = h('p', { class: 'sim-goal' });
    el.append(sP.el,
      h('div', { class: 'sim-buttons' }, SL.ui.button(L('200 Minuten simulieren', 'Simulate 200 minutes'), run, 'btn-primary')),
      h('div', { class: 'chart-title' }, L('Die ersten 2 Minuten', 'The first 2 minutes')), lineBox,
      h('div', { class: 'chart-title' }, L('Fills pro Minute', 'Fills per minute')), barBox,
      SL.ui.legend([{ cls: 'c-alt', label: L('simuliert', 'simulated') }, { cls: 'c-theory', label: L('Poisson mit Mittelwert 10p', 'Poisson with mean 10p') }]),
      stats, goal);

    function run() {
      const times = R.poissonArrivals(api.rng, LAM, RUN);
      const hit = times.map(() => api.rng.bernoulli(p));
      const fills = times.filter((_, i) => hit[i]);
      const misses = times.filter((_, i) => !hit[i]);
      if (!data) data = { counts: [] };
      S.countsPerWindow(fills, RUN, 1).forEach((c) => data.counts.push(c));
      data.fills = before(fills, 2);
      data.misses = before(misses, 2);
      runs += 1;
      draw();
      if (runs >= TARGET) api.done();
    }

    function draw() {
      const fills = data ? data.fills : [];
      const misses = data ? data.misses : [];
      drawStreams(lineBox, [
        { label: L('alle Orders', 'all orders'), parts: [{ times: misses, cls: 'c-muted' }, { times: fills, cls: 'c-alt' }] },
        { label: FILLS, times: fills, cls: 'c-alt' },
        { label: MISSED, times: misses, cls: 'c-muted' }
      ], 2);
      clear(barBox);
      const mu = p * LAM;
      const maxK = Math.ceil(mu + 4 * Math.sqrt(mu) + 2);
      const counts = data ? data.counts : [];
      const n = counts.length;
      const tallied = S.tally(counts, maxK);
      const emp = range(0, maxK).map((k) => ({ x: k, y: n ? tallied.counts[k] / n : 0 }));
      const theo = range(0, maxK).map((k) => [k, S.poissonPmf(k, mu)]);
      const top = Math.max(0.1, ...emp.map((e) => e.y), ...theo.map((x) => x[1])) * 1.15;
      SL.Chart(barBox, { x: [-0.7, maxK + 0.7], y: [0, top], height: 180, integerX: true, xLabel: L('Fills in einer Minute', 'Fills in a minute'), yFormat: (v) => pct(v, 0) })
        .bars(emp, { cls: 'c-alt', width: 0.7 })
        .dots(theo, { cls: 'c-theory', r: 3.5 });
      stats.textContent = n >= 2
        ? L(n + ' Minuten; Fills pro Minute: Mittelwert ' + num(S.mean(counts), 2) + ', Varianz ' + num(S.variance(counts), 2) + '; 10p = ' + num(mu, 2),
          n + ' minutes; fills per minute: mean ' + num(S.mean(counts), 2) + ', variance ' + num(S.variance(counts), 2) + '; 10p = ' + num(mu, 2))
        : L('Noch nicht simuliert.', 'Not simulated yet.');
      goal.textContent = runs < TARGET
        ? L('Noch ' + (TARGET - runs) + (TARGET - runs === 1 ? ' Lauf' : ' Läufe') + ' bis zum Ziel.', (TARGET - runs) + (TARGET - runs === 1 ? ' more run' : ' more runs') + ' to reach the goal.')
        : L('Ziel erreicht.', 'Goal reached.');
    }
    draw();
  }

  // Minutes sorted by their number of fills: how many orders missed the quote in those minutes?
  // Poisson total (independent) versus exactly 10 orders per minute (a fixed pie).
  function worldsSim(el, api) {
    const RUN = 1000;
    const TARGET = 2;
    const MAXK = 10;
    let mode = 'poisson';
    let runs = 0;
    let data = null;
    const seg = SL.ui.segmented({
      label: L('Anzahl der Orders pro Minute', 'Number of orders per minute'),
      value: mode,
      options: [{ value: 'poisson', label: L('Poisson, im Mittel 10', 'Poisson, 10 on average') }, { value: 'fixed', label: L('genau 10', 'exactly 10') }],
      onChange: (v) => { mode = v; data = null; draw(); }
    });
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const goal = h('p', { class: 'sim-goal' });
    el.append(seg.el,
      h('div', { class: 'sim-buttons' }, SL.ui.button(L('1000 Minuten simulieren', 'Simulate 1000 minutes'), run, 'btn-primary')),
      h('div', { class: 'chart-title' }, L('Vorbeigegangene Orders im Mittel, je nach Zahl der Fills', 'Mean number of missed orders, by number of fills')), box,
      SL.ui.legend([{ cls: 'c-alt2', label: L('Minuten mit k Fills (mindestens 20 Minuten je k)', 'Minutes with k fills (at least 20 minutes per k)') }, { cls: 'c-theory', label: L('7 = Mittelwert aller Minuten', '7 = mean over all minutes') }]),
      stats, goal);

    function run() {
      if (!data) data = { k: [], d: [] };
      for (let i = 0; i < RUN; i += 1) {
        const n = mode === 'fixed' ? LAM : api.rng.poisson(LAM);
        let k = 0;
        for (let j = 0; j < n; j += 1) if (api.rng.bernoulli(HIT)) k += 1;
        data.k.push(k);
        data.d.push(n - k);
      }
      runs += 1;
      draw();
      if (runs >= TARGET) api.done();
    }

    function draw() {
      clear(box);
      const bars = [];
      if (data) {
        const sum = new Array(MAXK + 1).fill(0);
        const cnt = new Array(MAXK + 1).fill(0);
        data.k.forEach((k, i) => {
          if (k <= MAXK) {
            sum[k] += data.d[i];
            cnt[k] += 1;
          }
        });
        for (let k = 0; k <= MAXK; k += 1) if (cnt[k] >= 20) bars.push({ x: k, y: sum[k] / cnt[k] });
      }
      SL.Chart(box, { x: [-0.7, MAXK + 0.7], y: [0, 12], height: 190, integerX: true, xLabel: L('Fills k in der Minute', 'Fills k in the minute'), yLabel: L('vorbei', 'missed') })
        .bars(bars, { cls: 'c-alt2', width: 0.7 })
        .hline(L2_MISSES, { cls: 'c-theory', label: '7' });
      if (!data) {
        stats.textContent = L('Noch nicht simuliert.', 'Not simulated yet.');
      } else {
        const r = S.correlation(data.k, data.d);
        stats.textContent = L(data.k.length + ' Minuten; Korrelation zwischen Fills und vorbeigegangenen Orders: ' + num(r, 2),
          data.k.length + ' minutes; correlation between fills and missed orders: ' + num(r, 2));
      }
      goal.textContent = runs < TARGET
        ? L('Noch ' + (TARGET - runs) + (TARGET - runs === 1 ? ' Lauf' : ' Läufe') + ' bis zum Ziel.', (TARGET - runs) + (TARGET - runs === 1 ? ' more run' : ' more runs') + ' to reach the goal.')
        : L('Ziel erreicht.', 'Goal reached.');
    }
    draw();
  }

  // Fill rate 10·e^(−0.5 δ) as the quote moves away from the mid-price.
  function fillCurve(el) {
    const A = 10;
    let d = 1;
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const s = SL.ui.slider({ label: L('Abstand deiner Quote vom Mittelkurs (Ticks)', 'Distance of your quote from the mid-price (ticks)'), min: 0, max: 5, step: 0.5, value: d, format: (v) => num(v, 1), onInput: (v) => { d = v; draw(); } });
    el.append(s.el, box, stats);

    function draw() {
      clear(box);
      const rate = A * Math.exp(-KAPPA * d);
      const curve = range(0, 100).map((i) => [5 * i / 100, A * Math.exp(-KAPPA * 5 * i / 100)]);
      SL.Chart(box, { x: [0, 5], y: [0, A * 1.08], height: 190, xLabel: L('Abstand δ in Ticks', 'Distance δ in ticks'), yLabel: L('Fills pro Minute', 'Fills per minute') })
        .line(curve, { cls: 'c-theory' })
        .dots([[d, rate]], { cls: 'c-emp', r: 5 });
      stats.textContent = L('10 Marktorders pro Minute; ' + num(d, 1) + ' Ticks tief reicht der Anteil ' + num(Math.exp(-KAPPA * d), 3) + '; Fill-Rate ' + num(rate, 2) + ' pro Minute',
        '10 market orders per minute; the share reaching ' + num(d, 1) + ' ticks deep is ' + num(Math.exp(-KAPPA * d), 3) + '; fill rate ' + num(rate, 2) + ' per minute');
    }
    draw();
  }

  SL.registerCardLesson({
    id: 'sp3-ausduennen',
    area: AREA,
    level: 3,
    order: 2,
    title: L('Ausdünnen', 'Thinning'),
    minutes: 11,
    cards: [
      {
        type: 'predict',
        body: L('<p>Pro Minute kommen im Mittel 10 Marktorders als Poisson-Prozess. Jede trifft unabhängig mit Wahrscheinlichkeit 30 % deine Quote – ein Fill. Die übrigen gehen an dir vorbei.</p><p>In einer bestimmten Minute bekommst du ungewöhnlich viele Fills. Was erwartest du für die Zahl der Orders, die in dieser Minute an dir vorbeigingen?</p>',
          '<p>On average 10 market orders arrive per minute as a Poisson process. Each one hits your quote independently with probability 30% – a fill. The others pass you by.</p><p>In a particular minute you get unusually many fills. What do you expect for the number of orders that passed you by in that minute?</p>'),
        options: [
          { value: 'fewer', label: L('Weniger als sonst – die Fills fehlen bei den anderen', 'Fewer than usual – the fills are missing from the others'), why: L('Ein starkes Argument, wenn die Gesamtzahl fest wäre. Ist sie hier fest?', 'A strong argument if the total were fixed. Is it fixed here?') },
          { value: 'same', label: L('Genauso viele wie sonst, im Mittel 7', 'As many as usual, 7 on average'), why: L('Mutig – das klären wir mit einer Simulation.', 'Bold – we’ll settle it with a simulation.') },
          { value: 'more', label: L('Mehr als sonst – es war eben eine geschäftige Minute', 'More than usual – it was simply a busy minute'), why: L('Gut möglich, wenn die Rate selbst schwankt. Schwankt sie hier?', 'Quite possible if the rate itself fluctuates. Does it here?') }
        ],
        explain: L('<p>Die Auflösung kommt in dieser Lektion. Zuerst zählen wir die Fills.</p>', '<p>The answer comes in this lesson. First we count the fills.</p>')
      },
      {
        type: 'number',
        given: L('Pro Minute kommen im Mittel 10 Marktorders als Poisson-Prozess; jede trifft unabhängig mit Wahrscheinlichkeit 30 % deine Quote (ein Fill), die übrigen gehen an dir vorbei.',
          'On average 10 market orders arrive per minute as a Poisson process; each one hits your quote independently with probability 30% (a fill), the others pass you by.'),
        body: L('<p>Wie viele Fills bekommst du im Mittel pro Minute?</p>', '<p>How many fills do you get per minute on average?</p>'),
        answer: L2_FILLS,
        tol: COUNT,
        percentHint: false,
        mistakes: [
          { value: HIT, message: L('Das ist die Wahrscheinlichkeit pro Order. Gefragt ist die Anzahl pro Minute.', 'That is the probability per order. The question asks for the number per minute.') },
          { value: L2_MISSES, message: L('Das sind die Orders, die an dir vorbeigehen.', 'Those are the orders that pass you by.') }
        ],
        explain: L(T`<p>\(10 \cdot 0{,}3 = 3\) Fills pro Minute, und \(10 \cdot 0{,}7 = 7\) Orders gehen vorbei. Dieses Aussortieren heißt <strong>Ausdünnung</strong>: Jede Ankunft wird unabhängig mit Wahrscheinlichkeit \(p\) behalten.</p>`,
          T`<p>\(10 \cdot 0.3 = 3\) fills per minute, and \(10 \cdot 0.7 = 7\) orders pass by. This sorting out is called <strong>thinning</strong>: each arrival is kept independently with probability \(p\).</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Hier kommen 10 Orders pro Minute. Stelle mit dem Regler ein, mit welcher Wahrscheinlichkeit \(p\) eine Order deine Quote trifft, und simuliere mindestens zweimal. Oben siehst du zwei Minuten, Fills grün, vorbeigehende Orders grau. Darunter, wie oft wie viele Fills pro Minute vorkamen; die Punkte zeigen eine Poisson-Verteilung mit Mittelwert \(10p\).</p>`,
          T`<p>Here 10 orders arrive per minute. Use the slider to set the probability \(p\) that an order hits your quote, and simulate at least twice. At the top you see two minutes, fills in green, orders passing by in grey. Below, how often each number of fills per minute occurred; the dots show a Poisson distribution with mean \(10p\).</p>`),
        widget: thinSim,
        explain: L('<p>Die Balken liegen auf den Punkten – für jedes p.</p>', '<p>The bars sit on the dots – for every p.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`Simulation: Pro Minute kommen im Mittel 10 Orders als Poisson-Prozess; jede trifft deine Quote unabhängig mit Wahrscheinlichkeit \(p\) (per Regler eingestellt) – ein Fill; gezählt wurden die Fills in jeder Minute.`,
          T`Simulation: on average 10 orders arrive per minute as a Poisson process; each one hits your quote independently with probability \(p\) (set by the slider) – a fill; the fills in each minute were counted.`),
        body: L('<p>Was hast du über die Zahl der Fills pro Minute gesehen?</p>', '<p>What did you see about the number of fills per minute?</p>'),
        options: [
          { value: 'poisson', label: L(T`Sie ist Poisson-verteilt mit Mittelwert \(10p\); Mittelwert und Varianz sind etwa gleich`, T`It is Poisson distributed with mean \(10p\); mean and variance are about equal`) },
          { value: 'binomial', label: L('Sie ist binomialverteilt: nie mehr als 10 Fills', 'It is binomial: never more than 10 fills'), why: L('Die Zahl der Orders pro Minute ist selbst zufällig – in manchen Minuten kommen 14 oder mehr. Die Balken folgen den Poisson-Punkten.', 'The number of orders per minute is itself random – in some minutes 14 or more arrive. The bars follow the Poisson dots.') },
          { value: 'fixed', label: L(T`Es sind fast immer genau \(10p\) Fills`, T`There are almost always exactly \(10p\) fills`), why: L('Schau auf die Balken: Die Zahl der Fills streut deutlich.', 'Look at the bars: the number of fills varies a lot.') }
        ],
        answer: 'poisson',
        explain: L(T`<p>Das ist der <strong>Ausdünnungssatz</strong>: Die behaltenen Ankünfte bilden wieder einen Poisson-Prozess, mit Rate \(p\lambda\). Die verworfenen ebenso, mit Rate \((1-p)\lambda\).</p>`,
          T`<p>This is the <strong>thinning theorem</strong>: the kept arrivals form a Poisson process again, with rate \(p\lambda\). So do the discarded ones, with rate \((1-p)\lambda\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Zurück zu \(\lambda = 10\) Orders pro Minute und \(p = 0{,}3\). Wie wahrscheinlich bekommst du in einer ganzen Minute <strong>keinen einzigen</strong> Fill?</p>`,
          T`<p>Back to \(\lambda = 10\) orders per minute and \(p = 0.3\). How likely is it that you get <strong>not a single</strong> fill in a whole minute?</p>`),
        answer: L2_NONE,
        answerText: L('e^(−3) ≈ ', 'e^(−3) ≈ ') + num(L2_NONE, 3),
        mistakes: [
          { value: L2_FIXED, message: L('Das gilt, wenn genau 10 Orders kommen. Die Anzahl ist aber zufällig – rechne mit der Fill-Rate.', 'That holds if exactly 10 orders arrive. But the number is random – work with the fill rate.') },
          { value: Math.exp(-LAM), message: L('Das ist die Wahrscheinlichkeit für gar keine Order. Es zählen nur die Fills.', 'That is the probability of no order at all. Only the fills count.') },
          { value: 1 - L2_NONE, message: L('Das ist die Wahrscheinlichkeit für mindestens einen Fill.', 'That is the probability of at least one fill.') }
        ],
        scaffold: {
          body: L('<p>Mit welcher Rate kommen die Fills?</p>', '<p>At what rate do the fills arrive?</p>'),
          options: [
            { value: 3, label: L('3 pro Minute', '3 per minute') },
            { value: 10, label: L('10 pro Minute', '10 per minute'), why: L('Das ist die Rate aller Orders.', 'That is the rate of all orders.') },
            { value: 0.3, label: L('0,3 pro Minute', '0.3 per minute'), why: L('0,3 ist die Trefferwahrscheinlichkeit pro Order.', '0.3 is the hit probability per order.') }
          ],
          answer: 3,
          explain: L('Die Fills sind ein Poisson-Prozess mit Rate 3 pro Minute.', 'The fills are a Poisson process with rate 3 per minute.')
        },
        explain: L(T`<p>\(e^{-3} \approx ${tex(L2_NONE, 3)}\). Mit fest 10 Orders wären es \(0{,}7^{10} \approx ${tex(L2_FIXED, 3)}\): Die zufällige Anzahl macht leere Minuten wahrscheinlicher, weil manchmal einfach wenige Orders kommen.</p>`,
          T`<p>\(e^{-3} \approx ${tex(L2_NONE, 3)}\). With exactly 10 orders it would be \(0.7^{10} \approx ${tex(L2_FIXED, 3)}\): the random number makes empty minutes more likely, because sometimes only a few orders arrive.</p>`)
      },
      {
        type: 'sim',
        body: L('<p>Zurück zur Frage vom Anfang. Simuliere viele Minuten und sortiere sie nach der Zahl der Fills. Die Balken zeigen, wie viele Orders in diesen Minuten im Mittel vorbeigingen. Probiere beide Welten aus: Poisson und „genau 10 Orders pro Minute“.</p>',
          '<p>Back to the question from the start. Simulate many minutes and sort them by their number of fills. The bars show how many orders passed by in those minutes on average. Try both worlds: Poisson and “exactly 10 orders per minute”.</p>'),
        widget: worldsSim,
        explain: L('<p>In der Poisson-Welt liegen die Balken flach, bei genau 10 Orders fallen sie.</p>', '<p>In the Poisson world the bars are flat; with exactly 10 orders they fall.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L('Pro Minute kommen im Mittel 10 Poisson-verteilte Orders; jede trifft unabhängig mit 30 % deine Quote. Die Balken zeigen die mittlere Zahl vorbeigegangener Orders, gruppiert nach der Zahl der Fills.',
          'On average 10 Poisson-distributed orders arrive per minute; each one hits your quote independently with probability 30%. The bars show the mean number of orders that passed you by, grouped by the number of fills.'),
        body: L('<p>Poisson-Welt: Was verrät eine Minute mit vielen Fills über die Zahl der vorbeigegangenen Orders?</p>', '<p>Poisson world: what does a minute with many fills tell you about the number of orders that passed by?</p>'),
        options: [
          { value: 'nothing', label: L('Nichts – die Balken liegen alle bei etwa 7', 'Nothing – the bars all sit at about 7') },
          { value: 'fewer', label: L('Es waren weniger', 'There were fewer'), why: L('Das gilt nur bei fester Gesamtzahl. In der Poisson-Welt liegen die Balken flach bei 7.', 'That only holds with a fixed total. In the Poisson world the bars are flat at 7.') },
          { value: 'more', label: L('Es waren mehr', 'There were more'), why: L('Die Balken steigen nicht an – sie liegen flach bei 7.', 'The bars don’t rise – they are flat at 7.') }
        ],
        answer: 'nothing',
        explain: L('<p>Fills und vorbeigegangene Orders sind zwei <strong>unabhängige</strong> Poisson-Prozesse. Zwei Effekte heben sich genau auf: Bei gegebener Gesamtzahl bedeutet jeder Fill eine vorbeigegangene Order weniger – aber viele Fills deuten auch auf viele Orders insgesamt hin.</p>',
          '<p>Fills and missed orders are two <strong>independent</strong> Poisson processes. Two effects cancel exactly: for a given total, every fill means one missed order fewer – but many fills also point to many orders overall.</p>')
      },
      {
        type: 'choice',
        given: L('Orders, die deine Quote treffen, heißen Fills; die übrigen gehen vorbei. Verglichen werden Minuten mit unterschiedlich vielen Fills.',
          'Orders that hit your quote are called fills; the others pass you by. Minutes with different numbers of fills are compared.'),
        body: L('<p>Und wenn in jeder Minute <strong>genau 10</strong> Orders kommen?</p>', '<p>And if <strong>exactly 10</strong> orders arrive in every minute?</p>'),
        options: [
          { value: 'fewer', label: L('Dann bedeutet jeder zusätzliche Fill eine vorbeigegangene Order weniger', 'Then every extra fill means one missed order fewer') },
          { value: 'nothing', label: L('Auch dann verrät es nichts', 'Even then it tells you nothing'), why: L('Schau auf die Balken in dieser Welt: Sie fallen. Bei 10 Orders und 4 Fills gingen genau 6 vorbei.', 'Look at the bars in that world: they fall. With 10 orders and 4 fills, exactly 6 passed by.') },
          { value: 'more', label: L('Dann waren es mehr', 'Then there were more'), why: L('Die Gesamtzahl ist fest: Mehr Fills lassen weniger übrig.', 'The total is fixed: more fills leave fewer over.') }
        ],
        answer: 'fewer',
        explain: L('<p>Bei fester Gesamtzahl gilt immer Fills + vorbei = 10: perfekt negativ abhängig, Korrelation −1. Die Unabhängigkeit ist eine Besonderheit des Poisson-Prozesses. Schwankte dagegen die Rate selbst (ruhige und hektische Minuten), stiegen beide gemeinsam – ein Hinweis, auf den du in Lektion 5 triffst.</p>',
          '<p>With a fixed total, fills + missed = 10 always: perfectly negatively dependent, correlation −1. Independence is a special feature of the Poisson process. If instead the rate itself fluctuated (quiet and hectic minutes), both would rise together – a clue you’ll meet in lesson 5.</p>')
      },
      {
        type: 'choice',
        body: L(T`<p>Nicht jede Marktorder erreicht deine Quote. Steht sie \(\delta\) Ticks vom Mittelkurs entfernt, treffen sie nur Orders, die so tief ins Orderbuch reichen – in einem gängigen Modell mit Wahrscheinlichkeit \(e^{-0{,}5\,\delta}\).</p><p>Schieb deine Quote mit dem Regler nach außen. Was passiert mit der Fill-Rate pro zusätzlichem Tick?</p>`,
          T`<p>Not every market order reaches your quote. If it sits \(\delta\) ticks from the mid-price, only orders that reach that deep into the order book hit it – in a common model with probability \(e^{-0.5\,\delta}\).</p><p>Move your quote outwards with the slider. What happens to the fill rate with each extra tick?</p>`),
        widget: fillCurve,
        options: [
          { value: 'factor', label: L('Sie schrumpft jedes Mal um denselben Faktor', 'It shrinks by the same factor each time') },
          { value: 'minus', label: L('Sie sinkt jedes Mal um denselben Betrag', 'It drops by the same amount each time'), why: L('Von 0 auf 1 Tick fällt sie um fast 4, von 4 auf 5 Ticks nur noch um etwa 0,5. Gleich bleibt das Verhältnis, nicht die Differenz.', 'From 0 to 1 tick it falls by almost 4, from 4 to 5 ticks by only about 0.5. The ratio stays the same, not the difference.') },
          { value: 'zero', label: L('Ab 2 Ticks fällt sie auf null', 'From 2 ticks on it drops to zero'), why: L('Sie wird klein, aber nie null – sehr große Orders reichen weit ins Buch.', 'It gets small, but never zero – very large orders reach deep into the book.') }
        ],
        answer: 'factor',
        explain: L(T`<p>Jeder Tick multipliziert die Rate mit \(e^{-0{,}5} \approx ${tex(Math.exp(-KAPPA), 2)}\). Weit entfernte Quotes werden selten gefüllt – verdienen dafür aber mehr am Spread.</p>`,
          T`<p>Each tick multiplies the rate by \(e^{-0.5} \approx ${tex(Math.exp(-KAPPA), 2)}\). Distant quotes are filled rarely – but earn more of the spread when they are.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Marktorders kommen mit 8 pro Minute. Deine Quote steht \(\delta = 2\) Ticks vom Mittelkurs; eine Order reicht mit Wahrscheinlichkeit \(e^{-0{,}5\,\delta}\) so tief. Mit welcher Rate bekommst du Fills?</p>`,
          T`<p>Market orders arrive at 8 per minute. Your quote sits \(\delta = 2\) ticks from the mid-price; an order reaches that deep with probability \(e^{-0.5\,\delta}\). At what rate do you get fills?</p>`),
        answer: L2_RATE,
        answerText: L('8 · e^(−1) ≈ ', '8 · e^(−1) ≈ ') + num(L2_RATE, 3),
        unit: PER_MIN,
        percentHint: false,
        mistakes: [
          { value: A_MM, message: L('Nicht jede Order erreicht deine Quote – erst ausdünnen.', 'Not every order reaches your quote – thin first.') },
          { value: L2_SHARE, message: L('Das ist der Anteil der Orders, die 2 Ticks tief reichen. Multipliziere mit der Rate aller Orders.', 'That is the share of orders reaching 2 ticks deep. Multiply by the rate of all orders.') },
          { value: A_MM * Math.exp(-KAPPA), message: L('Das wäre die Fill-Rate bei 1 Tick. Setze δ = 2 ein.', 'That would be the fill rate at 1 tick. Use δ = 2.') }
        ],
        scaffold: {
          body: L('<p>Welcher Anteil der Marktorders reicht 2 Ticks tief?</p>', '<p>What share of the market orders reaches 2 ticks deep?</p>'),
          options: [
            { value: 'a', label: T`\(e^{-1}\)` },
            { value: 'b', label: T`\(e^{-2}\)`, why: L(T`Im Exponenten steht \(0{,}5 \cdot \delta = 0{,}5 \cdot 2\).`, T`The exponent is \(0.5 \cdot \delta = 0.5 \cdot 2\).`) },
            { value: 'c', label: T`\(1 - e^{-1}\)`, why: L('Das ist der Anteil, der nicht so tief reicht.', 'That is the share that does not reach that deep.') }
          ],
          answer: 'a',
          explain: L('Davon trifft jede deine Quote: Ausdünnung mit diesem Anteil.', 'Each of those hits your quote: thinning with this share.')
        },
        explain: L(T`<p>\(8\,e^{-0{,}5 \cdot 2} = 8\,e^{-1} \approx ${tex(L2_RATE, 3)}\) pro Minute. Allgemein heißt das <strong>Fill-Intensität</strong> \[\lambda(\delta) = A\,e^{-\kappa\delta},\] mit der Rate \(A\) aller Marktorders und dem Abfall \(\kappa\) pro Tick – so im Modell von Avellaneda und Stoikov. Weil es eine Ausdünnung ist, sind deine Fills wieder ein Poisson-Prozess.</p>`,
          T`<p>\(8\,e^{-0.5 \cdot 2} = 8\,e^{-1} \approx ${tex(L2_RATE, 3)}\) per minute. In general this is called the <strong>fill intensity</strong> \[\lambda(\delta) = A\,e^{-\kappa\delta},\] with the rate \(A\) of all market orders and the decay \(\kappa\) per tick – as in the Avellaneda–Stoikov model. Because it is thinning, your fills are again a Poisson process.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Marktorders kommen mit 12 pro Minute, jede trifft deine Quote unabhängig mit Wahrscheinlichkeit 0,25. Wie wahrscheinlich bekommst du in den nächsten <strong>30 Sekunden</strong> keinen Fill?</p>`,
          T`<p>Market orders arrive at 12 per minute, and each hits your quote independently with probability 0.25. How likely is it that you get no fill in the next <strong>30 seconds</strong>?</p>`),
        answer: L2_NH_A,
        answerText: L('e^(−1,5) ≈ ', 'e^(−1.5) ≈ ') + num(L2_NH_A, 3),
        mistakes: [
          { value: Math.pow(0.75, 6), message: L('Das behandelt die Zahl der Orders als fest 6. Sie ist aber zufällig – rechne mit der Fill-Rate.', 'That treats the number of orders as fixed at 6. But it is random – work with the fill rate.') },
          { value: Math.exp(-6), message: L('Das ist die Wahrscheinlichkeit, dass gar keine Order kommt.', 'That is the probability that no order arrives at all.') },
          { value: Math.exp(-3), message: L('30 Sekunden sind eine halbe Minute.', '30 seconds are half a minute.') }
        ],
        explain: L(T`<p>Fill-Rate \(0{,}25 \cdot 12 = 3\) pro Minute, also \(1{,}5\) in 30 Sekunden: \(e^{-1{,}5} \approx ${tex(L2_NH_A, 3)}\).</p>`,
          T`<p>Fill rate \(0.25 \cdot 12 = 3\) per minute, so \(1.5\) in 30 seconds: \(e^{-1.5} \approx ${tex(L2_NH_A, 3)}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Fill-Intensität \(\lambda(\delta) = A\,e^{-\kappa\delta}\) mit \(A = 6\) Marktorders pro Minute und \(\kappa = 0{,}4\) pro Tick. Deine Quote steht 3 Ticks vom Mittelkurs. Wie viele Fills bekommst du im Mittel pro Minute?</p>`,
          T`<p>Fill intensity \(\lambda(\delta) = A\,e^{-\kappa\delta}\) with \(A = 6\) market orders per minute and \(\kappa = 0.4\) per tick. Your quote sits 3 ticks from the mid-price. How many fills do you get per minute on average?</p>`),
        answer: L2_NH_B,
        answerText: L('6 · e^(−1,2) ≈ ', '6 · e^(−1.2) ≈ ') + num(L2_NH_B, 3),
        unit: PER_MIN,
        percentHint: false,
        mistakes: [
          { value: 6 * Math.exp(-0.4), message: L('Der Exponent ist κ · δ = 0,4 · 3.', 'The exponent is κ · δ = 0.4 · 3.') },
          { value: 6 * (1 - Math.exp(-1.2)), message: L(T`Der Anteil, der deine Quote erreicht, ist \(e^{-\kappa\delta}\), nicht \(1 - e^{-\kappa\delta}\).`, T`The share reaching your quote is \(e^{-\kappa\delta}\), not \(1 - e^{-\kappa\delta}\).`) },
          { value: Math.exp(-1.2), message: L('Das ist der Anteil. Multipliziere mit A = 6.', 'That is the share. Multiply by A = 6.') }
        ],
        explain: L(T`<p>\(6\,e^{-0{,}4 \cdot 3} = 6\,e^{-1{,}2} \approx ${tex(L2_NH_B, 3)}\) Fills pro Minute.</p>`,
          T`<p>\(6\,e^{-0.4 \cdot 3} = 6\,e^{-1.2} \approx ${tex(L2_NH_B, 3)}\) fills per minute.</p>`)
      }
    ]
  });

  // =====================================================================
  // Lesson 3: Estimating the rate
  // =====================================================================

  const L3_RATE = 2.5;
  const L3_T = 10;
  const L3_N = 25;
  const L3_EST = L3_N / L3_T;
  const L3_SD = Math.sqrt(L3_RATE / L3_T);
  const L3_SE = Math.sqrt(L3_N) / L3_T;
  const L3_UP = L3_EST + Z * L3_SE;
  const L3_LO = L3_EST - Z * L3_SE;
  const L3_SE_B = Math.sqrt(36) / 9;
  const L3_NH_A = 64 / 16 - Z * Math.sqrt(64) / 16;
  const L3_NH_B = 15 * Math.pow(0.6 / 0.2, 2);

  // Many 10-minute observations of a market with known rate 2.5: how do the estimates scatter?
  function estimatorsSim(el, api) {
    const TARGET = 200;
    const counts = [];
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const goal = h('p', { class: 'sim-goal' });
    el.append(h('div', { class: 'sim-buttons' },
      SL.ui.button(L('1 Beobachtung', '1 observation'), () => run(1)),
      SL.ui.button(L('100 Beobachtungen', '100 observations'), () => run(100), 'btn-primary')),
    box, SL.ui.legend([{ cls: 'c-emp', label: L('Schätzungen', 'estimates') }, { cls: 'c-theory', label: L('wahre Rate 2,5', 'true rate 2.5') }]), stats, goal);

    function run(m) {
      for (let i = 0; i < m; i += 1) counts.push(api.rng.poisson(L3_RATE * L3_T));
      draw();
      if (counts.length >= TARGET) api.done();
    }

    function draw() {
      clear(box);
      const n = counts.length;
      const maxN = 50;
      const tallied = S.tally(counts, maxN);
      const items = range(5, 45).map((k) => ({ x: k / L3_T, y: n ? tallied.counts[k] / n : 0 }));
      const top = Math.max(0.1, ...items.map((it) => it.y)) * 1.15;
      SL.Chart(box, { x: [0.5, 4.5], y: [0, top], height: 180, xLabel: L('geschätzte Rate λ̂ pro Minute', 'estimated rate λ̂ per minute'), yFormat: (v) => pct(v, 0) })
        .bars(items, { cls: 'c-emp', width: 0.08 })
        .vline(L3_RATE, { cls: 'c-theory' });
      const est = counts.map((c) => c / L3_T);
      stats.textContent = n >= 2
        ? L(n + ' Beobachtungen; Mittelwert der Schätzungen ' + num(S.mean(est), 2) + '; Standardabweichung ' + num(S.sd(est), 2),
          n + ' observations; mean of the estimates ' + num(S.mean(est), 2) + '; standard deviation ' + num(S.sd(est), 2))
        : L('Mittelwert und Standardabweichung erscheinen ab 2 Beobachtungen.', 'Mean and standard deviation appear from 2 observations on.');
      goal.textContent = n < TARGET
        ? L('Noch ' + (TARGET - n) + ' Beobachtungen bis zum Ziel von ' + TARGET + '.', (TARGET - n) + ' more observations to reach the goal of ' + TARGET + '.')
        : L('Ziel erreicht.', 'Goal reached.');
    }
    draw();
  }

  // 95 % intervals from many 10-minute observations: which cover the true rate 2.5?
  function ciSim(el, api) {
    const TARGET = 100;
    const runs = [];
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const goal = h('p', { class: 'sim-goal' });
    el.append(h('div', { class: 'sim-buttons' }, SL.ui.button(L('20 Intervalle', '20 intervals'), () => run(20), 'btn-primary')),
      h('div', { class: 'chart-title' }, L('Die letzten 40 Intervalle', 'The last 40 intervals')), box,
      SL.ui.legend([{ cls: 'c-ok', label: L('überdeckt 2,5', 'covers 2.5') }, { cls: 'c-bad', label: L('verfehlt 2,5', 'misses 2.5') }, { cls: 'c-theory', label: L('wahre Rate', 'true rate') }]),
      stats, goal);

    function run(m) {
      for (let i = 0; i < m; i += 1) {
        const n = api.rng.poisson(L3_RATE * L3_T);
        const est = n / L3_T;
        const half = Z * Math.sqrt(n) / L3_T;
        runs.push({ est, lo: est - half, hi: est + half, hit: est - half <= L3_RATE && L3_RATE <= est + half });
      }
      draw();
      if (runs.length >= TARGET) api.done();
    }

    function draw() {
      clear(box);
      const shown = runs.slice(-40);
      const chart = SL.Chart(box, { x: [0.5, 4.5], y: [0, 41], height: 280, xLabel: L('Rate pro Minute', 'Rate per minute'), yAxis: false, grid: false });
      chart.segments(shown.map((r, i) => ({ x1: r.lo, x2: r.hi, y: i + 1, cls: r.hit ? 'c-ok' : 'c-bad' })));
      chart.dots(shown.map((r, i) => [r.est, i + 1]), { cls: 'c-muted', r: 2.2 });
      chart.vline(L3_RATE, { cls: 'c-theory' });
      const n = runs.length;
      const hits = runs.filter((r) => r.hit).length;
      stats.textContent = n
        ? L(n + ' Intervalle; ' + hits + ' davon überdecken die wahre Rate; Anteil ' + pct(hits / n, 1), n + ' intervals; ' + hits + ' of them cover the true rate; share ' + pct(hits / n, 1))
        : L('Noch keine Intervalle.', 'No intervals yet.');
      goal.textContent = n < TARGET
        ? L('Noch ' + (TARGET - n) + ' Intervalle bis zum Ziel von ' + TARGET + '.', (TARGET - n) + ' more intervals to reach the goal of ' + TARGET + '.')
        : L('Ziel erreicht.', 'Goal reached.');
    }
    draw();
  }

  // Half-width 1.96·√(2.5/T) of the 95 % interval against the observation time T.
  function widthCurve(el) {
    let t = 10;
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const s = SL.ui.slider({ label: L('Beobachtungsdauer T', 'Observation time T'), min: 1, max: 60, step: 1, value: t, format: (v) => v + ' min', onInput: (v) => { t = v; draw(); } });
    el.append(s.el, box, stats);
    const half = (x) => Z * Math.sqrt(L3_RATE / x);

    function draw() {
      clear(box);
      const curve = [];
      for (let x = 1; x <= 60; x += 0.5) curve.push([x, half(x)]);
      SL.Chart(box, { x: [0, 60], y: [0, half(1) * 1.05], height: 190, xLabel: L('Beobachtungsdauer T in Minuten', 'Observation time T in minutes'), yLabel: L('halbe Breite', 'half-width') })
        .line(curve, { cls: 'c-emp' })
        .dots([[t, half(t)]], { cls: 'c-theory', r: 5 });
      stats.textContent = L('T = ' + t + ' min: im Mittel ' + num(L3_RATE * t, 1) + ' Orders; halbe Breite ± ' + num(half(t), 2) + ' pro Minute',
        'T = ' + t + ' min: ' + num(L3_RATE * t, 1) + ' orders on average; half-width ± ' + num(half(t), 2) + ' per minute');
    }
    draw();
  }

  SL.registerCardLesson({
    id: 'sp3-schaetzen',
    area: AREA,
    level: 3,
    order: 3,
    title: L('Die Rate schätzen', 'Estimating the rate'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L('<p>Zwei Kollegen schätzen die Rate der Marktorders. Anna zählt <strong>5 Orders in 1 Minute</strong>, Ben <strong>50 Orders in 10 Minuten</strong>. Beide melden: 5 pro Minute. Wessen Schätzung traust du mehr?</p>',
          '<p>Two colleagues estimate the rate of market orders. Anna counts <strong>5 orders in 1 minute</strong>, Ben <strong>50 orders in 10 minutes</strong>. Both report: 5 per minute. Whose estimate do you trust more?</p>'),
        options: [
          { value: 'anna', label: L('Annas', 'Anna’s'), why: L('Anna hat nur 5 Orders gesehen. Ein paar zufällig mehr oder weniger, und ihre Schätzung springt stark.', 'Anna saw only 5 orders. A few more or fewer by chance, and her estimate jumps a lot.') },
          { value: 'ben', label: L('Bens', 'Ben’s'), why: L('So sehen es die meisten. Aber wie viel genauer ist Ben – doppelt so genau? Zehnmal?', 'Most people see it that way. But how much more precise is Ben – twice as precise? Ten times?') },
          { value: 'same', label: L('Beiden gleich', 'Both equally'), why: L('Beide sagen 5 pro Minute – aber eine Minute mit zufällig 8 Orders hätte Anna zu 8 pro Minute verleitet.', 'Both say 5 per minute – but a minute with 8 orders by chance would have led Anna to 8 per minute.') }
        ],
        layout: 'grid',
        explain: L('<p>In dieser Lektion machst du daraus eine Zahl: wie genau eine geschätzte Rate ist.</p>', '<p>In this lesson you turn this into a number: how precise an estimated rate is.</p>')
      },
      {
        type: 'number',
        body: L('<p>Du beobachtest ein Orderbuch 10 Minuten lang und zählst 25 Marktorders. Wie groß ist deine Schätzung der Rate, pro Minute?</p>',
          '<p>You watch an order book for 10 minutes and count 25 market orders. What is your estimate of the rate, per minute?</p>'),
        answer: L3_EST,
        unit: PER_MIN,
        percentHint: false,
        mistakes: [
          { value: L3_T / L3_N, message: L('Andersherum: Anzahl geteilt durch Zeit.', 'The other way round: count divided by time.') },
          { value: L3_N, message: L('Das ist die Anzahl in 10 Minuten. Gefragt ist pro Minute.', 'That is the count in 10 minutes. The question asks per minute.') }
        ],
        explain: L(T`<p>\[\hat\lambda = \frac{N}{T} = \frac{25}{10} = 2{,}5\] Orders pro Minute. Das Dach auf \(\hat\lambda\) heißt: geschätzt – die wahre Rate \(\lambda\) kennst du nicht.</p>`,
          T`<p>\[\hat\lambda = \frac{N}{T} = \frac{25}{10} = 2.5\] orders per minute. The hat on \(\hat\lambda\) means: estimated – you don’t know the true rate \(\lambda\).</p>`)
      },
      {
        type: 'number',
        body: L('<p>Ein Kollege zählt 18 Orders in 90 Sekunden. Wie lautet seine Schätzung, <strong>pro Minute</strong>?</p>', '<p>A colleague counts 18 orders in 90 seconds. What is his estimate, <strong>per minute</strong>?</p>'),
        answer: 18 / 1.5,
        unit: PER_MIN,
        percentHint: false,
        mistakes: [
          { value: 18 / 90, message: L('Das ist die Rate pro Sekunde.', 'That is the rate per second.') },
          { value: 18, message: L('Das ist die Anzahl in 90 Sekunden, nicht pro Minute.', 'That is the count in 90 seconds, not per minute.') },
          { value: 18 / 0.9, message: L('90 Sekunden sind 1,5 Minuten, nicht 0,9.', '90 seconds are 1.5 minutes, not 0.9.') }
        ],
        scaffold: {
          body: L('<p>Wie viele Minuten sind 90 Sekunden?</p>', '<p>How many minutes are 90 seconds?</p>'),
          options: [
            { value: 1.5, label: L('1,5', '1.5') },
            { value: 0.9, label: L('0,9', '0.9'), why: L('Eine Minute hat 60 Sekunden, nicht 100.', 'A minute has 60 seconds, not 100.') },
            { value: 1.3, label: L('1,3', '1.3'), why: L('1 Minute 30 Sekunden ist eine halbe Minute mehr als 1.', '1 minute 30 seconds is half a minute more than 1.') }
          ],
          answer: 1.5,
          explain: L(T`\(T = 1{,}5\) Minuten.`, T`\(T = 1.5\) minutes.`)
        },
        explain: L(T`<p>\(\hat\lambda = 18/1{,}5 = 12\) pro Minute. Zeit und Rate immer in derselben Einheit.</p>`, T`<p>\(\hat\lambda = 18/1.5 = 12\) per minute. Always use the same unit for time and rate.</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Wie stark schwankt \(\hat\lambda\)? Hier ist die wahre Rate bekannt: 2,5 pro Minute. Jede Beobachtung dauert 10 Minuten und liefert eine Schätzung \(\hat\lambda = N/10\). Sammle mindestens 200 Beobachtungen und achte auf die Standardabweichung der Schätzungen.</p>`,
          T`<p>How much does \(\hat\lambda\) vary? Here the true rate is known: 2.5 per minute. Each observation lasts 10 minutes and yields an estimate \(\hat\lambda = N/10\). Collect at least 200 observations and watch the standard deviation of the estimates.</p>`),
        widget: estimatorsSim,
        explain: L('<p>Die Schätzungen streuen um die wahre Rate – manche liegen bei 1,8, andere bei 3,2.</p>', '<p>The estimates scatter around the true rate – some land at 1.8, others at 3.2.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`Simulation: wahre Rate 2,5 Marktorders pro Minute; jede Beobachtung dauert 10 Minuten und liefert die Schätzung \(\hat\lambda = N/10\) aus der gezählten Anzahl \(N\); wiederholt wurde das mindestens 200-mal.`,
          T`Simulation: true rate 2.5 market orders per minute; each observation lasts 10 minutes and yields the estimate \(\hat\lambda = N/10\) from the counted number \(N\); this was repeated at least 200 times.`),
        body: L(T`<p>Wie groß war ungefähr die Standardabweichung der Schätzungen \(\hat\lambda\)?</p>`, T`<p>Roughly how large was the standard deviation of the estimates \(\hat\lambda\)?</p>`),
        options: [
          { value: 'small', label: L('etwa 0,16', 'about 0.16'), why: L('So eng lagen die Schätzungen nicht. Schau auf die Statistik unter dem Bild.', 'The estimates weren’t that tight. Look at the statistics below the picture.') },
          { value: 'half', label: L('etwa 0,5', 'about 0.5') },
          { value: 'rate', label: L('etwa 2,5', 'about 2.5'), why: L('Das ist die Rate selbst. Die Schätzungen streuen viel weniger.', 'That is the rate itself. The estimates vary much less.') }
        ],
        answer: 'half',
        layout: 'grid',
        explain: L(T`<p>Etwa 0,5 – und das kannst du vorhersagen: \(N\) ist Poisson-verteilt mit Mittelwert \(\lambda T = 25\), also auch mit Varianz 25 und Standardabweichung 5 Orders. Geteilt durch \(T = 10\): \[\begin{aligned}\operatorname{SD}(\hat\lambda) &= \frac{\sqrt{\lambda T}}{T} \\ &= \sqrt{\frac{\lambda}{T}} = ${tex(L3_SD, 2)}.\end{aligned}\]</p>`,
          T`<p>About 0.5 – and you can predict it: \(N\) is Poisson with mean \(\lambda T = 25\), hence also variance 25 and standard deviation 5 orders. Divided by \(T = 10\): \[\begin{aligned}\operatorname{SD}(\hat\lambda) &= \frac{\sqrt{\lambda T}}{T} \\ &= \sqrt{\frac{\lambda}{T}} = ${tex(L3_SD, 2)}.\end{aligned}\]</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>In der Praxis kennst du \(\lambda\) nicht und setzt deine Zählung ein. Das ergibt den <strong>Standardfehler</strong> \[\text{SE} = \frac{\sqrt N}{T}.\] Du zählst 36 Orders in 9 Minuten. Wie groß ist der Standardfehler, pro Minute?</p>`,
          T`<p>In practice you don’t know \(\lambda\) and plug in your count. This gives the <strong>standard error</strong> \[\text{SE} = \frac{\sqrt N}{T}.\] You count 36 orders in 9 minutes. What is the standard error, per minute?</p>`),
        answer: L3_SE_B,
        unit: PER_MIN,
        percentHint: false,
        mistakes: [
          { value: Math.sqrt(36 / 9), message: L(T`Das ist \(\sqrt{\hat\lambda}\). Teile die Wurzel aus der Anzahl durch \(T\): \(\sqrt{N}/T\).`, T`That is \(\sqrt{\hat\lambda}\). Divide the root of the count by \(T\): \(\sqrt{N}/T\).`) },
          { value: 36 / 81, message: L('Das ist die geschätzte Varianz von λ̂. Der Standardfehler ist ihre Wurzel.', 'That is the estimated variance of λ̂. The standard error is its square root.') },
          { value: 6, message: L('Das ist die Standardabweichung der Anzahl. Teile noch durch T = 9.', 'That is the standard deviation of the count. Divide by T = 9 as well.') }
        ],
        scaffold: {
          body: L('<p>Wie groß ist ungefähr die Standardabweichung einer Poisson-Anzahl um 36?</p>', '<p>Roughly how large is the standard deviation of a Poisson count around 36?</p>'),
          options: [
            { value: 6, label: '6' },
            { value: 36, label: '36', why: L('36 ist die Varianz. Die Standardabweichung ist ihre Wurzel.', '36 is the variance. The standard deviation is its square root.') },
            { value: 18, label: '18', why: L('Die Wurzel, nicht die Hälfte.', 'The square root, not half.') }
          ],
          answer: 6,
          explain: L(T`\(\sqrt{36} = 6\) Orders.`, T`\(\sqrt{36} = 6\) orders.`)
        },
        explain: L(T`<p>\(\sqrt{36}/9 = 6/9 \approx ${tex(L3_SE_B, 3)}\) pro Minute, bei der Schätzung \(\hat\lambda = 4\).</p>`, T`<p>\(\sqrt{36}/9 = 6/9 \approx ${tex(L3_SE_B, 3)}\) per minute, for the estimate \(\hat\lambda = 4\).</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Aus Wahrscheinlichkeit, Level 8 kennst du das 95-%-Intervall: Schätzwert \(\pm\, 1{,}96\) Standardfehler. Für die Rate: \[\hat\lambda \pm 1{,}96\,\frac{\sqrt N}{T}.\] Jede Linie unten ist das Intervall einer 10-minütigen Beobachtung bei wahrer Rate 2,5. Sammle mindestens 100 Intervalle.</p>`,
          T`<p>From Probability level 8 you know the 95% interval: estimate \(\pm\, 1.96\) standard errors. For the rate: \[\hat\lambda \pm 1.96\,\frac{\sqrt N}{T}.\] Each line below is the interval from one 10-minute observation with true rate 2.5. Collect at least 100 intervals.</p>`),
        widget: ciSim,
        explain: L('<p>Die meisten Linien sind grün, einige wenige rot.</p>', '<p>Most lines are green, a few are red.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`Simulation: viele Beobachtungen von je 10 Minuten bei wahrer Rate 2,5 pro Minute; aus jeder wurde das Intervall \(\hat\lambda \pm 1{,}96\,\sqrt N/T\) berechnet und geprüft, ob es 2,5 enthält.`,
          T`Simulation: many observations of 10 minutes each with true rate 2.5 per minute; from each one the interval \(\hat\lambda \pm 1.96\,\sqrt N/T\) was computed and checked for whether it contains 2.5.`),
        body: L('<p>Welcher Anteil der Intervalle hat die wahre Rate überdeckt?</p>', '<p>What share of the intervals covered the true rate?</p>'),
        options: [
          { value: 'most', label: L('Etwa 95 %', 'About 95%') },
          { value: 'all', label: L('Alle – sonst wäre das Verfahren falsch', 'All of them – otherwise the method would be wrong'), why: L('Auch ein korrektes 95-%-Verfahren verfehlt in etwa 5 % der Fälle – das sind die roten Linien.', 'Even a correct 95% method misses in about 5% of cases – those are the red lines.') },
          { value: 'half', label: L('Etwa die Hälfte', 'About half'), why: L('Zähle die roten Linien: Es sind nur wenige.', 'Count the red lines: there are only a few.') }
        ],
        answer: 'most',
        explain: L(T`<p>Die 95 % beschreiben das <em>Verfahren</em>: Über viele Wiederholungen überdecken etwa 95 % der Intervalle die wahre Rate. Ein einzelnes Intervall überdeckt sie oder nicht – zufällig ist das Intervall, nicht \(\lambda\).</p>`,
          T`<p>The 95% describes the <em>method</em>: over many repetitions about 95% of the intervals cover the true rate. A single interval either covers it or not – the interval is random, not \(\lambda\).</p>`)
      },
      {
        type: 'number',
        body: L('<p>Zurück zu deinen 25 Orders in 10 Minuten. Wo liegt die <strong>obere</strong> Grenze des 95-%-Intervalls für die Rate, pro Minute?</p>',
          '<p>Back to your 25 orders in 10 minutes. Where is the <strong>upper</strong> bound of the 95% interval for the rate, per minute?</p>'),
        answer: L3_UP,
        unit: PER_MIN,
        percentHint: false,
        mistakes: [
          { value: L3_EST + L3_SE, message: L('Es fehlt der Faktor 1,96 vor dem Standardfehler.', 'The factor 1.96 in front of the standard error is missing.') },
          { value: L3_LO, message: L('Das ist die untere Grenze.', 'That is the lower bound.') },
          { value: L3_EST + Z * Math.sqrt(L3_N), message: L('Der Standardfehler ist √N geteilt durch T.', 'The standard error is √N divided by T.') }
        ],
        scaffold: {
          body: L('<p>Wie groß ist der Standardfehler bei 25 Orders in 10 Minuten?</p>', '<p>What is the standard error for 25 orders in 10 minutes?</p>'),
          options: [
            { value: 0.5, label: L('0,5', '0.5') },
            { value: 5, label: '5', why: L('Das ist √25. Teile noch durch T = 10.', 'That is √25. Divide by T = 10 as well.') },
            { value: 0.25, label: L('0,25', '0.25'), why: L('Das ist 25/100, die Varianz. Der Standardfehler ist ihre Wurzel.', 'That is 25/100, the variance. The standard error is its square root.') }
          ],
          answer: 0.5,
          explain: L(T`\(\sqrt{25}/10 = 0{,}5\).`, T`\(\sqrt{25}/10 = 0.5\).`)
        },
        explain: L(T`<p>\(2{,}5 + 1{,}96 \cdot 0{,}5 = 2{,}5 + 0{,}98 = ${tex(L3_UP, 2)}\). Das Intervall reicht von \(${tex(L3_LO, 2)}\) bis \(${tex(L3_UP, 2)}\) – relativ etwa ±40 %. 25 Ereignisse sind weniger Information, als man denkt.</p>`,
          T`<p>\(2.5 + 1.96 \cdot 0.5 = 2.5 + 0.98 = ${tex(L3_UP, 2)}\). The interval runs from \(${tex(L3_LO, 2)}\) to \(${tex(L3_UP, 2)}\) – about ±40% in relative terms. 25 events carry less information than you might think.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Wie lange musst du zuschauen, damit das Intervall nur noch <strong>halb so breit</strong> ist? Mit dem Regler wählst du die Beobachtungsdauer (wahre Rate 2,5). Vergleiche zum Beispiel 10 und 20 Minuten, dann 10 und 40.</p>',
          '<p>How long must you watch for the interval to be only <strong>half as wide</strong>? The slider sets the observation time (true rate 2.5). Compare, say, 10 and 20 minutes, then 10 and 40.</p>'),
        widget: widthCurve,
        options: [
          { value: 'double', label: L('Doppelt so lange', 'Twice as long'), why: L('Bei 20 statt 10 Minuten schrumpft die halbe Breite nur von 0,98 auf etwa 0,69.', 'At 20 instead of 10 minutes the half-width only shrinks from 0.98 to about 0.69.') },
          { value: 'four', label: L('Viermal so lange', 'Four times as long') },
          { value: 'root', label: L('Etwa 1,4-mal so lange', 'About 1.4 times as long'), why: L('Andersherum: Die Breite schrumpft mit der Wurzel der Zeit, also braucht es das Quadrat des Faktors.', 'The other way round: the width shrinks with the square root of the time, so you need the square of the factor.') }
        ],
        answer: 'four',
        explain: L(T`<p>Die halbe Breite \(1{,}96\sqrt{\lambda/T}\) schrumpft wie \(1/\sqrt T\): Halbe Breite kostet die vierfache Zeit. Anders gesagt: Die relative halbe Breite \(1{,}96/\sqrt N\) hängt nur an der Zahl der Ereignisse. Deshalb war Ben mit zehnmal so vielen Orders etwa \(\sqrt{10} \approx 3{,}2\)-mal genauer als Anna.</p>`,
          T`<p>The half-width \(1.96\sqrt{\lambda/T}\) shrinks like \(1/\sqrt T\): half the width costs four times the time. Put differently: the relative half-width \(1.96/\sqrt N\) depends only on the number of events. That is why Ben, with ten times as many orders, was about \(\sqrt{10} \approx 3.2\) times more precise than Anna.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Du zählst 64 Fills an deiner Quote in 16 Minuten. Wo liegt die <strong>untere</strong> Grenze des 95-%-Intervalls für deine Fill-Rate, pro Minute?</p>',
          '<p>You count 64 fills at your quote in 16 minutes. Where is the <strong>lower</strong> bound of the 95% interval for your fill rate, per minute?</p>'),
        answer: L3_NH_A,
        unit: PER_MIN,
        percentHint: false,
        mistakes: [
          { value: 4 + Z * 0.5, message: L('Das ist die obere Grenze.', 'That is the upper bound.') },
          { value: 4 - 0.5, message: L('Es fehlt der Faktor 1,96.', 'The factor 1.96 is missing.') },
          { value: 4 - Z * 2, message: L(T`Der Standardfehler ist \(\sqrt{N}/T = 8/16\), nicht \(\sqrt{\hat\lambda}\).`, T`The standard error is \(\sqrt{N}/T = 8/16\), not \(\sqrt{\hat\lambda}\).`) }
        ],
        explain: L(T`<p>\(\hat\lambda = 64/16 = 4\), \(\text{SE} = 8/16 = 0{,}5\): \(4 - 1{,}96 \cdot 0{,}5 = ${tex(L3_NH_A, 2)}\) Fills pro Minute.</p>`,
          T`<p>\(\hat\lambda = 64/16 = 4\), \(\text{SE} = 8/16 = 0.5\): \(4 - 1.96 \cdot 0.5 = ${tex(L3_NH_A, 2)}\) fills per minute.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Nach 15 Minuten hat dein Intervall für die Rate eine halbe Breite von ±0,6 pro Minute. Wie viele Minuten musst du <strong>insgesamt</strong> beobachten, damit es nur noch ±0,2 sind?</p>',
          '<p>After 15 minutes your interval for the rate has a half-width of ±0.6 per minute. How many minutes must you observe <strong>in total</strong> to get it down to ±0.2?</p>'),
        answer: L3_NH_B,
        unit: L('Minuten', 'minutes'),
        percentHint: false,
        mistakes: [
          { value: 45, message: L('Die Breite schrumpft nur mit der Wurzel der Zeit: Ein Drittel der Breite braucht die neunfache Zeit.', 'The width only shrinks with the square root of the time: a third of the width needs nine times the time.') },
          { value: L3_NH_B - 15, message: L('Das ist die zusätzliche Zeit. Gefragt ist die Gesamtdauer.', 'That is the additional time. The question asks for the total.') }
        ],
        explain: L(T`<p>Ein Drittel der Breite verlangt \(3^2 = 9\)-mal so viel Zeit: \(15 \cdot 9 = ${tex(L3_NH_B, 0)}\) Minuten. Und Vorsicht: Mehr Zeit hilft nur, wenn sie repräsentativ ist. Wer nur in der lebhaften Eröffnung zählt, schätzt sehr genau die falsche Rate.</p>`,
          T`<p>A third of the width needs \(3^2 = 9\) times the time: \(15 \cdot 9 = ${tex(L3_NH_B, 0)}\) minutes. And beware: more time only helps if it is representative. If you count only during the busy open, you estimate the wrong rate very precisely.</p>`)
      }
    ]
  });

  // =====================================================================
  // Lesson 4: Is it Poisson?
  // =====================================================================

  // Fixed sample for the opening question (the same draws as in the deep-dive lesson):
  // all three sequences have 31 arrivals; gap CV 1.79 clustered, 0.50 regular, 0.96 Poisson.
  const PREDICT_SEED = 89;
  const D_BAND = 2 * Math.sqrt(2 / 59);
  const L4_D = 9.2 / 4;
  const L4_CV = 34 / 20;
  const L4_NH_A = 30 / 12;

  function threeSequences(el) {
    const rng = R.createRng(PREDICT_SEED);
    const clustered = R.hawkesArrivals(rng, 1.2, 0.6, 3, 10);
    const regular = R.gammaRenewalArrivals(rng, 3, 4, 10);
    const poisson = R.poissonArrivals(rng, 3, 10);
    SL.timeline(chartBox(el), [
      { times: regular, label: L('Folge A', 'Sequence A'), cls: 'c-emp' },
      { times: poisson, label: L('Folge B', 'Sequence B'), cls: 'c-emp' },
      { times: clustered, label: L('Folge C', 'Sequence C'), cls: 'c-emp' }
    ], 10, { xLabel: TIME_AXIS, rowHeight: 44 });
  }

  // Three models with the same mean rate of 3 per minute.
  const MODELS = {
    poisson: { label: 'Poisson', sim: (rng) => R.poissonArrivals(rng, 3, 60) },
    clustered: { label: L('gebündelt', 'clustered'), sim: (rng) => R.hawkesArrivals(rng, 1.2, 0.6, 3, 60) },
    regular: { label: L('regelmäßig', 'regular'), sim: (rng) => R.gammaRenewalArrivals(rng, 3, 4, 60) }
  };

  function verdictD(d) {
    if (d > 1 + D_BAND) return L('deutlich über 1', 'clearly above 1');
    if (d < 1 - D_BAND) return L('deutlich unter 1', 'clearly below 1');
    return L('im Poisson-Bereich', 'within the Poisson range');
  }

  // Data from one of three models: the first 20 minutes, the counts per minute over time, and D.
  function diagnosticsSim(el, api) {
    const TARGET = 3;
    let model = 'poisson';
    let runs = 0;
    let times = null;
    const seg = SL.ui.segmented({
      label: L('Modell', 'Model'),
      value: model,
      options: Object.keys(MODELS).map((k) => ({ value: k, label: MODELS[k].label })),
      onChange: (v) => { model = v; generate(); }
    });
    const lineBox = h('div', { class: 'chart-wrap' });
    const countsBox = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const goal = h('p', { class: 'sim-goal' });
    el.append(seg.el,
      h('div', { class: 'sim-buttons' }, SL.ui.button(L('Neue Daten (60 Minuten)', 'New data (60 minutes)'), () => generate(), 'btn-primary')),
      h('div', { class: 'chart-title' }, L('Die ersten 20 Minuten', 'The first 20 minutes')), lineBox,
      h('div', { class: 'chart-title' }, L('Anzahl pro Minute im Zeitverlauf', 'Count per minute over time')), countsBox,
      stats, goal);

    function generate() {
      times = MODELS[model].sim(api.rng);
      runs += 1;
      draw();
      if (runs >= TARGET) api.done();
    }

    function draw() {
      drawStreams(lineBox, [{ label: MODELS[model].label, times: times ? before(times, 20) : [], cls: 'c-emp' }], 20);
      if (!times) {
        clear(countsBox);
        stats.textContent = L('Noch keine Daten – wähle ein Modell und erzeuge Daten.', 'No data yet – choose a model and generate data.');
      } else {
        const counts = S.countsPerWindow(times, 60, 1);
        drawCountsOverTime(countsBox, counts, 1);
        const d = S.dispersionIndex(counts);
        stats.textContent = L(times.length + ' Orders; im Mittel ' + num(S.mean(counts), 2) + ' pro Minute; D = ' + num(d, 2) + ', ' + verdictD(d) + ' (Poisson-Bereich ' + num(1 - D_BAND, 2) + ' bis ' + num(1 + D_BAND, 2) + ')',
          times.length + ' orders; ' + num(S.mean(counts), 2) + ' per minute on average; D = ' + num(d, 2) + ', ' + verdictD(d) + ' (Poisson range ' + num(1 - D_BAND, 2) + ' to ' + num(1 + D_BAND, 2) + ')');
      }
      goal.textContent = runs < TARGET
        ? L('Noch ' + (TARGET - runs) + (TARGET - runs === 1 ? ' Datensatz' : ' Datensätze') + ' bis zum Ziel.', (TARGET - runs) + (TARGET - runs === 1 ? ' more data set' : ' more data sets') + ' to reach the goal.')
        : L('Ziel erreicht.', 'Goal reached.');
    }
    draw();
  }

  SL.registerCardLesson({
    id: 'sp3-pruefen',
    area: AREA,
    level: 3,
    order: 4,
    title: L('Ist es Poisson?', 'Is it Poisson?'),
    minutes: 11,
    cards: [
      {
        type: 'predict',
        body: L('<p>Unten siehst du drei Folgen von Order-Ankünften über 10 Minuten, alle mit etwa 3 Orders pro Minute. <strong>Genau eine</strong> stammt aus einem Poisson-Prozess. Welche?</p>',
          '<p>Below are three sequences of order arrivals over 10 minutes, all with about 3 orders per minute. <strong>Exactly one</strong> comes from a Poisson process. Which one?</p>'),
        widget: threeSequences,
        options: [
          { value: 'A', label: L('Folge A', 'Sequence A'), why: L('Viele tippen auf A, weil die Punkte so schön gleichmäßig liegen. Gerade das verrät sie: Echter Poisson-Zufall bildet Klumpen und Lücken.', 'Many go for A because the points are spread so nicely. Exactly that gives it away: genuine Poisson randomness forms clumps and gaps.') },
          { value: 'B', label: L('Folge B', 'Sequence B'), why: L('Gut gesehen – B hat Klumpen und Lücken, wie echter Zufall.', 'Well spotted – B has clumps and gaps, like genuine randomness.') },
          { value: 'C', label: L('Folge C', 'Sequence C'), why: L('C ist sehr stark gebündelt: dichte Schübe, dazwischen lange Pausen.', 'C is very strongly clustered: dense bursts with long pauses in between.') }
        ],
        layout: 'grid',
        explain: L('<p>Auflösung: A ist regelmäßiger als Poisson, B ist Poisson, C ist gebündelt. Mit bloßem Auge ist das schwer – deshalb lernst du jetzt zwei Kennzahlen.</p>',
          '<p>The answer: A is more regular than Poisson, B is Poisson, C is clustered. By eye this is hard – which is why you’ll now learn two statistics.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Erinnere dich an die Poisson-Verteilung: Wie hängen Mittelwert und Varianz der Anzahl in einem Zeitfenster zusammen?</p>',
          '<p>Remember the Poisson distribution: how are the mean and the variance of the count in a time window related?</p>'),
        options: [
          { value: 'equal', label: L('Sie sind gleich', 'They are equal') },
          { value: 'square', label: L('Die Varianz ist das Quadrat des Mittelwerts', 'The variance is the square of the mean'), why: L('Bei Poisson(λt) ist die Varianz λt – nicht (λt)².', 'For Poisson(λt) the variance is λt – not (λt)².') },
          { value: 'zero', label: L('Die Varianz ist fast 0', 'The variance is almost 0'), why: L('Poisson-Anzahlen schwanken deutlich: Die Standardabweichung ist √(λt).', 'Poisson counts vary noticeably: the standard deviation is √(λt).') }
        ],
        answer: 'equal',
        explain: L(T`<p>\(E[N] = \operatorname{Var}(N) = \lambda t\). Für Zählungen in vielen gleich langen Fenstern sollte das Verhältnis \[D = \frac{s^2}{\bar x}\] also nahe 1 liegen. \(D\) heißt <strong>Dispersionsindex</strong>.</p>`,
          T`<p>\(E[N] = \operatorname{Var}(N) = \lambda t\). For counts in many windows of equal length, the ratio \[D = \frac{s^2}{\bar x}\] should therefore be close to 1. \(D\) is called the <strong>index of dispersion</strong>.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Eine Kollegin zählt Orders in 60 Ein-Minuten-Fenstern: Mittelwert \(\bar x = 4\), Stichprobenvarianz \(s^2 = 9{,}2\). Wie groß ist \(D\)?</p>`,
          T`<p>A colleague counts orders in 60 one-minute windows: mean \(\bar x = 4\), sample variance \(s^2 = 9.2\). What is \(D\)?</p>`),
        answer: L4_D,
        percentHint: false,
        mistakes: [
          { value: 4 / 9.2, message: L('Andersherum: Varianz geteilt durch Mittelwert.', 'The other way round: variance divided by mean.') },
          { value: 9.2 - 4, message: L('D ist ein Verhältnis, keine Differenz.', 'D is a ratio, not a difference.') },
          { value: 9.2 / 16, message: L('Der Mittelwert wird nicht quadriert.', 'The mean is not squared.') }
        ],
        scaffold: {
          body: L('<p>Welchen Wert von D erwartest du bei Poisson-Zählungen?</p>', '<p>What value of D do you expect for Poisson counts?</p>'),
          options: [
            { value: 1, label: L('etwa 1', 'about 1') },
            { value: 0, label: L('etwa 0', 'about 0'), why: L('Dann hätten die Zählungen keine Varianz.', 'Then the counts would have no variance.') },
            { value: 4, label: L('etwa 4, der Mittelwert', 'about 4, the mean'), why: L('Die Varianz wäre etwa 4 – D teilt sie durch den Mittelwert.', 'The variance would be about 4 – D divides it by the mean.') }
          ],
          answer: 1,
          explain: L('Varianz und Mittelwert sind bei Poisson gleich, ihr Verhältnis ist 1.', 'For Poisson, variance and mean are equal, so their ratio is 1.')
        },
        explain: L(T`<p>\(D = 9{,}2/4 = ${tex(L4_D, 2)}\) – die Zählungen streuen mehr als doppelt so stark, wie es bei Poisson zu erwarten wäre.</p>`,
          T`<p>\(D = 9.2/4 = ${tex(L4_D, 2)}\) – the counts vary more than twice as much as Poisson would lead you to expect.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Auch echte Poisson-Daten wackeln: Bei 60 Fenstern landet D fast immer zwischen etwa ' + num(1 - D_BAND, 2) + ' und ' + num(1 + D_BAND, 2) + '. Deine Kollegin hat D = ' + num(L4_D, 2) + '. Was schließt du?</p>',
          '<p>Genuine Poisson data wobble too: with 60 windows, D almost always lands between about ' + num(1 - D_BAND, 2) + ' and ' + num(1 + D_BAND, 2) + '. Your colleague has D = ' + num(L4_D, 2) + '. What do you conclude?</p>'),
        options: [
          { value: 'over', label: L('Die Zählungen streuen zu stark für einen Poisson-Prozess mit konstanter Rate', 'The counts vary too much for a Poisson process with a constant rate') },
          { value: 'fine', label: L('Passt zu Poisson – Zufall eben', 'Fits Poisson – just chance'), why: L(num(L4_D, 2) + ' liegt weit außerhalb des Bereichs, in dem Poisson-Daten fast immer landen.', num(L4_D, 2) + ' lies far outside the range where Poisson data almost always land.') },
          { value: 'regular', label: L('Die Ankünfte sind regelmäßiger als Poisson', 'The arrivals are more regular than Poisson'), why: L('Regelmäßige Ankünfte hätten D < 1: Ihre Zählungen schwanken weniger, nicht mehr.', 'Regular arrivals would have D < 1: their counts vary less, not more.') }
        ],
        answer: 'over',
        scaffold: {
          body: L('<p>Liegt ' + num(L4_D, 2) + ' im Bereich von ' + num(1 - D_BAND, 2) + ' bis ' + num(1 + D_BAND, 2) + '?</p>', '<p>Does ' + num(L4_D, 2) + ' lie in the range from ' + num(1 - D_BAND, 2) + ' to ' + num(1 + D_BAND, 2) + '?</p>'),
          options: [
            { value: 'no', label: L('Nein, weit darüber', 'No, far above it') },
            { value: 'yes', label: L('Ja', 'Yes'), why: L('Die obere Grenze ist ' + num(1 + D_BAND, 2) + '.', 'The upper end is ' + num(1 + D_BAND, 2) + '.') }
          ],
          answer: 'no',
          explain: L('So viel Streuung ist bei Poisson kaum möglich.', 'That much spread is hardly possible for Poisson.')
        },
        explain: L('<p>Kleine Abweichungen von 1 sind Zufall. Liegt D aber deutlich über dem Poisson-Bereich, spricht das für <strong>Überdispersion</strong>: mehr Schwankung, als ein Poisson-Prozess mit konstanter Rate erzeugt. Typische Ursachen sind gebündelte Ankünfte oder eine Rate, die sich ändert.</p>',
          '<p>Small deviations from 1 are chance. But a D clearly above the Poisson range points to <strong>overdispersion</strong>: more variation than a Poisson process with a constant rate produces. Typical causes are clustered arrivals or a rate that changes.</p>')
      },
      {
        type: 'sim',
        body: L('<p>Erzeuge Daten aus drei Modellen mit derselben mittleren Rate, 3 pro Minute über 60 Minuten, und vergleiche. Oben die ersten 20 Minuten, darunter die Anzahl pro Minute im Zeitverlauf und der Dispersionsindex D. Probiere jedes Modell mindestens einmal.</p>',
          '<p>Generate data from three models with the same mean rate, 3 per minute over 60 minutes, and compare. At the top the first 20 minutes, below the count per minute over time and the index of dispersion D. Try each model at least once.</p>'),
        widget: diagnosticsSim,
        explain: L('<p>Gleiche mittlere Rate, aber ganz verschiedene Streuung.</p>', '<p>The same mean rate, but very different variation.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`Simulation: drei Modelle mit derselben mittleren Rate von 3 Orders pro Minute, je 60 Minuten – Poisson, gebündelt und regelmäßig; für jedes wurde der Dispersionsindex \(D = s^2/\bar x\) der 60 Minutenzählungen berechnet; bei Poisson-Daten liegt D fast immer zwischen etwa ${num(1 - D_BAND, 2)} und ${num(1 + D_BAND, 2)} (Poisson-Bereich).`,
          T`Simulation: three models with the same mean rate of 3 orders per minute, 60 minutes each – Poisson, clustered and regular; for each one the index of dispersion \(D = s^2/\bar x\) of the 60 minute counts was computed; for Poisson data D almost always lies between about ${num(1 - D_BAND, 2)} and ${num(1 + D_BAND, 2)} (the Poisson range).`),
        body: L('<p>Bei welchem Modell lag D deutlich über dem Poisson-Bereich?</p>', '<p>For which model was D clearly above the Poisson range?</p>'),
        options: [
          { value: 'clustered', label: L('gebündelt', 'clustered') },
          { value: 'regular', label: L('regelmäßig', 'regular'), why: L('Schau noch einmal: Beim regelmäßigen Modell war D kleiner als 1.', 'Look again: for the regular model D was below 1.') },
          { value: 'poisson', label: 'Poisson', why: L('Poisson-Daten landen fast immer im Poisson-Bereich.', 'Poisson data almost always land within the Poisson range.') }
        ],
        answer: 'clustered',
        layout: 'grid',
        explain: L('<p>Gebündelte Ankünfte erzeugen Minuten mit sehr vielen und Minuten mit sehr wenigen Orders. Im Zeitverlauf siehst du unregelmäßige Spitzen.</p>',
          '<p>Clustered arrivals produce minutes with very many and minutes with very few orders. Over time you see irregular spikes.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`Simulation: drei Modelle mit derselben mittleren Rate von 3 Orders pro Minute, je 60 Minuten – Poisson, gebündelt und regelmäßig; für jedes wurde der Dispersionsindex \(D = s^2/\bar x\) der 60 Minutenzählungen berechnet; bei Poisson-Daten liegt D fast immer zwischen etwa ${num(1 - D_BAND, 2)} und ${num(1 + D_BAND, 2)} (Poisson-Bereich).`,
          T`Simulation: three models with the same mean rate of 3 orders per minute, 60 minutes each – Poisson, clustered and regular; for each one the index of dispersion \(D = s^2/\bar x\) of the 60 minute counts was computed; for Poisson data D almost always lies between about ${num(1 - D_BAND, 2)} and ${num(1 + D_BAND, 2)} (the Poisson range).`),
        body: L('<p>Und was zeigte das regelmäßige Modell?</p>', '<p>And what did the regular model show?</p>'),
        options: [
          { value: 'below', label: L('D lag unter 1 – die Zählungen schwanken weniger als bei Poisson', 'D was below 1 – the counts vary less than for Poisson') },
          { value: 'one', label: L('D lag bei 1 – regelmäßig heißt ja Poisson', 'D was about 1 – regular means Poisson, after all'), why: L('Poisson heißt gerade nicht regelmäßig: Klumpen und Lücken gehören dazu.', 'Poisson means precisely not regular: clumps and gaps are part of it.') },
          { value: 'none', label: L('D war 0 – es gibt gar keinen Zufall mehr', 'D was 0 – there is no randomness left'), why: L('Die Zählungen schwankten noch, nur weniger. Regelmäßig heißt nicht deterministisch.', 'The counts still varied, just less. Regular does not mean deterministic.') }
        ],
        answer: 'below',
        explain: L('<p>D deutlich unter dem Poisson-Bereich spricht für <strong>Unterdispersion</strong>. Die Ankünfte sind dabei immer noch zufällig, nur regelmäßiger als bei Poisson: Ihre Abstände streuen weniger als exponentielle (hier Gamma-verteilte Abstände).</p>',
          '<p>A D clearly below the Poisson range points to <strong>underdispersion</strong>. The arrivals are still random, just more regular than Poisson: their gaps vary less than exponential ones (here gamma-distributed gaps).</p>')
      },
      {
        type: 'number',
        body: L(T`<p>Ein zweiter Blick gilt den Abständen. Bei exponentiellen Abständen ist die Standardabweichung so groß wie der Mittelwert (beide \(1/\lambda\)). Ihr Verhältnis, der <strong>Variationskoeffizient</strong> \(\mathrm{CV} = s/\bar x\), ist bei Poisson also 1.</p><p>Gemessen: mittlerer Abstand 20 s, Standardabweichung 34 s. Wie groß ist CV?</p>`,
          T`<p>A second look goes to the gaps. For exponential gaps the standard deviation equals the mean (both \(1/\lambda\)). Their ratio, the <strong>coefficient of variation</strong> \(\mathrm{CV} = s/\bar x\), is therefore 1 for Poisson.</p><p>Measured: mean gap 20 s, standard deviation 34 s. What is the CV?</p>`),
        answer: L4_CV,
        percentHint: false,
        mistakes: [
          { value: 20 / 34, message: L('Andersherum: Standardabweichung geteilt durch Mittelwert.', 'The other way round: standard deviation divided by mean.') },
          { value: 14, message: L('CV ist ein Verhältnis, keine Differenz.', 'The CV is a ratio, not a difference.') }
        ],
        scaffold: {
          body: L('<p>Was steht im Zähler des Variationskoeffizienten?</p>', '<p>What goes in the numerator of the coefficient of variation?</p>'),
          options: [
            { value: 'sd', label: L('die Standardabweichung, 34 s', 'the standard deviation, 34 s') },
            { value: 'mean', label: L('der Mittelwert, 20 s', 'the mean, 20 s'), why: L(T`\(\mathrm{CV} = s/\bar x\): Der Mittelwert steht im Nenner.`, T`\(\mathrm{CV} = s/\bar x\): the mean goes in the denominator.`) }
          ],
          answer: 'sd',
          explain: L('Und der Mittelwert im Nenner.', 'And the mean in the denominator.')
        },
        explain: L(T`<p>\(\mathrm{CV} = 34/20 = ${tex(L4_CV, 2)} > 1\): Die Abstände streuen stärker als exponentielle – viele sehr kurze, einige sehr lange. Das passt zu Bündelung. Regelmäßige Ankünfte hätten \(\mathrm{CV} < 1\).</p>`,
          T`<p>\(\mathrm{CV} = 34/20 = ${tex(L4_CV, 2)} > 1\): the gaps vary more than exponential ones – many very short, some very long. That fits clustering. Regular arrivals would have \(\mathrm{CV} < 1\).</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Ein Kollege will sein Market-Making-Modell mit konstanter Poisson-Rate kalibrieren. In seinen Daten liegen D und CV im Poisson-Bereich. Was folgt daraus?</p>',
          '<p>A colleague wants to calibrate his market-making model with a constant Poisson rate. In his data, D and CV lie within the Poisson range. What follows?</p>'),
        options: [
          { value: 'noReject', label: L('Die Daten geben keinen Grund, das Poisson-Modell zu verwerfen', 'The data give no reason to reject the Poisson model') },
          { value: 'proven', label: L('Die Ankünfte sind sicher ein Poisson-Prozess', 'The arrivals are certainly a Poisson process'), why: L('Kennzahlen können ein Modell nur verwerfen, nie beweisen. Andere Abweichungen könnten unentdeckt bleiben – schau dir auch den Zeitverlauf an.', 'Statistics can only reject a model, never prove it. Other departures could go unnoticed – look at the counts over time too.') },
          { value: 'nothing', label: L('Nichts – Kennzahlen sagen nie etwas', 'Nothing – statistics never tell you anything'), why: L('Liegen sie weit daneben, sprechen sie klar gegen Poisson – wie beim gebündelten Modell.', 'If they are far off, they speak clearly against Poisson – as with the clustered model.') }
        ],
        answer: 'noReject',
        explain: L('<p>Diagnosen können das Poisson-Modell nur <em>verwerfen</em>. Und wer viele Kennzahlen prüft, sieht auch bei echten Poisson-Daten gelegentlich einen Ausreißer.</p>',
          '<p>Diagnostics can only <em>reject</em> the Poisson model. And if you check many statistics, even genuine Poisson data occasionally produce an outlier.</p>')
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Zählungen in 30 Fenstern von je 5 Minuten: Mittelwert 12, Stichprobenvarianz 30. Wie groß ist der Dispersionsindex?</p>',
          '<p>Counts in 30 windows of 5 minutes each: mean 12, sample variance 30. What is the index of dispersion?</p>'),
        answer: L4_NH_A,
        percentHint: false,
        mistakes: [
          { value: 12 / 30, message: L('Andersherum: Varianz geteilt durch Mittelwert.', 'The other way round: variance divided by mean.') },
          { value: 18, message: L('D ist ein Verhältnis, keine Differenz.', 'D is a ratio, not a difference.') },
          { value: 30 / 144, message: L('Der Mittelwert wird nicht quadriert.', 'The mean is not squared.') }
        ],
        explain: L(T`<p>\(D = 30/12 = ${tex(L4_NH_A, 2)}\): deutlich überdispers.</p>`, T`<p>\(D = 30/12 = ${tex(L4_NH_A, 2)}\): clearly overdispersed.</p>`)
      },
      {
        type: 'choice',
        noHelp: true,
        body: L('<p>Neue Daten: Die Abstände haben Mittelwert 15 s und Standardabweichung 7 s, die Minutenzählungen haben D = 0,45. Welches Bild passt?</p>',
          '<p>New data: the gaps have mean 15 s and standard deviation 7 s, the minute counts have D = 0.45. Which picture fits?</p>'),
        options: [
          { value: 'regular', label: L('Regelmäßiger als Poisson', 'More regular than Poisson') },
          { value: 'poisson', label: 'Poisson', why: L('Poisson hätte CV ≈ 1 und D ≈ 1. Hier ist CV = 7/15 ≈ 0,47.', 'Poisson would have CV ≈ 1 and D ≈ 1. Here CV = 7/15 ≈ 0.47.') },
          { value: 'clustered', label: L('Gebündelt', 'Clustered'), why: L('Bündelung zeigt CV > 1 und D > 1 – hier liegen beide unter 1.', 'Clustering shows CV > 1 and D > 1 – here both are below 1.') }
        ],
        answer: 'regular',
        explain: L('<p>CV = 7/15 ≈ 0,47 und D = 0,45 liegen beide deutlich unter 1: Die Ankünfte kommen gleichmäßiger als bei Poisson – zufällig, aber regelmäßiger.</p>',
          '<p>CV = 7/15 ≈ 0.47 and D = 0.45 are both clearly below 1: the arrivals come more evenly than for Poisson – random, but more regular.</p>')
      }
    ]
  });

  // =====================================================================
  // Lesson 5: Why order flow is rarely Poisson
  // =====================================================================

  const L5_COUNT = 6 * 20 + 2 * 40;
  const MU = 1.2;
  const BR = 0.6;
  const L5_CLUSTER = 1 / (1 - BR);
  const L5_LONGRUN = MU * L5_CLUSTER;
  const L5_SE_POI = Math.sqrt(100) / 20;
  const L5_SE = Math.sqrt(3 * 100) / 20;
  const L5_NH_A = 4 * 15 + 1 * 45;
  const L5_NH_B = 4 * (1 - 0.75);

  // A trading day of 8 hours with a U-shaped rate: 2 per minute at the open and the close, 0.5 at midday, 1 on average.
  const DAY = 480;
  const DAYS = 60;
  const uRate = (t) => {
    const x = ((t % DAY) - DAY / 2) / (DAY / 2);
    return 0.5 + 1.5 * x * x;
  };
  let dayCache = null;
  function dayTimes() {
    if (!dayCache) dayCache = R.inhomogeneousArrivals(R.createRng(100), uRate, 2, DAY * DAYS);
    return dayCache;
  }

  // The same daily pattern seen through windows of different lengths, with the index of dispersion over 60 days.
  function dayPattern(el) {
    const times = dayTimes();
    let w = 30;
    const rateBox = h('div', { class: 'chart-wrap' });
    const countsBox = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const seg = SL.ui.segmented({
      label: L('Fensterlänge', 'Window length'),
      value: w,
      options: [{ value: 30, label: L('30 Minuten', '30 minutes') }, { value: 120, label: L('2 Stunden', '2 hours') }, { value: DAY, label: L('1 Tag', '1 day') }],
      onChange: (v) => { w = v; draw(); }
    });
    el.append(h('div', { class: 'chart-title' }, L('Rate über einen Handelstag', 'Rate over one trading day')), rateBox,
      seg.el, h('div', { class: 'chart-title' }, L('Anzahl pro Fenster an den ersten zwei Tagen', 'Count per window on the first two days')), countsBox, stats);
    const curve = range(0, 96).map((i) => [i * 8 / 96, uRate(i * DAY / 96)]);
    SL.Chart(rateBox, { x: [0, 8], y: [0, 2.2], height: 140, xLabel: L('Handelsstunde', 'Trading hour'), yLabel: PER_MIN })
      .line(curve, { cls: 'c-theory' });

    function draw() {
      const all = S.countsPerWindow(times, DAY * DAYS, w);
      const perDay = DAY / w;
      drawCountsOverTime(countsBox, all.slice(0, 2 * perDay), w, { scale: 1 / 60, xLabel: L('Handelsstunde (zwei Tage)', 'Trading hour (two days)') })
        .vline(8, { cls: 'c-muted', label: L('Tag 2', 'day 2') });
      stats.textContent = L('Fenster von ' + (w === DAY ? 'einem Tag' : w === 120 ? '2 Stunden' : '30 Minuten') + '; D über alle ' + DAYS + ' Tage (' + all.length + ' Fenster): ' + num(S.dispersionIndex(all), 2),
        'Windows of ' + (w === DAY ? 'one day' : w === 120 ? '2 hours' : '30 minutes') + '; D over all ' + DAYS + ' days (' + all.length + ' windows): ' + num(S.dispersionIndex(all), 2));
    }
    draw();
  }

  // Self-exciting arrivals with a fixed mean rate of 2 per minute; the slider sets the direct follow-ups per order.
  const BRANCH = [0, 0.3, 0.6, 0.8];
  // Fixed draws with about 60 orders each and a typical index of dispersion (0.90, 1.66, 3.00, 5.07).
  const BRANCH_SEEDS = [16, 31, 173, 40];
  function hawkesWidget(el) {
    let i = 0;
    const lineBox = h('div', { class: 'chart-wrap' });
    const countsBox = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const s = SL.ui.slider({ label: L('Folge-Orders, die jede Order im Mittel direkt auslöst', 'Follow-up orders each order triggers directly, on average'), min: 0, max: BRANCH.length - 1, step: 1, value: 0, format: (k) => num(BRANCH[k], 1), onInput: (k) => { i = k; draw(); } });
    el.append(s.el, h('div', { class: 'chart-title' }, L('30 Minuten', '30 minutes')), lineBox,
      h('div', { class: 'chart-title' }, L('Anzahl pro Minute', 'Count per minute')), countsBox, stats);

    function draw() {
      const n = BRANCH[i];
      const times = R.hawkesArrivals(R.createRng(BRANCH_SEEDS[i]), 2 * (1 - n), n, 3, 30);
      drawStreams(lineBox, [{ label: 'Orders', times, cls: 'c-emp' }], 30);
      const counts = S.countsPerWindow(times, 30, 1);
      drawCountsOverTime(countsBox, counts, 1);
      stats.textContent = L('Mittlere Rate 2 pro Minute; in diesen 30 Minuten ' + times.length + ' Orders; D = ' + num(S.dispersionIndex(counts), 2),
        'Mean rate 2 per minute; ' + times.length + ' orders in these 30 minutes; D = ' + num(S.dispersionIndex(counts), 2));
    }
    draw();
  }

  SL.registerCardLesson({
    id: 'sp3-gruende',
    area: AREA,
    level: 3,
    order: 5,
    title: L('Warum Orderflow selten Poisson ist', 'Why order flow is rarely Poisson'),
    minutes: 11,
    cards: [
      {
        type: 'predict',
        body: L('<p>Ein Handelstag an einer Aktienbörse, von der Eröffnung bis zum Schluss. Wann kommen pro Minute die meisten Marktorders?</p>',
          '<p>A trading day on a stock exchange, from the open to the close. When do the most market orders per minute arrive?</p>'),
        options: [
          { value: 'flat', label: L('Gleichmäßig über den Tag', 'Evenly over the day'), why: L('Dann wäre eine konstante Rate ein gutes Modell. Echte Märkte sehen anders aus.', 'Then a constant rate would be a good model. Real markets look different.') },
          { value: 'u', label: L('Zur Eröffnung und zum Schluss, mittags weniger', 'At the open and the close, less at midday'), why: L('Genau das zeigen die Daten fast aller Börsen.', 'That is exactly what the data of almost all exchanges show.') },
          { value: 'noon', label: L('Mittags am meisten', 'Most at midday'), why: L('Mittags ist es meist am ruhigsten. Hektisch wird es zur Eröffnung, wenn die Nachrichten der Nacht verarbeitet werden, und vor dem Schluss.', 'Midday is usually the quietest. It gets hectic at the open, when the overnight news is processed, and before the close.') }
        ],
        explain: L(T`<p>Typisch ist ein U-förmiges Tagesmuster: hektische Eröffnung, ruhiger Mittag, lebhafter Schluss. Die Rate hängt von der Uhrzeit ab – man schreibt \(\lambda(t)\) statt \(\lambda\).</p>`,
          T`<p>Typical is a U-shaped intraday pattern: a hectic open, a quiet midday, a lively close. The rate depends on the time of day – you write \(\lambda(t)\) instead of \(\lambda\).</p>`)
      },
      {
        type: 'number',
        body: L('<p>Von 9:00 bis 9:20 Uhr kommen Orders mit 6 pro Minute, von 9:20 bis 10:00 Uhr mit 2 pro Minute. Wie viele Orders erwartest du von 9:00 bis 10:00 Uhr?</p>',
          '<p>From 9:00 to 9:20 orders arrive at 6 per minute, from 9:20 to 10:00 at 2 per minute. How many orders do you expect from 9:00 to 10:00?</p>'),
        answer: L5_COUNT,
        tol: COUNT,
        percentHint: false,
        mistakes: [
          { value: 4 * 60, message: L('Die Raten zu mitteln passt nur, wenn beide Phasen gleich lang sind. Hier dauert die ruhige Phase doppelt so lang.', 'Averaging the rates only works if both phases are equally long. Here the quiet phase lasts twice as long.') },
          { value: 8, message: L('Multipliziere jede Rate mit der Dauer ihrer Phase und addiere dann.', 'Multiply each rate by the length of its phase, then add.') }
        ],
        scaffold: {
          body: L('<p>Wie viele Orders erwartest du von 9:00 bis 9:20 Uhr?</p>', '<p>How many orders do you expect from 9:00 to 9:20?</p>'),
          options: [
            { value: 120, label: '120' },
            { value: 6, label: '6', why: L('6 ist die Rate pro Minute. Die Phase dauert 20 Minuten.', '6 is the rate per minute. The phase lasts 20 minutes.') },
            { value: 26, label: '26', why: L('Rate mal Dauer, nicht Rate plus Dauer.', 'Rate times duration, not rate plus duration.') }
          ],
          answer: 120,
          explain: L(T`\(6 \cdot 20 = 120\). Danach kommen \(2 \cdot 40\) dazu.`, T`\(6 \cdot 20 = 120\). Then \(2 \cdot 40\) more.`)
        },
        explain: L(T`<p>\(6 \cdot 20 + 2 \cdot 40 = 120 + 80 = 200\) – die Fläche unter der Kurve \(\lambda(t)\). In jedem festen Fenster bleibt die Anzahl Poisson-verteilt, mit dieser Fläche als Mittelwert. Das ist ein <strong>inhomogener Poisson-Prozess</strong>.</p>`,
          T`<p>\(6 \cdot 20 + 2 \cdot 40 = 120 + 80 = 200\) – the area under the curve \(\lambda(t)\). In every fixed window the count stays Poisson, with this area as its mean. This is an <strong>inhomogeneous Poisson process</strong>.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Hier sind 60 simulierte Handelstage mit demselben U-förmigen Muster (8 Stunden, im Mittel 1 Order pro Minute). Du zählst Orders in Fenstern und berechnest D über alle Fenster. Probiere die Fensterlängen aus: Bei welcher liegt D nahe 1?</p>',
          '<p>Here are 60 simulated trading days with the same U-shaped pattern (8 hours, 1 order per minute on average). You count orders in windows and compute D over all windows. Try the window lengths: for which one is D close to 1?</p>'),
        widget: dayPattern,
        options: [
          { value: 'm30', label: L('30 Minuten', '30 minutes'), why: L('Bei 30 Minuten liegen manche Fenster in der hektischen Eröffnung, andere im ruhigen Mittag – D ist deutlich größer als 1.', 'With 30 minutes, some windows fall in the hectic open, others in the quiet midday – D is clearly above 1.') },
          { value: 'h2', label: L('2 Stunden', '2 hours'), why: L('Auch hier unterscheiden sich die Fenster stark: Eröffnung und Schluss gegen Mittag.', 'Here too the windows differ a lot: open and close versus midday.') },
          { value: 'day', label: L('1 Tag', '1 day') }
        ],
        answer: 'day',
        layout: 'grid',
        explain: L('<p>Mit ganzen Tagen als Fenstern enthält jedes Fenster das komplette Muster. Alle Fenster haben denselben Erwartungswert, und D landet nahe 1 – obwohl die Rate alles andere als konstant ist.</p>',
          '<p>With whole days as windows, every window contains the complete pattern. All windows have the same expected count, and D lands close to 1 – even though the rate is anything but constant.</p>')
      },
      {
        type: 'choice',
        given: L(T`Die Handelstage haben ein U-förmiges Ankunftsmuster. Der Dispersionsindex \(D\) lag bei 30-Minuten- und 2-Stunden-Fenstern deutlich über 1, bei ganzen Tagen nahe 1.`,
          T`The trading days have a U-shaped arrival pattern. The dispersion index \(D\) was clearly above 1 for 30-minute and 2-hour windows and close to 1 for whole days.`),
        body: L('<p>Was lernst du daraus für die Prüfung auf Poisson?</p>', '<p>What does this teach you about checking for Poisson?</p>'),
        options: [
          { value: 'look', label: L('D hängt von der Fensterlänge ab – prüfe mehrere Längen und schau dir den Zeitverlauf an', 'D depends on the window length – check several lengths and look at the counts over time') },
          { value: 'days', label: L('Am besten immer ganze Tage als Fenster nehmen', 'Always use whole days as windows'), why: L('Dann verschwindet das Tagesmuster aus D – du würdest eine stark schwankende Rate übersehen.', 'Then the intraday pattern disappears from D – you would miss a strongly varying rate.') },
          { value: 'useless', label: L('D ist für Tagesmuster nutzlos', 'D is useless for intraday patterns'), why: L('Bei kürzeren Fenstern zeigt D das Muster deutlich. Man muss die Fensterlänge nur bewusst wählen.', 'With shorter windows D shows the pattern clearly. You just have to choose the window length deliberately.') }
        ],
        answer: 'look',
        explain: L('<p>Ein festes Tagesmuster verschwindet aus D, sobald jedes Fenster ganze Perioden umfasst. Der Zeitverlauf der Zählungen zeigt es dagegen sofort.</p>',
          '<p>A fixed intraday pattern disappears from D as soon as every window covers whole periods. The counts over time, on the other hand, show it at once.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Zweiter Grund: <strong>Selbsterregung</strong>. Algorithmen reagieren aufeinander, große Orders werden in viele kleine zerlegt – eine Order zieht weitere nach sich. Mit dem Regler stellst du ein, wie viele Folge-Orders jede Order im Mittel direkt auslöst; die mittlere Rate bleibt 2 pro Minute. Was ändert sich, wenn du den Regler erhöhst?</p>',
          '<p>Second reason: <strong>self-excitation</strong>. Algorithms react to each other, large orders are split into many small ones – one order triggers others. The slider sets how many follow-up orders each order triggers directly on average; the mean rate stays at 2 per minute. What changes as you raise the slider?</p>'),
        widget: hawkesWidget,
        options: [
          { value: 'bursts', label: L('Die Orders kommen in Schüben, mit langen Pausen dazwischen', 'The orders come in bursts, with long pauses in between') },
          { value: 'more', label: L('Es kommen insgesamt deutlich mehr Orders', 'Many more orders arrive overall'), why: L('Die mittlere Rate ist fest auf 2 pro Minute eingestellt – es ändert sich, wie sich die Orders über die Zeit verteilen.', 'The mean rate is fixed at 2 per minute – what changes is how the orders spread over time.') },
          { value: 'regular', label: L('Die Orders kommen gleichmäßiger', 'The orders come more evenly'), why: L('Schau auf die Anzahl pro Minute: Die Spitzen werden höher, die Lücken länger.', 'Look at the count per minute: the peaks get higher, the gaps longer.') }
        ],
        answer: 'bursts',
        explain: L('<p>Das ist ein <strong>Hawkes-Prozess</strong>: Jede Ankunft erhöht kurzzeitig die Rate. Ergebnis: Schübe, D > 1 und CV > 1 – das gebündelte Modell aus der letzten Lektion.</p>',
          '<p>This is a <strong>Hawkes process</strong>: every arrival briefly raises the rate. The result: bursts, D > 1 and CV > 1 – the clustered model from the last lesson.</p>')
      },
      {
        type: 'number',
        body: L('<p>In einem Hawkes-Modell kommen „spontane“ Orders mit 1,2 pro Minute. Jede Order löst im Mittel 0,6 Folge-Orders direkt aus, jede davon wieder 0,6 und so weiter. Wie viele Orders kommen langfristig pro Minute?</p>',
          '<p>In a Hawkes model, “spontaneous” orders arrive at 1.2 per minute. Each order directly triggers 0.6 follow-up orders on average, each of those again 0.6, and so on. How many orders arrive per minute in the long run?</p>'),
        answer: L5_LONGRUN,
        unit: PER_MIN,
        percentHint: false,
        mistakes: [
          { value: MU * (1 + BR), message: L('Das zählt nur die direkten Folge-Orders. Auch die Folge-Orders lösen wieder welche aus.', 'That counts only the direct follow-ups. The follow-ups trigger further orders too.') },
          { value: MU * BR, message: L('Das sind nur die direkten Folge-Orders der spontanen Orders, ohne die spontanen selbst.', 'Those are only the direct follow-ups of the spontaneous orders, without the spontaneous ones themselves.') },
          { value: MU, message: L('Das sind nur die spontanen Orders.', 'Those are only the spontaneous orders.') }
        ],
        scaffold: {
          body: L(T`<p>Eine spontane Order samt allen Nachkommen: Wie viele Orders sind das im Mittel? Denk an die geometrische Reihe \(1 + 0{,}6 + 0{,}6^2 + \dots\)</p>`,
            T`<p>One spontaneous order with all its descendants: how many orders is that on average? Think of the geometric series \(1 + 0.6 + 0.6^2 + \dots\)</p>`),
          options: [
            { value: 2.5, label: L('2,5', '2.5') },
            { value: 1.6, label: L('1,6', '1.6'), why: L('Das zählt nur eine Generation von Folge-Orders.', 'That counts only one generation of follow-ups.') },
            { value: 'inf', label: L('unendlich viele', 'infinitely many'), why: L('Die Reihe konvergiert, weil 0,6 < 1 ist.', 'The series converges because 0.6 < 1.') }
          ],
          answer: 2.5,
          explain: L(T`\(\frac{1}{1 - 0{,}6} = 2{,}5\).`, T`\(\frac{1}{1 - 0.6} = 2.5\).`)
        },
        explain: L(T`<p>\(1 + 0{,}6 + 0{,}6^2 + \dots = \frac{1}{1-0{,}6} = 2{,}5\) Orders je spontaner Order, also \(1{,}2 \cdot 2{,}5 = ${tex(L5_LONGRUN, 2)}\) pro Minute. Löste jede Order im Mittel eine oder mehr Folge-Orders aus, würde der Strom explodieren.</p>`,
          T`<p>\(1 + 0.6 + 0.6^2 + \dots = \frac{1}{1-0.6} = 2.5\) orders per spontaneous order, so \(1.2 \cdot 2.5 = ${tex(L5_LONGRUN, 2)}\) per minute. If each order triggered one or more follow-ups on average, the stream would explode.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Dritter Grund: <strong>Zustandsabhängigkeit</strong> – die Rate hängt vom aktuellen Zustand des Marktes ab. Welches Beispiel ist eine Zustandsabhängigkeit?</p>',
          '<p>Third reason: <strong>state dependence</strong> – the rate depends on the current state of the market. Which example is a state dependence?</p>'),
        options: [
          { value: 'spread', label: L('Bei engem Spread und kurzer Warteschlange kommen mehr Marktorders', 'With a tight spread and a short queue, more market orders arrive') },
          { value: 'open', label: L('Kurz nach der Eröffnung kommen mehr Orders', 'Shortly after the open, more orders arrive'), why: L(T`Das hängt an der Uhrzeit – ein Tagesmuster \(\lambda(t)\).`, T`That depends on the clock – an intraday pattern \(\lambda(t)\).`) },
          { value: 'trigger', label: L('Jede Order zieht weitere nach sich', 'Every order triggers further ones'), why: L('Das ist Selbsterregung: Die Rate hängt von den eigenen vergangenen Ankünften ab.', 'That is self-excitation: the rate depends on the stream’s own past arrivals.') }
        ],
        answer: 'spread',
        explain: L('<p>Die Rate hängt dann von Spread, Warteschlangen, Volatilität oder der letzten Preisbewegung ab – Größen, die sich selbst zufällig ändern. Auch Nachrichten verschieben die Rate sprunghaft.</p>',
          '<p>The rate then depends on the spread, the queues, volatility or the last price move – quantities that themselves change at random. News also shifts the rate abruptly.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Ein Market Maker beobachtet: Nach jedem großen Trade folgt ein Schwall weiterer Orders, ganz gleich zu welcher Uhrzeit. Welche Erweiterung des Poisson-Modells passt?</p>',
          '<p>A market maker observes: after every large trade a burst of further orders follows, whatever the time of day. Which extension of the Poisson model fits?</p>'),
        options: [
          { value: 'hawkes', label: L('Ein Hawkes-Prozess', 'A Hawkes process') },
          { value: 'inhom', label: L(T`Ein inhomogener Poisson-Prozess mit \(\lambda(t)\)`, T`An inhomogeneous Poisson process with \(\lambda(t)\)`), why: L(T`\(\lambda(t)\) beschreibt Muster, die an der Uhrzeit hängen. Hier löst ein Ereignis die nächsten aus.`, T`\(\lambda(t)\) describes patterns tied to the clock. Here one event triggers the next ones.`) },
          { value: 'bigger', label: L('Ein Poisson-Prozess mit größerer Rate', 'A Poisson process with a larger rate'), why: L('Eine höhere konstante Rate bildet keine Schübe nach – D bliebe bei 1.', 'A higher constant rate produces no bursts – D would stay at 1.') }
        ],
        answer: 'hawkes',
        explain: L(T`<p>Die Standard-Erweiterungen: \(\lambda(t)\) für Tagesmuster, Hawkes-Prozesse für Selbsterregung, zustandsabhängige Raten für Spread und Warteschlangen. Der Poisson-Prozess bleibt die Referenz, an der man misst, wie stark echte Daten abweichen.</p>`,
          T`<p>The standard extensions: \(\lambda(t)\) for intraday patterns, Hawkes processes for self-excitation, state-dependent rates for the spread and the queues. The Poisson process stays the reference against which you measure how far real data deviate.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Deine Fills kommen gebündelt: Aus vielen Tagen weißt du, dass die Zahl der Fills in 20 Minuten etwa die <strong>dreifache Varianz</strong> einer Poisson-Anzahl hat. Heute zählst du 100 Fills in 20 Minuten. Der Poisson-Standardfehler wäre \(\sqrt{100}/20 = 0{,}5\) pro Minute. Wie groß ist ein ehrlicherer Standardfehler?</p>`,
          T`<p>Your fills come in clusters: from many days you know that the number of fills in 20 minutes has about <strong>three times the variance</strong> of a Poisson count. Today you count 100 fills in 20 minutes. The Poisson standard error would be \(\sqrt{100}/20 = 0.5\) per minute. What is a more honest standard error?</p>`),
        answer: L5_SE,
        unit: PER_MIN,
        percentHint: false,
        mistakes: [
          { value: 3 * L5_SE_POI, message: L('Die Varianz wird verdreifacht – die Standardabweichung nur mit √3 multipliziert.', 'The variance triples – the standard deviation is only multiplied by √3.') },
          { value: L5_SE_POI, message: L('Das ist der Poisson-Wert. Bei Bündelung ist er zu klein.', 'That is the Poisson value. With clustering it is too small.') },
          { value: L5_SE_POI / Math.sqrt(3), message: L('Mehr Varianz macht den Standardfehler größer, nicht kleiner.', 'More variance makes the standard error larger, not smaller.') }
        ],
        scaffold: {
          body: L('<p>Die Varianz wird mit 3 multipliziert. Womit die Standardabweichung?</p>', '<p>The variance is multiplied by 3. By what is the standard deviation multiplied?</p>'),
          options: [
            { value: 'root', label: '√3' },
            { value: 'three', label: '3', why: L('Die Standardabweichung ist die Wurzel der Varianz.', 'The standard deviation is the square root of the variance.') },
            { value: 'nine', label: '9', why: L('Andersherum: Die Varianz ist das Quadrat der Standardabweichung.', 'The other way round: the variance is the square of the standard deviation.') }
          ],
          answer: 'root',
          explain: L('Die Wurzel aus 3.', 'The square root of 3.')
        },
        explain: L(T`<p>\(0{,}5 \cdot \sqrt3 \approx ${tex(L5_SE, 2)}\) pro Minute. Mit dem Poisson-Intervall wärst du zu sicher: Bündelung macht die echte Unsicherheit größer.</p>`,
          T`<p>\(0.5 \cdot \sqrt3 \approx ${tex(L5_SE, 2)}\) per minute. With the Poisson interval you would be overconfident: clustering makes the real uncertainty larger.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Nach der Eröffnung kommen Orders 15 Minuten lang mit 4 pro Minute, danach 45 Minuten lang mit 1 pro Minute. Wie viele Orders erwartest du in dieser Stunde?</p>',
          '<p>After the open, orders arrive at 4 per minute for 15 minutes, then at 1 per minute for 45 minutes. How many orders do you expect in this hour?</p>'),
        answer: L5_NH_A,
        tol: COUNT,
        percentHint: false,
        mistakes: [
          { value: 2.5 * 60, message: L('Die Raten zu mitteln passt nicht: Die ruhige Phase dauert dreimal so lang.', 'Averaging the rates doesn’t work: the quiet phase lasts three times as long.') },
          { value: 5, message: L('Multipliziere jede Rate mit der Dauer ihrer Phase.', 'Multiply each rate by the length of its phase.') }
        ],
        explain: L(T`<p>\(4 \cdot 15 + 1 \cdot 45 = 60 + 45 = ${L5_NH_A}\) Orders.</p>`, T`<p>\(4 \cdot 15 + 1 \cdot 45 = 60 + 45 = ${L5_NH_A}\) orders.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>In einem Hawkes-Modell kommen langfristig 4 Orders pro Minute, und jede Order löst im Mittel 0,75 Folge-Orders direkt aus. Mit welcher Rate kommen die spontanen Orders?</p>',
          '<p>In a Hawkes model, 4 orders per minute arrive in the long run, and each order directly triggers 0.75 follow-up orders on average. At what rate do the spontaneous orders arrive?</p>'),
        answer: L5_NH_B,
        unit: PER_MIN,
        percentHint: false,
        mistakes: [
          { value: 4 / (1 - 0.75), message: L('Das ist die Rechnung vorwärts. Hier ist die Gesamtrate gegeben: Teile durch die Clustergröße 1/(1 − 0,75) = 4.', 'That is the forward calculation. Here the total rate is given: divide by the cluster size 1/(1 − 0.75) = 4.') },
          { value: 4 * 0.75, message: L('Das sind die Folge-Orders. Gesucht sind die spontanen.', 'Those are the follow-ups. The spontaneous ones are wanted.') }
        ],
        explain: L(T`<p>Jede spontane Order bringt im Mittel \(\frac{1}{1-0{,}75} = 4\) Orders. Also \(4/4 = ${tex(L5_NH_B, 2)}\) spontane Order pro Minute – drei Viertel des Stroms sind Folge-Orders.</p>`,
          T`<p>Each spontaneous order brings \(\frac{1}{1-0.75} = 4\) orders on average. So \(4/4 = ${tex(L5_NH_B, 2)}\) spontaneous order per minute – three quarters of the stream are follow-ups.</p>`)
      }
    ]
  });

  // =====================================================================
  // Practice tasks (difficulty 1–3)
  // =====================================================================

  // Difficulty 1

  function nextBuy(rng) {
    const l1 = rng.pick([1, 2, 3, 4]);
    let l2;
    do { l2 = rng.pick([1, 2, 5, 6]); } while (l2 === l1); // equal rates would give ½ at a glance
    const ans = l1 / (l1 + l2);
    return {
      prompt: L(T`<p>Kauforders kommen mit \(${tex(l1)}\), Verkaufsorders unabhängig davon mit \(${tex(l2)}\) pro Minute (zwei Poisson-Prozesse). Wie wahrscheinlich ist die <strong>nächste</strong> Order eine Kauforder?</p>`,
        T`<p>Buy orders arrive at \(${tex(l1)}\) and, independently, sell orders at \(${tex(l2)}\) per minute (two Poisson processes). How likely is the <strong>next</strong> order a buy order?</p>`),
      answer: ans,
      hints: [L('Wettrennen: Jeder Strom gewinnt mit seinem Anteil an der Gesamtrate.', 'A race: each stream wins with its share of the total rate.')],
      solution: T`\(\dfrac{${tex(l1)}}{${tex(l1)} + ${tex(l2)}} = \dfrac{${tex(l1)}}{${tex(l1 + l2)}} \approx ${tex(ans, 3)}\).`,
      mistakes: distinct(ans, [
        { value: l1 / l2, message: L('Teile durch die Gesamtrate, nicht durch die Rate der Verkaufsorders.', 'Divide by the total rate, not by the rate of the sell orders.') },
        { value: l2 / (l1 + l2), message: L('Das ist die Wahrscheinlichkeit für eine Verkaufsorder.', 'That is the probability of a sell order.') }
      ])
    };
  }

  function fillRate(rng) {
    const lam = rng.pick([6, 8, 10, 12, 20]);
    const p = rng.pick([0.1, 0.2, 0.25, 0.4]);
    const ans = p * lam;
    return {
      prompt: L(T`<p>Marktorders kommen mit \(\lambda = ${tex(lam)}\) pro Minute. Jede trifft unabhängig mit Wahrscheinlichkeit \(p = ${tex(p)}\) deine Quote. Wie viele Fills bekommst du im Mittel pro Minute?</p>`,
        T`<p>Market orders arrive at \(\lambda = ${tex(lam)}\) per minute. Each one hits your quote independently with probability \(p = ${tex(p)}\). How many fills do you get per minute on average?</p>`),
      answer: ans,
      unit: PER_MIN,
      percentHint: false,
      hints: [L(T`Ausdünnung: Die Fills bilden einen Poisson-Prozess mit Rate \(p\lambda\).`, T`Thinning: the fills form a Poisson process with rate \(p\lambda\).`)],
      solution: L(T`\(p\lambda = ${tex(p)} \cdot ${tex(lam)} = ${tex(ans)}\) Fills pro Minute.`, T`\(p\lambda = ${tex(p)} \cdot ${tex(lam)} = ${tex(ans)}\) fills per minute.`),
      mistakes: distinct(ans, [
        { value: (1 - p) * lam, message: L('Das sind die Orders, die an dir vorbeigehen.', 'Those are the orders that pass you by.') },
        { value: lam, message: L('Nicht jede Order trifft deine Quote.', 'Not every order hits your quote.') },
        { value: p, message: L('Das ist die Wahrscheinlichkeit pro Order, nicht die Anzahl pro Minute.', 'That is the probability per order, not the number per minute.') }
      ])
    };
  }

  function rateEstimate(rng) {
    const minutes = rng.pick([2, 4, 5, 8, 10]);
    const count = rng.int(6, 40);
    const ans = count / minutes;
    return {
      prompt: L(T`<p>Du zählst <strong>${count} Marktorders</strong> in <strong>${minutes} Minuten</strong>. Wie lautet deine Schätzung \(\hat\lambda\) der Rate, pro Minute?</p>`,
        T`<p>You count <strong>${count} market orders</strong> in <strong>${minutes} minutes</strong>. What is your estimate \(\hat\lambda\) of the rate, per minute?</p>`),
      answer: ans,
      unit: PER_MIN,
      percentHint: false,
      hints: [L(T`\(\hat\lambda = N/T\).`, T`\(\hat\lambda = N/T\).`)],
      solution: L(T`\(\hat\lambda = ${count}/${minutes} \approx ${tex(ans, 3)}\) pro Minute.`, T`\(\hat\lambda = ${count}/${minutes} \approx ${tex(ans, 3)}\) per minute.`),
      mistakes: distinct(ans, [
        { value: minutes / count, message: L('Andersherum: Anzahl geteilt durch Zeit.', 'The other way round: count divided by time.') },
        { value: count, message: L('Das ist die Gesamtzahl, nicht die Zahl pro Minute.', 'That is the total count, not the count per minute.') }
      ])
    };
  }

  function dispersionTask(rng) {
    const n = rng.pick([30, 40, 60]);
    let mean, v, ans;
    do { // drawn again when D happens to repeat the mean (6.3 / 2.5 ≈ 2.52)
      mean = rng.pick([2, 2.5, 3, 4, 5, 6]);
      const target = rng.pick([0.4, 0.8, 1, 1.5, 2.5, 3]);
      v = Math.round(mean * target * 10) / 10;
      ans = v / mean;
    } while ([mean, v].some((x) => SL.ui.isCorrect(x, { answer: ans })));
    const band = 2 * Math.sqrt(2 / (n - 1));
    const verdict = ans > 1 + band
      ? L('Das liegt über dem Poisson-Bereich: Überdispersion, etwa durch Bündelung oder eine schwankende Rate.', 'That is above the Poisson range: overdispersion, for example from clustering or a varying rate.')
      : ans < 1 - band
        ? L('Das liegt unter dem Poisson-Bereich: regelmäßiger als Poisson.', 'That is below the Poisson range: more regular than Poisson.')
        : L('Das liegt im Poisson-Bereich – kein Grund, Poisson zu verwerfen.', 'That is within the Poisson range – no reason to reject Poisson.');
    return {
      prompt: L(T`<p>Orders wurden in ${n} gleich langen Fenstern gezählt: Mittelwert \(\bar x = ${tex(mean)}\), Stichprobenvarianz \(s^2 = ${tex(v)}\). Wie groß ist der Dispersionsindex \(D\)?</p>`,
        T`<p>Orders were counted in ${n} windows of equal length: mean \(\bar x = ${tex(mean)}\), sample variance \(s^2 = ${tex(v)}\). What is the index of dispersion \(D\)?</p>`),
      answer: ans,
      percentHint: false,
      hints: [L(T`\(D = s^2/\bar x\); bei Poisson etwa 1.`, T`\(D = s^2/\bar x\); about 1 for Poisson.`)],
      solution: L(T`\(D = ${tex(v)}/${tex(mean)} \approx ${tex(ans, 3)}\). Poisson-Bereich bei ${n} Fenstern: etwa \(1 \pm 2\sqrt{2/${n - 1}} = 1 \pm ${tex(band, 2)}\). `,
        T`\(D = ${tex(v)}/${tex(mean)} \approx ${tex(ans, 3)}\). Poisson range for ${n} windows: about \(1 \pm 2\sqrt{2/${n - 1}} = 1 \pm ${tex(band, 2)}\). `) + verdict,
      mistakes: distinct(ans, [
        { value: mean / v, message: L('Andersherum: Varianz geteilt durch Mittelwert.', 'The other way round: variance divided by mean.') },
        { value: v - mean, message: L('D ist ein Verhältnis, keine Differenz.', 'D is a ratio, not a difference.') }
      ])
    };
  }

  function gapCV(rng) {
    const mean = rng.pick([12, 15, 20, 30]);
    const factor = rng.pick([0.5, 0.7, 1, 1.4, 1.8]);
    const sd = Math.round(mean * factor * (0.95 + 0.1 * rng.uniform()) * 10) / 10;
    const ans = sd / mean;
    const verdict = ans > 1.2
      ? L('Größer als 1: Die Abstände streuen stärker als exponentielle – typisch für Bündelung.', 'Above 1: the gaps vary more than exponential ones – typical of clustering.')
      : ans < 0.8
        ? L('Kleiner als 1: regelmäßiger als ein Poisson-Prozess.', 'Below 1: more regular than a Poisson process.')
        : L('Nahe 1, wie bei exponentiellen Abständen.', 'Close to 1, as for exponential gaps.');
    return {
      prompt: L(T`<p>Die Abstände zwischen aufeinanderfolgenden Orders haben den Mittelwert <strong>${tex(mean)} s</strong> und die Standardabweichung <strong>${tex(sd)} s</strong>. Wie groß ist ihr Variationskoeffizient?</p>`,
        T`<p>The gaps between successive orders have a mean of <strong>${tex(mean)} s</strong> and a standard deviation of <strong>${tex(sd)} s</strong>. What is their coefficient of variation?</p>`),
      answer: ans,
      percentHint: false,
      hints: [L(T`\(\mathrm{CV} = s/\bar x\); für exponentielle Abstände ist \(\mathrm{CV} = 1\).`, T`\(\mathrm{CV} = s/\bar x\); for exponential gaps, \(\mathrm{CV} = 1\).`)],
      solution: T`\(\mathrm{CV} = ${tex(sd)}/${tex(mean)} \approx ${tex(ans, 3)}\). ` + verdict,
      mistakes: distinct(ans, [{ value: mean / sd, message: L('Andersherum: Standardabweichung geteilt durch Mittelwert.', 'The other way round: standard deviation divided by mean.') }])
    };
  }

  // Difficulty 2

  function mergedNone(rng) {
    const l1 = rng.pick([0.5, 1, 1.5, 2]);
    const l2 = rng.pick([1, 2, 2.5, 3]);
    const secs = rng.pick([10, 15, 20, 30]);
    const mu = (l1 + l2) * secs / 60;
    const ans = Math.exp(-mu);
    return {
      prompt: L(T`<p>Kauforders kommen mit \(${tex(l1)}\), Verkaufsorders unabhängig davon mit \(${tex(l2)}\) pro Minute. Wie wahrscheinlich kommt in den nächsten <strong>${secs} Sekunden</strong> überhaupt keine Order?</p>`,
        T`<p>Buy orders arrive at \(${tex(l1)}\) and, independently, sell orders at \(${tex(l2)}\) per minute. How likely is it that no order at all arrives in the next <strong>${secs} seconds</strong>?</p>`),
      answer: ans,
      hints: [
        L('Die Überlagerung ist ein Poisson-Prozess mit der Summe der Raten.', 'The superposition is a Poisson process with the sum of the rates.'),
        L('Rechne die Sekunden in Minuten um.', 'Convert the seconds into minutes.')
      ],
      solution: L(T`Gesamtrate \(${tex(l1)} + ${tex(l2)} = ${tex(l1 + l2)}\) pro Minute, \(t = ${secs}/60\) Minuten: \(e^{-${tex(mu, 4)}} \approx ${tex(ans, 4)}\).`,
        T`Total rate \(${tex(l1)} + ${tex(l2)} = ${tex(l1 + l2)}\) per minute, \(t = ${secs}/60\) minutes: \(e^{-${tex(mu, 4)}} \approx ${tex(ans, 4)}\).`),
      mistakes: distinct(ans, [
        { value: Math.exp(-l1 * secs / 60) + Math.exp(-l2 * secs / 60), message: L('„Keine Order“ heißt: beide Ströme still. Multiplizieren, nicht addieren.', '“No order” means: both streams quiet. Multiply, don’t add.') },
        { value: Math.exp(-(l1 + l2) * secs), message: L('Die Raten gelten pro Minute – rechne die Sekunden um.', 'The rates are per minute – convert the seconds.') }
      ])
    };
  }

  function thinnedNone(rng) {
    let lam, p, t, ans;
    do { // drawn again when the answer happens to repeat p (e^(−1.6) ≈ 0.20)
      lam = rng.pick([6, 8, 10, 12]);
      p = rng.pick([0.1, 0.2, 0.25, 0.3]);
      t = rng.pick([0.5, 1, 2]);
      ans = Math.exp(-p * lam * t);
    } while (SL.ui.isCorrect(p, { answer: ans }));
    const tText = L(t === 1 ? '1 Minute' : num(t) + ' Minuten', t === 1 ? '1 minute' : num(t) + ' minutes');
    return {
      prompt: L(T`<p>Marktorders kommen mit \(\lambda = ${tex(lam)}\) pro Minute. Jede trifft deine Quote unabhängig mit Wahrscheinlichkeit \(p = ${tex(p)}\). Wie wahrscheinlich bekommst du in <strong>${tText}</strong> keinen einzigen Fill?</p>`,
        T`<p>Market orders arrive at \(\lambda = ${tex(lam)}\) per minute. Each one hits your quote independently with probability \(p = ${tex(p)}\). How likely is it that you get not a single fill in <strong>${tText}</strong>?</p>`),
      answer: ans,
      hints: [L(T`Die Fills bilden einen Poisson-Prozess mit Rate \(p\lambda\).`, T`The fills form a Poisson process with rate \(p\lambda\).`)],
      solution: L(T`Fill-Rate \(p\lambda = ${tex(p * lam)}\) pro Minute: \(e^{-${tex(p * lam)} \cdot ${tex(t)}} \approx ${tex(ans, 4)}\).`,
        T`Fill rate \(p\lambda = ${tex(p * lam)}\) per minute: \(e^{-${tex(p * lam)} \cdot ${tex(t)}} \approx ${tex(ans, 4)}\).`),
      mistakes: distinct(ans, [
        { value: Math.exp(-lam * t), message: L('Das ist die Wahrscheinlichkeit für gar keine Order. Es zählen nur die Fills.', 'That is the probability of no order at all. Only the fills count.') },
        { value: Math.pow(1 - p, lam * t), message: L(T`Hier wurde die Zahl der Orders als fest \(\lambda t\) behandelt. Sie ist aber zufällig.`, T`Here the number of orders was treated as fixed at \(\lambda t\). But it is random.`) }
      ])
    };
  }

  function standardError(rng) {
    const minutes = rng.pick([5, 10, 20, 30]);
    const count = rng.int(10, 80);
    const ans = Math.sqrt(count) / minutes;
    return {
      prompt: L(T`<p>In <strong>${minutes} Minuten</strong> wurden <strong>${count} Orders</strong> gezählt. Wie groß ist der Standardfehler von \(\hat\lambda = N/T\), pro Minute?</p>`,
        T`<p><strong>${count} orders</strong> were counted in <strong>${minutes} minutes</strong>. What is the standard error of \(\hat\lambda = N/T\), per minute?</p>`),
      answer: ans,
      unit: PER_MIN,
      percentHint: false,
      hints: [L(T`Die Anzahl hat die Standardabweichung \(\approx \sqrt N\); teile durch \(T\).`, T`The count has standard deviation \(\approx \sqrt N\); divide by \(T\).`)],
      solution: L(T`\(\text{SE} = \sqrt{${count}}/${minutes} \approx ${tex(ans, 4)}\) pro Minute.`, T`\(\text{SE} = \sqrt{${count}}/${minutes} \approx ${tex(ans, 4)}\) per minute.`),
      mistakes: distinct(ans, [
        { value: count / (minutes * minutes), message: L('Das ist die geschätzte Varianz. Der Standardfehler ist ihre Wurzel.', 'That is the estimated variance. The standard error is its square root.') },
        { value: Math.sqrt(count / minutes), message: L(T`Das ist \(\sqrt{\hat\lambda}\). Richtig ist \(\sqrt{N}/T = \sqrt{\hat\lambda/T}\).`, T`That is \(\sqrt{\hat\lambda}\). The right one is \(\sqrt{N}/T = \sqrt{\hat\lambda/T}\).`) },
        { value: Math.sqrt(count), message: L('Das ist die Standardabweichung der Anzahl. Teile noch durch T.', 'That is the standard deviation of the count. Divide by T as well.') }
      ])
    };
  }

  // A rate, not a probability: a bound just below 1 (21 orders in 30 minutes give 0.9994) must still accept 0.999.
  const RATE_TOL = { rel: 0.01, abs: 0.0001 };

  function intervalBound(rng) {
    let minutes, count, est, half, upper, ans;
    do { // drawn again when the bound is within rounding of the 95% of the question
      minutes = rng.pick([10, 15, 20, 30]);
      count = rng.int(20, 90);
      est = count / minutes;
      half = Z * Math.sqrt(count) / minutes;
      upper = rng.bernoulli(0.5);
      ans = upper ? est + half : est - half;
    } while (SL.ui.isCorrect(0.95, { answer: ans, tol: RATE_TOL }));
    return {
      prompt: L(T`<p>In <strong>${minutes} Minuten</strong> wurden <strong>${count} Orders</strong> gezählt. Wo liegt die <strong>${upper ? 'obere' : 'untere'} Grenze</strong> des 95-%-Konfidenzintervalls für die Rate, pro Minute?</p>`,
        T`<p><strong>${count} orders</strong> were counted in <strong>${minutes} minutes</strong>. Where is the <strong>${upper ? 'upper' : 'lower'} bound</strong> of the 95% confidence interval for the rate, per minute?</p>`),
      answer: ans,
      tol: RATE_TOL,
      unit: PER_MIN,
      percentHint: false,
      hints: [L(T`\(\hat\lambda \pm 1{,}96\,\sqrt{N}/T\).`, T`\(\hat\lambda \pm 1.96\,\sqrt{N}/T\).`)],
      solution: L(T`\(\hat\lambda = ${count}/${minutes} \approx ${tex(est, 4)}\), halbe Breite \(1{,}96\sqrt{${count}}/${minutes} \approx ${tex(half, 4)}\). ${upper ? 'Obere' : 'Untere'} Grenze: \(\approx ${tex(ans, 3)}\).`,
        T`\(\hat\lambda = ${count}/${minutes} \approx ${tex(est, 4)}\), half-width \(1.96\sqrt{${count}}/${minutes} \approx ${tex(half, 4)}\). ${upper ? 'Upper' : 'Lower'} bound: \(\approx ${tex(ans, 3)}\).`),
      mistakes: distinct(ans, [
        { value: upper ? est - half : est + half, message: L('Das ist die andere Grenze.', 'That is the other bound.') },
        { value: upper ? est + half / Z : est - half / Z, message: L('Es fehlt der Faktor 1,96.', 'The factor 1.96 is missing.') }
      ])
    };
  }

  function phasesAtMostOne(rng) {
    const r1 = rng.pick([1, 1.5, 2]);
    const t1 = rng.pick([1, 2]);
    const r2 = rng.pick([0.2, 0.3, 0.5]);
    const t2 = rng.pick([2, 3]);
    const lam = r1 * t1 + r2 * t2;
    const ans = Math.exp(-lam) * (1 + lam);
    const avg = (r1 + r2) / 2 * (t1 + t2);
    return {
      prompt: L(T`<p>Nach einer Nachricht kommen Orders zunächst ${t1} ${t1 === 1 ? 'Minute' : 'Minuten'} lang mit \(${tex(r1)}\) pro Minute, danach ${t2} Minuten lang mit \(${tex(r2)}\) pro Minute (inhomogener Poisson-Prozess). Wie wahrscheinlich kommt in diesen ${t1 + t2} Minuten <strong>höchstens eine</strong> Order?</p>`,
        T`<p>After a news release, orders first arrive at \(${tex(r1)}\) per minute for ${t1} ${t1 === 1 ? 'minute' : 'minutes'}, then at \(${tex(r2)}\) per minute for ${t2} minutes (inhomogeneous Poisson process). How likely is it that <strong>at most one</strong> order arrives in these ${t1 + t2} minutes?</p>`),
      answer: ans,
      hints: [
        L('Die Anzahl ist Poisson-verteilt; ihr Mittelwert ist die Summe aus Rate mal Dauer beider Phasen.', 'The count is Poisson; its mean is the sum of rate times duration over both phases.'),
        T`\(P(N \le 1) = e^{-m}(1 + m)\).`
      ],
      solution: L(T`\(m = ${tex(r1)} \cdot ${t1} + ${tex(r2)} \cdot ${t2} = ${tex(lam)}\), also \(P(N \le 1) = e^{-${tex(lam)}}(1 + ${tex(lam)}) \approx ${tex(ans, 4)}\).`,
        T`\(m = ${tex(r1)} \cdot ${t1} + ${tex(r2)} \cdot ${t2} = ${tex(lam)}\), so \(P(N \le 1) = e^{-${tex(lam)}}(1 + ${tex(lam)}) \approx ${tex(ans, 4)}\).`),
      mistakes: distinct(ans, [
        { value: Math.exp(-avg) * (1 + avg), message: L('Die Raten dürfen nicht einfach gemittelt werden – die Phasen sind unterschiedlich lang.', 'You can’t simply average the rates – the phases have different lengths.') },
        { value: Math.exp(-lam), message: L('Das ist P(N = 0). Höchstens eine heißt: null oder eine.', 'That is P(N = 0). At most one means: zero or one.') }
      ])
    };
  }

  // Difficulty 3

  function fillIntensity(rng) {
    const A = rng.pick([4, 6, 8, 10]);
    const kappa = rng.pick([0.3, 0.5, 0.7]);
    const delta = rng.pick([1, 2, 3]);
    const secs = rng.pick([10, 20, 30]);
    const lam = A * Math.exp(-kappa * delta);
    const ans = 1 - Math.exp(-lam * secs / 60);
    return {
      prompt: L(T`<p>Marktorders kommen mit \(A = ${tex(A)}\) pro Minute. Eine Order reicht mit Wahrscheinlichkeit \(e^{-\kappa\delta}\) mindestens \(\delta\) Ticks tief ins Buch, mit \(\kappa = ${tex(kappa)}\). Deine Quote steht \(\delta = ${delta}\) ${delta === 1 ? 'Tick' : 'Ticks'} vom Mittelkurs. Wie wahrscheinlich bekommst du in den nächsten <strong>${secs} Sekunden</strong> mindestens einen Fill?</p>`,
        T`<p>Market orders arrive at \(A = ${tex(A)}\) per minute. An order reaches at least \(\delta\) ticks deep into the book with probability \(e^{-\kappa\delta}\), with \(\kappa = ${tex(kappa)}\). Your quote sits \(\delta = ${delta}\) ${delta === 1 ? 'tick' : 'ticks'} from the mid-price. How likely is at least one fill in the next <strong>${secs} seconds</strong>?</p>`),
      answer: ans,
      hints: [
        L(T`Ausdünnung: Fill-Rate \(\lambda(\delta) = A e^{-\kappa\delta}\).`, T`Thinning: fill rate \(\lambda(\delta) = A e^{-\kappa\delta}\).`),
        L(T`Dann \(1 - e^{-\lambda(\delta) t}\) mit \(t\) in Minuten.`, T`Then \(1 - e^{-\lambda(\delta) t}\) with \(t\) in minutes.`)
      ],
      solution: L(T`\(\lambda(\delta) = ${tex(A)}\,e^{-${tex(kappa)} \cdot ${delta}} \approx ${tex(lam, 4)}\) pro Minute, also \(1 - e^{-${tex(lam, 4)} \cdot ${secs}/60} \approx ${tex(ans, 4)}\).`,
        T`\(\lambda(\delta) = ${tex(A)}\,e^{-${tex(kappa)} \cdot ${delta}} \approx ${tex(lam, 4)}\) per minute, so \(1 - e^{-${tex(lam, 4)} \cdot ${secs}/60} \approx ${tex(ans, 4)}\).`),
      mistakes: distinct(ans, [
        { value: 1 - Math.exp(-A * secs / 60), message: L(T`Nicht jede Order erreicht deine Quote – erst mit \(e^{-\kappa\delta}\) ausdünnen.`, T`Not every order reaches your quote – thin with \(e^{-\kappa\delta}\) first.`) },
        { value: Math.exp(-lam * secs / 60), message: L('Das ist die Wahrscheinlichkeit für keinen Fill.', 'That is the probability of no fill.') }
      ])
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
      prompt: L(T`<p>Bid-Fills kommen mit \(${tex(l1)}\), Ask-Fills unabhängig davon mit \(${tex(l2)}\) pro Minute. Wie wahrscheinlich sind die <strong>nächsten ${k} Fills alle Bid-Fills</strong> – dein Inventar wächst also um ${k} Einheiten?</p>`,
        T`<p>Bid fills arrive at \(${tex(l1)}\) and, independently, ask fills at \(${tex(l2)}\) per minute. How likely are the <strong>next ${k} fills all bid fills</strong> – so that your inventory grows by ${k} units?</p>`),
      answer: ans,
      hints: [
        L('Im zusammengeführten Strom ist jeder Fill unabhängig mit fester Wahrscheinlichkeit ein Bid-Fill.', 'In the merged stream each fill is, independently, a bid fill with a fixed probability.'),
        L(T`Diese Wahrscheinlichkeit ist \(\lambda_B/(\lambda_B + \lambda_A)\).`, T`This probability is \(\lambda_B/(\lambda_B + \lambda_A)\).`)
      ],
      solution: L(T`Jeder Fill ist mit \(q = ${tex(l1)}/${tex(l1 + l2)} \approx ${tex(q, 4)}\) ein Bid-Fill: \(q^{${k}} \approx ${tex(ans, 4)}\).`,
        T`Each fill is a bid fill with \(q = ${tex(l1)}/${tex(l1 + l2)} \approx ${tex(q, 4)}\): \(q^{${k}} \approx ${tex(ans, 4)}\).`),
      mistakes: distinct(ans, [
        { value: q, message: L('Das gilt für einen einzelnen Fill. Gefragt sind ' + k + ' hintereinander.', 'That holds for a single fill. The question asks for ' + k + ' in a row.') },
        { value: Math.pow(l1 / l2, k), message: L('Teile durch die Gesamtrate, nicht durch die Ask-Rate.', 'Divide by the total rate, not by the ask rate.') }
      ])
    };
  }

  function planning(rng) {
    const rate = rng.pick([2, 3, 4, 5, 6]);
    const rel = rng.pick([0.05, 0.1, 0.2]);
    const needed = Math.pow(Z / rel, 2);
    const ans = needed / rate;
    return {
      prompt: L(T`<p>Die Rate liegt ungefähr bei \(${tex(rate)}\) pro Minute. Wie viele Minuten musst du beobachten, damit die halbe Breite des 95-%-Intervalls etwa <strong>${pct(rel, 0)} der Schätzung</strong> beträgt?</p>`,
        T`<p>The rate is roughly \(${tex(rate)}\) per minute. How many minutes must you observe so that the half-width of the 95% interval is about <strong>${pct(rel, 0)} of the estimate</strong>?</p>`),
      answer: ans,
      unit: L('Minuten', 'minutes'),
      percentHint: false,
      hints: [
        L(T`Relative halbe Breite: \(1{,}96/\sqrt N\) – es zählt nur die Zahl der Ereignisse.`, T`Relative half-width: \(1.96/\sqrt N\) – only the number of events matters.`),
        L(T`Löse \(1{,}96/\sqrt N = ${tex(rel)}\) nach \(N\) auf und teile durch die Rate.`, T`Solve \(1.96/\sqrt N = ${tex(rel)}\) for \(N\) and divide by the rate.`)
      ],
      solution: L(T`\(N = (1{,}96/${tex(rel)})^2 \approx ${tex(needed, 0)}\) Ereignisse. Bei \(${tex(rate)}\) pro Minute dauert das \(${tex(needed, 1)}/${tex(rate)} \approx ${tex(ans, 1)}\) Minuten.`,
        T`\(N = (1.96/${tex(rel)})^2 \approx ${tex(needed, 0)}\) events. At \(${tex(rate)}\) per minute that takes \(${tex(needed, 1)}/${tex(rate)} \approx ${tex(ans, 1)}\) minutes.`),
      mistakes: distinct(ans, [
        { value: needed, message: L('Das ist die Zahl der nötigen Ereignisse. Gefragt ist die Beobachtungsdauer.', 'That is the number of events needed. The question asks for the observation time.') },
        { value: Z / rel / rate, message: L('Die Genauigkeit wächst nur mit der Wurzel: Quadriere 1,96/' + num(rel) + '.', 'Precision grows only with the square root: square 1.96/' + num(rel) + '.') }
      ])
    };
  }

  function hawkesRate(rng) {
    const n = rng.pick([0.25, 0.5, 0.6, 0.75]);
    const back = rng.bernoulli(0.5);
    if (back) {
      let total;
      do { total = rng.pick([2, 3, 4, 6]); } while (SL.ui.isCorrect(n, { answer: total * (1 - n) })); // not 3 · 0.25 = 0.75 = n
      const ans = total * (1 - n);
      return {
        prompt: L(T`<p>In einem Hawkes-Modell kommen langfristig \(${tex(total)}\) Orders pro Minute; jede Order löst im Mittel \(${tex(n)}\) Folge-Orders direkt aus. Mit welcher Rate kommen die spontanen Orders?</p>`,
          T`<p>In a Hawkes model, \(${tex(total)}\) orders per minute arrive in the long run; each order directly triggers \(${tex(n)}\) follow-up orders on average. At what rate do the spontaneous orders arrive?</p>`),
        answer: ans,
        unit: PER_MIN,
        percentHint: false,
        hints: [L(T`Eine spontane Order bringt samt Nachkommen \(1/(1-${tex(n)})\) Orders.`, T`A spontaneous order brings \(1/(1-${tex(n)})\) orders including its descendants.`)],
        solution: L(T`Langfristige Rate = spontane Rate \(\cdot \frac{1}{1-${tex(n)}}\), also spontane Rate \(= ${tex(total)} \cdot ${tex(1 - n)} = ${tex(ans, 3)}\) pro Minute.`,
          T`Long-run rate = spontaneous rate \(\cdot \frac{1}{1-${tex(n)}}\), so the spontaneous rate is \(${tex(total)} \cdot ${tex(1 - n)} = ${tex(ans, 3)}\) per minute.`),
        mistakes: distinct(ans, [
          { value: total / (1 - n), message: L('Das ist die Rechnung vorwärts. Hier ist die Gesamtrate gegeben.', 'That is the forward calculation. Here the total rate is given.') },
          { value: total * n, message: L('Das ist der Anteil, der aus Folge-Orders besteht.', 'That is the part made up of follow-ups.') }
        ])
      };
    }
    const mu = rng.pick([0.5, 1, 1.5, 2]);
    const ans = mu / (1 - n);
    return {
      prompt: L(T`<p>In einem Hawkes-Modell kommen spontane Orders mit \(${tex(mu)}\) pro Minute; jede Order löst im Mittel \(${tex(n)}\) Folge-Orders direkt aus, die wieder Folge-Orders auslösen. Wie viele Orders kommen langfristig pro Minute?</p>`,
        T`<p>In a Hawkes model, spontaneous orders arrive at \(${tex(mu)}\) per minute; each order directly triggers \(${tex(n)}\) follow-up orders on average, which trigger further follow-ups. How many orders arrive per minute in the long run?</p>`),
      answer: ans,
      unit: PER_MIN,
      percentHint: false,
      hints: [L(T`Geometrische Reihe: \(1 + ${tex(n)} + ${tex(n)}^2 + \dots = \frac{1}{1-${tex(n)}}\).`, T`Geometric series: \(1 + ${tex(n)} + ${tex(n)}^2 + \dots = \frac{1}{1-${tex(n)}}\).`)],
      solution: L(T`\(${tex(mu)} \cdot \frac{1}{1-${tex(n)}} \approx ${tex(ans, 3)}\) Orders pro Minute.`, T`\(${tex(mu)} \cdot \frac{1}{1-${tex(n)}} \approx ${tex(ans, 3)}\) orders per minute.`),
      mistakes: distinct(ans, [
        { value: mu * (1 + n), message: L('Das zählt nur eine Generation von Folge-Orders.', 'That counts only one generation of follow-ups.') },
        { value: mu * (1 - n), message: L('Andersherum: Folge-Orders vergrößern die Rate.', 'The other way round: follow-ups increase the rate.') }
      ])
    };
  }

  function honestSE(rng) {
    const count = rng.pick([64, 81, 100, 144]);
    const minutes = rng.pick([10, 15, 20, 30]);
    const factor = rng.pick([2, 3, 4]);
    const poi = Math.sqrt(count) / minutes;
    const ans = Math.sqrt(factor * count) / minutes;
    return {
      prompt: L(T`<p>Deine Fills kommen gebündelt: Die Zahl der Fills in ${minutes} Minuten hat erfahrungsgemäß etwa die \(${factor}\)-fache Varianz einer Poisson-Anzahl. Heute zählst du ${count} Fills in ${minutes} Minuten. Wie groß ist ein ehrlicher Standardfehler der Fill-Rate, pro Minute?</p>`,
        T`<p>Your fills come in clusters: from experience, the number of fills in ${minutes} minutes has about \(${factor}\) times the variance of a Poisson count. Today you count ${count} fills in ${minutes} minutes. What is an honest standard error of the fill rate, per minute?</p>`),
      answer: ans,
      unit: PER_MIN,
      percentHint: false,
      hints: [
        L(T`Poisson-Standardfehler: \(\sqrt N/T\).`, T`Poisson standard error: \(\sqrt N/T\).`),
        L(T`Die Varianz wächst um den Faktor ${factor}, die Standardabweichung um \(\sqrt{${factor}}\).`, T`The variance grows by a factor of ${factor}, the standard deviation by \(\sqrt{${factor}}\).`)
      ],
      solution: L(T`Poisson: \(\sqrt{${count}}/${minutes} \approx ${tex(poi, 4)}\). Ehrlich: \(${tex(poi, 4)} \cdot \sqrt{${factor}} \approx ${tex(ans, 4)}\) pro Minute.`,
        T`Poisson: \(\sqrt{${count}}/${minutes} \approx ${tex(poi, 4)}\). Honest: \(${tex(poi, 4)} \cdot \sqrt{${factor}} \approx ${tex(ans, 4)}\) per minute.`),
      mistakes: distinct(ans, [
        { value: factor * poi, message: L('Die Standardabweichung wächst nur mit der Wurzel des Varianzfaktors.', 'The standard deviation grows only with the square root of the variance factor.') },
        { value: poi, message: L('Das ist der Poisson-Wert – bei Bündelung zu klein.', 'That is the Poisson value – too small with clustering.') }
      ])
    };
  }

  const DIAG = {
    poisson: { D: [0.85, 1.15], cv: [0.93, 1.07] },
    clustered: { D: [2, 4], cv: [1.4, 1.9] },
    regular: { D: [0.25, 0.5], cv: [0.4, 0.6] }
  };

  function diagnoseTask(rng) {
    const model = rng.pick(Object.keys(DIAG));
    const d = Math.round(rng.between(DIAG[model].D[0], DIAG[model].D[1]) * 100) / 100;
    const cv = Math.round(rng.between(DIAG[model].cv[0], DIAG[model].cv[1]) * 100) / 100;
    const cvBand = 2 / Math.sqrt(180);
    const solution = {
      poisson: L('Beide Kennzahlen liegen im Poisson-Bereich: kein Grund, Poisson zu verwerfen (bewiesen ist es damit nicht).', 'Both statistics lie within the Poisson range: no reason to reject Poisson (though that does not prove it).'),
      clustered: L('D und CV liegen deutlich über 1: Die Zählungen streuen zu stark, die Abstände sind teils sehr kurz, teils sehr lang – Bündelung.', 'D and CV are both clearly above 1: the counts vary too much, and the gaps are partly very short, partly very long – clustering.'),
      regular: L('D und CV liegen deutlich unter 1: Die Ankünfte kommen gleichmäßiger als bei Poisson – zufällig, aber regelmäßiger.', 'D and CV are both clearly below 1: the arrivals come more evenly than for Poisson – random, but more regular.')
    }[model];
    return {
      type: 'choice',
      prompt: L('<p>Ein Datensatz mit 60 Ein-Minuten-Fenstern und etwa 180 Abständen liefert: Dispersionsindex D = ' + num(d, 2) + ' (Poisson-Bereich ' + num(1 - D_BAND, 2) + ' bis ' + num(1 + D_BAND, 2) + '), Variationskoeffizient der Abstände CV = ' + num(cv, 2) + ' (Poisson-Bereich ' + num(1 - cvBand, 2) + ' bis ' + num(1 + cvBand, 2) + '). Welches Bild passt am besten?</p>',
        '<p>A data set with 60 one-minute windows and about 180 gaps gives: index of dispersion D = ' + num(d, 2) + ' (Poisson range ' + num(1 - D_BAND, 2) + ' to ' + num(1 + D_BAND, 2) + '), coefficient of variation of the gaps CV = ' + num(cv, 2) + ' (Poisson range ' + num(1 - cvBand, 2) + ' to ' + num(1 + cvBand, 2) + '). Which picture fits best?</p>'),
      options: [
        { value: 'poisson', label: L('Poisson mit konstanter Rate', 'Poisson with a constant rate'), why: L('Poisson hätte D ≈ 1 und CV ≈ 1 – liegen beide in ihren Bereichen?', 'Poisson would have D ≈ 1 and CV ≈ 1 – are both within their ranges?') },
        { value: 'clustered', label: L('Gebündelt', 'Clustered'), why: L('Bündelung zeigt D > 1 und CV > 1 – passt das?', 'Clustering shows D > 1 and CV > 1 – does that match?') },
        { value: 'regular', label: L('Regelmäßiger als Poisson', 'More regular than Poisson'), why: L('Regelmäßige Ankünfte haben D < 1 und CV < 1 – passt das?', 'Regular arrivals have D < 1 and CV < 1 – does that match?') }
      ],
      answer: model,
      hints: [L('Vergleiche beide Kennzahlen mit ihren Poisson-Bereichen.', 'Compare both statistics with their Poisson ranges.')],
      solution
    };
  }

  SL.registerPractice(AREA, 3, [
    { difficulty: 1, gen: nextBuy },
    { difficulty: 1, gen: fillRate },
    { difficulty: 1, gen: rateEstimate },
    { difficulty: 1, gen: dispersionTask },
    { difficulty: 1, gen: gapCV },
    { difficulty: 2, gen: mergedNone },
    { difficulty: 2, gen: thinnedNone },
    { difficulty: 2, gen: standardError },
    { difficulty: 2, gen: intervalBound },
    { difficulty: 2, gen: phasesAtMostOne },
    { difficulty: 3, gen: fillIntensity },
    { difficulty: 3, gen: sameSideRun },
    { difficulty: 3, gen: planning },
    { difficulty: 3, gen: hawkesRate },
    { difficulty: 3, gen: honestSE },
    { difficulty: 3, gen: diagnoseTask }
  ]);

  // ---------- Market-making link: what this level is for ----------
  {
    // Typical wrong results; near misses (within 2 %) and repeats are left out, so that a rounded answer still counts.
    const distinct = (answer, list) => list.filter((m, i) => Number.isFinite(m.value) && Math.abs(m.value - answer) > 0.02 * Math.abs(answer)
      && list.findIndex((o) => Math.abs(o.value - m.value) < 1e-9) === i);
    const PER_MIN = L('Fills pro Minute', 'fills per minute');
    const ticks = (d) => (d === 1 ? L('1 Tick', '1 tick') : L(d + ' Ticks', d + ' ticks'));

    // Direct application: thinning gives the fill rate at a distance.
    const mmThinRate = (rng) => {
      const A = rng.pick([4, 6, 8, 10, 12]);
      const k = rng.pick([0.3, 0.4, 0.5]);
      const d = rng.pick([1, 2, 3]);
      const answer = A * Math.exp(-k * d);
      return {
        prompt: L(T`<p>Pro Minute kommen im Mittel \(A = ${A}\) Marktorders als Poisson-Prozess. Deine Quote steht \(\delta = ${d}\) ${d === 1 ? 'Tick' : 'Ticks'} vom Mittelkurs; im Modell reicht jede Order unabhängig mit Wahrscheinlichkeit \(e^{-\kappa\delta}\) so tief, mit \(\kappa = ${tex(k)}\) pro Tick. Mit welcher Rate bekommst du Fills?</p>`,
          T`<p>On average \(A = ${A}\) market orders arrive per minute as a Poisson process. Your quote sits \(\delta = ${d}\) ${d === 1 ? 'tick' : 'ticks'} from the mid-price; in the model each order independently reaches that deep with probability \(e^{-\kappa\delta}\), with \(\kappa = ${tex(k)}\) per tick. At what rate do you get fills?</p>`),
        answer,
        unit: PER_MIN,
        percentHint: false,
        hints: [
          L('Ausdünnen: Jede Order wird unabhängig mit derselben Wahrscheinlichkeit zum Fill. Die Rate wird mit dieser Wahrscheinlichkeit multipliziert.', 'Thinning: each order independently becomes a fill with the same probability. The rate is multiplied by that probability.'),
          L(T`\(\lambda(\delta) = A\,e^{-\kappa\delta}\).`, T`\(\lambda(\delta) = A\,e^{-\kappa\delta}\).`)
        ],
        solution: L(T`\(${A}\,e^{-${tex(k)} \cdot ${d}} = ${A}\,e^{-${tex(k * d)}} \approx ${tex(answer, 3)}\) Fills pro Minute – wieder ein Poisson-Strom.`,
          T`\(${A}\,e^{-${tex(k)} \cdot ${d}} = ${A}\,e^{-${tex(k * d)}} \approx ${tex(answer, 3)}\) fills per minute – again a Poisson stream.`),
        mistakes: distinct(answer, [
          { value: A * (1 - Math.exp(-k * d)), message: L('Das ist die Rate der Orders, die an deiner Quote vorbeigehen.', 'That is the rate of the orders that pass your quote by.') },
          { value: A * Math.exp(-d), message: L('Der Faktor κ fehlt im Exponenten.', 'The factor κ is missing in the exponent.') },
          { value: A * Math.exp(-k), message: L(T`Der Abstand \(\delta\) fehlt im Exponenten.`, T`The distance \(\delta\) is missing in the exponent.`) }
        ])
      };
    };

    // Two steps: how precisely do you know your fill rate?
    const mmRateInterval = (rng) => {
      let n, T0, rate, se, answer;
      do { // not when the bound lands on the 95% of the question (25 fills in 16 minutes give 0.95)
        n = rng.pick([16, 25, 36, 49, 64, 81, 100]);
        T0 = rng.pick([5, 8, 10, 16, 20]);
        rate = n / T0;
        se = Math.sqrt(n) / T0;
        answer = rate - 1.96 * se;
      } while (SL.ui.isCorrect(0.95, { answer }));
      return {
        prompt: L(T`<p>Du zählst ${n} Fills an deiner Quote in ${T0} Minuten. Im Poisson-Modell: Wo liegt die untere Grenze des 95-%-Intervalls für deine Fill-Rate?</p>`,
          T`<p>You count ${n} fills at your quote in ${T0} minutes. In the Poisson model: where is the lower end of the 95% interval for your fill rate?</p>`),
        answer,
        unit: PER_MIN,
        percentHint: false,
        hints: [
          L(T`Schätzwert \(\hat\lambda = N/T\), Standardfehler \(\text{SE} = \sqrt N / T\).`, T`Estimate \(\hat\lambda = N/T\), standard error \(\text{SE} = \sqrt N / T\).`),
          L(T`Untere Grenze: \(\hat\lambda - 1{,}96\,\text{SE}\).`, T`Lower end: \(\hat\lambda - 1.96\,\text{SE}\).`)
        ],
        solution: L(T`\(\hat\lambda = ${n}/${T0} = ${tex(rate)}\), \(\text{SE} = ${Math.sqrt(n)}/${T0} = ${tex(se)}\), also \(${tex(rate)} - 1{,}96 \cdot ${tex(se)} \approx ${tex(answer, 3)}\) Fills pro Minute.`,
          T`\(\hat\lambda = ${n}/${T0} = ${tex(rate)}\), \(\text{SE} = ${Math.sqrt(n)}/${T0} = ${tex(se)}\), so \(${tex(rate)} - 1.96 \cdot ${tex(se)} \approx ${tex(answer, 3)}\) fills per minute.`),
        mistakes: distinct(answer, [
          { value: rate + 1.96 * se, message: L('Das ist die obere Grenze.', 'That is the upper end.') },
          { value: rate - se, message: L('Für 95 % brauchst du 1,96 Standardfehler, nicht einen.', 'For 95% you need 1.96 standard errors, not one.') },
          { value: rate - 1.96 * Math.sqrt(rate), message: L(T`Der Standardfehler der Rate ist \(\sqrt N / T\), nicht \(\sqrt{N/T}\).`, T`The standard error of the rate is \(\sqrt N / T\), not \(\sqrt{N/T}\).`) }
        ])
      };
    };

    // Small decision: how far out can you quote and still get enough fills?
    const mmMaxDistance = (rng) => {
      const combos = [];
      [6, 8, 10, 12].forEach((A) => [0.3, 0.4, 0.5].forEach((k) => [1, 1.5, 2].forEach((x) => {
        const d = Math.log(A / x) / k;
        const f = d - Math.floor(d);
        if (d >= 1.2 && f >= 0.1 && f <= 0.9) combos.push({ A, k, x, d });
      })));
      const c = rng.pick(combos);
      const answer = Math.floor(c.d);
      return {
        prompt: L(T`<p>Marktorders kommen mit \(A = ${c.A}\) pro Minute, eine Quote im Abstand \(\delta\) wird im Modell mit Rate \(A\,e^{-\kappa\delta}\) gefüllt, \(\kappa = ${tex(c.k)}\) pro Tick. Weiter weg verdienst du mehr pro Fill, aber du willst im Mittel mindestens ${c.x === 1 ? 'einen Fill' : num(c.x) + ' Fills'} pro Minute. Wie viele ganze Ticks vom Mittelkurs darfst du höchstens quoten?</p>`,
          T`<p>Market orders arrive at \(A = ${c.A}\) per minute, and in the model a quote at distance \(\delta\) is filled at rate \(A\,e^{-\kappa\delta}\), with \(\kappa = ${tex(c.k)}\) per tick. Further out you earn more per fill, but you want at least ${c.x === 1 ? 'one fill' : num(c.x) + ' fills'} per minute on average. How many whole ticks from the mid-price can you quote at most?</p>`),
        answer,
        tol: { abs: 0.01, rel: 0 },
        unit: L('Ticks', 'ticks'),
        percentHint: false,
        hints: [
          L(T`Löse \(${c.A}\,e^{-${tex(c.k)}\,\delta} \ge ${tex(c.x)}\) mit dem Logarithmus nach \(\delta\) auf.`, T`Solve \(${c.A}\,e^{-${tex(c.k)}\,\delta} \ge ${tex(c.x)}\) for \(\delta\) using the logarithm.`),
          L(T`\(\delta \le \ln(${tex(c.A / c.x)})/${tex(c.k)}\); dann abrunden.`, T`\(\delta \le \ln(${tex(c.A / c.x)})/${tex(c.k)}\); then round down.`)
        ],
        solution: L(T`\(\delta \le \ln(${c.A}/${tex(c.x)})/${tex(c.k)} \approx ${tex(c.d, 2)}\). Also höchstens ${ticks(answer)}: Dort ist die Rate \(${tex(c.A * Math.exp(-c.k * answer), 3)}\), bei ${ticks(answer + 1)} nur noch \(${tex(c.A * Math.exp(-c.k * (answer + 1)), 3)}\).`,
          T`\(\delta \le \ln(${c.A}/${tex(c.x)})/${tex(c.k)} \approx ${tex(c.d, 2)}\). So at most ${ticks(answer)}: there the rate is \(${tex(c.A * Math.exp(-c.k * answer), 3)}\), at ${ticks(answer + 1)} only \(${tex(c.A * Math.exp(-c.k * (answer + 1)), 3)}\).`),
        mistakes: [
          { value: answer + 1, message: L(T`Aufgerundet: Bei diesem Abstand liegt die Fill-Rate schon unter ${num(c.x)} pro Minute.`, T`Rounded up: at this distance the fill rate is already below ${num(c.x)} per minute.`) }
        ]
      };
    };

    SL.registerBridge(AREA, 3, {
      title: L('Welche Orders erreichen deine Quote?', 'Which orders reach your quote?'),
      summary: L('Ausdünnen erklärt, warum weiter entfernte Quotes seltener gefüllt werden – und Schätzen und Prüfen zeigen dir, wie weit du deiner Fill-Rate trauen kannst.',
        'Thinning explains why quotes further out are filled less often – and estimating and testing show you how far you can trust your fill rate.'),
      situation: L(T`<p>Pro Minute kommen im Mittel 6 Marktorders. Deine Quote steht 3 Ticks vom Mittelkurs, und nur Orders, die so tief ins Orderbuch reichen, füllen dich. Mit welcher Rate bekommst du Fills? Und stimmt die 6 überhaupt – oder kommen die Orders in Schüben?</p>`,
        T`<p>On average 6 market orders arrive per minute. Your quote sits 3 ticks from the mid-price, and only orders that reach that deep into the order book fill you. At what rate do you get fills? And is the 6 even right – or do the orders come in bursts?</p>`),
      contributes: L(T`<p>Erreicht jede Order deine Quote unabhängig mit Wahrscheinlichkeit \(e^{-\kappa\delta}\), sind deine Fills wieder ein Poisson-Strom mit ausgedünnter Rate. Mit \(\kappa = 0{,}4\) pro Tick: \[6\,e^{-0{,}4 \cdot 3} = 6\,e^{-1{,}2} \approx ${tex(6 * Math.exp(-1.2), 2)} \text{ Fills pro Minute.}\] Die 6 schätzt du aus Zählungen, mit einem Konfidenzintervall. Der Dispersionsindex \(D\) zeigt, ob die Orders gebündelt kommen – dann ist das Poisson-Intervall zu schmal.</p>`,
        T`<p>If each order independently reaches your quote with probability \(e^{-\kappa\delta}\), your fills are again a Poisson stream with a thinned rate. With \(\kappa = 0.4\) per tick: \[6\,e^{-0.4 \cdot 3} = 6\,e^{-1.2} \approx ${tex(6 * Math.exp(-1.2), 2)} \text{ fills per minute.}\] You estimate the 6 from counts, with a confidence interval. The dispersion index \(D\) shows whether orders come in clusters – then the Poisson interval is too narrow.</p>`),
      later: L(T`<p>Im Avellaneda–Stoikov-Modell in Prozesse 8 ist genau diese Ausdünnung die Fill-Intensität \(A e^{-\kappa\delta}\). Gebündelte Orders kennt das Modell nicht – deine Prüfung aus diesem Level sagt dir, wie weit du ihm trauen kannst.</p>`,
        T`<p>In the Avellaneda–Stoikov model in Processes 8, exactly this thinning is the fill intensity \(A e^{-\kappa\delta}\). The model knows nothing of clustered orders – your check from this level tells you how far you can trust it.</p>`),
      tasks: [mmThinRate, mmRateInterval, mmMaxDistance]
    });
  }
})(window.SL = window.SL || {});
