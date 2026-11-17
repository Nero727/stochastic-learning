/* Statistik und Märkte, Level 3: Regression. Five card lessons, the level's practice tasks, its market-making link and three interview problems. */
(function (SL) {
  'use strict';

  const T = String.raw;
  const L = SL.L;
  const S = SL.stats;
  const { h, clear } = SL.ui;
  const { tex, num, pct, fixed } = SL.fmt;
  const AREA = 'maerkte';

  // Counts are exact integers.
  const COUNT = { abs: 0.01, rel: 0 };
  // The 95 % quantile used since Wahrscheinlichkeit 8.
  const Z95 = 1.96;
  const round6 = (x) => Math.round(x * 1e6) / 1e6;
  const sum = (xs) => xs.reduce((a, x) => a + x, 0);
  const sq = (x) => x * x;
  const mean = (xs) => sum(xs) / xs.length;

  // Diagnosed mistakes that lie within 2 % of the answer or repeat an earlier one are dropped,
  // so that an answer rounded to three significant digits is still accepted.
  function distinct(answer, mistakes) {
    return mistakes.filter((m, i) => m && Number.isFinite(m.value) && Math.abs(m.value - answer) > 0.02 * Math.abs(answer) + 1e-12
      && mistakes.findIndex((o) => o && Math.abs(o.value - m.value) < 1e-12) === i);
  }

  // Whole numbers: German writes four digits without a separator (2000), English groups them (2,000).
  const int = (x) => (SL.lang !== 'en' && Math.abs(x) < 10000 ? String(x) : num(x, 0));
  // A negative factor inside a TeX product gets brackets.
  const texP = (v, d) => (v < 0 ? '(' + tex(v, d) + ')' : tex(v, d));
  // The line a + b·x in TeX, without "0 +".
  const lineTex = (a, b) => (a === 0 ? '' : tex(a) + (b < 0 ? ' - ' : ' + ')) + (a === 0 && b < 0 ? '-' : '') + tex(Math.abs(b)) + '\\,x';
  // A list of numbers inside TeX.
  const texList = (xs) => xs.map((v) => tex(v)).join(', ');
  // Two points of the line a + b·x at the ends of a chart.
  const linePts = (a, b, x0, x1) => [[x0, a + b * x0], [x1, a + b * x1]];

  /*
   * Least squares for lists xs and ys: means, the sums Σ(x − x̄)², Σ(x − x̄)(y − ȳ), Σ(y − ȳ)², slope and intercept,
   * the sum of squared residuals, R² and the standard error of the slope s_e/√Σ(x − x̄)² with s_e² = Σe²/(n − 2).
   */
  function fit(xs, ys) {
    const n = xs.length;
    const xbar = sum(xs) / n;
    const ybar = sum(ys) / n;
    let sxx = 0;
    let sxy = 0;
    let syy = 0;
    for (let i = 0; i < n; i += 1) {
      sxx += sq(xs[i] - xbar);
      sxy += (xs[i] - xbar) * (ys[i] - ybar);
      syy += sq(ys[i] - ybar);
    }
    const beta = sxy / sxx;
    const ssr = Math.max(0, syy - beta * sxy);
    return { n, xbar, ybar, sxx, sxy, syy, beta, alpha: ybar - beta * xbar, ssr, r2: syy > 0 ? 1 - ssr / syy : 0, se: n > 2 ? Math.sqrt(ssr / (n - 2) / sxx) : NaN };
  }

  // n standardised values (mean 0, sample standard deviation exactly 1) from a fixed seed.
  function design(n, seed) {
    const rng = SL.random.createRng(seed);
    const z = Array.from({ length: n }, () => rng.normal());
    const m = mean(z);
    const sd = Math.sqrt(sum(z.map((v) => sq(v - m))) / (n - 1));
    return z.map((v) => (v - m) / sd);
  }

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

  // A compact table: head = column headers, rows = [row header, values …], all HTML strings.
  function valueTable(head, rows) {
    const pad = ' style="padding-left:8px;padding-right:8px"';
    const cell = (tag, c) => '<' + tag + pad + '>' + c + '</' + tag + '>';
    return '<div class="table-scroll"><table class="two-way" style="font-size:0.9rem"><thead><tr>' + head.map((c) => cell('th', c)).join('') +
      '</tr></thead><tbody>' + rows.map((r) => '<tr>' + cell('th', r[0]) + r.slice(1).map((c) => cell('td', c)).join('') + '</tr>').join('') +
      '</tbody></table></div>';
  }
  const showHtml = (html) => (el) => el.appendChild(h('div', { html }));
  // Minutes as table columns: the row of x values and the row of y values.
  const minuteTable = (xs, ys) => valueTable([L('Minute', 'minute')].concat(xs.map((_, i) => String(i + 1))),
    [[L(T`\(x\) (Lots)`, T`\(x\) (lots)`)].concat(xs.map((v) => num(v))), [L(T`\(y\) (Ticks)`, T`\(y\) (ticks)`)].concat(ys.map((v) => num(v)))]);

  const X_AXIS = L('Ungleichgewicht x (Lots)', 'imbalance x (lots)');
  const Y_AXIS = L('Kursänderung y (Ticks)', 'price change y (ticks)');
  const TICKS = L('Ticks', 'ticks');
  // "1 tick", but "2 ticks".
  const tickWord = (v) => (v === 1 ? L('Tick', 'tick') : TICKS);
  const LOTS = L('Lots', 'lots');
  const PER_LOT = L('Ticks pro Lot', 'ticks per lot');
  const MINUTES = L('Minuten', 'minutes');

  // =====================================================================
  // Lesson 1: A line through points
  // =====================================================================

  // Eight minutes: order-flow imbalance x (lots bought minus lots sold) and the change of the mid-price in the next minute y (ticks).
  const D1X = [-5, -3, -2, -1, 1, 2, 4, 6];
  const D1Y = [-3, -1, -2, 1, 0, 2, 3, 3];
  const F1 = fit(D1X, D1Y);
  const ssr1 = (a, b) => sum(D1X.map((x, i) => sq(D1Y[i] - a - b * x)));
  // Target of the line-fitting widget: at most 5 % above the smallest sum, rounded up to one decimal.
  const F1_GOAL = Math.ceil(F1.ssr * 1.05 * 10) / 10;
  const D1_XR = [-6.5, 7.5];
  const D1_YR = [-4.5, 5.5];
  // Three candidate lines for the opening question.
  const L1_LINES = [
    { key: 'A', a: 0.4, b: 0, cls: 'c-muted' },
    { key: 'B', a: 0.2, b: 0.55, cls: 'c-theory' },
    { key: 'C', a: -0.5, b: 1.2, cls: 'c-alt2' }
  ];
  // A small example: the line ŷ = 1 + 0.5·x and three minutes.
  const RP_A = 1;
  const RP_B = 0.5;
  const RP = [[4, 4], [-2, -3], [2, 4]];
  const RP_HAT = RP.map(([x]) => round6(RP_A + RP_B * x));
  const RP_E = RP.map(([, y], i) => round6(y - RP_HAT[i]));
  const RP_SSR = round6(sum(RP_E.map(sq)));
  const RP_ABS = round6(sum(RP_E.map(Math.abs)));
  const RP_GIVEN = L(T`Die Gerade \(\hat y = 1 + 0{,}5\,x\) sagt die Kursänderung y (Ticks) aus dem Ungleichgewicht x (Lots) voraus; das Residuum eines Punkts ist \(e = y - \hat y\).`,
    T`The line \(\hat y = 1 + 0.5\,x\) predicts the price change y (ticks) from the imbalance x (lots); the residual of a dot is \(e = y - \hat y\).`);
  const signed = (v) => (v > 0 ? '+' : '') + tex(v);
  // A line through the origin for the minutes (1, 1), (2, 0), (3, 2): S(b) = Σy² − 2b·Σxy + b²·Σx².
  const OR = [[1, 1], [2, 0], [3, 2]];
  const OR_XX = sum(OR.map(([x]) => x * x));
  const OR_XY = sum(OR.map(([x, y]) => x * y));
  const OR_YY = sum(OR.map(([, y]) => y * y));
  const OR_B = round6(OR_XY / OR_XX);
  // Market making: the line ŷ = 0.5·x after a minute with +6 lots.
  const MM1_B = 0.5;
  const MM1_X = 6;
  const MM1_F = round6(MM1_B * MM1_X);
  // Transfer: the line ŷ = 1 + x for (0, 2), (1, 0), (2, 4); the best line through the origin for (1, 2), (2, 2).
  const TR1 = [[0, 2], [1, 0], [2, 4]];
  const TR1_HAT = TR1.map(([x]) => 1 + x);
  const TR1_E = TR1.map(([, y], i) => y - TR1_HAT[i]);
  const TR1_SSR = sum(TR1_E.map(sq));
  const TR1_ABS = sum(TR1_E.map(Math.abs));
  const TR2 = [[1, 2], [2, 2]];
  const TR2_XY = sum(TR2.map(([x, y]) => x * y));
  const TR2_XX = sum(TR2.map(([x]) => x * x));
  const TR2_YY = sum(TR2.map(([, y]) => y * y));
  const TR2_B = round6(TR2_XY / TR2_XX);

  function d1Chart(box) {
    return SL.Chart(box, { x: D1_XR, y: D1_YR, height: 230, xLabel: X_AXIS, yLabel: Y_AXIS, xTicks: [-6, -4, -2, 0, 2, 4, 6], yTicks: [-4, -2, 0, 2, 4] });
  }
  const d1Dots = (c) => c.dots(D1X.map((x, i) => [x, D1Y[i]]), { cls: 'c-emp', r: 4.5 });

  // The eight minutes with the lines A, B and C.
  function candidateLines(el) {
    const c = d1Chart(chartBox(el));
    L1_LINES.forEach((ln) => {
      c.line(linePts(ln.a, ln.b, D1_XR[0], D1_XR[1]), { cls: ln.cls });
      // The label sits where the line leaves the plot on the right or at the top.
      const xr = ln.b > 0 ? Math.min(7.1, (5.1 - ln.a) / ln.b) : 7.1;
      c.text(xr - 0.25, ln.a + ln.b * xr + 0.55, ln.key, { anchor: 'end' });
    });
    d1Dots(c);
    el.appendChild(SL.ui.legend(L1_LINES.map((ln) => ({ cls: ln.cls, label: L('Gerade ', 'line ') + ln.key }))));
  }

  // The line ŷ = 1 + 0.5·x with the dots listed in `show` and their residuals.
  function residualPicture(el, show) {
    const c = SL.Chart(chartBox(el), { x: [-4, 6], y: [-4, 5], height: 210, xLabel: X_AXIS, yLabel: Y_AXIS, xTicks: [-4, -2, 0, 2, 4, 6], yTicks: [-4, -2, 0, 2, 4] });
    c.line(linePts(RP_A, RP_B, -4, 6), { cls: 'c-alt2' });
    show.forEach((i) => c.line([[RP[i][0], RP[i][1]], [RP[i][0], RP_HAT[i]]], { cls: 'c-bad' }));
    c.dots(show.map((i) => RP[i]), { cls: 'c-emp', r: 5 });
    el.appendChild(SL.ui.legend([{ cls: 'c-alt2', label: L('Gerade ŷ = 1 + 0,5·x', 'line ŷ = 1 + 0.5·x') }, { cls: 'c-bad', label: L('Residuum', 'residual') }]));
  }

  // Sliders for intercept and slope; residuals as red strokes; "Step downhill" moves halfway to the best line.
  function lineFitter(el, api) {
    let a = 0;
    let b = 0;
    let best = Infinity;
    let finished = false;
    const r1 = (v) => Math.round(v * 10) / 10;
    const r2 = (v) => Math.round(v * 20) / 20;
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const goal = h('p', { class: 'sim-goal' });
    const sa = SL.ui.slider({ label: L('Achsenabschnitt a (Ticks)', 'intercept a (ticks)'), min: -2, max: 2, step: 0.1, value: a, format: (v) => num(v, 1), onInput: (v) => { a = r1(v); draw(); } });
    const sb = SL.ui.slider({ label: L('Steigung b (Ticks pro Lot)', 'slope b (ticks per lot)'), min: -0.5, max: 1.5, step: 0.05, value: b, format: (v) => num(v, 2), onInput: (v) => { b = r2(v); draw(); } });
    const step = () => {
      let na = r1(a + (F1.alpha - a) / 2);
      let nb = r2(b + (F1.beta - b) / 2);
      if (Math.abs(na - a) < 0.1 - 1e-9) na = r1(F1.alpha);
      if (Math.abs(nb - b) < 0.05 - 1e-9) nb = r2(F1.beta);
      a = na;
      b = nb;
      sa.set(a);
      sb.set(b);
      draw();
    };
    el.append(sa.el, sb.el, simButtons([[L('Schritt bergab', 'Step downhill'), step, true]]), box,
      SL.ui.legend([{ cls: 'c-alt2', label: L('Gerade ŷ = a + b·x', 'line ŷ = a + b·x') }, { cls: 'c-bad', label: L('Residuen', 'residuals') }]), stats, goal);

    function draw() {
      clear(box);
      const c = d1Chart(box);
      c.line(linePts(a, b, D1_XR[0], D1_XR[1]), { cls: 'c-alt2' });
      D1X.forEach((x, i) => c.line([[x, D1Y[i]], [x, a + b * x]], { cls: 'c-bad' }));
      d1Dots(c);
      const s = ssr1(a, b);
      best = Math.min(best, s);
      stats.textContent = 'a = ' + num(a, 1) + '; b = ' + num(b, 2) + '; ' + L('Summe der quadrierten Residuen: ', 'sum of squared residuals: ') + num(s, 2) +
        '; ' + L('kleinste bisher: ', 'smallest so far: ') + num(best, 2);
      if (best <= F1_GOAL + 1e-9) {
        goal.textContent = L('Ziel erreicht: Viel kleiner wird die Summe nicht mehr.', 'Goal reached: the sum hardly gets any smaller.');
        if (!finished) {
          finished = true;
          api.done();
        }
      } else {
        goal.textContent = L('Ziel: Summe höchstens ' + num(F1_GOAL, 1) + '.', 'Goal: a sum of at most ' + num(F1_GOAL, 1) + '.');
      }
    }
    draw();
  }

  SL.registerCardLesson({
    id: 'm3-gerade',
    area: AREA,
    level: 3,
    order: 1,
    title: L('Eine Gerade durch Punkte', 'A line through points'),
    minutes: 11,
    cards: [
      {
        type: 'predict',
        body: L('<p>Jede Minute zählst du, wie viele Lots mehr gekauft als verkauft wurden: das <strong>Orderflow-Ungleichgewicht</strong> x. Dann misst du, um wie viele Ticks sich der Mittelkurs in der <em>nächsten</em> Minute ändert: y. Jeder Punkt ist eine Minute. Welche Gerade beschreibt die Wolke am besten?</p>',
          '<p>Every minute you count how many more lots were bought than sold: the <strong>order-flow imbalance</strong> x. Then you measure by how many ticks the mid-price changes in the <em>next</em> minute: y. Each dot is one minute. Which line describes the cloud best?</p>'),
        widget: candidateLines,
        options: [
          { value: 'A', label: L('Gerade A', 'Line A'), why: L('A sagt für jede Minute dasselbe voraus und übersieht, dass die Wolke nach rechts ansteigt.', 'A predicts the same for every minute and misses that the cloud rises to the right.') },
          { value: 'B', label: L('Gerade B', 'Line B'), why: L('So sehen es die meisten: B läuft mitten durch die Wolke. Aber was heißt „am besten“ genau?', 'That is what most people see: B runs through the middle of the cloud. But what exactly does “best” mean?') },
          { value: 'C', label: L('Gerade C', 'Line C'), why: L('C ist zu steil: Rechts liegen die Punkte unter ihr, links über ihr.', 'C is too steep: on the right the dots lie below it, on the left above it.') }
        ],
        explain: L('<p>Gleich misst du, wie weit die Punkte von einer Geraden entfernt liegen. Dann lässt sich „am besten“ ausrechnen statt nur ansehen.</p>',
          '<p>Next you will measure how far the dots lie from a line. Then “best” can be calculated instead of just eyeballed.</p>')
      },
      {
        type: 'number',
        body: L(T`<p>Ein kleineres Beispiel: Die Gerade sagt für eine Minute mit \(x = ${RP[0][0]}\) Lots die Kursänderung \(\hat y = 1 + 0{,}5 \cdot ${RP[0][0]} = ${tex(RP_HAT[0])}\) Ticks voraus (\(\hat y\): „y Dach“, die Vorhersage). Tatsächlich änderte sich der Kurs um ${RP[0][1]} Ticks. Um wie viele Ticks liegt der Punkt über der Geraden?</p>`,
          T`<p>A smaller example: for a minute with \(x = ${RP[0][0]}\) lots the line predicts the price change \(\hat y = 1 + 0.5 \cdot ${RP[0][0]} = ${tex(RP_HAT[0])}\) ticks (\(\hat y\): “y hat”, the prediction). In fact the price changed by ${RP[0][1]} ticks. By how many ticks does the dot lie above the line?</p>`),
        widget: (el) => residualPicture(el, [0]),
        answer: RP_E[0],
        unit: TICKS,
        percentHint: false,
        mistakes: [{ value: RP_HAT[0], message: L('Das ist die Vorhersage der Geraden. Gefragt ist der Abstand des Punkts zu ihr.', 'That is the line’s prediction. The question asks for the distance of the dot from it.') }],
        explain: L(T`<p>\(${RP[0][1]} - ${tex(RP_HAT[0])} = ${tex(RP_E[0])}\) Tick. Dieser senkrechte Abstand heißt <strong>Residuum</strong>: \[e = y - \hat y.\] Positiv heißt: Der Punkt liegt über der Geraden.</p>`,
          T`<p>\(${RP[0][1]} - ${tex(RP_HAT[0])} = ${tex(RP_E[0])}\) tick. This vertical distance is called the <strong>residual</strong>: \[e = y - \hat y.\] Positive means: the dot lies above the line.</p>`)
      },
      {
        type: 'number',
        given: RP_GIVEN,
        body: L(T`<p>Der zweite Punkt: \(x = ${tex(RP[1][0])}\) Lots, \(y = ${tex(RP[1][1])}\) Ticks. Wie groß ist sein Residuum \(e\)?</p>`,
          T`<p>The second dot: \(x = ${tex(RP[1][0])}\) lots, \(y = ${tex(RP[1][1])}\) ticks. What is its residual \(e\)?</p>`),
        widget: (el) => residualPicture(el, [0, 1]),
        answer: RP_E[1],
        unit: TICKS,
        percentHint: false,
        mistakes: [
          { value: -RP_E[1], message: L('Achte auf das Vorzeichen: e = y − ŷ ist negativ, wenn der Punkt unter der Geraden liegt.', 'Watch the sign: e = y − ŷ is negative when the dot lies below the line.') },
          { value: RP_HAT[1], message: L('Das ist die Vorhersage ŷ an dieser Stelle. Zieh sie noch von y ab.', 'That is the prediction ŷ at this point. Now subtract it from y.') }
        ],
        scaffold: {
          body: L(T`<p>Was sagt die Gerade für \(x = ${tex(RP[1][0])}\) voraus?</p>`, T`<p>What does the line predict for \(x = ${tex(RP[1][0])}\)?</p>`),
          options: [
            { value: 0, label: '0' },
            { value: -2, label: '−2', why: L('Das ist x selbst. Setze es in 1 + 0,5·x ein.', 'That is x itself. Put it into 1 + 0.5·x.') },
            { value: 2, label: '2', why: L('0,5 · (−2) ist −1, nicht +1.', '0.5 · (−2) is −1, not +1.') }
          ],
          answer: 0,
          explain: L(T`\(1 + 0{,}5 \cdot (-2) = 0\).`, T`\(1 + 0.5 \cdot (-2) = 0\).`)
        },
        explain: L(T`<p>\(\hat y = 1 + 0{,}5 \cdot (-2) = ${tex(RP_HAT[1])}\), also \(e = ${tex(RP[1][1])} - ${tex(RP_HAT[1])} = ${tex(RP_E[1])}\). Negativ: Der Punkt liegt 3 Ticks unter der Geraden.</p>`,
          T`<p>\(\hat y = 1 + 0.5 \cdot (-2) = ${tex(RP_HAT[1])}\), so \(e = ${tex(RP[1][1])} - ${tex(RP_HAT[1])} = ${tex(RP_E[1])}\). Negative: the dot lies 3 ticks below the line.</p>`)
      },
      {
        type: 'choice',
        given: RP_GIVEN,
        body: L(T`<p>Mit dem dritten Punkt \((${RP[2][0]}, ${RP[2][1]})\) sind die drei Residuen \(${RP_E.map(signed).join(';\ ')}\). Zusammen ergeben sie 0. Ist die Gerade damit perfekt?</p>`,
          T`<p>With the third dot \((${RP[2][0]}, ${RP[2][1]})\) the three residuals are \(${RP_E.map(signed).join(',\ ')}\). Together they add up to 0. Does that make the line perfect?</p>`),
        widget: (el) => residualPicture(el, [0, 1, 2]),
        options: [
          { value: 'cancel', label: L('Nein: Positive und negative Residuen heben sich auf, die Summe misst die Abstände nicht', 'No: positive and negative residuals cancel, so the sum does not measure the distances') },
          { value: 'yes', label: L('Ja: Im Mittel liegt die Gerade genau richtig', 'Yes: on average the line is exactly right'), why: L('Im Mittel schon – aber ein Punkt liegt 3 Ticks daneben. Plus und Minus heben sich nur auf.', 'On average, yes – but one dot is 3 ticks off. Plus and minus merely cancel.') },
          { value: 'zero', label: L('Ja: 0 ist die kleinstmögliche Summe', 'Yes: 0 is the smallest possible sum'), why: L('Eine Summe von Residuen kann auch negativ werden. Sie sagt nichts darüber, wie groß die Abweichungen sind.', 'A sum of residuals can also be negative. It says nothing about how large the deviations are.') }
        ],
        answer: 'cancel',
        explain: L(T`<p>Darum quadriert man die Residuen: \(e^2\) ist nie negativ, und große Abweichungen zählen stark. Das Maß für die Güte einer Geraden ist die <strong>Summe der quadrierten Residuen</strong> \(\sum e_i^2\) – je kleiner, desto besser.</p>`,
          T`<p>That is why the residuals are squared: \(e^2\) is never negative, and large deviations count heavily. The measure of how well a line fits is the <strong>sum of squared residuals</strong> \(\sum e_i^2\) – the smaller, the better.</p>`)
      },
      {
        type: 'number',
        given: L(T`Die Gerade \(\hat y = 1 + 0{,}5\,x\) hat für drei Minuten die Residuen \(${RP_E.map(signed).join(';\ ')}\) Ticks.`,
          T`The line \(\hat y = 1 + 0.5\,x\) has the residuals \(${RP_E.map(signed).join(',\ ')}\) ticks for three minutes.`),
        body: L(T`<p>Wie groß ist die Summe der quadrierten Residuen \(\sum e_i^2\)?</p>`, T`<p>What is the sum of squared residuals \(\sum e_i^2\)?</p>`),
        answer: RP_SSR,
        percentHint: false,
        mistakes: [
          { value: 0, message: L('Das ist die Summe der Residuen selbst. Quadriere jedes zuerst.', 'That is the sum of the residuals themselves. Square each one first.') },
          { value: RP_ABS, message: L('Das ist die Summe der Beträge. Gefragt sind die Quadrate.', 'That is the sum of the absolute values. The question asks for the squares.') }
        ],
        scaffold: {
          body: L(T`<p>Wie groß ist \((-3)^2\)?</p>`, T`<p>What is \((-3)^2\)?</p>`),
          options: [
            { value: 9, label: '9' },
            { value: -9, label: '−9', why: L('Minus mal minus ergibt plus.', 'Minus times minus gives plus.') },
            { value: 6, label: '6', why: L('Quadrieren heißt mit sich selbst malnehmen, nicht verdoppeln.', 'Squaring means multiplying by itself, not doubling.') }
          ],
          answer: 9,
          explain: L(T`\((-3) \cdot (-3) = 9\).`, T`\((-3) \cdot (-3) = 9\).`)
        },
        explain: L(T`<p>\(${RP_E.map((e) => texP(e) + '^2').join(' + ')} = ${tex(RP_SSR)}\). Eine bessere Gerade hätte eine kleinere Summe.</p>`,
          T`<p>\(${RP_E.map((e) => texP(e) + '^2').join(' + ')} = ${tex(RP_SSR)}\). A better line would have a smaller sum.</p>`)
      },
      {
        type: 'sim',
        body: L(`<p>Zurück zu den acht Minuten vom Anfang. Verschiebe die Gerade ŷ = a + b·x mit a und kippe sie mit b; die roten Striche sind die Residuen. Bring die Summe ihrer Quadrate auf höchstens ${num(F1_GOAL, 1)}. „Schritt bergab“ hilft: Jeder Klick geht ein Stück in Richtung kleinerer Summe.</p>`,
          `<p>Back to the eight minutes from the start. Shift the line ŷ = a + b·x with a and tilt it with b; the red strokes are the residuals. Get the sum of their squares down to at most ${num(F1_GOAL, 1)}. “Step downhill” helps: each click moves a little towards a smaller sum.</p>`),
        widget: lineFitter,
        explain: L('<p>Probiere ruhig weiter: Kippe die Gerade über die beste Lage hinaus und beobachte die Summe.</p>',
          '<p>Feel free to keep experimenting: tilt the line past the best position and watch the sum.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L('Acht Minuten (Ungleichgewicht x in Lots, Kursänderung der nächsten Minute y in Ticks); die Gerade ŷ = a + b·x wurde mit zwei Reglern verschoben und gekippt, die Anzeige zeigte die Summe der quadrierten Residuen.',
          'Eight minutes (imbalance x in lots, price change in the next minute y in ticks); the line ŷ = a + b·x was shifted and tilted with two sliders, and the readout showed the sum of squared residuals.'),
        body: L('<p>Was geschah mit der Summe, als du die Gerade über die beste Steigung hinaus noch steiler gemacht hast?</p>',
          '<p>What happened to the sum when you made the line even steeper than the best slope?</p>'),
        options: [
          { value: 'up', label: L('Sie wurde wieder größer', 'It grew again') },
          { value: 'down', label: L('Sie wurde immer kleiner', 'It kept getting smaller'), why: L('Dann gäbe es keine beste Gerade. Ist die Gerade zu steil, liegen rechts die Punkte unter und links über ihr – die Residuen wachsen.', 'Then there would be no best line. When the line is too steep, the dots on the right lie below it and those on the left above it – the residuals grow.') },
          { value: 'same', label: L('Sie blieb gleich', 'It stayed the same'), why: L('Die Anzeige änderte sich mit jedem Schritt des Reglers. Sieh dir die Simulation noch einmal an.', 'The readout changed with every step of the slider. Have another look at the simulation.') }
        ],
        answer: 'up',
        explain: L(T`<p>Die Summe der Quadrate bildet ein Tal: Links und rechts vom Tiefpunkt steigt sie an. Am Tiefpunkt liegt die <strong>Kleinste-Quadrate-Gerade</strong>, hier mit Achsenabschnitt \(\approx ${tex(F1.alpha, 2)}\), Steigung \(\approx ${tex(F1.beta, 2)}\) und Summe \(${tex(F1.ssr, 2)}\). Wie in Werkzeuge 4 findet man einen Tiefpunkt dort, wo die Ableitung 0 ist.</p>`,
          T`<p>The sum of squares forms a valley: it rises on both sides of the lowest point. At the lowest point sits the <strong>least-squares line</strong>, here with intercept \(\approx ${tex(F1.alpha, 2)}\), slope \(\approx ${tex(F1.beta, 2)}\) and sum \(${tex(F1.ssr, 2)}\). As in Toolkit 4, a lowest point is found where the derivative is 0.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Ein einfacher Fall: eine Gerade durch den Nullpunkt, \(\hat y = b \cdot x\) (ohne Ungleichgewicht keine Kursänderung). Für die drei Minuten \(${OR.map(([x, y]) => '(' + x + ', ' + y + ')').join(',\ ')}\) ist die Summe der Quadrate \[S(b) = ${OR_XX}\,b^2 - ${2 * OR_XY}\,b + ${OR_YY}.\] Für welches \(b\) ist sie am kleinsten?</p>`,
          T`<p>A simple case: a line through the origin, \(\hat y = b \cdot x\) (no imbalance, no price change). For the three minutes \(${OR.map(([x, y]) => '(' + x + ', ' + y + ')').join(',\ ')}\) the sum of squares is \[S(b) = ${OR_XX}\,b^2 - ${2 * OR_XY}\,b + ${OR_YY}.\] For which \(b\) is it smallest?</p>`),
        answer: OR_B,
        unit: PER_LOT,
        percentHint: false,
        mistakes: [
          { value: 1, message: L(T`Die Ableitung von \(${OR_XX}b^2\) ist \(${2 * OR_XX}b\), nicht \(${OR_XX}b\).`, T`The derivative of \(${OR_XX}b^2\) is \(${2 * OR_XX}b\), not \(${OR_XX}b\).`) },
          { value: 2, message: L(T`Umgekehrt: Aus \(${2 * OR_XX}b - ${2 * OR_XY} = 0\) folgt \(b = ${2 * OR_XY}/${2 * OR_XX}\).`, T`The other way round: \(${2 * OR_XX}b - ${2 * OR_XY} = 0\) gives \(b = ${2 * OR_XY}/${2 * OR_XX}\).`) }
        ],
        scaffold: {
          body: L(T`<p>Wie lautet die Ableitung \(S'(b)\)?</p>`, T`<p>What is the derivative \(S'(b)\)?</p>`),
          options: [
            { value: 'right', label: T`\(${2 * OR_XX}\,b - ${2 * OR_XY}\)` },
            { value: 'half', label: T`\(${OR_XX}\,b - ${2 * OR_XY}\)`, why: L(T`Potenzregel: \((b^2)' = 2b\), also \((${OR_XX}b^2)' = ${2 * OR_XX}b\).`, T`Power rule: \((b^2)' = 2b\), so \((${OR_XX}b^2)' = ${2 * OR_XX}b\).`) },
            { value: 'const', label: T`\(${2 * OR_XX}\,b + ${OR_YY}\)`, why: L('Die Konstante fällt beim Ableiten weg, und der lineare Term bleibt als Zahl stehen.', 'The constant drops out when differentiating, and the linear term leaves a number behind.') }
          ],
          answer: 'right',
          explain: L(T`Werkzeuge 4: \((${OR_XX}b^2)' = ${2 * OR_XX}b\), \((-${2 * OR_XY}b)' = -${2 * OR_XY}\), \((${OR_YY})' = 0\).`, T`Toolkit 4: \((${OR_XX}b^2)' = ${2 * OR_XX}b\), \((-${2 * OR_XY}b)' = -${2 * OR_XY}\), \((${OR_YY})' = 0\).`)
        },
        explain: L(T`<p>\(S'(b) = ${2 * OR_XX}b - ${2 * OR_XY} = 0 \Rightarrow b = ${tex(OR_B)}\) Ticks pro Lot. \(S(b)\) entsteht durch Ausmultiplizieren von \(\sum (y_i - b x_i)^2 = \sum y_i^2 - 2b \sum x_i y_i + b^2 \sum x_i^2\) mit \(\sum x_i^2 = ${OR_XX}\), \(\sum x_i y_i = ${OR_XY}\), \(\sum y_i^2 = ${OR_YY}\). Allgemein liefert \(S'(b) = 0\): \[b = \frac{\sum x_i y_i}{\sum x_i^2}.\]</p>`,
          T`<p>\(S'(b) = ${2 * OR_XX}b - ${2 * OR_XY} = 0 \Rightarrow b = ${tex(OR_B)}\) ticks per lot. \(S(b)\) comes from multiplying out \(\sum (y_i - b x_i)^2 = \sum y_i^2 - 2b \sum x_i y_i + b^2 \sum x_i^2\) with \(\sum x_i^2 = ${OR_XX}\), \(\sum x_i y_i = ${OR_XY}\), \(\sum y_i^2 = ${OR_YY}\). In general \(S'(b) = 0\) gives \[b = \frac{\sum x_i y_i}{\sum x_i^2}.\]</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Ein Desk hat für seine Aktie die Gerade \(\hat y = ${tex(MM1_B)} \cdot x\) gefunden (vereinfachtes Modell; x in Lots, y in Ticks). In der letzten Minute war \(x = +${MM1_X}\) Lots. Du quotierst je 1 Tick unter und über dem Mittelkurs. Was tust du?</p>`,
          T`<p>A desk has found the line \(\hat y = ${tex(MM1_B)} \cdot x\) for its stock (simplified model; x in lots, y in ticks). In the last minute \(x = +${MM1_X}\) lots. You quote 1 tick below and above the mid-price. What do you do?</p>`),
        options: [
          { value: 'up', label: L('Beide Quotes nach oben verschieben', 'Shift both quotes up') },
          { value: 'stay', label: L('Die Quotes stehen lassen: Eine Gerade beschreibt nur den Durchschnitt', 'Leave the quotes: a line only describes the average'), why: L(`Im Mittel erwartet die Gerade +${num(MM1_F)} Ticks. Bleibt dein Ask bei Mittelkurs + 1, verkaufst du dem nächsten Käufer im Mittel ${num(MM1_F - 1)} Ticks zu billig.`, `On average the line expects +${num(MM1_F)} ticks. If your ask stays at mid + 1, you sell to the next buyer ${num(MM1_F - 1)} ticks too cheaply on average.`) },
          { value: 'down', label: L('Beide Quotes nach unten verschieben', 'Shift both quotes down'), why: L('Nach Kaufdruck erwartet die Gerade steigende Kurse, nicht fallende.', 'After buying pressure the line expects rising prices, not falling ones.') }
        ],
        answer: 'up',
        explain: L(T`<p>Die Gerade erwartet \(${tex(MM1_B)} \cdot ${MM1_X} = ${tex(MM1_F)}\) Ticks Anstieg. Mit nach oben verschobenen Quotes verkaufst du nicht zu billig. Wie sicher die Steigung ${num(MM1_B)} ist, fragt Lektion 4; ob sie morgen noch gilt, Lektion 5.</p>`,
          T`<p>The line expects a rise of \(${tex(MM1_B)} \cdot ${MM1_X} = ${tex(MM1_F)}\) ticks. With quotes shifted up you do not sell too cheaply. How certain the slope ${num(MM1_B)} is, lesson 4 asks; whether it still holds tomorrow, lesson 5.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Die Gerade \(\hat y = 1 + x\) und die drei Minuten \(${TR1.map(([x, y]) => '(' + x + ', ' + y + ')').join(',\ ')}\). Wie groß ist die Summe der quadrierten Residuen?</p>`,
          T`<p>The line \(\hat y = 1 + x\) and the three minutes \(${TR1.map(([x, y]) => '(' + x + ', ' + y + ')').join(',\ ')}\). What is the sum of squared residuals?</p>`),
        answer: TR1_SSR,
        percentHint: false,
        mistakes: [
          { value: sum(TR1_E), message: L('Das ist die Summe der Residuen. Quadriere jedes zuerst.', 'That is the sum of the residuals. Square each one first.') },
          { value: TR1_ABS, message: L('Das ist die Summe der Beträge, nicht der Quadrate.', 'That is the sum of the absolute values, not of the squares.') }
        ],
        explain: L(T`<p>Vorhersagen \(${TR1_HAT.join(';\ ')}\), Residuen \(${TR1_E.map(signed).join(';\ ')}\), Quadrate \(${TR1_E.map(sq).join(' + ')} = ${TR1_SSR}\).</p>`,
          T`<p>Predictions \(${TR1_HAT.join(',\ ')}\), residuals \(${TR1_E.map(signed).join(',\ ')}\), squares \(${TR1_E.map(sq).join(' + ')} = ${TR1_SSR}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Die beste Gerade durch den Nullpunkt, \(\hat y = b \cdot x\), für die zwei Minuten \(${TR2.map(([x, y]) => '(' + x + ', ' + y + ')').join(' \\text{ und } ')}\): Wie groß ist \(b\)?</p>`,
          T`<p>The best line through the origin, \(\hat y = b \cdot x\), for the two minutes \(${TR2.map(([x, y]) => '(' + x + ', ' + y + ')').join(' \\text{ and } ')}\): what is \(b\)?</p>`),
        answer: TR2_B,
        unit: PER_LOT,
        percentHint: false,
        mistakes: [
          { value: sum(TR2.map(([, y]) => y)) / sum(TR2.map(([x]) => x)), message: L('Das ist Summe der y durch Summe der x. Die beste Gerade gewichtet mit x: Σxy/Σx².', 'That is the sum of y over the sum of x. The best line weights by x: Σxy/Σx².') },
          { value: mean(TR2.map(([x, y]) => y / x)), message: L('Das ist der Mittelwert der Einzelsteigungen y/x. Die Kleinste-Quadrate-Gerade ist Σxy/Σx².', 'That is the mean of the single slopes y/x. The least-squares line is Σxy/Σx².') },
          { value: TR2_XX / TR2_XY, message: L('Bruch umgedreht: b = Σxy/Σx².', 'Fraction upside down: b = Σxy/Σx².') }
        ],
        explain: L(T`<p>\(S(b) = (2 - b)^2 + (2 - 2b)^2 = ${TR2_XX}b^2 - ${2 * TR2_XY}b + ${TR2_YY}\), \(S'(b) = ${2 * TR2_XX}b - ${2 * TR2_XY} = 0 \Rightarrow b = ${tex(TR2_B)}\) – dasselbe wie \(\sum x_i y_i / \sum x_i^2 = ${TR2_XY}/${TR2_XX}\).</p>`,
          T`<p>\(S(b) = (2 - b)^2 + (2 - 2b)^2 = ${TR2_XX}b^2 - ${2 * TR2_XY}b + ${TR2_YY}\), \(S'(b) = ${2 * TR2_XX}b - ${2 * TR2_XY} = 0 \Rightarrow b = ${tex(TR2_B)}\) – the same as \(\sum x_i y_i / \sum x_i^2 = ${TR2_XY}/${TR2_XX}\).</p>`)
      }
    ]
  });

  // =====================================================================
  // Lesson 2: Computing the slope
  // =====================================================================

  // Five minutes: imbalance x (lots) and the price change of the following minute y (ticks).
  const D5X = [-1, 0, 1, 2, 3];
  const D5Y = [-1, -1, 2, 1, 4];
  const F5 = fit(D5X, D5Y);
  const F5_DX = D5X.map((x) => round6(x - F5.xbar));
  const F5_DY = D5Y.map((y) => round6(y - F5.ybar));
  const F5_XBAR = round6(F5.xbar);
  const F5_YBAR = round6(F5.ybar);
  const F5_SXX = round6(F5.sxx);
  const F5_SXY = round6(F5.sxy);
  const F5_SYY = round6(F5.syy);
  const F5_B = round6(F5.beta);
  const F5_A = round6(F5.alpha);
  const F5_COV = round6(F5.sxy / (F5.n - 1));
  const F5_VAR = round6(F5.sxx / (F5.n - 1));
  const F5_VARN = round6(F5.sxx / F5.n);
  const F5_MIX = round6(F5_COV / F5_VARN);
  const D5_GIVEN = L(T`Fünf Minuten: Ungleichgewicht \(x = ${texList(D5X)}\) Lots; Kursänderung der jeweils nächsten Minute \(y = ${texList(D5Y)}\) Ticks.`,
    T`Five minutes: imbalance \(x = ${texList(D5X)}\) lots; price change in the following minute \(y = ${texList(D5Y)}\) ticks.`);
  const devTable = () => valueTable([L('Minute', 'minute')].concat(D5X.map((_, i) => String(i + 1))),
    [[T`\(x - \bar x\)`].concat(F5_DX.map((v) => num(v))), [T`\(y - \bar y\)`].concat(F5_DY.map((v) => num(v)))]);
  // Slope from correlation: ρ = 0.3, s_x = 20 lots, s_y = 2 ticks.
  const L2_RHO = 0.3;
  const L2_SX = 20;
  const L2_SY = 2;
  const L2_COV = round6(L2_RHO * L2_SX * L2_SY);
  const L2_B = round6(L2_COV / (L2_SX * L2_SX));
  // Transfer: four minutes, and a forecast from ρ, s_x and s_y.
  const TR3X = [2, 4, 6, 8];
  const TR3Y = [1, 1, 2, 4];
  const F3 = fit(TR3X, TR3Y);
  const F3_B = round6(F3.beta);
  const F3_ORIGIN = round6(sum(TR3X.map((x, i) => x * TR3Y[i])) / sum(TR3X.map(sq)));
  const TR4 = { rho: 0.25, sx: 40, sy: 4, x: 80 };
  const TR4_B = round6(TR4.rho * TR4.sy / TR4.sx);
  const TR4_F = round6(TR4_B * TR4.x);

  function d5Chart(el, withLine) {
    const c = SL.Chart(chartBox(el), { x: [-2, 4], y: [-2.5, 5], height: 200, xLabel: X_AXIS, yLabel: Y_AXIS, xTicks: [-2, -1, 0, 1, 2, 3, 4], yTicks: [-2, 0, 2, 4] });
    if (withLine) c.line(linePts(F5.alpha, F5.beta, -2, 4), { cls: 'c-theory' });
    c.dots(D5X.map((x, i) => [x, D5Y[i]]), { cls: 'c-emp', r: 5 });
    return c;
  }
  const d5Picture = (el) => {
    d5Chart(el, false);
    el.appendChild(h('div', { html: minuteTable(D5X, D5Y) }));
  };

  // A cloud of 120 standardised pairs with correlation ρ (slider): least-squares line against the diagonal of slope s_y/s_x.
  function slopeLab(el, api) {
    const N = 120;
    const GOAL = 3;
    let rho = 0.5;
    let z = [];
    let samples = 0;
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const goal = h('p', { class: 'sim-goal' });
    const s = SL.ui.slider({
      label: L('Korrelation ρ', 'correlation ρ'), min: -1, max: 1, step: 0.1, value: rho, format: (v) => num(v, 1),
      onInput: (v) => { rho = Math.round(v * 10) / 10; draw(); }
    });
    el.append(s.el, simButtons([[L('Neue Stichprobe', 'New sample'), () => {
      fresh();
      samples += 1;
      draw();
      if (samples >= GOAL) api.done();
    }, true]]), box, SL.ui.legend([
      { cls: 'c-theory', label: L('Kleinste-Quadrate-Gerade', 'least-squares line') },
      { cls: 'c-muted', label: L('Diagonale der Wolke, Steigung ±sᵧ/sₓ', 'diagonal of the cloud, slope ±sᵧ/sₓ') }
    ]), stats, goal);

    function fresh() {
      z = [];
      for (let k = 0; k < N; k += 1) z.push([api.rng.normal(), api.rng.normal()]);
    }

    function draw() {
      const c = Math.sqrt(Math.max(0, 1 - rho * rho));
      const xs = z.map((p) => p[0]);
      const ys = z.map((p) => rho * p[0] + c * p[1]);
      const f = fit(xs, ys);
      const ratio = Math.sqrt(f.syy / f.sxx);
      const diag = (rho < 0 ? -1 : 1) * ratio;
      clear(box);
      SL.Chart(box, { x: [-3.5, 3.5], y: [-3.5, 3.5], height: 250, xLabel: 'x', yLabel: 'y', xTicks: [-3, -2, -1, 0, 1, 2, 3], yTicks: [-3, -2, -1, 0, 1, 2, 3] })
        .dots(xs.map((x, i) => [x, ys[i]]), { cls: 'c-emp', r: 2.8 })
        .line(linePts(f.ybar - diag * f.xbar, diag, -3.5, 3.5), { cls: 'c-muted' })
        .line(linePts(f.alpha, f.beta, -3.5, 3.5), { cls: 'c-theory' });
      stats.textContent = L('ρ = ' + num(rho, 1) + '; Steigung der orangen Geraden: ' + num(f.beta, 2) + '; sᵧ/sₓ = ' + num(ratio, 2) + '; Korrelation der Punkte: ' + num(f.sxy / Math.sqrt(f.sxx * f.syy), 2),
        'ρ = ' + num(rho, 1) + '; slope of the orange line: ' + num(f.beta, 2) + '; sᵧ/sₓ = ' + num(ratio, 2) + '; correlation of the dots: ' + num(f.sxy / Math.sqrt(f.sxx * f.syy), 2));
      goal.textContent = samples < GOAL
        ? L('Noch ' + (GOAL - samples) + (GOAL - samples === 1 ? ' Stichprobe' : ' Stichproben') + ' bis zum Ziel.', (GOAL - samples) + ' more ' + (GOAL - samples === 1 ? 'sample' : 'samples') + ' to reach the goal.')
        : L('Ziel erreicht – probiere ruhig weitere Werte.', 'Goal reached – feel free to try more values.');
    }
    fresh();
    draw();
  }

  SL.registerCardLesson({
    id: 'm3-steigung',
    area: AREA,
    level: 3,
    order: 2,
    title: L('Die Steigung berechnen', 'Computing the slope'),
    minutes: 12,
    cards: [
      {
        type: 'estimate',
        body: L('<p>Fünf Minuten Orderflow: x ist das Ungleichgewicht (Lots), y die Kursänderung der folgenden Minute (Ticks). Um wie viele Ticks steigt y im Mittel pro zusätzlichem Lot Kaufüberhang? Schätze die Steigung der besten Geraden.</p>',
          '<p>Five minutes of order flow: x is the imbalance (lots), y the price change in the following minute (ticks). By how many ticks does y rise on average per extra lot of net buying? Estimate the slope of the best line.</p>'),
        widget: d5Picture,
        slider: { label: L('Deine Steigung', 'Your slope'), min: 0, max: 2.5, step: 0.1, value: 0.5, format: (v) => num(v, 1) + ' ' + PER_LOT },
        feedback(v) {
          return L('Deine Schätzung: <strong>' + num(v, 1) + ' Ticks pro Lot</strong>. Merk sie dir – in dieser Lektion rechnest du die Steigung der Kleinste-Quadrate-Geraden genau aus.',
            'Your estimate: <strong>' + num(v, 1) + ' ticks per lot</strong>. Remember it – in this lesson you will calculate the slope of the least-squares line exactly.');
        }
      },
      {
        type: 'number',
        body: L('<p>Zuerst das Zentrum der Wolke. Wie groß ist das mittlere Ungleichgewicht \\(\\bar x\\) der fünf Minuten?</p>',
          '<p>First the centre of the cloud. What is the average imbalance \\(\\bar x\\) of the five minutes?</p>'),
        widget: showHtml(minuteTable(D5X, D5Y)),
        answer: F5_XBAR,
        unit: LOTS,
        percentHint: false,
        mistakes: [{ value: sum(D5X), message: L('Das ist die Summe. Teile noch durch die Anzahl der Minuten.', 'That is the sum. Now divide by the number of minutes.') }],
        explain: L(T`<p>\(\bar x = \tfrac{${sum(D5X)}}{${D5X.length}} = ${tex(F5_XBAR)}\) Lot, ebenso \(\bar y = \tfrac{${sum(D5Y)}}{${D5Y.length}} = ${tex(F5_YBAR)}\) Tick. Der Punkt \((\bar x, \bar y) = (${tex(F5_XBAR)}, ${tex(F5_YBAR)})\) ist das Zentrum der Wolke.</p>`,
          T`<p>\(\bar x = \tfrac{${sum(D5X)}}{${D5X.length}} = ${tex(F5_XBAR)}\) lot, and likewise \(\bar y = \tfrac{${sum(D5Y)}}{${D5Y.length}} = ${tex(F5_YBAR)}\) tick. The point \((\bar x, \bar y) = (${tex(F5_XBAR)}, ${tex(F5_YBAR)})\) is the centre of the cloud.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Durch welchen Punkt geht die Kleinste-Quadrate-Gerade immer?</p>', '<p>Which point does the least-squares line always pass through?</p>'),
        widget: (el) => d5Chart(el, true),
        options: [
          { value: 'centre', label: L(T`Durch das Zentrum \((\bar x, \bar y)\)`, T`Through the centre \((\bar x, \bar y)\)`) },
          { value: 'origin', label: L(T`Durch den Nullpunkt \((0, 0)\)`, T`Through the origin \((0, 0)\)`), why: L('Nicht immer: Durch den Nullpunkt geht sie nur, wenn ihr Achsenabschnitt zufällig 0 ist. Im Bild schneidet sie die y-Achse knapp unter 0.', 'Not always: it passes through the origin only if its intercept happens to be 0. In the picture it crosses the y-axis just below 0.') },
          { value: 'point', label: L('Durch den Punkt mit dem größten x', 'Through the dot with the largest x'), why: L('Kein einzelner Datenpunkt muss auf der Geraden liegen – oft liegt keiner darauf.', 'No single data point has to lie on the line – often none does.') }
        ],
        answer: 'centre',
        explain: L(T`<p>Hält man die Steigung b fest und leitet \(\sum (y_i - a - b x_i)^2\) nach dem Achsenabschnitt a ab, erhält man \(-2 \sum (y_i - a - b x_i)\). Null gesetzt heißt das: Die Residuen summieren sich zu 0, und \(\bar y = a + b\,\bar x\). Das Zentrum liegt also auf der Geraden.</p>`,
          T`<p>Holding the slope b fixed and differentiating \(\sum (y_i - a - b x_i)^2\) with respect to the intercept a gives \(-2 \sum (y_i - a - b x_i)\). Setting it to zero means: the residuals add up to 0, and \(\bar y = a + b\,\bar x\). So the centre lies on the line.</p>`)
      },
      {
        type: 'number',
        given: L(T`${D5_GIVEN.replace(/\.$/, '')}; Zentrum \((\bar x, \bar y) = (${tex(F5_XBAR)}, ${tex(F5_YBAR)})\).`, T`${D5_GIVEN.replace(/\.$/, '')}; centre \((\bar x, \bar y) = (${tex(F5_XBAR)}, ${tex(F5_YBAR)})\).`),
        body: L(T`<p>Wie in Wahrscheinlichkeit 7 ist das Produkt \((x - \bar x)(y - \bar y)\) positiv für Punkte rechts oben und links unten vom Zentrum. Die Tabelle zeigt die Abweichungen. Wie groß ist die Summe der Produkte \(\sum (x_i - \bar x)(y_i - \bar y)\)?</p>`,
          T`<p>As in Probability 7, the product \((x - \bar x)(y - \bar y)\) is positive for dots to the top right and bottom left of the centre. The table shows the deviations. What is the sum of the products \(\sum (x_i - \bar x)(y_i - \bar y)\)?</p>`),
        widget: showHtml(devTable()),
        answer: F5_SXY,
        percentHint: false,
        mistakes: [
          { value: 0, message: L('Die Abweichungen allein summieren sich zu 0. Multipliziere in jeder Minute die beiden Abweichungen und addiere dann.', 'The deviations alone add up to 0. Multiply the two deviations in each minute, then add.') },
          { value: round6(F5_SXY / F5.n), message: L('Das ist schon durch 5 geteilt. Gefragt ist die Summe.', 'That is already divided by 5. The question asks for the sum.') },
          { value: F5_COV, message: L('Das ist schon durch 4 geteilt. Gefragt ist die Summe.', 'That is already divided by 4. The question asks for the sum.') }
        ],
        scaffold: {
          body: L('<p>Wie groß ist das Produkt in Minute 1?</p>', '<p>What is the product in minute 1?</p>'),
          options: [
            { value: 4, label: '4' },
            { value: -4, label: '−4', why: L('Minus mal minus ergibt plus: Der Punkt liegt links unten vom Zentrum.', 'Minus times minus gives plus: the dot lies to the bottom left of the centre.') },
            { value: 0, label: '0', why: L(T`In Minute 1 sind beide Abweichungen \(-2\), keine ist 0.`, T`In minute 1 both deviations are \(-2\); neither is 0.`) }
          ],
          answer: 4,
          explain: L(T`\((-2) \cdot (-2) = 4\). Ebenso für die anderen Minuten.`, T`\((-2) \cdot (-2) = 4\). The same for the other minutes.`)
        },
        explain: L(T`<p>\(${F5_DX.map((d, i) => texP(d) + ' \\cdot ' + texP(F5_DY[i])).join(' + ')} = ${tex(F5_SXY)}\). Die positiven Produkte überwiegen: Die Wolke steigt.</p>`,
          T`<p>\(${F5_DX.map((d, i) => texP(d) + ' \\cdot ' + texP(F5_DY[i])).join(' + ')} = ${tex(F5_SXY)}\). The positive products dominate: the cloud rises.</p>`)
      },
      {
        type: 'number',
        given: L(T`Abweichungen vom Zentrum: \(x - \bar x = ${texList(F5_DX)}\); \(\sum (x_i - \bar x)(y_i - \bar y) = ${tex(F5_SXY)}\).`,
          T`Deviations from the centre: \(x - \bar x = ${texList(F5_DX)}\); \(\sum (x_i - \bar x)(y_i - \bar y) = ${tex(F5_SXY)}\).`),
        body: L(T`<p>Die Kleinste-Quadrate-Gerade geht durch das Zentrum. Misst man x und y vom Zentrum aus, ist sie also eine Gerade durch den Nullpunkt, und die Formel \(\sum x_i y_i / \sum x_i^2\) aus Lektion 1 liefert ihre Steigung: \[\hat\beta = \frac{\sum (x_i - \bar x)(y_i - \bar y)}{\sum (x_i - \bar x)^2}.\] Wie groß ist \(\hat\beta\)?</p>`,
          T`<p>The least-squares line passes through the centre. Measured from the centre, it is therefore a line through the origin, and the formula \(\sum x_i y_i / \sum x_i^2\) from lesson 1 gives its slope: \[\hat\beta = \frac{\sum (x_i - \bar x)(y_i - \bar y)}{\sum (x_i - \bar x)^2}.\] What is \(\hat\beta\)?</p>`),
        answer: F5_B,
        unit: PER_LOT,
        percentHint: false,
        mistakes: [
          { value: F5_SXY, message: L('Das ist erst der Zähler. Teile noch durch Σ(x − x̄)².', 'That is only the numerator. Now divide by Σ(x − x̄)².') },
          { value: round6(F5_SXX / F5_SXY), message: L('Bruch umgedreht: Die Abweichungen von x gehören in den Nenner.', 'Fraction upside down: the deviations of x belong in the denominator.') },
          { value: round6(F5_SXY / sum(F5_DX.map(Math.abs))), message: L('Im Nenner stehen die Quadrate der Abweichungen, nicht ihre Beträge.', 'The denominator holds the squares of the deviations, not their absolute values.') }
        ],
        scaffold: {
          body: L(T`<p>Wie groß ist \(\sum (x_i - \bar x)^2\)?</p>`, T`<p>What is \(\sum (x_i - \bar x)^2\)?</p>`),
          options: [
            { value: F5_SXX, label: String(F5_SXX) },
            { value: 0, label: '0', why: L('0 ist die Summe der Abweichungen selbst. Quadriere sie zuerst.', '0 is the sum of the deviations themselves. Square them first.') },
            { value: sum(F5_DX.map(Math.abs)), label: String(sum(F5_DX.map(Math.abs))), why: L('Das ist die Summe der Beträge, nicht der Quadrate.', 'That is the sum of the absolute values, not of the squares.') }
          ],
          answer: F5_SXX,
          explain: L(T`\(${F5_DX.map((d) => texP(d) + '^2').join(' + ')} = ${tex(F5_SXX)}\).`, T`\(${F5_DX.map((d) => texP(d) + '^2').join(' + ')} = ${tex(F5_SXX)}\).`)
        },
        explain: L(T`<p>\(\hat\beta = \tfrac{${tex(F5_SXY)}}{${tex(F5_SXX)}} = ${tex(F5_B)}\) Ticks pro Lot. Vergleiche mit deiner Schätzung vom Anfang.</p>`,
          T`<p>\(\hat\beta = \tfrac{${tex(F5_SXY)}}{${tex(F5_SXX)}} = ${tex(F5_B)}\) ticks per lot. Compare with your estimate from the start.</p>`)
      },
      {
        type: 'choice',
        given: L(T`Fünf Minuten: \(\sum (x_i - \bar x)(y_i - \bar y) = ${tex(F5_SXY)}\), \(\sum (x_i - \bar x)^2 = ${tex(F5_SXX)}\).`,
          T`Five minutes: \(\sum (x_i - \bar x)(y_i - \bar y) = ${tex(F5_SXY)}\), \(\sum (x_i - \bar x)^2 = ${tex(F5_SXX)}\).`),
        body: L(T`<p>Teilt man Zähler und Nenner durch \(n - 1 = 4\), stehen da die Stichproben-Kovarianz ${num(F5_COV)} und die Stichprobenvarianz ${num(F5_VAR)}: \(\hat\beta = \operatorname{Cov}(x, y)/\operatorname{Var}(x)\). Ein Kollege teilt die Kovarianz durch 4, die Varianz aber durch 5, und erhält \(${tex(F5_COV)}/${tex(F5_VARN)} = ${tex(F5_MIX)}\). Was stimmt?</p>`,
          T`<p>Dividing numerator and denominator by \(n - 1 = 4\) gives the sample covariance ${num(F5_COV)} and the sample variance ${num(F5_VAR)}: \(\hat\beta = \operatorname{Cov}(x, y)/\operatorname{Var}(x)\). A colleague divides the covariance by 4 but the variance by 5 and gets \(${tex(F5_COV)}/${tex(F5_VARN)} = ${tex(F5_MIX)}\). What is right?</p>`),
        options: [
          { value: 'same', label: L('Beide brauchen denselben Teiler – dann kürzt er sich weg', 'Both need the same divisor – then it cancels') },
          { value: 'mix', label: L(`${num(F5_MIX)} stimmt: Die Varianz teilt man durch n`, `${num(F5_MIX)} is right: the variance is divided by n`), why: L('Ob n oder n − 1: Zähler und Nenner müssen denselben Teiler haben. Gemischt ist die Steigung um den Faktor 5/4 zu groß.', 'Whether n or n − 1: numerator and denominator must share the same divisor. Mixed, the slope is a factor 5/4 too large.') },
          { value: 'both', label: L('Beides geht – es sind nur zwei Konventionen', 'Both work – they are just two conventions'), why: L('Für eine Varianz allein gibt es beide Konventionen. Gemischt ändert sich aber die Steigung.', 'For a variance on its own both conventions exist. But mixing them changes the slope.') }
        ],
        answer: 'same',
        explain: L(T`<p>\[\hat\beta = \frac{\operatorname{Cov}(x, y)}{\operatorname{Var}(x)} = \frac{${tex(F5_SXY)}/4}{${tex(F5_SXX)}/4} = \frac{${tex(F5_SXY)}/5}{${tex(F5_SXX)}/5} = ${tex(F5_B)}.\] Der Teiler kürzt sich nur weg, wenn er oben und unten derselbe ist.</p>`,
          T`<p>\[\hat\beta = \frac{\operatorname{Cov}(x, y)}{\operatorname{Var}(x)} = \frac{${tex(F5_SXY)}/4}{${tex(F5_SXX)}/4} = \frac{${tex(F5_SXY)}/5}{${tex(F5_SXX)}/5} = ${tex(F5_B)}.\] The divisor only cancels if it is the same at the top and at the bottom.</p>`)
      },
      {
        type: 'number',
        given: L(T`Zentrum \((\bar x, \bar y) = (${tex(F5_XBAR)}, ${tex(F5_YBAR)})\); Steigung \(\hat\beta = ${tex(F5_B)}\) Ticks pro Lot; die Gerade geht durch das Zentrum.`,
          T`Centre \((\bar x, \bar y) = (${tex(F5_XBAR)}, ${tex(F5_YBAR)})\); slope \(\hat\beta = ${tex(F5_B)}\) ticks per lot; the line passes through the centre.`),
        body: L(T`<p>Die Gerade \(\hat y = \hat\alpha + \hat\beta\,x\) geht durch \((\bar x, \bar y)\), also gilt \(\hat\alpha = \bar y - \hat\beta\,\bar x\). Wie groß ist der Achsenabschnitt \(\hat\alpha\)?</p>`,
          T`<p>The line \(\hat y = \hat\alpha + \hat\beta\,x\) passes through \((\bar x, \bar y)\), so \(\hat\alpha = \bar y - \hat\beta\,\bar x\). What is the intercept \(\hat\alpha\)?</p>`),
        answer: F5_A,
        unit: TICKS,
        percentHint: false,
        mistakes: [
          { value: round6(F5_YBAR + F5_B * F5_XBAR), message: L('Vorzeichen: α̂ = ȳ − β̂·x̄, nicht plus.', 'Sign: α̂ = ȳ − β̂·x̄, not plus.') },
          { value: F5_YBAR, message: L('Das ist ȳ. Zieh noch β̂·x̄ ab.', 'That is ȳ. Now subtract β̂·x̄.') },
          { value: -F5_A, message: L('Andersherum: ȳ − β̂·x̄, nicht β̂·x̄ − ȳ.', 'The other way round: ȳ − β̂·x̄, not β̂·x̄ − ȳ.') }
        ],
        explain: L(T`<p>\(\hat\alpha = ${tex(F5_YBAR)} - ${tex(F5_B)} \cdot ${tex(F5_XBAR)} = ${tex(F5_A)}\) Ticks. Die Gerade lautet \(\hat y = ${lineTex(F5_A, F5_B)}\): Ohne Ungleichgewicht erwartet sie fast keine Kursänderung.</p>`,
          T`<p>\(\hat\alpha = ${tex(F5_YBAR)} - ${tex(F5_B)} \cdot ${tex(F5_XBAR)} = ${tex(F5_A)}\) ticks. The line reads \(\hat y = ${lineTex(F5_A, F5_B)}\): without imbalance it expects almost no price change.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Nach Wahrscheinlichkeit 7 ist \(\operatorname{Cov}(x, y) = \rho\, s_x s_y\). Eingesetzt: \[\hat\beta = \frac{\rho\, s_x s_y}{s_x^2} = \rho\,\frac{s_y}{s_x}.\] Über einen ganzen Tag: \(\rho = ${tex(L2_RHO)}\), \(s_x = ${L2_SX}\) Lots, \(s_y = ${L2_SY}\) Ticks. Wie groß ist \(\hat\beta\)?</p>`,
          T`<p>By Probability 7, \(\operatorname{Cov}(x, y) = \rho\, s_x s_y\). Substituted: \[\hat\beta = \frac{\rho\, s_x s_y}{s_x^2} = \rho\,\frac{s_y}{s_x}.\] Over a whole day: \(\rho = ${tex(L2_RHO)}\), \(s_x = ${L2_SX}\) lots, \(s_y = ${L2_SY}\) ticks. What is \(\hat\beta\)?</p>`),
        answer: L2_B,
        unit: PER_LOT,
        percentHint: false,
        mistakes: [
          { value: round6(L2_RHO * L2_SX / L2_SY), message: L('Verhältnis umgedreht: s_y steht im Zähler, s_x im Nenner (Ticks pro Lot).', 'Ratio upside down: s_y goes on top, s_x at the bottom (ticks per lot).') },
          { value: L2_RHO, message: L('Das ist die Korrelation. Sie hat keine Einheit; die Steigung braucht noch s_y/s_x.', 'That is the correlation. It has no unit; the slope still needs s_y/s_x.') },
          { value: round6(L2_RHO * L2_SY / (L2_SX * L2_SX)), message: L('Durch s_x² teilt man nur die Kovarianz ρ·s_x·s_y – hier fehlt ein s_x im Zähler.', 'Only the covariance ρ·s_x·s_y is divided by s_x² – here one s_x is missing from the top.') }
        ],
        scaffold: {
          body: L(T`<p>Wie groß ist die Kovarianz \(\rho\, s_x s_y\)?</p>`, T`<p>What is the covariance \(\rho\, s_x s_y\)?</p>`),
          options: [
            { value: 'cov', label: num(L2_COV) },
            { value: 'rho', label: num(round6(L2_RHO * L2_SY)), why: L('Hier fehlt s_x.', 's_x is missing here.') },
            { value: 'sum', label: num(round6(L2_RHO + L2_SX + L2_SY)), why: L('Die drei Größen werden multipliziert, nicht addiert.', 'The three quantities are multiplied, not added.') }
          ],
          answer: 'cov',
          explain: L(T`\(${tex(L2_RHO)} \cdot ${L2_SX} \cdot ${L2_SY} = ${tex(L2_COV)}\); geteilt durch \(s_x^2 = ${L2_SX * L2_SX}\).`, T`\(${tex(L2_RHO)} \cdot ${L2_SX} \cdot ${L2_SY} = ${tex(L2_COV)}\); divided by \(s_x^2 = ${L2_SX * L2_SX}\).`)
        },
        explain: L(T`<p>\(\hat\beta = ${tex(L2_RHO)} \cdot \tfrac{${L2_SY}}{${L2_SX}} = ${tex(L2_B)}\) Ticks pro Lot. Die Korrelation sagt, wie eng die Punkte an einer Geraden liegen; \(s_y/s_x\) rechnet in Ticks pro Lot um.</p>`,
          T`<p>\(\hat\beta = ${tex(L2_RHO)} \cdot \tfrac{${L2_SY}}{${L2_SX}} = ${tex(L2_B)}\) ticks per lot. The correlation says how tightly the dots hug a line; \(s_y/s_x\) converts into ticks per lot.</p>`)
      },
      {
        type: 'sim',
        body: L('<p>In dieser Wolke streuen x und y gleich stark (sₓ ≈ sᵧ ≈ 1). Orange ist die Kleinste-Quadrate-Gerade, grau die Diagonale der Wolke mit Steigung sᵧ/sₓ. Stelle nacheinander ρ = 0,9; 0,5 und 0,2 ein und ziehe mindestens drei neue Stichproben.</p>',
          '<p>In this cloud x and y vary equally (sₓ ≈ sᵧ ≈ 1). Orange is the least-squares line, grey the diagonal of the cloud with slope sᵧ/sₓ. Set ρ = 0.9, 0.5 and 0.2 and draw at least three new samples.</p>'),
        widget: slopeLab,
        explain: L('<p>Achte darauf, wie sich die orange Gerade gegenüber der grauen neigt, wenn ρ kleiner wird.</p>', '<p>Notice how the orange line tilts relative to the grey one as ρ gets smaller.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L('Eine Wolke mit gleich starker Streuung von x und y (sₓ ≈ sᵧ ≈ 1) und einstellbarer Korrelation ρ; orange die Kleinste-Quadrate-Gerade, grau die Diagonale mit Steigung sᵧ/sₓ ≈ 1.',
          'A cloud in which x and y vary equally (sₓ ≈ sᵧ ≈ 1) with adjustable correlation ρ; orange the least-squares line, grey the diagonal with slope sᵧ/sₓ ≈ 1.'),
        body: L('<p>Wie steil war die orange Gerade bei ρ = 0,5?</p>', '<p>How steep was the orange line at ρ = 0.5?</p>'),
        options: [
          { value: 'half', label: L('Steigung etwa 0,5 – flacher als die Diagonale', 'Slope about 0.5 – flatter than the diagonal') },
          { value: 'one', label: L('Steigung etwa 1 – wie die Diagonale', 'Slope about 1 – like the diagonal'), why: L('Das gilt nur bei ρ = 1. Lies die Steigung in der Anzeige unter der Wolke ab.', 'That only holds at ρ = 1. Read the slope off the readout below the cloud.') },
          { value: 'quarter', label: L('Steigung etwa 0,25', 'Slope about 0.25'), why: L('Das wäre ρ², nicht ρ. Lies die Steigung in der Anzeige ab.', 'That would be ρ², not ρ. Read the slope off the readout.') }
        ],
        answer: 'half',
        explain: L(T`<p>\(\hat\beta = \rho\, s_y/s_x \approx 0{,}5 \cdot 1\). Solange \(|\rho| \lt 1\) ist, ist die Regressionsgerade flacher als die Diagonale der Wolke. Diese Beobachtung kommt in Lektion 5 als Regression zur Mitte zurück.</p>`,
          T`<p>\(\hat\beta = \rho\, s_y/s_x \approx 0.5 \cdot 1\). As long as \(|\rho| \lt 1\), the regression line is flatter than the diagonal of the cloud. This observation comes back in lesson 5 as regression to the mean.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Vier Minuten Orderflow. Wie groß ist die Steigung \\(\\hat\\beta\\) der Kleinste-Quadrate-Geraden?</p>', '<p>Four minutes of order flow. What is the slope \\(\\hat\\beta\\) of the least-squares line?</p>'),
        widget: showHtml(minuteTable(TR3X, TR3Y)),
        answer: F3_B,
        unit: PER_LOT,
        percentHint: false,
        mistakes: [
          { value: round6(F3.sxy), message: L('Das ist erst Σ(x − x̄)(y − ȳ). Teile noch durch Σ(x − x̄)².', 'That is only Σ(x − x̄)(y − ȳ). Now divide by Σ(x − x̄)².') },
          { value: round6(F3.sxx / F3.sxy), message: L('Bruch umgedreht: Σ(x − x̄)² gehört in den Nenner.', 'Fraction upside down: Σ(x − x̄)² belongs in the denominator.') },
          { value: F3_ORIGIN, message: L('Das ist Σxy/Σx², die Gerade durch den Nullpunkt. Miss x und y zuerst vom Zentrum aus.', 'That is Σxy/Σx², the line through the origin. Measure x and y from the centre first.') }
        ],
        explain: L(T`<p>\(\bar x = ${tex(F3.xbar)}\), \(\bar y = ${tex(F3.ybar)}\). Abweichungen \(${texList(TR3X.map((x) => x - F3.xbar))}\) und \(${texList(TR3Y.map((y) => y - F3.ybar))}\): \(\sum (x_i - \bar x)(y_i - \bar y) = ${tex(F3.sxy)}\), \(\sum (x_i - \bar x)^2 = ${tex(F3.sxx)}\), also \(\hat\beta = ${tex(F3_B)}\) Ticks pro Lot.</p>`,
          T`<p>\(\bar x = ${tex(F3.xbar)}\), \(\bar y = ${tex(F3.ybar)}\). Deviations \(${texList(TR3X.map((x) => x - F3.xbar))}\) and \(${texList(TR3Y.map((y) => y - F3.ybar))}\): \(\sum (x_i - \bar x)(y_i - \bar y) = ${tex(F3.sxy)}\), \(\sum (x_i - \bar x)^2 = ${tex(F3.sxx)}\), so \(\hat\beta = ${tex(F3_B)}\) ticks per lot.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Vereinfachtes Modell eines Desks: Ungleichgewicht und Kursänderung der nächsten Minute haben Mittelwert 0, \(s_x = ${TR4.sx}\) Lots, \(s_y = ${TR4.sy}\) Ticks, \(\rho = ${tex(TR4.rho)}\), und die erwartete Kursänderung hängt linear vom Ungleichgewicht ab. Gerade wurden ${TR4.x} Lots mehr gekauft als verkauft. Um wie viele Ticks erwartest du den Mittelkurs in der nächsten Minute verschoben?</p>`,
          T`<p>A desk’s simplified model: imbalance and next-minute price change have mean 0, \(s_x = ${TR4.sx}\) lots, \(s_y = ${TR4.sy}\) ticks, \(\rho = ${tex(TR4.rho)}\), and the expected price change depends linearly on the imbalance. Just now ${TR4.x} more lots were bought than sold. By how many ticks do you expect the mid-price to move in the next minute?</p>`),
        answer: TR4_F,
        unit: TICKS,
        percentHint: false,
        mistakes: [
          { value: round6(TR4.sy / TR4.sx * TR4.x), message: L('Hier fehlt die Korrelation: β̂ = ρ·s_y/s_x.', 'The correlation is missing here: β̂ = ρ·s_y/s_x.') },
          { value: round6(TR4.rho * TR4.x), message: L('ρ allein hat keine Einheit. Die Steigung ist ρ·s_y/s_x Ticks pro Lot.', 'ρ alone has no unit. The slope is ρ·s_y/s_x ticks per lot.') },
          { value: round6(TR4.rho * TR4.sx / TR4.sy * TR4.x), message: L('Verhältnis umgedreht: s_y/s_x, nicht s_x/s_y.', 'Ratio upside down: s_y/s_x, not s_x/s_y.') }
        ],
        explain: L(T`<p>Hängt der Erwartungswert linear vom Ungleichgewicht ab, ist er die Regressionsgerade: \(\hat\beta = ${tex(TR4.rho)} \cdot \tfrac{${TR4.sy}}{${TR4.sx}} = ${tex(TR4_B)}\) Ticks pro Lot, \(\hat\alpha = 0\) (beide Mittelwerte 0). Vorhersage \(${tex(TR4_B)} \cdot ${TR4.x} = ${tex(TR4_F)}\) Ticks – ein Grund, die Quotes nach oben zu verschieben.</p>`,
          T`<p>If the expectation depends linearly on the imbalance, it is the regression line: \(\hat\beta = ${tex(TR4.rho)} \cdot \tfrac{${TR4.sy}}{${TR4.sx}} = ${tex(TR4_B)}\) ticks per lot, \(\hat\alpha = 0\) (both means are 0). Forecast \(${tex(TR4_B)} \cdot ${TR4.x} = ${tex(TR4_F)}\) ticks – a reason to shift the quotes up.</p>`)
      }
    ]
  });

  // =====================================================================
  // Lesson 3: How good is the fit?
  // =====================================================================

  // Two clouds with the same least-squares line y = 0.5·x and different scatter around it.
  const CLOUD_X = design(40, 31).map((z) => 3 * z);
  const CLOUD_R = (function () {
    const raw = design(40, 32);
    const k = sum(raw.map((r, i) => r * CLOUD_X[i])) / sum(CLOUD_X.map(sq));
    const r = raw.map((v, i) => v - k * CLOUD_X[i]);
    const sd = Math.sqrt(sum(r.map(sq)) / (r.length - 1));
    return r.map((v) => v / sd);
  })();
  const CLOUDS = [{ key: 'A', noise: 0.6 }, { key: 'B', noise: 2.4 }].map((c) => {
    const ys = CLOUD_X.map((x, i) => 0.5 * x + c.noise * CLOUD_R[i]);
    return Object.assign(c, { ys, fit: fit(CLOUD_X, ys) });
  });
  // The five minutes of lesson 2 with their least-squares line.
  const F5_HAT = D5X.map((x) => round6(F5_A + F5_B * x));
  const F5_E = D5Y.map((y, i) => round6(y - F5_HAT[i]));
  const F5_SSR = round6(sum(F5_E.map(sq)));
  const F5_ABS = round6(sum(F5_E.map(Math.abs)));
  const F5_SST = round6(sum(F5_DY.map(sq)));
  const F5_R2 = round6(1 - F5_SSR / F5_SST);
  const F5_RHO2 = round6(F5_SXY * F5_SXY / (F5_SXX * F5_SYY));
  const F5_RHO = Math.sqrt(F5_RHO2);
  const LINE5_GIVEN = L(T`Fünf Minuten mit der Kleinste-Quadrate-Geraden \(\hat y = ${lineTex(F5_A, F5_B)}\) (x in Lots, y in Ticks).`,
    T`Five minutes with the least-squares line \(\hat y = ${lineTex(F5_A, F5_B)}\) (x in lots, y in ticks).`);
  // Unexplained spread: Var(y) = 4 ticks², R² = 0.36.
  const L3_VY = 4;
  const L3_R2 = 0.36;
  const L3_SD = round6(Math.sqrt(L3_VY * (1 - L3_R2)));
  // A small R²: 1 %, normal model with s_y = 2 ticks.
  const L3_SMALL = 0.01;
  const L3_SMALL_RHO = Math.sqrt(L3_SMALL);
  const L3_HIT = 0.5 + Math.asin(L3_SMALL_RHO) / Math.PI;
  const L3_GAIN = L3_SMALL_RHO * 2 * Math.sqrt(2 / Math.PI);
  // Transfer.
  const L3_NH_RHO = -0.4;
  const L3_NH_R2 = round6(L3_NH_RHO * L3_NH_RHO);
  const L3_NH_SY = 3;
  const L3_NH_R2B = 0.19;
  const L3_NH_SD = round6(L3_NH_SY * Math.sqrt(1 - L3_NH_R2B));

  function twoClouds(el) {
    CLOUDS.forEach((c) => {
      el.appendChild(h('p', { class: 'small', style: 'margin:8px 0 0;font-weight:600' }, L('Wolke ', 'Cloud ') + c.key));
      SL.Chart(chartBox(el), { x: [-8, 8], y: [-9, 9], height: 170, xLabel: X_AXIS, xTicks: [-6, -3, 0, 3, 6], yTicks: [-8, -4, 0, 4, 8] })
        .dots(CLOUD_X.map((x, i) => [x, c.ys[i]]), { cls: 'c-emp', r: 3 })
        .line(linePts(c.fit.alpha, c.fit.beta, -8, 8), { cls: 'c-theory' });
    });
  }

  // Samples of 150 minutes from y = 0.5·x + σ·noise: the fitted line, its R² and the explained share as a bar.
  function noiseLab(el, api) {
    const N = 150;
    const GOAL = 3;
    const BETA = 0.5;
    let sigma = 1;
    let samples = 0;
    let xs = [];
    let es = [];
    const seg = SL.ui.segmented({
      label: L('Rauschen σ (Ticks)', 'noise σ (ticks)'),
      options: [0.5, 1, 2, 4].map((v) => ({ value: v, label: num(v, 1) })),
      value: sigma,
      onChange: (v) => { sigma = v; draw(); }
    });
    const box = h('div', { class: 'chart-wrap' });
    const bar = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const goal = h('p', { class: 'sim-goal' });
    el.append(seg.el, simButtons([[L('Neue Stichprobe', 'New sample'), () => {
      fresh();
      samples += 1;
      draw();
      if (samples >= GOAL) api.done();
    }, true]]), box, bar, SL.ui.legend([
      { cls: 'c-theory', label: L('erklärt: R²', 'explained: R²') },
      { cls: 'c-muted', label: L('unerklärt: 1 − R²', 'unexplained: 1 − R²') }
    ]), stats, goal);

    function fresh() {
      xs = [];
      es = [];
      for (let i = 0; i < N; i += 1) {
        xs.push(2 * api.rng.normal());
        es.push(api.rng.normal());
      }
    }

    function draw() {
      const ys = xs.map((x, i) => BETA * x + sigma * es[i]);
      const f = fit(xs, ys);
      clear(box);
      SL.Chart(box, { x: [-7, 7], y: [-12, 12], height: 230, xLabel: X_AXIS, yLabel: Y_AXIS, xTicks: [-6, -3, 0, 3, 6], yTicks: [-10, -5, 0, 5, 10] })
        .dots(xs.map((x, i) => [x, ys[i]]), { cls: 'c-emp', r: 2.5 })
        .line(linePts(f.alpha, f.beta, -7, 7), { cls: 'c-theory' });
      clear(bar);
      SL.Chart(bar, { x: [0, 1], y: [0, 1], height: 64, yAxis: false, xTicks: [0, 0.25, 0.5, 0.75, 1], xFormat: (v) => pct(v, 0), margin: { left: 16, right: 16 } })
        .hist([0, f.r2], [1], { cls: 'c-theory' })
        .hist([f.r2, 1], [1], { cls: 'c-muted' });
      stats.textContent = L('σ = ' + num(sigma, 1) + '; Steigung ' + num(f.beta, 2) + '; R² = ' + num(f.r2, 2), 'σ = ' + num(sigma, 1) + '; slope ' + num(f.beta, 2) + '; R² = ' + num(f.r2, 2));
      goal.textContent = samples < GOAL
        ? L('Noch ' + (GOAL - samples) + (GOAL - samples === 1 ? ' Stichprobe' : ' Stichproben') + ' bis zum Ziel.', (GOAL - samples) + ' more ' + (GOAL - samples === 1 ? 'sample' : 'samples') + ' to reach the goal.')
        : L('Ziel erreicht – probiere ruhig weitere Werte.', 'Goal reached – feel free to try more values.');
    }
    fresh();
    draw();
  }

  SL.registerCardLesson({
    id: 'm3-guete',
    area: AREA,
    level: 3,
    order: 3,
    title: L('Wie gut passt die Gerade?', 'How good is the fit?'),
    minutes: 11,
    cards: [
      {
        type: 'predict',
        body: L('<p>Zwei Wolken mit derselben Kleinste-Quadrate-Geraden, Steigung 0,5 Ticks pro Lot. In welcher verrät das Ungleichgewicht mehr über die nächste Kursänderung?</p>',
          '<p>Two clouds with the same least-squares line, slope 0.5 ticks per lot. In which one does the imbalance tell you more about the next price change?</p>'),
        widget: twoClouds,
        options: [
          { value: 'A', label: L('In Wolke A', 'In cloud A'), why: L('Das sehen die meisten so: In A liegen die Punkte eng an der Geraden.', 'That is how most people see it: in A the dots hug the line.') },
          { value: 'B', label: L('In Wolke B', 'In cloud B'), why: L('In B streuen die Punkte stark: Dieselbe Vorhersage liegt oft weit daneben.', 'In B the dots scatter a lot: the same forecast is often far off.') },
          { value: 'same', label: L('In beiden gleich – die Gerade ist ja dieselbe', 'Equally in both – the line is the same after all'), why: L('Die Gerade ist dieselbe, aber nicht, wie weit die Punkte von ihr entfernt liegen.', 'The line is the same, but not how far the dots lie from it.') }
        ],
        explain: L('<p>Die Steigung allein sagt nicht, wie gut die Gerade passt. In dieser Lektion misst du das mit einer Zahl.</p>',
          '<p>The slope alone does not say how well the line fits. In this lesson you measure that with a number.</p>')
      },
      {
        type: 'number',
        given: LINE5_GIVEN,
        body: L(T`<p>Für die Minute mit \(x = 3\) Lots sagt die Gerade \(\hat y = ${tex(F5_HAT[4])}\) Ticks voraus; tatsächlich waren es ${D5Y[4]} Ticks. Wie groß ist das Residuum?</p>`,
          T`<p>For the minute with \(x = 3\) lots the line predicts \(\hat y = ${tex(F5_HAT[4])}\) ticks; in fact it was ${D5Y[4]} ticks. What is the residual?</p>`),
        answer: F5_E[4],
        unit: TICKS,
        percentHint: false,
        mistakes: [{ value: -F5_E[4], message: L('Residuum = beobachtet minus vorhergesagt: e = y − ŷ.', 'Residual = observed minus predicted: e = y − ŷ.') }],
        explain: L(T`<p>\(e = ${D5Y[4]} - ${tex(F5_HAT[4])} = ${tex(F5_E[4])}\) Ticks. Alle fünf Residuen: \(${F5_E.map(signed).join(';\ ')}\) – ihre Summe ist 0, wie bei jeder Kleinste-Quadrate-Geraden mit Achsenabschnitt. (Bei einer Geraden durch den Nullpunkt wie in Lektion 1 muss das nicht gelten.)</p>`,
          T`<p>\(e = ${D5Y[4]} - ${tex(F5_HAT[4])} = ${tex(F5_E[4])}\) ticks. All five residuals: \(${F5_E.map(signed).join(',\ ')}\) – their sum is 0, as for every least-squares line with an intercept. (For a line through the origin, as in lesson 1, this need not hold.)</p>`)
      },
      {
        type: 'number',
        given: L(T`Die Residuen der fünf Minuten zur Geraden \(\hat y = ${lineTex(F5_A, F5_B)}\): \(${F5_E.map(signed).join(';\ ')}\) Ticks.`,
          T`The residuals of the five minutes from the line \(\hat y = ${lineTex(F5_A, F5_B)}\): \(${F5_E.map(signed).join(',\ ')}\) ticks.`),
        body: L(T`<p>Wie groß ist die Summe der quadrierten Residuen \(\sum e_i^2\)?</p>`, T`<p>What is the sum of squared residuals \(\sum e_i^2\)?</p>`),
        answer: F5_SSR,
        percentHint: false,
        mistakes: [
          { value: 0, message: L('Das ist die Summe der Residuen selbst – bei der Kleinste-Quadrate-Geraden mit Achsenabschnitt immer 0. Quadriere zuerst.', 'That is the sum of the residuals themselves – always 0 for the least-squares line with an intercept. Square first.') },
          { value: F5_ABS, message: L('Das ist die Summe der Beträge. Gefragt sind die Quadrate.', 'That is the sum of the absolute values. The question asks for the squares.') }
        ],
        scaffold: {
          body: L(T`<p>Wie groß ist \((${tex(F5_E[3])})^2\)?</p>`, T`<p>What is \((${tex(F5_E[3])})^2\)?</p>`),
          options: [
            { value: 'sq', label: num(round6(F5_E[3] * F5_E[3])) },
            { value: 'neg', label: num(-round6(F5_E[3] * F5_E[3])), why: L('Ein Quadrat ist nie negativ.', 'A square is never negative.') },
            { value: 'dbl', label: num(round6(2 * Math.abs(F5_E[3]))), why: L('Quadrieren heißt mit sich selbst malnehmen, nicht verdoppeln.', 'Squaring means multiplying by itself, not doubling.') }
          ],
          answer: 'sq',
          explain: L(T`\(${tex(F5_E[3])} \cdot (${tex(F5_E[3])}) = ${tex(round6(F5_E[3] * F5_E[3]))}\).`, T`\(${tex(F5_E[3])} \cdot (${tex(F5_E[3])}) = ${tex(round6(F5_E[3] * F5_E[3]))}\).`)
        },
        explain: L(T`<p>\(${F5_E.map((e) => tex(round6(e * e))).join(' + ')} = ${tex(F5_SSR)}\). Das ist die Streuung, die die Gerade <em>nicht</em> erklärt.</p>`,
          T`<p>\(${F5_E.map((e) => tex(round6(e * e))).join(' + ')} = ${tex(F5_SSR)}\). This is the variation the line does <em>not</em> explain.</p>`)
      },
      {
        type: 'number',
        given: L(T`Kursänderungen \(y = ${texList(D5Y)}\) Ticks mit Mittelwert \(\bar y = ${tex(F5_YBAR)}\).`, T`Price changes \(y = ${texList(D5Y)}\) ticks with mean \(\bar y = ${tex(F5_YBAR)}\).`),
        body: L(T`<p>Ohne das Ungleichgewicht wäre deine beste Vorhersage für jede Minute einfach \(\bar y = ${tex(F5_YBAR)}\). Wie groß ist dann die Summe der quadrierten Fehler \(\sum (y_i - \bar y)^2\)?</p>`,
          T`<p>Without the imbalance your best forecast for every minute would simply be \(\bar y = ${tex(F5_YBAR)}\). What is the sum of squared errors \(\sum (y_i - \bar y)^2\) then?</p>`),
        answer: F5_SST,
        percentHint: false,
        mistakes: [
          { value: 0, message: L('Die Abweichungen vom Mittelwert summieren sich zu 0 – quadriere sie zuerst.', 'The deviations from the mean add up to 0 – square them first.') },
          { value: round6(sum(F5_DY.map(Math.abs))), message: L('Das ist die Summe der Beträge, nicht der Quadrate.', 'That is the sum of the absolute values, not of the squares.') }
        ],
        explain: L(T`<p>Abweichungen \(${texList(F5_DY)}\), Quadrate \(${F5_DY.map((d) => tex(d * d)).join(' + ')} = ${tex(F5_SST)}\). Das ist die gesamte Streuung von y. Die Gerade lässt davon nur ${num(F5_SSR)} übrig.</p>`,
          T`<p>Deviations \(${texList(F5_DY)}\), squares \(${F5_DY.map((d) => tex(d * d)).join(' + ')} = ${tex(F5_SST)}\). This is the total variation of y. The line leaves only ${num(F5_SSR)} of it.</p>`)
      },
      {
        type: 'number',
        given: L(T`Ohne Gerade: \(\sum (y_i - \bar y)^2 = ${tex(F5_SST)}\); mit der Geraden: \(\sum e_i^2 = ${tex(F5_SSR)}\).`, T`Without the line: \(\sum (y_i - \bar y)^2 = ${tex(F5_SST)}\); with the line: \(\sum e_i^2 = ${tex(F5_SSR)}\).`),
        body: L(T`<p>Der Anteil der Streuung, den die Gerade <em>nicht</em> erklärt, ist \(\sum e_i^2 / \sum (y_i - \bar y)^2\). Der Rest heißt <strong>Bestimmtheitsmaß</strong>: \[R^2 = 1 - \frac{\sum e_i^2}{\sum (y_i - \bar y)^2}.\] Wie groß ist \(R^2\)?</p>`,
          T`<p>The share of the variation the line does <em>not</em> explain is \(\sum e_i^2 / \sum (y_i - \bar y)^2\). The rest is called the <strong>coefficient of determination</strong>: \[R^2 = 1 - \frac{\sum e_i^2}{\sum (y_i - \bar y)^2}.\] What is \(R^2\)?</p>`),
        answer: F5_R2,
        mistakes: [
          { value: round6(F5_SSR / F5_SST), message: L('Das ist der unerklärte Anteil. R² ist 1 minus diesen Anteil.', 'That is the unexplained share. R² is 1 minus this share.') },
          { value: round6(F5_SST / F5_SSR), message: L('Bruch umgedreht – und für die Kleinste-Quadrate-Gerade mit Achsenabschnitt liegt R² in der Stichprobe zwischen 0 und 1.', 'Fraction upside down – and for the least-squares line with an intercept, R² lies between 0 and 1 in the sample.') }
        ],
        scaffold: {
          body: L(T`<p>Wie groß ist der unerklärte Anteil \(${tex(F5_SSR)}/${tex(F5_SST)}\)?</p>`, T`<p>What is the unexplained share \(${tex(F5_SSR)}/${tex(F5_SST)}\)?</p>`),
          options: [
            { value: 'u', label: num(round6(F5_SSR / F5_SST)) },
            { value: 'r', label: num(F5_R2), why: L('Das ist schon der erklärte Anteil.', 'That is already the explained share.') },
            { value: 'i', label: num(round6(F5_SST / F5_SSR)), why: L('Bruch umgedreht.', 'Fraction upside down.') }
          ],
          answer: 'u',
          explain: L(T`\(${tex(F5_SSR)}/${tex(F5_SST)} = ${tex(round6(F5_SSR / F5_SST))}\): 20 % bleiben unerklärt.`, T`\(${tex(F5_SSR)}/${tex(F5_SST)} = ${tex(round6(F5_SSR / F5_SST))}\): 20% remain unexplained.`)
        },
        explain: L(T`<p>\(R^2 = 1 - ${tex(round6(F5_SSR / F5_SST))} = ${tex(F5_R2)}\): Die Gerade erklärt in diesen fünf Minuten ${pct(F5_R2, 0)} der Streuung der nächsten Kursänderung.</p>`,
          T`<p>\(R^2 = 1 - ${tex(round6(F5_SSR / F5_SST))} = ${tex(F5_R2)}\): in these five minutes the line explains ${pct(F5_R2, 0)} of the variation of the next price change.</p>`)
      },
      {
        type: 'number',
        given: L(T`Fünf Minuten: \(\sum (x_i - \bar x)(y_i - \bar y) = ${tex(F5_SXY)}\), \(\sum (x_i - \bar x)^2 = ${tex(F5_SXX)}\), \(\sum (y_i - \bar y)^2 = ${tex(F5_SYY)}\).`,
          T`Five minutes: \(\sum (x_i - \bar x)(y_i - \bar y) = ${tex(F5_SXY)}\), \(\sum (x_i - \bar x)^2 = ${tex(F5_SXX)}\), \(\sum (y_i - \bar y)^2 = ${tex(F5_SYY)}\).`),
        body: L(T`<p>Die Korrelation der fünf Minuten ist \[\rho = \frac{${tex(F5_SXY)}}{\sqrt{${tex(F5_SXX)} \cdot ${tex(F5_SYY)}}}\] (Kovarianz durch beide Standardabweichungen; die Teiler kürzen sich). Wie groß ist \(\rho^2\)?</p>`,
          T`<p>The correlation of the five minutes is \[\rho = \frac{${tex(F5_SXY)}}{\sqrt{${tex(F5_SXX)} \cdot ${tex(F5_SYY)}}}\] (covariance over both standard deviations; the divisors cancel). What is \(\rho^2\)?</p>`),
        answer: F5_RHO2,
        mistakes: [
          { value: round6(F5_RHO), message: L('Das ist ρ selbst. Quadriere noch.', 'That is ρ itself. Now square it.') },
          { value: round6(F5_SXY / (F5_SXX * F5_SYY)), message: L('Die Wurzel im Nenner fällt beim Quadrieren weg, der Zähler wird aber auch quadriert.', 'The root in the denominator goes away when squaring, but the numerator is squared too.') }
        ],
        explain: L(T`<p>\(\rho^2 = \tfrac{${tex(F5_SXY * F5_SXY)}}{${tex(F5_SXX * F5_SYY)}} = ${tex(F5_RHO2)}\) – genau \(R^2\). Für die Kleinste-Quadrate-Gerade mit Achsenabschnitt und <strong>einer</strong> erklärenden Größe gilt in der Stichprobe immer \[R^2 = \rho^2.\] Mit mehreren erklärenden Größen ist \(R^2\) das Quadrat der Korrelation zwischen y und der Vorhersage \(\hat y\). Für eine Gerade durch den Nullpunkt gilt beides nicht; dort kann \(R^2 = 1 - \sum e_i^2/\sum (y_i - \bar y)^2\) sogar negativ werden.</p>`,
          T`<p>\(\rho^2 = \tfrac{${tex(F5_SXY * F5_SXY)}}{${tex(F5_SXX * F5_SYY)}} = ${tex(F5_RHO2)}\) – exactly \(R^2\). For the least-squares line with an intercept and <strong>one</strong> predictor, in the sample always \[R^2 = \rho^2.\] With several predictors, \(R^2\) is the squared correlation between y and the forecast \(\hat y\). Neither holds for a line through the origin; there \(R^2 = 1 - \sum e_i^2/\sum (y_i - \bar y)^2\) can even be negative.</p>`)
      },
      {
        type: 'sim',
        body: L('<p>Vereinfachtes Modell: Kursänderung = 0,5 · Ungleichgewicht + Rauschen mit Standardabweichung σ. Jede Stichprobe hat 150 Minuten. Wähle nacheinander σ = 0,5; 1; 2 und 4 und ziehe mindestens drei neue Stichproben. Der Balken zeigt den erklärten Anteil R².</p>',
          '<p>Simplified model: price change = 0.5 · imbalance + noise with standard deviation σ. Each sample has 150 minutes. Choose σ = 0.5, 1, 2 and 4 and draw at least three new samples. The bar shows the explained share R².</p>'),
        widget: noiseLab,
        explain: L('<p>Vergleiche jeweils Steigung und R²: Was ändert das Rauschen, was nicht?</p>', '<p>Compare the slope and R² each time: what does the noise change, and what not?</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L('Simulation: Kursänderung = 0,5 · Ungleichgewicht + Rauschen mit Standardabweichung σ, je 150 Minuten; angezeigt wurden die geschätzte Steigung und R².',
          'Simulation: price change = 0.5 · imbalance + noise with standard deviation σ, 150 minutes each; the readout showed the estimated slope and R².'),
        body: L('<p>Was geschah, als du das Rauschen σ vergrößert hast?</p>', '<p>What happened when you increased the noise σ?</p>'),
        options: [
          { value: 'r2', label: L('R² fiel, die Steigung blieb ungefähr bei 0,5', 'R² fell, the slope stayed at about 0.5') },
          { value: 'both', label: L('R² und Steigung fielen beide', 'R² and the slope both fell'), why: L('Die geschätzte Steigung wackelt bei viel Rauschen stärker, bleibt aber um 0,5 herum. Lies sie in der Anzeige ab.', 'With a lot of noise the estimated slope wobbles more, but it stays around 0.5. Read it off the readout.') },
          { value: 'none', label: L('R² blieb gleich, die Steigung fiel', 'R² stayed the same, the slope fell'), why: L('Umgekehrt: Der Balken für R² wurde kürzer.', 'The other way round: the R² bar got shorter.') }
        ],
        answer: 'r2',
        explain: L(T`<p>Die Steigung beschreibt, wie stark y im Mittel auf x reagiert; \(R^2\) beschreibt, wie viel der Streuung von y das erklärt. Hier ist der erklärte Teil der Varianz \(0{,}5^2 \cdot 2^2 = 1\) und der unerklärte \(\sigma^2\), also \(R^2 \approx 1/(1 + \sigma^2)\): 0,8 bei \(\sigma = 0{,}5\), aber nur 0,06 bei \(\sigma = 4\).</p>`,
          T`<p>The slope describes how strongly y reacts to x on average; \(R^2\) describes how much of the variation of y that explains. Here the explained part of the variance is \(0.5^2 \cdot 2^2 = 1\) and the unexplained part \(\sigma^2\), so \(R^2 \approx 1/(1 + \sigma^2)\): 0.8 at \(\sigma = 0.5\), but only 0.06 at \(\sigma = 4\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Die Kursänderung der nächsten Minute hat die Varianz ${L3_VY} Ticks². Deine Gerade erklärt \(R^2 = ${tex(L3_R2)}\) davon. Wie groß ist ungefähr die Standardabweichung der Vorhersagefehler (der Residuen)?</p>`,
          T`<p>The price change in the next minute has variance ${L3_VY} ticks². Your line explains \(R^2 = ${tex(L3_R2)}\) of it. Roughly what is the standard deviation of the forecast errors (the residuals)?</p>`),
        answer: L3_SD,
        unit: TICKS,
        percentHint: false,
        mistakes: [
          { value: round6(L3_VY * (1 - L3_R2)), message: L('Das ist die unerklärte Varianz. Die Standardabweichung ist ihre Wurzel.', 'That is the unexplained variance. The standard deviation is its square root.') },
          { value: round6(Math.sqrt(L3_VY) * (1 - L3_R2)), message: L('Die Wurzel gehört auch über den Anteil 1 − R².', 'The root also applies to the share 1 − R².') },
          { value: round6(Math.sqrt(L3_VY * L3_R2)), message: L('Das ist der erklärte Teil. Die Fehler gehören zum unerklärten Anteil 1 − R².', 'That is the explained part. The errors belong to the unexplained share 1 − R².') }
        ],
        scaffold: {
          body: L('<p>Wie groß ist die unerklärte Varianz?</p>', '<p>What is the unexplained variance?</p>'),
          options: [
            { value: 'u', label: num(round6(L3_VY * (1 - L3_R2))) },
            { value: 'e', label: num(round6(L3_VY * L3_R2)), why: L('Das ist der erklärte Teil.', 'That is the explained part.') },
            { value: 's', label: num(1 - L3_R2), why: L('Das ist nur der Anteil. Multipliziere ihn mit der Varianz.', 'That is only the share. Multiply it by the variance.') }
          ],
          answer: 'u',
          explain: L(T`\((1 - ${tex(L3_R2)}) \cdot ${L3_VY} = ${tex(round6(L3_VY * (1 - L3_R2)))}\) Ticks².`, T`\((1 - ${tex(L3_R2)}) \cdot ${L3_VY} = ${tex(round6(L3_VY * (1 - L3_R2)))}\) ticks².`)
        },
        explain: L(T`<p>\(\sqrt{${L3_VY} \cdot (1 - ${tex(L3_R2)})} = \sqrt{${tex(round6(L3_VY * (1 - L3_R2)))}} = ${tex(L3_SD)}\) Ticks, statt \(\sqrt{${L3_VY}} = 2\) ohne Gerade. Selbst eine gute Vorhersage lässt die einzelne Minute unsicher.</p>`,
          T`<p>\(\sqrt{${L3_VY} \cdot (1 - ${tex(L3_R2)})} = \sqrt{${tex(round6(L3_VY * (1 - L3_R2)))}} = ${tex(L3_SD)}\) ticks, instead of \(\sqrt{${L3_VY}} = 2\) without the line. Even a good forecast leaves the single minute uncertain.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Ein Signal erklärt nur \(R^2 = ${tex(L3_SMALL)}\) (${pct(L3_SMALL, 0)}) der Kursänderungen der nächsten Minute. Ein Kollege winkt ab: „99 % unerklärt – wertlos.“ Stimmt das für einen Market Maker, der jede Minute quotiert?</p>`,
          T`<p>A signal explains only \(R^2 = ${tex(L3_SMALL)}\) (${pct(L3_SMALL, 0)}) of the price changes in the next minute. A colleague waves it off: “99% unexplained – worthless.” Is that true for a market maker who quotes every minute?</p>`),
        options: [
          { value: 'worth', label: L('Nicht unbedingt: Ein kleiner Vorteil in sehr vielen Minuten summiert sich', 'Not necessarily: a small edge over very many minutes adds up') },
          { value: 'worthless', label: L('Ja: Mit 99 % Unerklärtem lässt sich nichts anfangen', 'Yes: with 99% unexplained, nothing can be done'), why: L('Für die einzelne Minute stimmt das fast. Aber über Tausende Minuten zählt der kleine mittlere Vorteil.', 'For a single minute that is almost true. But over thousands of minutes the small average edge counts.') },
          { value: 'sure', label: L('Nein: Jedes Signal mit R² über 0 verdient sicher Geld', 'No: every signal with R² above 0 surely makes money'), why: L('Sicher ist nichts: Der Vorteil kann kleiner sein als die Kosten, oder nur Zufall in der Stichprobe (Lektion 4 und 5).', 'Nothing is sure: the edge may be smaller than the costs, or just chance in the sample (lessons 4 and 5).') }
        ],
        answer: 'worth',
        explain: L(`<p>R² = 1 % heißt |ρ| = ${num(L3_SMALL_RHO, 1)}. Im Modell mit normalverteilten Größen um den Mittelwert 0 stimmt dann die vorhergesagte Richtung in ${pct(L3_HIT, 1)} statt 50 % der Minuten; wer jede Minute 1 Lot in diese Richtung hält, verdient bei sᵧ = 2 Ticks im Mittel etwa ${num(L3_GAIN, 2)} Ticks pro Minute – über 1000 Minuten rund ${num(Math.round(L3_GAIN * 1000 / 10) * 10, 0)} Ticks, sofern das die Kosten deckt und das Signal echt ist.</p>`,
          `<p>R² = 1% means |ρ| = ${num(L3_SMALL_RHO, 1)}. In the model with normally distributed quantities of mean 0, the predicted direction is then right in ${pct(L3_HIT, 1)} of the minutes instead of 50%; holding 1 lot in that direction every minute earns about ${num(L3_GAIN, 2)} ticks per minute on average at sᵧ = 2 ticks – around ${num(Math.round(L3_GAIN * 1000 / 10) * 10, 0)} ticks over 1,000 minutes, provided that covers the costs and the signal is real.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Zwischen dem Ungleichgewicht und der Kursänderung der nächsten Minute misst du \(\rho = ${tex(L3_NH_RHO)}\). Wie groß ist das \(R^2\) der Regression?</p>`,
          T`<p>Between the imbalance and the price change in the next minute you measure \(\rho = ${tex(L3_NH_RHO)}\). What is the \(R^2\) of the regression?</p>`),
        answer: L3_NH_R2,
        mistakes: [
          { value: -L3_NH_R2, message: L('Ein Quadrat ist nie negativ: R² liegt zwischen 0 und 1.', 'A square is never negative: R² lies between 0 and 1.') },
          { value: Math.abs(L3_NH_RHO), message: L('Das ist |ρ|. R² ist ρ².', 'That is |ρ|. R² is ρ².') }
        ],
        explain: L(T`<p>\(R^2 = \rho^2 = (${tex(L3_NH_RHO)})^2 = ${tex(L3_NH_R2)}\). Das Vorzeichen von \(\rho\) zeigt die Richtung (hier fallen die Kurse nach Kaufdruck eher), \(R^2\) nur die Stärke.</p>`,
          T`<p>\(R^2 = \rho^2 = (${tex(L3_NH_RHO)})^2 = ${tex(L3_NH_R2)}\). The sign of \(\rho\) shows the direction (here prices tend to fall after buying pressure); \(R^2\) only the strength.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Die Kursänderung der nächsten Minute schwankt mit \(s_y = ${L3_NH_SY}\) Ticks. Eine Regression auf das Ungleichgewicht hat \(R^2 = ${tex(L3_NH_R2B)}\). Wie groß ist ungefähr die Standardabweichung der Residuen?</p>`,
          T`<p>The price change in the next minute varies with \(s_y = ${L3_NH_SY}\) ticks. A regression on the imbalance has \(R^2 = ${tex(L3_NH_R2B)}\). Roughly what is the standard deviation of the residuals?</p>`),
        answer: L3_NH_SD,
        unit: TICKS,
        percentHint: false,
        mistakes: [
          { value: round6(L3_NH_SY * L3_NH_SY * (1 - L3_NH_R2B)), message: L('Das ist die unerklärte Varianz. Zieh noch die Wurzel.', 'That is the unexplained variance. Now take the square root.') },
          { value: round6(L3_NH_SY * (1 - L3_NH_R2B)), message: L('Die Wurzel gehört auch über 1 − R².', 'The root also applies to 1 − R².') },
          { value: round6(L3_NH_SY * Math.sqrt(L3_NH_R2B)), message: L('Das ist der erklärte Teil, nicht der Fehler.', 'That is the explained part, not the error.') }
        ],
        explain: L(T`<p>\(${L3_NH_SY} \cdot \sqrt{1 - ${tex(L3_NH_R2B)}} = ${L3_NH_SY} \cdot ${tex(Math.sqrt(1 - L3_NH_R2B))} = ${tex(L3_NH_SD)}\) Ticks.</p>`,
          T`<p>\(${L3_NH_SY} \cdot \sqrt{1 - ${tex(L3_NH_R2B)}} = ${L3_NH_SY} \cdot ${tex(Math.sqrt(1 - L3_NH_R2B))} = ${tex(L3_NH_SD)}\) ticks.</p>`)
      }
    ]
  });

  // =====================================================================
  // Lesson 4: How certain is the slope?
  // =====================================================================

  // The simulated market: next-minute change = 0.5 · imbalance + noise with standard deviation 2 ticks.
  const SIM_BETA = 0.5;
  const SIM_SIGMA = 2;
  // Fixed imbalance patterns (sample standard deviation exactly 1); a day only draws new noise.
  const Z20 = design(20, 41);
  const Z80 = design(80, 43);
  // The standard error formula with clean numbers: s_e = 2 ticks, s_x = 5 lots, n = 101 minutes.
  const SE_EX = { se: 2, sx: 5, n: 101 };
  const SE_EX_ROOT = Math.round(Math.sqrt(SE_EX.n - 1));
  const SE_EX_VAL = round6(SE_EX.se / (SE_EX.sx * SE_EX_ROOT));
  // The five minutes of lesson 2: s_e with n − 2, the standard error and t, and the 5 % threshold of t with 3 degrees of freedom.
  const F5_SE2 = round6(F5_SSR / (F5.n - 2));
  const F5_SE = round6(Math.sqrt(F5_SE2));
  const F5_SEB = F5.se;
  const F5_T = F5_B / F5_SEB;
  const T3_Q = 3.182;
  // t-statistic and confidence interval: β̂ = 0.1, SE = 0.04.
  const T_EX = { b: 0.1, se: SE_EX_VAL };
  const T_EX_T = round6(T_EX.b / T_EX.se);
  const T_EX_LO = round6(T_EX.b - Z95 * T_EX.se);
  const T_EX_HI = round6(T_EX.b + Z95 * T_EX.se);
  // A quiet day against a busy day with the same s_e.
  const BUSY = { n: 401, sx: 2, sxBusy: 8 };
  const BUSY_LEVER = round6(BUSY.sx * Math.sqrt(BUSY.n - 1));
  const BUSY_ROOT = round6(BUSY_LEVER / BUSY.sxBusy);
  const BUSY_N = Math.round(BUSY_ROOT * BUSY_ROOT) + 1;
  // Transfer.
  const NH4 = { se: 3, sx: 10, n: 226, b: 0.07 };
  const NH4_SE = round6(NH4.se / (NH4.sx * Math.sqrt(NH4.n - 1)));
  const NH4_T = round6(NH4.b / NH4_SE);
  const NH5 = { n: 101, se: SE_EX_VAL, target: 0.01 };
  const NH5_N = Math.round((NH5.n - 1) * sq(NH5.se / NH5.target)) + 1;
  // When the formulas hold: residuals of two days against the imbalance, an even band (A) and a funnel (B).
  // Both are made into genuine least-squares residuals (sum 0, uncorrelated with x) with standard deviation 1.
  // Evenly spread imbalances, so that both ends of the x axis are well filled.
  const RES_X = Array.from({ length: 40 }, (_, i) => -5.4 + 10.8 * i / 39);
  function asResiduals(raw) {
    const m = mean(raw);
    const k = sum(raw.map((v, i) => (v - m) * RES_X[i])) / sum(RES_X.map(sq));
    const r = raw.map((v, i) => v - m - k * RES_X[i]);
    const sd = Math.sqrt(sum(r.map(sq)) / (r.length - 1));
    return r.map((v) => v / sd);
  }
  const RES_DAYS = [
    { key: 'A', e: asResiduals(design(40, 63)) },
    { key: 'B', e: asResiduals(design(40, 102).map((z, i) => z * (0.1 + 0.5 * Math.abs(RES_X[i])))) }
  ];
  // A counterexample with three fixed minutes x = −1, 0, 1 and independent noise of variances 9, 1, 9:
  // the true variance of β̂ = Σ(x − x̄)²σᵢ²/(Σ(x − x̄)²)² against the mean of the usual s_e²/Σ(x − x̄)²,
  // where E[Σe²] = Σσᵢ²(1 − hᵢ) with the leverages hᵢ = 1/n + (xᵢ − x̄)²/Σ(x − x̄)².
  const HET = { x: [-1, 0, 1], v: [9, 1, 9] };
  const HET_SXX = sum(HET.x.map(sq));
  const HET_TRUE = round6(sum(HET.x.map((x, i) => x * x * HET.v[i])) / sq(HET_SXX));
  const HET_FORMULA = round6(sum(HET.x.map((x, i) => HET.v[i] * (1 - 1 / HET.x.length - x * x / HET_SXX))) / (HET.x.length - 2) / HET_SXX);

  // Many simulated days of n minutes: the fitted slopes as a histogram, for n = 20 or 80 and s_x = 1 or 2 lots.
  function slopeSim(el, api) {
    const TARGET = 300;
    const PER = 100;
    const combos = [{ n: 20, sx: 1 }, { n: 80, sx: 1 }, { n: 20, sx: 2 }, { n: 80, sx: 2 }].map((c) => Object.assign(c, { z: c.n === 20 ? Z20 : Z80, slopes: [] }));
    let showN = 20;
    let showSx = 1;
    const segN = SL.ui.segmented({ label: L('Minuten pro Tag', 'Minutes per day'), options: [20, 80].map((v) => ({ value: v, label: 'n = ' + v })), value: showN, onChange: (v) => { showN = v; draw(); } });
    const segS = SL.ui.segmented({ label: L('Streuung des Ungleichgewichts', 'Spread of the imbalance'), options: [1, 2].map((v) => ({ value: v, label: 'sₓ = ' + v + ' ' + (v === 1 ? L('Lot', 'lot') : LOTS) })), value: showSx, onChange: (v) => { showSx = v; draw(); } });
    const box = h('div', { class: 'chart-wrap' });
    const table = h('div');
    const goal = h('p', { class: 'sim-goal' });
    el.append(segN.el, segS.el, simButtons([[L(PER + ' Tage simulieren', 'Simulate ' + PER + ' days'), run, true]]), box,
      SL.ui.legend([{ cls: 'c-emp', label: L('Anteil der Tage mit dieser Steigung', 'share of days with this slope') }, { cls: 'c-theory', label: L('wahre Steigung 0,5', 'true slope 0.5') }]), table,
      h('p', { class: 'sim-stats' }, L('Formel: σ/(sₓ·√(n − 1)) mit dem wahren Rauschen σ = 2 Ticks', 'Formula: σ/(sₓ·√(n − 1)) with the true noise σ = 2 ticks')), goal);

    function run() {
      combos.forEach((c) => {
        for (let d = 0; d < PER; d += 1) {
          let sxy = 0;
          let sxx = 0;
          c.z.forEach((z) => {
            const x = c.sx * z;
            const y = SIM_BETA * x + SIM_SIGMA * api.rng.normal();
            sxy += x * y;
            sxx += x * x;
          });
          c.slopes.push(sxy / sxx);
        }
      });
      draw();
      if (combos[0].slopes.length >= TARGET) api.done();
    }

    function draw() {
      const c = combos.find((k) => k.n === showN && k.sx === showSx);
      const hist = S.histogram(c.slopes, -1.5, 2.5, 40);
      const shares = hist.counts.map((k) => (c.slopes.length ? k / c.slopes.length : 0));
      clear(box);
      SL.Chart(box, { x: [-1.5, 2.5], y: [0, Math.max(0.1, ...shares) * 1.15], height: 190, xLabel: L('geschätzte Steigung (Ticks pro Lot)', 'estimated slope (ticks per lot)'), yFormat: (v) => pct(v, 0) })
        .hist(hist.edges, shares, { cls: 'c-emp' })
        .vline(SIM_BETA, { cls: 'c-theory' });
      clear(table);
      table.appendChild(SL.ui.statTable(['n', 'sₓ', L('Tage', 'days'), L('Streuung der Steigungen', 'spread of the slopes'), L('Formel', 'formula')],
        combos.map((k) => [String(k.n), String(k.sx), String(k.slopes.length), k.slopes.length > 1 ? num(S.sd(k.slopes), 3) : '–', num(SIM_SIGMA / (k.sx * Math.sqrt(k.n - 1)), 3)])));
      const n = combos[0].slopes.length;
      goal.textContent = n < TARGET
        ? L('Noch ' + (TARGET - n) + ' Tage bis zum Ziel von ' + TARGET + '.', (TARGET - n) + ' more days to reach the goal of ' + TARGET + '.')
        : L('Ziel erreicht.', 'Goal reached.');
    }
    draw();
  }

  // The residuals of the two days A and B against the imbalance.
  function residualDays(el) {
    RES_DAYS.forEach((d) => {
      el.appendChild(h('p', { class: 'small', style: 'margin:8px 0 0;font-weight:600' }, L('Tag ', 'Day ') + d.key));
      SL.Chart(chartBox(el), { x: [-6, 6], y: [-5, 5], height: 150, xLabel: X_AXIS, yLabel: L('Residuum (Ticks)', 'residual (ticks)'), xTicks: [-6, -3, 0, 3, 6], yTicks: [-4, -2, 0, 2, 4] })
        .hline(0, { cls: 'c-muted' })
        .dots(RES_X.map((x, i) => [x, d.e[i]]), { cls: 'c-emp', r: 3 });
    });
  }

  SL.registerCardLesson({
    id: 'm3-unsicherheit',
    area: AREA,
    level: 3,
    order: 4,
    title: L('Wie sicher ist die Steigung?', 'How certain is the slope?'),
    minutes: 13,
    cards: [
      {
        type: 'predict',
        body: L(`<p>Aus fünf Minuten hast du die Steigung ${num(F5_B)} Ticks pro Lot berechnet. Morgen sammelst du fünf neue Minuten desselben Markts und rechnest noch einmal. Was kommt heraus?</p>`,
          `<p>From five minutes you calculated the slope ${num(F5_B)} ticks per lot. Tomorrow you collect five new minutes of the same market and calculate again. What comes out?</p>`),
        options: [
          { value: 'same', label: L(`Wieder genau ${num(F5_B)}`, `Exactly ${num(F5_B)} again`), why: L('Neue Minuten haben neues Rauschen – die Steigung ändert sich mit ihnen.', 'New minutes bring new noise – the slope changes with them.') },
          { value: 'near', label: L(`Etwas in der Nähe von ${num(F5_B)}`, `Something near ${num(F5_B)}`), why: L('Wahrscheinlich – aber wie nah? Bei fünf Minuten kann es auch weit daneben liegen.', 'Probably – but how near? With five minutes it can also be far off.') },
          { value: 'any', label: L('Fast alles ist möglich', 'Almost anything is possible'), why: L('Bei fünf Minuten ist die Streuung tatsächlich groß. Wie groß, misst du gleich.', 'With five minutes the spread really is large. How large, you will measure shortly.') }
        ],
        explain: L('<p>Die Steigung ist wie ein Mittelwert ein Schätzer (Märkte 1): Mit neuen Daten kommt eine neue Zahl heraus. Diese Lektion misst, wie stark sie schwankt.</p>',
          '<p>Like a mean, the slope is an estimator (Markets 1): new data give a new number. This lesson measures how much it varies.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Zwei Desks schätzen die Steigung desselben Markts, einer aus 20 Minuten, der andere aus 2000 Minuten. Welcher Schätzung traust du mehr?</p>',
          '<p>Two desks estimate the slope of the same market, one from 20 minutes, the other from 2,000 minutes. Which estimate do you trust more?</p>'),
        options: [
          { value: 'many', label: L('Der aus 2000 Minuten', 'The one from 2,000 minutes') },
          { value: 'few', label: L('Der aus 20 Minuten – sie sind aktueller', 'The one from 20 minutes – they are more recent'), why: L('Aktualität kann zählen, wenn sich der Markt ändert. Bei gleichem Markt mittelt sich das Rauschen über mehr Minuten aber besser aus.', 'Recency can matter if the market changes. In the same market, though, the noise averages out better over more minutes.') },
          { value: 'equal', label: L('Beiden gleich', 'Both equally'), why: L('Wie beim Mittelwert in Märkte 1 schwankt eine Schätzung aus wenigen Daten stärker.', 'As with the mean in Markets 1, an estimate from few data varies more.') }
        ],
        answer: 'many',
        explain: L('<p>Mehr unabhängige Minuten heißt weniger Schwankung. Wie viel weniger – und was außer der Anzahl noch hilft – zeigt die Simulation.</p>',
          '<p>More independent minutes means less variation. How much less – and what helps besides the number – the simulation shows.</p>')
      },
      {
        type: 'sim',
        body: L('<p>Vereinfachtes Modell: Kursänderung = 0,5 · Ungleichgewicht + Rauschen (Standardabweichung 2 Ticks). Jeder simulierte Tag schätzt die Steigung aus n Minuten. Das Muster des Ungleichgewichts bleibt jeden Tag gleich, nur das Rauschen ist neu. Vergleiche n = 20 mit n = 80 und ein schwankungsarmes (sₓ = 1 Lot) mit einem lebhaften Ungleichgewicht (sₓ = 2 Lots). Simuliere mindestens 300 Tage.</p>',
          '<p>Simplified model: price change = 0.5 · imbalance + noise (standard deviation 2 ticks). Each simulated day estimates the slope from n minutes; the pattern of the imbalance stays the same every day, only the noise is new. Compare n = 20 with n = 80, and a calm imbalance (sₓ = 1 lot) with a lively one (sₓ = 2 lots). Simulate at least 300 days.</p>'),
        widget: slopeSim,
        explain: L('<p>Lies in der Tabelle ab, wie stark die Steigungen in den vier Fällen streuen.</p>', '<p>Read off the table how much the slopes vary in the four cases.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L('Simulation: wahre Steigung 0,5 Ticks pro Lot, Rauschen 2 Ticks; jeder Tag schätzt die Steigung aus n = 20 oder n = 80 Minuten mit sₓ = 1 oder 2 Lots; die Tabelle zeigt die Standardabweichung der Steigungen.',
          'Simulation: true slope 0.5 ticks per lot, noise 2 ticks; each day estimates the slope from n = 20 or n = 80 minutes with sₓ = 1 or 2 lots; the table shows the standard deviation of the slopes.'),
        body: L('<p>Was bewirkte das Vierfache an Minuten (80 statt 20) bei gleichem sₓ?</p>', '<p>What did four times as many minutes (80 instead of 20) do, with the same sₓ?</p>'),
        options: [
          { value: 'half', label: L('Die Streuung der Steigungen halbierte sich ungefähr', 'The spread of the slopes roughly halved') },
          { value: 'quarter', label: L('Sie fiel auf ein Viertel', 'It fell to a quarter'), why: L(T`Die Varianz fällt auf ein Viertel, die Standardabweichung nur auf die Hälfte: \(\sqrt 4 = 2\). Vergleiche die Zahlen in der Tabelle.`, T`The variance falls to a quarter, the standard deviation only to a half: \(\sqrt 4 = 2\). Compare the numbers in the table.`) },
          { value: 'none', label: L('Sie blieb gleich, nur der Mittelwert wurde genauer', 'It stayed the same; only the mean became more accurate'), why: L('Die Histogramme für n = 80 sind deutlich schmaler. Vergleiche die Zeilen der Tabelle.', 'The histograms for n = 80 are clearly narrower. Compare the rows of the table.') }
        ],
        answer: 'half',
        explain: L(T`<p>Wie beim Mittelwert in Märkte 1 schrumpft die Streuung mit \(1/\sqrt{n}\). Und das Doppelte an \(s_x\) halbierte sie ebenfalls: Weit auseinanderliegende x-Werte legen die Gerade fester, wie ein langer Hebel.</p>`,
          T`<p>As with the mean in Markets 1, the spread shrinks like \(1/\sqrt{n}\). And doubling \(s_x\) halved it too: x values far apart pin the line down more firmly, like a long lever.</p>`)
      },
      {
        type: 'choice',
        title: L('Wann gelten die Formeln?', 'When do the formulas hold?'),
        body: L('<p>Das Rauschen der Simulation war bei jedem Ungleichgewicht im Mittel 0, überall gleich stark und jede Minute unabhängig neu. Die Standardfehler, t-Werte und Intervalle dieser Lektion setzen genau das voraus. Unten die Residuen zweier Tage, aufgetragen gegen das Ungleichgewicht. An welchem Tag ist eine Annahme sichtbar verletzt?</p>',
          '<p>The noise in the simulation had mean 0 at every imbalance, the same strength everywhere, and was drawn anew and independently each minute. The standard errors, t-statistics and intervals in this lesson assume exactly that. Below are the residuals of two days, plotted against the imbalance. On which day is an assumption visibly violated?</p>'),
        widget: residualDays,
        options: [
          { value: 'A', label: L('An Tag A', 'On day A'), why: L('In A bilden die Residuen ein gleich breites Band um 0 – genau das, was die Formeln annehmen.', 'In A the residuals form a band of equal width around 0 – exactly what the formulas assume.') },
          { value: 'B', label: L('An Tag B', 'On day B') },
          { value: 'none', label: L('An keinem – die Residuen summieren sich in beiden zu 0', 'On neither – the residuals add up to 0 in both'), why: L('Das gilt für jede Kleinste-Quadrate-Gerade mit Achsenabschnitt und prüft keine Annahme. Achte darauf, wie breit die Residuen streuen.', 'That holds for every least-squares line with an intercept and checks no assumption. Look at how widely the residuals scatter.') }
        ],
        answer: 'B',
        explain: L(T`<p>In B wächst die Streuung mit \(|x|\), gerade bei den Minuten mit dem längsten Hebel. Dann schwankt \(\hat\beta\) stärker, als die übliche Formel \(s_e^2/\sum (x_i - \bar x)^2\) sagt: Bei \(x = -1, 0, 1\) mit Rauschvarianzen 9, 1, 9 ist \(\operatorname{Var}(\hat\beta) = ${tex(HET_TRUE)}\), die Formel gibt im Mittel nur ${num(HET_FORMULA, 2)}. Abhängige Minuten täuschen ebenso. Die genaue t-Schwelle für wenige Minuten verlangt zudem normalverteiltes Rauschen.</p>`,
          T`<p>In B the scatter grows with \(|x|\), right at the minutes with the longest lever. Then \(\hat\beta\) varies more than the usual formula \(s_e^2/\sum (x_i - \bar x)^2\) says: with \(x = -1, 0, 1\) and noise variances 9, 1, 9, \(\operatorname{Var}(\hat\beta) = ${tex(HET_TRUE)}\), but the formula gives only ${num(HET_FORMULA, 2)} on average. Dependent minutes mislead in the same way. The exact t threshold for few minutes also requires normal noise.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Bei unabhängigem, überall gleich starkem Rauschen fasst der <strong>Standardfehler der Steigung</strong> zusammen, was n und \(s_x\) bewirken: \[\operatorname{SE}(\hat\beta) = \frac{s_e}{s_x \sqrt{n - 1}},\] mit der Standardabweichung \(s_e\) der Residuen und der Stichproben-Standardabweichung \(s_x\) des Ungleichgewichts. Wie groß ist er für \(s_e = ${SE_EX.se}\) Ticks, \(s_x = ${SE_EX.sx}\) Lots und \(n = ${SE_EX.n}\) Minuten?</p>`,
          T`<p>For independent noise of the same strength everywhere, the <strong>standard error of the slope</strong> combines what n and \(s_x\) do: \[\operatorname{SE}(\hat\beta) = \frac{s_e}{s_x \sqrt{n - 1}},\] with the standard deviation \(s_e\) of the residuals and the sample standard deviation \(s_x\) of the imbalance. What is it for \(s_e = ${SE_EX.se}\) ticks, \(s_x = ${SE_EX.sx}\) lots and \(n = ${SE_EX.n}\) minutes?</p>`),
        answer: SE_EX_VAL,
        unit: PER_LOT,
        percentHint: false,
        mistakes: [
          { value: round6(SE_EX.se / (SE_EX.sx * (SE_EX.n - 1))), message: L('Unter dem Bruchstrich steht die Wurzel aus n − 1, nicht n − 1 selbst.', 'The denominator holds the square root of n − 1, not n − 1 itself.') },
          { value: round6(SE_EX.se / SE_EX.sx), message: L('Hier fehlt √(n − 1): Mehr Minuten verkleinern den Standardfehler.', '√(n − 1) is missing here: more minutes shrink the standard error.') },
          { value: round6(SE_EX.sx / (SE_EX.se * SE_EX_ROOT)), message: L('s_e und s_x vertauscht: Das Rauschen steht im Zähler.', 's_e and s_x swapped: the noise goes on top.') }
        ],
        scaffold: {
          body: L(T`<p>Wie groß ist \(\sqrt{n - 1}\) für \(n = ${SE_EX.n}\)?</p>`, T`<p>What is \(\sqrt{n - 1}\) for \(n = ${SE_EX.n}\)?</p>`),
          options: [
            { value: SE_EX_ROOT, label: String(SE_EX_ROOT) },
            { value: SE_EX.n - 1, label: String(SE_EX.n - 1), why: L('Das ist n − 1. Zieh noch die Wurzel.', 'That is n − 1. Now take the square root.') },
            { value: 50, label: '50', why: L('Die Wurzel ist nicht die Hälfte.', 'The square root is not the half.') }
          ],
          answer: SE_EX_ROOT,
          explain: L(T`\(\sqrt{${SE_EX.n - 1}} = ${SE_EX_ROOT}\), also \(s_x\sqrt{n-1} = ${SE_EX.sx * SE_EX_ROOT}\).`, T`\(\sqrt{${SE_EX.n - 1}} = ${SE_EX_ROOT}\), so \(s_x\sqrt{n-1} = ${SE_EX.sx * SE_EX_ROOT}\).`)
        },
        explain: L(T`<p>\(\tfrac{${SE_EX.se}}{${SE_EX.sx} \cdot ${SE_EX_ROOT}} = ${tex(SE_EX_VAL)}\) Ticks pro Lot. Es ist \(s_x\sqrt{n - 1} = \sqrt{\sum (x_i - \bar x)^2}\): Mehr Minuten und mehr Streuung im Ungleichgewicht machen den Nenner größer.</p>`,
          T`<p>\(\tfrac{${SE_EX.se}}{${SE_EX.sx} \cdot ${SE_EX_ROOT}} = ${tex(SE_EX_VAL)}\) ticks per lot. Note \(s_x\sqrt{n - 1} = \sqrt{\sum (x_i - \bar x)^2}\): more minutes and more spread in the imbalance make the denominator larger.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Die Standardabweichung der Residuen ist \(s_e = \sqrt{\sum e_i^2 / (n - 2)}\). Warum teilt man durch \(n - 2\)?</p>`,
          T`<p>The standard deviation of the residuals is \(s_e = \sqrt{\sum e_i^2 / (n - 2)}\). Why divide by \(n - 2\)?</p>`),
        options: [
          { value: 'params', label: L('Die Gerade hat zwei aus denselben Daten geschätzte Größen, α̂ und β̂', 'The line has two quantities estimated from the same data, α̂ and β̂') },
          { value: 'vars', label: L('Weil es zwei Variablen gibt, x und y', 'Because there are two variables, x and y'), why: L('Es zählt, wie viel aus den Daten geschätzt wurde. Durch zwei Punkte geht jede Gerade exakt – ihre Residuen sind 0, obwohl die Daten streuen.', 'What counts is how much was estimated from the data. Any line passes exactly through two dots – its residuals are 0, although the data scatter.') },
          { value: 'conv', label: L('Reine Konvention, n ginge genauso', 'Pure convention; n would do just as well'), why: L('Mit n wäre s_e im Mittel zu klein – wie die Varianz mit Teiler n in Märkte 1.', 'With n, s_e would be too small on average – like the variance with divisor n in Markets 1.') }
        ],
        answer: 'params',
        explain: L(T`<p>Die Kleinste-Quadrate-Gerade rückt so nah an die Daten wie möglich; ihre Residuen sind deshalb im Mittel kleiner als das wahre Rauschen. Für den Mittelwert allein korrigiert \(n - 1\) (Märkte 1), für zwei geschätzte Größen \(n - 2\).</p>`,
          T`<p>The least-squares line moves as close to the data as possible, so its residuals are smaller than the true noise on average. For a mean alone, \(n - 1\) corrects this (Markets 1); for two estimated quantities, \(n - 2\).</p>`)
      },
      {
        type: 'number',
        given: L(T`Die fünf Minuten aus Lektion 2: Summe der quadrierten Residuen \(\sum e_i^2 = ${tex(F5_SSR)}\).`, T`The five minutes from lesson 2: sum of squared residuals \(\sum e_i^2 = ${tex(F5_SSR)}\).`),
        body: L(T`<p>Wie groß ist \(s_e = \sqrt{\sum e_i^2 / (n - 2)}\)?</p>`, T`<p>What is \(s_e = \sqrt{\sum e_i^2 / (n - 2)}\)?</p>`),
        answer: F5_SE,
        unit: TICKS,
        percentHint: false,
        mistakes: [
          { value: round6(Math.sqrt(F5_SSR / F5.n)), message: L('Geteilt durch n = 5. Die Gerade hat zwei geschätzte Größen: n − 2 = 3.', 'Divided by n = 5. The line has two estimated quantities: n − 2 = 3.') },
          { value: round6(Math.sqrt(F5_SSR / (F5.n - 1))), message: L('Geteilt durch n − 1 = 4. Für eine Gerade ist es n − 2 = 3.', 'Divided by n − 1 = 4. For a line it is n − 2 = 3.') },
          { value: F5_SE2, message: L('Das ist s_e². Zieh noch die Wurzel.', 'That is s_e². Now take the square root.') }
        ],
        explain: L(T`<p>\(s_e = \sqrt{${tex(F5_SSR)}/3} = \sqrt{${tex(F5_SE2)}} \approx ${tex(F5_SE, 3)}\) Ticks.</p>`, T`<p>\(s_e = \sqrt{${tex(F5_SSR)}/3} = \sqrt{${tex(F5_SE2)}} \approx ${tex(F5_SE, 3)}\) ticks.</p>`)
      },
      {
        type: 'number',
        given: L(T`Aus ${SE_EX.n} Minuten: \(\hat\beta = ${tex(T_EX.b)}\) Ticks pro Lot, \(\operatorname{SE}(\hat\beta) = ${tex(T_EX.se)}\).`, T`From ${SE_EX.n} minutes: \(\hat\beta = ${tex(T_EX.b)}\) ticks per lot, \(\operatorname{SE}(\hat\beta) = ${tex(T_EX.se)}\).`),
        body: L(T`<p>Wie \(z\) in Märkte 2 misst der <strong>t-Wert</strong> \(t = \hat\beta / \operatorname{SE}(\hat\beta)\), wie viele Standardfehler die Steigung von 0 entfernt liegt – der Test von \(H_0\): „kein Zusammenhang, \(\beta = 0\)“. Wie groß ist \(t\)?</p>`,
          T`<p>Like \(z\) in Markets 2, the <strong>t-statistic</strong> \(t = \hat\beta / \operatorname{SE}(\hat\beta)\) measures how many standard errors the slope lies away from 0 – the test of \(H_0\): “no relation, \(\beta = 0\)”. What is \(t\)?</p>`),
        answer: T_EX_T,
        percentHint: false,
        mistakes: [
          { value: round6(T_EX.se / T_EX.b), message: L('Bruch umgedreht: die Steigung durch ihren Standardfehler.', 'Fraction upside down: the slope divided by its standard error.') },
          { value: round6(T_EX.b * T_EX.se), message: L('Teile durch den Standardfehler, statt mit ihm zu multiplizieren.', 'Divide by the standard error instead of multiplying by it.') }
        ],
        explain: L(T`<p>\(t = ${tex(T_EX.b)}/${tex(T_EX.se)} = ${tex(T_EX_T)} > 1{,}96\): Zum Niveau 5 % (zweiseitig, Normalnäherung für viele Daten) verwirfst du \(\beta = 0\). Bei wenigen Daten und normalverteiltem Rauschen gilt statt 1,96 die Schwelle der t-Verteilung mit \(n - 2\) Freiheitsgraden: Für die fünf Minuten aus Lektion 2 ist \(t = ${tex(F5_B)}/${tex(F5_SEB, 3)} \approx ${tex(F5_T, 2)}\), die Schwelle aber ${num(T3_Q, 2)} statt 1,96 – ${F5_T > T3_Q ? 'nur knapp signifikant' : 'nicht signifikant'}.</p>`,
          T`<p>\(t = ${tex(T_EX.b)}/${tex(T_EX.se)} = ${tex(T_EX_T)} > 1.96\): at the 5% level (two-sided, normal approximation for many data) you reject \(\beta = 0\). With few data and normal noise the threshold of the t-distribution with \(n - 2\) degrees of freedom replaces 1.96: for the five minutes of lesson 2, \(t = ${tex(F5_B)}/${tex(F5_SEB, 3)} \approx ${tex(F5_T, 2)}\), but the threshold is ${num(T3_Q, 2)} instead of 1.96 – ${F5_T > T3_Q ? 'significant, but only just' : 'not significant'}.</p>`)
      },
      {
        type: 'number',
        given: L(T`Aus ${SE_EX.n} Minuten: \(\hat\beta = ${tex(T_EX.b)}\) Ticks pro Lot, \(\operatorname{SE}(\hat\beta) = ${tex(T_EX.se)}\).`, T`From ${SE_EX.n} minutes: \(\hat\beta = ${tex(T_EX.b)}\) ticks per lot, \(\operatorname{SE}(\hat\beta) = ${tex(T_EX.se)}\).`),
        body: L(T`<p>Bei vielen Minuten ist \(\hat\beta\) ungefähr normalverteilt. Wie in Wahrscheinlichkeit 8 ist das genäherte 95-%-Konfidenzintervall dann \(\hat\beta \pm 1{,}96 \cdot \operatorname{SE}(\hat\beta)\). Wo liegt seine <strong>untere</strong> Grenze?</p>`,
          T`<p>With many minutes \(\hat\beta\) is roughly normal. As in Probability 8, the approximate 95% confidence interval is then \(\hat\beta \pm 1.96 \cdot \operatorname{SE}(\hat\beta)\). Where is its <strong>lower</strong> end?</p>`),
        answer: T_EX_LO,
        unit: PER_LOT,
        percentHint: false,
        mistakes: [
          { value: round6(T_EX.b - T_EX.se), message: L('Das ist nur ein Standardfehler Abstand. Für 95 % sind es 1,96.', 'That is only one standard error away. For 95% it is 1.96.') },
          { value: round6(T_EX.b - 2 * T_EX.se), message: L('Fast: Mit 2 statt 1,96 kommt das heraus. Rechne mit 1,96.', 'Close: that is what 2 instead of 1.96 gives. Use 1.96.') },
          { value: T_EX_HI, message: L('Das ist die obere Grenze.', 'That is the upper end.') }
        ],
        scaffold: {
          body: L(T`<p>Wie groß ist \(1{,}96 \cdot ${tex(T_EX.se)}\)?</p>`, T`<p>What is \(1.96 \cdot ${tex(T_EX.se)}\)?</p>`),
          options: [
            { value: 'r', label: num(round6(Z95 * T_EX.se), 4) },
            { value: 'w', label: num(T_EX.se), why: L('Das ist der Standardfehler selbst.', 'That is the standard error itself.') },
            { value: 'b', label: num(round6(Z95 * T_EX.b)), why: L('Multipliziert wird der Standardfehler, nicht die Steigung.', 'It is the standard error that is multiplied, not the slope.') }
          ],
          answer: 'r',
          explain: L(T`\(1{,}96 \cdot ${tex(T_EX.se)} = ${tex(round6(Z95 * T_EX.se))}\); zieh das von \(\hat\beta\) ab.`, T`\(1.96 \cdot ${tex(T_EX.se)} = ${tex(round6(Z95 * T_EX.se))}\); subtract that from \(\hat\beta\).`)
        },
        explain: L(T`<p>\(${tex(T_EX.b)} - ${tex(round6(Z95 * T_EX.se))} = ${tex(T_EX_LO)}\), das Intervall reicht bis \(${tex(T_EX_HI)}\). Es enthält die 0 nicht – passend zu \(t = ${tex(T_EX_T)} > 1{,}96\). Aber es zeigt auch: Die wahre Steigung könnte nur ein Fünftel der geschätzten sein.</p>`,
          T`<p>\(${tex(T_EX.b)} - ${tex(round6(Z95 * T_EX.se))} = ${tex(T_EX_LO)}\); the interval reaches up to \(${tex(T_EX_HI)}\). It does not contain 0 – matching \(t = ${tex(T_EX_T)} > 1.96\). But it also shows: the true slope could be just a fifth of the estimate.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Ein ruhiger Tag liefert ${BUSY.n} Minuten, in denen das Ungleichgewicht mit \(s_x = ${BUSY.sx}\) Lots schwankt. An einem lebhaften Tag ist \(s_x = ${BUSY.sxBusy}\) Lots, bei gleichem \(s_e\). Wie viele lebhafte Minuten geben denselben Standardfehler der Steigung?</p>`,
          T`<p>A quiet day gives ${BUSY.n} minutes in which the imbalance varies with \(s_x = ${BUSY.sx}\) lots. On a busy day \(s_x = ${BUSY.sxBusy}\) lots, with the same \(s_e\). How many busy minutes give the same standard error of the slope?</p>`),
        answer: BUSY_N,
        tol: COUNT,
        percentHint: false,
        unit: MINUTES,
        mistakes: [
          { value: BUSY_N - 1, message: L('Das ist n − 1. Die Anzahl der Minuten ist eins mehr.', 'That is n − 1. The number of minutes is one more.') },
          { value: Math.round((BUSY.n - 1) / (BUSY.sxBusy / BUSY.sx)) + 1, message: L('s_x steht neben √(n − 1): Das Vierfache an s_x ersetzt das Sechzehnfache an n − 1, nicht das Vierfache.', 's_x stands next to √(n − 1): four times s_x replaces sixteen times n − 1, not four times.') },
          { value: BUSY_ROOT, message: L('Das ist √(n − 1). Quadriere noch und zähle 1 dazu.', 'That is √(n − 1). Now square it and add 1.') }
        ],
        scaffold: {
          body: L(T`<p>Wie groß ist \(s_x \sqrt{n - 1}\) am ruhigen Tag?</p>`, T`<p>What is \(s_x \sqrt{n - 1}\) on the quiet day?</p>`),
          options: [
            { value: 'r', label: num(BUSY_LEVER) },
            { value: 'n', label: num(BUSY.sx * (BUSY.n - 1)), why: L('Unter der Wurzel steht n − 1.', 'n − 1 sits under the square root.') },
            { value: 's', label: num(round6(Math.sqrt(BUSY.n - 1))), why: L('Mit s_x multiplizieren.', 'Multiply by s_x.') }
          ],
          answer: 'r',
          explain: L(T`\(${BUSY.sx} \cdot \sqrt{${BUSY.n - 1}} = ${tex(BUSY_LEVER)}\). Am lebhaften Tag muss \(${BUSY.sxBusy}\sqrt{n - 1}\) genauso groß sein.`, T`\(${BUSY.sx} \cdot \sqrt{${BUSY.n - 1}} = ${tex(BUSY_LEVER)}\). On the busy day \(${BUSY.sxBusy}\sqrt{n - 1}\) has to be just as large.`)
        },
        explain: L(T`<p>\(${BUSY.sxBusy}\sqrt{n - 1} = ${tex(BUSY_LEVER)} \Rightarrow \sqrt{n - 1} = ${tex(BUSY_ROOT)} \Rightarrow n = ${BUSY_N}\). ${BUSY_N} lebhafte Minuten sind so viel wert wie ${BUSY.n} ruhige: Für die Steigung zählen die Minuten mit großem Ungleichgewicht. (Im Modell; ob an lebhaften Tagen dieselbe Steigung gilt, ist eine eigene Frage.)</p>`,
          T`<p>\(${BUSY.sxBusy}\sqrt{n - 1} = ${tex(BUSY_LEVER)} \Rightarrow \sqrt{n - 1} = ${tex(BUSY_ROOT)} \Rightarrow n = ${BUSY_N}\). ${BUSY_N} busy minutes are worth as much as ${BUSY.n} quiet ones: for the slope, the minutes with a large imbalance count. (In the model; whether the same slope holds on busy days is a separate question.)</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Aus \(n = ${NH4.n}\) Minuten: \(\hat\beta = ${tex(NH4.b)}\) Ticks pro Lot, \(s_e = ${NH4.se}\) Ticks, \(s_x = ${NH4.sx}\) Lots. Wie groß ist der t-Wert der Steigung?</p>`,
          T`<p>From \(n = ${NH4.n}\) minutes: \(\hat\beta = ${tex(NH4.b)}\) ticks per lot, \(s_e = ${NH4.se}\) ticks, \(s_x = ${NH4.sx}\) lots. What is the t-statistic of the slope?</p>`),
        answer: NH4_T,
        percentHint: false,
        mistakes: [
          { value: round6(NH4.b * NH4.sx / NH4.se), message: L('Hier fehlt √(n − 1) im Standardfehler.', '√(n − 1) is missing from the standard error.') },
          { value: round6(NH4.b * NH4.sx * (NH4.n - 1) / NH4.se), message: L('Im Standardfehler steht √(n − 1), nicht n − 1.', 'The standard error holds √(n − 1), not n − 1.') },
          { value: round6(NH4.b / NH4.se), message: L('Teile durch den Standardfehler der Steigung, nicht durch s_e.', 'Divide by the standard error of the slope, not by s_e.') }
        ],
        explain: L(T`<p>\(\operatorname{SE} = \tfrac{${NH4.se}}{${NH4.sx} \cdot \sqrt{${NH4.n - 1}}} = ${tex(NH4_SE)}\), also \(t = ${tex(NH4.b)}/${tex(NH4_SE)} = ${tex(NH4_T)}\): deutlich über 1,96.</p>`,
          T`<p>\(\operatorname{SE} = \tfrac{${NH4.se}}{${NH4.sx} \cdot \sqrt{${NH4.n - 1}}} = ${tex(NH4_SE)}\), so \(t = ${tex(NH4.b)}/${tex(NH4_SE)} = ${tex(NH4_T)}\): well above 1.96.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Mit \(n = ${NH5.n}\) Minuten ist der Standardfehler der Steigung ${num(NH5.se)}. Wie viele Minuten brauchst du für ${num(NH5.target)}, bei gleichem \(s_e\) und \(s_x\)?</p>`,
          T`<p>With \(n = ${NH5.n}\) minutes the standard error of the slope is ${num(NH5.se)}. How many minutes do you need for ${num(NH5.target)}, with the same \(s_e\) and \(s_x\)?</p>`),
        answer: NH5_N,
        tol: COUNT,
        percentHint: false,
        unit: MINUTES,
        mistakes: [
          { value: (NH5.n - 1) * (NH5.se / NH5.target) + 1, message: L('Ein Viertel des Standardfehlers braucht das Sechzehnfache an n − 1, nicht das Vierfache.', 'A quarter of the standard error needs sixteen times n − 1, not four times.') },
          { value: NH5_N - 1, message: L('Das ist n − 1. Die Anzahl der Minuten ist eins mehr.', 'That is n − 1. The number of minutes is one more.') },
          { value: NH5.n * sq(NH5.se / NH5.target), message: L('Das Sechzehnfache gilt für n − 1, nicht für n.', 'The factor sixteen applies to n − 1, not to n.') }
        ],
        explain: L(T`<p>Ein Viertel des Standardfehlers verlangt das Sechzehnfache von \(n - 1\): \(${NH5.n - 1} \cdot ${sq(NH5.se / NH5.target)} = ${NH5_N - 1}\), also \(n = ${String(NH5_N)}\) Minuten.</p>`,
          T`<p>A quarter of the standard error requires sixteen times \(n - 1\): \(${NH5.n - 1} \cdot ${sq(NH5.se / NH5.target)} = ${NH5_N - 1}\), so \(n = ${String(NH5_N)}\) minutes.</p>`)
      }
    ]
  });

  // =====================================================================
  // Lesson 5: Pitfalls of regression
  // =====================================================================

  // One news minute added to the five minutes of lesson 2.
  const OUT = [8, -4];
  const F5O = fit(D5X.concat([OUT[0]]), D5Y.concat([OUT[1]]));
  // Desks in two months: fill rates with mean 12 %, standard deviation 2 % and correlation 0.5 between the months.
  const RTM = { n: 400, top: 40, mean: 12, sd: 2, rho: 0.5 };
  const RTM_Z = 2;
  const RTM_Z2 = round6(RTM.rho * RTM_Z);
  // Two unrelated random walks (seed chosen so that their levels happen to correlate strongly).
  const WALKS = (function () {
    const rng = SL.random.createRng(360);
    let a = 100;
    let b = 100;
    const A = [[0, a]];
    const B = [[0, b]];
    const dA = [];
    const dB = [];
    for (let d = 1; d <= 250; d += 1) {
      const u = rng.normal();
      const v = rng.normal();
      a += u;
      b += v;
      A.push([d, a]);
      B.push([d, b]);
      dA.push(u);
      dB.push(v);
    }
    return { A, B, level: S.correlation(A.map((p) => p[1]), B.map((p) => p[1])), change: S.correlation(dA, dB) };
  })();
  // Overfitting: k useless predictors on n minutes give R² = k/(n − 1) on average.
  const OVER = { k: 30, n: 61 };
  const OVER_R2 = round6(OVER.k / (OVER.n - 1));
  // Transfer.
  const NH6 = { mean: 1000, sd: 400, rho: 0.25, x: 2200 };
  const NH6_F = round6(NH6.mean + NH6.rho * (NH6.x - NH6.mean));
  const NH7 = { k: 20, n: 101 };
  const NH7_R2 = round6(NH7.k / (NH7.n - 1));

  function outlierPicture(el) {
    const c = SL.Chart(chartBox(el), { x: [-2, 9], y: [-5, 5], height: 210, xLabel: X_AXIS, yLabel: Y_AXIS, xTicks: [-2, 0, 2, 4, 6, 8], yTicks: [-4, -2, 0, 2, 4] });
    c.line(linePts(F5.alpha, F5.beta, -2, 9), { cls: 'c-theory' });
    c.dots(D5X.map((x, i) => [x, D5Y[i]]), { cls: 'c-emp', r: 5 });
    c.dots([OUT], { cls: 'c-bad', r: 6 });
    el.appendChild(SL.ui.legend([
      { cls: 'c-emp', label: L('fünf gewöhnliche Minuten', 'five ordinary minutes') },
      { cls: 'c-bad', label: L('Nachrichtenminute', 'news minute') },
      { cls: 'c-theory', label: L('Gerade ohne sie', 'line without it') }
    ]));
  }

  function walksPicture(el) {
    SL.Chart(chartBox(el), { x: [0, 250], y: [85, 140], height: 200, xLabel: L('Handelstag', 'trading day'), yTicks: [90, 100, 110, 120, 130, 140] })
      .line(WALKS.A, { cls: 'c-emp' })
      .line(WALKS.B, { cls: 'c-theory' });
    el.appendChild(SL.ui.legend([{ cls: 'c-emp', label: L('Aktie A', 'stock A') }, { cls: 'c-theory', label: L('Aktie B', 'stock B') }]));
  }

  // Desks in January and February: skill plus luck in each month; the best 10 % of January are marked.
  function rtmSim(el, api) {
    const GOAL = 3;
    let runs = 0;
    let last = null;
    const tops = [];
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const goal = h('p', { class: 'sim-goal' });
    el.append(simButtons([[L(RTM.n + ' Desks simulieren', 'Simulate ' + RTM.n + ' desks'), run, true]]), box, SL.ui.legend([
      { cls: 'c-theory', label: L('die besten 10 % im Januar', 'the best 10% in January') },
      { cls: 'c-emp', label: L('übrige Desks', 'other desks') },
      { cls: 'c-muted', label: L('Februar = Januar', 'February = January') },
      { cls: 'c-alt', label: L('Regressionsgerade Februar auf Januar', 'regression line of February on January') }
    ]), stats, goal);

    function run() {
      const desks = [];
      for (let i = 0; i < RTM.n; i += 1) {
        const skill = api.rng.normal();
        desks.push([RTM.mean + RTM.sd * (skill + api.rng.normal()) / Math.SQRT2, RTM.mean + RTM.sd * (skill + api.rng.normal()) / Math.SQRT2]);
      }
      desks.sort((p, q) => q[0] - p[0]);
      const top = desks.slice(0, RTM.top);
      last = { rest: desks.slice(RTM.top), top, cut: top[top.length - 1][0] };
      tops.push({ jan: mean(top.map((p) => p[0])), feb: mean(top.map((p) => p[1])) });
      runs += 1;
      draw();
      if (runs >= GOAL) api.done();
    }

    function draw() {
      clear(box);
      const c = SL.Chart(box, { x: [5, 19], y: [5, 19], height: 260, xLabel: L('Fill-Rate im Januar (%)', 'fill rate in January (%)'), yLabel: L('Fill-Rate im Februar (%)', 'fill rate in February (%)'), xTicks: [6, 8, 10, 12, 14, 16, 18], yTicks: [6, 8, 10, 12, 14, 16, 18] });
      c.line([[5, 5], [19, 19]], { cls: 'c-muted' });
      if (last) {
        c.vline(last.cut, { cls: 'c-theory' });
        c.dots(last.rest, { cls: 'c-emp', r: 2.2 });
        c.dots(last.top, { cls: 'c-theory', r: 3.2 });
        const all = last.rest.concat(last.top);
        const f = fit(all.map((p) => p[0]), all.map((p) => p[1]));
        c.line(linePts(f.alpha, f.beta, 5, 19), { cls: 'c-alt' });
      }
      const p = (v) => num(v, 1) + L(' %', '%');
      if (!runs) {
        stats.textContent = L('Noch keine Desks simuliert.', 'No desks simulated yet.');
      } else {
        const t = tops[tops.length - 1];
        const avgJan = mean(tops.map((x) => x.jan));
        const avgFeb = mean(tops.map((x) => x.feb));
        stats.textContent = L('Die besten ' + RTM.top + ' im Januar: Januar ' + p(t.jan) + ', Februar ' + p(t.feb) + ' (alle Desks im Mittel ' + p(RTM.mean) + '). Über ' + runs + (runs === 1 ? ' Durchgang' : ' Durchgänge') + ': Januar ' + p(avgJan) + ', Februar ' + p(avgFeb) + '.',
          'The best ' + RTM.top + ' in January: January ' + p(t.jan) + ', February ' + p(t.feb) + ' (all desks on average ' + p(RTM.mean) + '). Over ' + runs + (runs === 1 ? ' run' : ' runs') + ': January ' + p(avgJan) + ', February ' + p(avgFeb) + '.');
      }
      goal.textContent = runs < GOAL
        ? L('Noch ' + (GOAL - runs) + '× simulieren bis zum Ziel.', (GOAL - runs) + ' more ' + (GOAL - runs === 1 ? 'run' : 'runs') + ' to reach the goal.')
        : L('Ziel erreicht.', 'Goal reached.');
    }
    draw();
  }

  SL.registerCardLesson({
    id: 'm3-fallen',
    area: AREA,
    level: 3,
    order: 5,
    title: L('Fallen der Regression', 'Pitfalls of regression'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L('<p>Deine Firma vergleicht 400 Quotier-Desks. Die 10 % mit der höchsten Fill-Rate im Januar bekommen einen Bonus. Wie schneiden genau diese Desks im Februar ab?</p>',
          '<p>Your firm compares 400 quoting desks. The 10% with the highest fill rate in January get a bonus. How do exactly these desks do in February?</p>'),
        options: [
          { value: 'same', label: L('Wieder so gut wie im Januar', 'As well as in January again'), why: L('Das wäre so, wenn die Januar-Zahl nur Können wäre. Steckt auch Glück darin?', 'That would be the case if the January figure were pure skill. Is there luck in it too?') },
          { value: 'between', label: L('Schlechter, aber noch über dem Durchschnitt', 'Worse, but still above average'), why: L('Ein starker Tipp – gleich prüfst du ihn in der Simulation.', 'A strong guess – you will check it in the simulation shortly.') },
          { value: 'average', label: L('Genau durchschnittlich', 'Exactly average'), why: L('Das wäre so, wenn die Januar-Zahl nur Glück wäre.', 'That would be the case if the January figure were pure luck.') }
        ],
        explain: L('<p>Die Antwort hängt davon ab, wie viel Können und wie viel Glück in einer Monatszahl steckt. Gleich mehr dazu.</p>',
          '<p>The answer depends on how much skill and how much luck is in a monthly figure. More on that shortly.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Zu den fünf Minuten aus Lektion 2 kommt eine Nachrichtenminute: Kaufüberhang 8 Lots, danach fiel der Kurs um 4 Ticks. Was passiert mit der Steigung der Kleinste-Quadrate-Geraden, wenn du diese Minute dazunimmst?</p>',
          '<p>A news minute joins the five minutes of lesson 2: net buying of 8 lots, after which the price fell by 4 ticks. What happens to the slope of the least-squares line when you include this minute?</p>'),
        widget: outlierPicture,
        options: [
          { value: 'flat', label: L('Sie wird viel flacher, vielleicht sogar negativ', 'It becomes much flatter, perhaps even negative') },
          { value: 'steep', label: L('Sie wird steiler', 'It becomes steeper'), why: L('Der Punkt liegt rechts weit unter der Geraden. Er zieht ihr rechtes Ende nach unten.', 'The dot lies far below the line on the right. It pulls the line’s right end down.') },
          { value: 'same', label: L('Kaum Änderung – es ist nur eine von sechs Minuten', 'Hardly any change – it is just one minute of six'), why: L('Weil die Residuen quadriert werden, wiegt ein weit entfernter Punkt sehr schwer, besonders weit rechts oder links.', 'Because the residuals are squared, a far-off dot weighs very heavily, especially far to the right or left.') }
        ],
        answer: 'flat',
        scaffold: {
          body: L('<p>Die Gerade geht immer durch das Zentrum (x̄, ȳ). Wohin wandert das Zentrum mit der neuen Minute?</p>', '<p>The line always passes through the centre (x̄, ȳ). Where does the centre move with the new minute?</p>'),
          options: [
            { value: 'rd', label: L('Nach rechts und nach unten', 'To the right and down') },
            { value: 'ru', label: L('Nach rechts und nach oben', 'To the right and up'), why: L('Die neue Minute hat y = −4, weit unter ȳ = 1.', 'The new minute has y = −4, far below ȳ = 1.') },
            { value: 'stay', label: L('Es bleibt, wo es ist', 'It stays where it is'), why: L('Ein neuer Punkt verschiebt beide Mittelwerte.', 'A new dot shifts both means.') }
          ],
          answer: 'rd',
          explain: L('Und die Gerade muss zusätzlich nahe an den Punkt (8, −4) heran.', 'And the line also has to get close to the dot (8, −4).')
        },
        explain: L(T`<p>Mit der Nachrichtenminute ist \(\hat\beta = ${tex(F5O.beta, 2)}\) statt \(${tex(F5_B)}\): Ein einziger <strong>Ausreißer</strong> dreht das Vorzeichen. Punkte weit links oder rechts haben die größte Hebelwirkung. Darum: Daten ansehen, Ausreißer verstehen (gehört eine Nachrichtenminute ins Modell?) und prüfen, ob das Ergebnis ohne sie hält.</p>`,
          T`<p>With the news minute, \(\hat\beta = ${tex(F5O.beta, 2)}\) instead of \(${tex(F5_B)}\): a single <strong>outlier</strong> flips the sign. Dots far to the left or right have the greatest leverage. So: look at the data, understand outliers (does a news minute belong in the model?) and check whether the result holds without them.</p>`)
      },
      {
        type: 'sim',
        body: L('<p>Im Modell hat jeder Desk ein festes Können, und jeden Monat kommt neues Glück dazu, gleich stark wie das Können. Orange sind die besten 10 % im Januar. Simuliere mindestens dreimal und vergleiche ihre Fill-Rate im Januar und im Februar.</p>',
          '<p>In the model each desk has a fixed skill, and each month new luck is added, as strong as the skill. Orange marks the best 10% in January. Simulate at least three times and compare their fill rate in January and in February.</p>'),
        widget: rtmSim,
        explain: L('<p>Lies unter dem Bild ab, wie die Januar-Besten im Februar abschneiden.</p>', '<p>Read off below the picture how the January best do in February.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L(`Simulation: ${RTM.n} Desks, Fill-Rate jedes Monats = Können + Glück, Mittel ${RTM.mean} %, Korrelation zwischen den Monaten ${num(RTM.rho)}; verglichen wurden die besten 10 % des Januars.`,
          `Simulation: ${RTM.n} desks, each month’s fill rate = skill + luck, mean ${RTM.mean}%, correlation between the months ${num(RTM.rho)}; the best 10% of January were compared.`),
        body: L('<p>Wie schnitten die Januar-Besten im Februar im Mittel ab?</p>', '<p>How did the January best do in February on average?</p>'),
        options: [
          { value: 'half', label: L('Schlechter, etwa auf halbem Weg zurück zum Mittel', 'Worse, about halfway back to the mean') },
          { value: 'same', label: L('Genauso gut wie im Januar', 'Just as well as in January'), why: L('Vergleiche die beiden Zahlen unter dem Bild: Der Februar-Wert liegt deutlich tiefer.', 'Compare the two numbers below the picture: the February value is clearly lower.') },
          { value: 'below', label: L('Unter dem Durchschnitt aller Desks', 'Below the average of all desks'), why: L(`Sie fielen zurück, aber nicht unter ${RTM.mean} %: Ihr Können bleibt.`, `They fell back, but not below ${RTM.mean}%: their skill remains.`) }
        ],
        answer: 'half',
        explain: L(T`<p>Die Besten im Januar hatten im Mittel Können <em>und</em> Glück. Das Können bleibt, das Glück nicht. Das heißt <strong>Regression zur Mitte</strong>: Bei \(|\rho| \lt 1\) liegt die Vorhersage der Regressionsgeraden, in Standardabweichungen gemessen, näher am Mittelwert als die Beobachtung.</p>`,
          T`<p>The January best had skill <em>and</em> luck on average. The skill stays, the luck does not. This is called <strong>regression to the mean</strong>: when \(|\rho| \lt 1\), the forecast of the regression line lies closer to the mean than the observation, measured in standard deviations.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Fill-Raten im Januar und Februar haben denselben Mittelwert und dieselbe Standardabweichung; ihre Korrelation ist \(\rho = ${tex(RTM.rho)}\). Nimm an, die erwartete Februar-Rate hängt linear von der Januar-Rate ab. Ein Desk lag im Januar ${RTM_Z} Standardabweichungen über dem Mittel. Wie viele Standardabweichungen über dem Mittel erwartest du ihn im Februar?</p>`,
          T`<p>Fill rates in January and February have the same mean and the same standard deviation; their correlation is \(\rho = ${tex(RTM.rho)}\). Assume the expected February rate depends linearly on the January rate. A desk was ${RTM_Z} standard deviations above the mean in January. How many standard deviations above the mean do you expect it to be in February?</p>`),
        answer: RTM_Z2,
        percentHint: false,
        mistakes: [
          { value: RTM_Z, message: L('Das hieße: kein Rückfall zur Mitte. Die Steigung ist ρ, nicht 1.', 'That would mean no fall back to the mean. The slope is ρ, not 1.') },
          { value: 0, message: L('Ganz zurück zur Mitte ginge es nur bei ρ = 0.', 'All the way back to the mean would only happen at ρ = 0.') },
          { value: round6(RTM.rho * RTM.rho * RTM_Z), message: L('Die Steigung ist ρ, nicht ρ².', 'The slope is ρ, not ρ².') }
        ],
        scaffold: {
          body: L(T`<p>Wie groß ist die Steigung \(\hat\beta = \rho\, s_y/s_x\) der Regression Februar auf Januar?</p>`, T`<p>What is the slope \(\hat\beta = \rho\, s_y/s_x\) of the regression of February on January?</p>`),
          options: [
            { value: 'rho', label: num(RTM.rho) },
            { value: 'one', label: '1', why: L('s_y/s_x ist 1, aber ρ nicht.', 's_y/s_x is 1, but ρ is not.') },
            { value: 'sq', label: num(RTM.rho * RTM.rho), why: L('Das ist ρ², das R² der Regression.', 'That is ρ², the R² of the regression.') }
          ],
          answer: 'rho',
          explain: L(T`Gleiche Standardabweichungen: \(\hat\beta = \rho = ${tex(RTM.rho)}\).`, T`Equal standard deviations: \(\hat\beta = \rho = ${tex(RTM.rho)}\).`)
        },
        explain: L(T`<p>Hängt der Erwartungswert linear ab, ist er die Regressionsgerade Februar auf Januar: \(\hat\beta = \rho \cdot 1 = ${tex(RTM.rho)}\), also \(${tex(RTM.rho)} \cdot ${RTM_Z} = ${tex(RTM_Z2)}\) Standardabweichung über dem Mittel, halber Weg zurück. Das folgt aus \(|\rho| \lt 1\) – kein Desk ist dafür „nachlässig geworden“. Ohne die Annahme liefert die Gerade nur die beste <em>lineare</em> Vorhersage; im Modell der Simulation (Können und Glück normalverteilt) ist sie zugleich der Erwartungswert.</p>`,
          T`<p>If the expectation depends linearly, it is the regression line of February on January: \(\hat\beta = \rho \cdot 1 = ${tex(RTM.rho)}\), so \(${tex(RTM.rho)} \cdot ${RTM_Z} = ${tex(RTM_Z2)}\) standard deviation above the mean, halfway back. This follows from \(|\rho| \lt 1\) – no desk had to “get lazy” for it. Without the assumption the line only gives the best <em>linear</em> forecast; in the model of the simulation (skill and luck normally distributed) it is also the expectation.</p>`)
      },
      {
        type: 'choice',
        given: L(`${RTM.n} Quotier-Desks; die 10 % mit der höchsten Fill-Rate im Januar bekamen einen Bonus.`, `${RTM.n} quoting desks; the 10% with the highest fill rate in January got a bonus.`),
        body: L('<p>Der Chef sieht, dass die Bonus-Desks im Februar zurückfallen, und vermutet: „Der Bonus macht sie bequem.“ Was spricht dagegen?</p>',
          '<p>The boss sees that the bonus desks fall back in February and suspects: “The bonus makes them complacent.” What speaks against that?</p>'),
        options: [
          { value: 'rtm', label: L('Der Rückfall entsteht schon durch die Auswahl nach einem Monat mit Glück – auch ohne Bonus', 'The fall back already arises from selecting on a month with luck – even without a bonus') },
          { value: 'none', label: L('Nichts – der Rückfall beweist die Vermutung', 'Nothing – the fall back proves the suspicion'), why: L('Die Simulation hatte gar keinen Bonus und zeigte denselben Rückfall.', 'The simulation had no bonus at all and showed the same fall back.') },
          { value: 'rho', label: L('Die Korrelation zwischen den Monaten ist zu hoch', 'The correlation between the months is too high'), why: L('Je höher die Korrelation, desto kleiner der Rückfall. Der Rückfall kommt daher, dass ρ kleiner als 1 ist.', 'The higher the correlation, the smaller the fall back. The fall back comes from ρ being below 1.') }
        ],
        answer: 'rtm',
        explain: L('<p>Regression zur Mitte wirkt sogar rückwärts: Die Besten des Februars waren im Januar im Mittel schlechter. Ob der Bonus wirkt, zeigt nur ein Vergleich mit ähnlich guten Desks ohne Bonus.</p>',
          '<p>Regression to the mean even works backwards: February’s best were worse in January on average. Whether the bonus has an effect can only be shown by comparing with similarly good desks without a bonus.</p>')
      },
      {
        type: 'choice',
        body: L(`<p>Die Kurse zweier Aktien aus verschiedenen Ländern, ohne jede Verbindung (hier unabhängig simuliert). Über 250 Tage korrelieren ihre <em>Kurse</em> mit ρ = ${num(WALKS.level, 2)}, ihre täglichen <em>Änderungen</em> nur mit ${num(WALKS.change, 2)}. Woher kommt die hohe Korrelation der Kurse?</p>`,
          `<p>The prices of two stocks from different countries, with no connection at all (here simulated independently). Over 250 days their <em>prices</em> correlate with ρ = ${num(WALKS.level, 2)}, their daily <em>changes</em> only with ${num(WALKS.change, 2)}. Where does the high correlation of the prices come from?</p>`),
        widget: walksPicture,
        options: [
          { value: 'trend', label: L('Beide sind zufällig in dieselbe Richtung gewandert – Zufallspfade erzeugen oft solche Scheinkorrelationen', 'Both happened to drift in the same direction – random paths often produce such spurious correlations') },
          { value: 'link', label: L('Die Aktien hängen doch zusammen', 'The stocks are linked after all'), why: L('Sie wurden unabhängig simuliert: Es gibt keinen Zusammenhang.', 'They were simulated independently: there is no link.') },
          { value: 'rare', label: L('Pech: So etwas passiert fast nie', 'Bad luck: this almost never happens'), why: L('Bei Irrfahrten (Prozesse 6) sind hohe Korrelationen der Niveaus häufig, weil jeder Pfad lange in eine Richtung wandern kann.', 'For random walks (Processes 6) high correlations of the levels are common, because each path can wander in one direction for a long time.') }
        ],
        answer: 'trend',
        explain: L('<p>Eine <strong>Scheinkorrelation</strong>: Zwei Irrfahrten, die zufällig beide steigen, sehen verbunden aus. Darum regressiert man Änderungen auf Änderungen, nicht Kurse auf Kurse – die Änderungen zeigen hier keinen Zusammenhang.</p>',
          '<p>A <strong>spurious correlation</strong>: two random walks that both happen to rise look connected. That is why one regresses changes on changes, not prices on prices – here the changes show no relation.</p>')
      },
      {
        type: 'choice',
        body: L('<p>An Tagen, an denen dein Desk viele Fills hat, schwankt der Kurs stärker (ρ = 0,6 über ein Jahr). Ein Kollege folgert: „Unsere Fills bewegen den Kurs.“ Was ist die naheliegendere Erklärung?</p>',
          '<p>On days when your desk gets many fills, the price moves more (ρ = 0.6 over a year). A colleague concludes: “Our fills move the price.” What is the more obvious explanation?</p>'),
        options: [
          { value: 'conf', label: L('Ein gemeinsamer Grund: An Nachrichtentagen wird mehr gehandelt, und der Kurs schwankt mehr', 'A common cause: on news days there is more trading, and the price moves more') },
          { value: 'cause', label: L('Der Kollege hat recht, ρ = 0,6 ist sehr hoch', 'The colleague is right; ρ = 0.6 is very high'), why: L('Auch eine hohe Korrelation sagt nichts über Ursache und Wirkung.', 'Even a high correlation says nothing about cause and effect.') },
          { value: 'reverse', label: L('Es ist umgekehrt: Kursschwankungen verursachen die Fills – das ist bewiesen', 'It is the other way round: price moves cause the fills – that is proven'), why: L('Möglich, aber die Korrelation allein beweist auch diese Richtung nicht.', 'Possible, but the correlation alone does not prove this direction either.') }
        ],
        answer: 'conf',
        explain: L('<p>Ein <strong>Störfaktor</strong> (Confounder) wie die Nachrichtenlage treibt beide Größen. Korrelation ist nicht Kausalität (Wahrscheinlichkeit 7). Eine Regression misst nur, wie die Größen zusammen auftreten.</p>',
          '<p>A <strong>confounder</strong> such as the news flow drives both quantities. Correlation is not causation (Probability 7). A regression only measures how the quantities occur together.</p>')
      },
      {
        type: 'number',
        body: L(T`<p>Ein Junior-Quant erklärt die Kursänderung der nächsten Minute mit ${OVER.k} Merkmalen, die in Wahrheit nichts vorhersagen, aus nur ${OVER.n} Minuten. Für \(k\) nutzlose Merkmale und \(n\) Datenpunkte ist das \(R^2\) in der Stichprobe im Mittel \(k/(n - 1)\). Welches \(R^2\) erwartest du?</p>`,
          T`<p>A junior quant explains the price change in the next minute with ${OVER.k} features that in truth predict nothing, from only ${OVER.n} minutes. For \(k\) useless features and \(n\) data points, the in-sample \(R^2\) is \(k/(n - 1)\) on average. What \(R^2\) do you expect?</p>`),
        answer: OVER_R2,
        mistakes: [{ value: 0, message: L('Nutzlose Merkmale erklären in der Stichprobe trotzdem etwas: Sie passen sich dem Rauschen an.', 'Useless features still explain something in the sample: they adapt to the noise.') }],
        explain: L(T`<p>\(${OVER.k}/${OVER.n - 1} = ${tex(OVER_R2)}\): Die Hälfte der Streuung scheint erklärt, obwohl nichts vorhersagbar ist. Das ist <strong>Überanpassung</strong>. Auf neuen Minuten (out-of-sample, Märkte 4) bricht so ein Modell ein. Faustregel: viel mehr Daten als Merkmale, und immer auf frischen Daten prüfen.</p>`,
          T`<p>\(${OVER.k}/${OVER.n - 1} = ${tex(OVER_R2)}\): half of the variation seems explained, although nothing is predictable. This is <strong>overfitting</strong>. On new minutes (out-of-sample, Markets 4) such a model collapses. Rule of thumb: far more data than features, and always check on fresh data.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Eine andere Regression erklärt die Kursänderung einer Minute mit dem Ungleichgewicht <em>derselben</em> Minute: R² = 0,6. Kannst du damit deine Quotes für diese Minute setzen?</p>',
          '<p>Another regression explains the price change of a minute with the imbalance of the <em>same</em> minute: R² = 0.6. Can you use it to set your quotes for that minute?</p>'),
        options: [
          { value: 'no', label: L('Nein: Das Ungleichgewicht kennst du erst am Ende der Minute, wenn der Kurs schon gelaufen ist', 'No: you only know the imbalance at the end of the minute, when the price has already moved') },
          { value: 'yes', label: L('Ja: R² = 0,6 ist hervorragend', 'Yes: R² = 0.6 is excellent'), why: L('Gute Passung nützt nichts, wenn die erklärende Größe zum Zeitpunkt der Entscheidung noch nicht bekannt ist.', 'A good fit is useless if the predictor is not yet known at the time of the decision.') },
          { value: 'half', label: L('Ja, aber nur die Hälfte des Effekts', 'Yes, but only half of the effect'), why: L('Es geht nicht um die Größe, sondern um den Zeitpunkt: Zum Quotieren fehlt dir die Zahl noch.', 'It is not about the size but the timing: when you quote, you do not have the number yet.') }
        ],
        answer: 'no',
        explain: L('<p>Das ist ein <strong>Look-ahead-Fehler</strong>: Die Regression benutzt Information, die es zum Handelszeitpunkt noch nicht gab. Für Quotes zählt nur, was das Ungleichgewicht der vergangenen Minute über die nächste verrät – meist viel weniger.</p>',
          '<p>This is a <strong>look-ahead bias</strong>: the regression uses information that did not exist yet at the time of trading. For quotes, only what the past minute’s imbalance reveals about the next one counts – usually much less.</p>')
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Der Tagesgewinn von Market-Making-Desks hat in zwei aufeinanderfolgenden Monaten jeweils den Mittelwert ${int(NH6.mean)} € und dieselbe Standardabweichung; die Korrelation zwischen den Monaten ist \(\rho = ${tex(NH6.rho)}\). Nimm an, der erwartete Februar-Gewinn hängt linear vom Januar-Gewinn ab. Ein Desk verdiente im Januar ${int(NH6.x)} € pro Tag. Was erwartest du für Februar?</p>`,
          T`<p>The daily profit of market-making desks has mean €${int(NH6.mean)} and the same standard deviation in each of two consecutive months; the correlation between the months is \(\rho = ${tex(NH6.rho)}\). Assume the expected February profit depends linearly on the January profit. A desk earned €${int(NH6.x)} per day in January. What do you expect for February?</p>`),
        answer: NH6_F,
        unit: L('€ pro Tag', '€ per day'),
        percentHint: false,
        mistakes: [
          { value: NH6.x, message: L('Das hieße ρ = 1: kein Rückfall zur Mitte.', 'That would mean ρ = 1: no fall back to the mean.') },
          { value: NH6.mean, message: L('Ganz zurück zum Mittel ginge es nur bei ρ = 0.', 'All the way back to the mean would only happen at ρ = 0.') },
          { value: round6(NH6.rho * NH6.x), message: L('Die Regression wirkt auf den Abstand vom Mittelwert: Mittel + ρ · (Januar − Mittel).', 'The regression acts on the distance from the mean: mean + ρ · (January − mean).') }
        ],
        explain: L(T`<p>Hängt der Erwartungswert linear ab, ist er die Regressionsgerade mit Steigung \(\rho\): \(${String(NH6.mean)} + ${tex(NH6.rho)} \cdot (${String(NH6.x)} - ${String(NH6.mean)}) = ${String(NH6_F)}\) € pro Tag. Nur ein Viertel des Vorsprungs bleibt erwartet.</p>`,
          T`<p>If the expectation depends linearly, it is the regression line with slope \(\rho\): \(${NH6.mean} + ${tex(NH6.rho)} \cdot (${NH6.x} - ${NH6.mean}) = ${NH6_F}\), so €${int(NH6_F)} per day. Only a quarter of the lead is expected to remain.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Eine Regression mit ${NH7.k} Merkmalen auf ${NH7.n} Minuten erreicht in der Stichprobe \(R^2 = 0{,}23\). Welches \(R^2\) hätten ${NH7.k} völlig nutzlose Merkmale im Mittel schon geliefert?</p>`,
          T`<p>A regression with ${NH7.k} features on ${NH7.n} minutes reaches \(R^2 = 0.23\) in the sample. What \(R^2\) would ${NH7.k} completely useless features have delivered on average already?</p>`),
        answer: NH7_R2,
        mistakes: [
          { value: 0, message: L('Auch nutzlose Merkmale passen sich in der Stichprobe dem Rauschen an.', 'Even useless features adapt to the noise in the sample.') },
          { value: 0.23, message: L('Das ist das beobachtete R². Gefragt ist, was reiner Zufall im Mittel liefert.', 'That is the observed R². The question asks what pure chance delivers on average.') }
        ],
        explain: L(T`<p>\(${NH7.k}/${NH7.n - 1} = ${tex(NH7_R2)}\). Das beobachtete \(R^2 = 0{,}23\) liegt kaum darüber – kein Beleg für echte Vorhersagekraft.</p>`,
          T`<p>\(${NH7.k}/${NH7.n - 1} = ${tex(NH7_R2)}\). The observed \(R^2 = 0.23\) is hardly above that – no evidence of real predictive power.</p>`)
      }
    ]
  });

  // =====================================================================
  // Practice tasks (difficulty 1–3)
  // =====================================================================

  // Draws until a condition holds; the fallback keeps every seed sensible.
  function until(draw, ok, fallback) {
    for (let i = 0; i < 200; i += 1) {
      const x = draw();
      if (ok(x)) return x;
    }
    return fallback;
  }

  // Difficulty 1

  function residualTask(rng) {
    let a, b, x, yhat, y, ans;
    do { // drawn again when the residual repeats a given number (a prediction of 0 would give e = y)
      a = rng.pick([-1, -0.5, 0, 0.5, 1]);
      b = rng.pick([0.2, 0.25, 0.4, 0.5, 0.6, 0.75, 0.8, 1.2, 1.5]);
      x = rng.pick([-6, -5, -4, -3, -2, 2, 3, 4, 5, 6, 8]);
      const e = rng.pick([0.5, 1, 1.5, 2, 2.5, 3]) * (rng.bernoulli(0.5) ? 1 : -1);
      yhat = round6(a + b * x);
      y = round6(yhat + e);
      ans = round6(y - yhat);
    } while ([a, b, x, y].some((v) => SL.ui.isCorrect(v, { answer: ans })));
    return {
      prompt: L(T`<p>Vereinfachtes Modell: Die Gerade \(\hat y = ${lineTex(a, b)}\) sagt die Kursänderung der nächsten Minute (Ticks) aus dem Orderflow-Ungleichgewicht \(x\) (Lots) voraus. Nach einer Minute mit \(x = ${tex(x)}\) Lots änderte sich der Kurs um \(y = ${tex(y)}\) Ticks. Wie groß ist das Residuum?</p>`,
        T`<p>Simplified model: the line \(\hat y = ${lineTex(a, b)}\) predicts the price change in the next minute (ticks) from the order-flow imbalance \(x\) (lots). After a minute with \(x = ${tex(x)}\) lots the price changed by \(y = ${tex(y)}\) ticks. What is the residual?</p>`),
      answer: ans,
      unit: TICKS,
      percentHint: false,
      hints: [L(T`Residuum = beobachtet minus vorhergesagt: \(e = y - \hat y\).`, T`Residual = observed minus predicted: \(e = y - \hat y\).`)],
      solution: L(T`\(\hat y = ${lineTex(a, b).replace('\\,x', ' \\cdot ' + texP(x))} = ${tex(yhat)}\), also \(e = ${tex(y)} - ${texP(yhat)} = ${tex(ans)}\) ${tickWord(ans)}.`,
        T`\(\hat y = ${lineTex(a, b).replace('\\,x', ' \\cdot ' + texP(x))} = ${tex(yhat)}\), so \(e = ${tex(y)} - ${texP(yhat)} = ${tex(ans)}\) ${tickWord(ans)}.`),
      mistakes: distinct(ans, [
        { value: -ans, message: L('Vorzeichen: e = y − ŷ, nicht ŷ − y.', 'Sign: e = y − ŷ, not ŷ − y.') },
        { value: yhat, message: L('Das ist die Vorhersage ŷ. Das Residuum ist y − ŷ.', 'That is the prediction ŷ. The residual is y − ŷ.') }
      ])
    };
  }

  function slopeCovTask(rng) {
    if (rng.bernoulli(0.5)) {
      const v = rng.pick([4, 9, 16, 25, 36, 64, 100]);
      const beta = rng.pick([0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5]);
      const cov = round6(beta * v);
      const ans = round6(cov / v);
      return {
        prompt: L(T`<p>Über einen Tag: Stichproben-Kovarianz von Ungleichgewicht \(x\) (Lots) und Kursänderung der nächsten Minute \(y\) (Ticks) \(\operatorname{Cov}(x, y) = ${tex(cov)}\), Stichprobenvarianz von \(x\): \(\operatorname{Var}(x) = ${v}\) (beide mit Teiler \(n - 1\)). Wie groß ist die Steigung \(\hat\beta\) der Regressionsgeraden?</p>`,
          T`<p>Over a day: sample covariance of the imbalance \(x\) (lots) and the next-minute price change \(y\) (ticks) \(\operatorname{Cov}(x, y) = ${tex(cov)}\), sample variance of \(x\): \(\operatorname{Var}(x) = ${v}\) (both with divisor \(n - 1\)). What is the slope \(\hat\beta\) of the regression line?</p>`),
        answer: ans,
        unit: PER_LOT,
        percentHint: false,
        hints: [L(T`\(\hat\beta = \operatorname{Cov}(x, y)/\operatorname{Var}(x)\), mit demselben Teiler oben und unten.`, T`\(\hat\beta = \operatorname{Cov}(x, y)/\operatorname{Var}(x)\), with the same divisor at the top and bottom.`)],
        solution: L(T`\(\hat\beta = ${tex(cov)}/${v} = ${tex(ans)}\) Ticks pro Lot.`, T`\(\hat\beta = ${tex(cov)}/${v} = ${tex(ans)}\) ticks per lot.`),
        mistakes: distinct(ans, [
          { value: round6(v / cov), message: L('Bruch umgedreht: die Varianz von x gehört in den Nenner.', 'Fraction upside down: the variance of x belongs in the denominator.') },
          { value: round6(cov / Math.sqrt(v)), message: L('Du hast durch die Standardabweichung geteilt. Die Steigung teilt durch die Varianz.', 'You divided by the standard deviation. The slope divides by the variance.') },
          { value: cov, message: L('Das ist die Kovarianz. Teile noch durch Var(x).', 'That is the covariance. Now divide by Var(x).') }
        ])
      };
    }
    const rho = rng.pick([0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5]);
    const sx = rng.pick([5, 10, 20, 25, 40, 50]);
    const sy = rng.pick([1, 1.5, 2, 2.5, 3, 4]);
    const ans = round6(rho * sy / sx);
    return {
      prompt: L(T`<p>Ungleichgewicht \(x\) und Kursänderung der nächsten Minute \(y\) haben die Korrelation \(\rho = ${tex(rho)}\); \(s_x = ${sx}\) Lots, \(s_y = ${tex(sy)}\) ${tickWord(sy)}. Wie groß ist die Steigung \(\hat\beta\) der Regression von \(y\) auf \(x\)?</p>`,
        T`<p>The imbalance \(x\) and the next-minute price change \(y\) have correlation \(\rho = ${tex(rho)}\); \(s_x = ${sx}\) lots, \(s_y = ${tex(sy)}\) ${tickWord(sy)}. What is the slope \(\hat\beta\) of the regression of \(y\) on \(x\)?</p>`),
      answer: ans,
      unit: PER_LOT,
      percentHint: false,
      hints: [L(T`\(\hat\beta = \rho\, s_y/s_x\).`, T`\(\hat\beta = \rho\, s_y/s_x\).`)],
      solution: L(T`\(\hat\beta = ${tex(rho)} \cdot ${tex(sy)}/${sx} = ${tex(ans)}\) Ticks pro Lot.`, T`\(\hat\beta = ${tex(rho)} \cdot ${tex(sy)}/${sx} = ${tex(ans)}\) ticks per lot.`),
      mistakes: distinct(ans, [
        { value: round6(rho * sx / sy), message: L('Verhältnis umgedreht: s_y/s_x, nicht s_x/s_y.', 'Ratio upside down: s_y/s_x, not s_x/s_y.') },
        { value: rho, message: L('Das ist ρ. Die Steigung braucht noch s_y/s_x.', 'That is ρ. The slope still needs s_y/s_x.') },
        { value: round6(sy / sx), message: L('Hier fehlt die Korrelation ρ.', 'The correlation ρ is missing here.') }
      ])
    };
  }

  function r2Task(rng) {
    if (rng.bernoulli(0.5)) {
      const rho = rng.pick([0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]) * (rng.bernoulli(0.4) ? -1 : 1);
      const ans = round6(rho * rho);
      return {
        prompt: L(T`<p>Ungleichgewicht und Kursänderung der nächsten Minute haben die Korrelation \(\rho = ${tex(rho)}\). Wie groß ist das \(R^2\) der Regression mit dem Ungleichgewicht als einziger erklärender Größe?</p>`,
          T`<p>The imbalance and the next-minute price change have correlation \(\rho = ${tex(rho)}\). What is the \(R^2\) of the regression with the imbalance as the only predictor?</p>`),
        answer: ans,
        hints: [L(T`Mit Achsenabschnitt und einer erklärenden Größe gilt \(R^2 = \rho^2\).`, T`With an intercept and one predictor, \(R^2 = \rho^2\).`)],
        solution: L(T`\(R^2 = \rho^2 = ${texP(rho)}^2 = ${tex(ans)}\).`, T`\(R^2 = \rho^2 = ${texP(rho)}^2 = ${tex(ans)}\).`),
        mistakes: distinct(ans, [
          { value: Math.abs(rho), message: L('Das ist |ρ|. R² ist das Quadrat.', 'That is |ρ|. R² is the square.') },
          rho < 0 ? { value: -ans, message: L('Ein Quadrat ist nie negativ.', 'A square is never negative.') } : null
        ])
      };
    }
    const r2 = rng.pick([0.01, 0.04, 0.09, 0.16, 0.25, 0.36, 0.49, 0.64, 0.81]);
    const neg = rng.bernoulli(0.4);
    const ans = round6((neg ? -1 : 1) * Math.sqrt(r2));
    return {
      prompt: L(T`<p>Eine Regression der Kursänderung der nächsten Minute auf das Ungleichgewicht hat \(R^2 = ${tex(r2)}\) und eine ${neg ? 'negative' : 'positive'} Steigung. Wie groß ist die Korrelation \(\rho\)?</p>`,
        T`<p>A regression of the next-minute price change on the imbalance has \(R^2 = ${tex(r2)}\) and a ${neg ? 'negative' : 'positive'} slope. What is the correlation \(\rho\)?</p>`),
      answer: ans,
      percentHint: false,
      hints: [L(T`\(R^2 = \rho^2\); das Vorzeichen von \(\rho\) ist das der Steigung.`, T`\(R^2 = \rho^2\); the sign of \(\rho\) is that of the slope.`)],
      solution: L(T`\(|\rho| = \sqrt{${tex(r2)}} = ${tex(Math.abs(ans))}\), mit dem Vorzeichen der Steigung: \(\rho = ${tex(ans)}\).`, T`\(|\rho| = \sqrt{${tex(r2)}} = ${tex(Math.abs(ans))}\), with the sign of the slope: \(\rho = ${tex(ans)}\).`),
      mistakes: distinct(ans, [
        { value: (neg ? -1 : 1) * r2, message: L('Das ist R² selbst. ρ ist die Wurzel daraus.', 'That is R² itself. ρ is its square root.') },
        { value: -ans, message: L('Das Vorzeichen von ρ folgt der Steigung.', 'The sign of ρ follows the slope.') }
      ])
    };
  }

  function interceptTask(rng) {
    const c = until(() => {
      const xbar = rng.pick([-4, -3, -2, -1, 1, 2, 3, 4, 5, 6]);
      const ybar = rng.pick([-1, -0.5, 0.5, 1, 1.5, 2]);
      const beta = rng.pick([0.2, 0.25, 0.4, 0.5, 0.6, 0.75, 1.2]);
      return { xbar, ybar, beta, ans: round6(ybar - beta * xbar) };
    }, (c) => Math.abs(c.ans) >= 0.05 && ![c.xbar, c.ybar, c.beta].some((v) => SL.ui.isCorrect(v, { answer: c.ans })), // not a repeat of a given number
    { xbar: 2, ybar: 1, beta: 0.25, ans: 0.5 });
    return {
      prompt: L(T`<p>Über einen Tag: mittleres Ungleichgewicht \(\bar x = ${tex(c.xbar)}\) Lots, mittlere Kursänderung der nächsten Minute \(\bar y = ${tex(c.ybar)}\) ${tickWord(c.ybar)}, Steigung der Kleinste-Quadrate-Geraden \(\hat\beta = ${tex(c.beta)}\) Ticks pro Lot. Wie groß ist der Achsenabschnitt \(\hat\alpha\)?</p>`,
        T`<p>Over a day: average imbalance \(\bar x = ${tex(c.xbar)}\) lots, average next-minute price change \(\bar y = ${tex(c.ybar)}\) ${tickWord(c.ybar)}, slope of the least-squares line \(\hat\beta = ${tex(c.beta)}\) ticks per lot. What is the intercept \(\hat\alpha\)?</p>`),
      answer: c.ans,
      unit: TICKS,
      percentHint: false,
      hints: [L(T`Die Gerade geht durch \((\bar x, \bar y)\): \(\hat\alpha = \bar y - \hat\beta\,\bar x\).`, T`The line passes through \((\bar x, \bar y)\): \(\hat\alpha = \bar y - \hat\beta\,\bar x\).`)],
      solution: L(T`\(\hat\alpha = ${tex(c.ybar)} - ${tex(c.beta)} \cdot ${texP(c.xbar)} = ${tex(c.ans)}\) ${tickWord(c.ans)}.`, T`\(\hat\alpha = ${tex(c.ybar)} - ${tex(c.beta)} \cdot ${texP(c.xbar)} = ${tex(c.ans)}\) ${tickWord(c.ans)}.`),
      mistakes: distinct(c.ans, [
        { value: round6(c.ybar + c.beta * c.xbar), message: L('Vorzeichen: ȳ − β̂·x̄, nicht plus.', 'Sign: ȳ − β̂·x̄, not plus.') },
        { value: c.ybar, message: L('Das ist ȳ. Zieh noch β̂·x̄ ab.', 'That is ȳ. Now subtract β̂·x̄.') },
        { value: -c.ans, message: L('Andersherum: ȳ − β̂·x̄.', 'The other way round: ȳ − β̂·x̄.') }
      ])
    };
  }

  // Difficulty 2

  const DEV_SETS = [[-2, -1, 0, 1, 2], [-3, -1, 1, 3], [-2, -1, 1, 2], [-4, -2, 0, 2, 4]];

  function slopeDataTask(rng) {
    const dx = rng.pick(DEV_SETS);
    const n = dx.length;
    const xbar = rng.int(0, 4);
    const ybar = rng.int(-1, 2);
    const dy = until(() => {
      const d = [];
      for (let i = 0; i < n - 1; i += 1) d.push(rng.int(-3, 3));
      d.push(-sum(d));
      return d;
    }, (d) => Math.abs(d[n - 1]) <= 4 && sum(d.map((v, i) => v * dx[i])) / Math.sqrt(sum(dx.map(sq)) * sum(d.map(sq))) >= 0.6, dx.map((v) => v));
    const xs = dx.map((v) => xbar + v);
    const ys = dy.map((v) => ybar + v);
    const f = fit(xs, ys);
    const sxy = round6(f.sxy);
    const sxx = round6(f.sxx);
    const ans = round6(sxy / sxx);
    const origin = round6(sum(xs.map((x, i) => x * ys[i])) / sum(xs.map(sq)));
    return {
      prompt: L(`<p>${n} Minuten Orderflow: Ungleichgewicht x und Kursänderung der jeweils nächsten Minute y.</p>`, `<p>${n} minutes of order flow: imbalance x and the price change in the following minute y.</p>`) +
        minuteTable(xs, ys) + L('<p>Wie groß ist die Steigung \\(\\hat\\beta\\) der Kleinste-Quadrate-Geraden?</p>', '<p>What is the slope \\(\\hat\\beta\\) of the least-squares line?</p>'),
      answer: ans,
      unit: PER_LOT,
      percentHint: false,
      hints: [
        L(T`Erst die Mittelwerte \(\bar x\) und \(\bar y\), dann die Abweichungen davon.`, T`First the means \(\bar x\) and \(\bar y\), then the deviations from them.`),
        L(T`\(\hat\beta = \sum (x_i - \bar x)(y_i - \bar y) / \sum (x_i - \bar x)^2\).`, T`\(\hat\beta = \sum (x_i - \bar x)(y_i - \bar y) / \sum (x_i - \bar x)^2\).`)
      ],
      solution: L(T`\(\bar x = ${tex(f.xbar)}\), \(\bar y = ${tex(f.ybar)}\); Abweichungen \(${texList(dx)}\) und \(${texList(dy)}\). \(\sum (x_i - \bar x)(y_i - \bar y) = ${tex(sxy)}\), \(\sum (x_i - \bar x)^2 = ${tex(sxx)}\), also \(\hat\beta = ${tex(sxy)}/${tex(sxx)} = ${tex(ans)}\) ${tickWord(ans)} pro Lot.`,
        T`\(\bar x = ${tex(f.xbar)}\), \(\bar y = ${tex(f.ybar)}\); deviations \(${texList(dx)}\) and \(${texList(dy)}\). \(\sum (x_i - \bar x)(y_i - \bar y) = ${tex(sxy)}\), \(\sum (x_i - \bar x)^2 = ${tex(sxx)}\), so \(\hat\beta = ${tex(sxy)}/${tex(sxx)} = ${tex(ans)}\) ${tickWord(ans)} per lot.`),
      mistakes: distinct(ans, [
        { value: sxy, message: L('Das ist erst Σ(x − x̄)(y − ȳ). Teile noch durch Σ(x − x̄)².', 'That is only Σ(x − x̄)(y − ȳ). Now divide by Σ(x − x̄)².') },
        { value: round6(sxx / sxy), message: L('Bruch umgedreht.', 'Fraction upside down.') },
        { value: origin, message: L('Das ist Σxy/Σx², ohne die Mittelwerte abzuziehen.', 'That is Σxy/Σx², without subtracting the means.') }
      ])
    };
  }

  function r2SumsTask(rng) {
    if (rng.bernoulli(0.5)) {
      const sst = rng.pick([20, 40, 50, 80, 100, 200, 250]);
      const r2 = rng.pick([0.05, 0.1, 0.2, 0.25, 0.4, 0.5, 0.6, 0.75, 0.8]);
      const ssr = round6((1 - r2) * sst);
      const ans = round6(1 - ssr / sst);
      return {
        prompt: L(T`<p>Ohne Gerade ist die Summe der quadrierten Abweichungen der Kursänderungen \(\sum (y_i - \bar y)^2 = ${sst}\); die Regressionsgerade auf das Ungleichgewicht lässt \(\sum e_i^2 = ${tex(ssr)}\) übrig. Wie groß ist \(R^2\)?</p>`,
          T`<p>Without a line, the sum of squared deviations of the price changes is \(\sum (y_i - \bar y)^2 = ${sst}\); the regression line on the imbalance leaves \(\sum e_i^2 = ${tex(ssr)}\). What is \(R^2\)?</p>`),
        answer: ans,
        hints: [L(T`\(R^2 = 1 - \sum e_i^2 / \sum (y_i - \bar y)^2\).`, T`\(R^2 = 1 - \sum e_i^2 / \sum (y_i - \bar y)^2\).`)],
        solution: L(T`\(R^2 = 1 - ${tex(ssr)}/${sst} = 1 - ${tex(round6(ssr / sst))} = ${tex(ans)}\).`, T`\(R^2 = 1 - ${tex(ssr)}/${sst} = 1 - ${tex(round6(ssr / sst))} = ${tex(ans)}\).`),
        mistakes: distinct(ans, [
          { value: round6(ssr / sst), message: L('Das ist der unerklärte Anteil. R² ist 1 minus diesen Anteil.', 'That is the unexplained share. R² is 1 minus this share.') },
          { value: round6(sst / ssr), message: L('Bruch umgedreht – R² liegt zwischen 0 und 1.', 'Fraction upside down – R² lies between 0 and 1.') }
        ])
      };
    }
    let sy, r2, ans;
    do { // drawn again when the answer repeats a given number (1.5 · √0.25 = 0.75 = R²)
      sy = rng.pick([1, 1.5, 2, 2.5, 3, 4, 5]);
      r2 = rng.pick([0.19, 0.36, 0.51, 0.64, 0.75, 0.84, 0.91]);
      ans = round6(sy * Math.sqrt(1 - r2));
    } while ([sy, r2].some((v) => SL.ui.isCorrect(v, { answer: ans })));
    return {
      prompt: L(T`<p>Die Kursänderung der nächsten Minute schwankt mit \(s_y = ${tex(sy)}\) ${tickWord(sy)}. Die Regression auf das Ungleichgewicht hat \(R^2 = ${tex(r2)}\). Wie groß ist ungefähr die Standardabweichung der Residuen?</p>`,
        T`<p>The next-minute price change varies with \(s_y = ${tex(sy)}\) ${tickWord(sy)}. The regression on the imbalance has \(R^2 = ${tex(r2)}\). Roughly what is the standard deviation of the residuals?</p>`),
      answer: ans,
      unit: TICKS,
      percentHint: false,
      hints: [L(T`Unerklärt bleibt der Anteil \(1 - R^2\) der <em>Varianz</em> \(s_y^2\).`, T`The share \(1 - R^2\) of the <em>variance</em> \(s_y^2\) stays unexplained.`)],
      solution: L(T`Unerklärte Varianz \(${tex(sy)}^2 \cdot (1 - ${tex(r2)}) = ${tex(round6(sy * sy * (1 - r2)))}\), Wurzel: \(${tex(ans)}\) Ticks.`,
        T`Unexplained variance \(${tex(sy)}^2 \cdot (1 - ${tex(r2)}) = ${tex(round6(sy * sy * (1 - r2)))}\), square root: \(${tex(ans)}\) ticks.`),
      mistakes: distinct(ans, [
        { value: round6(sy * sy * (1 - r2)), message: L('Das ist die unerklärte Varianz. Zieh noch die Wurzel.', 'That is the unexplained variance. Now take the square root.') },
        { value: round6(sy * (1 - r2)), message: L('Die Wurzel gehört auch über 1 − R².', 'The root also applies to 1 − R².') },
        { value: round6(sy * Math.sqrt(r2)), message: L('Das ist der erklärte Teil.', 'That is the explained part.') }
      ])
    };
  }

  // Pieces of the standard error s_e/(s_x·√(n − 1)) with √(n − 1) a whole number;
  // n ≥ 50, so that 1.96 stays close to the threshold of the t-distribution with n − 2 degrees of freedom.
  function sePieces(rng) {
    const root = rng.pick([7, 8, 10, 12, 15, 20, 25, 30]);
    const se = rng.pick([1, 1.5, 2, 2.5, 3, 4]);
    const sx = rng.pick([2, 4, 5, 8, 10, 20]);
    return { n: root * root + 1, root, se, sx, SE: se / (sx * root) };
  }

  function seTask(rng) {
    const p = sePieces(rng);
    const ans = round6(p.SE);
    return {
      prompt: L(T`<p>Eine Regression der Kursänderung der nächsten Minute auf das Ungleichgewicht über \(n = ${String(p.n)}\) Minuten: Standardabweichung der Residuen \(s_e = ${tex(p.se)}\) ${tickWord(p.se)}, Stichproben-Standardabweichung des Ungleichgewichts \(s_x = ${p.sx}\) Lots. Wie groß ist der Standardfehler der Steigung?</p>`,
        T`<p>A regression of the next-minute price change on the imbalance over \(n = ${String(p.n)}\) minutes: standard deviation of the residuals \(s_e = ${tex(p.se)}\) ${tickWord(p.se)}, sample standard deviation of the imbalance \(s_x = ${p.sx}\) lots. What is the standard error of the slope?</p>`),
      answer: ans,
      unit: PER_LOT,
      percentHint: false,
      hints: [L(T`\(\operatorname{SE}(\hat\beta) = s_e/(s_x\sqrt{n - 1})\).`, T`\(\operatorname{SE}(\hat\beta) = s_e/(s_x\sqrt{n - 1})\).`)],
      solution: L(T`\(\sqrt{${String(p.n - 1)}} = ${p.root}\), also \(\operatorname{SE} = \tfrac{${tex(p.se)}}{${p.sx} \cdot ${p.root}} \approx ${tex(ans, 5)}\) Ticks pro Lot.`,
        T`\(\sqrt{${String(p.n - 1)}} = ${p.root}\), so \(\operatorname{SE} = \tfrac{${tex(p.se)}}{${p.sx} \cdot ${p.root}} \approx ${tex(ans, 5)}\) ticks per lot.`),
      mistakes: distinct(ans, [
        { value: round6(p.se / (p.sx * (p.n - 1))), message: L('Im Nenner steht √(n − 1), nicht n − 1.', 'The denominator holds √(n − 1), not n − 1.') },
        { value: round6(p.se / p.sx), message: L('Hier fehlt √(n − 1).', '√(n − 1) is missing here.') },
        { value: round6(p.sx / (p.se * p.root)), message: L('s_e und s_x vertauscht.', 's_e and s_x swapped.') }
      ])
    };
  }

  function tStatTask(rng) {
    const c = until(() => {
      const p = sePieces(rng);
      const t = rng.pick([0.8, 1.2, 1.5, 1.8, 2.2, 2.5, 3, 3.5, 4.5]);
      const beta = Math.round(t * p.SE * 1e4) / 1e4;
      return Object.assign(p, { beta });
    }, (p) => p.beta >= 0.001 && ![p.se, p.sx, p.beta].some((v) => SL.ui.isCorrect(v, { answer: p.beta / p.SE })), // t must not repeat s_e
    { n: 101, root: 10, se: 2, sx: 5, SE: 0.04, beta: 0.1 });
    const ans = round6(c.beta / c.SE);
    return {
      prompt: L(T`<p>Regression der Kursänderung der nächsten Minute auf das Ungleichgewicht über \(n = ${String(c.n)}\) Minuten: \(\hat\beta = ${tex(c.beta)}\) Ticks pro Lot, \(s_e = ${tex(c.se)}\) ${tickWord(c.se)}, \(s_x = ${c.sx}\) Lots. Wie groß ist der t-Wert der Steigung?</p>`,
        T`<p>Regression of the next-minute price change on the imbalance over \(n = ${String(c.n)}\) minutes: \(\hat\beta = ${tex(c.beta)}\) ticks per lot, \(s_e = ${tex(c.se)}\) ${tickWord(c.se)}, \(s_x = ${c.sx}\) lots. What is the t-statistic of the slope?</p>`),
      answer: ans,
      percentHint: false,
      hints: [
        L(T`Zuerst \(\operatorname{SE}(\hat\beta) = s_e/(s_x\sqrt{n - 1})\).`, T`First \(\operatorname{SE}(\hat\beta) = s_e/(s_x\sqrt{n - 1})\).`),
        L(T`Dann \(t = \hat\beta/\operatorname{SE}(\hat\beta)\).`, T`Then \(t = \hat\beta/\operatorname{SE}(\hat\beta)\).`)
      ],
      solution: L(T`\(\operatorname{SE} = \tfrac{${tex(c.se)}}{${c.sx} \cdot ${c.root}} \approx ${tex(c.SE, 5)}\), \(t = ${tex(c.beta)}/${tex(c.SE, 5)} \approx ${tex(ans, 3)}\).` + (ans > Z95 ? ' Über 1,96: zum Niveau 5 % signifikant.' : ' Unter 1,96: zum Niveau 5 % nicht signifikant – die Daten reichen nicht als Beleg für einen Zusammenhang.'),
        T`\(\operatorname{SE} = \tfrac{${tex(c.se)}}{${c.sx} \cdot ${c.root}} \approx ${tex(c.SE, 5)}\), \(t = ${tex(c.beta)}/${tex(c.SE, 5)} \approx ${tex(ans, 3)}\).` + (ans > Z95 ? ' Above 1.96: significant at the 5% level.' : ' Below 1.96: not significant at the 5% level – the data are not enough to show a relation.')),
      mistakes: distinct(ans, [
        { value: round6(c.beta / c.se), message: L('Du hast durch s_e geteilt. Der Standardfehler der Steigung ist s_e/(s_x√(n − 1)).', 'You divided by s_e. The standard error of the slope is s_e/(s_x√(n − 1)).') },
        { value: round6(c.beta * c.sx / c.se), message: L('Hier fehlt √(n − 1) im Standardfehler.', '√(n − 1) is missing from the standard error.') },
        { value: round6(c.SE / c.beta), message: L('Bruch umgedreht: t = β̂/SE.', 'Fraction upside down: t = β̂/SE.') }
      ])
    };
  }

  function overfitTask(rng) {
    const n1 = rng.pick([50, 80, 100, 120, 200, 400]);
    const k = rng.pick([5, 10, 20, 25, 40].filter((v) => v <= n1 / 2));
    const ans = round6(k / n1);
    const seen = round6(Math.min(0.95, ans + rng.pick([0.02, 0.05, 0.1, 0.2])));
    return {
      prompt: L(T`<p>Eine Regression der Kursänderung der nächsten Minute auf ${k} Merkmale erreicht über ${int(n1 + 1)} Minuten in der Stichprobe \(R^2 = ${tex(seen)}\). Welches \(R^2\) hätten ${k} Merkmale ohne jede Vorhersagekraft im Mittel schon geliefert?</p>`,
        T`<p>A regression of the next-minute price change on ${k} features reaches \(R^2 = ${tex(seen)}\) in the sample over ${int(n1 + 1)} minutes. What \(R^2\) would ${k} features without any predictive power have delivered on average already?</p>`),
      answer: ans,
      hints: [L(T`Für \(k\) nutzlose Merkmale und \(n\) Datenpunkte ist das \(R^2\) in der Stichprobe im Mittel \(k/(n - 1)\).`, T`For \(k\) useless features and \(n\) data points, the in-sample \(R^2\) is \(k/(n - 1)\) on average.`)],
      solution: L(T`\(${k}/${String(n1)} = ${tex(ans)}\). Das beobachtete \(R^2 = ${tex(seen)}\) ist daran zu messen – und erst auf frischen Daten zu glauben.`,
        T`\(${k}/${String(n1)} = ${tex(ans)}\). The observed \(R^2 = ${tex(seen)}\) has to be measured against that – and only believed on fresh data.`),
      mistakes: distinct(ans, [
        { value: 0, message: L('Auch nutzlose Merkmale passen sich in der Stichprobe dem Rauschen an.', 'Even useless features adapt to the noise in the sample.') },
        { value: seen, message: L('Das ist das beobachtete R². Gefragt ist, was reiner Zufall im Mittel liefert.', 'That is the observed R². The question asks what pure chance delivers on average.') }
      ])
    };
  }

  // Difficulty 3

  function ciTask(rng) {
    const c = until(() => {
      const p = sePieces(rng);
      const t = rng.pick([1.2, 1.5, 2.5, 3, 4, 5]);
      const beta = Math.round(t * p.SE * 1e4) / 1e4;
      return Object.assign(p, { beta, lower: rng.bernoulli(0.6) });
    }, (p) => p.beta >= 0.001 && Math.abs(p.beta - Z95 * p.SE) > 0.2 * p.SE &&
      // the bound must not repeat a given number (0.9557 next to the 95% of the question)
      ![p.beta, p.se, 0.95].some((v) => SL.ui.isCorrect(v, { answer: round6(p.lower ? p.beta - Z95 * p.SE : p.beta + Z95 * p.SE) })),
    { n: 101, root: 10, se: 2, sx: 5, SE: 0.04, beta: 0.1, lower: true });
    const half = c.SE * Z95;
    const ans = round6(c.lower ? c.beta - half : c.beta + half);
    const side = c.lower ? L('untere', 'lower') : L('obere', 'upper');
    return {
      prompt: L(T`<p>Aus \(n = ${String(c.n)}\) Minuten: \(\hat\beta = ${tex(c.beta)}\) Ticks pro Lot, \(s_e = ${tex(c.se)}\) ${tickWord(c.se)}, \(s_x = ${c.sx}\) Lots. Wo liegt die <strong>${side}</strong> Grenze des 95-%-Konfidenzintervalls der Steigung in der Normalnäherung?</p>`,
        T`<p>From \(n = ${String(c.n)}\) minutes: \(\hat\beta = ${tex(c.beta)}\) ticks per lot, \(s_e = ${tex(c.se)}\) ${tickWord(c.se)}, \(s_x = ${c.sx}\) lots. Where is the <strong>${side}</strong> end of the 95% confidence interval of the slope in the normal approximation?</p>`),
      answer: ans,
      unit: PER_LOT,
      percentHint: false,
      hints: [
        L(T`\(\operatorname{SE}(\hat\beta) = s_e/(s_x\sqrt{n - 1})\).`, T`\(\operatorname{SE}(\hat\beta) = s_e/(s_x\sqrt{n - 1})\).`),
        L(T`Intervall: \(\hat\beta \pm 1{,}96 \cdot \operatorname{SE}\).`, T`Interval: \(\hat\beta \pm 1.96 \cdot \operatorname{SE}\).`)
      ],
      solution: L(T`\(\operatorname{SE} = \tfrac{${tex(c.se)}}{${c.sx} \cdot ${c.root}} \approx ${tex(c.SE, 5)}\), \(1{,}96 \cdot \operatorname{SE} \approx ${tex(half, 5)}\), also \(${tex(c.beta)} ${c.lower ? '-' : '+'} ${tex(half, 5)} \approx ${tex(ans, 5)}\).` + (c.beta - half < 0 ? ' Das Intervall enthält die 0.' : ' Das Intervall enthält die 0 nicht.'),
        T`\(\operatorname{SE} = \tfrac{${tex(c.se)}}{${c.sx} \cdot ${c.root}} \approx ${tex(c.SE, 5)}\), \(1.96 \cdot \operatorname{SE} \approx ${tex(half, 5)}\), so \(${tex(c.beta)} ${c.lower ? '-' : '+'} ${tex(half, 5)} \approx ${tex(ans, 5)}\).` + (c.beta - half < 0 ? ' The interval contains 0.' : ' The interval does not contain 0.')),
      mistakes: distinct(ans, [
        { value: round6(c.lower ? c.beta - c.SE : c.beta + c.SE), message: L('Das ist nur ein Standardfehler Abstand. Für 95 % sind es 1,96.', 'That is only one standard error away. For 95% it is 1.96.') },
        { value: round6(c.lower ? c.beta + half : c.beta - half), message: L('Das ist die andere Grenze.', 'That is the other end.') },
        { value: round6(c.lower ? c.beta - Z95 * c.se : c.beta + Z95 * c.se), message: L('Du hast s_e statt des Standardfehlers der Steigung genommen.', 'You used s_e instead of the standard error of the slope.') }
      ])
    };
  }

  function sampleSizeTask(rng) {
    if (rng.bernoulli(0.5)) {
      const c = until(() => {
        const k = rng.pick([10, 12, 15, 20, 25, 30, 40]);
        const se = rng.pick([1, 1.5, 2, 2.5, 3, 4]);
        const sx = rng.pick([2, 4, 5, 8, 10]);
        return { k, se, sx, target: round6(se / (sx * k)) };
      }, (c) => Math.abs(c.target * 1e4 - Math.round(c.target * 1e4)) < 1e-6, { k: 20, se: 2, sx: 5, target: 0.02 });
      const ans = c.k * c.k + 1;
      return {
        prompt: L(T`<p>Du willst die Steigung der Kursänderung auf das Ungleichgewicht mit einem Standardfehler von höchstens \(${tex(c.target)}\) Ticks pro Lot schätzen. Erfahrungsgemäß ist \(s_e = ${tex(c.se)}\) ${tickWord(c.se)} und \(s_x = ${c.sx}\) Lots. Wie viele Minuten brauchst du mindestens?</p>`,
          T`<p>You want to estimate the slope of the price change on the imbalance with a standard error of at most \(${tex(c.target)}\) ticks per lot. From experience \(s_e = ${tex(c.se)}\) ${tickWord(c.se)} and \(s_x = ${c.sx}\) lots. How many minutes do you need at least?</p>`),
        answer: ans,
        tol: COUNT,
        percentHint: false,
        unit: MINUTES,
        hints: [
          L(T`Löse \(s_e/(s_x\sqrt{n - 1}) = ${tex(c.target)}\) nach \(\sqrt{n - 1}\) auf.`, T`Solve \(s_e/(s_x\sqrt{n - 1}) = ${tex(c.target)}\) for \(\sqrt{n - 1}\).`),
          L('Dann quadrieren und 1 dazuzählen.', 'Then square and add 1.')
        ],
        solution: L(T`\(\sqrt{n - 1} = \tfrac{${tex(c.se)}}{${c.sx} \cdot ${tex(c.target)}} = ${c.k}\), also \(n - 1 = ${c.k * c.k}\) und \(n = ${String(ans)}\) Minuten.`,
          T`\(\sqrt{n - 1} = \tfrac{${tex(c.se)}}{${c.sx} \cdot ${tex(c.target)}} = ${c.k}\), so \(n - 1 = ${c.k * c.k}\) and \(n = ${String(ans)}\) minutes.`),
        mistakes: distinct(ans, [
          { value: c.k * c.k, message: L('Das ist n − 1. Die Anzahl der Minuten ist eins mehr.', 'That is n − 1. The number of minutes is one more.') },
          { value: c.k, message: L('Das ist √(n − 1). Quadriere noch.', 'That is √(n − 1). Now square it.') },
          { value: c.k + 1, message: L('Erst quadrieren, dann 1 dazuzählen.', 'Square first, then add 1.') }
        ])
      };
    }
    const r0 = rng.pick([5, 8, 10, 12, 15, 20]);
    const n0 = r0 * r0 + 1;
    const m = rng.pick([2, 3, 4]);
    const ans = (n0 - 1) * m * m + 1;
    const word = { 2: 'halbieren', 3: 'dritteln', 4: 'vierteln' }[m];
    const goalEn = { 2: 'halve its standard error', 3: 'cut its standard error to a third', 4: 'cut its standard error to a quarter' }[m];
    return {
      prompt: L(`<p>Aus ${int(n0)} Minuten hast du die Steigung der Kursänderung auf das Ungleichgewicht geschätzt. Du willst ihren Standardfehler ${word}, bei gleichem s<sub>e</sub> und s<sub>x</sub>. Wie viele Minuten brauchst du?</p>`,
        `<p>You estimated the slope of the price change on the imbalance from ${int(n0)} minutes. You want to ${goalEn}, with the same s<sub>e</sub> and s<sub>x</sub>. How many minutes do you need?</p>`),
      answer: ans,
      tol: COUNT,
      percentHint: false,
      unit: MINUTES,
      hints: [L(T`Der Standardfehler fällt mit \(1/\sqrt{n - 1}\).`, T`The standard error falls like \(1/\sqrt{n - 1}\).`)],
      solution: L(T`Den Standardfehler durch ${m} zu teilen verlangt das \(${m}^2 = ${m * m}\)-Fache von \(n - 1\): \(${String(n0 - 1)} \cdot ${m * m} = ${String(ans - 1)}\), also \(n = ${String(ans)}\).`,
        T`Dividing the standard error by ${m} requires \(${m}^2 = ${m * m}\) times \(n - 1\): \(${String(n0 - 1)} \cdot ${m * m} = ${String(ans - 1)}\), so \(n = ${String(ans)}\).`),
      mistakes: distinct(ans, [
        { value: (n0 - 1) * m + 1, message: L(T`Der Standardfehler fällt mit der Wurzel: \(${m}\)-mal genauer braucht \(${m * m}\)-mal so viel.`, T`The standard error falls with the square root: \(${m}\) times more precise needs \(${m * m}\) times as much.`) },
        { value: n0 * m * m, message: L('Das Vielfache gilt für n − 1, nicht für n.', 'The multiple applies to n − 1, not to n.') },
        { value: ans - 1, message: L('Das ist n − 1. Die Anzahl der Minuten ist eins mehr.', 'That is n − 1. The number of minutes is one more.') }
      ])
    };
  }

  function meanRevTask(rng) {
    // A first month far above or below the mean, but still a profit.
    const { mu, sd, rho, x } = until(() => {
      const m = rng.pick([500, 800, 1000, 1200, 1500]);
      const s = rng.pick([200, 300, 400, 500]);
      return { mu: m, sd: s, rho: rng.pick([0.2, 0.25, 0.3, 0.4, 0.5, 0.6]), x: m + rng.pick([1.5, 2, 2.5, 3, -1.5, -2]) * s };
    }, (c) => c.x >= 100, { mu: 1000, sd: 400, rho: 0.25, x: 1800 });
    const ans = round6(mu + rho * (x - mu));
    return {
      prompt: L(T`<p>Der Tagesgewinn von Market-Making-Desks hat in zwei aufeinanderfolgenden Monaten jeweils den Mittelwert ${int(mu)} € und die Standardabweichung ${sd} €; die Korrelation zwischen den Monaten ist \(\rho = ${tex(rho)}\). Nimm an, der erwartete Gewinn des zweiten Monats hängt linear von dem des ersten ab. Ein Desk kam im ersten Monat auf ${int(x)} € pro Tag. Was erwartest du für den zweiten Monat?</p>`,
        T`<p>The daily profit of market-making desks has mean €${int(mu)} and standard deviation €${sd} in each of two consecutive months; the correlation between the months is \(\rho = ${tex(rho)}\). Assume the expected profit of the second month depends linearly on that of the first. A desk made €${int(x)} per day in the first month. What do you expect for the second month?</p>`),
      answer: ans,
      unit: L('€ pro Tag', '€ per day'),
      percentHint: false,
      tol: Number.isInteger(ans) ? COUNT : undefined,
      hints: [
        L(T`Hängt der Erwartungswert linear ab, ist er die Regressionsgerade. Gleiche Standardabweichungen: Ihre Steigung ist \(\hat\beta = \rho\, s_y/s_x = \rho\).`, T`If the expectation depends linearly, it is the regression line. Equal standard deviations: its slope is \(\hat\beta = \rho\, s_y/s_x = \rho\).`),
        L('Vorhersage = Mittel + ρ · (Beobachtung − Mittel).', 'Forecast = mean + ρ · (observation − mean).')
      ],
      solution: L(T`\(${String(mu)} + ${tex(rho)} \cdot (${String(x)} - ${String(mu)}) = ${tex(ans)}\) € pro Tag – Regression zur Mitte.`,
        T`\(${mu} + ${tex(rho)} \cdot (${x} - ${mu}) = ${tex(ans)}\): €${int(ans)} per day – regression to the mean.`),
      mistakes: distinct(ans, [
        { value: x, message: L('Das hieße ρ = 1: kein Rückfall zur Mitte.', 'That would mean ρ = 1: no fall back to the mean.') },
        { value: mu, message: L('Ganz zurück zum Mittel ginge es nur bei ρ = 0.', 'All the way back to the mean would only happen at ρ = 0.') },
        { value: round6(rho * x), message: L('Die Regression wirkt auf den Abstand vom Mittelwert.', 'The regression acts on the distance from the mean.') },
        { value: round6(mu + rho * rho * (x - mu)), message: L('Die Steigung ist ρ, nicht ρ².', 'The slope is ρ, not ρ².') }
      ])
    };
  }

  SL.registerPractice(AREA, 3, [
    { difficulty: 1, gen: residualTask },
    { difficulty: 1, gen: slopeCovTask },
    { difficulty: 1, gen: r2Task },
    { difficulty: 1, gen: interceptTask },
    { difficulty: 2, gen: slopeDataTask },
    { difficulty: 2, gen: r2SumsTask },
    { difficulty: 2, gen: seTask },
    { difficulty: 2, gen: tStatTask },
    { difficulty: 2, gen: overfitTask },
    { difficulty: 3, gen: ciTask },
    { difficulty: 3, gen: sampleSizeTask },
    { difficulty: 3, gen: meanRevTask }
  ]);

  // =====================================================================
  // Market-making link
  // =====================================================================

  // The situation: 401 minutes, β̂ = 0.03 ticks per lot, s_e = 2 ticks, s_x = 10 lots; the last minute had +40 lots.
  const MM = { n: 401, b: 0.03, se: 2, sx: 10, x: 40 };
  const MM_SE = round6(MM.se / (MM.sx * Math.sqrt(MM.n - 1)));
  const MM_T = round6(MM.b / MM_SE);
  const MM_F = round6(MM.b * MM.x);
  const MM_LO = MM.x * (MM.b - Z95 * MM_SE);
  const MM_HI = MM.x * (MM.b + Z95 * MM_SE);
  const MM_EXPL = MM.b * MM.b * (MM.n - 1) * MM.sx * MM.sx;
  const MM_R2 = MM_EXPL / (MM_EXPL + (MM.n - 2) * MM.se * MM.se);

  // Task 1: the forecast after a buy-heavy minute, from ρ, s_x and s_y.
  function bridgeForecast(rng) {
    let rho, sx, sy, x, beta, ans;
    do { // drawn again when the forecast repeats a given number (0.4 · 2.5 ticks for 2.5 standard deviations)
      rho = rng.pick([0.1, 0.15, 0.2, 0.25, 0.3, 0.4]);
      sx = rng.pick([10, 20, 25, 40, 50]);
      sy = rng.pick([1, 1.5, 2, 2.5, 3]);
      // About two standard deviations of imbalance, in whole lots.
      x = Math.round(rng.pick([1.5, 2, 2.5, 3]) * sx);
      beta = round6(rho * sy / sx);
      ans = round6(beta * x);
    } while ([rho, sy].some((v) => SL.ui.isCorrect(v, { answer: ans })));
    return {
      prompt: L(T`<p>Vereinfachtes Modell deines Desks: Ungleichgewicht \(x\) und Kursänderung der nächsten Minute \(y\) haben beide Mittelwert 0, \(s_x = ${sx}\) Lots, \(s_y = ${tex(sy)}\) ${tickWord(sy)} und Korrelation \(\rho = ${tex(rho)}\); die erwartete Kursänderung hängt linear vom Ungleichgewicht ab. In der letzten Minute wurden ${x} Lots mehr gekauft als verkauft. Um wie viele Ticks erwartest du den Mittelkurs in der nächsten Minute verschoben?</p>`,
        T`<p>Your desk’s simplified model: the imbalance \(x\) and the next-minute price change \(y\) both have mean 0, \(s_x = ${sx}\) lots, \(s_y = ${tex(sy)}\) ${tickWord(sy)} and correlation \(\rho = ${tex(rho)}\); the expected price change depends linearly on the imbalance. In the last minute ${x} more lots were bought than sold. By how many ticks do you expect the mid-price to move in the next minute?</p>`),
      answer: ans,
      unit: TICKS,
      percentHint: false,
      hints: [
        L(T`Der lineare Erwartungswert ist die Regressionsgerade: Steigung \(\hat\beta = \rho\, s_y/s_x\); der Achsenabschnitt ist 0.`, T`The linear expectation is the regression line: slope \(\hat\beta = \rho\, s_y/s_x\); the intercept is 0.`),
        L(T`Vorhersage \(\hat y = \hat\beta \cdot x\).`, T`Forecast \(\hat y = \hat\beta \cdot x\).`)
      ],
      solution: L(T`\(\hat\beta = ${tex(rho)} \cdot ${tex(sy)}/${sx} = ${tex(beta, 6)}\) Ticks pro Lot, \(\hat y = ${tex(beta, 6)} \cdot ${tex(x)} = ${tex(ans)}\) ${tickWord(ans)}. Um etwa so viel verschiebst du deine Quotes nach oben.`,
        T`\(\hat\beta = ${tex(rho)} \cdot ${tex(sy)}/${sx} = ${tex(beta, 6)}\) ticks per lot, \(\hat y = ${tex(beta, 6)} \cdot ${tex(x)} = ${tex(ans)}\) ${tickWord(ans)}. You shift your quotes up by about that much.`),
      mistakes: distinct(ans, [
        { value: round6(rho * x), message: L('ρ allein hat keine Einheit: Die Steigung ist ρ·s_y/s_x.', 'ρ alone has no unit: the slope is ρ·s_y/s_x.') },
        { value: round6(sy / sx * x), message: L('Hier fehlt die Korrelation ρ.', 'The correlation ρ is missing here.') },
        { value: round6(rho * sx / sy * x), message: L('Verhältnis umgedreht: s_y/s_x.', 'Ratio upside down: s_y/s_x.') }
      ])
    };
  }

  // Task 2: the lower end of the 95 % interval for β·x, the expected move after x lots minus that after a balanced minute.
  // The intercept drops out of this difference, so x times the slope's interval is the right interval (normal approximation).
  function bridgeImpactLow(rng) {
    const c = until(() => {
      const p = sePieces(rng);
      const t = rng.pick([2.5, 3, 3.5, 4, 5, 6]);
      const beta = Math.round(t * p.SE * 1e4) / 1e4;
      // A buy-heavy minute of two to four standard deviations of imbalance, in whole lots: no extrapolation far beyond the data.
      return Object.assign(p, { beta, x: Math.round(rng.pick([2, 3, 4]) * p.sx) });
    }, (p) => p.beta >= 0.001 && // and the answer must not repeat a given number (1.515 ticks next to s_e = 1.5)
      ![p.beta, p.se, 0.95].some((v) => SL.ui.isCorrect(v, { answer: round6(p.x * (p.beta - Z95 * p.SE)) })),
    { n: 401, root: 20, se: 2, sx: 10, SE: 0.01, beta: 0.03, x: 40 });
    const half = Z95 * c.SE;
    const ans = round6(c.x * (c.beta - half));
    return {
      prompt: L(T`<p>Aus \(n = ${String(c.n)}\) Minuten schätzt du, wie stark der Mittelkurs der nächsten Minute auf das Ungleichgewicht reagiert: \(\hat\beta = ${tex(c.beta)}\) Ticks pro Lot, \(s_e = ${tex(c.se)}\) ${tickWord(c.se)}, \(s_x = ${c.sx}\) Lots. Gerade gab es ${c.x} Lots Kaufüberhang. Um wie viele Ticks liegt die erwartete Kursänderung danach höher als nach einer ausgeglichenen Minute (0 Lots)? Wo liegt die untere Grenze des 95-%-Intervalls dafür, in der Normalnäherung?</p>`,
        T`<p>From \(n = ${String(c.n)}\) minutes you estimate how strongly the next minute’s mid-price reacts to the imbalance: \(\hat\beta = ${tex(c.beta)}\) ticks per lot, \(s_e = ${tex(c.se)}\) ${tickWord(c.se)}, \(s_x = ${c.sx}\) lots. There was just a net buying of ${c.x} lots. By how many ticks is the expected price change after it higher than after a balanced minute (0 lots)? Where is the lower end of the 95% interval for that, in the normal approximation?</p>`),
      answer: ans,
      unit: TICKS,
      percentHint: false,
      hints: [
        L(T`\(\operatorname{SE}(\hat\beta) = s_e/(s_x\sqrt{n - 1})\), Intervall für die Steigung \(\hat\beta \pm 1{,}96 \cdot \operatorname{SE}\).`, T`\(\operatorname{SE}(\hat\beta) = s_e/(s_x\sqrt{n - 1})\), interval for the slope \(\hat\beta \pm 1.96 \cdot \operatorname{SE}\).`),
        L(T`Der Unterschied der erwarteten Kursänderungen ist \(\beta \cdot ${c.x}\) – der Achsenabschnitt fällt heraus. Multipliziere die Grenze mit ${c.x}.`, T`The difference of the expected price changes is \(\beta \cdot ${c.x}\) – the intercept drops out. Multiply the end by ${c.x}.`)
      ],
      solution: L(T`\(\operatorname{SE} = \tfrac{${tex(c.se)}}{${c.sx} \cdot ${c.root}} \approx ${tex(c.SE, 5)}\); untere Grenze der Steigung \(${tex(c.beta)} - 1{,}96 \cdot ${tex(c.SE, 5)} \approx ${tex(c.beta - half, 5)}\); mal ${c.x}: \(${tex(ans, 4)}\) Ticks. Erwartet ist ein Unterschied von \(${tex(round6(c.beta * c.x))}\) Ticks – aber die Daten schließen auch deutlich weniger nicht aus.`,
        T`\(\operatorname{SE} = \tfrac{${tex(c.se)}}{${c.sx} \cdot ${c.root}} \approx ${tex(c.SE, 5)}\); lower end of the slope \(${tex(c.beta)} - 1.96 \cdot ${tex(c.SE, 5)} \approx ${tex(c.beta - half, 5)}\); times ${c.x}: \(${tex(ans, 4)}\) ticks. The expected difference is \(${tex(round6(c.beta * c.x))}\) ticks – but the data do not rule out considerably less.`),
      mistakes: distinct(ans, [
        { value: round6(c.beta - half), message: L(`Das ist die Grenze für die Steigung pro Lot. Multipliziere noch mit ${c.x} Lots.`, `That is the end for the slope per lot. Now multiply by ${c.x} lots.`) },
        { value: round6(c.x * c.beta), message: L('Das ist der erwartete Unterschied selbst, nicht die untere Grenze.', 'That is the expected difference itself, not the lower end.') },
        { value: round6(c.x * (c.beta - c.SE)), message: L('Für 95 % sind es 1,96 Standardfehler, nicht einer.', 'For 95% it is 1.96 standard errors, not one.') }
      ])
    };
  }

  // Task 3 (decision): which data pin the impact down better – many quiet minutes or a few busy ones?
  function bridgeData(rng) {
    const c = until(() => {
      const nA = rng.pick([101, 226, 401, 901]);
      const sxA = rng.pick([2, 3, 4]);
      const nB = rng.pick([26, 50, 65, 101, 145]);
      const sxB = rng.pick([8, 10, 12, 15]);
      const levA = sxA * Math.sqrt(nA - 1);
      const levB = sxB * Math.sqrt(nB - 1);
      return { nA, sxA, nB, sxB, levA, levB };
    }, (c) => Math.max(c.levA, c.levB) / Math.min(c.levA, c.levB) >= 1.25, { nA: 401, sxA: 2, nB: 50, sxB: 10, levA: 40, levB: 70 });
    const answer = c.levA > c.levB ? 'A' : 'B';
    const se = 2;
    const seA = se / c.levA;
    const seB = se / c.levB;
    const row = (k, n, sx) => L(`${k}: ${int(n)} Minuten, s<sub>x</sub> = ${sx} Lots`, `${k}: ${int(n)} minutes, s<sub>x</sub> = ${sx} lots`);
    const options = [
      { value: 'A', label: L('Datensatz A', 'Data set A'), why: L(T`Rechne \(s_x\sqrt{n - 1}\) für beide: Bei A ist es ${num(c.levA, 1)}, bei B ${num(c.levB, 1)}. Größer heißt genauer.`, T`Compute \(s_x\sqrt{n - 1}\) for both: ${num(c.levA, 1)} for A, ${num(c.levB, 1)} for B. Larger means more precise.`) },
      { value: 'B', label: L('Datensatz B', 'Data set B'), why: L(T`Rechne \(s_x\sqrt{n - 1}\) für beide: Bei A ist es ${num(c.levA, 1)}, bei B ${num(c.levB, 1)}. Größer heißt genauer.`, T`Compute \(s_x\sqrt{n - 1}\) for both: ${num(c.levA, 1)} for A, ${num(c.levB, 1)} for B. Larger means more precise.`) },
      { value: 'same', label: L('Beide gleich genau', 'Both equally precise'), why: L(T`Der Standardfehler hängt von \(s_x\sqrt{n - 1}\) ab, und das unterscheidet sich hier deutlich.`, T`The standard error depends on \(s_x\sqrt{n - 1}\), and that differs clearly here.`) }
    ];
    return {
      type: 'choice',
      prompt: L(`<p>Du willst kalibrieren, um wie viele Ticks du deine Quotes pro Lot Kaufüberhang verschiebst. Zwei Datensätze desselben Markts, mit gleicher Reststreuung s<sub>e</sub>:</p><ul><li>${row('A', c.nA, c.sxA)} (ruhige Tage)</li><li>${row('B', c.nB, c.sxB)} (lebhafte Stunden)</li></ul><p>Welcher liefert die genauere Steigung?</p>`,
        `<p>You want to calibrate by how many ticks you shift your quotes per lot of net buying. Two data sets from the same market, with the same residual spread s<sub>e</sub>:</p><ul><li>${row('A', c.nA, c.sxA)} (quiet days)</li><li>${row('B', c.nB, c.sxB)} (busy hours)</li></ul><p>Which one gives the more precise slope?</p>`),
      options: options.map((o) => (o.value === answer ? { value: o.value, label: o.label } : o)),
      answer,
      hints: [L(T`\(\operatorname{SE}(\hat\beta) = s_e/(s_x\sqrt{n - 1})\): Vergleiche \(s_x\sqrt{n - 1}\).`, T`\(\operatorname{SE}(\hat\beta) = s_e/(s_x\sqrt{n - 1})\): compare \(s_x\sqrt{n - 1}\).`)],
      solution: L(T`A: \(${c.sxA}\sqrt{${String(c.nA - 1)}} \approx ${tex(c.levA, 1)}\); B: \(${c.sxB}\sqrt{${String(c.nB - 1)}} \approx ${tex(c.levB, 1)}\). Mit \(s_e = ${se}\) wären die Standardfehler etwa ${num(seA, 4)} und ${num(seB, 4)}: Datensatz ${answer} ist genauer. Ob in lebhaften Stunden dieselbe Steigung gilt, musst du allerdings eigens prüfen.`,
        T`A: \(${c.sxA}\sqrt{${String(c.nA - 1)}} \approx ${tex(c.levA, 1)}\); B: \(${c.sxB}\sqrt{${String(c.nB - 1)}} \approx ${tex(c.levB, 1)}\). With \(s_e = ${se}\) the standard errors would be about ${num(seA, 4)} and ${num(seB, 4)}: data set ${answer} is more precise. Whether the same slope holds in busy hours has to be checked separately, though.`)
    };
  }

  SL.registerBridge(AREA, 3, {
    title: L('Wie weit zieht der Kurs nach Kaufdruck an?', 'How far does the price move after buying?'),
    summary: L('Eine Regression schätzt, um wie viele Ticks der Mittelkurs nach einer Minute mit Kaufüberhang weiterläuft – und wie sicher diese Zahl ist.',
      'A regression estimates by how many ticks the mid-price moves on after a buy-heavy minute – and how certain that number is.'),
    situation: L(`<p>In der letzten Minute wurden ${MM.x} Lots mehr gekauft als verkauft. Du quotierst je 1 Tick unter und über dem Mittelkurs. Läuft der Kurs in der nächsten Minute weiter nach oben, verkaufst du dem nächsten Käufer zu billig. Um wie viel solltest du deine Quotes verschieben?</p>`,
      `<p>In the last minute ${MM.x} more lots were bought than sold. You quote 1 tick below and above the mid-price. If the price keeps rising in the next minute, you sell to the next buyer too cheaply. By how much should you shift your quotes?</p>`),
    contributes: L(T`<p>Vereinfachtes Modell: Kursänderung der nächsten Minute = β · Ungleichgewicht + Rauschen. Aus ${MM.n} Minuten schätzt du \(\hat\beta = \operatorname{Cov}/\operatorname{Var} = ${tex(MM.b)}\) Ticks pro Lot mit Standardfehler \(s_e/(s_x\sqrt{n - 1}) = ${MM.se}/(${MM.sx} \cdot \sqrt{${MM.n - 1}}) = ${tex(MM_SE)}\), also \(t = ${tex(MM_T)}\). Nach ${MM.x} Lots erwartest du \(${tex(MM.b)} \cdot ${MM.x} = ${tex(MM_F)}\) Ticks – mehr als dein halber Spread, also verschiebst du beide Quotes nach oben. Das genäherte 95-%-Intervall dafür, \(${MM.x} \cdot (\hat\beta \pm 1{,}96 \cdot \operatorname{SE})\), reicht aber von ${fixed(MM_LO, 1)} bis ${fixed(MM_HI, 1)} Ticks, und R² ≈ ${pct(MM_R2, 0)}: Die einzelne Minute bleibt unberechenbar.</p>`,
      T`<p>Simplified model: next-minute price change = β · imbalance + noise. From ${MM.n} minutes you estimate \(\hat\beta = \operatorname{Cov}/\operatorname{Var} = ${tex(MM.b)}\) ticks per lot with standard error \(s_e/(s_x\sqrt{n - 1}) = ${MM.se}/(${MM.sx} \cdot \sqrt{${MM.n - 1}}) = ${tex(MM_SE)}\), so \(t = ${tex(MM_T)}\). After ${MM.x} lots you expect \(${tex(MM.b)} \cdot ${MM.x} = ${tex(MM_F)}\) ticks – more than your half-spread, so you shift both quotes up. But the approximate 95% interval for it, \(${MM.x} \cdot (\hat\beta \pm 1.96 \cdot \operatorname{SE})\), runs from ${fixed(MM_LO, 1)} to ${fixed(MM_HI, 1)} ticks, and R² ≈ ${pct(MM_R2, 0)}: the single minute stays unpredictable.</p>`),
    later: L('<p>Märkte 4 prüft solche Signale ehrlich an Zeitreihen und auf frischen Daten. In Märkte 8 ist der Mittelkurs eine Brownsche Bewegung ohne solche Vorhersagbarkeit; informierter Orderflow, dessen Stärke diese Steigung misst, ist eine der Erweiterungen des Modells.</p>',
      '<p>Markets 4 tests such signals honestly on time series and on fresh data. In Markets 8 the mid-price is a Brownian motion without such predictability; informed order flow, whose strength this slope measures, is one of the model’s extensions.</p>'),
    tasks: [bridgeForecast, bridgeImpactLow, bridgeData]
  });

  // =====================================================================
  // Interview problems
  // =====================================================================

  // Problem 1: slope of y on x 0.08 ticks per lot, of x on y 4.5 lots per tick.
  const I1 = { byx: 0.08, bxy: 4.5 };
  const I1_R2 = round6(I1.byx * I1.bxy);
  const I1_ANS = round6(Math.sqrt(I1_R2));
  const I1_RATIO = round6(Math.sqrt(I1.byx / I1.bxy));
  const I1_INV = round6(1 / I1.byx);

  // Problem 2: 50 minutes with t = 1.5, every row appended a second time.
  const I2 = { n: 50, t: 1.5 };
  const I2_FACTOR = Math.sqrt(2 * (I2.n - 1) / (I2.n - 2));
  const I2_ANS = round6(I2.t * I2_FACTOR);
  const I2_SQRT2 = round6(I2.t * Math.SQRT2);
  const I2_TEN = round6(I2.t * Math.sqrt((10 * I2.n - 2) / (I2.n - 2)));

  // Problem 3: true slope 0.5, true pressure sd 4 lots, measurement noise sd 3 lots.
  const I3 = { beta: 0.5, sx: 4, su: 3 };
  const I3_REL = round6(I3.sx * I3.sx / (I3.sx * I3.sx + I3.su * I3.su));
  const I3_ANS = round6(I3.beta * I3_REL);
  const I3_FORECAST = round6(I3_ANS * 10);
  const I3_TWO = round6(I3.beta * I3.sx * I3.sx / (I3.sx * I3.sx + I3.su * I3.su / 2));

  SL.registerInterview(AREA, 3, [
    {
      id: 'm3-i1',
      title: L('Zwei Regressionen, eine Korrelation', 'Two regressions, one correlation'),
      difficulty: 1,
      tags: ['statistics', 'market-making'],
      prompt: L(T`<p>Über einen Monat regressierst du die Kursänderung der nächsten Minute \(y\) (Ticks) auf das Orderflow-Ungleichgewicht \(x\) (Lots) und erhältst die Steigung ${num(I1.byx)} Ticks pro Lot. Eine Kollegin regressiert umgekehrt \(x\) auf \(y\) mit denselben Daten und erhält ${num(I1.bxy)} Lots pro Tick.</p><p>Wie groß ist die Korrelation von \(x\) und \(y\)?</p>`,
        T`<p>Over a month you regress the next-minute price change \(y\) (ticks) on the order-flow imbalance \(x\) (lots) and get the slope ${num(I1.byx)} ticks per lot. A colleague regresses the other way round, \(x\) on \(y\), with the same data and gets ${num(I1.bxy)} lots per tick.</p><p>What is the correlation of \(x\) and \(y\)?</p>`),
      answer: I1_ANS,
      percentHint: false,
      mistakes: [
        { value: I1_R2, message: L('Das ist das Produkt der Steigungen, also ρ². Zieh noch die Wurzel.', 'That is the product of the slopes, i.e. ρ². Now take the square root.') },
        { value: round6(I1.byx / I1.bxy), message: L('Der Quotient der Steigungen ist (s_y/s_x)², nicht die Korrelation. Multipliziere sie.', 'The ratio of the slopes is (s_y/s_x)², not the correlation. Multiply them.') },
        { value: I1_RATIO, message: L('Das ist s_y/s_x. Die Korrelation steckt im Produkt der Steigungen.', 'That is s_y/s_x. The correlation sits in the product of the slopes.') },
        { value: -I1_ANS, message: L('Beide Steigungen sind positiv, also auch ρ.', 'Both slopes are positive, so ρ is too.') }
      ],
      hints: [
        L('Schreibe beide Steigungen mit ρ, sₓ und sᵧ.', 'Write both slopes in terms of ρ, sₓ and sᵧ.'),
        L(T`Die eine ist \(\rho\, s_y/s_x\), die andere \(\rho\, s_x/s_y\). Was passiert, wenn du sie multiplizierst?`, T`One is \(\rho\, s_y/s_x\), the other \(\rho\, s_x/s_y\). What happens when you multiply them?`)
      ],
      steps: [
        L(T`Steigung von \(y\) auf \(x\): \(\rho\, s_y/s_x\); von \(x\) auf \(y\): \(\rho\, s_x/s_y\).`, T`Slope of \(y\) on \(x\): \(\rho\, s_y/s_x\); of \(x\) on \(y\): \(\rho\, s_x/s_y\).`),
        L(T`Produkt: \(\rho^2 = ${tex(I1.byx)} \cdot ${tex(I1.bxy)} = ${tex(I1_R2)}\).`, T`Product: \(\rho^2 = ${tex(I1.byx)} \cdot ${tex(I1.bxy)} = ${tex(I1_R2)}\).`),
        L(T`\(\rho = +${tex(I1_ANS)}\), positiv wie beide Steigungen.`, T`\(\rho = +${tex(I1_ANS)}\), positive like both slopes.`),
        L(T`Erklärt, warum \(${tex(I1.bxy)} \ne 1/${tex(I1.byx)} = ${tex(I1_INV)}\): Beide Regressionen ziehen zur Mitte, weil \(|\rho| \lt 1\).`, T`Explains why \(${tex(I1.bxy)} \ne 1/${tex(I1.byx)} = ${tex(I1_INV)}\): both regressions pull towards the mean because \(|\rho| \lt 1\).`)
      ],
      solution: L(T`<p>Die Steigung von \(y\) auf \(x\) ist \(\rho\, s_y/s_x\), die von \(x\) auf \(y\) ist \(\rho\, s_x/s_y\). Im Produkt kürzen sich die Standardabweichungen:</p>\[\rho^2 = ${tex(I1.byx)} \cdot ${tex(I1.bxy)} = ${tex(I1_R2)}, \qquad \rho = ${tex(I1_ANS)},\]<p>positiv, weil beide Steigungen positiv sind. Die umgekehrte Steigung ist nicht \(1/${tex(I1.byx)} = ${tex(I1_INV)}\): Jede Regression sagt eine Größe aus der anderen vorher und zieht dabei zur Mitte. Nur bei \(|\rho| = 1\) wären beide Geraden dieselbe.</p>`,
        T`<p>The slope of \(y\) on \(x\) is \(\rho\, s_y/s_x\), that of \(x\) on \(y\) is \(\rho\, s_x/s_y\). In the product the standard deviations cancel:</p>\[\rho^2 = ${tex(I1.byx)} \cdot ${tex(I1.bxy)} = ${tex(I1_R2)}, \qquad \rho = ${tex(I1_ANS)},\]<p>positive because both slopes are positive. The reverse slope is not \(1/${tex(I1.byx)} = ${tex(I1_INV)}\): each regression predicts one quantity from the other and pulls towards the mean in doing so. Only at \(|\rho| = 1\) would both lines coincide.</p>`),
      followUps: [
        {
          q: L(T`Wie groß ist das \(R^2\) der beiden Regressionen?`, T`What is the \(R^2\) of the two regressions?`),
          a: L(T`Bei beiden \(\rho^2 = ${tex(I1_R2)}\) – \(R^2\) ist symmetrisch in \(x\) und \(y\), die Steigungen sind es nicht.`, T`For both \(\rho^2 = ${tex(I1_R2)}\) – \(R^2\) is symmetric in \(x\) and \(y\), the slopes are not.`)
        },
        {
          q: L(T`Was lässt sich über \(s_y/s_x\) sagen?`, T`What can be said about \(s_y/s_x\)?`),
          a: L(T`Der Quotient der Steigungen ist \((s_y/s_x)^2 = ${tex(I1.byx)}/${tex(I1.bxy)}\), also \(s_y/s_x = ${tex(I1_RATIO, 4)}\) Ticks pro Lot.`, T`The ratio of the slopes is \((s_y/s_x)^2 = ${tex(I1.byx)}/${tex(I1.bxy)}\), so \(s_y/s_x = ${tex(I1_RATIO, 4)}\) ticks per lot.`)
        },
        {
          q: L(T`Jemand meldet die Steigungen ${num(I1.byx)} und 15. Was sagst du?`, T`Someone reports the slopes ${num(I1.byx)} and 15. What do you say?`),
          a: L(T`Dann wäre \(\rho^2 = ${tex(I1.byx)} \cdot 15 = ${tex(round6(I1.byx * 15))} > 1\) – unmöglich. Mindestens eine Zahl ist falsch, etwa aus verschiedenen Daten oder Einheiten.`, T`Then \(\rho^2 = ${tex(I1.byx)} \cdot 15 = ${tex(round6(I1.byx * 15))} > 1\) – impossible. At least one number is wrong, perhaps from different data or units.`)
        }
      ]
    },
    {
      id: 'm3-i2',
      title: L('Doppelte Daten, doppelte Sicherheit?', 'Double the data, double the certainty?'),
      difficulty: 2,
      tags: ['statistics', 'variance'],
      prompt: L(T`<p>Ein Junior-Quant regressiert die Kursänderung der nächsten Minute auf das Orderflow-Ungleichgewicht, mit \(n = ${I2.n}\) Minuten. Die Software meldet für die Steigung \(t = ${tex(I2.t)}\) – nicht signifikant.</p><p>Um „mehr Daten“ zu haben, hängt er eine Kopie derselben ${I2.n} Minuten an die Tabelle an und rechnet die Regression mit ${2 * I2.n} Zeilen neu. Welchen t-Wert meldet die Software jetzt?</p>`,
        T`<p>A junior quant regresses the next-minute price change on the order-flow imbalance with \(n = ${I2.n}\) minutes. The software reports \(t = ${tex(I2.t)}\) for the slope – not significant.</p><p>To have “more data”, he appends a copy of the same ${I2.n} minutes to the table and reruns the regression on ${2 * I2.n} rows. What t-statistic does the software report now?</p>`),
      answer: I2_ANS,
      tol: { rel: 0.015 },
      percentHint: false,
      mistakes: [
        { value: I2.t, message: L('Die Steigung bleibt gleich, ihr Standardfehler aber nicht: Die Software hält die Kopien für neue Minuten.', 'The slope stays the same, but its standard error does not: the software takes the copies for new minutes.') },
        { value: 2 * I2.t, message: L('Der Standardfehler fällt mit der Wurzel der Datenmenge, nicht linear.', 'The standard error falls with the square root of the amount of data, not linearly.') },
        { value: round6(I2.t / Math.SQRT2), message: L('Andersherum: Der Standardfehler wird kleiner, t also größer.', 'The other way round: the standard error gets smaller, so t gets larger.') }
      ],
      hints: [
        L('Was passiert mit \\(\\hat\\beta\\), wenn jeder Punkt zweimal vorkommt?', 'What happens to \\(\\hat\\beta\\) when every dot appears twice?'),
        L(T`\(\operatorname{SE}(\hat\beta) = s_e/\sqrt{\sum (x_i - \bar x)^2}\) mit \(s_e^2 = \sum e_i^2/(n - 2)\). Was verdoppelt sich, was nicht?`, T`\(\operatorname{SE}(\hat\beta) = s_e/\sqrt{\sum (x_i - \bar x)^2}\) with \(s_e^2 = \sum e_i^2/(n - 2)\). What doubles, what does not?`),
        L(T`\(\sum (x_i - \bar x)^2\) und \(\sum e_i^2\) verdoppeln sich; aus \(n - 2 = ${I2.n - 2}\) wird \(${2 * I2.n - 2}\).`, T`\(\sum (x_i - \bar x)^2\) and \(\sum e_i^2\) double; \(n - 2 = ${I2.n - 2}\) becomes \(${2 * I2.n - 2}\).`)
      ],
      steps: [
        L('\\(\\hat\\beta\\) bleibt gleich: Mittelwerte unverändert, Zähler und Nenner verdoppeln sich.', '\\(\\hat\\beta\\) stays the same: the means are unchanged, numerator and denominator both double.'),
        L(T`\(\sum (x_i - \bar x)^2\) und \(\sum e_i^2\) verdoppeln sich, \(s_e^2\) geht von \(\sum e_i^2/${I2.n - 2}\) zu \(2\sum e_i^2/${2 * I2.n - 2}\).`, T`\(\sum (x_i - \bar x)^2\) and \(\sum e_i^2\) double; \(s_e^2\) goes from \(\sum e_i^2/${I2.n - 2}\) to \(2\sum e_i^2/${2 * I2.n - 2}\).`),
        L(T`Der t-Wert wächst um den Faktor \(\sqrt{${2 * I2.n - 2}/${I2.n - 2}} \approx ${tex(I2_FACTOR, 3)}\), auf etwa \(${tex(I2_ANS, 2)}\).`, T`The t-statistic grows by the factor \(\sqrt{${2 * I2.n - 2}/${I2.n - 2}} \approx ${tex(I2_FACTOR, 3)}\), to about \(${tex(I2_ANS, 2)}\).`),
        L('Deutet: scheinbar signifikant, aber ohne neue Information – die Kopien sind nicht unabhängig.', 'Interprets: seemingly significant, but without new information – the copies are not independent.')
      ],
      solution: L(T`<p>Jeder Punkt kommt zweimal vor: Die Mittelwerte bleiben, \(\sum (x_i - \bar x)(y_i - \bar y)\) und \(\sum (x_i - \bar x)^2\) verdoppeln sich, \(\hat\beta\) bleibt also gleich. Auch \(\sum e_i^2\) verdoppelt sich, aber geteilt wird nun durch \(${2 * I2.n} - 2 = ${2 * I2.n - 2}\) statt \(${I2.n - 2}\):</p>\[\frac{\operatorname{SE}_\text{neu}^2}{\operatorname{SE}_\text{alt}^2} = \frac{2\sum e_i^2/${2 * I2.n - 2}}{2\sum (x_i - \bar x)^2} \cdot \frac{\sum (x_i - \bar x)^2}{\sum e_i^2/${I2.n - 2}} = \frac{${I2.n - 2}}{${2 * I2.n - 2}}.\]<p>Also \(t_\text{neu} = ${tex(I2.t)} \cdot \sqrt{${2 * I2.n - 2}/${I2.n - 2}} \approx ${tex(I2_ANS, 2)}\) – knapp über 1,96 und damit „signifikant“. Die Faustregel \(t \cdot \sqrt 2 \approx ${tex(I2_SQRT2, 2)}\) liegt fast gleich. Neue Information gibt es aber keine: Die Software behandelt die Kopien als unabhängige Minuten, die effektive Stichprobengröße bleibt ${I2.n} (Wahrscheinlichkeit 8).</p>`,
        T`<p>Every dot appears twice: the means stay, \(\sum (x_i - \bar x)(y_i - \bar y)\) and \(\sum (x_i - \bar x)^2\) double, so \(\hat\beta\) stays the same. \(\sum e_i^2\) doubles too, but it is now divided by \(${2 * I2.n} - 2 = ${2 * I2.n - 2}\) instead of \(${I2.n - 2}\):</p>\[\frac{\operatorname{SE}_\text{new}^2}{\operatorname{SE}_\text{old}^2} = \frac{2\sum e_i^2/${2 * I2.n - 2}}{2\sum (x_i - \bar x)^2} \cdot \frac{\sum (x_i - \bar x)^2}{\sum e_i^2/${I2.n - 2}} = \frac{${I2.n - 2}}{${2 * I2.n - 2}}.\]<p>So \(t_\text{new} = ${tex(I2.t)} \cdot \sqrt{${2 * I2.n - 2}/${I2.n - 2}} \approx ${tex(I2_ANS, 2)}\) – just above 1.96 and so “significant”. The rule of thumb \(t \cdot \sqrt 2 \approx ${tex(I2_SQRT2, 2)}\) is almost the same. But there is no new information: the software treats the copies as independent minutes, while the effective sample size stays ${I2.n} (Probability 8).</p>`),
      followUps: [
        {
          q: L('Und mit zehn Kopien derselben Minuten?', 'And with ten copies of the same minutes?'),
          a: L(T`Dann \(t = ${tex(I2.t)} \cdot \sqrt{${10 * I2.n - 2}/${I2.n - 2}} \approx ${tex(I2_TEN, 2)}\) – „hoch signifikant“ aus denselben ${I2.n} Minuten. Mit genug Kopien wird jede Steigung außer 0 signifikant.`,
            T`Then \(t = ${tex(I2.t)} \cdot \sqrt{${10 * I2.n - 2}/${I2.n - 2}} \approx ${tex(I2_TEN, 2)}\) – “highly significant” from the same ${I2.n} minutes. With enough copies every slope other than 0 becomes significant.`)
        },
        {
          q: L('Wo passiert das in der Praxis, ohne dass jemand absichtlich kopiert?', 'Where does this happen in practice without anyone copying on purpose?'),
          a: L('Bei überlappenden Fenstern: Wer jede Minute die Kursänderung der nächsten 5 Minuten misst, zählt jede Bewegung in fünf Zeilen. Benachbarte Zeilen teilen sich vier von fünf Minuten, ihre Fehler sind stark abhängig. Ändert sich auch das Ungleichgewicht nur langsam, ist der naive t-Wert bis zu etwa √5-mal zu groß. Abhilfe: nicht überlappende Fenster oder ein Standardfehler, der die Abhängigkeit berücksichtigt.',
            'With overlapping windows: whoever measures the price change over the next 5 minutes anew every minute counts every move in five rows. Neighbouring rows share four of their five minutes, so their errors are strongly dependent. If the imbalance also changes only slowly, the naive t-statistic is too large by up to about a factor √5. Remedy: non-overlapping windows or a standard error that accounts for the dependence.')
        }
      ]
    },
    {
      id: 'm3-i3',
      title: L('Ein verrauschtes Orderflow-Signal', 'A noisy order-flow signal'),
      difficulty: 3,
      tags: ['statistics', 'market-making', 'variance'],
      prompt: L(T`<p>Vereinfachtes Modell: Die Kursänderung der nächsten Minute ist \(y = ${tex(I3.beta)}\,x + \varepsilon\) Ticks. Dabei ist \(x\) der wahre Kaufdruck in Lots mit Standardabweichung ${I3.sx} Lots und \(\varepsilon\) unabhängiges Rauschen.</p><p>Den wahren Kaufdruck siehst du aber nicht. Dein Datenfeed liefert nur \(\tilde x = x + u\): \(u\) hat Standardabweichung ${I3.su} Lots und ist unabhängig von \(x\) und \(\varepsilon\) (falsch zugeordnete Trades, versteckte Orders). Du regressierst \(y\) auf \(\tilde x\) über sehr viele Minuten. Welche Steigung erhältst du?</p>`,
        T`<p>Simplified model: the next-minute price change is \(y = ${tex(I3.beta)}\,x + \varepsilon\) ticks, where \(x\) is the true buying pressure in lots with standard deviation ${I3.sx} lots and \(\varepsilon\) is independent noise.</p><p>But you cannot see the true buying pressure. Your data feed only delivers \(\tilde x = x + u\): \(u\) has standard deviation ${I3.su} lots and is independent of \(x\) and \(\varepsilon\) (misclassified trades, hidden orders). You regress \(y\) on \(\tilde x\) over very many minutes. What slope do you get?</p>`),
      answer: I3_ANS,
      unit: PER_LOT,
      percentHint: false,
      mistakes: [
        { value: I3.beta, message: L('Das ist die wahre Steigung auf x. Die Regression sieht aber nur das verrauschte x̃.', 'That is the true slope on x. But the regression only sees the noisy x̃.') },
        { value: round6(I3.beta * I3.sx / Math.sqrt(I3.sx * I3.sx + I3.su * I3.su)), message: L('Hier steht ein Verhältnis von Standardabweichungen. Die Steigung teilt durch die Varianz von x̃.', 'This uses a ratio of standard deviations. The slope divides by the variance of x̃.') },
        { value: round6(I3.beta * I3.sx / (I3.sx + I3.su)), message: L('Standardabweichungen addieren sich nicht; die Varianzen von x und u addieren sich.', 'Standard deviations do not add; the variances of x and u do.') },
        { value: round6(I3.beta * I3.su * I3.su / (I3.sx * I3.sx + I3.su * I3.su)), message: L('Das ist der Anteil des Rauschens. Die Steigung behält den Anteil des echten Signals.', 'That is the noise share. The slope keeps the share of the true signal.') }
      ],
      hints: [
        L(T`Die Steigung ist \(\operatorname{Cov}(\tilde x, y)/\operatorname{Var}(\tilde x)\).`, T`The slope is \(\operatorname{Cov}(\tilde x, y)/\operatorname{Var}(\tilde x)\).`),
        L(T`Multipliziere \(\operatorname{Cov}(x + u,\ ${tex(I3.beta)}\,x + \varepsilon)\) aus; unabhängige Teile haben Kovarianz 0.`, T`Expand \(\operatorname{Cov}(x + u,\ ${tex(I3.beta)}\,x + \varepsilon)\); independent parts have covariance 0.`),
        L(T`Für unabhängige \(x\) und \(u\) ist \(\operatorname{Var}(x + u) = \operatorname{Var}(x) + \operatorname{Var}(u)\).`, T`For independent \(x\) and \(u\), \(\operatorname{Var}(x + u) = \operatorname{Var}(x) + \operatorname{Var}(u)\).`)
      ],
      steps: [
        L(T`Ansatz: Steigung \(= \operatorname{Cov}(\tilde x, y)/\operatorname{Var}(\tilde x)\).`, T`Set-up: slope \(= \operatorname{Cov}(\tilde x, y)/\operatorname{Var}(\tilde x)\).`),
        L(T`\(\operatorname{Cov}(x + u,\ ${tex(I3.beta)}\,x + \varepsilon) = ${tex(I3.beta)} \cdot ${I3.sx * I3.sx} = ${tex(I3.beta * I3.sx * I3.sx)}\).`, T`\(\operatorname{Cov}(x + u,\ ${tex(I3.beta)}\,x + \varepsilon) = ${tex(I3.beta)} \cdot ${I3.sx * I3.sx} = ${tex(I3.beta * I3.sx * I3.sx)}\).`),
        L(T`\(\operatorname{Var}(\tilde x) = ${I3.sx * I3.sx} + ${I3.su * I3.su} = ${I3.sx * I3.sx + I3.su * I3.su}\), also Steigung \(${tex(I3_ANS)}\).`, T`\(\operatorname{Var}(\tilde x) = ${I3.sx * I3.sx} + ${I3.su * I3.su} = ${I3.sx * I3.sx + I3.su * I3.su}\), so slope \(${tex(I3_ANS)}\).`),
        L('Deutet: zur 0 hin verzerrt; mehr Daten helfen nicht, nur ein besseres Signal.', 'Interprets: biased towards 0; more data do not help, only a better signal.')
      ],
      solution: L(T`<p>Die Kleinste-Quadrate-Steigung strebt bei vielen Daten gegen \(\operatorname{Cov}(\tilde x, y)/\operatorname{Var}(\tilde x)\). Weil \(u\) und \(\varepsilon\) unabhängig von allem anderen sind, bleibt in der Kovarianz nur ein Term:</p>\[\operatorname{Cov}(x + u,\ ${tex(I3.beta)}\,x + \varepsilon) = ${tex(I3.beta)}\operatorname{Var}(x) = ${tex(I3.beta)} \cdot ${I3.sx * I3.sx} = ${tex(I3.beta * I3.sx * I3.sx)},\]\[\operatorname{Var}(\tilde x) = ${I3.sx * I3.sx} + ${I3.su * I3.su} = ${I3.sx * I3.sx + I3.su * I3.su}, \qquad \text{Steigung} = \frac{${tex(I3.beta * I3.sx * I3.sx)}}{${I3.sx * I3.sx + I3.su * I3.su}} = ${tex(I3_ANS)}.\]<p>Die wahre Wirkung ${num(I3.beta)} wird mit dem Faktor \(${I3.sx * I3.sx}/${I3.sx * I3.sx + I3.su * I3.su} = ${tex(I3_REL)}\) zur 0 hin gedrückt. Mehr Minuten ändern daran nichts: Das ist keine Streuung, sondern eine Verzerrung durch das Messrauschen.</p>`,
        T`<p>With many data the least-squares slope tends to \(\operatorname{Cov}(\tilde x, y)/\operatorname{Var}(\tilde x)\). Because \(u\) and \(\varepsilon\) are independent of everything else, only one term survives in the covariance:</p>\[\operatorname{Cov}(x + u,\ ${tex(I3.beta)}\,x + \varepsilon) = ${tex(I3.beta)}\operatorname{Var}(x) = ${tex(I3.beta)} \cdot ${I3.sx * I3.sx} = ${tex(I3.beta * I3.sx * I3.sx)},\]\[\operatorname{Var}(\tilde x) = ${I3.sx * I3.sx} + ${I3.su * I3.su} = ${I3.sx * I3.sx + I3.su * I3.su}, \qquad \text{slope} = \frac{${tex(I3.beta * I3.sx * I3.sx)}}{${I3.sx * I3.sx + I3.su * I3.su}} = ${tex(I3_ANS)}.\]<p>The true effect ${num(I3.beta)} is pushed towards 0 by the factor \(${I3.sx * I3.sx}/${I3.sx * I3.sx + I3.su * I3.su} = ${tex(I3_REL)}\). More minutes change nothing: this is not scatter but a bias caused by the measurement noise.</p>`),
      followUps: [
        {
          q: L(T`Nimm an, \(x\), \(u\) und \(\varepsilon\) haben alle den Mittelwert 0. Du siehst \(\tilde x = +10\) Lots. Welche Kursänderung sagt deine Regressionsgerade voraus – und ist das zu wenig?`, T`Assume \(x\), \(u\) and \(\varepsilon\) all have mean 0. You see \(\tilde x = +10\) lots. What price change does your regression line forecast – and is that too little?`),
          a: L(T`Mit Mittelwerten 0 ist der Achsenabschnitt 0, also \(${tex(I3_ANS)} \cdot 10 = ${tex(I3_FORECAST)}\) Ticks. Als Vorhersage aus \(\tilde x\) ist das richtig: Unter allen <em>linearen</em> Vorhersagen aus \(\tilde x\) hat diese Gerade den kleinsten mittleren quadratischen Fehler; sind \(x\) und \(u\) normalverteilt, ist sie sogar der bedingte Erwartungswert. Zu klein ist die Steigung ${num(I3_ANS)} nur als Maß dafür, wie stark echter Kaufdruck den Kurs bewegt.`,
            T`With means 0 the intercept is 0, so \(${tex(I3_ANS)} \cdot 10 = ${tex(I3_FORECAST)}\) ticks. As a forecast from \(\tilde x\) that is right: among all <em>linear</em> forecasts from \(\tilde x\) this line has the smallest mean squared error; if \(x\) and \(u\) are normal, it is even the conditional expectation. The slope ${num(I3_ANS)} is too small only as a measure of how strongly true buying pressure moves the price.`)
        },
        {
          q: L(T`Aus einer Studie weißt du, dass \(u\) die Standardabweichung ${I3.su} Lots hat. Wie kommst du an die wahre Steigung?`, T`From a study you know that \(u\) has standard deviation ${I3.su} lots. How do you get at the true slope?`),
          a: L(T`\(\operatorname{Var}(\tilde x) = ${I3.sx * I3.sx + I3.su * I3.su}\) misst du aus den Daten, also \(\operatorname{Var}(x) = ${I3.sx * I3.sx + I3.su * I3.su} - ${I3.su * I3.su} = ${I3.sx * I3.sx}\). Teile die geschätzte Steigung durch \(${I3.sx * I3.sx}/${I3.sx * I3.sx + I3.su * I3.su}\): \(${tex(I3_ANS)}/${tex(I3_REL)} = ${tex(I3.beta)}\).`,
            T`You measure \(\operatorname{Var}(\tilde x) = ${I3.sx * I3.sx + I3.su * I3.su}\) from the data, so \(\operatorname{Var}(x) = ${I3.sx * I3.sx + I3.su * I3.su} - ${I3.su * I3.su} = ${I3.sx * I3.sx}\). Divide the estimated slope by \(${I3.sx * I3.sx}/${I3.sx * I3.sx + I3.su * I3.su}\): \(${tex(I3_ANS)}/${tex(I3_REL)} = ${tex(I3.beta)}\).`)
        },
        {
          q: L('Du mittelst die Signale zweier Feeds, deren Fehler unabhängig sind, beide mit derselben Standardabweichung. Welche Steigung jetzt?', 'You average the signals of two feeds whose errors are independent, both with the same standard deviation. What slope now?'),
          a: L(T`Der Mittelwert der Fehler hat die Varianz \(${I3.su * I3.su}/2\). Steigung \(${tex(I3.beta)} \cdot ${I3.sx * I3.sx}/(${I3.sx * I3.sx} + ${tex(I3.su * I3.su / 2)}) \approx ${tex(I3_TWO, 3)}\): näher an ${num(I3.beta)}, weil das Signal weniger verrauscht ist.`,
            T`The average of the errors has variance \(${I3.su * I3.su}/2\). Slope \(${tex(I3.beta)} \cdot ${I3.sx * I3.sx}/(${I3.sx * I3.sx} + ${tex(I3.su * I3.su / 2)}) \approx ${tex(I3_TWO, 3)}\): closer to ${num(I3.beta)}, because the signal is less noisy.`)
        }
      ]
    }
  ]);
})(window.SL = window.SL || {});
