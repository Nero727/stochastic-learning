/* Statistik und Märkte, Level 4: Zeitreihen und Backtests. Five card lessons, the level's practice tasks, its market-making link and three interview problems. */
(function (SL) {
  'use strict';

  const T = String.raw;
  const L = SL.L;
  const S = SL.stats;
  const { h, clear } = SL.ui;
  const { tex, num, pct } = SL.fmt;
  const AREA = 'maerkte';
  const NS = 'http://www.w3.org/2000/svg';

  // Counts and other whole numbers are entered exactly.
  const COUNT = { abs: 0.01, rel: 0 };
  // Trading days per year: the convention for annualising daily figures.
  const DAYS = 252;
  const ROOT252 = Math.sqrt(DAYS);
  // Rounded to six decimals; "+ 0" turns −0 into 0, so that no "−0" is ever shown.
  const round6 = (x) => Math.round(x * 1e6) / 1e6 + 0;
  const sumOf = (xs) => xs.reduce((a, b) => a + b, 0);

  // Diagnosed mistakes that lie within 2 % of the answer or repeat an earlier one are dropped,
  // so that an answer rounded to three significant digits is still accepted.
  function distinct(answer, mistakes) {
    return mistakes.filter((m, i) => Number.isFinite(m.value) && Math.abs(m.value - answer) > 0.02 * Math.abs(answer) + 1e-12
      && mistakes.findIndex((o) => Math.abs(o.value - m.value) < 1e-12) === i);
  }

  // Returns, volatilities and drawdowns are decimals, and "5 %" is read as 0.05; a bare 5 for 5 % gets this message.
  const pctSlip = (answer) => ({
    value: answer * 100,
    message: L('Gib Renditen, Volatilitäten und Drawdowns als Dezimalzahl oder mit Prozentzeichen ein, etwa 0,05 oder 5 %.',
      'Enter returns, volatilities and drawdowns as a decimal or with a percent sign, e.g. 0.05 or 5%.')
  });

  // A percentage in running text with its sign (+1,2 %), and a percentage inside TeX (1{,}2\,\%).
  const spct = (x, d) => (x > 0 ? '+' : '') + pct(x, d);
  const tpct = (x, d) => tex(round6(x * 100), d) + L('\\,\\%', '\\%');
  // Euros: 100 € in German, €100 in English.
  const eur = (x, d) => L(num(x, d) + ' €', (x < 0 ? '−€' : '€') + num(Math.abs(x), d));

  // Complementary error function (Numerical Recipes, relative error below 1.2e-7).
  function erfc(x) {
    const z = Math.abs(x);
    const t = 1 / (1 + 0.5 * z);
    const r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 +
      t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
    return x >= 0 ? r : 2 - r;
  }

  // Standard normal distribution function, and the four-digit value of Φ(z) that cards and tasks give;
  // answers are computed from the given value, so the learner can reproduce them exactly.
  const Phi = (z) => 0.5 * erfc(-z / Math.SQRT2);
  const PHI = (z) => Math.round(Phi(z) * 1e4) / 1e4;

  // ---------- Shared widget helpers ----------

  function svgNode(tag, attrs) {
    const node = document.createElementNS(NS, tag);
    Object.keys(attrs).forEach((k) => node.setAttribute(k, attrs[k]));
    return node;
  }

  // The clipped group of an SL.Chart that holds bars and curves.
  const plotLayer = (chart) => chart.svg.querySelector('g[clip-path]');

  // A polyline with its own width and opacity, so that thin reference lines stay readable.
  function thinLine(chart, pts, cls, width, opacity) {
    if (!pts.length) return;
    let d = '';
    for (let i = 0; i < pts.length; i += 1) d += (i ? 'L' : 'M') + chart.px(pts[i][0]).toFixed(1) + ' ' + chart.py(pts[i][1]).toFixed(1);
    let style = 'stroke-width:' + width;
    if (opacity) style += ';stroke-opacity:' + opacity;
    plotLayer(chart).appendChild(svgNode('path', { class: 'line ' + cls, d, style }));
  }

  function simButtons(items) {
    return h('div', { class: 'sim-buttons' }, items.map(([label, fn, primary]) => SL.ui.button(label, fn, primary ? 'btn-primary' : '')));
  }

  function setGoal(el, n, target, de, en) {
    el.textContent = n < target
      ? L('Noch ' + (target - n) + ' ' + de + ' bis zum Ziel.', (target - n) + ' more ' + en + ' to reach the goal.')
      : L('Ziel erreicht.', 'Goal reached.');
  }

  function chartBox(el) {
    const box = h('div', { class: 'chart-wrap' });
    el.appendChild(box);
    return box;
  }

  // =====================================================================
  // Lesson 1: Returns and log returns
  // =====================================================================

  const L1_SIMPLE = round6(84 / 80 - 1);
  const L1_TWO = round6(1.1 * 1.1 - 1);
  const L1_LOG = Math.log(84 / 80);
  const L1_LN_DOWN = Math.log(50 / 100);
  const L1_LN_UP = Math.log(75 / 50);
  const L1_LN_BOTH = Math.log(75 / 100);
  const L1_CRASH = Math.log(60 / 100);
  // A week of log returns of an inventory of 1000 shares at 40 €.
  const L1_WEEK = [0.012, -0.004, 0.009, -0.015, 0.006];
  const L1_WEEK_SUM = round6(sumOf(L1_WEEK));
  const L1_WEEK_PRICE = 40 * Math.exp(L1_WEEK_SUM);
  const L1_WEEK_GAIN = 1000 * (L1_WEEK_PRICE - 40);
  // No help: 40 € → 50 € → 40 €, and 1 % a day for 70 days.
  const L1_NH_SUM = round6((50 - 40) / 40 + (40 - 50) / 50);
  const L1_NH70 = Math.pow(1.01, 70) - 1;
  const L1_NH70_LOG = 70 * Math.log(1.01);

  const PATH_DAYS = 20;
  const PATH_MOVES = [0.01, 0.05, 0.2];
  const PATH_TARGET = 3;

  // A price that moves up or down by a fixed percentage each day; the sums of the daily simple and log
  // returns against the return over all 20 days.
  function returnPaths(el, api) {
    let move = 0.05;
    let prices = null;
    let made = 0;
    const seg = SL.ui.segmented({
      label: L('Bewegung pro Tag', 'Move per day'),
      options: PATH_MOVES.map((m) => ({ value: m, label: '±' + pct(m, 0) })),
      value: move,
      onChange: (v) => { move = v; fresh(); draw(); }
    });
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats' });
    const tableBox = h('div', { class: 'table-scroll' });
    const goal = h('p', { class: 'sim-goal' });
    el.append(simButtons([[L('Neuer Pfad (20 Tage)', 'New path (20 days)'), () => {
      fresh();
      made += 1;
      draw();
      if (made >= PATH_TARGET) api.done();
    }, true]]), seg.el, box, stats, tableBox, goal);

    function fresh() {
      prices = [100];
      for (let i = 0; i < PATH_DAYS; i += 1) prices.push(prices[i] * (api.rng.bernoulli(0.5) ? 1 + move : 1 - move));
    }

    function draw() {
      const lo = Math.min(...prices);
      const hi = Math.max(...prices);
      const pad = Math.max(2, 0.1 * (hi - lo));
      clear(box);
      const pts = prices.map((p, i) => [i, p]);
      SL.Chart(box, { x: [0, PATH_DAYS], y: [Math.max(0, lo - pad), hi + pad], height: 190, xLabel: L('Tag', 'Day'), integerX: true })
        .hline(100, { cls: 'c-muted' })
        .line(pts, { cls: 'c-emp' })
        .dots(pts, { cls: 'c-emp', r: 2.5 });
      const simple = [];
      const logs = [];
      for (let i = 0; i < PATH_DAYS; i += 1) {
        simple.push(prices[i + 1] / prices[i] - 1);
        logs.push(Math.log(prices[i + 1] / prices[i]));
      }
      const ups = simple.filter((r) => r > 0).length;
      const end = prices[PATH_DAYS];
      stats.textContent = L(ups + ' Tage hoch; ' + (PATH_DAYS - ups) + ' Tage runter; Kurs am Ende ' + num(end, 2) + ' €',
        ups + ' days up; ' + (PATH_DAYS - ups) + ' days down; price at the end €' + num(end, 2));
      clear(tableBox);
      tableBox.appendChild(SL.ui.statTable(
        [L('über 20 Tage', 'over 20 days'), L('Summe der 20 Tageswerte', 'sum of the 20 daily values'), L('direkt aus Start- und Endkurs', 'straight from first and last price')],
        [
          [L('einfache Rendite', 'simple return'), spct(round6(sumOf(simple)), 1), spct(round6(end / 100 - 1), 1)],
          [L('Log-Rendite', 'log return'), num(round6(sumOf(logs)), 4), num(round6(Math.log(end / 100)), 4)]
        ]));
      setGoal(goal, made, PATH_TARGET, 'neue Pfade', 'new paths');
    }
    fresh();
    draw();
  }

  SL.registerCardLesson({
    id: 'm4-renditen',
    area: AREA,
    level: 4,
    order: 1,
    title: L('Renditen und Log-Renditen', 'Returns and log returns'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L('<p>Eine Aktie fällt an einem Tag um 50 % und steigt am nächsten Tag um 50 %. Wo steht sie danach, verglichen mit dem Start?</p>',
          '<p>A share falls by 50% one day and rises by 50% the next. Where does it stand afterwards, compared with the start?</p>'),
        options: [
          { value: 'same', label: L('Genau beim Startwert', 'Exactly at the starting value'), why: L('So denken viele: −50 % und +50 % heben sich auf. Rechne es gleich nach.', 'Many people think so: −50% and +50% cancel out. You’ll check it in a moment.') },
          { value: 'below', label: L('Darunter', 'Below it'), why: L('Ein gutes Gespür – gleich siehst du, um wie viel.', 'A good instinct – you’ll see by how much in a moment.') },
          { value: 'above', label: L('Darüber', 'Above it'), why: L('Prüfen wir es mit konkreten Zahlen.', 'Let’s check it with concrete numbers.') }
        ],
        explain: L('<p>Rechnen wir mit einem Startkurs von 100 €.</p>', '<p>Let’s work with a starting price of €100.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Start bei 100 €. Am ersten Tag fällt die Aktie um 50 %, am zweiten steigt sie um 50 %. Wo steht sie nach dem zweiten Tag?</p>',
          '<p>Start at €100. On the first day the share falls by 50%, on the second it rises by 50%. Where is it after the second day?</p>'),
        options: [
          { value: 100, label: eur(100), why: L('Die +50 % beziehen sich auf den neuen, halbierten Kurs von 50 €, nicht auf 100 €.', 'The +50% refers to the new, halved price of €50, not to €100.') },
          { value: 75, label: eur(75) },
          { value: 125, label: eur(125), why: L('Nach dem ersten Tag steht sie bei 50 €; 50 % davon sind 25 €.', 'After the first day it stands at €50; 50% of that is €25.') }
        ],
        answer: 75,
        layout: 'grid',
        explain: L(T`<p>Nach dem ersten Tag: \(100 \cdot 0{,}5 = 50\) €. Die +50 % beziehen sich auf diese 50 €: \(50 \cdot 1{,}5 = 75\) €. Insgesamt also −25 %. Um von 50 € wieder auf 100 € zu kommen, bräuchte die Aktie +100 %.</p>`,
          T`<p>After the first day: \(100 \cdot 0.5 = 50\), so €50. The +50% refers to these €50: \(50 \cdot 1.5 = 75\), so €75. That is −25% overall. To get from €50 back to €100, the share would need +100%.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Die <strong>einfache Rendite</strong> von einem Kurs \(P_0\) zu einem Kurs \(P_1\) ist die relative Änderung</p>\[R = \frac{P_1 - P_0}{P_0}.\]<p>Eine Aktie steigt von 80 € auf 84 €. Wie groß ist \(R\)? (Als Dezimalzahl oder in %.)</p>`,
          T`<p>The <strong>simple return</strong> from a price \(P_0\) to a price \(P_1\) is the relative change</p>\[R = \frac{P_1 - P_0}{P_0}.\]<p>A share rises from €80 to €84. What is \(R\)? (As a decimal or in %.)</p>`),
        answer: L1_SIMPLE,
        percentHint: false,
        mistakes: distinct(L1_SIMPLE, [
          { value: 4 / 84, message: L('Geteilt wird durch den alten Kurs 80 €, nicht durch den neuen.', 'You divide by the old price of €80, not by the new one.') },
          { value: 4, message: L('Das ist die Änderung in Euro. Die Rendite setzt sie ins Verhältnis zum alten Kurs.', 'That is the change in euros. The return relates it to the old price.') },
          pctSlip(L1_SIMPLE)
        ]),
        explain: L(T`<p>\(R = \tfrac{84 - 80}{80} = \tfrac{4}{80} = 0{,}05 = 5\,\%\). Für −50 % und +50 % waren die einfachen Renditen also \(-0{,}5\) und \(+0{,}5\). Ihre Summe 0 passt nicht zum Verlust von 25 %.</p>`,
          T`<p>\(R = \tfrac{84 - 80}{80} = \tfrac{4}{80} = 0.05 = 5\%\). For −50% and +50%, the simple returns were therefore \(-0.5\) and \(+0.5\). Their sum, 0, does not match the loss of 25%.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Ein Kurs steigt zwei Tage hintereinander um je 10 %. Wie groß ist die einfache Rendite über beide Tage zusammen?</p>',
          '<p>A price rises by 10% on each of two days in a row. What is the simple return over both days together?</p>'),
        answer: L1_TWO,
        percentHint: false,
        mistakes: distinct(L1_TWO, [
          { value: 0.2, message: L('Die zweiten 10 % beziehen sich auf den schon gestiegenen Kurs. Einfache Renditen addieren sich nicht.', 'The second 10% applies to the price that has already risen. Simple returns do not add up.') },
          pctSlip(L1_TWO)
        ]),
        scaffold: {
          body: L('<p>Start bei 100 €. Wo steht der Kurs nach dem ersten Tag, und um wie viel Euro steigt er am zweiten?</p>', '<p>Start at €100. Where is the price after the first day, and by how many euros does it rise on the second?</p>'),
          options: [
            { value: 'a', label: L('110 €, dann um 11 €', '€110, then by €11') },
            { value: 'b', label: L('110 €, dann um 10 €', '€110, then by €10') },
            { value: 'c', label: L('120 €, dann um 12 €', '€120, then by €12') }
          ],
          answer: 'a',
          explain: L('10 % von 110 € sind 11 €: Der Kurs steht danach bei 121 €.', '10% of €110 is €11: the price then stands at €121.')
        },
        explain: L(T`<p>\(100 \cdot 1{,}1 \cdot 1{,}1 = 121\), also \(R = 0{,}21 = 21\,\%\). Allgemein gilt \(1 + R_{\text{gesamt}} = (1 + R_1)(1 + R_2)\): Einfache Renditen <em>multiplizieren</em> sich über \(1 + R\).</p>`,
          T`<p>\(100 \cdot 1.1 \cdot 1.1 = 121\), so \(R = 0.21 = 21\%\). In general \(1 + R_{\text{total}} = (1 + R_1)(1 + R_2)\): simple returns <em>multiply</em> through \(1 + R\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Bequemer zum Rechnen ist die <strong>Log-Rendite</strong> (Werkzeuge 2):</p>\[r = \ln \frac{P_1}{P_0}.\]<p>Wie groß ist sie für den Anstieg von 80 € auf 84 €?</p>`,
          T`<p>The <strong>log return</strong> (Toolkit 2) is easier to calculate with:</p>\[r = \ln \frac{P_1}{P_0}.\]<p>What is it for the rise from €80 to €84?</p>`),
        answer: L1_LOG,
        percentHint: false,
        mistakes: distinct(L1_LOG, [
          { value: L1_SIMPLE, message: L('Das ist die einfache Rendite. Gesucht ist der Logarithmus des Verhältnisses 84/80.', 'That is the simple return. You need the logarithm of the ratio 84/80.') },
          { value: -L1_LOG, message: L('Vertauscht: neuer Kurs durch alten, also ln(84/80).', 'Swapped: new price over old, so ln(84/80).') },
          pctSlip(L1_LOG)
        ]),
        scaffold: {
          body: T`<p>${L('Was ist das Verhältnis', 'What is the ratio')} \(P_1/P_0\)?</p>`,
          options: [{ value: 'a', label: T`\(${tex(1.05)}\)` }, { value: 'b', label: T`\(${tex(0.05)}\)` }, { value: 'c', label: '4' }],
          answer: 'a',
          explain: L(T`\(84/80 = 1{,}05\); davon nimmst du den natürlichen Logarithmus.`, T`\(84/80 = 1.05\); take the natural logarithm of that.`)
        },
        explain: L(T`<p>\(r = \ln 1{,}05 \approx ${tex(L1_LOG, 4)}\) – fast dieselbe Zahl wie \(R = 0{,}05\). Für kleine Bewegungen ist \(\ln(1 + R) \approx R\).</p>`,
          T`<p>\(r = \ln 1.05 \approx ${tex(L1_LOG, 4)}\) – almost the same number as \(R = 0.05\). For small moves, \(\ln(1 + R) \approx R\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Zurück zu −50 % und +50 %: Die Log-Renditen der beiden Tage sind \(\ln \tfrac{50}{100} \approx ${tex(L1_LN_DOWN, 4)}\) und \(\ln \tfrac{75}{50} \approx ${tex(L1_LN_UP, 4)}\). Was ist ihre Summe?</p>`,
          T`<p>Back to −50% and +50%: the log returns of the two days are \(\ln \tfrac{50}{100} \approx ${tex(L1_LN_DOWN, 4)}\) and \(\ln \tfrac{75}{50} \approx ${tex(L1_LN_UP, 4)}\). What is their sum?</p>`),
        options: [
          { value: 'total', label: L(T`\(\ln \tfrac{75}{100} \approx ${tex(L1_LN_BOTH, 4)}\): genau die Log-Rendite über beide Tage`, T`\(\ln \tfrac{75}{100} \approx ${tex(L1_LN_BOTH, 4)}\): exactly the log return over both days`) },
          { value: 'zero', label: L('0 – die beiden Bewegungen heben sich auf', '0 – the two moves cancel out'), why: L('Das gilt für die einfachen Renditen −0,5 und +0,5. Die Log-Renditen haben verschiedene Beträge.', 'That holds for the simple returns −0.5 and +0.5. The log returns have different sizes.') },
          { value: 'none', label: L('Eine Zahl ohne Bedeutung – Log-Renditen darf man nicht addieren', 'A number without meaning – log returns must not be added'), why: L('Doch: Wegen ln a + ln b = ln(ab) ergibt die Summe genau die Log-Rendite über beide Tage.', 'They may: because ln a + ln b = ln(ab), the sum is exactly the log return over both days.') }
        ],
        answer: 'total',
        explain: L(T`<p>Wegen \(\ln a + \ln b = \ln(ab)\) gilt</p>\[\ln \frac{P_1}{P_0} + \ln \frac{P_2}{P_1} = \ln \frac{P_2}{P_0}.\]<p>Der Zwischenkurs kürzt sich weg: <strong>Log-Renditen addieren sich über die Zeit</strong>, einfache Renditen nicht.</p>`,
          T`<p>Because \(\ln a + \ln b = \ln(ab)\),</p>\[\ln \frac{P_1}{P_0} + \ln \frac{P_2}{P_1} = \ln \frac{P_2}{P_0}.\]<p>The price in between cancels: <strong>log returns add up over time</strong>, simple returns do not.</p>`)
      },
      {
        type: 'sim',
        body: L('<p>Ein Kurs startet bei 100 € und bewegt sich 20 Tage lang jeden Tag um einen festen Prozentsatz nach oben oder unten, beides mit Wahrscheinlichkeit ½. Erzeuge mindestens drei neue Pfade und probiere auch ±20 %. Die Tabelle vergleicht die Summen der Tagesrenditen mit der Rendite über alle 20 Tage.</p>',
          '<p>A price starts at €100 and moves up or down by a fixed percentage every day for 20 days, each with probability ½. Generate at least three new paths and also try ±20%. The table compares the sums of the daily returns with the return over all 20 days.</p>'),
        widget: returnPaths,
        explain: L('<p>Die Summe der Log-Renditen trifft die Log-Rendite über 20 Tage jedes Mal exakt. Die Summe der einfachen Renditen liegt daneben, bei ±20 % weit.</p>',
          '<p>The sum of the log returns hits the 20-day log return exactly every time. The sum of the simple returns misses, by a lot at ±20%.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L('Ein Kurs startete bei 100 € und bewegte sich 20 Tage lang jeden Tag um ±1 %, ±5 % oder ±20 %; verglichen wurden die Summen der einfachen und der Log-Renditen mit der Rendite über alle 20 Tage.',
          'A price started at €100 and moved by ±1%, ±5% or ±20% every day for 20 days; the sums of the simple and of the log returns were compared with the return over all 20 days.'),
        body: L('<p>Welcher Vergleich stimmte bei jedem Pfad exakt?</p>', '<p>Which comparison held exactly on every path?</p>'),
        options: [
          { value: 'log', label: L('Summe der Log-Renditen = Log-Rendite über 20 Tage', 'Sum of the log returns = log return over 20 days') },
          { value: 'simple', label: L('Summe der einfachen Renditen = einfache Rendite über 20 Tage', 'Sum of the simple returns = simple return over 20 days'), why: L('Nur ungefähr, und nur bei ±1 %. Bei ±20 % liegt sie weit daneben: Bei gleich vielen Auf- und Abwärtstagen ist die Summe 0, der Kurs aber gefallen.', 'Only roughly, and only at ±1%. At ±20% it misses by a lot: with as many up days as down days the sum is 0, yet the price has fallen.') },
          { value: 'both', label: L('Beide stimmten exakt', 'Both held exactly'), why: L('Schau auf die Zeile der einfachen Renditen: Die beiden Zahlen unterscheiden sich, bei ±20 % deutlich.', 'Look at the row of the simple returns: the two numbers differ, clearly so at ±20%.') }
        ],
        answer: 'log',
        explain: L(T`<p>Log-Renditen addieren sich exakt, bei jeder Größe der Bewegung. Bei gleich vielen Auf- und Abwärtstagen ist die Summe der einfachen Renditen 0, der Kurs aber gefallen: Jedes Paar aus +20 % und −20 % ergibt den Faktor \(1{,}2 \cdot 0{,}8 = 0{,}96\).</p>`,
          T`<p>Log returns add up exactly, whatever the size of the moves. With as many up days as down days the sum of the simple returns is 0, yet the price has fallen: every pair of +20% and −20% gives the factor \(1.2 \cdot 0.8 = 0.96\).</p>`)
      },
      {
        type: 'number',
        body: L('<p>Du hältst 1000 Aktien, die am Montagmorgen bei 40 € stehen. Ihre Log-Renditen in dieser Woche: ' + L1_WEEK.map((x) => spct(x, 1)).join('; ') + '. Wie groß ist die Log-Rendite über die ganze Woche?</p>',
          '<p>You hold 1,000 shares that stand at €40 on Monday morning. Their log returns this week: ' + L1_WEEK.map((x) => spct(x, 1)).join('; ') + '. What is the log return over the whole week?</p>'),
        answer: L1_WEEK_SUM,
        percentHint: false,
        mistakes: distinct(L1_WEEK_SUM, [
          { value: L1_WEEK_SUM / L1_WEEK.length, message: L('Das ist der Durchschnitt pro Tag. Über die Woche addieren sich die Log-Renditen.', 'That is the average per day. Over the week the log returns add up.') },
          pctSlip(L1_WEEK_SUM)
        ]),
        explain: L(T`<p>\(${L1_WEEK.map((x, i) => (i ? (x < 0 ? ' - ' : ' + ') : '') + tex(i ? Math.abs(x) : x)).join('')} = ${tex(L1_WEEK_SUM)}\). Der Kurs steht jetzt bei \(40 \cdot e^{${tex(L1_WEEK_SUM)}} \approx ${tex(L1_WEEK_PRICE, 2)}\) €, dein Inventar hat also etwa ${num(L1_WEEK_GAIN, 0)} € gewonnen.</p>`,
          T`<p>\(${L1_WEEK.map((x, i) => (i ? (x < 0 ? ' - ' : ' + ') : '') + tex(i ? Math.abs(x) : x)).join('')} = ${tex(L1_WEEK_SUM)}\). The price now stands at \(40 \cdot e^{${tex(L1_WEEK_SUM)}} \approx ${tex(L1_WEEK_PRICE, 2)}\) euros, so your inventory has gained about €${num(L1_WEEK_GAIN, 0)}.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Für welche Bewegung unterscheiden sich einfache Rendite und Log-Rendite deutlich?</p>', '<p>For which move do the simple return and the log return differ clearly?</p>'),
        options: [
          { value: 'tick', label: L('Ein Tick: 100,00 € → 100,01 €', 'One tick: €100.00 → €100.01'), why: L('R = 0,0001 und r = ln 1,0001 ≈ 0,0001: praktisch gleich.', 'R = 0.0001 and r = ln 1.0001 ≈ 0.0001: practically the same.') },
          { value: 'day', label: L('Ein ruhiger Handelstag: 100 € → 102 €', 'A quiet trading day: €100 → €102'), why: L('R = 0,02 und r = ln 1,02 ≈ 0,0198: fast gleich.', 'R = 0.02 and r = ln 1.02 ≈ 0.0198: almost the same.') },
          { value: 'crash', label: L('Ein Crash: 100 € → 60 €', 'A crash: €100 → €60') }
        ],
        answer: 'crash',
        explain: L(T`<p>Beim Crash ist \(R = -0{,}4\), aber \(r = \ln 0{,}6 \approx ${tex(L1_CRASH, 3)}\). Für kleine Bewegungen gilt \(\ln(1 + R) \approx R\). Intraday, wo ein Market Maker in Ticks denkt, ist der Unterschied vernachlässigbar; über Monate und Jahre zählt er.</p>`,
          T`<p>In the crash \(R = -0.4\), but \(r = \ln 0.6 \approx ${tex(L1_CRASH, 3)}\). For small moves, \(\ln(1 + R) \approx R\). Intraday, where a market maker thinks in ticks, the difference is negligible; over months and years it counts.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Ein Kurs steigt von 40 € auf 50 € und fällt am nächsten Tag zurück auf 40 €. Wie groß ist die Summe der beiden einfachen Renditen?</p>',
          '<p>A price rises from €40 to €50 and falls back to €40 the next day. What is the sum of the two simple returns?</p>'),
        answer: L1_NH_SUM,
        percentHint: false,
        mistakes: distinct(L1_NH_SUM, [
          { value: 0, message: L('0 ist die Summe der Log-Renditen. Die einfachen Renditen sind +25 % und −20 %.', '0 is the sum of the log returns. The simple returns are +25% and −20%.') },
          { value: 0.45, message: L('Die zweite Rendite ist negativ: −20 %.', 'The second return is negative: −20%.') },
          pctSlip(L1_NH_SUM)
        ]),
        explain: L(T`<p>\(R_1 = \tfrac{10}{40} = 0{,}25\) und \(R_2 = -\tfrac{10}{50} = -0{,}2\): Summe \(0{,}05\), obwohl der Kurs wieder dort steht, wo er begann. Die Log-Renditen \(\ln 1{,}25\) und \(\ln 0{,}8\) addieren sich dagegen zu \(\ln 1 = 0\).</p>`,
          T`<p>\(R_1 = \tfrac{10}{40} = 0.25\) and \(R_2 = -\tfrac{10}{50} = -0.2\): sum \(0.05\), although the price is back where it began. The log returns \(\ln 1.25\) and \(\ln 0.8\), by contrast, add up to \(\ln 1 = 0\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Eine Aktie steigt 70 Handelstage lang jeden Tag um 1 % (einfache Rendite). Wie groß ist die einfache Rendite über alle 70 Tage zusammen?</p>',
          '<p>A share rises by 1% every day for 70 trading days (simple return). What is the simple return over all 70 days together?</p>'),
        answer: L1_NH70,
        percentHint: false,
        mistakes: distinct(L1_NH70, [
          { value: 0.7, message: L('70 · 1 % addiert die einfachen Renditen. Sie multiplizieren sich: 1,01 hoch 70.', '70 · 1% adds up the simple returns. They multiply: 1.01 to the power of 70.') },
          { value: L1_NH70_LOG, message: L('Das ist die Log-Rendite über 70 Tage. Die einfache Rendite ist e hoch diese Zahl minus 1.', 'That is the log return over 70 days. The simple return is e to the power of this number, minus 1.') },
          pctSlip(L1_NH70)
        ]),
        explain: L(T`<p>\(1{,}01^{70} \approx ${tex(1 + L1_NH70, 3)}\), also \(R \approx ${tex(L1_NH70, 3)}\): gut 100 %, der Kurs hat sich verdoppelt (die Faustregel 70 aus Werkzeuge 2). Über Log-Renditen: \(70 \cdot \ln 1{,}01 \approx ${tex(L1_NH70_LOG, 4)}\) und \(e^{${tex(L1_NH70_LOG, 4)}} - 1 \approx ${tex(L1_NH70, 3)}\).</p>`,
          T`<p>\(1.01^{70} \approx ${tex(1 + L1_NH70, 3)}\), so \(R \approx ${tex(L1_NH70, 3)}\): just over 100%, the price has doubled (the rule of 70 from Toolkit 2). Via log returns: \(70 \cdot \ln 1.01 \approx ${tex(L1_NH70_LOG, 4)}\) and \(e^{${tex(L1_NH70_LOG, 4)}} - 1 \approx ${tex(L1_NH70, 3)}\).</p>`)
      }
    ]
  });

  // =====================================================================
  // Lesson 2: Autocorrelation
  // =====================================================================

  // Bid 99,99 €, ask 100,01 €: half-spread 1 cent, spread s = 2 cents, the mid-price fixed at 100,00 €.
  const L2_HALF = 1;
  const L2_S = 2 * L2_HALF;
  // After a rise of s the last trade was at the ask: next change 0 or −s, each with probability ½.
  const L2_NEXT = 0.5 * 0 + 0.5 * -L2_S;
  // Law of total expectation over the last change (+s, −s with ¼ each; 0 with ½).
  const L2_COV = 0.25 * L2_S * L2_NEXT + 0.25 * -L2_S * -L2_NEXT + 0.5 * 0;
  const L2_VAR = 0.25 * L2_S * L2_S + 0.25 * L2_S * L2_S;
  const L2_RHO = L2_COV / L2_VAR;
  // Roll's estimate from a measured autocovariance of −2,25 cent².
  const L2_ROLL_COV = -2.25;
  const L2_ROLL = 2 * Math.sqrt(-L2_ROLL_COV);
  // No help: −0,36 tick², and a moving mid-price with σ² = 2 cent² per trade.
  const L2_NH_COV = -0.36;
  const L2_NH_ROLL = round6(2 * Math.sqrt(-L2_NH_COV));
  const L2_NH_SIG2 = 2;
  const L2_NH_RHO = -(L2_S / 2) * (L2_S / 2) / (L2_NH_SIG2 + L2_S * L2_S / 2);

  const ROLL_GIVEN = L(T`Roll-Modell: Spread \(s\), jeder Trade unabhängig mit Wahrscheinlichkeit ½ am Bid oder am Ask; bei festem Mittelkurs ist \(\operatorname{Cov}(\Delta p_{t-1}, \Delta p_t) = -(s/2)^2\) und \(\operatorname{Var}(\Delta p) = s^2/2\).`,
    T`Roll’s model: spread \(s\), each trade independently at the bid or the ask with probability ½; with the mid-price fixed, \(\operatorname{Cov}(\Delta p_{t-1}, \Delta p_t) = -(s/2)^2\) and \(\operatorname{Var}(\Delta p) = s^2/2\).`);

  // Two fixed series of 40 values: A with positive, B with negative lag-1 autocorrelation.
  const SERIES_SEED = 4104;
  function twoSeries(el) {
    const rng = SL.random.createRng(SERIES_SEED);
    const a = [];
    const b = [];
    let x = rng.normal();
    let before = rng.normal();
    for (let i = 0; i < 40; i += 1) {
      if (i) x = 0.85 * x + Math.sqrt(1 - 0.85 * 0.85) * rng.normal();
      a.push(x);
      const e = rng.normal();
      b.push((e - before) / Math.SQRT2);
      before = e;
    }
    [['A', a], ['B', b]].forEach(([name, xs]) => {
      el.appendChild(h('p', { class: 'chart-title' }, L('Reihe ', 'Series ') + name));
      const pts = xs.map((v, i) => [i + 1, v]);
      SL.Chart(chartBox(el), { x: [1, 40], y: [-2, 2], height: 130, yTicks: [-1, 0, 1], xTicks: [1, 10, 20, 30, 40] })
        .hline(0, { cls: 'c-muted' })
        .line(pts, { cls: 'c-emp' })
        .dots(pts, { cls: 'c-emp', r: 2.5 });
    });
  }

  const BOUNCE_MID_SD = 1;
  const BOUNCE_BATCH = 200;
  const BOUNCE_TARGET = 600;
  const BOUNCE_SHOWN = 60;
  const BOUNCE_DOTS = 400;

  // Sample autocovariance and autocorrelation at lag 1 of a list of changes.
  function lagOne(xs) {
    const n = xs.length - 1;
    if (n < 2) return null;
    const a = xs.slice(0, n);
    const b = xs.slice(1);
    const ma = S.mean(a);
    const mb = S.mean(b);
    let cov = 0;
    let va = 0;
    for (let i = 0; i < n; i += 1) {
      cov += (a[i] - ma) * (b[i] - mb);
      va += (a[i] - ma) * (a[i] - ma);
    }
    return { cov: cov / (n - 1), rho: S.correlation(a, b), slope: va > 0 ? cov / va : 0, ma, mb };
  }

  // Trade prices that bounce between bid and ask (spread 2 cents), with a fixed or a moving mid-price;
  // each price change plotted against the one before.
  function bounceSim(el, api) {
    let mode = 'fixed';
    let total = 0;
    const runs = { fixed: { mid: [], price: [] }, moving: { mid: [], price: [] } };
    const seg = SL.ui.segmented({
      label: L('Mittelkurs', 'Mid-price'),
      options: [{ value: 'fixed', label: L('fest', 'fixed') }, { value: 'moving', label: L('bewegt sich', 'moves') }],
      value: mode,
      onChange: (v) => { mode = v; draw(); }
    });
    const pathBox = h('div', { class: 'chart-wrap' });
    const scatterBox = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats' });
    const goal = h('p', { class: 'sim-goal' });
    el.append(simButtons([[L('200 Trades', '200 trades'), () => run(BOUNCE_BATCH), true]]), seg.el,
      h('p', { class: 'chart-title' }, L('Die letzten 60 Handelspreise', 'The last 60 trade prices')), pathBox,
      h('p', { class: 'chart-title' }, L('Jede Preisänderung gegen die vorige (Cent)', 'Each price change against the one before (cents)')), scatterBox,
      SL.ui.legend([
        { cls: 'c-emp', label: L('Handelspreis', 'trade price') },
        { cls: 'c-theory is-line', label: L('Mittelkurs; Regressionsgerade', 'mid-price; regression line') }
      ]),
      stats, goal);

    function run(n) {
      const r = runs[mode];
      for (let i = 0; i < n; i += 1) {
        let m = r.mid.length ? r.mid[r.mid.length - 1] : 0;
        if (r.mid.length && mode === 'moving') m += BOUNCE_MID_SD * api.rng.normal();
        r.mid.push(m);
        r.price.push(m + (api.rng.bernoulli(0.5) ? L2_HALF : -L2_HALF));
      }
      total += n;
      draw();
      if (total >= BOUNCE_TARGET) api.done();
    }

    function draw() {
      const r = runs[mode];
      const n = r.price.length;
      const from = Math.max(0, n - BOUNCE_SHOWN);
      const prices = r.price.slice(from).map((p, i) => [from + i + 1, p]);
      const mids = r.mid.slice(from).map((m, i) => [from + i + 1, m]);
      let lo = -2;
      let hi = 2;
      prices.forEach(([, p]) => { lo = Math.min(lo, p - 0.6); hi = Math.max(hi, p + 0.6); });
      clear(pathBox);
      const pc = SL.Chart(pathBox, {
        x: [from + 0.5, from + BOUNCE_SHOWN + 0.5], y: [lo, hi], height: 150, xLabel: L('Trade Nr.', 'Trade no.'),
        yFormat: (v) => SL.fmt.fixed(100 + v / 100, 2), yTicks: mode === 'fixed' ? [-1, 0, 1] : undefined
      });
      if (mids.length) pc.line(mids, { cls: 'c-theory' });
      if (prices.length) {
        thinLine(pc, prices, 'c-emp', 1.2, 0.6);
        pc.dots(prices, { cls: 'c-emp', r: 3 });
      }

      const dp = [];
      for (let i = 1; i < n; i += 1) dp.push(r.price[i] - r.price[i - 1]);
      const stat = lagOne(dp);
      const range = mode === 'fixed' ? 3.5 : 6.5;
      clear(scatterBox);
      const sc = SL.Chart(scatterBox, { x: [-range, range], y: [-range, range], height: 220, xLabel: L('vorige Änderung', 'previous change') })
        .hline(0, { cls: 'c-muted' })
        .vline(0, { cls: 'c-muted' });
      if (stat) {
        const first = Math.max(1, dp.length - BOUNCE_DOTS);
        const pts = [];
        // Fixed mid: the changes are −2, 0 or +2; a small fixed offset per point keeps the dots apart.
        for (let i = first; i < dp.length; i += 1) {
          const jx = mode === 'fixed' ? (((i * 7919) % 101) / 101 - 0.5) * 0.9 : 0;
          const jy = mode === 'fixed' ? (((i * 104729) % 97) / 97 - 0.5) * 0.9 : 0;
          pts.push([dp[i - 1] + jx, dp[i] + jy]);
        }
        sc.dots(pts, { cls: 'c-emp', r: 2.2 });
        const line = (x) => stat.mb + stat.slope * (x - stat.ma);
        sc.line([[-range, line(-range)], [range, line(range)]], { cls: 'c-theory' });
        const roll = stat.cov < 0 ? num(2 * Math.sqrt(-stat.cov), 2) + L(' Cent', ' cents') : L('– (Kovarianz nicht negativ)', '– (covariance not negative)');
        stats.textContent = L(n + ' Trades; Autokorrelation bei Lag 1: ' + num(stat.rho, 2) + '; Autokovarianz: ' + num(stat.cov, 2) + ' Cent²; Roll-Schätzung 2√(−Cov): ' + roll,
          n + ' trades; autocorrelation at lag 1: ' + num(stat.rho, 2) + '; autocovariance: ' + num(stat.cov, 2) + ' cents²; Roll’s estimate 2√(−Cov): ' + roll);
      } else {
        stats.textContent = L('Noch keine Trades mit diesem Mittelkurs.', 'No trades yet with this mid-price.');
      }
      setGoal(goal, total / BOUNCE_BATCH, BOUNCE_TARGET / BOUNCE_BATCH, 'Klicks', 'clicks');
    }
    draw();
  }

  SL.registerCardLesson({
    id: 'm4-autokorrelation',
    area: AREA,
    level: 4,
    order: 2,
    title: L('Autokorrelation', 'Autocorrelation'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L('<p>Bid 99,99 €, Ask 100,01 €, und der Mittelkurs bleibt eine Stunde lang bei 100,00 €. Jeder Trade findet zufällig am Bid oder am Ask statt. Der letzte Handelspreis ist gerade um 2 Cent gestiegen. Was erwartest du für die nächste Änderung?</p>',
          '<p>Bid €99.99, ask €100.01, and the mid-price stays at €100.00 for an hour. Every trade happens at random at the bid or at the ask. The last trade price has just risen by 2 cents. What do you expect for the next change?</p>'),
        options: [
          { value: 'up', label: L('Eher wieder einen Anstieg – der Kurs hat Schwung', 'Rather another rise – the price has momentum'), why: L('So denken viele. Schau gleich, wo der letzte Trade stattfand.', 'Many people think so. In a moment, look at where the last trade took place.') },
          { value: 'down', label: L('Eher einen Rückgang', 'Rather a fall'), why: L('Ein gutes Gespür – warum, klären die nächsten Karten.', 'A good instinct – the next cards show why.') },
          { value: 'none', label: L('Keine Tendenz – Änderungen sind unabhängig', 'No tendency – changes are independent'), why: L('Für den Mittelkurs stimmt das hier. Für den Handelspreis prüfen wir es gleich.', 'That is true of the mid-price here. For the trade price, let’s check.') }
        ],
        explain: L('<p>Der Handelspreis kann hier nur zwei Werte annehmen. Das reicht für eine klare Antwort.</p>', '<p>Here the trade price can take only two values. That is enough for a clear answer.</p>')
      },
      {
        type: 'choice',
        given: L('Bid 99,99 €, Ask 100,01 €, Mittelkurs fest bei 100,00 €; jeder Trade findet am Bid oder am Ask statt.', 'Bid €99.99, ask €100.01, mid-price fixed at €100.00; every trade happens at the bid or at the ask.'),
        body: L('<p>Der letzte Handelspreis ist um 2 Cent gestiegen. Wo fand der letzte Trade statt?</p>', '<p>The last trade price has risen by 2 cents. Where did the last trade take place?</p>'),
        options: [
          { value: 'ask', label: L('Am Ask, 100,01 €', 'At the ask, €100.01') },
          { value: 'bid', label: L('Am Bid, 99,99 €', 'At the bid, €99.99'), why: L('Ein Trade am Bid lässt den Preis fallen oder gleich bleiben. Gestiegen ist er nur, wenn der Trade davor am Bid und dieser am Ask war.', 'A trade at the bid makes the price fall or stay the same. It rose only if the trade before was at the bid and this one at the ask.') },
          { value: 'mid', label: L('Beim Mittelkurs, 100,00 €', 'At the mid-price, €100.00'), why: L('Hier gibt es nur Trades am Bid oder am Ask.', 'Here there are only trades at the bid or at the ask.') }
        ],
        answer: 'ask',
        explain: L('<p>Ein Anstieg um 2 Cent heißt: erst Bid, dann Ask. Der nächste Trade findet wieder am Ask statt (Änderung 0) oder am Bid (Änderung −2 Cent) – ein weiterer Anstieg ist unmöglich.</p>',
          '<p>A rise of 2 cents means: first the bid, then the ask. The next trade happens at the ask again (change 0) or at the bid (change −2 cents) – a further rise is impossible.</p>')
      },
      {
        type: 'number',
        given: L('Bid 99,99 €, Ask 100,01 €, Mittelkurs fest; jeder Trade unabhängig mit Wahrscheinlichkeit ½ am Bid oder am Ask. Der letzte Trade war am Ask.',
          'Bid €99.99, ask €100.01, mid-price fixed; each trade independently at the bid or the ask with probability ½. The last trade was at the ask.'),
        body: L('<p>Welche Änderung des Handelspreises erwartest du im Mittel beim nächsten Trade, in Cent?</p>', '<p>What change of the trade price do you expect on average at the next trade, in cents?</p>'),
        answer: L2_NEXT,
        unit: L('Cent', 'cents'),
        percentHint: false,
        mistakes: distinct(L2_NEXT, [
          { value: 0, message: L('Ein Anstieg ist unmöglich, weil der Trade schon am Ask war. Es bleibt 0 oder −2, je mit ½.', 'A rise is impossible, because the trade was already at the ask. What remains is 0 or −2, each with ½.') },
          { value: -L2_S, message: L('−2 Cent kommen nur mit Wahrscheinlichkeit ½; mit ½ bleibt der Preis gleich.', '−2 cents come only with probability ½; with ½ the price stays the same.') },
          { value: -L2_NEXT, message: L('Das Vorzeichen: Nach einem Trade am Ask kann der Preis nur fallen oder bleiben.', 'The sign: after a trade at the ask the price can only fall or stay.') }
        ]),
        scaffold: {
          body: L('<p>Welche Änderungen sind beim nächsten Trade möglich, und wie wahrscheinlich?</p>', '<p>Which changes are possible at the next trade, and how likely?</p>'),
          options: [
            { value: 'a', label: L('0 oder −2 Cent, je mit ½', '0 or −2 cents, each with ½') },
            { value: 'b', label: L('+2 oder −2 Cent, je mit ½', '+2 or −2 cents, each with ½') },
            { value: 'c', label: L('nur −2 Cent', 'only −2 cents') }
          ],
          answer: 'a',
          explain: L('Wieder am Ask: 0. Am Bid: −2 Cent.', 'At the ask again: 0. At the bid: −2 cents.')
        },
        explain: L(T`<p>\(\tfrac12 \cdot 0 + \tfrac12 \cdot (-2) = -1\) Cent. Nach einem Anstieg ist im Mittel ein Rückgang zu erwarten, obwohl sich der Mittelkurs gar nicht bewegt. Dieses Hin- und Herspringen zwischen Bid und Ask heißt <strong>Bid-Ask-Bounce</strong>.</p>`,
          T`<p>\(\tfrac12 \cdot 0 + \tfrac12 \cdot (-2) = -1\) cent. After a rise you expect a fall on average, although the mid-price does not move at all. This jumping back and forth between bid and ask is called the <strong>bid–ask bounce</strong>.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Zwei Reihen von je 40 Werten um 0. In welcher folgt auf einen Wert über 0 typischerweise einer unter 0, und umgekehrt?</p>', '<p>Two series of 40 values around 0. In which one is a value above 0 typically followed by one below 0, and vice versa?</p>'),
        widget: twoSeries,
        options: [
          { value: 'A', label: L('Reihe A', 'Series A'), why: L('In A folgen auf Werte über 0 meist wieder Werte über 0: Die Reihe läuft in langen Wellen.', 'In A values above 0 are mostly followed by values above 0 again: the series moves in long waves.') },
          { value: 'B', label: L('Reihe B', 'Series B') },
          { value: 'none', label: L('In keiner – Zufall hat kein Gedächtnis', 'In neither – chance has no memory'), why: L('Zufallsreihen können sehr wohl ein Gedächtnis haben. Vergleiche das Zickzack in B mit den Wellen in A.', 'Random series can certainly have a memory. Compare the zigzag in B with the waves in A.') }
        ],
        answer: 'B',
        explain: L(T`<p>Die Korrelation einer Reihe mit ihrer eigenen Vergangenheit heißt <strong>Autokorrelation</strong>:</p>\[\rho(k) = \operatorname{Corr}(x_t,\ x_{t-k}),\]<p>\(k\) ist der Abstand, der <em>Lag</em>. Reihe A hat bei Lag 1 eine positive Autokorrelation, Reihe B eine negative. Berechnet wird sie wie in Wahrscheinlichkeit 7, aus den Paaren (Vorgänger, Nachfolger).</p>`,
          T`<p>The correlation of a series with its own past is called <strong>autocorrelation</strong>:</p>\[\rho(k) = \operatorname{Corr}(x_t,\ x_{t-k}),\]<p>\(k\) is the distance, the <em>lag</em>. Series A has a positive autocorrelation at lag 1, series B a negative one. You compute it as in Probability 7, from the pairs (predecessor, successor).</p>`)
      },
      {
        type: 'sim',
        body: L('<p>Handelspreise mit Bid-Ask-Bounce: Spread 2 Cent, jeder Trade zufällig am Bid oder am Ask. Simuliere mindestens 600 Trades. Das untere Bild trägt jede Preisänderung gegen die vorige auf. Schalte danach auf „bewegt sich“: Dann macht auch der Mittelkurs zufällige Schritte.</p>',
          '<p>Trade prices with a bid–ask bounce: spread 2 cents, each trade at random at the bid or the ask. Simulate at least 600 trades. The lower picture plots each price change against the one before. Then switch to “moves”: the mid-price then takes random steps too.</p>'),
        widget: bounceSim,
        explain: L('<p>Mit festem Mittelkurs liegt die Autokorrelation bei Lag 1 nahe −0,5, und die Regressionsgerade fällt. Bewegt sich der Mittelkurs, rückt sie näher an 0 – die Roll-Schätzung bleibt aber nahe 2 Cent.</p>',
          '<p>With a fixed mid-price the autocorrelation at lag 1 is close to −0.5, and the regression line falls. When the mid-price moves, it gets closer to 0 – but Roll’s estimate stays close to 2 cents.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L('Spread 2 Cent, Mittelkurs fest, jeder Trade unabhängig mit Wahrscheinlichkeit ½ am Bid oder am Ask; aufgetragen war jede Änderung des Handelspreises gegen die vorige.',
          'Spread 2 cents, mid-price fixed, each trade independently at the bid or the ask with probability ½; each change of the trade price was plotted against the one before.'),
        body: L('<p>Welche Autokorrelation bei Lag 1 hatten die Preisänderungen mit festem Mittelkurs?</p>', '<p>What autocorrelation at lag 1 did the price changes have with a fixed mid-price?</p>'),
        options: [
          { value: 'half', label: L('Etwa −0,5', 'About −0.5') },
          { value: 'zero', label: L('Etwa 0 – die Trades sind ja unabhängig', 'About 0 – the trades are independent, after all'), why: L('Die Trades schon, die Preis<em>änderungen</em> nicht: Zwei aufeinanderfolgende Änderungen teilen sich einen Trade.', 'The trades are, the price <em>changes</em> are not: two consecutive changes share a trade.') },
          { value: 'minus1', label: L('Etwa −1: Auf jeden Anstieg folgt ein Rückgang', 'About −1: every rise is followed by a fall'), why: L('Auf einen Anstieg folgt nur mit Wahrscheinlichkeit ½ ein Rückgang; mit ½ bleibt der Preis gleich.', 'A rise is followed by a fall only with probability ½; with ½ the price stays the same.') }
        ],
        answer: 'half',
        explain: L(T`<p>Zwei aufeinanderfolgende Änderungen \(\Delta p_{t-1} = p_{t-1} - p_{t-2}\) und \(\Delta p_t = p_t - p_{t-1}\) teilen sich den Preis \(p_{t-1}\), einmal mit Plus und einmal mit Minus. Daher die negative Autokorrelation. Gleich rechnest du nach, warum es genau −0,5 ist.</p>`,
          T`<p>Two consecutive changes \(\Delta p_{t-1} = p_{t-1} - p_{t-2}\) and \(\Delta p_t = p_t - p_{t-1}\) share the price \(p_{t-1}\), once with a plus and once with a minus. Hence the negative autocorrelation. Next you’ll work out why it is exactly −0.5.</p>`)
      },
      {
        type: 'number',
        given: L('Spread 2 Cent, Mittelkurs fest, jeder Trade unabhängig mit Wahrscheinlichkeit ½ am Bid oder am Ask.', 'Spread 2 cents, mid-price fixed, each trade independently at the bid or the ask with probability ½.'),
        body: L(T`<p>Eine Preisänderung \(\Delta p\) ist \(+2\) oder \(-2\) Cent, jede mit Wahrscheinlichkeit \(\tfrac14\), oder 0 mit Wahrscheinlichkeit \(\tfrac12\). Nach \(+2\) ist die nächste Änderung im Mittel \(-1\), nach \(-2\) im Mittel \(+1\), nach 0 im Mittel 0. Wie groß ist \(E[\Delta p_{t-1} \cdot \Delta p_t]\) in Cent²?</p>`,
          T`<p>A price change \(\Delta p\) is \(+2\) or \(-2\) cents, each with probability \(\tfrac14\), or 0 with probability \(\tfrac12\). After \(+2\) the next change is \(-1\) on average, after \(-2\) it is \(+1\), after 0 it is 0. What is \(E[\Delta p_{t-1} \cdot \Delta p_t]\) in cents²?</p>`),
        answer: L2_COV,
        unit: L('Cent²', 'cents²'),
        percentHint: false,
        mistakes: distinct(L2_COV, [
          { value: 2 * L2_COV, message: L('Die Fälle +2 und −2 haben je nur die Wahrscheinlichkeit ¼.', 'The cases +2 and −2 each have probability only ¼.') },
          { value: L2_RHO, message: L('Das ist die Autokorrelation. Gesucht ist der Erwartungswert des Produkts.', 'That is the autocorrelation. You need the expected value of the product.') },
          { value: 0, message: L('Beide Fälle tragen negativ bei: 2 · (−1) und (−2) · (+1).', 'Both cases contribute negatively: 2 · (−1) and (−2) · (+1).') }
        ]),
        scaffold: {
          body: L(T`<p>Was trägt der Fall \(\Delta p_{t-1} = +2\) bei (Wahrscheinlichkeit mal Wert mal mittlere nächste Änderung)?</p>`, T`<p>What does the case \(\Delta p_{t-1} = +2\) contribute (probability times value times average next change)?</p>`),
          options: [
            { value: 'a', label: T`\(\tfrac14 \cdot 2 \cdot (-1) = -\tfrac12\)` },
            { value: 'b', label: T`\(2 \cdot (-1) = -2\)` },
            { value: 'c', label: T`\(\tfrac14 \cdot 2 = \tfrac12\)` }
          ],
          answer: 'a',
          explain: L('Genauso trägt der Fall −2 noch einmal −½ bei.', 'In the same way, the case −2 contributes another −½.')
        },
        explain: L(T`<p>Mit dem Satz vom totalen Erwartungswert (Wahrscheinlichkeit 7):</p>\[\tfrac14 \cdot 2 \cdot (-1) + \tfrac14 \cdot (-2) \cdot 1 + \tfrac12 \cdot 0 = -1.\]<p>Beide Änderungen haben Erwartungswert 0, also ist das die <strong>Autokovarianz</strong> \(\operatorname{Cov}(\Delta p_{t-1}, \Delta p_t) = -1\) Cent², allgemein \(-(s/2)^2\). Die Varianz einer Änderung ist \(\tfrac14 \cdot 4 + \tfrac14 \cdot 4 = 2\), allgemein \(s^2/2\). Also \(\rho(1) = -1/2\), wie in der Simulation.</p>`,
          T`<p>By the law of total expectation (Probability 7):</p>\[\tfrac14 \cdot 2 \cdot (-1) + \tfrac14 \cdot (-2) \cdot 1 + \tfrac12 \cdot 0 = -1.\]<p>Both changes have expected value 0, so this is the <strong>autocovariance</strong> \(\operatorname{Cov}(\Delta p_{t-1}, \Delta p_t) = -1\) cent², in general \(-(s/2)^2\). The variance of one change is \(\tfrac14 \cdot 4 + \tfrac14 \cdot 4 = 2\), in general \(s^2/2\). So \(\rho(1) = -1/2\), as in the simulation.</p>`)
      },
      {
        type: 'choice',
        given: ROLL_GIVEN,
        body: L(T`<p>Jetzt bewegt sich auch der Mittelkurs: Er macht von Trade zu Trade unabhängige Schritte mit Varianz \(\sigma^2\), unabhängig davon, auf welcher Seite gehandelt wird. Was passiert mit der Autokovarianz der Handelspreisänderungen?</p>`,
          T`<p>Now the mid-price moves as well: from trade to trade it takes independent steps with variance \(\sigma^2\), independent of the side the trades are on. What happens to the autocovariance of the trade price changes?</p>`),
        options: [
          { value: 'same', label: L(T`Sie bleibt \(-(s/2)^2\); nur die Varianz wächst auf \(\sigma^2 + s^2/2\)`, T`It stays \(-(s/2)^2\); only the variance grows to \(\sigma^2 + s^2/2\)`) },
          { value: 'zero', label: L('Sie verschwindet, weil der Mittelkurs alles überdeckt', 'It disappears, because the mid-price drowns everything out'), why: L('Die Schritte des Mittelkurses sind untereinander und mit dem Bounce unkorreliert: Sie fügen der Kovarianz nichts hinzu und nehmen nichts weg.', 'The steps of the mid-price are uncorrelated with each other and with the bounce: they add nothing to the covariance and take nothing away.') },
          { value: 'more', label: L('Sie wird stärker negativ', 'It becomes more negative'), why: L('Eine Irrfahrt hat unkorrelierte Schritte (Prozesse 6). Sie erzeugt keine negative Kovarianz.', 'A random walk has uncorrelated steps (Processes 6). It creates no negative covariance.') }
        ],
        answer: 'same',
        explain: L(T`<p>Die Kovarianz bleibt \(-(s/2)^2\), die Varianz wird \(\sigma^2 + s^2/2\). Die Autokorrelation</p>\[\rho(1) = -\frac{(s/2)^2}{\sigma^2 + s^2/2}\]<p>rückt also Richtung 0. Die Kovarianz verrät den Spread aber weiterhin.</p>`,
          T`<p>The covariance stays \(-(s/2)^2\), the variance becomes \(\sigma^2 + s^2/2\). The autocorrelation</p>\[\rho(1) = -\frac{(s/2)^2}{\sigma^2 + s^2/2}\]<p>therefore moves towards 0. But the covariance still gives away the spread.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Aus \(\operatorname{Cov} = -(s/2)^2\) folgt <strong>Rolls Schätzer</strong> für den Spread:</p>\[s = 2\sqrt{-\operatorname{Cov}(\Delta p_{t-1}, \Delta p_t)}.\]<p>Bei einer Aktie misst du für aufeinanderfolgende Änderungen des Handelspreises die Autokovarianz \(${tex(L2_ROLL_COV)}\) Cent². Welchen Spread schätzt du?</p>`,
          T`<p>From \(\operatorname{Cov} = -(s/2)^2\) follows <strong>Roll’s estimator</strong> of the spread:</p>\[s = 2\sqrt{-\operatorname{Cov}(\Delta p_{t-1}, \Delta p_t)}.\]<p>For a share you measure the autocovariance \(${tex(L2_ROLL_COV)}\) cents² for consecutive changes of the trade price. What spread do you estimate?</p>`),
        answer: L2_ROLL,
        unit: L('Cent', 'cents'),
        percentHint: false,
        mistakes: distinct(L2_ROLL, [
          { value: L2_ROLL / 2, message: L('Das ist der halbe Spread s/2. Verdopple noch.', 'That is the half-spread s/2. Now double it.') },
          { value: -2 * L2_ROLL_COV, message: L('Die Wurzel fehlt: 2 · √2,25.', 'The square root is missing: 2 · √2.25.') },
          { value: -L2_ROLL_COV, message: L('Das ist (s/2)². Zieh die Wurzel und verdopple.', 'That is (s/2)². Take the square root and double it.') }
        ]),
        scaffold: {
          body: L('<p>Was ist −Cov, und was ist seine Wurzel?</p>', '<p>What is −Cov, and what is its square root?</p>'),
          options: [
            { value: 'a', label: L('2,25 und 1,5', '2.25 and 1.5') },
            { value: 'b', label: L('−2,25 und 1,5', '−2.25 and 1.5') },
            { value: 'c', label: L('2,25 und 1,125', '2.25 and 1.125') }
          ],
          answer: 'a',
          explain: L('−(−2,25) = 2,25 und √2,25 = 1,5: Das ist s/2.', '−(−2.25) = 2.25 and √2.25 = 1.5: that is s/2.')
        },
        explain: L(T`<p>\(s = 2\sqrt{2{,}25} = 2 \cdot 1{,}5 = 3\) Cent. Die Annahmen dahinter: Der Mittelkurs ist eine Irrfahrt, unabhängig davon, auf welcher Seite gehandelt wird; jeder Trade findet unabhängig mit Wahrscheinlichkeit ½ am Bid oder am Ask statt; der Spread ist konstant.</p>`,
          T`<p>\(s = 2\sqrt{2.25} = 2 \cdot 1.5 = 3\) cents. The assumptions behind it: the mid-price is a random walk, independent of the side of the trades; each trade happens independently at the bid or the ask with probability ½; the spread is constant.</p>`)
      },
      {
        type: 'choice',
        given: L(T`Rolls Schätzer: \(s = 2\sqrt{-\operatorname{Cov}(\Delta p_{t-1}, \Delta p_t)}\) aus aufeinanderfolgenden Änderungen des Handelspreises.`,
          T`Roll’s estimator: \(s = 2\sqrt{-\operatorname{Cov}(\Delta p_{t-1}, \Delta p_t)}\) from consecutive changes of the trade price.`),
        body: L('<p>Du nutzt Rolls Schätzer für eine Aktie, die du quotierst. Käufe kommen dort aber oft in Serien: Auf einen Kauf folgt eher wieder ein Kauf. Was passiert mit der Schätzung?</p>',
          '<p>You use Roll’s estimator for a share that you quote. But there, buys often come in runs: a buy is more likely to be followed by another buy. What happens to the estimate?</p>'),
        options: [
          { value: 'low', label: L('Die Autokovarianz wird weniger negativ: Roll unterschätzt den Spread', 'The autocovariance becomes less negative: Roll underestimates the spread') },
          { value: 'high', label: L('Roll überschätzt den Spread', 'Roll overestimates the spread'), why: L('Serien von Käufen lassen den Preis öfter am Ask bleiben: weniger Rücksprünge, also eine weniger negative Kovarianz und ein kleinerer Schätzwert.', 'Runs of buys keep the price at the ask more often: fewer bounces back, so a less negative covariance and a smaller estimate.') },
          { value: 'fine', label: L('Nichts – der Schätzer braucht nur einen festen Spread', 'Nothing – the estimator only needs a fixed spread'), why: L('Er braucht auch, dass die Seiten der Trades unabhängig sind. Genau das verletzen Serien.', 'It also needs the sides of the trades to be independent. Runs violate exactly that.') }
        ],
        answer: 'low',
        explain: L('<p>Folgt Kauf auf Kauf, bleibt der Preis öfter am Ask, und es gibt weniger Rücksprünge. Die Autokovarianz wird weniger negativ, im Extremfall sogar positiv – dann liefert die Formel gar keine Zahl. Rolls Schätzer ist ein Modell mit Annahmen, keine direkte Messung des Spreads.</p>',
          '<p>If buy follows buy, the price stays at the ask more often, and there are fewer bounces back. The autocovariance becomes less negative, in extreme cases even positive – then the formula gives no number at all. Roll’s estimator is a model with assumptions, not a direct measurement of the spread.</p>')
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Für einen Future misst du die Autokovarianz aufeinanderfolgender Änderungen des Handelspreises: \(${tex(L2_NH_COV)}\) Tick². Welchen Spread in Ticks schätzt Rolls Modell?</p>`,
          T`<p>For a future you measure the autocovariance of consecutive changes of the trade price: \(${tex(L2_NH_COV)}\) ticks². What spread in ticks does Roll’s model estimate?</p>`),
        answer: L2_NH_ROLL,
        unit: L('Ticks', 'ticks'),
        percentHint: false,
        mistakes: distinct(L2_NH_ROLL, [
          { value: L2_NH_ROLL / 2, message: L('Das ist der halbe Spread s/2.', 'That is the half-spread s/2.') },
          { value: -2 * L2_NH_COV, message: L('Die Wurzel fehlt.', 'The square root is missing.') },
          { value: -L2_NH_COV, message: L('Das ist (s/2)², nicht der Spread.', 'That is (s/2)², not the spread.') }
        ]),
        explain: L(T`<p>\(s = 2\sqrt{0{,}36} = 2 \cdot 0{,}6 = 1{,}2\) Ticks. Quotieren lässt sich ein Spread von 1,2 Ticks nicht: Wechselt der Spread, etwa meist 1 Tick und manchmal 2, liefert Rolls Formel eine Art Mittelwert dazwischen.</p>`,
          T`<p>\(s = 2\sqrt{0.36} = 2 \cdot 0.6 = 1.2\) ticks. No one can quote a spread of 1.2 ticks: if the spread changes, say mostly 1 tick and sometimes 2, Roll’s formula gives a kind of average in between.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        given: L(T`Roll-Modell: \(\operatorname{Cov}(\Delta p_{t-1}, \Delta p_t) = -(s/2)^2\); bewegt sich der Mittelkurs unabhängig mit Varianz \(\sigma^2\) pro Trade, ist \(\operatorname{Var}(\Delta p) = \sigma^2 + s^2/2\).`,
          T`Roll’s model: \(\operatorname{Cov}(\Delta p_{t-1}, \Delta p_t) = -(s/2)^2\); if the mid-price moves independently with variance \(\sigma^2\) per trade, then \(\operatorname{Var}(\Delta p) = \sigma^2 + s^2/2\).`),
        body: L(T`<p>Spread 2 Cent; der Mittelkurs bewegt sich von Trade zu Trade mit Varianz \(\sigma^2 = ${L2_NH_SIG2}\) Cent². Welche Autokorrelation bei Lag 1 erwartest du für die Änderungen des Handelspreises?</p>`,
          T`<p>Spread 2 cents; from trade to trade the mid-price moves with variance \(\sigma^2 = ${L2_NH_SIG2}\) cents². What autocorrelation at lag 1 do you expect for the changes of the trade price?</p>`),
        answer: L2_NH_RHO,
        percentHint: false,
        mistakes: distinct(L2_NH_RHO, [
          { value: L2_RHO, message: L('Das gilt nur bei festem Mittelkurs. Die Varianz ist hier σ² + s²/2 = 4.', 'That holds only with a fixed mid-price. Here the variance is σ² + s²/2 = 4.') },
          { value: -1 / 3, message: L('Der Bounce trägt s²/2 = 2 zur Varianz bei, nicht (s/2)² = 1.', 'The bounce adds s²/2 = 2 to the variance, not (s/2)² = 1.') },
          { value: -1, message: L('Das ist die Kovarianz. Teile noch durch die Varianz.', 'That is the covariance. Now divide by the variance.') }
        ]),
        explain: L(T`<p>\(\rho(1) = \tfrac{-1}{2 + 2} = ${tex(L2_NH_RHO)}\). Je stärker sich der Mittelkurs bewegt, desto näher liegt die Autokorrelation bei 0 – und desto mehr Daten brauchst du, um den Spread aus ihr zu schätzen.</p>`,
          T`<p>\(\rho(1) = \tfrac{-1}{2 + 2} = ${tex(L2_NH_RHO)}\). The more the mid-price moves, the closer the autocorrelation is to 0 – and the more data you need to estimate the spread from it.</p>`)
      }
    ]
  });

  // =====================================================================
  // Lesson 3: Realised volatility
  // =====================================================================

  const L3_YEAR = 0.01 * ROOT252;
  // Five daily log returns in per cent.
  const L3_RET = [1, -2, 0.5, 1.5, -1];
  const L3_RV = round6(sumOf(L3_RET.map((r) => r * r)));
  const L3_VAR = round6(L3_RV / L3_RET.length);
  const L3_DAILY = Math.sqrt(L3_VAR) / 100;
  // Inventory worth 20 000 € with daily volatility 1,6 %, held for a quarter of a trading day.
  const L3_INV = 20000;
  const L3_INV_VOL = 0.016;
  const L3_INV_SD = round6(L3_INV * L3_INV_VOL * Math.sqrt(0.25));
  // The bounce: a 50-€ share with true daily volatility 50 cents (1 %), spread 2 cents, 360 one-minute returns.
  const L3_TRUE = 50;
  const L3_N = 360;
  const L3_BOUNCE = L2_S * L2_S / 2;
  const L3_RV_BOUNCE = L3_TRUE * L3_TRUE + L3_N * L3_BOUNCE;
  const L3_RV_FINE = L3_TRUE * L3_TRUE + 2160 * L3_BOUNCE;
  // No help: weekly 3 %; four daily returns.
  const L3_NH_WEEK = 0.03 * Math.sqrt(52);
  const L3_NH_RET = [0.8, -1.2, 1.6, -0.4];
  const L3_NH_RV = round6(sumOf(L3_NH_RET.map((r) => r * r)));
  const L3_NH_VAR = round6(L3_NH_RV / L3_NH_RET.length);
  const L3_NH_DAY = Math.sqrt(L3_NH_VAR) / 100;
  const L3_NH_YEAR = L3_NH_DAY * ROOT252;

  // Returns in per cent, separated by semicolons, for TeX.
  const texList = (xs) => xs.map((x) => tex(x)).join(';\\ ');

  const SIG_TRADES = 2160;
  const SIG_STEPS = [1, 6, 30, 90, 180, 360];
  // Short tick labels, so that they fit at 320 px; the axis label names the unit (minutes).
  const SIG_LABELS = ['10 s', '1', '5', '15', '30', '60'];
  const SIG_TARGET = 3;
  // Square root of the expected realised variance, in per cent of the 50-€ price: √(50² + n · s²/2) cents, 50 cents = 1 %.
  // The widget compares it with the root of the realised variance averaged over the days (like with like): the average
  // of the single days' roots lies below it on coarse grids (Jensen; about 0.96 % instead of 1 % at 60 minutes).
  const sigExpected = (k) => Math.sqrt(L3_TRUE * L3_TRUE + (SIG_TRADES / k) * L3_BOUNCE) / L3_TRUE;

  // A simplified 6-hour day: a mid-price with true daily volatility 1 %, a trade every 10 seconds at bid or ask;
  // the daily volatility measured from returns on grids from 10 seconds to 60 minutes.
  function signatureSim(el, api) {
    let mode = 'trade';
    let made = 0;
    const days = [];
    const seg = SL.ui.segmented({
      label: L('Gemessen an', 'Measured on'),
      options: [{ value: 'trade', label: L('Handelspreisen', 'trade prices') }, { value: 'mid', label: L('Mittelkursen', 'mid-prices') }],
      value: mode,
      onChange: (v) => { mode = v; draw(); }
    });
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats' });
    const goal = h('p', { class: 'sim-goal' });
    el.append(simButtons([[L('Neuer Handelstag', 'New trading day'), () => {
      simulateDay();
      made += 1;
      draw();
      if (made >= SIG_TARGET) api.done();
    }, true]]), seg.el, box,
    SL.ui.legend([
      { cls: 'c-muted', label: L('einzelne Tage', 'single days') },
      { cls: 'c-emp', label: L('alle Tage: √(mittlere realisierte Varianz)', 'all days: √(average realised variance)') },
      { cls: 'c-theory is-line', label: L('√(erwartete realisierte Varianz)', '√(expected realised variance)') },
      { cls: 'c-alt is-line', label: L('wahre Volatilität', 'true volatility') }
    ]), stats, goal);

    function simulateDay() {
      const step = L3_TRUE / Math.sqrt(SIG_TRADES);
      const mid = new Float64Array(SIG_TRADES + 1);
      const price = new Float64Array(SIG_TRADES + 1);
      for (let i = 0; i <= SIG_TRADES; i += 1) {
        if (i) mid[i] = mid[i - 1] + step * api.rng.normal();
        price[i] = mid[i] + (api.rng.bernoulli(0.5) ? L2_HALF : -L2_HALF);
      }
      const vols = (xs) => SIG_STEPS.map((k) => {
        let rv = 0;
        for (let j = k; j <= SIG_TRADES; j += k) {
          const d = xs[j] - xs[j - k];
          rv += d * d;
        }
        return Math.sqrt(rv) / L3_TRUE;
      });
      days.push({ trade: vols(price), mid: vols(mid) });
    }

    function draw() {
      clear(box);
      const chart = SL.Chart(box, {
        x: [-0.5, SIG_STEPS.length - 0.5], y: [0, 2.2], height: 220, xLabel: L('Abstand der Renditen in Minuten', 'Spacing of the returns in minutes'),
        xTicks: SIG_STEPS.map((k, i) => i), xFormat: (v) => SIG_LABELS[v] || '',
        yTicks: [0, 0.5, 1, 1.5, 2], yFormat: (v) => pct(v / 100, 1)
      });
      chart.hline(1, { cls: 'c-alt' });
      chart.line(SIG_STEPS.map((k, i) => [i, mode === 'trade' ? sigExpected(k) : 1]), { cls: 'c-theory' });
      days.forEach((d) => chart.dots(d[mode].map((v, i) => [i, v]), { cls: 'c-muted', r: 2.5 }));
      if (days.length) {
        // Average the days' realised variances first, then take the root – the same order as for the orange curve.
        const means = SIG_STEPS.map((k, i) => Math.sqrt(S.mean(days.map((d) => d[mode][i] * d[mode][i]))));
        chart.dots(means.map((v, i) => [i, v]), { cls: 'c-emp', r: 5 });
        const at = (i) => pct(means[i] / 100, 2);
        stats.textContent = L(days.length + (days.length === 1 ? ' Tag' : ' Tage') + '; Wurzel der mittleren realisierten Varianz: alle 10 s ' + at(0) + '; alle 5 min ' + at(2) + '; alle 60 min ' + at(5) + ' (wahr: 1 %)',
          days.length + (days.length === 1 ? ' day' : ' days') + '; root of the average realised variance: every 10 s ' + at(0) + '; every 5 min ' + at(2) + '; every 60 min ' + at(5) + ' (true: 1%)');
      } else {
        stats.textContent = L('Noch kein Handelstag simuliert.', 'No trading day simulated yet.');
      }
      setGoal(goal, made, SIG_TARGET, 'Handelstage', 'trading days');
    }
    draw();
  }

  SL.registerCardLesson({
    id: 'm4-volatilitaet',
    area: AREA,
    level: 4,
    order: 3,
    title: L('Realisierte Volatilität', 'Realised volatility'),
    minutes: 12,
    cards: [
      {
        type: 'estimate',
        body: L('<p>Die täglichen Log-Renditen einer Aktie haben eine Standardabweichung von 1 %, und die Tage sind unabhängig. Schätze: Wie groß ist die Standardabweichung der Log-Rendite über ein ganzes Jahr mit 252 Handelstagen?</p>',
          '<p>The daily log returns of a share have a standard deviation of 1%, and the days are independent. Estimate: what is the standard deviation of the log return over a whole year of 252 trading days?</p>'),
        slider: { label: L('Deine Schätzung', 'Your estimate'), min: 1, max: 100, step: 1, value: 30, format: (v) => v + L(' %', '%') },
        feedback(v) {
          const tip = v >= 90
            ? L(' Falls du an 252 · 1 % gedacht hast: Das wären sogar 252 % – Standardabweichungen addieren sich aber nicht.', ' If you were thinking of 252 · 1%: that would even be 252% – but standard deviations do not add up.')
            : '';
          return L('Deine Schätzung: <strong>' + v + ' %</strong>. Merk sie dir – vier Karten weiter rechnest du nach.', 'Your estimate: <strong>' + v + '%</strong>. Remember it – four cards from now you’ll work it out.') + tip;
        }
      },
      {
        type: 'choice',
        body: L('<p>Zwei unabhängige Tage, jede Tages-Log-Rendite mit Standardabweichung 1 %. Wie groß ist die Standardabweichung der Log-Rendite über beide Tage?</p>',
          '<p>Two independent days, each daily log return with standard deviation 1%. What is the standard deviation of the log return over both days?</p>'),
        options: [
          { value: 'two', label: L('2 %', '2%'), why: L('Standardabweichungen addieren sich nicht – Varianzen schon (Wahrscheinlichkeit 7).', 'Standard deviations do not add up – variances do (Probability 7).') },
          { value: 'root', label: L('√2 % ≈ 1,41 %', '√2% ≈ 1.41%') },
          { value: 'one', label: L('1 %', '1%'), why: L('Zwei Tage Zufall streuen mehr als einer.', 'Two days of chance scatter more than one.') }
        ],
        answer: 'root',
        layout: 'grid',
        explain: L(T`<p>Log-Renditen addieren sich, und bei unabhängigen Tagen addieren sich ihre Varianzen: \(1 + 1 = 2\) (in \(\%^2\)), also Standardabweichung \(\sqrt 2\,\% \approx 1{,}41\,\%\). Über \(t\) Tage wächst die Standardabweichung mit \(\sqrt t\), wie bei der Irrfahrt (Prozesse 6). Voraussetzung: keine Autokorrelation.</p>`,
          T`<p>Log returns add up, and for independent days their variances add up: \(1 + 1 = 2\) (in \(\%^2\)), so the standard deviation is \(\sqrt 2\% \approx 1.41\%\). Over \(t\) days the standard deviation grows like \(\sqrt t\), as for the random walk (Processes 6). The condition: no autocorrelation.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Die Standardabweichung der Renditen heißt <strong>Volatilität</strong>. Meist ist sie unbekannt, und du musst sie schätzen. Fünf Tages-Log-Renditen in Prozent: \(${texList(L3_RET)}\). Die <strong>realisierte Varianz</strong> ist die Summe ihrer Quadrate. Wie groß ist sie, in \(\%^2\)?</p>`,
          T`<p>The standard deviation of the returns is called the <strong>volatility</strong>. Usually it is unknown and you have to estimate it. Five daily log returns in per cent: \(${texList(L3_RET)}\). The <strong>realised variance</strong> is the sum of their squares. What is it, in \(\%^2\)?</p>`),
        answer: L3_RV,
        unit: '%²',
        percentHint: false,
        mistakes: distinct(L3_RV, [
          { value: 0, message: L('Die Renditen heben sich auf, ihre Quadrate nicht: Jedes Quadrat ist positiv.', 'The returns cancel, their squares do not: every square is positive.') },
          { value: L3_VAR, message: L('Das ist der Durchschnitt der Quadrate. Gesucht ist die Summe.', 'That is the average of the squares. You need the sum.') },
          { value: sumOf(L3_RET.map(Math.abs)), message: L('Das ist die Summe der Beträge. Quadriere zuerst.', 'That is the sum of the sizes. Square first.') },
          { value: L3_RV / 10000, message: L(T`Gefragt ist in \(\%^2\): Rechne mit den Prozentzahlen, \(1^2 + 2^2 + \dots\)`, T`The question asks in \(\%^2\): work with the per-cent numbers, \(1^2 + 2^2 + \dots\)`) }
        ]),
        explain: L(T`<p>\(1 + 4 + 0{,}25 + 2{,}25 + 1 = 8{,}5\). Das ist dieselbe Summe der Quadrate wie bei der quadratischen Variation in Prozesse 7. Einen Mittelwert zieht man über so kurze Zeiträume nicht ab: Er ist winzig gegen die Schwankung.</p>`,
          T`<p>\(1 + 4 + 0.25 + 2.25 + 1 = 8.5\). This is the same sum of squares as the quadratic variation in Processes 7. Over such short periods no mean is subtracted: it is tiny compared with the fluctuation.</p>`)
      },
      {
        type: 'number',
        given: L(T`Fünf Tages-Log-Renditen; ihre realisierte Varianz (Summe der Quadrate) ist \(8{,}5\) \(\%^2\).`, T`Five daily log returns; their realised variance (sum of squares) is \(8.5\) \(\%^2\).`),
        body: L(T`<p>Jeder Tag trägt im Mittel \(\sigma^2\) zur Summe bei. Schätze daraus die Tagesvolatilität \(\sigma\).</p>`, T`<p>Each day contributes \(\sigma^2\) to the sum on average. From this, estimate the daily volatility \(\sigma\).</p>`),
        answer: L3_DAILY,
        percentHint: false,
        mistakes: distinct(L3_DAILY, [
          { value: Math.sqrt(L3_RV) / 100, message: L('Das ist die Volatilität über alle fünf Tage. Teile vorher durch 5.', 'That is the volatility over all five days. Divide by 5 first.') },
          { value: L3_VAR / 100, message: L(T`Das ist \(\sigma^2 = 1{,}7\) (in \(\%^2\)). Zieh noch die Wurzel.`, T`That is \(\sigma^2 = 1.7\) (in \(\%^2\)). Now take the square root.`) },
          pctSlip(L3_DAILY)
        ]),
        scaffold: {
          body: T`<p>${L('Wie groß ist', 'What is')} \(\hat\sigma^2 = ${tex(L3_RV)}/5\)?</p>`,
          options: [
            { value: 'a', label: T`\(${tex(1.7)}\) \(\%^2\)` },
            { value: 'b', label: T`\(${tex(1.7)}\) \(\%\)` },
            { value: 'c', label: T`\(${tex(42.5)}\) \(\%^2\)` }
          ],
          answer: 'a',
          explain: L('Davon ziehst du noch die Wurzel.', 'Now take its square root.')
        },
        explain: L(T`<p>\(\hat\sigma^2 = 8{,}5/5 = 1{,}7\) (in \(\%^2\)), also \(\hat\sigma = \sqrt{1{,}7}\,\% \approx ${tpct(L3_DAILY, 3)}\). Mit nur fünf Tagen ist diese Schätzung allerdings sehr unsicher.</p>`,
          T`<p>\(\hat\sigma^2 = 8.5/5 = 1.7\) (in \(\%^2\)), so \(\hat\sigma = \sqrt{1.7}\% \approx ${tpct(L3_DAILY, 3)}\). With only five days, though, this estimate is very uncertain.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p><strong>Annualisieren</strong>: Ein Jahr hat etwa 252 Handelstage. Bei unabhängigen Tagen ist die Jahresvolatilität \(\sigma_{\text{Jahr}} = \sigma_{\text{Tag}} \cdot \sqrt{252}\). Wie groß ist sie bei einer Tagesvolatilität von 1 %?</p>`,
          T`<p><strong>Annualising</strong>: a year has about 252 trading days. For independent days the annual volatility is \(\sigma_{\text{year}} = \sigma_{\text{day}} \cdot \sqrt{252}\). What is it for a daily volatility of 1%?</p>`),
        answer: L3_YEAR,
        percentHint: false,
        mistakes: distinct(L3_YEAR, [
          { value: 2.52, message: L('Standardabweichungen wachsen mit √252, nicht mit 252.', 'Standard deviations grow with √252, not with 252.') },
          { value: 0.01, message: L('Über ein Jahr streut die Rendite mehr als über einen Tag.', 'Over a year the return scatters more than over one day.') },
          pctSlip(L3_YEAR)
        ]),
        explain: L(T`<p>\(1\,\% \cdot \sqrt{252} \approx 1\,\% \cdot ${tex(ROOT252, 2)} \approx ${tpct(L3_YEAR, 1)}\). Vergleiche mit deiner Schätzung vom Anfang. Umgekehrt gehört zu einer Jahresvolatilität von 20 % eine Tagesvolatilität von \(20\,\%/\sqrt{252} \approx ${tpct(0.2 / ROOT252, 2)}\).</p>`,
          T`<p>\(1\% \cdot \sqrt{252} \approx 1\% \cdot ${tex(ROOT252, 2)} \approx ${tpct(L3_YEAR, 1)}\). Compare with your estimate from the start. The other way round, an annual volatility of 20% goes with a daily volatility of \(20\%/\sqrt{252} \approx ${tpct(0.2 / ROOT252, 2)}\).</p>`)
      },
      {
        type: 'number',
        body: L('<p>Du hältst Inventar im Wert von ' + eur(L3_INV) + '. Die Tagesvolatilität der Aktie ist 1,6 %. Nimm an, die Schwankung verteilt sich gleichmäßig über den Handelstag. Wie groß ist die Standardabweichung deines Gewinns, wenn du das Inventar einen Viertel-Handelstag lang hältst?</p>',
          '<p>You hold inventory worth ' + eur(L3_INV) + '. The daily volatility of the share is 1.6%. Assume the fluctuation is spread evenly over the trading day. What is the standard deviation of your profit if you hold the inventory for a quarter of a trading day?</p>'),
        answer: L3_INV_SD,
        unit: '€',
        percentHint: false,
        mistakes: distinct(L3_INV_SD, [
          { value: L3_INV * L3_INV_VOL * 0.25, message: L('Ein Viertel der Zeit ist nicht ein Viertel des Risikos: Die Standardabweichung wächst mit √t.', 'A quarter of the time is not a quarter of the risk: the standard deviation grows with √t.') },
          { value: L3_INV * L3_INV_VOL, message: L('Das ist das Risiko für den ganzen Tag. Du hältst nur ein Viertel davon.', 'That is the risk for the whole day. You hold for only a quarter of it.') },
          { value: L3_INV_VOL * 0.5, message: L('Das ist die Volatilität der Rendite. Multipliziere mit dem Inventarwert.', 'That is the volatility of the return. Multiply by the value of the inventory.') }
        ]),
        explain: L(T`<p>\(20\,000 \cdot 0{,}016 \cdot \sqrt{0{,}25} = 20\,000 \cdot 0{,}016 \cdot 0{,}5 = ${tex(L3_INV_SD)}\) €. Für kleine Bewegungen ist der Gewinn ungefähr Inventarwert mal Rendite. Deshalb misst ein Market Maker das Risiko seines Inventars in Volatilität.</p>`,
          T`<p>\(20\,000 \cdot 0.016 \cdot \sqrt{0.25} = 20\,000 \cdot 0.016 \cdot 0.5 = ${tex(L3_INV_SD)}\), so €${num(L3_INV_SD)}. For small moves the profit is roughly the value of the inventory times the return. That is why a market maker measures the risk of an inventory in volatility.</p>`)
      },
      {
        type: 'sim',
        body: L('<p>Ein vereinfachter Handelstag von 6 Stunden: Der Mittelkurs einer 50-€-Aktie schwankt mit der wahren Tagesvolatilität 1 % (50 Cent). Alle 10 Sekunden wird am Bid oder am Ask gehandelt, Spread 2 Cent. Die Tagesvolatilität wird aus Renditen im Abstand von 10 Sekunden bis 60 Minuten geschätzt. Simuliere mindestens drei Tage und schalte auch auf Mittelkurse um.</p>',
          '<p>A simplified 6-hour trading day: the mid-price of a €50 share fluctuates with the true daily volatility of 1% (50 cents). Every 10 seconds there is a trade at the bid or the ask, spread 2 cents. The daily volatility is estimated from returns spaced 10 seconds to 60 minutes apart. Simulate at least three days, and also switch to mid-prices.</p>'),
        widget: signatureSim,
        explain: L('<p>Je feiner das Raster, desto höher die gemessene Volatilität: Alle 10 Sekunden misst du gut 1,6 % statt 1 %. Ab etwa 5 Minuten liegt die Messung nahe am wahren Wert, schwankt aber von Tag zu Tag stärker. Mit Mittelkursen verschwindet der Effekt. Blau mittelt erst die realisierten Varianzen der Tage und zieht dann die Wurzel, wie Orange; das Mittel der grauen Tageswerte selbst läge bei groben Rastern etwas tiefer.</p>',
          '<p>The finer the grid, the higher the measured volatility: every 10 seconds you measure over 1.6% instead of 1%. From about 5 minutes on the measurement is close to the true value, but varies more from day to day. With mid-prices the effect disappears. Blue first averages the days’ realised variances and then takes the root, as orange does; the average of the grey day values themselves would lie a little lower on coarse grids.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L('Wahre Tagesvolatilität 1 %; Handelspreise springen zwischen Bid und Ask (Spread 2 Cent); geschätzt wurde aus Renditen im Abstand von 10 Sekunden bis 60 Minuten.',
          'True daily volatility 1%; trade prices bounce between bid and ask (spread 2 cents); the estimate used returns spaced 10 seconds to 60 minutes apart.'),
        body: L('<p>Was hat die Simulation mit Handelspreisen gezeigt?</p>', '<p>What did the simulation with trade prices show?</p>'),
        options: [
          { value: 'fine', label: L('Feines Raster: deutlich zu hohe Volatilität; grobes Raster: nahe am wahren Wert, aber unruhiger', 'Fine grid: far too high a volatility; coarse grid: close to the true value, but noisier') },
          { value: 'best', label: L('Das feinste Raster trifft den wahren Wert am besten – es nutzt die meisten Daten', 'The finest grid hits the true value best – it uses the most data'), why: L('Ohne Bounce wäre das so (Prozesse 7). Mit Bid-Ask-Bounce misst ein feines Raster vor allem den Spread.', 'Without the bounce that would be so (Processes 7). With a bid–ask bounce a fine grid mostly measures the spread.') },
          { value: 'same', label: L('Alle Raster liefern ungefähr dasselbe', 'All grids give about the same'), why: L('Vergleiche die Punkte bei 10 Sekunden und bei 60 Minuten: Sie liegen weit auseinander.', 'Compare the dots at 10 seconds and at 60 minutes: they lie far apart.') }
        ],
        answer: 'fine',
        explain: L(T`<p>Jede Rendite enthält neben der echten Bewegung den Sprung zwischen Bid und Ask. Der trägt pro Rendite im Mittel \(s^2/2\) zur realisierten Varianz bei, egal wie kurz das Intervall ist. Ein feines Raster hat viele Renditen, also viel Bounce.</p>`,
          T`<p>Besides the true move, every return contains the jump between bid and ask. On average it adds \(s^2/2\) per return to the realised variance, however short the interval. A fine grid has many returns, so a lot of bounce.</p>`)
      },
      {
        type: 'number',
        given: L(T`50-€-Aktie mit wahrer Tagesvolatilität 50 Cent (1 %); Handelspreise mit Bid-Ask-Bounce, Spread \(s = 2\) Cent; der Bounce-Anteil einer Preisänderung hat die Varianz \(s^2/2\).`,
          T`€50 share with true daily volatility 50 cents (1%); trade prices with a bid–ask bounce, spread \(s = 2\) cents; the bounce part of a price change has variance \(s^2/2\).`),
        body: L(T`<p>Du rechnest mit den ${L3_N} Ein-Minuten-Renditen eines Tages. Welche realisierte Varianz erwartest du für den Tag, in Cent²?</p>`,
          T`<p>You work with the ${L3_N} one-minute returns of a day. What realised variance do you expect for the day, in cents²?</p>`),
        answer: L3_RV_BOUNCE,
        unit: L('Cent²', 'cents²'),
        percentHint: false,
        mistakes: distinct(L3_RV_BOUNCE, [
          { value: L3_TRUE * L3_TRUE, message: L('Das ist nur die echte Varianz 50². Dazu kommt 360-mal der Bounce.', 'That is only the true variance 50². Add the bounce 360 times.') },
          { value: L3_TRUE * L3_TRUE + L3_N, message: L('Der Bounce trägt s²/2 = 2 bei, nicht (s/2)² = 1.', 'The bounce adds s²/2 = 2, not (s/2)² = 1.') },
          { value: L3_TRUE * L3_TRUE + L3_N * L2_S * L2_S, message: L('Der Bounce trägt s²/2 = 2 bei, nicht s² = 4.', 'The bounce adds s²/2 = 2, not s² = 4.') },
          { value: L3_N * L3_BOUNCE, message: L('Das ist nur der Bounce. Die echte Varianz 50² kommt dazu.', 'That is only the bounce. The true variance 50² comes on top.') }
        ]),
        scaffold: {
          body: L('<p>Wie viel trägt der Bounce pro Rendite im Mittel zur Summe der Quadrate bei?</p>', '<p>How much does the bounce add per return to the sum of squares, on average?</p>'),
          options: [
            { value: 'a', label: L(T`\(s^2/2 = 2\) Cent²`, T`\(s^2/2 = 2\) cents²`) },
            { value: 'b', label: L(T`\((s/2)^2 = 1\) Cent²`, T`\((s/2)^2 = 1\) cent²`) },
            { value: 'c', label: L(T`\(s = 2\) Cent`, T`\(s = 2\) cents`) }
          ],
          answer: 'a',
          explain: L('Das ist die Varianz einer Preisänderung bei festem Mittelkurs, aus der Lektion zur Autokorrelation.', 'That is the variance of a price change with a fixed mid-price, from the lesson on autocorrelation.')
        },
        explain: L(T`<p>\(50^2 + ${L3_N} \cdot 2 = 2500 + ${L3_N * L3_BOUNCE} = ${L3_RV_BOUNCE}\) Cent². Das entspricht einer Tagesvolatilität von \(\sqrt{${L3_RV_BOUNCE}} \approx ${tex(Math.sqrt(L3_RV_BOUNCE), 1)}\) Cent \(\approx ${tpct(Math.sqrt(L3_RV_BOUNCE) / 5000, 2)}\) statt 1 %. Mit allen 2160 Zehn-Sekunden-Renditen wären es \(${L3_RV_FINE}\) Cent², also etwa \(${tpct(Math.sqrt(L3_RV_FINE) / 5000, 2)}\).</p>`,
          T`<p>\(50^2 + ${L3_N} \cdot 2 = 2500 + ${L3_N * L3_BOUNCE} = ${L3_RV_BOUNCE}\) cents². That corresponds to a daily volatility of \(\sqrt{${L3_RV_BOUNCE}} \approx ${tex(Math.sqrt(L3_RV_BOUNCE), 1)}\) cents \(\approx ${tpct(Math.sqrt(L3_RV_BOUNCE) / 5000, 2)}\) instead of 1%. With all 2160 ten-second returns it would be \(${L3_RV_FINE}\) cents², so about \(${tpct(Math.sqrt(L3_RV_FINE) / 5000, 2)}\).</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Du willst die Volatilität einer Aktie, die du quotierst, aus Intraday-Daten schätzen. Was ist ein sinnvoller Weg?</p>',
          '<p>You want to estimate the volatility of a share that you quote from intraday data. What is a sensible way?</p>'),
        options: [
          { value: 'every', label: L('Jeden Trade nutzen – mehr Daten sind immer besser', 'Use every trade – more data is always better'), why: L('Bei Handelspreisen wächst der Bounce-Anteil mit der Zahl der Renditen: Mehr Daten liefern hier einen falscheren Wert.', 'With trade prices the bounce part grows with the number of returns: here more data give a more wrong value.') },
          { value: 'mid', label: L('Mittelkurse statt Handelspreisen nutzen oder gröber abtasten, etwa alle 5 Minuten', 'Use mid-prices instead of trade prices, or sample more coarsely, say every 5 minutes') },
          { value: 'mean', label: L('Vor dem Quadrieren den Mittelwert abziehen', 'Subtract the mean before squaring'), why: L('Der Mittelwert der Renditen ist winzig. Das Problem ist der Bounce, nicht der Mittelwert.', 'The mean of the returns is tiny. The problem is the bounce, not the mean.') }
        ],
        answer: 'mid',
        explain: L('<p>Mittelkurse springen nicht zwischen Bid und Ask, und grobes Abtasten macht den Bounce-Anteil klein gegen die echte Bewegung. Der Preis dafür: weniger Renditen, also eine unruhigere Schätzung. Es gibt auch Schätzer, die feine und grobe Raster verbinden.</p>',
          '<p>Mid-prices do not jump between bid and ask, and coarse sampling makes the bounce part small compared with the true move. The price for that: fewer returns, so a noisier estimate. There are also estimators that combine fine and coarse grids.</p>')
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Die wöchentlichen Log-Renditen einer Aktie haben eine Volatilität von 3 %. Wie groß ist die annualisierte Volatilität, mit 52 Wochen pro Jahr?</p>',
          '<p>The weekly log returns of a share have a volatility of 3%. What is the annualised volatility, with 52 weeks per year?</p>'),
        answer: L3_NH_WEEK,
        percentHint: false,
        mistakes: distinct(L3_NH_WEEK, [
          { value: 0.03 * 52, message: L('Mal √52, nicht mal 52.', 'Times √52, not times 52.') },
          { value: 0.03 * ROOT252, message: L('√252 gilt für Tage. Hier sind es 52 Wochen.', '√252 is for days. Here there are 52 weeks.') },
          pctSlip(L3_NH_WEEK)
        ]),
        explain: L(T`<p>\(3\,\% \cdot \sqrt{52} \approx 3\,\% \cdot ${tex(Math.sqrt(52), 2)} \approx ${tpct(L3_NH_WEEK, 1)}\).</p>`,
          T`<p>\(3\% \cdot \sqrt{52} \approx 3\% \cdot ${tex(Math.sqrt(52), 2)} \approx ${tpct(L3_NH_WEEK, 1)}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Vier Tages-Log-Renditen in Prozent: \(${texList(L3_NH_RET)}\). Schätze daraus die annualisierte Volatilität.</p>`,
          T`<p>Four daily log returns in per cent: \(${texList(L3_NH_RET)}\). Estimate the annualised volatility from them.</p>`),
        answer: L3_NH_YEAR,
        percentHint: false,
        mistakes: distinct(L3_NH_YEAR, [
          { value: L3_NH_DAY, message: L('Das ist die Tagesvolatilität. Annualisiere noch mit √252.', 'That is the daily volatility. Now annualise with √252.') },
          { value: Math.sqrt(L3_NH_RV) / 100 * ROOT252, message: L('Teile die Summe der Quadrate erst durch die 4 Tage.', 'First divide the sum of squares by the 4 days.') },
          { value: L3_NH_VAR / 100 * ROOT252, message: L(T`\(1{,}2\) ist \(\hat\sigma^2\) in \(\%^2\). Zieh erst die Wurzel.`, T`\(1.2\) is \(\hat\sigma^2\) in \(\%^2\). Take the square root first.`) },
          pctSlip(L3_NH_YEAR)
        ]),
        explain: L(T`<p>Summe der Quadrate \(0{,}64 + 1{,}44 + 2{,}56 + 0{,}16 = ${tex(L3_NH_RV)}\), also \(\hat\sigma^2 = ${tex(L3_NH_RV)}/4 = ${tex(L3_NH_VAR)}\) und \(\hat\sigma \approx ${tpct(L3_NH_DAY, 3)}\) pro Tag, also \(${tpct(L3_NH_DAY, 3)} \cdot \sqrt{252} \approx ${tpct(L3_NH_YEAR, 1)}\) pro Jahr.</p>`,
          T`<p>Sum of squares \(0.64 + 1.44 + 2.56 + 0.16 = ${tex(L3_NH_RV)}\), so \(\hat\sigma^2 = ${tex(L3_NH_RV)}/4 = ${tex(L3_NH_VAR)}\) and \(\hat\sigma \approx ${tpct(L3_NH_DAY, 3)}\) per day, so \(${tpct(L3_NH_DAY, 3)} \cdot \sqrt{252} \approx ${tpct(L3_NH_YEAR, 1)}\) per year.</p>`)
      }
    ]
  });

  // =====================================================================
  // Lesson 4: Sharpe ratio and drawdown
  // =====================================================================

  const L4_SR_A = round6(0.1 / 0.5);
  const L4_SR_B = round6(0.2 / 2);
  // A market-making desk: 1000 € a day on average, standard deviation 4000 €.
  const L4_DESK = round6(1000 / 4000) * ROOT252;
  // A three-month backtest (63 trading days) with annualised Sharpe ratio 2.
  const L4_T = 2 * Math.sqrt(63 / DAYS);
  const L4_PHI1 = PHI(1);
  const L4_P = round6(1 - L4_PHI1);
  const L4_YEARS = Math.pow(2 / 1, 2);
  // Weekly account values in thousand €.
  const L4_EQ = [100, 104, 101, 107, 99, 103, 110, 105];
  // No help: monthly 1 % on 2 %; month-end values in thousand €.
  const L4_NH_MONTH = round6(0.01 / 0.02) * Math.sqrt(12);
  const L4_NH_EQ = [200, 230, 210, 250, 240, 190, 220, 260];

  // Largest fall from a running peak to a later value: absolute, relative to that peak, and where.
  function maxDrawdown(values) {
    let peak = values[0];
    let peakAt = 0;
    const best = { abs: 0, rel: 0, peak: values[0], low: values[0], from: 0, to: 0 };
    values.forEach((v, i) => {
      if (v > peak) {
        peak = v;
        peakAt = i;
      }
      if (peak - v > best.abs) Object.assign(best, { abs: peak - v, peak, low: v, from: peakAt, to: i });
      if (peak > 0) best.rel = Math.max(best.rel, (peak - v) / peak);
    });
    return best;
  }
  const L4_DD = maxDrawdown(L4_EQ);
  const L4_NH_DD = maxDrawdown(L4_NH_EQ);

  const EQ_SD = 10;
  const EQ_TARGET = 5;

  // A year of daily profits (thousand €) with a chosen true Sharpe ratio; the largest drawdown and the measured Sharpe ratio.
  function equitySim(el, api) {
    let sr = 1;
    let made = 0;
    let last = null;
    const measured = { 0: [], 1: [], 2: [] };
    const seg = SL.ui.segmented({
      label: L('Wahre Sharpe-Ratio (pro Jahr)', 'True Sharpe ratio (per year)'),
      options: [0, 1, 2].map((v) => ({ value: v, label: String(v) })),
      value: sr,
      onChange: (v) => { if (v === sr) return; sr = v; last = null; draw(); }
    });
    const pathBox = h('div', { class: 'chart-wrap' });
    const srBox = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats' });
    const goal = h('p', { class: 'sim-goal' });
    el.append(simButtons([[L('Neues Jahr', 'New year'), () => {
      year();
      made += 1;
      draw();
      if (made >= EQ_TARGET) api.done();
    }, true]]), seg.el,
    h('p', { class: 'chart-title' }, L('Kontostand im zuletzt simulierten Jahr (Tsd. €)', 'Account in the latest simulated year (thousand €)')), pathBox,
    h('p', { class: 'chart-title' }, L('Gemessene Sharpe-Ratio jedes simulierten Jahres', 'Measured Sharpe ratio of every simulated year')), srBox,
    SL.ui.legend([
      { cls: 'c-emp is-line', label: L('Kontostand', 'account') },
      { cls: 'c-muted is-line', label: L('bisheriger Höchststand', 'running peak') },
      { cls: 'c-bad', label: L('maximaler Drawdown', 'maximum drawdown') },
      { cls: 'c-theory is-line', label: L('wahre Sharpe-Ratio', 'true Sharpe ratio') }
    ]), stats, goal);

    function year() {
      const mu = (sr * EQ_SD) / ROOT252;
      const pnl = [];
      const path = [0];
      for (let d = 1; d <= DAYS; d += 1) {
        const x = mu + EQ_SD * api.rng.normal();
        pnl.push(x);
        path.push(path[d - 1] + x);
      }
      const m = (S.mean(pnl) / S.sd(pnl)) * ROOT252;
      measured[sr].push(m);
      last = { path, m, dd: maxDrawdown(path) };
    }

    function draw() {
      clear(pathBox);
      if (last) {
        const lo = Math.min(...last.path);
        const hi = Math.max(...last.path);
        const pad = 0.08 * (hi - lo) + 5;
        const chart = SL.Chart(pathBox, { x: [0, DAYS], y: [lo - pad, hi + pad], height: 180, xLabel: L('Handelstag', 'Trading day') })
          .hline(0, { cls: 'c-muted' });
        let peak = -Infinity;
        thinLine(chart, last.path.map((v, i) => { peak = Math.max(peak, v); return [i, peak]; }), 'c-muted', 1.5, 0.8);
        chart.line(last.path.map((v, i) => [i, v]), { cls: 'c-emp' });
        if (last.dd.abs > 0) {
          thinLine(chart, [[last.dd.to, last.dd.low], [last.dd.to, last.dd.peak]], 'c-bad', 2.5);
          chart.dots([[last.dd.from, last.dd.peak], [last.dd.to, last.dd.low]], { cls: 'c-bad', r: 4 });
        }
      } else {
        SL.Chart(pathBox, { x: [0, DAYS], y: [-100, 100], height: 180, xLabel: L('Handelstag', 'Trading day') }).hline(0, { cls: 'c-muted' });
      }
      const ms = measured[sr];
      clear(srBox);
      SL.Chart(srBox, { x: [0.5, Math.max(8, ms.length) + 0.5], y: [-3, 5], height: 150, xLabel: L('Jahr', 'Year'), integerX: true, yTicks: [-2, 0, 2, 4] })
        .hline(0, { cls: 'c-muted' })
        .hline(sr, { cls: 'c-theory' })
        .dots(ms.map((v, i) => [i + 1, v]), { cls: 'c-emp', r: 4 });
      if (last) {
        const spread = ms.length > 1 ? L('; Standardabweichung ' + num(S.sd(ms), 2), '; standard deviation ' + num(S.sd(ms), 2)) : '';
        stats.textContent = L('Zuletzt simuliertes Jahr: gemessene Sharpe-Ratio ' + num(last.m, 2) + '; maximaler Drawdown ' + num(last.dd.abs, 0) + ' Tsd. € (Tag ' + last.dd.from + ' bis ' + last.dd.to + '). Wahre Sharpe-Ratio ' + sr + ': ' + ms.length + (ms.length === 1 ? ' Jahr' : ' Jahre') + ', gemessen im Mittel ' + num(S.mean(ms), 2) + spread,
          'Latest simulated year: measured Sharpe ratio ' + num(last.m, 2) + '; maximum drawdown ' + num(last.dd.abs, 0) + ' thousand € (day ' + last.dd.from + ' to ' + last.dd.to + '). True Sharpe ratio ' + sr + ': ' + ms.length + (ms.length === 1 ? ' year' : ' years') + ', measured on average ' + num(S.mean(ms), 2) + spread);
      } else {
        stats.textContent = ms.length
          ? L('Wahre Sharpe-Ratio ' + sr + ': ' + ms.length + ' Jahre simuliert. Klicke auf „Neues Jahr“.', 'True Sharpe ratio ' + sr + ': ' + ms.length + ' years simulated. Click “New year”.')
          : L('Noch kein Jahr mit wahrer Sharpe-Ratio ' + sr + '.', 'No year yet with true Sharpe ratio ' + sr + '.');
      }
      setGoal(goal, made, EQ_TARGET, 'Jahre', 'years');
    }
    draw();
  }

  SL.registerCardLesson({
    id: 'm4-sharpe',
    area: AREA,
    level: 4,
    order: 4,
    title: L('Sharpe-Ratio und Drawdown', 'Sharpe ratio and drawdown'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L('<p>Zwei Strategien: A verdient im Mittel 0,10 % pro Tag bei einer täglichen Standardabweichung von 0,5 %. B verdient 0,20 % pro Tag bei 2 %. Welche ist besser?</p>',
          '<p>Two strategies: A earns 0.10% a day on average with a daily standard deviation of 0.5%. B earns 0.20% a day with 2%. Which one is better?</p>'),
        options: [
          { value: 'A', label: L('A – sie verdient mehr pro Einheit Risiko', 'A – it earns more per unit of risk'), why: L('Ein guter Gedanke. Was er genau bedeutet, rechnen wir gleich.', 'A good thought. We’ll work out exactly what it means in a moment.') },
          { value: 'B', label: L('B – sie verdient doppelt so viel', 'B – it earns twice as much'), why: L('Doppelt so viel Gewinn, aber viermal so viel Schwankung. Lohnt sich das?', 'Twice the profit, but four times the fluctuation. Is that worth it?') },
          { value: 'same', label: L('Das lässt sich nicht vergleichen', 'They cannot be compared'), why: L('Vergleichbar werden sie, wenn du die Positionsgröße anpasst – gleich.', 'They become comparable once you adjust the position size – in a moment.') }
        ],
        explain: L('<p>Der Trick: Die Größe einer Position kannst du frei wählen.</p>', '<p>The trick: you are free to choose the size of a position.</p>')
      },
      {
        type: 'choice',
        given: L('Strategie A: im Mittel 0,10 % pro Tag, tägliche Standardabweichung 0,5 %.', 'Strategy A: 0.10% a day on average, daily standard deviation 0.5%.'),
        body: L('<p>Du handelst A mit doppelter Positionsgröße. Dann verdienst du im Mittel 0,20 % pro Tag, so viel wie B. Wie groß ist die tägliche Standardabweichung jetzt?</p>',
          '<p>You trade A with twice the position size. Then you earn 0.20% a day on average, as much as B. What is the daily standard deviation now?</p>'),
        options: [
          { value: 'one', label: L('1 %', '1%') },
          { value: 'half', label: L('0,5 % – die Strategie ist ja dieselbe', '0.5% – it is the same strategy, after all'), why: L('Doppelte Position heißt doppelte Gewinne und Verluste: Die Standardabweichung verdoppelt sich.', 'Twice the position means twice the gains and losses: the standard deviation doubles.') },
          { value: 'two', label: L('2 %, wie bei B', '2%, as for B'), why: L('Die Standardabweichung verdoppelt sich nur: 2 · 0,5 % = 1 %.', 'The standard deviation only doubles: 2 · 0.5% = 1%.') }
        ],
        answer: 'one',
        explain: L(T`<p>\(\operatorname{sd}(2X) = 2\operatorname{sd}(X) = 1\,\%\). Mit doppelter Größe verdient A so viel wie B, bei halber Schwankung. Entscheidend ist also das Verhältnis von Mittelwert zu Standardabweichung, und das ändert sich nicht mit der Positionsgröße.</p>`,
          T`<p>\(\operatorname{sd}(2X) = 2\operatorname{sd}(X) = 1\%\). Doubled, A earns as much as B, with half the fluctuation. So what counts is the ratio of mean to standard deviation, and it does not change with the position size.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Dieses Verhältnis heißt <strong>Sharpe-Ratio</strong>:</p>\[\text{SR} = \frac{\text{mittlere Rendite}}{\text{Standardabweichung der Rendite}}.\]<p>(Streng genommen zieht man von der Rendite vorher den risikolosen Zins ab; wir lassen ihn hier weg.) Wie groß ist die tägliche Sharpe-Ratio von A, mit 0,10 % im Mittel und Standardabweichung 0,5 %?</p>`,
          T`<p>This ratio is called the <strong>Sharpe ratio</strong>:</p>\[\text{SR} = \frac{\text{mean return}}{\text{standard deviation of the return}}.\]<p>(Strictly, the risk-free rate is subtracted from the return first; we leave it out here.) What is the daily Sharpe ratio of A, with 0.10% on average and standard deviation 0.5%?</p>`),
        answer: L4_SR_A,
        percentHint: false,
        mistakes: distinct(L4_SR_A, [
          { value: 1 / L4_SR_A, message: L('Umgekehrt: Mittelwert durch Standardabweichung.', 'The other way round: mean divided by standard deviation.') },
          { value: L4_SR_B, message: L('Das ist B: 0,20 % durch 2 %.', 'That is B: 0.20% divided by 2%.') }
        ]),
        explain: L(T`<p>\(\text{SR}_A = 0{,}10/0{,}5 = ${tex(L4_SR_A)}\) pro Tag, \(\text{SR}_B = 0{,}20/2 = ${tex(L4_SR_B)}\). A ist doppelt so gut. Die Sharpe-Ratio hat keine Einheit: Die Prozente kürzen sich weg.</p>`,
          T`<p>\(\text{SR}_A = 0.10/0.5 = ${tex(L4_SR_A)}\) per day, \(\text{SR}_B = 0.20/2 = ${tex(L4_SR_B)}\). A is twice as good. The Sharpe ratio has no unit: the per cents cancel.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Dein Market-Making-Desk verdient im Mittel 1000 € pro Tag, bei einer Standardabweichung von 4000 €. Sharpe-Ratios gibt man meist <strong>annualisiert</strong> an: Über 252 unabhängige Tage wächst der Mittelwert mit 252, die Standardabweichung nur mit \(\sqrt{252}\). Wie groß ist die annualisierte Sharpe-Ratio?</p>`,
          T`<p>Your market-making desk earns €1,000 a day on average, with a standard deviation of €4,000. Sharpe ratios are usually quoted <strong>annualised</strong>: over 252 independent days the mean grows with 252, the standard deviation only with \(\sqrt{252}\). What is the annualised Sharpe ratio?</p>`),
        answer: L4_DESK,
        percentHint: false,
        mistakes: distinct(L4_DESK, [
          { value: 0.25, message: L('Das ist die tägliche Sharpe-Ratio. Annualisiere noch.', 'That is the daily Sharpe ratio. Now annualise it.') },
          { value: 0.25 * DAYS, message: L('Der Mittelwert wächst mit 252, die Standardabweichung mit √252 – das Verhältnis also mit √252.', 'The mean grows with 252, the standard deviation with √252 – so the ratio grows with √252.') },
          { value: 0.25 / ROOT252, message: L('Multiplizieren, nicht teilen: Über ein Jahr wächst der Mittelwert schneller als die Standardabweichung.', 'Multiply, do not divide: over a year the mean grows faster than the standard deviation.') }
        ]),
        scaffold: {
          body: L('<p>Wie groß sind der Mittelwert und die Standardabweichung über ein Jahr?</p>', '<p>What are the mean and the standard deviation over a year?</p>'),
          options: [
            { value: 'a', label: L('252 000 € und 4000 € · √252 ≈ 63 500 €', '€252,000 and €4,000 · √252 ≈ €63,500') },
            { value: 'b', label: L('252 000 € und 4000 € · 252 = 1 008 000 €', '€252,000 and €4,000 · 252 = €1,008,000') },
            { value: 'c', label: L('1000 € · √252 und 4000 € · √252', '€1,000 · √252 and €4,000 · √252') }
          ],
          answer: 'a',
          explain: L('Mittelwerte addieren sich über die Tage, Varianzen auch – die Standardabweichung wächst also nur mit √252.', 'Means add up over the days, and so do variances – so the standard deviation grows only with √252.')
        },
        explain: L(T`<p>\(\tfrac{1000}{4000} \cdot \sqrt{252} = 0{,}25 \cdot ${tex(ROOT252, 2)} \approx ${tex(L4_DESK, 2)}\). Allgemein: \(\text{SR}_{\text{Jahr}} = \text{SR}_{\text{Tag}} \cdot \sqrt{252}\). Ein Market Maker verdient viele kleine Spreads pro Tag. Bleibt das Inventarrisiko dabei klein, ist seine Sharpe-Ratio hoch.</p>`,
          T`<p>\(\tfrac{1000}{4000} \cdot \sqrt{252} = 0.25 \cdot ${tex(ROOT252, 2)} \approx ${tex(L4_DESK, 2)}\). In general: \(\text{SR}_{\text{year}} = \text{SR}_{\text{day}} \cdot \sqrt{252}\). A market maker earns many small spreads a day. If the inventory risk stays small, the Sharpe ratio is high.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Der Test aus Märkte 2 für den mittleren Tagesgewinn hat die Teststatistik \(\bar x/(s/\sqrt n)\), mit \(n\) Handelstagen; dort hieß sie \(z\), hier wie in Märkte 3 \(t\). Weil \(\bar x/s\) die tägliche Sharpe-Ratio ist, gilt</p>\[t = \text{SR}_{\text{Tag}} \sqrt n = \text{SR}_{\text{Jahr}} \sqrt{\text{Jahre}}.\]<p>Ein Backtest über drei Monate (63 Handelstage) zeigt eine annualisierte Sharpe-Ratio von 2. Wie groß ist \(t\)?</p>`,
          T`<p>The test from Markets 2 for the mean daily profit has the test statistic \(\bar x/(s/\sqrt n)\), with \(n\) trading days; there it was called \(z\), here, as in Markets 3, \(t\). Because \(\bar x/s\) is the daily Sharpe ratio,</p>\[t = \text{SR}_{\text{day}} \sqrt n = \text{SR}_{\text{year}} \sqrt{\text{years}}.\]<p>A backtest over three months (63 trading days) shows an annualised Sharpe ratio of 2. What is \(t\)?</p>`),
        answer: L4_T,
        percentHint: false,
        mistakes: distinct(L4_T, [
          { value: 2, message: L('Die Sharpe-Ratio gilt pro Jahr, der Backtest dauert nur ein Viertel Jahr: mal √0,25.', 'The Sharpe ratio is per year, the backtest lasts only a quarter of a year: times √0.25.') },
          { value: 2 * 0.25, message: L('Mal √0,25 = 0,5, nicht mal 0,25.', 'Times √0.25 = 0.5, not times 0.25.') },
          { value: 2 * Math.sqrt(63), message: L('Mit √63 multiplizierst du die tägliche Sharpe-Ratio, nicht die jährliche.', 'You multiply the daily Sharpe ratio by √63, not the annual one.') }
        ]),
        scaffold: {
          body: L('<p>Wie viele Jahre sind 63 Handelstage?</p>', '<p>How many years are 63 trading days?</p>'),
          options: [{ value: 'a', label: num(0.25) }, { value: 'b', label: num(0.5) }, { value: 'c', label: '63' }],
          answer: 'a',
          explain: L('63/252 = 0,25 Jahre, und √0,25 = 0,5.', '63/252 = 0.25 years, and √0.25 = 0.5.')
        },
        explain: L(T`<p>\(t = 2 \cdot \sqrt{63/252} = 2 \cdot \sqrt{0{,}25} = 2 \cdot 0{,}5 = ${tex(L4_T)}\). Die beeindruckende Zahl 2 schrumpft zu einem t-Wert von 1.</p>`,
          T`<p>\(t = 2 \cdot \sqrt{63/252} = 2 \cdot \sqrt{0.25} = 2 \cdot 0.5 = ${tex(L4_T)}\). The impressive number 2 shrinks to a t-statistic of 1.</p>`)
      },
      {
        type: 'choice',
        given: L('Backtest über drei Monate mit annualisierter Sharpe-Ratio 2, also t = 1.', 'Backtest over three months with annualised Sharpe ratio 2, so t = 1.'),
        body: L(T`<p>Was sagt \(t = 1\) über einen echten Vorteil? Es ist \(\Phi(1) \approx ${tex(L4_PHI1)}\).</p>`, T`<p>What does \(t = 1\) say about a real edge? Use \(\Phi(1) \approx ${tex(L4_PHI1)}\).</p>`),
        options: [
          { value: 'strong', label: L('Ein starker Beleg für einen echten Vorteil', 'Strong evidence of a real edge'), why: L('Der einseitige p-Wert ist 1 − 0,8413 ≈ 0,16, weit über 5 %.', 'The one-sided p-value is 1 − 0.8413 ≈ 0.16, far above 5%.') },
          { value: 'weak', label: L('Ein schwacher Beleg: Eine Strategie ohne Vorteil schafft das in etwa jedem sechsten Quartal', 'Weak evidence: a strategy without an edge manages this in about one three-month period in six') },
          { value: 'loss', label: L('Die Strategie verliert Geld', 'The strategy loses money'), why: L('Ein positiver t-Wert spricht eher für Gewinn – nur eben sehr schwach.', 'A positive t-statistic points towards profit, if anything – only very weakly.') }
        ],
        answer: 'weak',
        explain: L(T`<p>Einseitiger p-Wert \(1 - ${tex(L4_PHI1)} \approx ${tex(L4_P, 2)}\). Drei Monate mit Sharpe-Ratio 2 sind ein schwacher Beleg – und das noch vor Kosten und vor der Frage, wie viele Varianten ausprobiert wurden.</p>`,
          T`<p>One-sided p-value \(1 - ${tex(L4_PHI1)} \approx ${tex(L4_P, 2)}\). Three months with a Sharpe ratio of 2 are weak evidence – and that is before costs, and before asking how many variants were tried.</p>`)
      },
      {
        type: 'number',
        given: L(T`t-Wert des mittleren Tagesgewinns: \(t = \text{SR}_{\text{Jahr}} \sqrt{\text{Jahre}}\).`, T`t-statistic of the mean daily profit: \(t = \text{SR}_{\text{year}} \sqrt{\text{years}}\).`),
        body: L('<p>Eine Strategie hat eine wahre annualisierte Sharpe-Ratio von 1. Wie viele Jahre Daten brauchst du, bis der t-Wert im Mittel 2 erreicht?</p>',
          '<p>A strategy has a true annualised Sharpe ratio of 1. How many years of data do you need until the t-statistic reaches 2 on average?</p>'),
        answer: L4_YEARS,
        tol: COUNT,
        unit: L('Jahre', 'years'),
        percentHint: false,
        mistakes: distinct(L4_YEARS, [
          { value: 2, message: L('t wächst mit √Jahre: Für doppeltes t brauchst du viermal so viel Zeit.', 't grows with √years: twice the t takes four times as long.') },
          { value: 1, message: L('Nach einem Jahr ist t = 1 · √1 = 1. Gesucht ist t = 2.', 'After one year t = 1 · √1 = 1. You need t = 2.') }
        ]),
        explain: L(T`<p>\(1 \cdot \sqrt{\text{Jahre}} = 2\), also 4 Jahre. Allgemein: \(\text{Jahre} = (t/\text{SR})^2\). Bei einer Sharpe-Ratio von 0,5 wären es schon 16 Jahre: Kleine Vorteile lassen sich über Tagesrenditen kaum beweisen.</p>`,
          T`<p>\(1 \cdot \sqrt{\text{years}} = 2\), so 4 years. In general: \(\text{years} = (t/\text{SR})^2\). With a Sharpe ratio of 0.5 it would already be 16 years: small edges can hardly be proven from daily returns.</p>`)
      },
      {
        type: 'sim',
        body: L('<p>Ein Jahr Handel (252 Tage) mit einer wahren annualisierten Sharpe-Ratio von 0, 1 oder 2; Tagesgewinne in Tsd. €. Rot markiert ist der größte Rückgang von einem bisherigen Höchststand. Simuliere mindestens fünf Jahre und vergleiche die gemessenen Sharpe-Ratios mit der wahren.</p>',
          '<p>A year of trading (252 days) with a true annualised Sharpe ratio of 0, 1 or 2; daily profits in thousand €. Marked in red is the largest fall from a running peak. Simulate at least five years and compare the measured Sharpe ratios with the true one.</p>'),
        widget: equitySim,
        explain: L('<p>Die gemessene Sharpe-Ratio eines Jahres streut etwa ±1 um den wahren Wert. Auch Strategien mit Sharpe-Ratio 2 haben Phasen, in denen sie lange unter ihrem Höchststand liegen.</p>',
          '<p>The measured Sharpe ratio of a year scatters about ±1 around the true value. Even strategies with a Sharpe ratio of 2 have spells in which they stay below their peak for a long time.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L('Simuliert wurden Handelsjahre mit 252 Tagen und einer wahren annualisierten Sharpe-Ratio von 0, 1 oder 2; gemessen wurde die Sharpe-Ratio jedes Jahres.',
          'Trading years of 252 days with a true annualised Sharpe ratio of 0, 1 or 2 were simulated; the Sharpe ratio of each year was measured.'),
        body: L('<p>Wie stark schwankte die gemessene Sharpe-Ratio eines Jahres um den wahren Wert?</p>', '<p>How much did the measured Sharpe ratio of a year vary around the true value?</p>'),
        options: [
          { value: 'one', label: L('Um etwa ±1: Ein Jahr mit wahrer Sharpe-Ratio 1 kann leicht 0 oder 2 zeigen', 'By about ±1: a year with a true Sharpe ratio of 1 can easily show 0 or 2') },
          { value: 'tiny', label: L('Kaum – 252 Tage sind viele Daten', 'Hardly at all – 252 days are a lot of data'), why: L('Für die Sharpe-Ratio zählen Jahre, nicht Tage: Ihr Standardfehler ist etwa 1/√Jahre.', 'For the Sharpe ratio, years count, not days: its standard error is about 1/√years.') },
          { value: 'huge', label: L('Um ±5 oder mehr', 'By ±5 or more'), why: L('Schau auf das untere Bild: Fast alle Punkte liegen innerhalb von ±2 um den wahren Wert.', 'Look at the lower picture: almost all dots lie within ±2 of the true value.') }
        ],
        answer: 'one',
        explain: L(T`<p>Aus demselben Grund wie \(t = \text{SR}\sqrt{\text{Jahre}}\): Die gemessene Sharpe-Ratio über \(T\) Jahre hat ungefähr die Standardabweichung \(1/\sqrt T\), über ein Jahr also etwa 1, über vier Jahre etwa 0,5.</p>`,
          T`<p>For the same reason as \(t = \text{SR}\sqrt{\text{years}}\): the measured Sharpe ratio over \(T\) years has a standard deviation of about \(1/\sqrt T\), so about 1 over one year and about 0.5 over four years.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Der <strong>maximale Drawdown</strong> ist der größte Rückgang von einem bisherigen Höchststand zu einem späteren Tiefpunkt. Ein Konto zeigt am Ende jeder Woche, in Tsd. €: ' + L4_EQ.join('; ') + '. Wie groß ist der maximale Drawdown in Tsd. €?</p>',
          '<p>The <strong>maximum drawdown</strong> is the largest fall from a running peak to a later low. An account shows at the end of each week, in thousand €: ' + L4_EQ.join('; ') + '. What is the maximum drawdown in thousand €?</p>'),
        answer: L4_DD.abs,
        tol: COUNT,
        unit: L('Tsd. €', 'thousand €'),
        percentHint: false,
        mistakes: distinct(L4_DD.abs, [
          { value: Math.max(...L4_EQ) - Math.min(...L4_EQ), message: L('110 kommt erst nach 99: Der Tiefpunkt muss nach dem Höchststand liegen.', '110 comes only after 99: the low must come after the peak.') },
          { value: L4_EQ[6] - L4_EQ[7], message: L('Das ist der Rückgang am Ende, von 110 auf 105. Weiter vorn gibt es einen größeren.', 'That is the fall at the end, from 110 to 105. Earlier there is a larger one.') },
          { value: L4_EQ[1] - L4_EQ[2], message: L('Von 104 auf 101 – es gibt einen größeren Rückgang.', 'From 104 to 101 – there is a larger fall.') }
        ]),
        explain: L(T`<p>Der Höchststand ${L4_DD.peak} fällt auf ${L4_DD.low}: \(${L4_DD.peak} - ${L4_DD.low} = ${L4_DD.abs}\) Tsd. €, also \(${L4_DD.abs}/${L4_DD.peak} \approx ${tpct(L4_DD.abs / L4_DD.peak, 1)}\) des Höchststands. Der Abstand von 110 zu 99 zählt nicht, weil der Tiefpunkt vor diesem Höchststand liegt. Verlustgrenzen werden oft genau so gemessen: vom bisherigen Höchststand aus.</p>`,
          T`<p>The peak ${L4_DD.peak} falls to ${L4_DD.low}: \(${L4_DD.peak} - ${L4_DD.low} = ${L4_DD.abs}\) thousand €, that is \(${L4_DD.abs}/${L4_DD.peak} \approx ${tpct(L4_DD.abs / L4_DD.peak, 1)}\) of the peak. The distance from 110 to 99 does not count, because the low comes before that peak. Loss limits are often measured exactly like this: from the running peak.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Eine Strategie verdient im Mittel 1 % pro Monat, bei einer monatlichen Standardabweichung von 2 %. Wie groß ist ihre annualisierte Sharpe-Ratio?</p>',
          '<p>A strategy earns 1% a month on average, with a monthly standard deviation of 2%. What is its annualised Sharpe ratio?</p>'),
        answer: L4_NH_MONTH,
        percentHint: false,
        mistakes: distinct(L4_NH_MONTH, [
          { value: 0.5, message: L('Das ist die monatliche Sharpe-Ratio. Ein Jahr hat 12 Monate: mal √12.', 'That is the monthly Sharpe ratio. A year has 12 months: times √12.') },
          { value: 0.5 * 12, message: L('Mal √12, nicht mal 12.', 'Times √12, not times 12.') },
          { value: 0.5 * ROOT252, message: L('Hier sind es Monate, nicht Tage: √12 statt √252.', 'These are months, not days: √12 instead of √252.') }
        ]),
        explain: L(T`<p>\(\tfrac{1}{2} \cdot \sqrt{12} \approx ${tex(L4_NH_MONTH, 2)}\).</p>`, T`<p>\(\tfrac{1}{2} \cdot \sqrt{12} \approx ${tex(L4_NH_MONTH, 2)}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Kontostände am Monatsende, in Tsd. €: ' + L4_NH_EQ.join('; ') + '. Wie groß ist der maximale Drawdown in Prozent des Höchststands?</p>',
          '<p>Account values at the end of each month, in thousand €: ' + L4_NH_EQ.join('; ') + '. What is the maximum drawdown as a percentage of the peak?</p>'),
        answer: L4_NH_DD.rel,
        percentHint: false,
        mistakes: distinct(L4_NH_DD.rel, [
          { value: L4_NH_DD.abs / L4_NH_DD.low, message: L('Der Drawdown wird auf den Höchststand bezogen, nicht auf den Tiefpunkt.', 'The drawdown is measured relative to the peak, not to the low.') },
          { value: (Math.max(...L4_NH_EQ) - L4_NH_DD.low) / Math.max(...L4_NH_EQ), message: L('Der Höchststand 260 kommt erst nach dem Tiefpunkt 190.', 'The peak of 260 comes only after the low of 190.') },
          { value: L4_NH_DD.abs, message: L('Das sind Tsd. €. Gesucht ist der Anteil am Höchststand.', 'That is in thousand €. You need the share of the peak.') },
          pctSlip(L4_NH_DD.rel)
        ]),
        explain: L(T`<p>Vom Höchststand ${L4_NH_DD.peak} auf ${L4_NH_DD.low}: \(${L4_NH_DD.abs}/${L4_NH_DD.peak} = ${tex(L4_NH_DD.rel)} = ${tpct(L4_NH_DD.rel, 1)}\).</p>`,
          T`<p>From the peak ${L4_NH_DD.peak} to ${L4_NH_DD.low}: \(${L4_NH_DD.abs}/${L4_NH_DD.peak} = ${tex(L4_NH_DD.rel)} = ${tpct(L4_NH_DD.rel, 1)}\).</p>`)
      }
    ]
  });

  // =====================================================================
  // Lesson 5: Honest backtests
  // =====================================================================

  // Under "no edge", the Sharpe ratio measured over one year is roughly standard normal: P(SR ≥ 1,645) ≈ 0,05.
  const L5_ONE = round6(1 - 0.95);
  const L5_K = 20;
  const L5_ANY = 1 - Math.pow(0.95, L5_K);
  // Bonferroni for 50 variants: one-sided 0,001, t ≥ 3,09; a backtest over 2 years.
  const L5_Z = 3.09;
  const L5_NEED = L5_Z / Math.SQRT2;
  // Costs: 500 € a day before costs, 300 € costs, standard deviation 2000 €.
  const L5_NET = round6((500 - 300) / 2000) * ROOT252;
  const L5_GROSS = round6(500 / 2000) * ROOT252;
  // No help: 30 variants; the best of 10 with Sharpe ratio 3 over 6 months.
  const L5_NH_K = 30;
  const L5_NH_ANY = 1 - Math.pow(0.95, L5_NH_K);
  const L5_NH_T = 3 * Math.sqrt(0.5);

  const OOS_KS = [1, 10, 100];
  const OOS_TARGET = 5;

  // The annualised Sharpe ratio measured over one year of daily returns of a variant without any edge.
  function yearSharpe(rng) {
    let s = 0;
    let q = 0;
    for (let d = 0; d < DAYS; d += 1) {
      const x = rng.normal();
      s += x;
      q += x * x;
    }
    const m = s / DAYS;
    return (m / Math.sqrt((q - DAYS * m * m) / (DAYS - 1))) * ROOT252;
  }

  // Variants without edge: the best of k in a one-year backtest, then one year out of sample.
  function oosSim(el, api) {
    let k = 10;
    let made = 0;
    let last = null;
    const rounds = { 1: [], 10: [], 100: [] };
    const seg = SL.ui.segmented({
      label: L('Getestete Varianten pro Runde', 'Variants tested per round'),
      options: OOS_KS.map((v) => ({ value: v, label: String(v) })),
      value: k,
      onChange: (v) => { if (v === k) return; k = v; last = null; draw(); }
    });
    const btBox = h('div', { class: 'chart-wrap' });
    const roundBox = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats' });
    const goal = h('p', { class: 'sim-goal' });
    el.append(simButtons([[L('Neue Runde', 'New round'), () => {
      const is = [];
      for (let i = 0; i < k; i += 1) is.push(yearSharpe(api.rng));
      let best = 0;
      is.forEach((v, i) => { if (v > is[best]) best = i; });
      const oos = yearSharpe(api.rng);
      rounds[k].push({ is: is[best], oos });
      last = { is, best, oos };
      made += 1;
      draw();
      if (made >= OOS_TARGET) api.done();
    }, true]]), seg.el,
    h('p', { class: 'chart-title' }, L('Letzte Runde: Sharpe-Ratio jeder Variante im Backtest', 'Last round: Sharpe ratio of each variant in the backtest')), btBox,
    h('p', { class: 'chart-title' }, L('Alle Runden: die beste im Backtest und dieselbe danach', 'All rounds: the best in the backtest and the same one afterwards')), roundBox,
    SL.ui.legend([
      { cls: 'c-muted', label: L('andere Varianten', 'other variants') },
      { cls: 'c-theory', label: L('beste In-Sample', 'best in sample') },
      { cls: 'c-alt', label: L('dieselbe Out-of-Sample', 'the same out of sample') }
    ]), stats, goal);

    function draw() {
      const yTicks = [-2, 0, 2, 4];
      clear(btBox);
      const c1 = SL.Chart(btBox, { x: [0, k + 1], y: [-3.5, 4.5], height: 170, xLabel: L('Variante Nr.', 'Variant no.'), yTicks, integerX: true })
        .hline(0, { cls: 'c-muted' });
      if (last) {
        c1.dots(last.is.map((v, i) => [i + 1, v]).filter((p, i) => i !== last.best), { cls: 'c-muted', r: k > 50 ? 2 : 3 });
        c1.dots([[last.best + 1, last.is[last.best]]], { cls: 'c-theory', r: 5 });
        c1.dots([[last.best + 1, last.oos]], { cls: 'c-alt', r: 5 });
      }
      const rs = rounds[k];
      clear(roundBox);
      SL.Chart(roundBox, { x: [0.5, Math.max(5, rs.length) + 0.5], y: [-3.5, 4.5], height: 150, xLabel: L('Runde', 'Round'), integerX: true, yTicks })
        .hline(0, { cls: 'c-muted' })
        .dots(rs.map((r, i) => [i + 1, r.is]), { cls: 'c-theory', r: 4 })
        .dots(rs.map((r, i) => [i + 1, r.oos]), { cls: 'c-alt', r: 4 });
      stats.textContent = rs.length
        ? L(rs.length + (rs.length === 1 ? ' Runde' : ' Runden') + ' mit ' + k + (k === 1 ? ' Variante' : ' Varianten') + '; beste In-Sample im Mittel ' + num(S.mean(rs.map((r) => r.is)), 2) + '; dieselbe Out-of-Sample im Mittel ' + num(S.mean(rs.map((r) => r.oos)), 2),
          rs.length + (rs.length === 1 ? ' round' : ' rounds') + ' with ' + k + (k === 1 ? ' variant' : ' variants') + '; best in sample on average ' + num(S.mean(rs.map((r) => r.is)), 2) + '; the same out of sample on average ' + num(S.mean(rs.map((r) => r.oos)), 2))
        : L('Noch keine Runde mit ' + k + (k === 1 ? ' Variante.' : ' Varianten.'), 'No round yet with ' + k + (k === 1 ? ' variant.' : ' variants.'));
      setGoal(goal, made, OOS_TARGET, 'Runden', 'rounds');
    }
    draw();
  }

  SL.registerCardLesson({
    id: 'm4-backtest',
    area: AREA,
    level: 4,
    order: 5,
    title: L('Ehrliche Backtests', 'Honest backtests'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L('<p>Du probierst 100 Varianten einer Quotierregel an den Daten des letzten Jahres aus. Die beste erreicht eine Sharpe-Ratio von 2,5. Was erwartest du von ihr im nächsten Jahr?</p>',
          '<p>You try 100 variants of a quoting rule on last year’s data. The best one reaches a Sharpe ratio of 2.5. What do you expect from it next year?</p>'),
        options: [
          { value: 'same', label: L('Etwa 2,5', 'About 2.5'), why: L('So rechnen viele Backtests. Gleich siehst du, warum das gefährlich ist.', 'Many backtests are read this way. You’ll see in a moment why that is dangerous.') },
          { value: 'lower', label: L('Weniger, aber immer noch deutlich positiv', 'Less, but still clearly positive'), why: L('Möglich – wenn sie einen echten Vorteil hat. Aber woher weißt du das?', 'Possible – if it has a real edge. But how do you know?') },
          { value: 'zero', label: L('Vielleicht gar nichts – die beste von 100 kann einfach Glück gehabt haben', 'Perhaps nothing at all – the best of 100 may simply have been lucky'), why: L('Ein vorsichtiger Gedanke. Wie groß dieses Glück sein kann, misst du gleich.', 'A careful thought. You’ll measure in a moment how large this luck can be.') }
        ],
        explain: L('<p>Entscheidend ist, auf welchen Daten du auswählst und auf welchen du misst.</p>', '<p>What matters is on which data you choose and on which you measure.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Du wählst den Parameter einer Regel mit Daten von Januar bis Juni und testest die gewählte Regel dann auf Juli bis Dezember. Welches Ergebnis sagt mehr über die Zukunft?</p>',
          '<p>You choose the parameter of a rule with data from January to June, then test the chosen rule on July to December. Which result says more about the future?</p>'),
        options: [
          { value: 'first', label: L('Januar bis Juni – dort ist die Regel optimiert', 'January to June – that is where the rule is optimised'), why: L('Gerade deshalb nicht: Dort hat die Auswahl auch das Glück dieser Daten mitoptimiert.', 'Precisely not: there, the choice has optimised the luck in these data as well.') },
          { value: 'second', label: L('Juli bis Dezember – diese Daten hat die Auswahl nie gesehen', 'July to December – the choice never saw these data') },
          { value: 'equal', label: L('Beide gleich viel', 'Both equally'), why: L('Auf den Daten der Auswahl sieht jede ausgewählte Regel besser aus, als sie ist.', 'On the data used for the choice, every chosen rule looks better than it is.') }
        ],
        answer: 'second',
        explain: L('<p>Die Daten, auf denen du auswählst oder anpasst, heißen <strong>In-Sample</strong>, die unberührten Testdaten <strong>Out-of-Sample</strong>. Nur das Out-of-Sample-Ergebnis ist eine faire Schätzung – solange du es nur einmal ansiehst.</p>',
          '<p>The data on which you choose or fit are called <strong>in sample</strong>, the untouched test data <strong>out of sample</strong>. Only the out-of-sample result is a fair estimate – as long as you look at it only once.</p>')
      },
      {
        type: 'number',
        body: L(T`<p>20 Varianten ohne jeden Vorteil, je ein Jahr Backtest, unabhängig voneinander. Die gemessene Sharpe-Ratio einer solchen Variante ist ungefähr standardnormalverteilt (aus \(t = \text{SR}\sqrt{\text{Jahre}}\)). Mit \(\Phi(1{,}645) \approx 0{,}95\): Wie wahrscheinlich zeigt mindestens eine der 20 eine Sharpe-Ratio von mindestens 1,645?</p>`,
          T`<p>20 variants without any edge, each with a one-year backtest, independent of each other. The measured Sharpe ratio of such a variant is roughly standard normal (from \(t = \text{SR}\sqrt{\text{years}}\)). With \(\Phi(1.645) \approx 0.95\): how likely is it that at least one of the 20 shows a Sharpe ratio of at least 1.645?</p>`),
        answer: L5_ANY,
        mistakes: distinct(L5_ANY, [
          { value: L5_ONE, message: L('Das gilt für eine einzelne Variante. Es sind 20.', 'That holds for a single variant. There are 20.') },
          { value: L5_K * L5_ONE, message: L('Wahrscheinlichkeiten zu addieren zählt Fälle mit mehreren Treffern mehrfach. Rechne über „keine“.', 'Adding probabilities counts cases with several hits more than once. Work via “none”.') },
          { value: 1 - L5_ANY, message: L('Das ist die Wahrscheinlichkeit, dass keine es schafft.', 'That is the probability that none manages it.') }
        ]),
        scaffold: {
          body: L('<p>Wie wahrscheinlich erreicht eine einzelne Variante ohne Vorteil eine Sharpe-Ratio von mindestens 1,645?</p>', '<p>How likely is it that a single variant without an edge reaches a Sharpe ratio of at least 1.645?</p>'),
          options: [{ value: 'a', label: num(0.05) }, { value: 'b', label: num(0.95) }, { value: 'c', label: num(1.645) }],
          answer: 'a',
          explain: L('1 − 0,95 = 0,05 für eine Variante; für 20 rechnest du über das Gegenereignis.', '1 − 0.95 = 0.05 for one variant; for 20 you work via the complement.')
        },
        explain: L(T`<p>\(1 - 0{,}95^{20} \approx ${tex(L5_ANY, 3)}\). Unter 20 nutzlosen Varianten findet sich also meistens eine, die für sich allein „signifikant“ aussieht – wie bei den vielen Tests in Märkte 2.</p>`,
          T`<p>\(1 - 0.95^{20} \approx ${tex(L5_ANY, 3)}\). So among 20 useless variants there is usually one that looks “significant” on its own – as with the many tests in Markets 2.</p>`)
      },
      {
        type: 'sim',
        body: L('<p>Alle Varianten haben die wahre Sharpe-Ratio 0. Jede Runde: ein Jahr Backtest für alle Varianten (In-Sample), Auswahl der besten, dann ein Jahr Handel mit ihr (Out-of-Sample). Spiele mindestens fünf Runden und vergleiche 1, 10 und 100 Varianten.</p>',
          '<p>All variants have a true Sharpe ratio of 0. Each round: a one-year backtest for all variants (in sample), choice of the best, then a year of trading with it (out of sample). Play at least five rounds and compare 1, 10 and 100 variants.</p>'),
        widget: oosSim,
        explain: L('<p>Je mehr Varianten, desto besser sieht die beste im Backtest aus: bei 100 Varianten meist über 2. Out-of-Sample liegt sie im Mittel bei 0.</p>',
          '<p>The more variants, the better the best one looks in the backtest: with 100 variants usually above 2. Out of sample it lies at 0 on average.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L('Alle Varianten haben die wahre Sharpe-Ratio 0; die beste von 1, 10 oder 100 im Backtest (In-Sample) wurde danach ein Jahr lang Out-of-Sample gehandelt.',
          'All variants have a true Sharpe ratio of 0; the best of 1, 10 or 100 in the backtest (in sample) was then traded out of sample for a year.'),
        body: L('<p>Was geschah mit der besten Variante Out-of-Sample?</p>', '<p>What happened to the best variant out of sample?</p>'),
        options: [
          { value: 'keep', label: L('Sie hielt ihre Sharpe-Ratio aus dem Backtest', 'It kept its Sharpe ratio from the backtest'), why: L('Ihr Backtest war Glück, und Glück wiederholt sich nicht. Schau auf die grünen Punkte.', 'Its backtest was luck, and luck does not repeat. Look at the green dots.') },
          { value: 'zero', label: L('Sie fiel im Mittel auf etwa 0 zurück; je mehr Varianten, desto größer der Abstand zum Backtest', 'It fell back to about 0 on average; the more variants, the larger the gap to the backtest') },
          { value: 'neg', label: L('Sie wurde systematisch negativ', 'It became systematically negative'), why: L('Out-of-Sample ist ein frischer Zufallszug um den wahren Wert 0: mal positiv, mal negativ, im Mittel 0.', 'Out of sample is a fresh random draw around the true value 0: sometimes positive, sometimes negative, 0 on average.') }
        ],
        answer: 'zero',
        explain: L('<p>Den besten von vielen Backtests auszuwählen heißt, das größte Glück auszuwählen: Selektionsverzerrung wie in Wahrscheinlichkeit 8. Die In-Sample-Sharpe-Ratio der besten Variante ist deshalb systematisch zu optimistisch.</p>',
          '<p>Picking the best of many backtests means picking the biggest luck: selection bias, as in Probability 8. The in-sample Sharpe ratio of the best variant is therefore systematically too optimistic.</p>')
      },
      {
        type: 'number',
        body: L(T`<p>Du hast 50 Varianten getestet. Damit insgesamt höchstens 5 % Risiko für einen Zufallstreffer bleiben, verlangst du nach Bonferroni (Märkte 2) für jede Variante einen einseitigen p-Wert von höchstens \(0{,}05/50 = 0{,}001\), also \(t \ge ${tex(L5_Z)}\). Welche annualisierte Sharpe-Ratio muss die beste Variante in einem Backtest über 2 Jahre mindestens zeigen?</p>`,
          T`<p>You tested 50 variants. To keep at most a 5% risk of a lucky hit overall, you require, following Bonferroni (Markets 2), a one-sided p-value of at most \(0.05/50 = 0.001\) for each variant, that is \(t \ge ${tex(L5_Z)}\). What annualised Sharpe ratio must the best variant show at least in a backtest over 2 years?</p>`),
        answer: L5_NEED,
        percentHint: false,
        mistakes: distinct(L5_NEED, [
          { value: L5_Z, message: L('Über 2 Jahre ist t = SR · √2: Teile noch durch √2.', 'Over 2 years t = SR · √2: now divide by √2.') },
          { value: 1.645 / Math.SQRT2, message: L('Ohne Korrektur reichte t ≥ 1,645 – aber du hast 50 Varianten getestet.', 'Without correction t ≥ 1.645 would do – but you tested 50 variants.') },
          { value: L5_Z * Math.SQRT2, message: L('Teilen, nicht multiplizieren: SR = t/√Jahre.', 'Divide, do not multiply: SR = t/√years.') },
          { value: L5_Z / 2, message: L('Durch √2 teilen, nicht durch 2.', 'Divide by √2, not by 2.') }
        ]),
        scaffold: {
          body: L('<p>Wie hängen t und die annualisierte Sharpe-Ratio bei 2 Jahren zusammen?</p>', '<p>How are t and the annualised Sharpe ratio related over 2 years?</p>'),
          options: [
            { value: 'a', label: T`\(t = \text{SR} \cdot \sqrt 2\)` },
            { value: 'b', label: T`\(t = \text{SR} \cdot 2\)` },
            { value: 'c', label: T`\(t = \text{SR}/\sqrt 2\)` }
          ],
          answer: 'a',
          explain: L(T`\(t = \text{SR}\sqrt{\text{Jahre}}\), also \(\text{SR} = t/\sqrt 2\).`, T`\(t = \text{SR}\sqrt{\text{years}}\), so \(\text{SR} = t/\sqrt 2\).`)
        },
        explain: L(T`<p>\(\text{SR} \ge ${tex(L5_Z)}/\sqrt 2 \approx ${tex(L5_NEED, 2)}\). Je mehr Varianten du probierst, desto höher liegt die Latte – oder desto länger musst du messen.</p>`,
          T`<p>\(\text{SR} \ge ${tex(L5_Z)}/\sqrt 2 \approx ${tex(L5_NEED, 2)}\). The more variants you try, the higher the bar – or the longer you have to measure.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Welche dieser Backtest-Regeln benutzt Information, die im Moment der Entscheidung noch gar nicht vorlag?</p>',
          '<p>Which of these backtest rules uses information that was not yet available at the moment of the decision?</p>'),
        options: [
          { value: 'close', label: L('Um 10 Uhr kaufen, wenn der Schlusskurs desselben Tages über dem des Vortags liegt', 'Buy at 10 am if the same day’s closing price is above the previous day’s') },
          { value: 'yesterday', label: L('Um 10 Uhr kaufen, wenn der gestrige Schlusskurs über dem vorgestrigen lag', 'Buy at 10 am if yesterday’s closing price was above the day before’s'), why: L('Der gestrige Schlusskurs ist um 10 Uhr bekannt. Das ist erlaubt.', 'Yesterday’s closing price is known at 10 am. That is allowed.') },
          { value: 'fixed', label: L('Einen Parameter verwenden, der im Januar festgelegt und nie mehr geändert wurde, in einem Test ab Februar', 'Use a parameter fixed in January and never changed again, in a test from February on'), why: L('Im Januar festgelegt, ab Februar getestet: Die Testdaten sind nicht in die Wahl eingeflossen.', 'Fixed in January, tested from February on: the test data did not go into the choice.') }
        ],
        answer: 'close',
        explain: L('<p>Das ist <strong>Look-ahead-Bias</strong>: Der Backtest weiß etwas aus der Zukunft. Solche Fehler verstecken sich oft in Zeitstempeln, etwa in Tagesdaten, die erst nach Handelsschluss feststehen, oder in Daten, die später korrigiert wurden.</p>',
          '<p>This is <strong>look-ahead bias</strong>: the backtest knows something from the future. Such errors often hide in time stamps, for instance in daily data that are only fixed after the close, or in data that were corrected later.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Dein Backtest einer Quotierregel nimmt an: Jede Quote am besten Bid wird gefüllt, sobald zu diesem Preis gehandelt wird. Warum ist das zu optimistisch?</p>',
          '<p>Your backtest of a quoting rule assumes: every quote at the best bid is filled as soon as a trade happens at that price. Why is that too optimistic?</p>'),
        options: [
          { value: 'queue', label: L('Vor dir warten andere Orders in der Schlange, und gefüllt wirst du gerade dann, wenn der Kurs danach gegen dich läuft', 'Other orders wait ahead of you in the queue, and you are filled precisely when the price then moves against you') },
          { value: 'fees', label: L('Weil die Gebühren fehlen', 'Because the fees are missing'), why: L('Gebühren fehlen vielleicht auch – aber die Frage ist, ob und wann du überhaupt gefüllt wirst.', 'Fees may be missing too – but the question is whether and when you are filled at all.') },
          { value: 'none', label: L('Gar nicht – ein Trade zu deinem Preis heißt, dass du gefüllt wirst', 'It is not – a trade at your price means you are filled'), why: L('Am selben Preis warten oft viele Orders. Wer vor dir steht, wird zuerst gefüllt.', 'Many orders often wait at the same price. Whoever is ahead of you is filled first.') }
        ],
        answer: 'queue',
        explain: L('<p>Im naiven Backtest wirst du zu oft und zu günstig gefüllt. Live bekommst du die Fills eher dann, wenn ein informierter Händler den Kurs durch deine Quote schiebt: adverse Selektion (Wahrscheinlichkeit 3). Ehrliche Backtests modellieren die Warteschlange, die Gebühren und die Kursbewegung nach dem Fill.</p>',
          '<p>In the naive backtest you are filled too often and too favourably. Live, you tend to be filled precisely when an informed trader pushes the price through your quote: adverse selection (Probability 3). Honest backtests model the queue, the fees and the price move after the fill.</p>')
      },
      {
        type: 'number',
        body: L('<p>Ein Backtest zeigt im Mittel 500 € Gewinn pro Tag, bei einer Standardabweichung von 2000 €. Gebühren und realistischere Fills kosten im Mittel 300 € pro Tag; die Standardabweichung ändert sich kaum. Wie groß ist die annualisierte Sharpe-Ratio nach Kosten?</p>',
          '<p>A backtest shows €500 profit a day on average, with a standard deviation of €2,000. Fees and more realistic fills cost €300 a day on average; the standard deviation hardly changes. What is the annualised Sharpe ratio after costs?</p>'),
        answer: L5_NET,
        percentHint: false,
        mistakes: distinct(L5_NET, [
          { value: L5_GROSS, message: L('Das ist die Sharpe-Ratio vor Kosten.', 'That is the Sharpe ratio before costs.') },
          { value: round6((500 - 300) / 2000), message: L('Das ist die tägliche Sharpe-Ratio nach Kosten. Annualisiere noch.', 'That is the daily Sharpe ratio after costs. Now annualise it.') },
          { value: round6(300 / 2000) * ROOT252, message: L('Das ist der Anteil der Kosten. Vom Mittelwert bleiben 500 − 300 = 200 €.', 'That is the share of the costs. Of the mean, €500 − €300 = €200 remains.') }
        ]),
        scaffold: {
          body: L('<p>Wie groß ist der mittlere Tagesgewinn nach Kosten?</p>', '<p>What is the mean daily profit after costs?</p>'),
          options: [{ value: 'a', label: eur(200) }, { value: 'b', label: eur(500) }, { value: 'c', label: eur(800) }],
          answer: 'a',
          explain: L('500 € − 300 € = 200 €; die Standardabweichung bleibt bei 2000 €.', '€500 − €300 = €200; the standard deviation stays at €2,000.')
        },
        explain: L(T`<p>\(\tfrac{500 - 300}{2000} \cdot \sqrt{252} = 0{,}1 \cdot ${tex(ROOT252, 2)} \approx ${tex(L5_NET, 2)}\) statt \(${tex(L5_GROSS, 2)}\) vor Kosten. Kosten treffen den Mittelwert, nicht die Schwankung – deshalb wirken sie so stark auf die Sharpe-Ratio.</p>`,
          T`<p>\(\tfrac{500 - 300}{2000} \cdot \sqrt{252} = 0.1 \cdot ${tex(ROOT252, 2)} \approx ${tex(L5_NET, 2)}\) instead of \(${tex(L5_GROSS, 2)}\) before costs. Costs hit the mean, not the fluctuation – that is why they weigh so heavily on the Sharpe ratio.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Welches Vorgehen liefert eine ehrliche Schätzung der künftigen Sharpe-Ratio?</p>', '<p>Which procedure gives an honest estimate of the future Sharpe ratio?</p>'),
        options: [
          { value: 'all', label: L('Auf allen Daten optimieren und das Ergebnis berichten', 'Optimise on all the data and report the result'), why: L('Das ist reines In-Sample: Das Glück der Auswahl steckt im Ergebnis.', 'That is purely in sample: the luck of the choice is in the result.') },
          { value: 'split', label: L('Auf dem ersten Teil auswählen, die Wahl einfrieren und einmal auf dem unberührten Rest messen', 'Choose on the first part, freeze the choice and measure once on the untouched rest') },
          { value: 'loop', label: L('Nach jedem schwachen Out-of-Sample-Ergebnis die Regel anpassen und neu testen, bis es passt', 'After every weak out-of-sample result, adjust the rule and test again until it fits'), why: L('Dann wählst du wieder nach dem Ergebnis aus: Die Out-of-Sample-Daten werden zu In-Sample-Daten.', 'Then you choose by the result again: the out-of-sample data become in-sample data.') }
        ],
        answer: 'split',
        explain: L('<p>Out-of-Sample-Daten verbrauchen sich: Wer sie zum Nachbessern nutzt, macht sie zu In-Sample-Daten. Zur Ehrlichkeit gehört auch, alle getesteten Varianten mitzuzählen und Kosten und Fills realistisch anzusetzen.</p>',
          '<p>Out-of-sample data get used up: whoever uses them to make improvements turns them into in-sample data. Honesty also means counting every variant tested and setting costs and fills realistically.</p>')
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>30 Varianten ohne Vorteil, je ein Jahr Backtest, unabhängig; die gemessene Sharpe-Ratio einer Variante ist ungefähr standardnormalverteilt. Wie wahrscheinlich erreicht mindestens eine eine Sharpe-Ratio von mindestens 1,645? Es ist \(\Phi(1{,}645) \approx 0{,}95\).</p>`,
          T`<p>30 variants without an edge, each with a one-year backtest, independent; the measured Sharpe ratio of a variant is roughly standard normal. How likely is it that at least one reaches a Sharpe ratio of at least 1.645? Use \(\Phi(1.645) \approx 0.95\).</p>`),
        answer: L5_NH_ANY,
        mistakes: distinct(L5_NH_ANY, [
          { value: L5_ONE, message: L('Das gilt für eine einzelne Variante.', 'That holds for a single variant.') },
          { value: L5_NH_K * L5_ONE, message: L('Wahrscheinlichkeiten nicht addieren: Rechne über „keine“.', 'Do not add probabilities: work via “none”.') },
          { value: 1 - L5_NH_ANY, message: L('Das ist „keine schafft es“.', 'That is “none manages it”.') }
        ]),
        explain: L(T`<p>\(1 - 0{,}95^{30} \approx ${tex(L5_NH_ANY, 3)}\).</p>`, T`<p>\(1 - 0.95^{30} \approx ${tex(L5_NH_ANY, 3)}\).</p>`)
      },
      {
        type: 'choice',
        noHelp: true,
        body: L(T`<p>Ein Kollege zeigt die beste von 10 Varianten: annualisierte Sharpe-Ratio 3 in einem Backtest über 6 Monate. Mit Bonferroni für 10 Varianten wäre \(t \ge 2{,}58\) nötig, ohne Korrektur \(t \ge 1{,}645\). Was folgt?</p>`,
          T`<p>A colleague shows you the best of 10 variants: annualised Sharpe ratio 3 in a backtest over 6 months. With Bonferroni for 10 variants \(t \ge 2.58\) would be needed, without correction \(t \ge 1.645\). What follows?</p>`),
        options: [
          { value: 'live', label: L('Live schalten: t ≈ 4,2 besteht auch die Korrektur', 'Go live: t ≈ 4.2 passes the correction as well'), why: L('Sechs Monate sind ein halbes Jahr: t = 3 · √0,5 ≈ 2,1, nicht 3 · √2.', 'Six months are half a year: t = 3 · √0.5 ≈ 2.1, not 3 · √2.') },
          { value: 'fresh', label: L('Erst auf frischen Daten bestätigen: t ≈ 2,1 besteht nur die Schwelle ohne Korrektur', 'Confirm on fresh data first: t ≈ 2.1 passes only the threshold without correction') },
          { value: 'drop', label: L('Verwerfen: t ≈ 1,5 ist nicht einmal ohne Korrektur signifikant', 'Discard it: t ≈ 1.5 is not even significant without correction'), why: L('Mal √0,5, nicht mal 0,5: t ≈ 2,1 liegt über 1,645. Als einzelne, vorab gewählte Regel wäre das signifikant.', 'Times √0.5, not times 0.5: t ≈ 2.1 lies above 1.645. As a single rule chosen in advance it would be significant.') }
        ],
        answer: 'fresh',
        explain: L(T`<p>\(t = 3 \cdot \sqrt{0{,}5} \approx ${tex(L5_NH_T, 2)}\): über 1,645, aber unter 2,58. Als beste von 10 ist das kein ausreichender Beleg. Auf frischen Daten ist sie dagegen eine einzelne Regel, und dort zählt wieder 1,645.</p>`,
          T`<p>\(t = 3 \cdot \sqrt{0.5} \approx ${tex(L5_NH_T, 2)}\): above 1.645, but below 2.58. As the best of 10 that is not enough evidence. On fresh data, though, it is a single rule, and there 1.645 counts again.</p>`)
      }
    ]
  });

  // =====================================================================
  // Practice tasks (difficulty 1–3)
  // =====================================================================

  const CENTS = L('Cent', 'cents');
  const TICKS = L('Ticks', 'ticks');
  const sq = (unit) => L(unit === 'tick' ? 'Tick²' : 'Cent²', unit === 'tick' ? 'ticks²' : 'cents²');
  // A list of percentages with their signs, for running text.
  const pctList = (xs, d) => xs.map((x) => spct(x, d)).join('; ');
  // A share price with cents: 172,50 € in German, €172.50 in English.
  const price = (x) => L(SL.fmt.fixed(x, 2) + ' €', '€' + SL.fmt.fixed(x, 2));

  // Difficulty 1: a simple or a log return from two prices.
  function returnTask(rng) {
    const p0 = rng.pick([20, 25, 40, 50, 80, 120, 150, 200]);
    const kind = rng.pick(['simple', 'log']);
    const move = kind === 'log' ? rng.pick([-40, -25, -20, -15, -10, 10, 15, 20, 25, 40, 50]) : rng.pick([-25, -20, -12, -8, -5, 4, 5, 8, 12, 20, 25]);
    const p1 = round6(p0 * (1 + move / 100));
    const simple = round6(p1 / p0 - 1);
    const log = Math.log(p1 / p0);
    const answer = kind === 'simple' ? simple : log;
    const what = kind === 'simple' ? L('die einfache Rendite', 'the simple return') : L('die Log-Rendite', 'the log return');
    return {
      prompt: L('<p>Ein Kurs ' + (move > 0 ? 'steigt' : 'fällt') + ' von ' + price(p0) + ' auf ' + price(p1) + '. Wie groß ist ' + what + '?</p>',
        '<p>A price ' + (move > 0 ? 'rises' : 'falls') + ' from ' + price(p0) + ' to ' + price(p1) + '. What is ' + what + '?</p>'),
      answer,
      percentHint: false,
      hints: [kind === 'simple'
        ? L(T`\(R = (P_1 - P_0)/P_0\): Änderung geteilt durch den alten Kurs.`, T`\(R = (P_1 - P_0)/P_0\): change divided by the old price.`)
        : L(T`\(r = \ln(P_1/P_0)\).`, T`\(r = \ln(P_1/P_0)\).`)],
      solution: kind === 'simple'
        ? T`\(R = \tfrac{${tex(p1, 2)} - ${p0}}{${p0}} = ${tex(simple)}\).`
        : T`\(r = \ln \tfrac{${tex(p1, 2)}}{${p0}} = \ln ${tex(round6(p1 / p0))} \approx ${tex(log, 4)}\).`,
      mistakes: distinct(answer, [
        { value: kind === 'simple' ? log : simple, message: kind === 'simple' ? L('Das ist die Log-Rendite. Gefragt ist die relative Änderung.', 'That is the log return. The question asks for the relative change.') : L('Das ist die einfache Rendite. Gesucht ist ln(P₁/P₀).', 'That is the simple return. You need ln(P₁/P₀).') },
        { value: (p1 - p0) / p1, message: L('Geteilt wird durch den alten Kurs.', 'Divide by the old price.') },
        pctSlip(answer)
      ])
    };
  }

  // Difficulty 1: the log return over several days is the sum of the daily log returns.
  function logSumTask(rng) {
    const k = rng.int(3, 6);
    let xs;
    do {
      xs = [];
      for (let i = 0; i < k; i += 1) xs.push(rng.pick([-1, 1]) * rng.int(1, 25) / 1000);
    } while (Math.abs(sumOf(xs)) < 0.003 || xs.some((x) => SL.ui.isCorrect(x, { answer: round6(sumOf(xs)) }))); // the others must not cancel
    const answer = round6(sumOf(xs));
    return {
      prompt: L('<p>Die täglichen Log-Renditen einer Aktie an ' + k + ' Tagen: ' + pctList(xs, 1) + '. Wie groß ist die Log-Rendite über alle ' + k + ' Tage?</p>',
        '<p>The daily log returns of a share on ' + k + ' days: ' + pctList(xs, 1) + '. What is the log return over all ' + k + ' days?</p>'),
      answer,
      percentHint: false,
      hints: [L('Log-Renditen addieren sich über die Zeit.', 'Log returns add up over time.')],
      solution: T`\(${xs.map((x, i) => (i ? (x < 0 ? ' - ' : ' + ') : '') + tex(i ? Math.abs(x) : x)).join('')} = ${tex(answer)}\).`,
      mistakes: distinct(answer, [
        { value: answer / k, message: L('Das ist der Durchschnitt pro Tag. Über alle Tage addieren sich die Log-Renditen.', 'That is the average per day. Over all days the log returns add up.') },
        pctSlip(answer)
      ])
    };
  }

  // Difficulty 1: scaling a volatility with the square root of time.
  function scaleVolTask(rng) {
    const kind = rng.pick(['day', 'week', 'month', 'back', 'days']);
    const cases = {
      day: { v: rng.pick([0.005, 0.008, 0.01, 0.012, 0.015, 0.02, 0.025]), n: DAYS, from: L('täglichen', 'daily'), to: L('annualisierte', 'annualised'), per: L('252 Handelstage pro Jahr', '252 trading days per year') },
      week: { v: rng.pick([0.015, 0.02, 0.025, 0.03, 0.04]), n: 52, from: L('wöchentlichen', 'weekly'), to: L('annualisierte', 'annualised'), per: L('52 Wochen pro Jahr', '52 weeks per year') },
      month: { v: rng.pick([0.03, 0.04, 0.05, 0.06, 0.08]), n: 12, from: L('monatlichen', 'monthly'), to: L('annualisierte', 'annualised'), per: L('12 Monate pro Jahr', '12 months per year') },
      back: { v: rng.pick([0.1, 0.15, 0.2, 0.25, 0.3, 0.4]), n: 1 / DAYS, from: L('jährlichen', 'annual'), to: L('tägliche', 'daily'), per: L('252 Handelstage pro Jahr', '252 trading days per year') },
      days: { v: rng.pick([0.008, 0.01, 0.012, 0.015, 0.02]), n: rng.pick([4, 9, 16, 25]), from: L('täglichen', 'daily'), to: '', per: '' }
    };
    const c = cases[kind];
    const answer = c.v * Math.sqrt(c.n);
    const ask = kind === 'days'
      ? L('Wie groß ist die Volatilität über ' + c.n + ' Tage, wenn die Tage unabhängig sind?', 'What is the volatility over ' + c.n + ' days, if the days are independent?')
      : L('Wie groß ist die ' + c.to + ' Volatilität (' + c.per + ')?', 'What is the ' + c.to + ' volatility (' + c.per + ')?');
    const factor = kind === 'back' ? T`/\sqrt{252}` : T` \cdot \sqrt{${c.n}}`;
    return {
      prompt: L('<p>Die ' + c.from + ' Log-Renditen einer Aktie haben eine Volatilität von ' + pct(c.v, 1) + '. ' + ask + '</p>',
        '<p>The ' + c.from + ' log returns of a share have a volatility of ' + pct(c.v, 1) + '. ' + ask + '</p>'),
      answer,
      percentHint: false,
      hints: [L(T`Varianzen addieren sich über unabhängige Zeiträume, die Volatilität wächst also mit \(\sqrt{\text{Zeit}}\).`, T`Variances add up over independent periods, so the volatility grows with \(\sqrt{\text{time}}\).`)],
      solution: T`\(${tpct(c.v, 1)}${factor} \approx ${tpct(answer, 2)}\).`,
      mistakes: distinct(answer, [
        { value: c.v * c.n, message: kind === 'back' ? L('Durch √252 teilen, nicht durch 252.', 'Divide by √252, not by 252.') : L('Mit der Wurzel der Zeit skalieren, nicht mit der Zeit.', 'Scale with the square root of time, not with time.') },
        { value: c.v, message: L('Über einen anderen Zeitraum ändert sich die Volatilität.', 'Over a different period the volatility changes.') },
        pctSlip(answer)
      ])
    };
  }

  // Difficulty 1: an annualised Sharpe ratio from mean and standard deviation per day or per month.
  function sharpeTask(rng) {
    const daily = rng.bernoulli(0.5);
    const mean = daily ? rng.pick([200, 300, 500, 800, 1000, 1500]) : rng.pick([0.5, 0.8, 1, 1.5, 2]);
    const sd = daily ? rng.pick([2000, 2500, 4000, 5000, 8000]) : rng.pick([2, 3, 4, 5]);
    const n = daily ? DAYS : 12;
    const per = mean / sd;
    const answer = per * Math.sqrt(n);
    return {
      prompt: daily
        ? L('<p>Ein Market-Making-Desk verdient im Mittel ' + eur(mean) + ' pro Tag, bei einer Standardabweichung von ' + eur(sd) + ' pro Tag. Wie groß ist die annualisierte Sharpe-Ratio (252 Handelstage)?</p>',
          '<p>A market-making desk earns ' + eur(mean) + ' a day on average, with a standard deviation of ' + eur(sd) + ' a day. What is the annualised Sharpe ratio (252 trading days)?</p>')
        : L('<p>Eine Strategie verdient im Mittel ' + pct(mean / 100, 1) + ' pro Monat, bei einer monatlichen Standardabweichung von ' + pct(sd / 100, 1) + '. Wie groß ist die annualisierte Sharpe-Ratio?</p>',
          '<p>A strategy earns ' + pct(mean / 100, 1) + ' a month on average, with a monthly standard deviation of ' + pct(sd / 100, 1) + '. What is the annualised Sharpe ratio?</p>'),
      answer,
      percentHint: false,
      hints: [L(T`Sharpe-Ratio pro Periode: Mittelwert durch Standardabweichung; annualisiert mal \(\sqrt{\text{Perioden pro Jahr}}\).`, T`Sharpe ratio per period: mean divided by standard deviation; annualised, times \(\sqrt{\text{periods per year}}\).`)],
      solution: T`\(\tfrac{${tex(mean)}}{${tex(sd)}} \cdot \sqrt{${n}} \approx ${tex(per, 4)} \cdot ${tex(Math.sqrt(n), 3)} \approx ${tex(answer, 3)}\).`,
      mistakes: distinct(answer, [
        { value: per, message: L('Das ist die Sharpe-Ratio pro ' + (daily ? 'Tag' : 'Monat') + '. Annualisiere noch.', 'That is the Sharpe ratio per ' + (daily ? 'day' : 'month') + '. Now annualise it.') },
        { value: per * n, message: L('Mal der Wurzel der Periodenzahl, nicht mal der Periodenzahl.', 'Times the square root of the number of periods, not times the number.') },
        { value: per * Math.sqrt(daily ? 12 : DAYS), message: L('Falsche Periodenzahl: ' + (daily ? 'Tage, also √252.' : 'Monate, also √12.'), 'Wrong number of periods: ' + (daily ? 'days, so √252.' : 'months, so √12.')) }
      ])
    };
  }

  // Difficulty 2: simple returns compound; or the rise needed to recover a fall.
  function compoundTask(rng) {
    const back = rng.bernoulli(0.3);
    if (back) {
      const fall = rng.pick([0.1, 0.2, 0.25, 0.4, 0.5, 0.6]);
      const answer = 1 / (1 - fall) - 1;
      return {
        prompt: L('<p>Eine Aktie ist um ' + pct(fall, 0) + ' gefallen. Um wie viel Prozent muss sie steigen, um wieder beim alten Kurs zu stehen?</p>',
          '<p>A share has fallen by ' + pct(fall, 0) + '. By what percentage must it rise to be back at the old price?</p>'),
        answer,
        percentHint: false,
        hints: [L(T`Gesucht ist \(R\) mit \((1 - ${tex(fall)})(1 + R) = 1\).`, T`You need \(R\) with \((1 - ${tex(fall)})(1 + R) = 1\).`)],
        solution: T`\(1 + R = \tfrac{1}{${tex(1 - fall)}} \Rightarrow R \approx ${tex(answer, 4)} = ${tpct(answer, 1)}\).`,
        mistakes: distinct(answer, [
          { value: fall, message: L('Der Anstieg bezieht sich auf den gefallenen Kurs: Er muss größer sein als der Fall.', 'The rise applies to the fallen price: it must be larger than the fall.') },
          pctSlip(answer)
        ])
      };
    }
    const k = rng.int(2, 4);
    const total = (list) => list.reduce((a, r) => a * (1 + r), 1) - 1;
    let rs;
    // The sum must differ visibly from 0 and the answer must not round to 0 (+25 % and −20 % give exactly 0).
    do {
      rs = [];
      for (let i = 0; i < k; i += 1) rs.push(rng.pick([-1, 1]) * rng.pick([5, 8, 10, 12, 15, 20, 25, 30]) / 100);
    } while (Math.abs(sumOf(rs)) < 0.02 || Math.abs(total(rs)) < 0.005 || rs.some((r) => SL.ui.isCorrect(r, { answer: total(rs) })));
    const answer = total(rs);
    return {
      prompt: L('<p>Eine Aktie hat an ' + k + ' Tagen hintereinander die einfachen Renditen ' + pctList(rs, 0) + '. Wie groß ist die einfache Rendite über ' + (k === 2 ? 'beide Tage' : 'alle ' + k + ' Tage') + ' zusammen?</p>',
        '<p>A share has the simple returns ' + pctList(rs, 0) + ' on ' + k + ' days in a row. What is the simple return over ' + (k === 2 ? 'both days' : 'all ' + k + ' days') + ' together?</p>'),
      answer,
      percentHint: false,
      hints: [L(T`Einfache Renditen multiplizieren sich über \(1 + R\).`, T`Simple returns multiply through \(1 + R\).`)],
      solution: T`\(${rs.map((r) => tex(round6(1 + r))).join(' \\cdot ')} - 1 \approx ${tex(answer, 4)}\).`,
      mistakes: distinct(answer, [
        { value: round6(sumOf(rs)), message: L('Einfache Renditen addieren sich nicht. Multipliziere die Faktoren 1 + R.', 'Simple returns do not add up. Multiply the factors 1 + R.') },
        pctSlip(answer)
      ])
    };
  }

  // Difficulty 2: Roll's estimate of the spread, or the autocovariance a spread implies.
  function rollTask(rng) {
    const unit = rng.pick(['cent', 'tick']);
    // An estimate may lie between whole ticks (an average over a changing spread); a constant quoted spread is a whole number of ticks or cents.
    const estimate = rng.bernoulli(0.6);
    const s = estimate
      ? rng.pick(unit === 'cent' ? [1, 1.2, 1.6, 2, 2.4, 3, 4, 5] : [1, 1.2, 1.4, 1.6, 1.8, 2])
      : rng.pick(unit === 'cent' ? [1, 2, 3, 4, 5] : [1, 2, 3]);
    const half = round6(s / 2);
    const cov = -round6(half * half);
    const name = unit === 'cent' ? CENTS : TICKS;
    if (estimate) {
      return {
        prompt: L(T`<p>Aufeinanderfolgende Änderungen des Handelspreises haben die Autokovarianz \(${tex(cov)}\) ${sq(unit)}. Welchen Spread schätzt Rolls Modell, in ${name}?</p>`,
          T`<p>Consecutive changes of the trade price have the autocovariance \(${tex(cov)}\) ${sq(unit)}. What spread does Roll’s model estimate, in ${name}?</p>`),
        answer: s,
        unit: name,
        percentHint: false,
        hints: [L(T`Im Roll-Modell ist \(\operatorname{Cov} = -(s/2)^2\).`, T`In Roll’s model \(\operatorname{Cov} = -(s/2)^2\).`)],
        solution: T`\(s = 2\sqrt{${tex(-cov)}} = 2 \cdot ${tex(half)} = ${tex(s)}\).`,
        mistakes: distinct(s, [
          { value: half, message: L('Das ist der halbe Spread s/2. Verdopple noch.', 'That is the half-spread s/2. Now double it.') },
          { value: -2 * cov, message: L('Die Wurzel fehlt.', 'The square root is missing.') },
          { value: Math.sqrt(-2 * cov), message: L(T`Erst die Wurzel ziehen, dann verdoppeln: \(2\sqrt{-\operatorname{Cov}}\).`, T`Take the square root first, then double: \(2\sqrt{-\operatorname{Cov}}\).`) }
        ])
      };
    }
    return {
      prompt: L(`<p>Der Spread einer Aktie ist konstant ${num(s)} ${s === 1 ? (unit === 'cent' ? 'Cent' : 'Tick') : name}; der Mittelkurs ist eine Irrfahrt, unabhängig von den Trades, und jeder Trade findet unabhängig mit Wahrscheinlichkeit ½ am Bid oder am Ask statt. Welche Autokovarianz aufeinanderfolgender Änderungen des Handelspreises erwartest du, in ${sq(unit)}?</p>`,
        `<p>The spread of a share is a constant ${num(s)} ${s === 1 ? unit : name}; the mid-price is a random walk, independent of the trades, and every trade happens independently at the bid or the ask with probability ½. What autocovariance of consecutive changes of the trade price do you expect, in ${sq(unit)}?</p>`),
      answer: cov,
      percentHint: false,
      hints: [L(T`Roll-Modell: \(\operatorname{Cov} = -(s/2)^2\).`, T`Roll’s model: \(\operatorname{Cov} = -(s/2)^2\).`)],
      solution: T`\(-(${tex(s)}/2)^2 = -${tex(half)}^2 = ${tex(cov)}\).`,
      mistakes: distinct(cov, [
        { value: -s * s, message: L('Es ist der halbe Spread, der quadriert wird.', 'It is the half-spread that is squared.') },
        { value: -cov, message: L('Das Vorzeichen: Der Bounce macht die Kovarianz negativ.', 'The sign: the bounce makes the covariance negative.') },
        { value: -half, message: L('Der halbe Spread wird noch quadriert.', 'The half-spread still has to be squared.') }
      ])
    };
  }

  // Difficulty 2: the daily volatility estimated from a few daily log returns (realised variance divided by n).
  function rvTask(rng) {
    const n = rng.int(4, 6);
    let xs;
    do {
      xs = [];
      for (let i = 0; i < n; i += 1) xs.push(rng.pick([-1, 1]) * rng.int(2, 25) / 10);
    } while (new Set(xs.map(Math.abs)).size < 3);
    const rv = round6(sumOf(xs.map((x) => x * x)));
    const v = round6(rv / n);
    const answer = Math.sqrt(rv / n) / 100;
    return {
      prompt: L(T`<p>${n} Tages-Log-Renditen in Prozent: \(${texList(xs)}\). Schätze die Tagesvolatilität aus der realisierten Varianz (Summe der Quadrate, ohne Mittelwert), geteilt durch die Zahl der Tage.</p>`,
        T`<p>${n} daily log returns in per cent: \(${texList(xs)}\). Estimate the daily volatility from the realised variance (sum of squares, without a mean), divided by the number of days.</p>`),
      answer,
      percentHint: false,
      hints: [
        L('Quadrate addieren, durch die Zahl der Tage teilen, Wurzel ziehen.', 'Add the squares, divide by the number of days, take the square root.'),
        L(T`Rechnest du in Prozent, kommt \(\hat\sigma\) in Prozent heraus.`, T`If you work in per cent, \(\hat\sigma\) comes out in per cent.`)
      ],
      solution: L(T`Summe der Quadrate \(${tex(rv)}\), geteilt durch ${n}: \(${tex(v)}\), Wurzel: \(\hat\sigma \approx ${tpct(answer, 3)}\).`, T`Sum of squares \(${tex(rv)}\), divided by ${n}: \(${tex(v)}\), square root: \(\hat\sigma \approx ${tpct(answer, 3)}\).`),
      mistakes: distinct(answer, [
        { value: Math.sqrt(rv) / 100, message: L('Teile die Summe der Quadrate vorher durch die Zahl der Tage.', 'First divide the sum of squares by the number of days.') },
        { value: v / 100, message: L('Das ist die Varianz. Zieh noch die Wurzel.', 'That is the variance. Now take the square root.') },
        pctSlip(answer)
      ])
    };
  }

  // Difficulty 2: the maximum drawdown of an account, in thousand € or relative to the peak.
  // Accounts whose largest fall in thousand € and largest fall in per cent come from different peaks are
  // drawn again: there "the largest fall, as a percentage of its peak" could be read two ways.
  function drawdownTask(rng) {
    let values;
    let dd;
    do {
      values = [100];
      for (let i = 1; i < 8; i += 1) values.push(values[i - 1] + rng.pick([-1, 1]) * rng.int(2, 12));
      dd = maxDrawdown(values);
    } while (dd.abs < 5 || Math.min(...values) <= 40 || Math.abs(dd.abs / dd.peak - dd.rel) > 1e-12);
    const relative = rng.bernoulli(0.4);
    const answer = relative ? dd.rel : dd.abs;
    const lowAll = Math.min(...values);
    const highAll = Math.max(...values);
    const relAt = (() => {
      let peak = values[0];
      let best = { rel: 0, peak: values[0], low: values[0] };
      values.forEach((v) => {
        peak = Math.max(peak, v);
        if ((peak - v) / peak > best.rel) best = { rel: (peak - v) / peak, peak, low: v };
      });
      return best;
    })();
    const mistakes = relative
      ? [
        { value: (relAt.peak - relAt.low) / relAt.low, message: L('Der Drawdown wird auf den Höchststand bezogen, nicht auf den Tiefpunkt.', 'The drawdown is measured relative to the peak, not to the low.') },
        { value: (relAt.peak - relAt.low), message: L('Das ist der Rückgang in Tsd. €. Gesucht ist der Anteil am Höchststand.', 'That is the fall in thousand €. You need the share of the peak.') },
        pctSlip(answer)
      ]
      : [{ value: highAll - lowAll, message: L('Höchster minus tiefster Stand zählt nur, wenn der Tiefpunkt nach dem Höchststand kommt.', 'Highest minus lowest value counts only if the low comes after the peak.') },
        { value: Math.max(0, values[values.length - 2] - values[values.length - 1]), message: L('Das ist nur der letzte Rückgang.', 'That is only the last fall.') }];
    return {
      prompt: L('<p>Ein Konto zeigt am Ende jeder Woche, in Tsd. €: ' + values.join('; ') + '. Wie groß ist der maximale Drawdown ' + (relative ? 'in Prozent des Höchststands' : 'in Tsd. €') + '?</p>',
        '<p>An account shows at the end of each week, in thousand €: ' + values.join('; ') + '. What is the maximum drawdown ' + (relative ? 'as a percentage of the peak' : 'in thousand €') + '?</p>'),
      answer,
      tol: relative ? undefined : COUNT,
      unit: relative ? undefined : L('Tsd. €', 'thousand €'),
      percentHint: false,
      hints: [L('Gehe die Werte durch, merke dir den bisherigen Höchststand und den größten Abstand nach unten.', 'Go through the values, keep track of the running peak and of the largest distance below it.')],
      solution: relative
        ? L(T`Größter relativer Rückgang: von ${relAt.peak} auf ${relAt.low}, also \(${relAt.peak - relAt.low}/${relAt.peak} \approx ${tpct(answer, 2)}\).`, T`Largest relative fall: from ${relAt.peak} to ${relAt.low}, so \(${relAt.peak - relAt.low}/${relAt.peak} \approx ${tpct(answer, 2)}\).`)
        : L(T`Vom Höchststand ${dd.peak} auf ${dd.low}: \(${dd.peak} - ${dd.low} = ${dd.abs}\) Tsd. €.`, T`From the peak ${dd.peak} to ${dd.low}: \(${dd.peak} - ${dd.low} = ${dd.abs}\) thousand €.`),
      mistakes: distinct(answer, mistakes.filter((m) => m.value > 0))
    };
  }

  // Difficulty 3: the t-statistic of a backtest from its Sharpe ratio, or the months needed for a target t.
  function tStatTask(rng) {
    if (rng.bernoulli(0.5)) {
      const sr = rng.pick([1, 1.5, 2, 2.5, 3]);
      const months = rng.pick([3, 6, 9, 18, 24, 36, 48]); // not 12: over one year t would just repeat the Sharpe ratio
      const answer = sr * Math.sqrt(months / 12);
      return {
        prompt: L('<p>Ein Backtest über ' + months + ' Monate zeigt eine annualisierte Sharpe-Ratio von ' + num(sr) + '. Wie groß ist der t-Wert des mittleren Tagesgewinns?</p>',
          '<p>A backtest over ' + months + ' months shows an annualised Sharpe ratio of ' + num(sr) + '. What is the t-statistic of the mean daily profit?</p>'),
        answer,
        percentHint: false,
        hints: [L(T`\(t = \text{SR}_{\text{Jahr}} \sqrt{\text{Jahre}}\).`, T`\(t = \text{SR}_{\text{year}} \sqrt{\text{years}}\).`)],
        solution: T`\(t = ${tex(sr)} \cdot \sqrt{${months}/12} \approx ${tex(answer, 3)}\).`,
        mistakes: distinct(answer, [
          { value: sr, message: L('Die Sharpe-Ratio gilt pro Jahr. Multipliziere mit der Wurzel der Jahre.', 'The Sharpe ratio is per year. Multiply by the square root of the years.') },
          { value: sr * months / 12, message: L('Mal √Jahre, nicht mal Jahre.', 'Times √years, not times years.') },
          { value: sr * Math.sqrt(months), message: L('Rechne in Jahren: ' + months + ' Monate sind ' + num(months / 12, 3) + ' Jahre.', 'Work in years: ' + months + ' months are ' + num(months / 12, 3) + ' years.') }
        ])
      };
    }
    const t = rng.pick([2, 3]);
    let sr;
    do { sr = rng.pick([1, 1.5, 2, 2.5, 3, 4]); } while (sr === t); // SR = t would just give one year
    const answer = 12 * Math.pow(t / sr, 2);
    return {
      prompt: L('<p>Eine Quotierregel hat eine wahre annualisierte Sharpe-Ratio von ' + num(sr) + '. Nach wie vielen Monaten erreicht ihr t-Wert im Mittel ' + t + '?</p>',
        '<p>A quoting rule has a true annualised Sharpe ratio of ' + num(sr) + '. After how many months does its t-statistic reach ' + t + ' on average?</p>'),
      answer,
      unit: L('Monate', 'months'),
      percentHint: false,
      hints: [L(T`\(t = \text{SR}\sqrt{\text{Jahre}}\), also \(\text{Jahre} = (t/\text{SR})^2\).`, T`\(t = \text{SR}\sqrt{\text{years}}\), so \(\text{years} = (t/\text{SR})^2\).`)],
      solution: T`\((${t}/${tex(sr)})^2 \approx ${tex(answer / 12, 4)}\) ${L('Jahre, also', 'years, so')} \(${tex(answer, 2)}\) ${L('Monate', 'months')}.`,
      mistakes: distinct(answer, [
        { value: answer / 12, message: L('Das sind Jahre. Gefragt ist in Monaten.', 'Those are years. The question asks in months.') },
        { value: 12 * t / sr, message: L('Das Quadrat fehlt: t wächst nur mit √Zeit.', 'The square is missing: t grows only with √time.') }
      ])
    };
  }

  // Difficulty 3: the root of the expected realised variance when every return also carries the bid–ask bounce.
  function bounceTask(rng) {
    const sigma = rng.pick([20, 30, 40, 50]);
    const s = rng.pick([1, 2, 3, 4]);
    const n = rng.pick([60, 120, 360, 720]);
    const extra = n * s * s / 2;
    const answer = Math.sqrt(sigma * sigma + extra);
    return {
      prompt: L(T`<p>Der Mittelkurs einer Aktie hat eine wahre Tagesvolatilität von ${sigma} Cent. Du schätzt sie aus ${n} gleich langen Renditen der Handelspreise, die zusammen den ganzen Tag abdecken; jeder Handelspreis liegt zufällig am Bid oder am Ask, Spread ${s} Cent. Welche Tagesvolatilität entspricht der erwarteten realisierten Varianz, also wie groß ist deren Wurzel, in Cent?</p>`,
        T`<p>The mid-price of a share has a true daily volatility of ${sigma} cents. You estimate it from ${n} equally spaced returns of the trade prices that together cover the whole day; every trade price lies at random at the bid or the ask, spread ${s} ${s === 1 ? 'cent' : 'cents'}. What daily volatility does the expected realised variance correspond to, that is, what is its square root, in cents?</p>`),
      answer,
      unit: CENTS,
      percentHint: false,
      hints: [
        L(T`Jede Rendite trägt zusätzlich den Bounce mit Varianz \(s^2/2\) bei.`, T`Every return adds the bounce with variance \(s^2/2\) on top.`),
        L(T`Erwartete realisierte Varianz: \(\sigma^2 + n \cdot s^2/2\).`, T`Expected realised variance: \(\sigma^2 + n \cdot s^2/2\).`)
      ],
      solution: T`\(\sqrt{${sigma}^2 + ${n} \cdot ${s * s}/2} = \sqrt{${sigma * sigma} + ${extra}} \approx ${tex(answer, 1)}\).`,
      mistakes: distinct(answer, [
        { value: sigma, message: L('Das ist die wahre Volatilität. Der Bounce bläht die Messung auf.', 'That is the true volatility. The bounce inflates the measurement.') },
        { value: Math.sqrt(sigma * sigma + n * s * s / 4), message: L('Der Bounce trägt s²/2 bei, nicht (s/2)².', 'The bounce adds s²/2, not (s/2)².') },
        { value: Math.sqrt(sigma * sigma + n * s * s), message: L('Der Bounce trägt s²/2 bei, nicht s².', 'The bounce adds s²/2, not s².') },
        { value: sigma * sigma + extra, message: L('Das ist die realisierte Varianz. Zieh noch die Wurzel.', 'That is the realised variance. Now take the square root.') }
      ])
    };
  }

  // One-sided thresholds after Bonferroni for k tests at 5 %, with the four-digit Φ values given to the learner.
  const BONF = [{ k: 5, z: 2.33 }, { k: 10, z: 2.58 }, { k: 20, z: 2.81 }, { k: 50, z: 3.09 }];

  // Difficulty 3: lucky hits among many variants without an edge, or the Sharpe ratio a Bonferroni test needs.
  function multipleTestTask(rng) {
    if (rng.bernoulli(0.5)) {
      // Combinations whose answer would round to 1 (such as 50 variants at t = 1) are drawn again.
      // Nor may the answer repeat the Sharpe ratio (0.749 next to 0.75).
      let k;
      let z;
      let root;
      do {
        k = rng.pick([5, 10, 20, 30, 50]);
        z = rng.pick([1, 1.5, 2]);
        root = rng.pick([0.5, 2]); // not one year, where the Sharpe ratio would already be the t-value
      } while (1 - Math.pow(PHI(z), k) > 0.97 || SL.ui.isCorrect(round6(z / root), { answer: 1 - Math.pow(PHI(z), k) }));
      const sr = round6(z / root);
      const phi = PHI(z);
      const one = round6(1 - phi);
      const answer = 1 - Math.pow(phi, k);
      const span = { 0.5: L('3 Monate', '3 months'), 1: L('1 Jahr', '1 year'), 2: L('4 Jahre', '4 years') }[root];
      return {
        prompt: L(T`<p>${k} Varianten ohne jeden Vorteil, je mit einem Backtest über ${span}, unabhängig voneinander. Wie wahrscheinlich zeigt mindestens eine eine annualisierte Sharpe-Ratio von mindestens ${num(sr)}? Es ist \(\Phi(${tex(z)}) \approx ${tex(phi)}\).</p>`,
          T`<p>${k} variants without any edge, each with a backtest over ${span}, independent of each other. How likely is it that at least one shows an annualised Sharpe ratio of at least ${num(sr)}? Use \(\Phi(${tex(z)}) \approx ${tex(phi)}\).</p>`),
        answer,
        hints: [
          L(T`Ohne Vorteil ist \(t = \text{SR}\sqrt{\text{Jahre}}\) ungefähr standardnormalverteilt.`, T`Without an edge \(t = \text{SR}\sqrt{\text{years}}\) is roughly standard normal.`),
          L('Mindestens eine von vielen: über das Gegenereignis „keine“.', 'At least one of many: via the complement “none”.')
        ],
        solution: L(T`\(t = ${tex(sr)} \cdot ${tex(root)} = ${tex(z)}\), für eine Variante \(1 - ${tex(phi)} = ${tex(one)}\), für ${k}: \(1 - ${tex(phi)}^{${k}} \approx ${tex(answer, 3)}\).`,
          T`\(t = ${tex(sr)} \cdot ${tex(root)} = ${tex(z)}\), for one variant \(1 - ${tex(phi)} = ${tex(one)}\), for ${k}: \(1 - ${tex(phi)}^{${k}} \approx ${tex(answer, 3)}\).`),
        mistakes: distinct(answer, [
          { value: one, message: L('Das gilt für eine einzelne Variante.', 'That holds for a single variant.') },
          { value: 1 - answer, message: L('Das ist die Wahrscheinlichkeit, dass keine es schafft.', 'That is the probability that none manages it.') },
          { value: 1 - Math.pow(Phi(sr), k), message: L('Die Sharpe-Ratio muss erst in einen t-Wert umgerechnet werden: t = SR · √Jahre.', 'The Sharpe ratio must first be turned into a t-statistic: t = SR · √years.') }
        ])
      };
    }
    const b = rng.pick(BONF);
    const years = rng.pick([0.5, 2, 3, 4]); // not one year, where the answer would just repeat the threshold
    const answer = b.z / Math.sqrt(years);
    const span = years === 0.5 ? L('6 Monate', '6 months') : L(years + (years === 1 ? ' Jahr' : ' Jahre'), years + (years === 1 ? ' year' : ' years'));
    return {
      prompt: L(T`<p>Du hast ${b.k} Varianten getestet und willst insgesamt höchstens 5 % Risiko für einen Zufallstreffer. Nach Bonferroni braucht jede Variante \(t \ge ${tex(b.z)}\). Welche annualisierte Sharpe-Ratio muss die beste in einem Backtest über ${span} mindestens zeigen?</p>`,
        T`<p>You tested ${b.k} variants and want at most a 5% risk of a lucky hit overall. Following Bonferroni, each variant needs \(t \ge ${tex(b.z)}\). What annualised Sharpe ratio must the best one show at least in a backtest over ${span}?</p>`),
      answer,
      percentHint: false,
      hints: [L(T`\(t = \text{SR}\sqrt{\text{Jahre}}\), also \(\text{SR} = t/\sqrt{\text{Jahre}}\).`, T`\(t = \text{SR}\sqrt{\text{years}}\), so \(\text{SR} = t/\sqrt{\text{years}}\).`)],
      solution: T`\(\text{SR} \ge ${tex(b.z)}/\sqrt{${tex(years)}} \approx ${tex(answer, 3)}\).`,
      mistakes: distinct(answer, [
        { value: b.z, message: L('Das ist der t-Wert. Teile noch durch √Jahre.', 'That is the t-statistic. Now divide by √years.') },
        { value: 1.645 / Math.sqrt(years), message: L(`Ohne Korrektur reichte 1,645 – aber du hast ${b.k} Varianten getestet.`, `Without correction 1.645 would do – but you tested ${b.k} variants.`) },
        { value: b.z * Math.sqrt(years), message: L('Teilen, nicht multiplizieren.', 'Divide, do not multiply.') }
      ])
    };
  }

  // Difficulty 3: the annualised Sharpe ratio after per-trade fees.
  function costTask(rng) {
    const gross = rng.pick([400, 500, 600, 800, 1000]);
    const trades = rng.pick([200, 400, 500, 1000]);
    const fee = rng.pick([0.2, 0.25, 0.4, 0.5]);
    const cost = round6(trades * fee);
    const sd = rng.pick([2000, 2500, 4000, 5000]);
    if (cost >= gross) return costTask(rng);
    const per = round6((gross - cost) / sd);
    const answer = per * ROOT252;
    if (SL.ui.isCorrect(fee, { answer })) return costTask(rng); // a Sharpe ratio within rounding of the fee (0.397 next to €0.40)
    return {
      prompt: L('<p>Eine Quotierregel verdient im Backtest vor Gebühren ' + eur(gross) + ' pro Tag, bei einer Standardabweichung von ' + eur(sd) + ' pro Tag. Sie handelt ' + num(trades) + '-mal pro Tag, und jeder Trade kostet ' + price(fee) + ' Gebühr. Wie groß ist die annualisierte Sharpe-Ratio nach Gebühren (die Standardabweichung ändert sich nicht)?</p>',
        '<p>Before fees, a quoting rule earns ' + eur(gross) + ' a day in the backtest, with a standard deviation of ' + eur(sd) + ' a day. It trades ' + num(trades) + ' times a day, and every trade costs a fee of ' + price(fee) + '. What is the annualised Sharpe ratio after fees (the standard deviation does not change)?</p>'),
      answer,
      percentHint: false,
      hints: [
        L('Gebühren pro Tag: Zahl der Trades mal Gebühr. Sie verringern den Mittelwert.', 'Fees per day: number of trades times fee. They reduce the mean.'),
        L(T`Annualisiert: mal \(\sqrt{252}\).`, T`Annualised: times \(\sqrt{252}\).`)
      ],
      solution: L(T`Gebühren \(${trades} \cdot ${tex(fee)} = ${tex(cost)}\) € pro Tag; \(\tfrac{${gross} - ${tex(cost)}}{${sd}} \cdot \sqrt{252} \approx ${tex(answer, 3)}\).`,
        T`Fees \(${trades} \cdot ${tex(fee)} = ${tex(cost)}\) euros a day; \(\tfrac{${gross} - ${tex(cost)}}{${sd}} \cdot \sqrt{252} \approx ${tex(answer, 3)}\).`),
      mistakes: distinct(answer, [
        { value: round6(gross / sd) * ROOT252, message: L('Das ist die Sharpe-Ratio vor Gebühren.', 'That is the Sharpe ratio before fees.') },
        { value: per, message: L('Das ist die tägliche Sharpe-Ratio. Annualisiere noch.', 'That is the daily Sharpe ratio. Now annualise it.') },
        { value: round6((gross - fee) / sd) * ROOT252, message: L('Die Gebühr fällt bei jedem Trade an: mal ' + trades + '.', 'The fee is due on every trade: times ' + trades + '.') }
      ])
    };
  }

  // Difficulty 3: how often a strategy with a given Sharpe ratio loses over a quarter or four years.
  function losingTask(rng) {
    // Not one year: there z would just be the given Sharpe ratio.
    const span = rng.pick([{ root: 0.5, de: 'ein Quartal', en: 'a quarter' }, { root: 2, de: 'vier Jahre', en: 'four years' }]);
    const z = rng.pick([0.5, 1, 1.5, 2]);
    const sr = round6(z / span.root);
    const phi = PHI(z);
    const answer = round6(1 - phi);
    return {
      prompt: L(T`<p>Eine Strategie hat eine wahre annualisierte Sharpe-Ratio von ${num(sr)}; ihre Renditen sind unabhängig und ungefähr normalverteilt. Wie wahrscheinlich macht sie über ${span.de} Verlust? Es ist \(\Phi(${tex(z)}) \approx ${tex(phi)}\).</p>`,
        T`<p>A strategy has a true annualised Sharpe ratio of ${num(sr)}; its returns are independent and roughly normal. How likely is it to make a loss over ${span.en}? Use \(\Phi(${tex(z)}) \approx ${tex(phi)}\).</p>`),
      answer,
      hints: [
        L(T`Über \(T\) Jahre: Mittelwert \(\mu T\), Standardabweichung \(\sigma\sqrt T\); ihr Verhältnis ist \(\text{SR}\sqrt T\).`, T`Over \(T\) years: mean \(\mu T\), standard deviation \(\sigma\sqrt T\); their ratio is \(\text{SR}\sqrt T\).`),
        L(T`Verlust heißt: mehr als \(\text{SR}\sqrt T\) Standardabweichungen unter dem Mittelwert.`, T`A loss means: more than \(\text{SR}\sqrt T\) standard deviations below the mean.`)
      ],
      solution: L(T`\(z = ${tex(sr)} \cdot \sqrt{${tex(span.root * span.root)}} = ${tex(z)}\), \(P(\text{Verlust}) = 1 - \Phi(${tex(z)}) \approx ${tex(answer)}\).`,
        T`\(z = ${tex(sr)} \cdot \sqrt{${tex(span.root * span.root)}} = ${tex(z)}\), \(P(\text{loss}) = 1 - \Phi(${tex(z)}) \approx ${tex(answer)}\).`),
      mistakes: distinct(answer, [
        { value: phi, message: L('Das ist die Wahrscheinlichkeit für Gewinn.', 'That is the probability of a profit.') },
        { value: 1 - Phi(sr), message: L('Erst auf den Zeitraum umrechnen: z = SR · √Jahre.', 'First convert to the period: z = SR · √years.') },
        { value: 1 - Phi(sr * span.root * span.root), message: L('Mit der Wurzel der Zeit skalieren, nicht mit der Zeit.', 'Scale with the square root of time, not with time.') }
      ])
    };
  }

  // Difficulty 3: Roll's model with a moving mid-price – the variance of the mid-price steps, or the autocorrelation.
  function rollMidTask(rng) {
    const s = rng.pick([1, 2, 3, 4]);
    const sig2 = rng.pick([0.5, 1, 2, 3, 4, 6]);
    const cov = -round6((s / 2) * (s / 2));
    const v = round6(sig2 + (s * s) / 2);
    if (rng.bernoulli(0.5)) {
      return {
        prompt: L(T`<p>Für die Handelspreise einer Aktie misst du: Varianz einer Änderung \(${tex(v)}\) Cent², Autokovarianz aufeinanderfolgender Änderungen \(${tex(cov)}\) Cent². Wie groß ist im Roll-Modell die Varianz der Schritte des Mittelkurses pro Trade, in Cent²?</p>`,
          T`<p>For the trade prices of a share you measure: variance of a change \(${tex(v)}\) cents², autocovariance of consecutive changes \(${tex(cov)}\) cents². In Roll’s model, what is the variance of the steps of the mid-price per trade, in cents²?</p>`),
        answer: sig2,
        unit: L('Cent²', 'cents²'),
        percentHint: false,
        hints: [
          L(T`Roll: \(s = 2\sqrt{-\operatorname{Cov}}\).`, T`Roll: \(s = 2\sqrt{-\operatorname{Cov}}\).`),
          L(T`\(\operatorname{Var}(\Delta p) = \sigma^2 + s^2/2\).`, T`\(\operatorname{Var}(\Delta p) = \sigma^2 + s^2/2\).`)
        ],
        solution: L(T`\(s = 2\sqrt{${tex(-cov)}} = ${s}\) Cent, Bounce-Varianz \(s^2/2 = ${tex(s * s / 2)}\), also \(\sigma^2 = ${tex(v)} - ${tex(s * s / 2)} = ${tex(sig2)}\) Cent².`,
          T`\(s = 2\sqrt{${tex(-cov)}} = ${s}\) cents, bounce variance \(s^2/2 = ${tex(s * s / 2)}\), so \(\sigma^2 = ${tex(v)} - ${tex(s * s / 2)} = ${tex(sig2)}\) cents².`),
        mistakes: distinct(sig2, [
          { value: round6(v + cov), message: L('Abgezogen wird die Bounce-Varianz s²/2 = 2 · |Cov|, nicht |Cov|.', 'Subtract the bounce variance s²/2 = 2 · |Cov|, not |Cov|.') },
          { value: v, message: L('Darin steckt noch der Bounce. Zieh s²/2 ab.', 'That still contains the bounce. Subtract s²/2.') },
          { value: round6(v - s * s), message: L('Die Bounce-Varianz ist s²/2, nicht s².', 'The bounce variance is s²/2, not s².') }
        ])
      };
    }
    const answer = cov / v;
    return {
      prompt: L(T`<p>Spread ${s} Cent, jeder Trade unabhängig mit Wahrscheinlichkeit ½ am Bid oder am Ask; der Mittelkurs macht pro Trade unabhängige Schritte mit Varianz \(${tex(sig2)}\) Cent². Welche Autokorrelation bei Lag 1 haben die Änderungen des Handelspreises?</p>`,
        T`<p>Spread ${s} ${s === 1 ? 'cent' : 'cents'}, every trade independently at the bid or the ask with probability ½; per trade the mid-price takes independent steps with variance \(${tex(sig2)}\) cents². What autocorrelation at lag 1 do the changes of the trade price have?</p>`),
      answer,
      percentHint: false,
      hints: [L(T`\(\operatorname{Cov} = -(s/2)^2\) und \(\operatorname{Var}(\Delta p) = \sigma^2 + s^2/2\).`, T`\(\operatorname{Cov} = -(s/2)^2\) and \(\operatorname{Var}(\Delta p) = \sigma^2 + s^2/2\).`)],
      solution: T`\(\rho(1) = \tfrac{${tex(cov)}}{${tex(sig2)} + ${tex(s * s / 2)}} \approx ${tex(answer, 4)}\).`,
      mistakes: distinct(answer, [
        { value: -0.5, message: L('−0,5 gilt nur bei festem Mittelkurs.', '−0.5 holds only with a fixed mid-price.') },
        { value: cov / (sig2 + (s / 2) * (s / 2)), message: L('Die Bounce-Varianz ist s²/2, nicht (s/2)².', 'The bounce variance is s²/2, not (s/2)².') },
        { value: cov, message: L('Das ist die Kovarianz. Teile durch die Varianz.', 'That is the covariance. Divide by the variance.') }
      ])
    };
  }

  SL.registerPractice(AREA, 4, [
    { difficulty: 1, gen: returnTask },
    { difficulty: 1, gen: logSumTask },
    { difficulty: 1, gen: scaleVolTask },
    { difficulty: 1, gen: sharpeTask },
    { difficulty: 2, gen: compoundTask },
    { difficulty: 2, gen: rollTask },
    { difficulty: 2, gen: rvTask },
    { difficulty: 2, gen: drawdownTask },
    { difficulty: 3, gen: tStatTask },
    { difficulty: 3, gen: bounceTask },
    { difficulty: 3, gen: multipleTestTask },
    { difficulty: 3, gen: costTask },
    { difficulty: 3, gen: losingTask },
    { difficulty: 3, gen: rollMidTask }
  ]);

  // =====================================================================
  // Market-making link
  // =====================================================================

  // The situation: annualised Sharpe ratio 2 over 63 trading days, the best of ten variants.
  const MM_T = 2 * Math.sqrt(63 / DAYS);
  const MM_P = round6(1 - PHI(MM_T));

  // Task 1: the spread the trades pay, from the autocovariance of the trade prices in the backtest data.
  function bridgeRollSpread(rng) {
    const s = rng.pick([1, 1.2, 1.6, 2, 2.4, 3, 4]);
    const half = round6(s / 2);
    const cov = -round6(half * half);
    return {
      prompt: L(T`<p>Der Backtest deiner Quotierregel rechnet mit sekündlichen Handelspreisen. Du willst wissen, welchen Spread die Trades darin im Mittel zahlen. Von Trade zu Trade gemessen, haben aufeinanderfolgende Änderungen des Handelspreises die Autokovarianz \(${tex(cov)}\) Cent². Wie groß ist der Spread nach Rolls Modell?</p>`,
        T`<p>The backtest of your quoting rule works with trade prices sampled every second. You want to know what spread the trades in it pay on average. Measured from trade to trade, consecutive changes of the trade price have the autocovariance \(${tex(cov)}\) cents². What is the spread according to Roll’s model?</p>`),
      answer: s,
      unit: CENTS,
      percentHint: false,
      hints: [
        L(T`Im Roll-Modell ist \(\operatorname{Cov}(\Delta p_{t-1}, \Delta p_t) = -(s/2)^2\).`, T`In Roll’s model \(\operatorname{Cov}(\Delta p_{t-1}, \Delta p_t) = -(s/2)^2\).`),
        T`\(s = 2\sqrt{-\operatorname{Cov}}\)`
      ],
      solution: L(T`\(s = 2\sqrt{${tex(-cov)}} = 2 \cdot ${tex(half)} = ${tex(s)}\) Cent – unter der Annahme, dass die Trades unabhängig mit Wahrscheinlichkeit ½ am Bid oder am Ask stattfinden. Genau dieser Bounce steckt auch in jeder Volatilität, die der Backtest aus sekündlichen Preisen misst.`,
        T`\(s = 2\sqrt{${tex(-cov)}} = 2 \cdot ${tex(half)} = ${tex(s)}\) ${s === 1 ? 'cent' : 'cents'} – assuming the trades happen independently at the bid or the ask with probability ½. This very bounce is also in every volatility the backtest measures from second-by-second prices.`),
      mistakes: distinct(s, [
        { value: half, message: L('Das ist der halbe Spread s/2. Verdopple noch.', 'That is the half-spread s/2. Now double it.') },
        { value: -2 * cov, message: L('Die Wurzel fehlt.', 'The square root is missing.') },
        { value: -cov, message: L('Das ist (s/2)², nicht der Spread.', 'That is (s/2)², not the spread.') }
      ])
    };
  }

  // Task 2: the t-statistic behind a backtest's Sharpe ratio.
  function bridgeTValue(rng) {
    const sr = rng.pick([1.5, 2, 2.5, 3, 4]);
    const months = rng.pick([3, 6, 9, 18, 24]); // not 12: over one year t would just repeat the Sharpe ratio
    const answer = sr * Math.sqrt(months / 12);
    return {
      prompt: L('<p>Ein Kollege zeigt dir den Backtest einer neuen Quotierregel: annualisierte Sharpe-Ratio ' + num(sr) + ' über die letzten ' + months + ' Monate, aus Tagesgewinnen berechnet. Wie groß ist der t-Wert des mittleren Tagesgewinns?</p>',
        '<p>A colleague shows you the backtest of a new quoting rule: annualised Sharpe ratio ' + num(sr) + ' over the last ' + months + ' months, computed from daily profits. What is the t-statistic of the mean daily profit?</p>'),
      answer,
      percentHint: false,
      hints: [L(T`\(t = \text{SR}_{\text{Jahr}} \sqrt{\text{Jahre}}\).`, T`\(t = \text{SR}_{\text{year}} \sqrt{\text{years}}\).`)],
      solution: L(T`\(t = ${tex(sr)} \cdot \sqrt{${months}/12} \approx ${tex(answer, 3)}\).` + (answer < 1.645 ? ' Nicht einmal für eine einzelne, vorab festgelegte Regel signifikant.' : ' Für eine einzelne, vorab festgelegte Regel wäre das signifikant – zählt aber mit, wie viele Varianten probiert wurden.'),
        T`\(t = ${tex(sr)} \cdot \sqrt{${months}/12} \approx ${tex(answer, 3)}\).` + (answer < 1.645 ? ' Not significant even for a single rule fixed in advance.' : ' For a single rule fixed in advance that would be significant – but count how many variants were tried.')),
      mistakes: distinct(answer, [
        { value: sr, message: L('Die Sharpe-Ratio gilt pro Jahr. Multipliziere mit √Jahre.', 'The Sharpe ratio is per year. Multiply by √years.') },
        { value: sr * months / 12, message: L('Mal √Jahre, nicht mal Jahre.', 'Times √years, not times years.') },
        { value: sr * Math.sqrt(months * 21), message: L('Mit √(Handelstage) wird die tägliche Sharpe-Ratio multipliziert, nicht die jährliche.', 'It is the daily Sharpe ratio that is multiplied by √(trading days), not the annual one.') }
      ])
    };
  }

  // One-sided 5 % thresholds: a single rule fixed in advance, and Bonferroni for k variants.
  const GO_LIVE = [{ k: 1, z: 1.645 }, { k: 5, z: 2.33 }, { k: 10, z: 2.58 }, { k: 20, z: 2.81 }];

  // Task 3 (decision): go live, confirm on fresh data, or leave the rule.
  function bridgeGoLive(rng) {
    const want = rng.pick(['live', 'fresh', 'drop']);
    const fits = [];
    GO_LIVE.forEach((b) => [3, 6, 12, 24].forEach((m) => [0.5, 1, 1.5, 2, 2.5, 3, 4, 5].forEach((sr) => {
      const t = sr * Math.sqrt(m / 12);
      const kind = t >= b.z + 0.15 ? 'live' : (b.k > 1 && t >= 1.645 + 0.15 && t <= b.z - 0.15 ? 'fresh' : (t <= 1.645 - 0.15 ? 'drop' : null));
      if (kind === want) fits.push({ b, m, sr, t });
    })));
    const c = rng.pick(fits);
    const single = c.b.k === 1;
    const tried = single
      ? L('Die Regel wurde vorab festgelegt und als einzige getestet.', 'The rule was fixed in advance and is the only one tested.')
      : L(`Es ist die beste von ${c.b.k} getesteten Varianten.`, `It is the best of ${c.b.k} variants tested.`);
    const rule = single
      ? L('Die einseitige 5-%-Schwelle ist t ≥ 1,645.', 'The one-sided 5% threshold is t ≥ 1.645.')
      : L(`Die einseitige 5-%-Schwelle ist t ≥ 1,645, mit Bonferroni für ${c.b.k} Varianten t ≥ ${num(c.b.z)}.`, `The one-sided 5% threshold is t ≥ 1.645, with Bonferroni for ${c.b.k} variants t ≥ ${num(c.b.z)}.`);
    const tText = L(`t = ${num(c.sr)} · √(${c.m}/12) ≈ ${num(c.t, 2)}`, `t = ${num(c.sr)} · √(${c.m}/12) ≈ ${num(c.t, 2)}`);
    const options = [
      { value: 'live', label: L('Live schalten, zunächst mit kleiner Größe: t besteht jede nötige Schwelle', 'Go live, at small size at first: t passes every threshold needed'), why: L(`${tText}. Liegt das über ${num(c.b.z)}?`, `${tText}. Is that above ${num(c.b.z)}?`) },
      { value: 'fresh', label: L('Erst auf frischen Daten bestätigen: t besteht nur die Schwelle ohne Korrektur', 'Confirm on fresh data first: t passes only the threshold without correction'), why: single ? L('Es wurde nur diese eine Regel getestet: Es gibt nichts zu korrigieren.', 'Only this one rule was tested: there is nothing to correct.') : L(`${tText}. Vergleiche mit beiden Schwellen.`, `${tText}. Compare with both thresholds.`) },
      { value: 'drop', label: L('Nicht live schalten: t liegt schon unter der Schwelle ohne Korrektur', 'Do not go live: t is below even the threshold without correction'), why: L(`${tText}. Liegt das wirklich unter 1,645?`, `${tText}. Is that really below 1.645?`) }
    ];
    return {
      type: 'choice',
      prompt: L(`<p>Ein Backtest über ${c.m} Monate zeigt eine annualisierte Sharpe-Ratio von ${num(c.sr)}, nach realistischen Gebühren und Fills. ${tried} ${rule} Insgesamt willst du höchstens 5 % Risiko, eine nutzlose Regel live zu schalten. Was tust du?</p>`,
        `<p>A backtest over ${c.m} months shows an annualised Sharpe ratio of ${num(c.sr)}, after realistic fees and fills. ${tried} ${rule} Overall you want at most a 5% risk of putting a useless rule live. What do you do?</p>`),
      options: options.map((o) => (o.value === want ? { value: o.value, label: o.label } : o)),
      answer: want,
      hints: [L(T`Erst \(t = \text{SR}\sqrt{\text{Jahre}}\), dann mit den Schwellen vergleichen.`, T`First \(t = \text{SR}\sqrt{\text{years}}\), then compare with the thresholds.`)],
      solution: tText + '. ' + {
        live: L('Das liegt über jeder nötigen Schwelle: Live schalten ist vertretbar, mit kleiner Größe und weiter beobachtet.', 'That lies above every threshold needed: going live is justified, at small size and watched closely.'),
        fresh: L(`Das liegt zwischen 1,645 und ${num(c.b.z)}: Als beste von ${c.b.k} ist es kein ausreichender Beleg. Auf frischen Daten ist sie eine einzelne Regel, dort zählt wieder 1,645.`, `That lies between 1.645 and ${num(c.b.z)}: as the best of ${c.b.k} it is not enough evidence. On fresh data it is a single rule, and there 1.645 counts again.`),
        drop: L('Das liegt unter 1,645: kein Beleg für einen Vorteil. Ein kleiner echter Vorteil ist damit nicht ausgeschlossen, aber erst viel mehr Daten könnten ihn zeigen.', 'That lies below 1.645: no evidence of an edge. A small real edge is not ruled out, but only much more data could show it.')
      }[want]
    };
  }

  SL.registerBridge(AREA, 4, {
    title: L('Sharpe 2 in drei Monaten – echt?', 'A Sharpe of 2 in three months: real?'),
    summary: L('Zeitreihen-Werkzeuge zeigen, was ein Backtest wirklich belegt: welchen Spread die Trades zahlen, wie stark der Kurs schwankt und ob eine Sharpe-Ratio mehr ist als Glück.',
      'Time-series tools show what a backtest really proves: what spread the trades pay, how much the price moves, and whether a Sharpe ratio is more than luck.'),
    situation: L('<p>Ein Kollege zeigt dir den Backtest einer neuen Quotierregel: annualisierte Sharpe-Ratio 2 über die letzten drei Monate (63 Handelstage), die beste von zehn Varianten. Gerechnet hat er mit sekündlichen Handelspreisen, und im Backtest wird jede Quote gefüllt, sobald der Kurs sie erreicht. Sollst du die Regel live schalten?</p>',
      '<p>A colleague shows you the backtest of a new quoting rule: annualised Sharpe ratio 2 over the last three months (63 trading days), the best of ten variants. He worked with second-by-second trade prices, and in the backtest every quote is filled as soon as the price reaches it. Should you put the rule live?</p>'),
    contributes: L(T`<p>Die Sharpe-Ratio ist im Kern ein t-Wert: \(t = 2 \cdot \sqrt{63/252} = ${tex(MM_T)}\), einseitiger p-Wert etwa \(${tex(MM_P, 2)}\) – und das als beste von zehn. Sekündliche Handelspreise springen zwischen Bid und Ask: Ihre Autokovarianz verrät im Roll-Modell den Spread, \(s = 2\sqrt{-\operatorname{Cov}}\), bläht aber jede daraus gemessene Volatilität auf. Ehrlich wird der Test erst mit Gebühren, realistischen Fills und frischen Daten, auf denen die Regel einmal bestehen muss.</p>`,
      T`<p>The Sharpe ratio is at heart a t-statistic: \(t = 2 \cdot \sqrt{63/252} = ${tex(MM_T)}\), one-sided p-value about \(${tex(MM_P, 2)}\) – and that as the best of ten. Second-by-second trade prices bounce between bid and ask: in Roll’s model their autocovariance gives away the spread, \(s = 2\sqrt{-\operatorname{Cov}}\), but it inflates any volatility measured from them. The test becomes honest only with fees, realistic fills and fresh data on which the rule has to pass once.</p>`),
    later: L(T`<p>In Märkte 6 schätzt du \(\sigma\) aus Log-Renditen und siehst, warum die Drift \(\mu\) so viel schwerer zu messen ist. In Märkte 8 wird \(\sigma\) zur Eingabe für Reservationspreis und optimalen Spread, und dort lässt du Quotierstrategien in der Simulation gegeneinander antreten – gemessen mit den Maßstäben dieses Levels.</p>`,
      T`<p>In Markets 6 you estimate \(\sigma\) from log returns and see why the drift \(\mu\) is so much harder to measure. In Markets 8, \(\sigma\) becomes an input to the reservation price and the optimal spread, and there you let quoting strategies compete in simulation – measured by the yardsticks of this level.</p>`),
    tasks: [bridgeRollSpread, bridgeTValue, bridgeGoLive]
  });

  // =====================================================================
  // Interview problems
  // =====================================================================

  // Problem 1: +10 % and −10 % in turn for 100 trading days.
  const I1_PAIR = 1.1 * 0.9;
  const I1_ANS = Math.pow(I1_PAIR, 50);
  const I1_LOG = 50 * Math.log(I1_PAIR);
  const I1_SMALL = Math.pow(1.01 * 0.99, 50);
  const I1_EVEN = 1 / 0.9 - 1;

  // Problem 2: the best of 20 settings without edge, three months, threshold Sharpe ratio 2.
  const I2_T = 2 * Math.sqrt(63 / DAYS);
  const I2_PHI = PHI(I2_T);
  const I2_ONE = round6(1 - I2_PHI);
  const I2_ANS = 1 - Math.pow(I2_PHI, 20);
  const I2_NO_SCALE = 1 - Math.pow(PHI(2), 20);
  const I2_BONF_YEARS = Math.pow(2.81 / 2, 2);
  const I2_FRESH_YEARS = Math.pow(1.645 / 2, 2);
  // Mean of the largest of 20 independent standard normal values (numerical integration, ≈ 1,87).
  const I2_MAX20 = (() => {
    let s = 0;
    const dz = 0.001;
    for (let z = -8; z < 8; z += dz) {
      const x = z + dz / 2;
      s += x * 20 * Math.pow(Phi(x), 19) * Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI) * dz;
    }
    return s;
  })();

  // Problem 3: Roll's model, variance 5 and autocovariance −1 per trade, sampled every 10th trade.
  const I3_VAR = 5;
  const I3_COV = -1;
  const I3_S = 2 * Math.sqrt(-I3_COV);
  const I3_BOUNCE = I3_S * I3_S / 2;
  const I3_SIG2 = I3_VAR - I3_BOUNCE;
  const I3_K = 10;
  const I3_VAR_K = I3_K * I3_SIG2 + I3_BOUNCE;
  const I3_ANS = I3_COV / I3_VAR_K;
  // Follow-ups: a day of 400 trades; the spacing that brings |ρ| below 0,01.
  const I3_DAY_TRADE = 400 * I3_VAR;
  const I3_DAY_MID = 400 * I3_SIG2;
  const I3_SPACING = (() => { let k = 1; while (-I3_COV / (k * I3_SIG2 + I3_BOUNCE) >= 0.01) k += 1; return k; })();

  SL.registerInterview(AREA, 4, [
    {
      id: 'm4-i1',
      title: L('Zehn Prozent hoch, zehn Prozent runter', 'Ten per cent up, ten per cent down'),
      difficulty: 1,
      tags: ['statistics', 'variance'],
      prompt: L('<p>Das Kapital einer Strategie steigt an einem Tag um 10 % und fällt am nächsten um 10 %, immer abwechselnd, 100 Handelstage lang: 50 Tage +10 %, 50 Tage −10 %. Die durchschnittliche Tagesrendite ist also 0.</p><p>Welcher Anteil des Startkapitals ist nach den 100 Tagen noch da?</p>',
        '<p>A strategy’s capital rises by 10% one day and falls by 10% the next, alternating, for 100 trading days: 50 days of +10%, 50 days of −10%. So the average daily return is 0.</p><p>What fraction of the starting capital is left after the 100 days?</p>'),
      answer: I1_ANS,
      percentHint: false,
      mistakes: [
        { value: 1, message: L('Eine durchschnittliche Rendite von 0 heißt nicht, dass das Kapital gleich bleibt: Renditen multiplizieren sich.', 'An average return of 0 does not mean the capital stays the same: returns multiply.') },
        { value: 0.5, message: L('Jedes Paar kostet 1 % des dann vorhandenen Kapitals, nicht 1 % des Startkapitals: 0,99 hoch 50, nicht 1 − 50 · 0,01.', 'Each pair costs 1% of the capital at that time, not 1% of the starting capital: 0.99 to the power of 50, not 1 − 50 · 0.01.') },
        { value: I1_PAIR, message: L('Das ist der Faktor eines einzigen Paars. Es sind 50 Paare.', 'That is the factor of a single pair. There are 50 pairs.') },
        { value: 100 * I1_ANS, message: L('Gib den Anteil als Dezimalzahl oder mit Prozentzeichen ein.', 'Enter the fraction as a decimal or with a percent sign.') }
      ],
      hints: [
        L('Was passiert mit dem Kapital über ein Paar aus einem Aufwärts- und einem Abwärtstag?', 'What happens to the capital over one pair of an up day and a down day?'),
        L('Die 50 Paare multiplizieren sich; die Reihenfolge spielt keine Rolle.', 'The 50 pairs multiply; the order does not matter.'),
        L('In Log-Renditen: ln 1,1 + ln 0,9 = ln 0,99 pro Paar, und Log-Renditen addieren sich.', 'In log returns: ln 1.1 + ln 0.9 = ln 0.99 per pair, and log returns add up.')
      ],
      steps: [
        L('Ein Paar ergibt den Faktor 1,1 · 0,9 = 0,99, also −1 % – nicht 0.', 'One pair gives the factor 1.1 · 0.9 = 0.99, so −1% – not 0.'),
        L('50 Paare: 0,99 hoch 50, unabhängig von der Reihenfolge der Tage.', '50 pairs: 0.99 to the power of 50, whatever the order of the days.'),
        L(`Über Log-Renditen: 50 · ln 0,99 ≈ ${num(I1_LOG, 4)}, also e hoch das ≈ ${num(I1_ANS, 3)}.`, `Via log returns: 50 · ln 0.99 ≈ ${num(I1_LOG, 4)}, so e to that power ≈ ${num(I1_ANS, 3)}.`),
        L('Deutung: Der Mittelwert der einfachen Renditen ist 0, der der Log-Renditen etwa −σ²/2 pro Tag – Schwankung kostet Wachstum.', 'Interpretation: the mean of the simple returns is 0, that of the log returns about −σ²/2 per day – fluctuation costs growth.')
      ],
      solution: L(T`<p>Ein Aufwärts- und ein Abwärtstag ergeben zusammen den Faktor \(1{,}1 \cdot 0{,}9 = 0{,}99\): einen Verlust von 1 %, obwohl sich die beiden einfachen Renditen zu 0 addieren. Die Reihenfolge spielt keine Rolle, also bleibt nach 100 Tagen</p>\[0{,}99^{50} \approx ${tex(I1_ANS, 3)}\]<p>des Kapitals. Über Log-Renditen: Sie addieren sich zu \(50 \ln 0{,}99 \approx ${tex(I1_LOG, 4)}\), und \(e^{${tex(I1_LOG, 4)}} \approx ${tex(I1_ANS, 3)}\).</p><p>Der Mittelwert der einfachen Renditen ist 0, der der Log-Renditen aber \(\tfrac12 \ln 0{,}99 \approx ${tex(I1_LOG / 100, 4)}\) pro Tag – ungefähr \(-\sigma^2/2\) mit \(\sigma = 0{,}1\). Schwankung kostet beim Zinseszins Wachstum.</p>`,
        T`<p>An up day and a down day together give the factor \(1.1 \cdot 0.9 = 0.99\): a loss of 1%, although the two simple returns add up to 0. The order does not matter, so after 100 days</p>\[0.99^{50} \approx ${tex(I1_ANS, 3)}\]<p>of the capital is left. Via log returns: they add up to \(50 \ln 0.99 \approx ${tex(I1_LOG, 4)}\), and \(e^{${tex(I1_LOG, 4)}} \approx ${tex(I1_ANS, 3)}\).</p><p>The mean of the simple returns is 0, but that of the log returns is \(\tfrac12 \ln 0.99 \approx ${tex(I1_LOG / 100, 4)}\) per day – roughly \(-\sigma^2/2\) with \(\sigma = 0.1\). With compounding, fluctuation costs growth.</p>`),
      followUps: [
        {
          q: L('Und mit ±1 % statt ±10 %?', 'And with ±1% instead of ±10%?'),
          a: L(T`Pro Paar \(1{,}01 \cdot 0{,}99 = 0{,}9999\), nach 50 Paaren \(0{,}9999^{50} \approx ${tex(I1_SMALL, 4)}\): nur etwa 0,5 % Verlust. Ein Paar ergibt genau den Faktor \((1 + \sigma)(1 - \sigma) = 1 - \sigma^2\): Zehnmal kleinere Schwankung, hundertmal kleinerer Verlust pro Paar.`,
            T`Per pair \(1.01 \cdot 0.99 = 0.9999\), after 50 pairs \(0.9999^{50} \approx ${tex(I1_SMALL, 4)}\): only about a 0.5% loss. A pair gives exactly the factor \((1 + \sigma)(1 - \sigma) = 1 - \sigma^2\): ten times smaller fluctuation, a hundred times smaller loss per pair.`)
        },
        {
          q: L('Wie stark müsste ein Aufwärtstag sein, damit das Kapital nach jedem Paar gleich bleibt?', 'How strong would an up day have to be for the capital to stay the same after each pair?'),
          a: L(T`\((1 + R) \cdot 0{,}9 = 1\), also \(R = 1/0{,}9 - 1 \approx ${tpct(I1_EVEN, 1)}\).`, T`\((1 + R) \cdot 0.9 = 1\), so \(R = 1/0.9 - 1 \approx ${tpct(I1_EVEN, 1)}\).`)
        },
        {
          q: L('Was ändert sich, wenn zuerst 50 Tage +10 % und dann 50 Tage −10 % kommen?', 'What changes if 50 days of +10% come first and then 50 days of −10%?'),
          a: L(T`Am Ende nichts: \(1{,}1^{50} \cdot 0{,}9^{50} = 0{,}99^{50}\), und die Summe der Log-Renditen hängt nicht von der Reihenfolge ab. Nur der Weg ist ein anderer – mit einem riesigen Zwischenhoch und einem tiefen Drawdown danach.`,
            T`Nothing at the end: \(1.1^{50} \cdot 0.9^{50} = 0.99^{50}\), and the sum of the log returns does not depend on the order. Only the path is different – with a huge peak in between and a deep drawdown afterwards.`)
        }
      ]
    },
    {
      id: 'm4-i2',
      title: L('Die beste von 20 Einstellungen', 'The best of 20 settings'),
      difficulty: 2,
      tags: ['statistics', 'distribution', 'market-making'],
      prompt: L(T`<p>Ein Kollege zeigt dir den Backtest einer Quotierregel: annualisierte Sharpe-Ratio 2,0 über die letzten drei Monate (63 Handelstage). Es ist die beste von 20 Parametereinstellungen, die er ausprobiert hat.</p><p>Angenommen, keine der 20 Einstellungen hat einen Vorteil, die Tagesrenditen sind unabhängig und ungefähr normalverteilt, und die 20 Backtests sind voneinander unabhängig. Wie wahrscheinlich zeigt die beste der 20 dann eine annualisierte Sharpe-Ratio von mindestens 2,0? Es ist \(\Phi(1) \approx ${tex(PHI(1))}\).</p>`,
        T`<p>A colleague shows you the backtest of a quoting rule: annualised Sharpe ratio 2.0 over the last three months (63 trading days). It is the best of 20 parameter settings he tried.</p><p>Suppose none of the 20 settings has an edge, the daily returns are independent and roughly normal, and the 20 backtests are independent of each other. How likely is it that the best of the 20 then shows an annualised Sharpe ratio of at least 2.0? Use \(\Phi(1) \approx ${tex(PHI(1))}\).</p>`),
      answer: I2_ANS,
      mistakes: [
        { value: I2_ONE, message: L('Das gilt für eine einzelne Einstellung. Gezeigt wird aber die beste von 20.', 'That holds for a single setting. But you are shown the best of 20.') },
        { value: 20 * I2_ONE, message: L('20 Wahrscheinlichkeiten zu addieren zählt Fälle mit mehreren Treffern mehrfach – es kommt sogar mehr als 1 heraus. Rechne über „keine“.', 'Adding 20 probabilities counts cases with several hits more than once – it even gives more than 1. Work via “none”.') },
        { value: I2_NO_SCALE, message: L('Die Sharpe-Ratio ist annualisiert, der Backtest dauert nur ein Viertel Jahr: t = 2 · √0,25 = 1, nicht 2.', 'The Sharpe ratio is annualised, the backtest lasts only a quarter of a year: t = 2 · √0.25 = 1, not 2.') },
        { value: 1 - I2_ANS, message: L('Das ist die Wahrscheinlichkeit, dass keine der 20 es schafft.', 'That is the probability that none of the 20 manages it.') }
      ],
      hints: [
        L('Welche Verteilung hat die gemessene Sharpe-Ratio einer Einstellung ohne Vorteil? Denke an den t-Wert.', 'What is the distribution of the measured Sharpe ratio of a setting without an edge? Think of the t-statistic.'),
        L('t = SR · √Jahre, und drei Monate sind ein Viertel Jahr.', 't = SR · √years, and three months are a quarter of a year.'),
        L('Mindestens eine von 20: über das Gegenereignis „keine“.', 'At least one of 20: via the complement “none”.')
      ],
      steps: [
        L('Ohne Vorteil ist t = SR · √Jahre ungefähr standardnormalverteilt.', 'Without an edge, t = SR · √years is roughly standard normal.'),
        L('Sharpe-Ratio 2 über ein Viertel Jahr heißt t = 2 · 0,5 = 1.', 'A Sharpe ratio of 2 over a quarter of a year means t = 2 · 0.5 = 1.'),
        L(`Eine Einstellung: 1 − Φ(1) ≈ ${num(I2_ONE, 4)}.`, `One setting: 1 − Φ(1) ≈ ${num(I2_ONE, 4)}.`),
        L(`Die beste von 20: 1 − ${num(I2_PHI, 4)}^20 ≈ ${num(I2_ANS, 3)}; der Backtest belegt also so gut wie nichts.`, `The best of 20: 1 − ${num(I2_PHI, 4)}^20 ≈ ${num(I2_ANS, 3)}; so the backtest proves next to nothing.`)
      ],
      solution: L(T`<p>Ohne Vorteil ist der t-Wert des mittleren Tagesgewinns ungefähr standardnormalverteilt, und \(t = \text{SR}\sqrt{\text{Jahre}}\). Eine Sharpe-Ratio von mindestens 2 über ein Viertel Jahr heißt \(t \ge 2 \cdot \sqrt{0{,}25} = 1\). Für eine einzelne Einstellung hat das die Wahrscheinlichkeit \(1 - \Phi(1) \approx ${tex(I2_ONE)}\).</p><p>Dass keine der 20 unabhängigen Einstellungen es schafft, hat die Wahrscheinlichkeit \(${tex(I2_PHI)}^{20} \approx ${tex(1 - I2_ANS, 4)}\). Also</p>\[P(\text{die beste zeigt} \ge 2) = 1 - ${tex(I2_PHI)}^{20} \approx ${tex(I2_ANS, 3)}.\]<p>Fast sicher würde die beste von 20 nutzlosen Einstellungen so gut aussehen. Der Backtest ist kein Beleg; überzeugen kann nur ein Test auf frischen Daten.</p>`,
        T`<p>Without an edge the t-statistic of the mean daily profit is roughly standard normal, and \(t = \text{SR}\sqrt{\text{years}}\). A Sharpe ratio of at least 2 over a quarter of a year means \(t \ge 2 \cdot \sqrt{0.25} = 1\). For a single setting this has probability \(1 - \Phi(1) \approx ${tex(I2_ONE)}\).</p><p>The probability that none of the 20 independent settings manages it is \(${tex(I2_PHI)}^{20} \approx ${tex(1 - I2_ANS, 4)}\). So</p>\[P(\text{the best shows} \ge 2) = 1 - ${tex(I2_PHI)}^{20} \approx ${tex(I2_ANS, 3)}.\]<p>The best of 20 useless settings would almost certainly look this good. The backtest is no evidence; only a test on fresh data can convince.</p>`),
      followUps: [
        {
          q: L(T`Wie lange müsste die Regel live mit Sharpe-Ratio 2 laufen, bis t die Bonferroni-Schwelle für 20 Tests erreicht, \(t \ge 2{,}81\)?`, T`How long would the rule have to run live with a Sharpe ratio of 2 until t reaches the Bonferroni threshold for 20 tests, \(t \ge 2.81\)?`),
          a: L(T`\(2\sqrt{\text{Jahre}} = 2{,}81\), also \((2{,}81/2)^2 \approx ${tex(I2_BONF_YEARS, 2)}\) Jahre. Auf frischen Daten ist die Regel aber eine einzelne: Dort reicht \(t \ge 1{,}645\), also \((1{,}645/2)^2 \approx ${tex(I2_FRESH_YEARS, 2)}\) Jahre, gut acht Monate.`,
            T`\(2\sqrt{\text{years}} = 2.81\), so \((2.81/2)^2 \approx ${tex(I2_BONF_YEARS, 2)}\) years. On fresh data, though, the rule is a single one: there \(t \ge 1.645\) is enough, so \((1.645/2)^2 \approx ${tex(I2_FRESH_YEARS, 2)}\) years, just over eight months.`)
        },
        {
          q: L('Welche Sharpe-Ratio zeigt die beste von 20 nutzlosen Einstellungen über drei Monate im Mittel?', 'What Sharpe ratio does the best of 20 useless settings show over three months on average?'),
          a: L(T`Das Maximum von 20 unabhängigen standardnormalverteilten Werten liegt im Mittel bei etwa \(${tex(I2_MAX20, 2)}\). Als t-Wert über ein Viertel Jahr entspricht das einer Sharpe-Ratio von etwa \(${tex(I2_MAX20, 2)}/0{,}5 \approx ${tex(I2_MAX20 * 2, 1)}\) – mehr als die gezeigten 2.`,
            T`The maximum of 20 independent standard normal values lies at about \(${tex(I2_MAX20, 2)}\) on average. As a t-statistic over a quarter of a year that corresponds to a Sharpe ratio of about \(${tex(I2_MAX20, 2)}/0.5 \approx ${tex(I2_MAX20 * 2, 1)}\) – more than the 2 shown.`)
        },
        {
          q: L('Die 20 Einstellungen sind benachbarte Parameter, ihre Backtests sind stark korreliert. Was ändert sich?', 'The 20 settings are neighbouring parameters, and their backtests are strongly correlated. What changes?'),
          a: L(`Dann sind es weniger unabhängige Versuche: Die Wahrscheinlichkeit liegt zwischen ${num(I2_ONE, 2)} und ${num(I2_ANS, 2)}, und Bonferroni wird zu streng. Die saubere Antwort bleibt ein Test auf frischen Daten, den man vorher festlegt.`,
            `Then there are fewer independent tries: the probability lies between ${num(I2_ONE, 2)} and ${num(I2_ANS, 2)}, and Bonferroni becomes too strict. The clean answer is still a test on fresh data, fixed in advance.`)
        }
      ]
    },
    {
      id: 'm4-i3',
      title: L('Roll, gröber abgetastet', 'Roll, sampled more coarsely'),
      difficulty: 3,
      tags: ['statistics', 'variance', 'market-making'],
      prompt: L(T`<p>Von einer wenig gehandelten Aktie siehst du nur die Handelspreise, keine Quotes. Über viele Trades haben aufeinanderfolgende Änderungen des Handelspreises die Varianz ${I3_VAR} Cent² und die Autokovarianz \(${I3_COV}\) Cent².</p><p>Nimm Rolls Modell an: Der Mittelkurs ist eine Irrfahrt, unabhängig von den Trades; jeder Trade findet unabhängig mit Wahrscheinlichkeit ½ am Bid oder am Ask statt; der Spread ist konstant. Du schaust nur noch auf jeden ${I3_K}. Trade. Welche Autokorrelation bei Lag 1 haben die Preisänderungen zwischen diesen Trades?</p>`,
        T`<p>For a thinly traded share you only see the trade prices, no quotes. Over many trades, consecutive changes of the trade price have variance ${I3_VAR} cents² and autocovariance \(${I3_COV}\) cent².</p><p>Assume Roll’s model: the mid-price is a random walk, independent of the trades; every trade happens independently at the bid or the ask with probability ½; the spread is constant. You now look only at every ${I3_K}th trade. What autocorrelation at lag 1 do the price changes between these trades have?</p>`),
      answer: I3_ANS,
      percentHint: false,
      mistakes: [
        { value: I3_COV / I3_VAR, message: L('Das ist die Autokorrelation von Trade zu Trade. Über 10 Trades wächst die Varianz.', 'That is the autocorrelation from trade to trade. Over 10 trades the variance grows.') },
        { value: I3_COV / (I3_K * I3_VAR), message: L('Der Bounce wächst nicht mit: Nur die Schritte des Mittelkurses addieren sich über die 10 Trades.', 'The bounce does not grow: only the steps of the mid-price add up over the 10 trades.') },
        { value: I3_COV / (I3_K * I3_SIG2), message: L('Der Bounce trägt weiterhin s²/2 = 2 zur Varianz bei: Anfangs- und Endpreis liegen am Bid oder am Ask.', 'The bounce still adds s²/2 = 2 to the variance: the first and the last price lie at the bid or the ask.') },
        { value: -0.5, message: L('−0,5 gilt nur ohne Bewegung des Mittelkurses.', '−0.5 holds only without any movement of the mid-price.') },
        { value: 0, message: L('Der Bounce verschwindet nicht: Zwei aufeinanderfolgende Zehner-Änderungen teilen sich einen Trade.', 'The bounce does not disappear: two consecutive ten-trade changes share a trade.') }
      ],
      hints: [
        L('Zerlege jede Änderung in den Schritt des Mittelkurses und den Sprung zwischen Bid und Ask. Was verraten Varianz und Kovarianz über beide?', 'Split every change into the step of the mid-price and the jump between bid and ask. What do the variance and the covariance tell you about each?'),
        L('Roll: s = 2√(−Cov); dann σ² = Var − s²/2 pro Trade.', 'Roll: s = 2√(−Cov); then σ² = Var − s²/2 per trade.'),
        L('Über 10 Trades addieren sich die Schritte des Mittelkurses, der Bounce aber nicht: Nur Anfangs- und Endpreis zählen.', 'Over 10 trades the steps of the mid-price add up, but the bounce does not: only the first and the last price count.')
      ],
      steps: [
        L('Roll: −(s/2)² = −1, also s = 2 Cent; der Bounce trägt s²/2 = 2 Cent² zur Varianz bei.', 'Roll: −(s/2)² = −1, so s = 2 cents; the bounce adds s²/2 = 2 cents² to the variance.'),
        L(`Mittelkurs: σ² = 5 − 2 = ${I3_SIG2} Cent² pro Trade.`, `Mid-price: σ² = 5 − 2 = ${I3_SIG2} cents² per trade.`),
        L(`Über 10 Trades: Varianz 10 · ${I3_SIG2} + 2 = ${I3_VAR_K}; zwei aufeinanderfolgende Änderungen teilen sich nur einen Trade, die Kovarianz bleibt −(s/2)² = −1.`, `Over 10 trades: variance 10 · ${I3_SIG2} + 2 = ${I3_VAR_K}; two consecutive changes share only one trade, so the covariance stays −(s/2)² = −1.`),
        L(`ρ = −1/${I3_VAR_K} ≈ ${num(I3_ANS, 4)}: Grobes Abtasten lässt den Bounce fast verschwinden.`, `ρ = −1/${I3_VAR_K} ≈ ${num(I3_ANS, 4)}: coarse sampling makes the bounce almost disappear.`)
      ],
      solution: L(T`<p>Schreibe den Handelspreis als \(p_t = m_t + \tfrac s2 q_t\), mit dem Mittelkurs \(m_t\) und \(q_t = \pm 1\). Von Trade zu Trade gilt \(\operatorname{Cov} = -(s/2)^2 = -1\), also \(s = 2\) Cent, und \(\operatorname{Var} = \sigma^2 + s^2/2 = 5\), also \(\sigma^2 = ${I3_SIG2}\) Cent² pro Trade.</p><p>Über ${I3_K} Trades ist die Änderung \(m_t - m_{t-10} + \tfrac s2 (q_t - q_{t-10})\), mit der Varianz \(10 \cdot ${I3_SIG2} + 2 = ${I3_VAR_K}\). Zwei aufeinanderfolgende Zehner-Änderungen teilen sich nur \(q_{t-10}\), einmal mit Plus und einmal mit Minus: Kovarianz \(-(s/2)^2 = -1\). Also</p>\[\rho(1) = \frac{-1}{${I3_VAR_K}} \approx ${tex(I3_ANS, 4)}.\]<p>Der Bounce bleibt pro Änderung gleich groß, während die echte Bewegung mit der Zeit wächst. Deshalb tastet man für Volatilität und Autokorrelation gröber ab.</p>`,
        T`<p>Write the trade price as \(p_t = m_t + \tfrac s2 q_t\), with the mid-price \(m_t\) and \(q_t = \pm 1\). From trade to trade \(\operatorname{Cov} = -(s/2)^2 = -1\), so \(s = 2\) cents, and \(\operatorname{Var} = \sigma^2 + s^2/2 = 5\), so \(\sigma^2 = ${I3_SIG2}\) cents² per trade.</p><p>Over ${I3_K} trades the change is \(m_t - m_{t-10} + \tfrac s2 (q_t - q_{t-10})\), with variance \(10 \cdot ${I3_SIG2} + 2 = ${I3_VAR_K}\). Two consecutive ten-trade changes share only \(q_{t-10}\), once with a plus and once with a minus: covariance \(-(s/2)^2 = -1\). So</p>\[\rho(1) = \frac{-1}{${I3_VAR_K}} \approx ${tex(I3_ANS, 4)}.\]<p>The bounce stays the same size per change, while the true move grows with time. That is why volatility and autocorrelation are measured on a coarser grid.</p>`),
      followUps: [
        {
          q: L('Ein Tag hat 400 Trades. Welche realisierte Varianz misst du von Trade zu Trade, und welche liefert der Mittelkurs allein?', 'A day has 400 trades. What realised variance do you measure from trade to trade, and what does the mid-price alone give?'),
          a: L(T`\(400 \cdot 5 = ${I3_DAY_TRADE}\) Cent² gegen \(400 \cdot ${I3_SIG2} = ${I3_DAY_MID}\) Cent²: Die realisierte Varianz ist um zwei Drittel zu hoch, die Volatilität um den Faktor \(\sqrt{${I3_DAY_TRADE}/${I3_DAY_MID}} \approx ${tex(Math.sqrt(I3_DAY_TRADE / I3_DAY_MID), 2)}\).`,
            T`\(400 \cdot 5 = ${I3_DAY_TRADE}\) cents² against \(400 \cdot ${I3_SIG2} = ${I3_DAY_MID}\) cents²: the realised variance is two thirds too high, the volatility by a factor of \(\sqrt{${I3_DAY_TRADE}/${I3_DAY_MID}} \approx ${tex(Math.sqrt(I3_DAY_TRADE / I3_DAY_MID), 2)}\).`)
        },
        {
          q: L('Was, wenn die gemessene Autokovarianz positiv wäre?', 'What if the measured autocovariance were positive?'),
          a: L('Dann liefert Rolls Formel keine Zahl: Die Wurzel aus einer negativen Zahl gibt es nicht. Im Modell ist die wahre Autokovarianz −(s/2)² immer negativ; positiv kann nur ihre Schätzung aus den Daten sein. Dafür gibt es zwei mögliche Gründe: Zufall in der Stichprobe – bei kleinem Spread oder wenigen Trades rutscht die Schätzung leicht über 0 – oder ein Modell, das nicht passt, etwa weil Käufe auf Käufe folgen oder der Mittelkurs Trends hat. Gegen das Modell spricht eine positive Schätzung erst, wenn die Stichprobenunsicherheit berücksichtigt ist – etwa wenn sie mit wachsender Stichprobe deutlich positiv bleibt, gemessen an ihrem Standardfehler.',
            'Then Roll’s formula gives no number: there is no square root of a negative number. In the model, though, the true autocovariance −(s/2)² is always negative; only its estimate from the data can be positive. There are two possible reasons: sampling noise – with a small spread or few trades the estimate easily slips above 0 – or a model that does not fit, for instance because buys follow buys or the mid-price trends. A positive estimate counts against the model only once sampling uncertainty is accounted for – for instance if it stays clearly positive relative to its standard error as the sample grows.')
        },
        {
          q: L('Auf wie viele Trades musst du mindestens abtasten, damit |ρ| unter 0,01 fällt?', 'On how many trades must you sample at least for |ρ| to fall below 0.01?'),
          a: L(T`\(1/(3k + 2) \lt 0{,}01\) verlangt \(3k + 2 \gt 100\), also \(k \ge ${I3_SPACING}\) Trades.`, T`\(1/(3k + 2) \lt 0.01\) requires \(3k + 2 \gt 100\), so \(k \ge ${I3_SPACING}\) trades.`)
        }
      ]
    }
  ]);
})(window.SL = window.SL || {});
