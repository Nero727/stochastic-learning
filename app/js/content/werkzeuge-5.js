/* Werkzeuge, Level 5: Integrale. Five card lessons and the level's practice tasks. */
(function (SL) {
  'use strict';

  const T = String.raw;
  const L = SL.L;
  const { h, clear } = SL.ui;
  const { tex, num, pct } = SL.fmt;
  const AREA = 'werkzeuge';
  const NS = 'http://www.w3.org/2000/svg';

  // ---------- Small numeric helpers ----------

  // Sum of n rectangles of equal width on [a, b], each as high as f at its right (or left) edge.
  function riemannSum(f, a, b, n, side) {
    const w = (b - a) / n;
    let sum = 0;
    for (let i = 0; i < n; i += 1) sum += f(a + (side === 'left' ? i : i + 1) * w) * w;
    return sum;
  }

  // Area under f by the midpoint rule – what the widgets show as "measured with rectangles".
  function numericArea(f, a, b, steps) {
    const n = steps || 1000;
    const w = (b - a) / n;
    let sum = 0;
    for (let i = 0; i < n; i += 1) sum += f(a + (i + 0.5) * w);
    return sum * w;
  }

  // "=" if tex(x, d) shows x exactly, "\approx" otherwise.
  const eqSign = (x, d) => (Math.abs(x - Number(x.toFixed(d))) < 1e-9 ? '=' : '\\approx');

  // ---------- Chart helpers (level-specific widgets built on SL.Chart) ----------

  function svgNode(tag, attrs) {
    const node = document.createElementNS(NS, tag);
    Object.keys(attrs).forEach((k) => node.setAttribute(k, attrs[k]));
    return node;
  }

  // The clipped group of an SL.Chart that holds bars and curves.
  const plotLayer = (chart) => chart.svg.querySelector('g[clip-path]');

  function curve(f, a, b, steps) {
    const n = steps || 200;
    const pts = [];
    for (let i = 0; i <= n; i += 1) {
      const x = a + ((b - a) * i) / n;
      pts.push([x, f(x)]);
    }
    return pts;
  }

  // Filled area under f between a and b, placed beneath everything else in the plot (y axis must start at 0).
  function shadeUnder(chart, f, a, b, cls) {
    if (!(b > a)) return;
    let d = 'M' + chart.px(a).toFixed(2) + ' ' + chart.py(0).toFixed(2);
    for (const [x, y] of curve(f, a, b, 160)) d += 'L' + chart.px(x).toFixed(2) + ' ' + chart.py(y).toFixed(2);
    d += 'L' + chart.px(b).toFixed(2) + ' ' + chart.py(0).toFixed(2) + 'Z';
    const layer = plotLayer(chart);
    layer.insertBefore(svgNode('path', { class: 'bar ' + (cls || 'c-emp'), d }), layer.firstChild);
  }

  // The rectangles of a Riemann sum; a 1px gap separates them while they are wide enough to tell apart.
  function drawRects(chart, f, a, b, n, side, cls) {
    const w = (b - a) / n;
    const layer = plotLayer(chart);
    const base = chart.py(0);
    for (let i = 0; i < n; i += 1) {
      const left = chart.px(a + i * w);
      const right = chart.px(a + (i + 1) * w);
      const top = chart.py(Math.max(0, f(a + (side === 'left' ? i : i + 1) * w)));
      const gap = right - left > 6 ? 1 : 0;
      layer.appendChild(svgNode('rect', {
        class: 'bar ' + (cls || 'c-emp'),
        x: (left + gap / 2).toFixed(2),
        y: top.toFixed(2),
        width: Math.max(0, right - left - gap).toFixed(2),
        height: Math.max(0, base - top).toFixed(2)
      }));
    }
  }

  /*
   * A function graph in a fresh box. o: { f, x, y, domain, height, xLabel, yLabel, xTicks, yTicks, yAxis,
   *   shade: [a, b], shadeCls, rects: { n, a, b, side, cls }, lineCls, rules: [{ x | y, cls, label }] }
   */
  function graph(el, o) {
    const box = h('div', { class: 'chart-wrap' });
    el.appendChild(box);
    const chart = SL.Chart(box, {
      x: o.x, y: o.y, height: o.height || 200, xLabel: o.xLabel, yLabel: o.yLabel,
      xTicks: o.xTicks, yTicks: o.yTicks, yAxis: o.yAxis
    });
    const dom = o.domain || o.x;
    if (o.shade) shadeUnder(chart, o.f, Math.max(o.shade[0], dom[0]), Math.min(o.shade[1], dom[1]), o.shadeCls);
    if (o.rects) drawRects(chart, o.f, o.rects.a, o.rects.b, o.rects.n, o.rects.side, o.rects.cls);
    chart.line(curve(o.f, dom[0], dom[1], 240), { cls: o.lineCls || 'c-theory' });
    (o.rules || []).forEach((r) => (r.x !== undefined ? chart.vline(r.x, r) : chart.hline(r.y, r)));
    return chart;
  }

  // ---------- Lesson 1: area under a curve ----------

  const sq = (x) => x * x;
  const SPEED = {
    x: [0, 10], y: [0, 22], height: 190, yTicks: [0, 5, 10, 15, 20],
    xLabel: L('Zeit t (s)', 'time t (s)'), yLabel: L('Tempo (m/s)', 'speed (m/s)')
  };
  const rising = (t) => 2 * t;
  const speedChart = (extra) => (el) => graph(el, Object.assign({ f: rising }, SPEED, extra));
  const TOP_RULE = { y: 20, cls: 'c-muted', label: '20 m/s' };
  const SQ = { f: sq, x: [0, 2], y: [0, 4.4], height: 200, xLabel: 'x', xTicks: [0, 0.5, 1, 1.5, 2], yTicks: [0, 1, 2, 3, 4] };
  const sqRects = (n) => (el) => graph(el, Object.assign({}, SQ, { rects: { n, a: 0, b: 2, side: 'right' } }));
  const R2 = riemannSum(sq, 0, 2, 2, 'right');
  const R4 = riemannSum(sq, 0, 2, 4, 'right');
  const RIGHT_SUMS = [4, 8, 16, 32].map((n) => num(riemannSum(sq, 0, 2, n, 'right'), 2)).join('; ');
  const ORDER_RATES = [2, 6];
  const ORDER_TOTAL = 5 * ORDER_RATES[0] + 5 * ORDER_RATES[1];

  function rateSteps(el) {
    const box = h('div', { class: 'chart-wrap' });
    el.appendChild(box);
    const chart = SL.Chart(box, {
      x: [0, 10], y: [0, 7], height: 180, yTicks: [0, 2, 4, 6],
      xLabel: L('Zeit (Minuten)', 'time (minutes)'), yLabel: L('Orders pro Minute', 'orders per minute')
    });
    chart.hist([0, 5, 10], ORDER_RATES, { cls: 'c-emp' });
    chart.step([[0, ORDER_RATES[0]], [5, ORDER_RATES[1]]], { cls: 'c-theory', until: 10 });
  }

  // Right-endpoint rectangles under x² on [0, 2]; doubling n shows the sum settling down.
  function riemannWidget(el, api) {
    const MAX = 128;
    let n = 1;
    const seen = new Set([1]);
    const chartBox = h('div', { class: 'chart-wrap' });
    const stats = h('div', { class: 'sim-stats' });
    const tableBox = h('div', { class: 'table-scroll' });
    const nSlider = SL.ui.slider({
      label: L('Anzahl der Rechtecke n', 'Number of rectangles n'),
      min: 1, max: MAX, step: 1, value: 1,
      format: (v) => String(v),
      onInput: (v) => { n = v; draw(); },
      onChange: (v) => { seen.add(v); draw(); }
    });
    const double = SL.ui.button(L('Rechtecke verdoppeln', 'Double the rectangles'), () => {
      n = Math.min(MAX, n * 2);
      nSlider.set(n);
      seen.add(n);
      draw();
    }, 'btn-primary');
    const reset = SL.ui.button(L('Zurück auf 1', 'Back to 1'), () => {
      n = 1;
      nSlider.set(1);
      draw();
    });
    el.append(h('div', { class: 'sim-buttons' }, double, reset), nSlider.el, chartBox, stats, tableBox);

    function draw() {
      clear(chartBox);
      const chart = SL.Chart(chartBox, { x: [0, 2], y: [0, 4.4], height: 210, xLabel: 'x', xTicks: SQ.xTicks, yTicks: SQ.yTicks });
      drawRects(chart, sq, 0, 2, n, 'right', 'c-emp');
      chart.line(curve(sq, 0, 2), { cls: 'c-theory' });
      const sum = riemannSum(sq, 0, 2, n, 'right');
      stats.textContent = L(n + (n === 1 ? ' Rechteck' : ' Rechtecke') + ' der Breite ' + num(2 / n, 4) + '; Summe der Flächen ≈ ' + num(sum, 4),
        n + (n === 1 ? ' rectangle' : ' rectangles') + ' of width ' + num(2 / n, 4) + '; sum of areas ≈ ' + num(sum, 4));
      clear(tableBox);
      const rows = Array.from(seen).sort((a, b) => a - b).map((k) => [String(k), num(riemannSum(sq, 0, 2, k, 'right'), 4)]);
      tableBox.appendChild(SL.ui.statTable([L('Rechtecke n', 'Rectangles n'), L('Summe der Flächen', 'Sum of areas')], rows));
      if (n >= 32) api.done();
    }
    draw();
  }

  SL.registerCardLesson({
    id: 'wz5-flaeche',
    area: AREA,
    level: 5,
    order: 1,
    title: L('Fläche unter einer Kurve', 'Area under a curve'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L('<p>Ein Auto fährt los und wird gleichmäßig schneller: in 10 Sekunden von 0 auf 20 m/s. Wie weit kommt es in diesen 10 Sekunden?</p>',
          '<p>A car pulls away and speeds up evenly: from 0 to 20 m/s in 10 seconds. How far does it get in these 10 seconds?</p>'),
        widget: speedChart({}),
        options: [
          { value: 200, label: '200 m', why: L('Das tippen viele: 20 m/s mal 10 s. Aber fährt das Auto wirklich die ganze Zeit 20 m/s?', 'Many people go for this: 20 m/s times 10 s. But does the car really drive at 20 m/s the whole time?') },
          { value: 100, label: '100 m', why: L('Ein guter Tipp – gleich kannst du ihn begründen.', 'A good guess – soon you’ll be able to explain it.') },
          { value: 50, label: '50 m', why: L('Vorsichtig geschätzt – wir rechnen es gleich nach.', 'A cautious guess – we’ll check it shortly.') }
        ],
        layout: 'grid',
        explain: L('<p>„Tempo mal Zeit“ klappt nur, wenn das Tempo konstant ist. Schauen wir uns zuerst diesen einfachen Fall an – als Bild.</p>',
          '<p>“Speed times time” only works when the speed is constant. Let’s look at that simple case first – as a picture.</p>')
      },
      {
        type: 'number',
        body: L('<p>Der einfache Fall: Ein Auto fährt die ganzen 10 Sekunden konstant mit 20 m/s. Wie viele Meter legt es zurück?</p>',
          '<p>The simple case: a car drives at a constant 20 m/s for the full 10 seconds. How many metres does it cover?</p>'),
        widget: (el) => graph(el, Object.assign({}, SPEED, { f: () => 20, shade: [0, 10] })),
        answer: 20 * 10,
        tol: { abs: 0.01 },
        percentHint: false,
        unit: 'm',
        mistakes: [{ value: 30, message: L('Tempo und Zeit werden multipliziert, nicht addiert.', 'Speed and time are multiplied, not added.') }],
        explain: L(T`<p>\(20 \cdot 10 = 200\) m. Schau aufs Bild: Das ist genau die Fläche des blauen Rechtecks – Höhe 20 (Tempo) mal Breite 10 (Zeit).</p><p><strong>Weg = Fläche unter dem Tempo-Graphen.</strong></p>`,
          T`<p>\(20 \cdot 10 = 200\) m. Look at the picture: that is exactly the area of the blue rectangle – height 20 (speed) times width 10 (time).</p><p><strong>Distance = area under the speed graph.</strong></p>`)
      },
      {
        type: 'choice',
        body: L('<p>Zurück zum Auto, das von 0 auf 20 m/s beschleunigt. Kommt es in den 10 Sekunden weiter als 200 m, weniger weit oder genauso weit?</p>',
          '<p>Back to the car that speeds up from 0 to 20 m/s. In the 10 seconds, does it get further than 200 m, less far, or exactly as far?</p>'),
        widget: speedChart({ rules: [TOP_RULE] }),
        options: [
          { value: 'more', label: L('Weiter als 200 m', 'Further than 200 m'), why: L('Es fährt nie schneller als 20 m/s – weiter als mit konstant 20 m/s kann es nicht kommen.', 'It never goes faster than 20 m/s – it can’t get further than at a constant 20 m/s.') },
          { value: 'less', label: L('Weniger weit', 'Less far') },
          { value: 'same', label: L('Genauso weit', 'Exactly as far'), why: L('Die 20 m/s erreicht es erst im letzten Moment. Davor ist es langsamer.', 'It only reaches 20 m/s at the very last moment. Before that it is slower.') }
        ],
        answer: 'less',
        explain: L('<p>Unter der schrägen Linie liegt nur ein <strong>Dreieck</strong> – die Hälfte des Rechtecks von eben.</p>',
          '<p>Under the sloping line there is only a <strong>triangle</strong> – half of the rectangle from before.</p>')
      },
      {
        type: 'number',
        given: L('Ein Auto beschleunigt gleichmäßig in 10 Sekunden von 0 auf 20 m/s.', 'A car speeds up evenly from 0 to 20 m/s in 10 seconds.'),
        body: L('<p>Wie weit kommt das beschleunigende Auto also? Berechne die Fläche des blauen Dreiecks.</p>',
          '<p>So how far does the accelerating car get? Work out the area of the blue triangle.</p>'),
        widget: speedChart({ shade: [0, 10], rules: [TOP_RULE] }),
        answer: 0.5 * 10 * 20,
        tol: { abs: 0.01 },
        percentHint: false,
        unit: 'm',
        hint: L('Ein Dreieck ist halb so groß wie das Rechteck mit derselben Breite und Höhe.', 'A triangle is half the size of the rectangle with the same width and height.'),
        mistakes: [{ value: 200, message: L('Das ist das ganze Rechteck – als ob das Auto die ganze Zeit 20 m/s führe.', 'That is the whole rectangle – as if the car drove at 20 m/s the whole time.') }],
        scaffold: {
          body: L('<p>Wie groß ist das Rechteck mit Breite 10 und Höhe 20?</p>', '<p>What is the area of the rectangle with width 10 and height 20?</p>'),
          options: [
            { value: 200, label: '200' },
            { value: 30, label: '30', why: L('Breite mal Höhe, nicht plus.', 'Width times height, not plus.') },
            { value: 2, label: '2', why: L('Breite mal Höhe, nicht geteilt.', 'Width times height, not divided.') }
          ],
          answer: 200,
          explain: L('Genau. Das Dreieck ist die Hälfte davon.', 'Exactly. The triangle is half of it.')
        },
        explain: L(T`<p>\(\tfrac12 \cdot 10 \cdot 20 = 100\) m – halb so weit wie mit konstant 20 m/s. Das passt: Im Schnitt fährt das Auto 10 m/s.</p>`,
          T`<p>\(\tfrac12 \cdot 10 \cdot 20 = 100\) m – half as far as at a constant 20 m/s. That makes sense: on average the car does 10 m/s.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Und wenn der Graph gekrümmt ist, etwa \(f(x) = x^2\) zwischen 0 und 2? Wir füllen die Fläche mit Rechtecken: zwei Stück der Breite 1, jedes so hoch wie die Kurve an seinem <strong>rechten</strong> Rand, also \(f(1) = 1\) und \(f(2) = 4\). Wie groß ist ihre Gesamtfläche?</p>`,
          T`<p>And if the graph is curved, say \(f(x) = x^2\) between 0 and 2? We fill the area with rectangles: two of width 1, each as high as the curve at its <strong>right</strong> edge, so \(f(1) = 1\) and \(f(2) = 4\). What is their total area?</p>`),
        widget: sqRects(2),
        answer: R2,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [{ value: 4, message: L('Das ist nur das rechte Rechteck. Addiere beide.', 'That is only the right-hand rectangle. Add both.') }],
        explain: T`<p>\(1 \cdot 1 + 1 \cdot 4 = ${tex(R2)}\).</p>`
      },
      {
        type: 'choice',
        body: L('<p>Ist die Gesamtfläche der beiden Rechtecke größer oder kleiner als die Fläche unter der Kurve?</p>',
          '<p>Is the total area of the two rectangles larger or smaller than the area under the curve?</p>'),
        widget: sqRects(2),
        options: [
          { value: 'larger', label: L('Größer', 'Larger') },
          { value: 'smaller', label: L('Kleiner', 'Smaller'), why: L('Schau auf die Ecken oben links: Die Rechtecke ragen über die Kurve hinaus.', 'Look at the top-left corners: the rectangles stick out above the curve.') },
          { value: 'equal', label: L('Genau gleich', 'Exactly equal'), why: L('Dann müssten die Rechtecke genau unter die Kurve passen – sie ragen aber darüber hinaus.', 'Then the rectangles would have to fit exactly under the curve – but they stick out above it.') }
        ],
        answer: 'larger',
        layout: 'grid',
        explain: L('<p>Größer: Jedes Rechteck nimmt die Höhe am rechten Rand – dort ist die steigende Kurve am höchsten. Die 5 ist also zu viel.</p>',
          '<p>Larger: each rectangle takes the height at its right edge – where the rising curve is highest. So 5 is too much.</p>')
      },
      {
        type: 'number',
        body: L(T`<p>Mehr, dafür schmalere Rechtecke: vier Stück der Breite \(0{,}5\). Ihre Höhen am rechten Rand sind \(f(0{,}5) = 0{,}25\), \(f(1) = 1\), \(f(1{,}5) = 2{,}25\) und \(f(2) = 4\). Wie groß ist ihre Gesamtfläche?</p>`,
          T`<p>More but narrower rectangles: four of width \(0.5\). Their heights at the right edge are \(f(0.5) = 0.25\), \(f(1) = 1\), \(f(1.5) = 2.25\) and \(f(2) = 4\). What is their total area?</p>`),
        widget: sqRects(4),
        answer: R4,
        percentHint: false,
        mistakes: [{ value: R4 / 0.5, message: L('Du hast die Höhen addiert, aber nicht mit der Breite 0,5 multipliziert.', 'You added the heights but did not multiply by the width 0.5.') }],
        scaffold: {
          body: L('<p>Die Fläche eines Rechtecks ist Breite mal Höhe. Mit welcher Zahl wird jede Höhe multipliziert?</p>',
            '<p>The area of a rectangle is width times height. Which number is each height multiplied by?</p>'),
          options: [
            { value: 0.5, label: L('0,5', '0.5') },
            { value: 1, label: '1', why: L('Die Rechtecke sind jetzt schmaler als 1.', 'The rectangles are now narrower than 1.') },
            { value: 4, label: '4', why: L('4 ist die Anzahl der Rechtecke, nicht ihre Breite.', '4 is the number of rectangles, not their width.') }
          ],
          answer: 0.5,
          explain: L('Genau: die Breite 0,5.', 'Exactly: the width 0.5.')
        },
        explain: L(T`<p>\(0{,}5 \cdot (0{,}25 + 1 + 2{,}25 + 4) = 0{,}5 \cdot 7{,}5 = ${tex(R4)}\). Weniger als 5: Schmalere Rechtecke ragen weniger über die Kurve hinaus.</p>`,
          T`<p>\(0.5 \cdot (0.25 + 1 + 2.25 + 4) = 0.5 \cdot 7.5 = ${tex(R4)}\). Less than 5: narrower rectangles stick out less above the curve.</p>`)
      },
      {
        type: 'sim',
        body: L('<p>Jetzt du: Verdopple die Zahl der Rechtecke immer wieder – mindestens bis 32. Beobachte die Summe ihrer Flächen.</p>',
          '<p>Your turn: keep doubling the number of rectangles – at least up to 32. Watch the sum of their areas.</p>'),
        widget: riemannWidget,
        explain: L('Die Rechtecke schmiegen sich immer enger an die Kurve, und ihre Summe ändert sich immer weniger.',
          'The rectangles hug the curve ever more closely, and their sum changes less and less.')
      },
      {
        type: 'choice',
        given: L(T`Die Fläche unter \(f(x) = x^2\) von 0 bis 2 wird durch gleich breite Rechtecke angenähert, jedes so hoch wie die Kurve an seinem rechten Rand. Summe der Rechteckflächen bei 4; 8; 16; 32 Rechtecken: ${RIGHT_SUMS}.`,
          T`The area under \(f(x) = x^2\) from 0 to 2 is approximated by rectangles of equal width, each as high as the curve at its right edge. Sum of the rectangle areas with 4; 8; 16; 32 rectangles: ${RIGHT_SUMS}.`),
        body: L('<p>Was passiert mit der Summe der Rechteckflächen, wenn die Zahl der Rechtecke immer weiter wächst?</p>',
          '<p>What happens to the sum of the rectangle areas as the number of rectangles keeps growing?</p>'),
        options: [
          { value: 'settles', label: L('Sie nähert sich einem festen Wert, etwa 2,7', 'It approaches a fixed value, about 2.7') },
          { value: 'grows', label: L('Sie wächst immer weiter – mehr Rechtecke, mehr Fläche', 'It keeps growing – more rectangles, more area'), why: L('Mehr Rechtecke heißt auch schmalere Rechtecke. Die Summe ist von 8 über 5 auf 3,75 gesunken.', 'More rectangles also means narrower rectangles. The sum fell from 8 to 5 to 3.75.') },
          { value: 'zero', label: L('Sie schrumpft gegen 0, weil die Rechtecke immer schmaler werden', 'It shrinks to 0 because the rectangles get ever narrower'), why: L('Jedes einzelne wird schmaler, aber es kommen entsprechend mehr dazu. Die Summe bleibt bei der Fläche unter der Kurve.', 'Each one gets narrower, but correspondingly more are added. The sum stays at the area under the curve.') }
        ],
        answer: 'settles',
        explain: L(T`<p>Dieser Grenzwert ist die Fläche unter der Kurve. Man nennt ihn das <strong>Integral</strong> und schreibt</p>\[\int_0^2 x^2\,dx \approx 2{,}67.\]<p>Das \(\int\) ist ein langgezogenes S für „Summe“, das \(dx\) erinnert an die Breite der schmalen Rechtecke. Den exakten Wert berechnest du in der nächsten Lektion.</p>`,
          T`<p>This limit is the area under the curve. It is called the <strong>integral</strong> and written</p>\[\int_0^2 x^2\,dx \approx 2.67.\]<p>The \(\int\) is a stretched S for “sum”; the \(dx\) recalls the width of the thin rectangles. You’ll compute the exact value in the next lesson.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Was bedeutet \(\int_1^3 f(x)\,dx\)?</p>`, T`<p>What does \(\int_1^3 f(x)\,dx\) mean?</p>`),
        options: [
          { value: 'area', label: L('Die Fläche unter dem Graphen von f zwischen x = 1 und x = 3', 'The area under the graph of f between x = 1 and x = 3') },
          { value: 'diff', label: L(T`Die Differenz \(f(3) - f(1)\)`, T`The difference \(f(3) - f(1)\)`), why: L('Das ist der Höhenunterschied des Graphen, nicht die Fläche darunter.', 'That is the change in height of the graph, not the area under it.') },
          { value: 'slope', label: L('Die Steigung von f zwischen 1 und 3', 'The slope of f between 1 and 3'), why: L('Steigungen gehören zu Ableitungen (Level 4). Das Integral misst eine Fläche.', 'Slopes belong to derivatives (level 4). The integral measures an area.') }
        ],
        answer: 'area',
        explain: L(T`<p>Die Zahlen unten und oben am \(\int\) heißen <strong>Grenzen</strong>: Sie sagen, von wo bis wo die Fläche reicht. (In diesem Level sind alle Funktionen \(\ge 0\), Flächen also nie negativ.)</p>`,
          T`<p>The numbers at the bottom and top of the \(\int\) are called the <strong>bounds</strong>: they say from where to where the area reaches. (In this level all functions are \(\ge 0\), so areas are never negative.)</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Ein Market Maker zählt Marktorders: In den ersten 5 Minuten kommen im Schnitt 2 pro Minute, in den nächsten 5 Minuten 6 pro Minute. Wie viele Orders sind über die 10 Minuten insgesamt zu erwarten – also wie groß ist die Fläche unter dem Graphen der Rate?</p>',
          '<p>A market maker counts market orders: in the first 5 minutes 2 arrive per minute on average, in the next 5 minutes 6 per minute. How many orders are expected over the 10 minutes in total – that is, what is the area under the graph of the rate?</p>'),
        widget: rateSteps,
        answer: ORDER_TOTAL,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: ORDER_RATES[0] + ORDER_RATES[1], message: L('Du hast die Raten addiert. Jede gilt aber 5 Minuten lang: Rate mal Zeit.', 'You added the rates. But each one lasts 5 minutes: rate times time.') },
          { value: 10 * ORDER_RATES[1], message: L('6 pro Minute gilt nur in der zweiten Hälfte.', '6 per minute only holds in the second half.') },
          { value: 10 * ORDER_RATES[0], message: L('2 pro Minute gilt nur in der ersten Hälfte.', '2 per minute only holds in the first half.') }
        ],
        explain: L(T`<p>Zwei Rechtecke: \(2 \cdot 5 + 6 \cdot 5 = 10 + 30 = ${ORDER_TOTAL}\) Orders. Rate mal Zeit ergibt eine Anzahl – genau wie Tempo mal Zeit einen Weg.</p>`,
          T`<p>Two rectangles: \(2 \cdot 5 + 6 \cdot 5 = 10 + 30 = ${ORDER_TOTAL}\) orders. Rate times time gives a count – just as speed times time gives a distance.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Berechne \(\int_0^4 \tfrac{x}{2}\,dx\), die Fläche unter der Geraden \(f(x) = \tfrac{x}{2}\) zwischen 0 und 4.</p>`,
          T`<p>Compute \(\int_0^4 \tfrac{x}{2}\,dx\), the area under the straight line \(f(x) = \tfrac{x}{2}\) between 0 and 4.</p>`),
        answer: 0.5 * 4 * 2,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 8, message: L('Das ist das ganze Rechteck 4 · 2. Unter der Geraden liegt nur ein Dreieck.', 'That is the whole rectangle 4 · 2. Only a triangle lies under the line.') },
          { value: 2, message: L('Das ist die Höhe f(4), nicht die Fläche.', 'That is the height f(4), not the area.') }
        ],
        explain: L(T`<p>Ein Dreieck mit Breite 4 und Höhe \(f(4) = 2\): \(\tfrac12 \cdot 4 \cdot 2 = 4\).</p>`,
          T`<p>A triangle with width 4 and height \(f(4) = 2\): \(\tfrac12 \cdot 4 \cdot 2 = 4\).</p>`)
      }
    ]
  });

  // ---------- Lesson 2: antiderivatives ----------

  // Area A(x) under x² from 0 to x with the thin strip that is added next.
  function accumulatorWidget(el) {
    const STRIP = 0.2;
    const chartBox = h('div', { class: 'chart-wrap' });
    const stats = h('div', { class: 'sim-stats' });
    const xs = SL.ui.slider({ label: L('Stelle x', 'Point x'), min: 0.2, max: 1.8, step: 0.05, value: 1, format: (v) => num(v, 2), onInput: () => draw() });
    el.append(xs.el, chartBox,
      SL.ui.legend([{ cls: 'c-emp', label: L('Fläche A(x)', 'Area A(x)') }, { cls: 'c-alt', label: L('neuer Streifen', 'new strip') }]),
      stats);

    function draw() {
      const x = xs.value;
      clear(chartBox);
      const chart = SL.Chart(chartBox, { x: [0, 2], y: [0, 4.4], height: 200, xLabel: 'x', xTicks: SQ.xTicks, yTicks: SQ.yTicks });
      shadeUnder(chart, sq, 0, x, 'c-emp');
      shadeUnder(chart, sq, x, x + STRIP, 'c-alt');
      chart.line(curve(sq, 0, 2), { cls: 'c-theory' });
      stats.textContent = L('A(x) ≈ ' + num(Math.pow(x, 3) / 3, 3) + '; Streifen ≈ f(x) · 0,2 = ' + num(sq(x) * STRIP, 3),
        'A(x) ≈ ' + num(Math.pow(x, 3) / 3, 3) + '; strip ≈ f(x) · 0.2 = ' + num(sq(x) * STRIP, 3));
    }
    draw();
  }

  function ftcPicture(el) {
    const chart = graph(el, {
      f: sq, x: [0, 2.2], y: [0, 5], height: 200, xLabel: 'x', xTicks: [0, 1, 2], yTicks: [0, 1, 2, 3, 4, 5],
      shade: [1, 2], rules: [{ x: 1, cls: 'c-muted', label: 'a' }, { x: 2, cls: 'c-muted', label: 'b' }]
    });
    shadeUnder(chart, sq, 0, 1, 'c-muted');
    el.appendChild(SL.ui.legend([
      { cls: 'c-muted', label: L('Fläche von 0 bis a', 'area from 0 to a') },
      { cls: 'c-emp', label: L('Fläche von a bis b', 'area from a to b') }
    ]));
  }

  const CUBE_AREA = 8 / 3;

  SL.registerCardLesson({
    id: 'wz5-stammfunktion',
    area: AREA,
    level: 5,
    order: 2,
    title: L('Stammfunktionen', 'Antiderivatives'),
    minutes: 10,
    cards: [
      {
        type: 'choice',
        body: L(T`<p>Ableiten macht aus einer Funktion ihre Steigung. Kann man das auch rückwärts spielen? Welche Funktion hat die Ableitung \(2x\)?</p>`,
          T`<p>Differentiating turns a function into its slope. Can you run that backwards? Which function has the derivative \(2x\)?</p>`),
        options: [
          { value: 'x2', label: T`\(x^2\)` },
          { value: 'two', label: T`\(2\)`, why: L('Die Ableitung einer Konstanten ist 0, nicht 2x.', 'The derivative of a constant is 0, not 2x.') },
          { value: '2x2', label: T`\(2x^2\)`, why: L(T`\((2x^2)' = 4x\) – doppelt so viel wie gesucht.`, T`\((2x^2)' = 4x\) – twice as much as wanted.`) }
        ],
        answer: 'x2',
        layout: 'grid',
        explain: L(T`<p>\((x^2)' = 2x\) – die Potenzregel aus Level 4, rückwärts gelesen.</p>`, T`<p>\((x^2)' = 2x\) – the power rule from level 4, read backwards.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Welche dieser Funktionen hat <strong>ebenfalls</strong> die Ableitung \(2x\)?</p>`, T`<p>Which of these functions <strong>also</strong> has the derivative \(2x\)?</p>`),
        options: [
          { value: 'plus5', label: T`\(x^2 + 5\)` },
          { value: 'plus5x', label: T`\(x^2 + 5x\)`, why: T`\((x^2 + 5x)' = 2x + 5\).` },
          { value: 'times5', label: T`\(5x^2\)`, why: T`\((5x^2)' = 10x\).` }
        ],
        answer: 'plus5',
        layout: 'grid',
        explain: L(T`<p>Eine Konstante fällt beim Ableiten weg: Jede Funktion \(x^2 + C\) hat die Ableitung \(2x\).</p><p>Eine Funktion \(F\) mit \(F' = f\) heißt <strong>Stammfunktion</strong> von \(f\). Sie ist nur bis auf eine Konstante \(C\) festgelegt.</p>`,
          T`<p>A constant disappears when you differentiate: every function \(x^2 + C\) has the derivative \(2x\).</p><p>A function \(F\) with \(F' = f\) is called an <strong>antiderivative</strong> of \(f\). It is only fixed up to a constant \(C\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Welche Funktion ist eine Stammfunktion von \(f(x) = x^3\)? Prüfe die Kandidaten, indem du sie ableitest.</p>`,
          T`<p>Which function is an antiderivative of \(f(x) = x^3\)? Check the candidates by differentiating them.</p>`),
        options: [
          { value: 'x4', label: T`\(x^4\)`, why: L(T`\((x^4)' = 4x^3\) – viermal zu viel.`, T`\((x^4)' = 4x^3\) – four times too much.`) },
          { value: 'x4q', label: T`\(\tfrac{x^4}{4}\)` },
          { value: '3x2', label: T`\(3x^2\)`, why: L(T`Das ist die Ableitung von \(x^3\) – die falsche Richtung.`, T`That is the derivative of \(x^3\) – the wrong direction.`) }
        ],
        answer: 'x4q',
        layout: 'grid',
        scaffold: {
          body: L(T`<p>Was ist die Ableitung von \(x^4\)?</p>`, T`<p>What is the derivative of \(x^4\)?</p>`),
          options: [
            { value: 'a', label: T`\(4x^3\)` },
            { value: 'b', label: T`\(x^3\)`, why: L('Potenzregel: Der Exponent wandert als Faktor nach vorn.', 'Power rule: the exponent moves to the front as a factor.') },
            { value: 'c', label: T`\(4x^4\)`, why: L('Beim Ableiten sinkt der Exponent um 1.', 'Differentiating lowers the exponent by 1.') }
          ],
          answer: 'a',
          explain: L(T`Genau – \(x^4\) ist also viermal zu groß. Teile durch 4.`, T`Exactly – so \(x^4\) is four times too big. Divide by 4.`)
        },
        explain: L(T`<p>\(\left(\tfrac{x^4}{4}\right)' = \tfrac{4x^3}{4} = x^3\). Das Muster: Exponent um 1 erhöhen, durch den neuen Exponenten teilen.</p>`,
          T`<p>\(\left(\tfrac{x^4}{4}\right)' = \tfrac{4x^3}{4} = x^3\). The pattern: raise the exponent by 1, divide by the new exponent.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Das Muster allgemein: Eine Stammfunktion von \(x^n\) ist \(\dfrac{x^{n+1}}{n+1}\). Welche Funktion ist demnach eine Stammfunktion von \(x^5\)?</p>`,
          T`<p>The pattern in general: an antiderivative of \(x^n\) is \(\dfrac{x^{n+1}}{n+1}\). Which function is therefore an antiderivative of \(x^5\)?</p>`),
        options: [
          { value: 'six', label: T`\(\tfrac{x^6}{6}\)` },
          { value: 'five', label: T`\(\tfrac{x^6}{5}\)`, why: L('Teile durch den neuen Exponenten 6.', 'Divide by the new exponent 6.') },
          { value: 'deriv', label: T`\(5x^4\)`, why: L(T`Das ist die Ableitung von \(x^5\).`, T`That is the derivative of \(x^5\).`) }
        ],
        answer: 'six',
        layout: 'grid',
        explain: L(T`<p>\(\left(\tfrac{x^6}{6}\right)' = x^5\). Die Regel gilt für alle \(n \ne -1\), auch für negative Exponenten. Für \(n = -1\), also \(\tfrac1x\), hilft Level 4: \((\ln x)' = \tfrac1x\).</p>`,
          T`<p>\(\left(\tfrac{x^6}{6}\right)' = x^5\). The rule holds for every \(n \ne -1\), negative exponents included. For \(n = -1\), that is \(\tfrac1x\), level 4 helps: \((\ln x)' = \tfrac1x\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Was haben Stammfunktionen mit Flächen zu tun? Sei \(A(x)\) die Fläche unter der Kurve von 0 bis zur Stelle x. Schiebst du x ein Stück weiter, kommt ein schmaler Streifen hinzu (grün). Wie hoch ist dieser Streifen ungefähr?</p>`,
          T`<p>What do antiderivatives have to do with areas? Let \(A(x)\) be the area under the curve from 0 up to the point x. If you move x a little further, a thin strip is added (green). Roughly how tall is this strip?</p>`),
        widget: accumulatorWidget,
        options: [
          { value: 'f', label: L(T`\(f(x)\), so hoch wie die Kurve an der Stelle x`, T`\(f(x)\), as tall as the curve at x`) },
          { value: 'A', label: L(T`\(A(x)\), so groß wie die bisherige Fläche`, T`\(A(x)\), as large as the area so far`), why: L('Der Streifen reicht vom Boden bis zur Kurve. Was links davon liegt, spielt für seine Höhe keine Rolle.', 'The strip reaches from the axis up to the curve. What lies to its left doesn’t matter for its height.') },
          { value: 'slope', label: L(T`\(f'(x)\), die Steigung der Kurve`, T`\(f'(x)\), the slope of the curve`), why: L('Die Steigung sagt, wie steil die Kurve ist, nicht wie hoch. Der Streifen reicht bis zur Kurve.', 'The slope tells you how steep the curve is, not how high. The strip reaches up to the curve.') }
        ],
        answer: 'f',
        explain: L(T`<p>Pro kleinem Schritt wächst die Fläche um etwa \(f(x)\) mal Breite. Die Wachstumsrate von \(A\) ist also \(f\):</p>\[A'(x) = f(x).\]<p>Die Flächenfunktion ist eine Stammfunktion von \(f\)!</p>`,
          T`<p>For each small step the area grows by about \(f(x)\) times the width. So the growth rate of \(A\) is \(f\):</p>\[A'(x) = f(x).\]<p>The area function is an antiderivative of \(f\)!</p>`)
      },
      {
        type: 'info',
        title: L('Der Hauptsatz', 'The fundamental theorem'),
        body: L(T`<p>Weil die Flächenfunktion eine Stammfunktion ist, gilt für jede Stammfunktion \(F\) von \(f\):</p>\[\int_a^b f(x)\,dx = F(b) - F(a).\]<p>Fläche bis b minus Fläche bis a – übrig bleibt genau die Fläche zwischen a und b. Rechtecke brauchst du dafür nicht mehr.</p>`,
          T`<p>Because the area function is an antiderivative, for every antiderivative \(F\) of \(f\):</p>\[\int_a^b f(x)\,dx = F(b) - F(a).\]<p>Area up to b minus area up to a – what remains is exactly the area between a and b. No more rectangles needed.</p>`),
        widget: ftcPicture
      },
      {
        type: 'number',
        body: L(T`<p>Jetzt die Belohnung: In der letzten Lektion pendelten sich die Rechtecke bei etwa \(2{,}7\) ein. Berechne \(\int_0^2 x^2\,dx\) exakt mit der Stammfunktion \(F(x) = \tfrac{x^3}{3}\).</p>`,
          T`<p>Now the reward: in the last lesson the rectangles settled at about \(2.7\). Compute \(\int_0^2 x^2\,dx\) exactly using the antiderivative \(F(x) = \tfrac{x^3}{3}\).</p>`),
        answer: CUBE_AREA,
        answerText: L('8/3 ≈ ' + num(CUBE_AREA, 3), '8/3 ≈ ' + num(CUBE_AREA, 3)),
        percentHint: false,
        mistakes: [
          { value: 8, message: L(T`Du hast vergessen, durch 3 zu teilen: \(F(2) = \tfrac{8}{3}\).`, T`You forgot to divide by 3: \(F(2) = \tfrac{8}{3}\).`) },
          { value: 4, message: L('Das ist f(2), die Höhe der Kurve – nicht die Fläche.', 'That is f(2), the height of the curve – not the area.') }
        ],
        scaffold: {
          body: L(T`<p>Was ist \(F(2) = \tfrac{2^3}{3}\)?</p>`, T`<p>What is \(F(2) = \tfrac{2^3}{3}\)?</p>`),
          options: [
            { value: 'a', label: T`\(\tfrac83\)` },
            { value: 'b', label: T`\(8\)`, why: L('Nicht durch 3 geteilt.', 'Not divided by 3.') },
            { value: 'c', label: T`\(\tfrac23\)`, why: L(T`Erst hoch 3: \(2^3 = 8\).`, T`Cube first: \(2^3 = 8\).`) }
          ],
          answer: 'a',
          explain: L(T`Genau. Und \(F(0) = 0\).`, T`Exactly. And \(F(0) = 0\).`)
        },
        explain: L(T`<p>\(F(2) - F(0) = \tfrac83 - 0 = \tfrac83 \approx ${tex(CUBE_AREA, 3)}\) – genau der Wert, dem sich die Rechtecke genähert haben. Ganz ohne Rechtecke.</p>`,
          T`<p>\(F(2) - F(0) = \tfrac83 - 0 = \tfrac83 \approx ${tex(CUBE_AREA, 3)}\) – exactly the value the rectangles approached. Without any rectangles.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Berechne \(\int_1^3 2x\,dx\). Eine Stammfunktion von \(2x\) kennst du schon.</p>`, T`<p>Compute \(\int_1^3 2x\,dx\). You already know an antiderivative of \(2x\).</p>`),
        answer: 3 * 3 - 1 * 1,
        tol: { abs: 0.01 },
        percentHint: false,
        hint: L(T`\(F(x) = x^2\); rechne \(F(3) - F(1)\).`, T`\(F(x) = x^2\); compute \(F(3) - F(1)\).`),
        mistakes: [
          { value: 9, message: L('Das ist nur F(3). Die Fläche beginnt aber erst bei 1: Ziehe F(1) ab.', 'That is only F(3). But the area only starts at 1: subtract F(1).') },
          { value: 4, message: L('f(3) − f(1) = 6 − 2 ist der Höhenunterschied. Nimm die Stammfunktion.', 'f(3) − f(1) = 6 − 2 is the change in height. Use the antiderivative.') }
        ],
        scaffold: {
          body: L(T`<p>Welche Funktion ist eine Stammfunktion von \(2x\)?</p>`, T`<p>Which function is an antiderivative of \(2x\)?</p>`),
          options: [
            { value: 'a', label: T`\(x^2\)` },
            { value: 'b', label: T`\(2\)`, why: L('Das ist die Ableitung von 2x.', 'That is the derivative of 2x.') },
            { value: 'c', label: T`\(2x^2\)`, why: T`\((2x^2)' = 4x\).` }
          ],
          answer: 'a',
          explain: L('Genau, wie auf der ersten Karte.', 'Exactly, as on the first card.')
        },
        explain: L(T`<p>\(F(3) - F(1) = 9 - 1 = 8\). Probe mit Geometrie: Zwischen 1 und 3 liegt unter der Geraden ein Rechteck \(2 \cdot 2 = 4\) und darauf ein Dreieck \(\tfrac12 \cdot 2 \cdot 4 = 4\).</p>`,
          T`<p>\(F(3) - F(1) = 9 - 1 = 8\). Check with geometry: between 1 and 3 the line has a rectangle \(2 \cdot 2 = 4\) under it, with a triangle \(\tfrac12 \cdot 2 \cdot 4 = 4\) on top.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Noch zwei Kleinigkeiten: Eine Konstante \(c\) hat die Stammfunktion \(cx\), denn \((cx)' = c\). Und eine Summe integriert man Summand für Summand. Berechne \(\int_0^1 (3x^2 + 1)\,dx\).</p>`,
          T`<p>Two more small things: a constant \(c\) has the antiderivative \(cx\), because \((cx)' = c\). And a sum is integrated term by term. Compute \(\int_0^1 (3x^2 + 1)\,dx\).</p>`),
        answer: 1 + 1,
        tol: { abs: 0.01 },
        percentHint: false,
        hint: L(T`Stammfunktion: \(F(x) = x^3 + x\).`, T`Antiderivative: \(F(x) = x^3 + x\).`),
        mistakes: [
          { value: 1, message: L('Dir fehlt die Stammfunktion der 1: Das ist x, und sie trägt 1 zur Fläche bei.', 'You are missing the antiderivative of the 1: that is x, and it adds 1 to the area.') },
          { value: 4, message: L('Das ist f(1) = 3 + 1, die Höhe der Kurve – nicht die Fläche.', 'That is f(1) = 3 + 1, the height of the curve – not the area.') }
        ],
        explain: L(T`<p>\(F(1) - F(0) = (1 + 1) - 0 = 2\). Kurz schreibt man das mit eckigen Klammern: \(\big[x^3 + x\big]_0^1 = 2\). Dabei steht \(\big[F(x)\big]_a^b\) für \(F(b) - F(a)\).</p>`,
          T`<p>\(F(1) - F(0) = (1 + 1) - 0 = 2\). In short this is written with square brackets: \(\big[x^3 + x\big]_0^1 = 2\). Here \(\big[F(x)\big]_a^b\) stands for \(F(b) - F(a)\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Lena nimmt die Stammfunktion \(x^3 + x\), Tom nimmt \(x^3 + x + 7\). Bekommen beide für \(\int_0^1 (3x^2 + 1)\,dx\) dasselbe heraus?</p>`,
          T`<p>Lena uses the antiderivative \(x^3 + x\), Tom uses \(x^3 + x + 7\). Do both get the same value for \(\int_0^1 (3x^2 + 1)\,dx\)?</p>`),
        options: [
          { value: 'same', label: L('Ja – die 7 hebt sich weg', 'Yes – the 7 cancels') },
          { value: 'tom', label: L('Nein – Tom bekommt 7 mehr', 'No – Tom gets 7 more'), why: L('Die 7 steckt in F(1) und in F(0). Beim Abziehen fällt sie weg.', 'The 7 is in F(1) and in F(0). It drops out when you subtract.') },
          { value: 'lena', label: L('Nein – nur Lenas Funktion ist eine Stammfunktion', 'No – only Lena’s function is an antiderivative'), why: L(T`Leite ab: \((x^3 + x + 7)' = 3x^2 + 1\). Beide sind Stammfunktionen.`, T`Differentiate: \((x^3 + x + 7)' = 3x^2 + 1\). Both are antiderivatives.`) }
        ],
        answer: 'same',
        explain: L(T`<p>\((F(b) + C) - (F(a) + C) = F(b) - F(a)\). Beim Berechnen von Flächen darfst du \(C\) also weglassen.</p>`,
          T`<p>\((F(b) + C) - (F(a) + C) = F(b) - F(a)\). So when computing areas you can leave out \(C\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Berechne \(\int_0^3 x^2\,dx\).</p>`, T`<p>Compute \(\int_0^3 x^2\,dx\).</p>`),
        answer: 27 / 3,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 27, message: L('Du hast vergessen, durch 3 zu teilen.', 'You forgot to divide by 3.') },
          { value: 6, message: L('6 ist die Steigung von x² an der Stelle 3. Gesucht ist die Fläche – nimm die Stammfunktion.', '6 is the slope of x² at 3. The area is wanted – use the antiderivative.') }
        ],
        explain: T`<p>\(\big[\tfrac{x^3}{3}\big]_0^3 = \tfrac{27}{3} - 0 = 9\).</p>`
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Morgens nimmt der Orderfluss zu: Die Rate ist \(\lambda(t) = 2t\) Orders pro Minute, t in Minuten. Wie viele Orders sind zwischen \(t = 1\) und \(t = 4\) zu erwarten?</p>`,
          T`<p>In the morning order flow picks up: the rate is \(\lambda(t) = 2t\) orders per minute, t in minutes. How many orders are expected between \(t = 1\) and \(t = 4\)?</p>`),
        answer: 4 * 4 - 1 * 1,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 16, message: L('Das ist die Fläche ab t = 0. Die Zeit vor t = 1 zählt nicht mit.', 'That is the area from t = 0. The time before t = 1 does not count.') },
          { value: 6, message: L('λ(4) − λ(1) = 8 − 2 ist die Änderung der Rate, nicht die Fläche darunter.', 'λ(4) − λ(1) = 8 − 2 is the change in the rate, not the area under it.') }
        ],
        explain: L(T`<p>Erwartete Anzahl = Fläche unter der Rate: \(\big[t^2\big]_1^4 = 16 - 1 = 15\) Orders.</p>`,
          T`<p>Expected count = area under the rate: \(\big[t^2\big]_1^4 = 16 - 1 = 15\) orders.</p>`)
      }
    ]
  });

  // ---------- Lesson 3: the integral of e^{-λt} ----------

  const decay = (s) => Math.exp(-s);

  function decayHook(el) {
    graph(el, {
      f: decay, x: [0, 2], y: [0, 1.1], height: 190, xLabel: 's', xTicks: [0, 0.5, 1, 1.5, 2], yTicks: [0, 0.5, 1],
      shade: [0, 1], rules: [{ x: 1, cls: 'c-muted' }, { y: 1, cls: 'c-muted' }]
    });
  }

  // λe^{-λs} with sliders for λ and t; the area is measured with rectangles and compared with 1 − e^{-λt}.
  function expExplorer(el) {
    let lam = 1;
    let t = 1;
    const chartBox = h('div', { class: 'chart-wrap' });
    const stats = h('div', { class: 'sim-stats' });
    const ls = SL.ui.slider({ label: L('Rate λ', 'Rate λ'), min: 0.2, max: 3, step: 0.1, value: lam, format: (v) => num(v, 1), onInput: (v) => { lam = v; draw(); } });
    const ts = SL.ui.slider({ label: L('Zeit t', 'Time t'), min: 0, max: 6, step: 0.1, value: t, format: (v) => num(v, 1), onInput: (v) => { t = v; draw(); } });
    el.append(h('div', { class: 'controls' }, ls.el, ts.el), chartBox, stats);

    function draw() {
      const f = (s) => lam * Math.exp(-lam * s);
      clear(chartBox);
      const chart = SL.Chart(chartBox, { x: [0, 6], y: [0, Math.max(1.1, lam * 1.1)], height: 200, xLabel: 's' });
      shadeUnder(chart, f, 0, t, 'c-emp');
      chart.line(curve(f, 0, 6, 300), { cls: 'c-theory' });
      const measured = numericArea(f, 0, t, 400);
      const formula = 1 - Math.exp(-lam * t);
      stats.textContent = L('Fläche mit 400 Rechtecken ≈ ' + num(measured, 4) + '; Formel 1 − e^(−λt) = ' + num(formula, 4),
        'Area with 400 rectangles ≈ ' + num(measured, 4) + '; formula 1 − e^(−λt) = ' + num(formula, 4));
    }
    draw();
  }

  const E1 = 1 - Math.exp(-1);
  const E2 = 1 - Math.exp(-2);
  const FIRST_ORDER = 1 - Math.exp(-0.5 * 3);
  const E3 = 1 - Math.exp(-1.5 * 2);
  const BAND = Math.exp(-1) - Math.exp(-3);

  SL.registerCardLesson({
    id: 'wz5-exp-integral',
    area: AREA,
    level: 5,
    order: 3,
    title: L(T`Das Integral von \(e^{-\lambda t}\)`, T`The integral of \(e^{-\lambda t}\)`),
    minutes: 10,
    cards: [
      {
        type: 'estimate',
        body: L(T`<p>Die Kurve \(e^{-s}\) startet bei 1 und fällt bis \(s = 1\) auf etwa \(0{,}37\). Wie groß ist die blaue Fläche unter ihr zwischen 0 und 1? Schätze – das gestrichelte Quadrat hat die Fläche 1.</p>`,
          T`<p>The curve \(e^{-s}\) starts at 1 and falls to about \(0.37\) by \(s = 1\). How large is the blue area under it between 0 and 1? Estimate – the dashed square has area 1.</p>`),
        widget: decayHook,
        slider: { label: L('Deine Schätzung', 'Your estimate'), min: 0, max: 1, step: 0.05, value: 0.5, format: (v) => num(v, 2) },
        feedback(v) {
          return L('Deine Schätzung: <strong>' + num(v, 2) + '</strong>. Sicher ist: Die Fläche liegt zwischen 0,37 und 1, denn die Kurve verläuft zwischen diesen Höhen. Gleich rechnest du sie exakt aus.',
            'Your estimate: <strong>' + num(v, 2) + '</strong>. One thing is certain: the area lies between 0.37 and 1, because the curve runs between these heights. You’ll soon compute it exactly.');
        }
      },
      {
        type: 'choice',
        body: L(T`<p>Aus Level 4 weißt du: \((e^x)' = e^x\). Welche Funktion ist dann eine Stammfunktion von \(e^x\)?</p>`,
          T`<p>From level 4 you know: \((e^x)' = e^x\). So which function is an antiderivative of \(e^x\)?</p>`),
        options: [
          { value: 'ex', label: T`\(e^x\)` },
          { value: 'pow', label: T`\(\tfrac{e^{x+1}}{x+1}\)`, why: L(T`Die Potenzregel gilt für \(x^n\). Bei \(e^x\) steht x im Exponenten – sie passt nicht.`, T`The power rule is for \(x^n\). In \(e^x\) the x is in the exponent – it doesn’t apply.`) },
          { value: 'plus', label: T`\(e^x + x\)`, why: L(T`\((e^x + x)' = e^x + 1\) – die 1 ist zu viel.`, T`\((e^x + x)' = e^x + 1\) – the 1 is too much.`) }
        ],
        answer: 'ex',
        layout: 'grid',
        explain: L(T`<p>\(e^x\) ist seine eigene Ableitung – und damit auch seine eigene Stammfunktion.</p>`, T`<p>\(e^x\) is its own derivative – and therefore also its own antiderivative.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Mit der Kettenregel gilt \((e^{-s})' = -e^{-s}\). Welche Funktion ist eine Stammfunktion von \(e^{-s}\)?</p>`,
          T`<p>By the chain rule, \((e^{-s})' = -e^{-s}\). Which function is an antiderivative of \(e^{-s}\)?</p>`),
        options: [
          { value: 'minus', label: T`\(-e^{-s}\)` },
          { value: 'plain', label: T`\(e^{-s}\)`, why: L(T`Leite ab: \((e^{-s})' = -e^{-s}\) – das Vorzeichen stimmt nicht.`, T`Differentiate: \((e^{-s})' = -e^{-s}\) – the sign is wrong.`) },
          { value: 'pow', label: T`\(\tfrac{e^{-s+1}}{-s+1}\)`, why: L('Die Potenzregel gilt nicht für Exponentialfunktionen.', 'The power rule does not apply to exponential functions.') }
        ],
        answer: 'minus',
        layout: 'grid',
        scaffold: {
          body: L(T`<p>Was ist die Ableitung von \(-e^{-s}\)?</p>`, T`<p>What is the derivative of \(-e^{-s}\)?</p>`),
          options: [
            { value: 'a', label: T`\(e^{-s}\)` },
            { value: 'b', label: T`\(-e^{-s}\)`, why: L('Hier treffen zwei Minuszeichen aufeinander.', 'Two minus signs meet here.') },
            { value: 'c', label: T`\(-s\,e^{-s}\)`, why: L('Die Kettenregel liefert den Faktor −1, nicht −s.', 'The chain rule gives the factor −1, not −s.') }
          ],
          answer: 'a',
          explain: L(T`Minus mal minus: \((-e^{-s})' = -(-e^{-s}) = e^{-s}\).`, T`Minus times minus: \((-e^{-s})' = -(-e^{-s}) = e^{-s}\).`)
        },
        explain: L(T`<p>\((-e^{-s})' = e^{-s}\). Das Minus vor der Stammfunktion gleicht das Minus aus der Kettenregel aus.</p>`,
          T`<p>\((-e^{-s})' = e^{-s}\). The minus in front of the antiderivative cancels the minus from the chain rule.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Berechne jetzt die Fläche vom Anfang: \(\int_0^1 e^{-s}\,ds\). Du darfst Ausdrücke wie <code>1-exp(-2)</code> eingeben.</p>`,
          T`<p>Now compute the area from the start: \(\int_0^1 e^{-s}\,ds\). You may type expressions such as <code>1-exp(-2)</code>.</p>`),
        answer: E1,
        answerText: L('1 − e^(−1) ≈ ', '1 − e^(−1) ≈ ') + num(E1, 3),
        percentHint: false,
        hint: L(T`\(F(s) = -e^{-s}\). Achtung: \(F(0) = -e^0 = -1\).`, T`\(F(s) = -e^{-s}\). Careful: \(F(0) = -e^0 = -1\).`),
        mistakes: [
          { value: Math.exp(-1), message: L('Das ist die Höhe der Kurve bei s = 1, nicht die Fläche.', 'That is the height of the curve at s = 1, not the area.') },
          { value: -Math.exp(-1), message: L('Das ist nur F(1). Ziehe noch F(0) = −1 ab.', 'That is only F(1). You still have to subtract F(0) = −1.') },
          { value: Math.exp(-1) - 1, message: L('Falsche Reihenfolge: F(1) − F(0), nicht F(0) − F(1).', 'Wrong order: F(1) − F(0), not F(0) − F(1).') }
        ],
        explain: L(T`<p>\(\big[-e^{-s}\big]_0^1 = -e^{-1} - (-1) = 1 - e^{-1} \approx ${tex(E1, 3)}\). Vergleiche mit deiner Schätzung.</p>`,
          T`<p>\(\big[-e^{-s}\big]_0^1 = -e^{-1} - (-1) = 1 - e^{-1} \approx ${tex(E1, 3)}\). Compare with your estimate.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Jetzt mit einer Rate \(\lambda > 0\). Die Kettenregel liefert \((e^{-\lambda s})' = -\lambda e^{-\lambda s}\). Welche Funktion ist eine Stammfunktion von \(\lambda e^{-\lambda s}\)?</p>`,
          T`<p>Now with a rate \(\lambda > 0\). The chain rule gives \((e^{-\lambda s})' = -\lambda e^{-\lambda s}\). Which function is an antiderivative of \(\lambda e^{-\lambda s}\)?</p>`),
        options: [
          { value: 'minus', label: T`\(-e^{-\lambda s}\)` },
          { value: 'plain', label: T`\(e^{-\lambda s}\)`, why: L(T`Leite ab: Du bekommst \(-\lambda e^{-\lambda s}\) – falsches Vorzeichen.`, T`Differentiate: you get \(-\lambda e^{-\lambda s}\) – wrong sign.`) },
          { value: 'lam', label: T`\(-\lambda e^{-\lambda s}\)`, why: L(T`Leite ab: \((-\lambda e^{-\lambda s})' = \lambda^2 e^{-\lambda s}\) – ein \(\lambda\) zu viel.`, T`Differentiate: \((-\lambda e^{-\lambda s})' = \lambda^2 e^{-\lambda s}\) – one \(\lambda\) too many.`) }
        ],
        answer: 'minus',
        layout: 'grid',
        scaffold: {
          body: L(T`<p>Was ist die Ableitung von \(-e^{-\lambda s}\)?</p>`, T`<p>What is the derivative of \(-e^{-\lambda s}\)?</p>`),
          options: [
            { value: 'a', label: T`\(\lambda e^{-\lambda s}\)` },
            { value: 'b', label: T`\(-\lambda e^{-\lambda s}\)`, why: L('Hier treffen zwei Minuszeichen aufeinander.', 'Two minus signs meet here.') },
            { value: 'c', label: T`\(e^{-\lambda s}\)`, why: L(T`Die Kettenregel liefert den Faktor \(-\lambda\).`, T`The chain rule gives the factor \(-\lambda\).`) }
          ],
          answer: 'a',
          explain: L(T`Genau: Minus mal \(-\lambda\) ergibt \(+\lambda\).`, T`Exactly: minus times \(-\lambda\) gives \(+\lambda\).`)
        },
        explain: L(T`<p>\((-e^{-\lambda s})' = \lambda e^{-\lambda s}\). Der Faktor \(\lambda\) vorne ist genau der, den die Kettenregel erzeugt.</p>`,
          T`<p>\((-e^{-\lambda s})' = \lambda e^{-\lambda s}\). The factor \(\lambda\) in front is exactly the one the chain rule produces.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Berechne \(\int_0^1 2e^{-2s}\,ds\) – also \(\lambda = 2\).</p>`, T`<p>Compute \(\int_0^1 2e^{-2s}\,ds\) – that is, \(\lambda = 2\).</p>`),
        answer: E2,
        answerText: L('1 − e^(−2) ≈ ', '1 − e^(−2) ≈ ') + num(E2, 3),
        percentHint: false,
        hint: L(T`Stammfunktion \(-e^{-2s}\); rechne \(F(1) - F(0)\).`, T`Antiderivative \(-e^{-2s}\); compute \(F(1) - F(0)\).`),
        mistakes: [
          { value: Math.exp(-2), message: L(T`Es fehlt der Beitrag der unteren Grenze: \(F(1) - F(0) = -e^{-2} + 1\).`, T`The contribution of the lower bound is missing: \(F(1) - F(0) = -e^{-2} + 1\).`) },
          { value: 2 * E2, message: L(T`Du hast \(-2e^{-2s}\) als Stammfunktion genommen. Leite ab: Dann kommt der Faktor 2 doppelt heraus.`, T`You took \(-2e^{-2s}\) as the antiderivative. Differentiate it: the factor 2 then comes out twice.`) },
          { value: E2 / 2, message: L(T`Du hast zusätzlich durch 2 geteilt. Die Stammfunktion von \(2e^{-2s}\) ist einfach \(-e^{-2s}\).`, T`You divided by 2 on top. The antiderivative of \(2e^{-2s}\) is simply \(-e^{-2s}\).`) }
        ],
        explain: T`<p>\(\big[-e^{-2s}\big]_0^1 = 1 - e^{-2} \approx ${tex(E2, 3)}\).</p>`
      },
      {
        type: 'info',
        title: L('Die Formel', 'The formula'),
        body: L(T`<p>Allgemein gilt für jede Rate \(\lambda > 0\) und jede Zeit \(t \ge 0\):</p>\[\int_0^t \lambda e^{-\lambda s}\,ds = \big[-e^{-\lambda s}\big]_0^t = 1 - e^{-\lambda t}.\]<p>Probiere es aus: Die App misst die Fläche mit vielen schmalen Rechtecken und vergleicht mit der Formel.</p>`,
          T`<p>In general, for every rate \(\lambda > 0\) and every time \(t \ge 0\):</p>\[\int_0^t \lambda e^{-\lambda s}\,ds = \big[-e^{-\lambda s}\big]_0^t = 1 - e^{-\lambda t}.\]<p>Try it: the app measures the area with many thin rectangles and compares it with the formula.</p>`),
        widget: expExplorer
      },
      {
        type: 'choice',
        body: L(T`<p>Stelle \(\lambda = 2\) ein und schiebe t weit nach rechts. Welchem Wert nähert sich die Fläche?</p>`,
          T`<p>Set \(\lambda = 2\) and push t far to the right. Which value does the area approach?</p>`),
        widget: expExplorer,
        options: [
          { value: 1, label: '1' },
          { value: 2, label: '2', why: L('Die Kurve startet zwar bei 2, fällt aber schnell. Lies den Wert unter dem Bild ab.', 'The curve does start at 2, but it falls quickly. Read off the value below the picture.') },
          { value: 'inf', label: L('Sie wächst ohne Grenze', 'It grows without bound'), why: L('Die Fläche wächst immer langsamer und kommt nie über 1 hinaus.', 'The area grows ever more slowly and never gets past 1.') }
        ],
        answer: 1,
        layout: 'grid',
        explain: L(T`<p>\(e^{-\lambda t}\) schrumpft gegen 0, also nähert sich \(1 - e^{-\lambda t}\) der 1 – für jedes \(\lambda\). Was das für eine Fläche „bis unendlich“ bedeutet, klärt die letzte Lektion dieses Levels.</p>`,
          T`<p>\(e^{-\lambda t}\) shrinks towards 0, so \(1 - e^{-\lambda t}\) approaches 1 – for every \(\lambda\). What this means for an area “up to infinity” is the topic of this level’s last lesson.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Aus Level 1 weißt du: Kommen Orders mit Rate \(\lambda\), ist die Chance, dass in t Sekunden <em>keine</em> kommt, \(e^{-\lambda t}\). Die Chance, dass die erste Order innerhalb von t Sekunden kommt, ist also \(1 - e^{-\lambda t}\) – genau unsere Fläche. Wie groß ist sie für \(\lambda = 0{,}5\) pro Sekunde und \(t = 3\) Sekunden?</p>`,
          T`<p>From level 1 you know: if orders arrive at rate \(\lambda\), the chance that <em>none</em> arrives in t seconds is \(e^{-\lambda t}\). So the chance that the first order arrives within t seconds is \(1 - e^{-\lambda t}\) – exactly our area. What is it for \(\lambda = 0.5\) per second and \(t = 3\) seconds?</p>`),
        answer: FIRST_ORDER,
        answerText: L('1 − e^(−1,5) ≈ ', '1 − e^(−1.5) ≈ ') + num(FIRST_ORDER, 3),
        mistakes: [
          { value: Math.exp(-1.5), message: L('Das ist die Chance, dass keine Order kommt.', 'That is the chance that no order arrives.') },
          { value: 1.5, message: L('1,5 ist nur der Exponent λt.', '1.5 is only the exponent λt.') }
        ],
        explain: L(T`<p>\(1 - e^{-0{,}5 \cdot 3} = 1 - e^{-1{,}5} \approx ${tex(FIRST_ORDER, 3)}\). Die Fläche unter \(\lambda e^{-\lambda s}\) bis t ist eine Wahrscheinlichkeit – das ist die Idee hinter den Dichten in der nächsten Lektion.</p>`,
          T`<p>\(1 - e^{-0.5 \cdot 3} = 1 - e^{-1.5} \approx ${tex(FIRST_ORDER, 3)}\). The area under \(\lambda e^{-\lambda s}\) up to t is a probability – the idea behind densities in the next lesson.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Und die Fläche zwischen zwei Zeiten? Welcher Ausdruck ist \(\int_1^2 \lambda e^{-\lambda s}\,ds\)?</p>`,
          T`<p>And the area between two times? Which expression equals \(\int_1^2 \lambda e^{-\lambda s}\,ds\)?</p>`),
        options: [
          { value: 'right', label: T`\(e^{-\lambda} - e^{-2\lambda}\)` },
          { value: 'swap', label: T`\(e^{-2\lambda} - e^{-\lambda}\)`, why: L('Das ist F(1) − F(2): verkehrte Reihenfolge – das Ergebnis wäre negativ.', 'That is F(1) − F(2): the wrong order – the result would be negative.') },
          { value: 'zero', label: T`\(1 - e^{-2\lambda}\)`, why: L('Das ist die Fläche ab 0. Die Fläche von 0 bis 1 muss noch weg.', 'That is the area from 0. The area from 0 to 1 still has to go.') }
        ],
        answer: 'right',
        scaffold: {
          body: L(T`<p>Mit \(F(s) = -e^{-\lambda s}\): Was ist \(F(2)\)?</p>`, T`<p>With \(F(s) = -e^{-\lambda s}\): what is \(F(2)\)?</p>`),
          options: [
            { value: 'a', label: T`\(-e^{-2\lambda}\)` },
            { value: 'b', label: T`\(e^{-2\lambda}\)`, why: L('Das Minus vor F bleibt stehen.', 'The minus in front of F stays.') },
            { value: 'c', label: T`\(-e^{-\lambda}\)`, why: L('Das ist F(1). Setze s = 2 ein.', 'That is F(1). Substitute s = 2.') }
          ],
          answer: 'a',
          explain: L(T`Genau. Und \(F(1) = -e^{-\lambda}\).`, T`Exactly. And \(F(1) = -e^{-\lambda}\).`)
        },
        explain: L(T`<p>\(F(2) - F(1) = -e^{-2\lambda} + e^{-\lambda}\). Allgemein: \(\int_a^b \lambda e^{-\lambda s}\,ds = e^{-\lambda a} - e^{-\lambda b}\).</p>`,
          T`<p>\(F(2) - F(1) = -e^{-2\lambda} + e^{-\lambda}\). In general: \(\int_a^b \lambda e^{-\lambda s}\,ds = e^{-\lambda a} - e^{-\lambda b}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Berechne \(\int_0^2 1{,}5\,e^{-1{,}5s}\,ds\).</p>`, T`<p>Compute \(\int_0^2 1.5\,e^{-1.5s}\,ds\).</p>`),
        answer: E3,
        answerText: L('1 − e^(−3) ≈ ', '1 − e^(−3) ≈ ') + num(E3, 3),
        percentHint: false,
        mistakes: [
          { value: Math.exp(-3), message: L(T`Das ist \(e^{-3}\) allein – die Fläche ist \(1 - e^{-3}\).`, T`That is \(e^{-3}\) on its own – the area is \(1 - e^{-3}\).`) },
          { value: 1.5 * E3, message: L(T`Der Faktor \(1{,}5\) vorne steckt schon in der Stammfunktion \(-e^{-1{,}5s}\) – er kommt nicht noch einmal dazu.`, T`The factor \(1.5\) in front is already accounted for by the antiderivative \(-e^{-1.5s}\) – it does not come in again.`) }
        ],
        explain: L(T`<p>\(1 - e^{-1{,}5 \cdot 2} = 1 - e^{-3} \approx ${tex(E3, 3)}\).</p>`, T`<p>\(1 - e^{-1.5 \cdot 2} = 1 - e^{-3} \approx ${tex(E3, 3)}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Berechne \(\int_1^3 e^{-s}\,ds\).</p>`, T`<p>Compute \(\int_1^3 e^{-s}\,ds\).</p>`),
        answer: BAND,
        answerText: L('e^(−1) − e^(−3) ≈ ', 'e^(−1) − e^(−3) ≈ ') + num(BAND, 3),
        percentHint: false,
        mistakes: [
          { value: 1 - Math.exp(-3), message: L('Das ist die Fläche ab 0. Die Fläche von 0 bis 1 gehört nicht dazu.', 'That is the area from 0. The area from 0 to 1 does not belong to it.') },
          { value: -BAND, message: L('Vorzeichen: F(3) − F(1) = −e^(−3) + e^(−1).', 'Sign: F(3) − F(1) = −e^(−3) + e^(−1).') }
        ],
        explain: T`<p>\(\big[-e^{-s}\big]_1^3 = e^{-1} - e^{-3} \approx ${tex(BAND, 3)}\).</p>`
      }
    ]
  });

  // ---------- Lesson 4: densities integrate to one ----------

  function busChart(opts) {
    return (el) => {
      const chart = graph(el, {
        f: () => 0.1, domain: [0, 10], x: [0, 11], y: [0, 0.16], height: 170,
        xLabel: L('Wartezeit (Minuten)', 'waiting time (minutes)'), xTicks: [0, 2, 4, 6, 8, 10], yTicks: [0, 0.05, 0.1, 0.15],
        yAxis: opts.unknown ? false : undefined, shade: [0, opts.shadeTo || 10]
      });
      if (opts.unknown) chart.text(5, 0.13, L('Höhe c = ?', 'height c = ?'), { anchor: 'middle' });
      if (opts.shadeTo) chart.vline(opts.shadeTo, { cls: 'c-muted', label: opts.shadeTo + ' min' });
    };
  }

  const hump = (x) => (Math.abs(x) <= 1 ? 0.75 * (1 - x * x) : 0);

  function humpChart(el) {
    graph(el, {
      f: hump, x: [-1.4, 1.4], y: [0, 0.9], height: 170, xLabel: 'x', xTicks: [-1, 0, 1], yAxis: false,
      shade: [-0.2, 0.6], rules: [{ x: -0.2, cls: 'c-muted', label: 'a' }, { x: 0.6, cls: 'c-muted', label: 'b' }]
    });
    el.appendChild(SL.ui.legend([{ cls: 'c-emp', label: L('Fläche = P(a ≤ X ≤ b)', 'area = P(a ≤ X ≤ b)') }]));
  }

  // f(x) = k·x on [0, b], optionally shaded.
  const lineDensity = (k, b, shade, xLabel) => (el) => graph(el, {
    f: (x) => k * x, domain: [0, b], x: [0, b * 1.1], y: [0, k * b * 1.15], height: 180, xLabel: xLabel || 'x', shade
  });

  // Random numbers with density x/2 on [0, 2] (inversion: X = 2·√U) against the density line.
  function densitySampler(el, api) {
    const BINS = 20;
    const WIDTH = 2 / BINS;
    const counts = new Array(BINS).fill(0);
    let total = 0;
    let below = 0;
    const chartBox = h('div', { class: 'chart-wrap' });
    const stats = h('div', { class: 'sim-stats' });

    function drawNumbers(m) {
      for (let i = 0; i < m; i += 1) {
        const x = 2 * Math.sqrt(api.rng.uniform());
        counts[Math.min(BINS - 1, Math.floor(x / WIDTH))] += 1;
        total += 1;
        if (x < 1) below += 1;
      }
      render();
      if (total >= 3000) api.done();
    }

    el.append(h('div', { class: 'sim-buttons' },
      SL.ui.button(L('10 Zahlen', '10 numbers'), () => drawNumbers(10)),
      SL.ui.button(L('1000 Zahlen', '1000 numbers'), () => drawNumbers(1000), 'btn-primary')),
    chartBox,
    SL.ui.legend([{ cls: 'c-emp', label: L('gezogene Zahlen', 'numbers drawn') }, { cls: 'c-theory', label: L('Dichte x/2', 'density x/2') }]),
    stats);

    function render() {
      clear(chartBox);
      const heights = counts.map((c) => (total ? c / (total * WIDTH) : 0));
      const top = Math.max(1.3, Math.max(...heights) * 1.05);
      const chart = SL.Chart(chartBox, { x: [0, 2], y: [0, top], height: 200, xLabel: 'x' });
      chart.hist(counts.map((_, i) => i * WIDTH).concat([2]), heights, { cls: 'c-emp' });
      chart.line([[0, 0], [2, 1]], { cls: 'c-theory' });
      chart.vline(1, { cls: 'c-muted' });
      stats.textContent = total
        ? L(total + ' Zahlen; davon unter 1: ' + below + ' (' + pct(below / total, 1) + ')', total + ' numbers; below 1: ' + below + ' (' + pct(below / total, 1) + ')')
        : L('Noch keine Zahl gezogen.', 'No numbers drawn yet.');
    }
    render();
  }

  SL.registerCardLesson({
    id: 'wz5-dichten',
    area: AREA,
    level: 5,
    order: 4,
    title: L('Dichten integrieren zu eins', 'Densities integrate to one'),
    minutes: 10,
    cards: [
      {
        type: 'estimate',
        body: L('<p>Dein Bus kommt irgendwann in den nächsten 10 Minuten, jeder Zeitpunkt gleich wahrscheinlich. Wie wahrscheinlich wartest du <strong>weniger als 3 Minuten</strong>? Schätze.</p>',
          '<p>Your bus comes at some point in the next 10 minutes, every moment equally likely. How likely is it that you wait <strong>less than 3 minutes</strong>? Estimate.</p>'),
        slider: { label: L('Deine Schätzung', 'Your estimate'), min: 0, max: 100, step: 1, value: 50, format: (v) => v + L(' %', '%') },
        feedback(v) {
          return L('Deine Schätzung: <strong>' + v + ' %</strong>. In dieser Lektion rechnest du solche Wahrscheinlichkeiten als Flächen aus – auch für Kurven, bei denen Schätzen schwerfällt.',
            'Your estimate: <strong>' + v + '%</strong>. In this lesson you’ll compute such probabilities as areas – also for curves where estimating is hard.');
        }
      },
      {
        type: 'choice',
        body: L('<p>Wir zeichnen die Wartezeit als flache Linie der Höhe c über der Strecke von 0 bis 10 Minuten. Die Regel: <strong>Wahrscheinlichkeit = Fläche unter der Linie</strong>. Irgendwann zwischen 0 und 10 kommt der Bus sicher – die Gesamtfläche ist also 1. Wie hoch ist c?</p>',
          '<p>We draw the waiting time as a flat line of height c over the stretch from 0 to 10 minutes. The rule: <strong>probability = area under the line</strong>. The bus surely comes at some point between 0 and 10 – so the total area is 1. How high is c?</p>'),
        widget: busChart({ unknown: true }),
        options: [
          { value: 'tenth', label: T`\(\tfrac{1}{10}\)` },
          { value: 'one', label: T`\(1\)`, why: L(T`Dann wäre die Fläche \(10 \cdot 1 = 10\) – zehnmal zu viel.`, T`Then the area would be \(10 \cdot 1 = 10\) – ten times too much.`) },
          { value: 'ten', label: T`\(10\)`, why: L(T`Dann wäre die Fläche \(10 \cdot 10 = 100\).`, T`Then the area would be \(10 \cdot 10 = 100\).`) }
        ],
        answer: 'tenth',
        layout: 'grid',
        explain: L(T`<p>Rechteck: \(10 \cdot c = 1\), also \(c = \tfrac{1}{10}\).</p>`, T`<p>Rectangle: \(10 \cdot c = 1\), so \(c = \tfrac{1}{10}\).</p>`)
      },
      {
        type: 'number',
        given: L(T`Der Bus kommt irgendwann in den nächsten 10 Minuten, jeder Zeitpunkt gleich wahrscheinlich; Wahrscheinlichkeit = Fläche unter der flachen Linie der Höhe \(c = \tfrac{1}{10}\) über der Strecke von 0 bis 10 Minuten.`,
          T`The bus comes at some point in the next 10 minutes, every moment equally likely; probability = area under the flat line of height \(c = \tfrac{1}{10}\) over the stretch from 0 to 10 minutes.`),
        body: L('<p>Wie wahrscheinlich wartest du also weniger als 3 Minuten? Berechne die blaue Fläche.</p>',
          '<p>So how likely is it that you wait less than 3 minutes? Work out the blue area.</p>'),
        widget: busChart({ shadeTo: 3 }),
        answer: 3 / 10,
        answerText: L('3 · 1/10 = 0,3', '3 · 1/10 = 0.3'),
        mistakes: [{ value: 3, message: L('Das ist nur die Breite. Fläche = Breite mal Höhe 1/10.', 'That is only the width. Area = width times height 1/10.') }],
        explain: L(T`<p>\(3 \cdot \tfrac{1}{10} = 0{,}3 = 30\,\%\). Vergleiche mit deiner Schätzung.</p>`, T`<p>\(3 \cdot \tfrac{1}{10} = 0.3 = 30\%\). Compare with your estimate.</p>`)
      },
      {
        type: 'info',
        title: L('Dichten', 'Densities'),
        body: L(T`<p>Eine Funktion \(f \ge 0\) mit Gesamtfläche 1 heißt <strong>Dichte</strong>. Sie beschreibt, wo eine Zufallszahl \(X\) landet: Die Wahrscheinlichkeit, dass \(X\) zwischen \(a\) und \(b\) liegt, ist die Fläche darüber:</p>\[P(a \le X \le b) = \int_a^b f(x)\,dx.\]<p>Wo die Kurve hoch ist, landet \(X\) oft.</p>`,
          T`<p>A function \(f \ge 0\) with total area 1 is called a <strong>density</strong>. It describes where a random number \(X\) lands: the probability that \(X\) lies between \(a\) and \(b\) is the area above that stretch:</p>\[P(a \le X \le b) = \int_a^b f(x)\,dx.\]<p>Where the curve is high, \(X\) lands often.</p>`),
        widget: humpChart
      },
      {
        type: 'number',
        body: L(T`<p>Ist \(f(x) = c \cdot x\) zwischen 0 und 2 (und 0 sonst) eine Dichte? Nur für das passende c. Bestimme c so, dass die Gesamtfläche 1 ist.</p>`,
          T`<p>Is \(f(x) = c \cdot x\) between 0 and 2 (and 0 elsewhere) a density? Only for the right c. Find c so that the total area is 1.</p>`),
        widget: (el) => {
          lineDensity(1, 2, [0, 2])(el);
          el.appendChild(SL.ui.legend([{ cls: 'c-emp', label: L('Fläche unter x (also mit c = 1)', 'area under x (that is, with c = 1)') }]));
        },
        answer: 1 / 2,
        answerText: L('1/2 = 0,5', '1/2 = 0.5'),
        percentHint: false,
        mistakes: [
          { value: 2, message: L('2 ist die Fläche unter x. Mit dem Faktor c wird sie zu 2c – und das soll 1 sein.', '2 is the area under x. With the factor c it becomes 2c – and that should be 1.') },
          { value: 1, message: L(T`Mit \(c = 1\) ist die Fläche \(\tfrac12 \cdot 2 \cdot 2 = 2\), nicht 1.`, T`With \(c = 1\) the area is \(\tfrac12 \cdot 2 \cdot 2 = 2\), not 1.`) }
        ],
        scaffold: {
          body: L(T`<p>Wie groß ist die Fläche unter \(x\) zwischen 0 und 2?</p>`, T`<p>What is the area under \(x\) between 0 and 2?</p>`),
          options: [
            { value: 2, label: '2' },
            { value: 1, label: '1', why: L('Dreieck mit Breite 2 und Höhe 2: halb so groß wie das Quadrat 2 · 2.', 'Triangle with width 2 and height 2: half the size of the square 2 · 2.') },
            { value: 4, label: '4', why: L('Das ist das ganze Quadrat 2 · 2. Unter x liegt nur ein Dreieck.', 'That is the whole square 2 · 2. Only a triangle lies under x.') }
          ],
          answer: 2,
          explain: L(T`Genau: \(\big[\tfrac{x^2}{2}\big]_0^2 = 2\). Mit Faktor c wird daraus \(2c\).`, T`Exactly: \(\big[\tfrac{x^2}{2}\big]_0^2 = 2\). With the factor c this becomes \(2c\).`)
        },
        explain: L(T`<p>\(\int_0^2 c\,x\,dx = 2c = 1\), also \(c = \tfrac12\). Die Dichte ist \(f(x) = \tfrac{x}{2}\).</p>`,
          T`<p>\(\int_0^2 c\,x\,dx = 2c = 1\), so \(c = \tfrac12\). The density is \(f(x) = \tfrac{x}{2}\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>X hat die Dichte \(f(x) = \tfrac{x}{2}\) zwischen 0 und 2. Wie wahrscheinlich ist \(X \le 1\)?</p>`,
          T`<p>X has the density \(f(x) = \tfrac{x}{2}\) between 0 and 2. How likely is \(X \le 1\)?</p>`),
        widget: lineDensity(0.5, 2, [0, 1]),
        answer: 1 / 4,
        answerText: L('1/4 = 0,25', '1/4 = 0.25'),
        hint: T`\(\int_0^1 \tfrac{x}{2}\,dx = \big[\tfrac{x^2}{4}\big]_0^1\)`,
        mistakes: [{ value: 0.5, message: L('1 ist zwar die Mitte – aber links ist die Dichte niedrig. Berechne die Fläche.', '1 is the midpoint, yes – but on the left the density is low. Compute the area.') }],
        explain: L(T`<p>\(\big[\tfrac{x^2}{4}\big]_0^1 = \tfrac14\). Obwohl 1 die Mitte ist, liegt nur ein Viertel der Fläche links davon.</p>`,
          T`<p>\(\big[\tfrac{x^2}{4}\big]_0^1 = \tfrac14\). Although 1 is the midpoint, only a quarter of the area lies to its left.</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Prüfe es mit Zufallszahlen: Die App zieht Zahlen mit genau der Dichte \(\tfrac{x}{2}\). Die Balken zeigen, wie sie sich verteilen – so skaliert, dass ihre Gesamtfläche 1 ist. Ziehe mindestens 3000 Zahlen.</p>`,
          T`<p>Check it with random numbers: the app draws numbers with exactly the density \(\tfrac{x}{2}\). The bars show how they spread out – scaled so that their total area is 1. Draw at least 3000 numbers.</p>`),
        widget: densitySampler,
        explain: L(T`Die Balken schmiegen sich an die Linie \(\tfrac{x}{2}\): Viele Zahlen landen rechts, wenige links.`, T`The bars hug the line \(\tfrac{x}{2}\): many numbers land on the right, few on the left.`)
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`Die App hat mindestens 3000 Zufallszahlen mit der Dichte \(f(x) = \tfrac{x}{2}\) zwischen 0 und 2 gezogen.`,
          T`The app drew at least 3000 random numbers with the density \(f(x) = \tfrac{x}{2}\) between 0 and 2.`),
        body: L('<p>Welcher Anteil der gezogenen Zahlen lag unter 1?</p>', '<p>What share of the numbers drawn was below 1?</p>'),
        options: [
          { value: 25, label: L('Etwa 25 %', 'About 25%') },
          { value: 50, label: L('Etwa 50 %', 'About 50%'), why: L('Schau auf die Zeile unter dem Bild: Links von 1 landen deutlich weniger Zahlen.', 'Look at the line below the picture: clearly fewer numbers land to the left of 1.') },
          { value: 75, label: L('Etwa 75 %', 'About 75%'), why: L('Das ist ungefähr der Anteil über 1.', 'That is roughly the share above 1.') }
        ],
        answer: 25,
        layout: 'grid',
        explain: L(T`<p>Etwa ein Viertel – wie die Fläche \(\tfrac14\) vorhergesagt hat. Die Fläche unter der Dichte ist der langfristige Anteil der Zahlen, die dort landen.</p>`,
          T`<p>About a quarter – as the area \(\tfrac14\) predicted. The area under the density is the long-run share of numbers that land there.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Kann eine Dichte irgendwo größer als 1 sein – obwohl Wahrscheinlichkeiten nie über 1 liegen?</p>',
          '<p>Can a density be greater than 1 somewhere – even though probabilities never exceed 1?</p>'),
        options: [
          { value: 'yes', label: L('Ja – nur Flächen müssen zwischen 0 und 1 liegen', 'Yes – only areas have to lie between 0 and 1') },
          { value: 'no', label: L('Nein – sonst wäre eine Wahrscheinlichkeit größer als 1', 'No – otherwise a probability would exceed 1'), why: L('Denk an eine Zahl, die nur zwischen 0 und 0,5 landen kann. Wie hoch muss die flache Linie sein, damit die Fläche 1 ist?', 'Think of a number that can only land between 0 and 0.5. How high must the flat line be for the area to be 1?') },
          { value: 'neg', label: L('Nur wenn sie anderswo negativ wird', 'Only if it becomes negative elsewhere'), why: L('Dichten sind nie negativ – sonst gäbe es negative Wahrscheinlichkeiten.', 'Densities are never negative – otherwise there would be negative probabilities.') }
        ],
        answer: 'yes',
        scaffold: {
          body: L(T`<p>X landet gleichmäßig zwischen 0 und \(0{,}5\). Wie hoch ist die flache Dichte?</p>`, T`<p>X lands evenly between 0 and \(0.5\). How high is the flat density?</p>`),
          options: [
            { value: 2, label: '2' },
            { value: 0.5, label: L('0,5', '0.5'), why: L(T`Fläche \(0{,}5 \cdot 0{,}5 = 0{,}25\) – zu wenig.`, T`Area \(0.5 \cdot 0.5 = 0.25\) – too little.`) },
            { value: 1, label: '1', why: L(T`Fläche \(0{,}5 \cdot 1 = 0{,}5\) – zu wenig.`, T`Area \(0.5 \cdot 1 = 0.5\) – too little.`) }
          ],
          answer: 2,
          explain: L(T`Genau: \(0{,}5 \cdot 2 = 1\).`, T`Exactly: \(0.5 \cdot 2 = 1\).`)
        },
        explain: L('<p>Gleichmäßig zwischen 0 und 0,5 hat die Dichte die Höhe 2. Die Höhe allein ist keine Wahrscheinlichkeit – erst die Fläche über einem Stück ist eine.</p>',
          '<p>Evenly between 0 and 0.5, the density has height 2. The height alone is not a probability – only the area above a stretch is.</p>')
      },
      {
        type: 'number',
        body: L(T`<p>Bestimme c so, dass \(f(x) = c \cdot x^2\) zwischen 0 und 3 (und 0 sonst) eine Dichte ist.</p>`,
          T`<p>Find c so that \(f(x) = c \cdot x^2\) between 0 and 3 (and 0 elsewhere) is a density.</p>`),
        answer: 1 / 9,
        answerText: L('1/9 ≈ ', '1/9 ≈ ') + num(1 / 9, 3),
        percentHint: false,
        hint: L(T`Berechne zuerst \(\int_0^3 x^2\,dx\).`, T`First compute \(\int_0^3 x^2\,dx\).`),
        mistakes: [
          { value: 9, message: L('9 ist die Fläche unter x². c muss sie auf 1 bringen: 9c = 1.', '9 is the area under x². c has to bring it to 1: 9c = 1.') },
          { value: 1 / 27, message: L(T`Die Stammfunktion von \(x^2\) ist \(\tfrac{x^3}{3}\), nicht \(x^3\).`, T`The antiderivative of \(x^2\) is \(\tfrac{x^3}{3}\), not \(x^3\).`) },
          { value: 1 / 3, message: L('Nicht die Breite 3, sondern die Fläche unter x² muss mit c zu 1 werden.', 'Not the width 3 but the area under x² has to become 1 with c.') }
        ],
        explain: L(T`<p>\(\int_0^3 x^2\,dx = \tfrac{27}{3} = 9\), also \(9c = 1\) und \(c = \tfrac19 \approx ${tex(1 / 9, 3)}\).</p>`,
          T`<p>\(\int_0^3 x^2\,dx = \tfrac{27}{3} = 9\), so \(9c = 1\) and \(c = \tfrac19 \approx ${tex(1 / 9, 3)}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Bestimme c so, dass \(f(x) = c \cdot x^3\) zwischen 0 und 2 (und 0 sonst) eine Dichte ist.</p>`,
          T`<p>Find c so that \(f(x) = c \cdot x^3\) between 0 and 2 (and 0 elsewhere) is a density.</p>`),
        answer: 1 / 4,
        answerText: L('1/4 = 0,25', '1/4 = 0.25'),
        percentHint: false,
        mistakes: [
          { value: 4, message: L('4 ist die Fläche unter x³ – c ist ihr Kehrwert.', '4 is the area under x³ – c is its reciprocal.') },
          { value: 1 / 16, message: L(T`Die Stammfunktion von \(x^3\) ist \(\tfrac{x^4}{4}\), nicht \(x^4\).`, T`The antiderivative of \(x^3\) is \(\tfrac{x^4}{4}\), not \(x^4\).`) }
        ],
        explain: L(T`<p>\(\int_0^2 x^3\,dx = \tfrac{16}{4} = 4\), also \(4c = 1\) und \(c = \tfrac14\).</p>`,
          T`<p>\(\int_0^2 x^3\,dx = \tfrac{16}{4} = 4\), so \(4c = 1\) and \(c = \tfrac14\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Der Spread eines Markts (in Cent) hat die Dichte \(f(x) = \tfrac{x}{8}\) zwischen 0 und 4. Wie wahrscheinlich ist ein Spread von mehr als 2 Cent?</p>`,
          T`<p>The spread of a market (in cents) has the density \(f(x) = \tfrac{x}{8}\) between 0 and 4. How likely is a spread of more than 2 cents?</p>`),
        widget: lineDensity(1 / 8, 4, null, L('Spread (Cent)', 'spread (cents)')),
        answer: (16 - 4) / 16,
        answerText: L('3/4 = 0,75', '3/4 = 0.75'),
        mistakes: [
          { value: 0.25, message: L('Das ist die Wahrscheinlichkeit für höchstens 2 Cent.', 'That is the probability of at most 2 cents.') },
          { value: 0.5, message: L('2 ist die Mitte – aber rechts ist die Dichte höher.', '2 is the midpoint – but the density is higher on the right.') }
        ],
        explain: L(T`<p>\(\big[\tfrac{x^2}{16}\big]_2^4 = 1 - \tfrac14 = \tfrac34\). Breite Spreads sind in diesem Modell häufiger als enge.</p>`,
          T`<p>\(\big[\tfrac{x^2}{16}\big]_2^4 = 1 - \tfrac14 = \tfrac34\). In this model wide spreads are more common than tight ones.</p>`)
      }
    ]
  });

  // ---------- Lesson 5: improper integrals ----------

  // Values this small would print as 0; show a bound instead.
  const small = (x) => (x >= 1e-6 ? num(x, 6) : '< ' + num(1e-6, 6));

  function tailHook(el) {
    const chart = graph(el, { f: decay, x: [0, 8], y: [0, 1.1], height: 180, xLabel: 't', shade: [0, 8] });
    chart.text(7.8, 0.22, '… → ∞', { anchor: 'end' });
  }

  // The area under e^{-t} from 0 to T while T doubles.
  function improperWidget(el, api) {
    let T = 0.5;
    const seen = [0.5];
    const chartBox = h('div', { class: 'chart-wrap' });
    const tableBox = h('div', { class: 'table-scroll' });
    const double = SL.ui.button(L('T verdoppeln', 'Double T'), () => {
      if (T < 16) {
        T *= 2;
        if (!seen.includes(T)) seen.push(T);
      }
      draw();
    }, 'btn-primary');
    const reset = SL.ui.button(L('Zurück auf T = 0,5', 'Back to T = 0.5'), () => { T = 0.5; draw(); });
    el.append(h('div', { class: 'sim-buttons' }, double, reset), chartBox, tableBox);

    function draw() {
      const right = Math.max(4, T);
      clear(chartBox);
      const chart = SL.Chart(chartBox, { x: [0, right], y: [0, 1.1], height: 190, xLabel: 't' });
      shadeUnder(chart, decay, 0, T, 'c-emp');
      chart.line(curve(decay, 0, right, 300), { cls: 'c-theory' });
      chart.vline(T, { cls: 'c-muted', label: 'T' });
      clear(tableBox);
      tableBox.appendChild(SL.ui.statTable(['T', L('Fläche 1 − e^(−T)', 'Area 1 − e^(−T)'), L('Rest bis 1: e^(−T)', 'Remainder to 1: e^(−T)')],
        seen.slice().sort((a, b) => a - b).map((s) => [num(s, 1), num(1 - Math.exp(-s), 6), small(Math.exp(-s))])));
      if (T >= 8) api.done();
    }
    draw();
  }

  function recipChart(el) {
    const chart = graph(el, { f: (x) => 1 / x, x: [1, 10], y: [0, 1.05], height: 180, xLabel: 'x', lineCls: 'c-emp' });
    chart.line(curve((x) => 1 / (x * x), 1, 10, 240), { cls: 'c-theory' });
    el.appendChild(SL.ui.legend([{ cls: 'c-emp is-line', label: '1/x' }, { cls: 'c-theory is-line', label: '1/x²' }]));
  }

  // ∫_0^T t·λe^{-λt} dt measured with rectangles for growing T, compared with 1/λ.
  function meanWaitWidget(el, api) {
    const RATES = [0.5, 1, 2];
    let lam = RATES[0];
    let T = 1;
    const g = (rate) => (t) => t * rate * Math.exp(-rate * t);
    const chartBox = h('div', { class: 'chart-wrap' });
    const stats = h('div', { class: 'sim-stats' });
    const tableBox = h('div', { class: 'table-scroll' });
    const double = SL.ui.button(L('T verdoppeln', 'Double T'), () => {
      if (T < 32) T *= 2;
      draw();
    }, 'btn-primary');
    const reset = SL.ui.button(L('Zurück auf T = 1', 'Back to T = 1'), () => { T = 1; draw(); });
    const seg = SL.ui.segmented({
      label: L('Rate λ im Bild', 'Rate λ in the picture'),
      options: RATES.map((r) => ({ value: r, label: num(r, 1) })),
      value: lam,
      onChange: (v) => { lam = v; draw(); }
    });
    el.append(h('div', { class: 'sim-buttons' }, double, reset), seg.el, chartBox, stats, tableBox);

    function draw() {
      const f = g(lam);
      clear(chartBox);
      const chart = SL.Chart(chartBox, { x: [0, T], y: [0, 0.42], height: 190, xLabel: 't' });
      shadeUnder(chart, f, 0, T, 'c-emp');
      chart.line(curve(f, 0, T, 300), { cls: 'c-theory' });
      stats.textContent = L('Blaue Fläche unter t · λe^(−λt) von 0 bis T = ' + num(T, 0) + ': ≈ ' + num(numericArea(f, 0, T, 2000), 3),
        'Blue area under t · λe^(−λt) from 0 to T = ' + num(T, 0) + ': ≈ ' + num(numericArea(f, 0, T, 2000), 3));
      clear(tableBox);
      tableBox.appendChild(SL.ui.statTable(['λ', L('Fläche bis T', 'Area up to T'), '1/λ'],
        RATES.map((r) => [num(r, 1), num(numericArea(g(r), 0, T, 2000), 3), num(1 / r, 3)])));
      if (T >= 16) api.done();
    }
    draw();
  }

  const TAIL = Math.exp(-0.5 * 2);

  SL.registerCardLesson({
    id: 'wz5-uneigentlich',
    area: AREA,
    level: 5,
    order: 5,
    title: L('Uneigentliche Integrale', 'Improper integrals'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L(T`<p>Die Kurve \(e^{-t}\) läuft nach rechts endlos weiter und erreicht die 0 nie. Ist die Fläche unter ihr – von 0 bis ins Unendliche – endlich oder unendlich groß?</p>`,
          T`<p>The curve \(e^{-t}\) runs on to the right forever and never reaches 0. Is the area under it – from 0 all the way to infinity – finite or infinite?</p>`),
        widget: tailHook,
        options: [
          { value: 'inf', label: L('Unendlich – die Fläche hört ja nie auf', 'Infinite – the area never ends'), why: L('Ein naheliegender Gedanke. Aber die Streifen werden auch immer dünner …', 'A natural thought. But the strips also get ever thinner …') },
          { value: 'fin', label: L('Endlich', 'Finite'), why: L('Ein mutiger Tipp – gleich prüfen wir ihn.', 'A bold guess – we’ll test it shortly.') },
          { value: 'open', label: L('Das kann man nicht sagen', 'There’s no way to tell'), why: L('Doch – mit einem Grenzwert. Gleich siehst du, wie.', 'There is – with a limit. You’ll see how shortly.') }
        ],
        explain: L('<p>Wir tasten uns heran: erst bis zu einer Grenze T, dann lassen wir T wachsen.</p>', '<p>Let’s feel our way: first up to a bound T, then we let T grow.</p>')
      },
      {
        type: 'choice',
        body: L(T`<p>Aus Lektion 3: Die Fläche unter \(e^{-t}\) von 0 bis T ist \(1 - e^{-T}\). Was passiert mit \(e^{-T}\), wenn T sehr groß wird?</p>`,
          T`<p>From lesson 3: the area under \(e^{-t}\) from 0 to T is \(1 - e^{-T}\). What happens to \(e^{-T}\) when T gets very large?</p>`),
        options: [
          { value: 'zero', label: L('Es geht gegen 0', 'It goes to 0') },
          { value: 'one', label: L('Es geht gegen 1', 'It goes to 1'), why: L(T`\(e^{-T} = 1/e^T\), und \(e^T\) wird riesig. Der Bruch wird winzig.`, T`\(e^{-T} = 1/e^T\), and \(e^T\) becomes huge. The fraction becomes tiny.`) },
          { value: 'grows', label: L('Es wächst immer weiter', 'It keeps growing'), why: L(T`\(e^{-T}\) ist eine Zerfallskurve – sie fällt.`, T`\(e^{-T}\) is a decay curve – it falls.`) }
        ],
        answer: 'zero',
        explain: L(T`<p>Schon \(e^{-10} \approx ${tex(Math.exp(-10), 6)}\). Je größer T, desto näher liegt \(e^{-T}\) an 0.</p>`,
          T`<p>Already \(e^{-10} \approx ${tex(Math.exp(-10), 6)}\). The larger T, the closer \(e^{-T}\) is to 0.</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Verdopple die obere Grenze T mehrmals, mindestens bis \(T = 8\). Beobachte die Fläche \(1 - e^{-T}\) und den Rest, der bis 1 fehlt.</p>`,
          T`<p>Double the upper bound T several times, at least up to \(T = 8\). Watch the area \(1 - e^{-T}\) and the remainder still missing to reach 1.</p>`),
        widget: improperWidget,
        explain: L('Die Fläche wächst, aber immer langsamer: Sie kommt der 1 beliebig nahe, ohne sie zu überschreiten.', 'The area grows, but ever more slowly: it gets arbitrarily close to 1 without ever passing it.')
      },
      {
        type: 'number',
        body: L(T`<p>Die Fläche bis ins Unendliche definiert man als Grenzwert („lim“ für Limes):</p>\[\begin{aligned} \int_0^\infty e^{-t}\,dt &= \lim_{T \to \infty} \int_0^T e^{-t}\,dt \\ &= \lim_{T \to \infty} \left(1 - e^{-T}\right). \end{aligned}\]<p>Welchen Wert hat sie?</p>`,
          T`<p>The area up to infinity is defined as a limit (“lim”):</p>\[\begin{aligned} \int_0^\infty e^{-t}\,dt &= \lim_{T \to \infty} \int_0^T e^{-t}\,dt \\ &= \lim_{T \to \infty} \left(1 - e^{-T}\right). \end{aligned}\]<p>What is its value?</p>`),
        answer: 1,
        tol: { abs: 0.001 },
        percentHint: false,
        mistakes: [{ value: 0, message: L(T`0 ist der Grenzwert von \(e^{-T}\) – gefragt ist \(1 - e^{-T}\).`, T`0 is the limit of \(e^{-T}\) – the question is about \(1 - e^{-T}\).`) }],
        explain: L(T`<p>Die Fläche ist genau 1 – endlich, obwohl die Kurve nie endet. Ein Integral mit \(\infty\) als Grenze heißt <strong>uneigentliches Integral</strong>.</p>`,
          T`<p>The area is exactly 1 – finite, although the curve never ends. An integral with \(\infty\) as a bound is called an <strong>improper integral</strong>.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Für eine Rate \(\lambda > 0\) gilt \(\int_0^T \lambda e^{-\lambda t}\,dt = 1 - e^{-\lambda T}\). Für welche \(\lambda\) ist \(\int_0^\infty \lambda e^{-\lambda t}\,dt = 1\)?</p>`,
          T`<p>For a rate \(\lambda > 0\), \(\int_0^T \lambda e^{-\lambda t}\,dt = 1 - e^{-\lambda T}\). For which \(\lambda\) is \(\int_0^\infty \lambda e^{-\lambda t}\,dt = 1\)?</p>`),
        options: [
          { value: 'all', label: L(T`Für jedes \(\lambda > 0\)`, T`For every \(\lambda > 0\)`) },
          { value: 'one', label: L(T`Nur für \(\lambda = 1\)`, T`Only for \(\lambda = 1\)`), why: L(T`Für jedes \(\lambda > 0\) geht \(e^{-\lambda T}\) gegen 0 – nur verschieden schnell.`, T`For every \(\lambda > 0\), \(e^{-\lambda T}\) goes to 0 – just at different speeds.`) },
          { value: 'small', label: L(T`Nur für \(\lambda < 1\)`, T`Only for \(\lambda < 1\)`), why: L(T`Gerade bei großem \(\lambda\) geht \(e^{-\lambda T}\) besonders schnell gegen 0.`, T`For large \(\lambda\), \(e^{-\lambda T}\) goes to 0 especially fast.`) }
        ],
        answer: 'all',
        explain: L(T`<p>\(e^{-\lambda T} \to 0\) für jedes \(\lambda > 0\). Also ist \(\lambda e^{-\lambda t}\) für \(t \ge 0\) eine echte Dichte: nie negativ, Gesamtfläche 1. Sie heißt <strong>Exponentialdichte</strong> – die Dichte der Wartezeit auf die erste Ankunft.</p>`,
          T`<p>\(e^{-\lambda T} \to 0\) for every \(\lambda > 0\). So \(\lambda e^{-\lambda t}\) for \(t \ge 0\) is a genuine density: never negative, total area 1. It is called the <strong>exponential density</strong> – the density of the waiting time for the first arrival.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Ohne Faktor vorne: Berechne \(\int_0^\infty e^{-2t}\,dt\).</p>`, T`<p>Without a factor in front: compute \(\int_0^\infty e^{-2t}\,dt\).</p>`),
        answer: 1 / 2,
        answerText: L('1/2 = 0,5', '1/2 = 0.5'),
        percentHint: false,
        hint: L(T`Eine Stammfunktion ist \(-\tfrac12 e^{-2t}\).`, T`An antiderivative is \(-\tfrac12 e^{-2t}\).`),
        mistakes: [
          { value: 1, message: L(T`1 gilt für \(2e^{-2t}\) mit dem Faktor 2 vorne. Ohne ihn ist die Fläche halb so groß.`, T`1 holds for \(2e^{-2t}\) with the factor 2 in front. Without it the area is half as large.`) },
          { value: 2, message: L('Du hast mit 2 multipliziert statt durch 2 geteilt.', 'You multiplied by 2 instead of dividing by 2.') }
        ],
        scaffold: {
          body: L(T`<p>Welche Funktion ist eine Stammfunktion von \(e^{-2t}\)?</p>`, T`<p>Which function is an antiderivative of \(e^{-2t}\)?</p>`),
          options: [
            { value: 'a', label: T`\(-\tfrac12 e^{-2t}\)` },
            { value: 'b', label: T`\(-2e^{-2t}\)`, why: L(T`Ableiten ergibt \(4e^{-2t}\).`, T`Differentiating gives \(4e^{-2t}\).`) },
            { value: 'c', label: T`\(-e^{-2t}\)`, why: L(T`Ableiten ergibt \(2e^{-2t}\) – doppelt so viel.`, T`Differentiating gives \(2e^{-2t}\) – twice as much.`) }
          ],
          answer: 'a',
          explain: L(T`Probe: \(\left(-\tfrac12 e^{-2t}\right)' = -\tfrac12 \cdot (-2)\,e^{-2t} = e^{-2t}\).`, T`Check: \(\left(-\tfrac12 e^{-2t}\right)' = -\tfrac12 \cdot (-2)\,e^{-2t} = e^{-2t}\).`)
        },
        explain: T`<p>\(\int_0^T e^{-2t}\,dt = \big[-\tfrac12 e^{-2t}\big]_0^T = \tfrac12\left(1 - e^{-2T}\right) \to \tfrac12\).</p>`
      },
      {
        type: 'choice',
        body: L(T`<p>Nicht jede Fläche bis ins Unendliche ist endlich. Wegen \((\ln x)' = \tfrac1x\) gilt \(\int_1^T \tfrac1x\,dx = \ln T\) (blaue Kurve). Was passiert für \(T \to \infty\)?</p>`,
          T`<p>Not every area up to infinity is finite. Because \((\ln x)' = \tfrac1x\), we have \(\int_1^T \tfrac1x\,dx = \ln T\) (blue curve). What happens as \(T \to \infty\)?</p>`),
        widget: recipChart,
        options: [
          { value: 'inf', label: L(T`\(\ln T\) wächst über jede Grenze – die Fläche ist unendlich`, T`\(\ln T\) grows beyond every bound – the area is infinite`) },
          { value: 'one', label: L('Die Fläche nähert sich 1', 'The area approaches 1'), why: L(T`\(\ln T\) wächst langsam, aber ohne Grenze: \(\ln(10^6) \approx ${tex(Math.log(1e6), 1)}\).`, T`\(\ln T\) grows slowly, but without bound: \(\ln(10^6) \approx ${tex(Math.log(1e6), 1)}\).`) },
          { value: 'zero', label: L(T`Sie geht gegen 0, weil \(\tfrac1x\) gegen 0 geht`, T`It goes to 0 because \(\tfrac1x\) goes to 0`), why: L('Die Kurve fällt gegen 0, aber die Fläche darunter wächst weiter.', 'The curve falls towards 0, but the area under it keeps growing.') }
        ],
        answer: 'inf',
        explain: L(T`<p>\(\ln T\) wird beliebig groß – die Fläche unter \(\tfrac1x\) ist unendlich, obwohl die Kurve gegen 0 fällt. Entscheidend ist, wie <em>schnell</em> sie fällt.</p>`,
          T`<p>\(\ln T\) becomes arbitrarily large – the area under \(\tfrac1x\) is infinite, although the curve falls towards 0. What matters is how <em>fast</em> it falls.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Die orange Kurve \(\tfrac{1}{x^2}\) fällt schneller. Berechne \(\int_1^\infty \tfrac{1}{x^2}\,dx\).</p>`,
          T`<p>The orange curve \(\tfrac{1}{x^2}\) falls faster. Compute \(\int_1^\infty \tfrac{1}{x^2}\,dx\).</p>`),
        widget: recipChart,
        answer: 1,
        tol: { abs: 0.001 },
        percentHint: false,
        hint: L(T`Eine Stammfunktion ist \(-\tfrac1x\).`, T`An antiderivative is \(-\tfrac1x\).`),
        mistakes: [
          { value: 0, message: L(T`0 ist nur der Grenzwert von \(F(T) = -\tfrac1T\). Ziehe noch \(F(1) = -1\) ab.`, T`0 is only the limit of \(F(T) = -\tfrac1T\). You still have to subtract \(F(1) = -1\).`) },
          { value: -1, message: L(T`Vorzeichen: \(F(T) - F(1) = -\tfrac1T + 1\).`, T`Sign: \(F(T) - F(1) = -\tfrac1T + 1\).`) }
        ],
        scaffold: {
          body: L(T`<p>Welche Funktion ist eine Stammfunktion von \(\tfrac{1}{x^2} = x^{-2}\)?</p>`, T`<p>Which function is an antiderivative of \(\tfrac{1}{x^2} = x^{-2}\)?</p>`),
          options: [
            { value: 'a', label: T`\(-\tfrac1x\)` },
            { value: 'b', label: T`\(\tfrac1x\)`, why: L(T`\(\left(\tfrac1x\right)' = -\tfrac{1}{x^2}\) – falsches Vorzeichen.`, T`\(\left(\tfrac1x\right)' = -\tfrac{1}{x^2}\) – wrong sign.`) },
            { value: 'c', label: T`\(-\tfrac{2}{x^3}\)`, why: L(T`Das ist die Ableitung von \(\tfrac{1}{x^2}\), nicht die Stammfunktion.`, T`That is the derivative of \(\tfrac{1}{x^2}\), not the antiderivative.`) }
          ],
          answer: 'a',
          explain: L(T`Potenzregel mit \(n = -2\): \(\tfrac{x^{-1}}{-1} = -\tfrac1x\).`, T`Power rule with \(n = -2\): \(\tfrac{x^{-1}}{-1} = -\tfrac1x\).`)
        },
        explain: L(T`<p>\(\big[-\tfrac1x\big]_1^T = 1 - \tfrac1T \to 1\). Endlich! \(\tfrac{1}{x^2}\) fällt schnell genug, \(\tfrac1x\) nicht. Exponentialkurven wie \(e^{-t}\) fallen noch viel schneller.</p>`,
          T`<p>\(\big[-\tfrac1x\big]_1^T = 1 - \tfrac1T \to 1\). Finite! \(\tfrac{1}{x^2}\) falls fast enough, \(\tfrac1x\) does not. Exponential curves like \(e^{-t}\) fall much faster still.</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Ein wichtiges Ergebnis, das wir hier nicht herleiten: Hat die Wartezeit auf die erste Ankunft die Exponentialdichte \(\lambda e^{-\lambda t}\), dann ist sie im Mittel</p>\[\int_0^\infty t \cdot \lambda e^{-\lambda t}\,dt = \frac{1}{\lambda}.\]<p>Prüfe es numerisch: Verdopple T mindestens bis 16 und vergleiche die Flächen mit \(\tfrac1\lambda\).</p>`,
          T`<p>An important result that we won’t derive here: if the waiting time for the first arrival has the exponential density \(\lambda e^{-\lambda t}\), then on average it is</p>\[\int_0^\infty t \cdot \lambda e^{-\lambda t}\,dt = \frac{1}{\lambda}.\]<p>Check it numerically: double T at least up to 16 and compare the areas with \(\tfrac1\lambda\).</p>`),
        widget: meanWaitWidget,
        explain: L(T`Für jede Rate nähert sich die Fläche \(\tfrac1\lambda\). Abweichungen bleiben nur, solange T zu klein ist.`, T`For every rate the area approaches \(\tfrac1\lambda\). Differences remain only while T is too small.`)
      },
      {
        type: 'choice',
        given: L(T`Bei einer Rate von \(\lambda\) Ankünften pro Sekunde ist die mittlere Wartezeit auf die erste Ankunft \(\int_0^\infty t \cdot \lambda e^{-\lambda t}\,dt = \tfrac1\lambda\) Sekunden.`,
          T`At a rate of \(\lambda\) arrivals per second, the average waiting time for the first arrival is \(\int_0^\infty t \cdot \lambda e^{-\lambda t}\,dt = \tfrac1\lambda\) seconds.`),
        body: L('<p>Bei welcher Rate war die mittlere Wartezeit am längsten?</p>', '<p>At which rate was the average waiting time longest?</p>'),
        options: [
          { value: 0.5, label: T`\(\lambda = ${tex(0.5)}\)` },
          { value: 1, label: T`\(\lambda = 1\)`, why: L('Bei λ = 1 lag die Fläche bei etwa 1. Eine kleinere Rate gibt längere Wartezeiten.', 'At λ = 1 the area was about 1. A smaller rate gives longer waits.') },
          { value: 2, label: T`\(\lambda = 2\)`, why: L('Hohe Rate heißt: Ankünfte kommen oft, du wartest kurz. Hier war die Fläche nur etwa 0,5.', 'A high rate means arrivals come often, so you wait briefly. Here the area was only about 0.5.') }
        ],
        answer: 0.5,
        layout: 'grid',
        explain: L(T`<p>Bei \(\lambda = 0{,}5\) pro Sekunde wartest du im Mittel \(\tfrac{1}{0{,}5} = 2\) Sekunden. Kleine Rate, lange Wartezeit.</p>`,
          T`<p>At \(\lambda = 0.5\) per second you wait \(\tfrac{1}{0.5} = 2\) seconds on average. Low rate, long wait.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Fills auf deine Quote kommen mit Rate \(\lambda = 4\) pro Minute. Wie viele <strong>Sekunden</strong> wartest du im Mittel auf den ersten Fill?</p>`,
          T`<p>Fills on your quote arrive at rate \(\lambda = 4\) per minute. How many <strong>seconds</strong> do you wait on average for the first fill?</p>`),
        answer: 60 / 4,
        unit: 's',
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 1 / 4, message: L('0,25 ist die Wartezeit in Minuten. Rechne in Sekunden um.', '0.25 is the waiting time in minutes. Convert to seconds.') },
          { value: 4, message: L('Die Rate ist nicht die Wartezeit – die mittlere Wartezeit ist 1/λ.', 'The rate is not the waiting time – the average waiting time is 1/λ.') },
          { value: 240, message: L('Teile, statt zu multiplizieren: 1/λ Minuten sind 60/4 Sekunden.', 'Divide instead of multiplying: 1/λ minutes is 60/4 seconds.') }
        ],
        explain: L(T`<p>\(\tfrac1\lambda = \tfrac14\) Minute \(= 15\) Sekunden.</p>`, T`<p>\(\tfrac1\lambda = \tfrac14\) minute \(= 15\) seconds.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Berechne \(\int_2^\infty 0{,}5\,e^{-0{,}5t}\,dt\).</p>`, T`<p>Compute \(\int_2^\infty 0.5\,e^{-0.5t}\,dt\).</p>`),
        answer: TAIL,
        answerText: L('e^(−1) ≈ ', 'e^(−1) ≈ ') + num(TAIL, 3),
        mistakes: [
          { value: 1 - TAIL, message: L('Das ist die Fläche von 0 bis 2. Gesucht ist die Fläche ab 2.', 'That is the area from 0 to 2. The area from 2 on is wanted.') },
          { value: 1, message: L('1 ist die Fläche ab 0, nicht ab 2.', '1 is the area from 0, not from 2.') }
        ],
        explain: L(T`<p>\(\lim_{T \to \infty} \big[-e^{-0{,}5t}\big]_2^T = 0 + e^{-1} \approx ${tex(TAIL, 3)}\). Für Orders mit Rate \(0{,}5\) pro Sekunde ist das die Chance, dass in den ersten 2 Sekunden <em>keine</em> kommt – genau \(e^{-\lambda t}\) aus Level 1.</p>`,
          T`<p>\(\lim_{T \to \infty} \big[-e^{-0.5t}\big]_2^T = 0 + e^{-1} \approx ${tex(TAIL, 3)}\). For orders at rate \(0.5\) per second this is the chance that <em>none</em> arrives in the first 2 seconds – exactly \(e^{-\lambda t}\) from level 1.</p>`)
      }
    ]
  });

  // ---------- Practice tasks (difficulty 1–3) ----------

  // Diagnosed mistakes that coincide with the answer would be misleading, so they are dropped.
  const keep = (answer, list) => list.filter((m) => Number.isFinite(m.value) && Math.abs(m.value - answer) > 0.02 * Math.abs(answer) + 1e-9);

  // TeX for k·v^n; the factor 1 and the exponent 1 are left out.
  function mono(k, n, v) {
    const variable = v || 'x';
    const power = n === 1 ? variable : variable + '^{' + n + '}';
    if (k === 1) return power;
    return tex(k) + (Number.isInteger(k) ? '' : '\\,') + power;
  }

  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  // A fraction of positive integers in lowest terms; whole numbers without a fraction bar.
  function fracTex(p, q) {
    const g = gcd(p, q);
    return q / g === 1 ? String(p / g) : T`\tfrac{${p / g}}{${q / g}}`;
  }

  // Difficulty 1

  function areaShapes(rng) {
    if (rng.bernoulli(0.5)) {
      const r = rng.int(2, 9);
      const t = rng.int(2, 12);
      return {
        prompt: L('<p>Orders kommen ' + t + ' Minuten lang mit der konstanten Rate von ' + r + ' pro Minute. Wie viele Orders sind insgesamt zu erwarten – also wie groß ist die Fläche unter dem Graphen der Rate?</p>',
          '<p>Orders arrive for ' + t + ' minutes at a constant rate of ' + r + ' per minute. How many orders are expected in total – that is, what is the area under the graph of the rate?</p>'),
        answer: r * t,
        tol: { abs: 0.01 },
        percentHint: false,
        hints: [L('Der Graph ist eine flache Linie, die Fläche ein Rechteck: Höhe (Rate) mal Breite (Zeit).', 'The graph is a flat line, the area a rectangle: height (rate) times width (time).')],
        solution: T`\(${r} \cdot ${t} = ${r * t}\)` + L(' Orders.', ' orders.'),
        mistakes: keep(r * t, [{ value: r + t, message: L('Rate und Zeit werden multipliziert, nicht addiert.', 'Rate and time are multiplied, not added.') }])
      };
    }
    const m = rng.pick([0.5, 1, 2, 3]);
    const b = rng.pick([2, 3, 4, 6]);
    const height = m * b;
    const area = 0.5 * b * height;
    return {
      prompt: L(T`<p>Berechne \(\int_0^{${b}} ${mono(m, 1)}\,dx\), die Fläche unter der Geraden \(f(x) = ${mono(m, 1)}\) zwischen 0 und ${b}.</p>`,
        T`<p>Compute \(\int_0^{${b}} ${mono(m, 1)}\,dx\), the area under the straight line \(f(x) = ${mono(m, 1)}\) between 0 and ${b}.</p>`),
      answer: area,
      percentHint: false,
      hints: [L('Unter der Geraden liegt ein Dreieck: die Hälfte von Breite mal Höhe.', 'Under the line lies a triangle: half of width times height.')],
      solution: L(T`Dreieck mit Breite ${b} und Höhe \(f(${b}) = ${tex(height)}\): \(\tfrac12 \cdot ${b} \cdot ${tex(height)} = ${tex(area)}\).`,
        T`Triangle with width ${b} and height \(f(${b}) = ${tex(height)}\): \(\tfrac12 \cdot ${b} \cdot ${tex(height)} = ${tex(area)}\).`),
      mistakes: keep(area, [
        { value: b * height, message: L('Das ist das ganze Rechteck. Unter der Geraden liegt nur ein Dreieck.', 'That is the whole rectangle. Only a triangle lies under the line.') },
        { value: height, message: L('Das ist die Höhe am rechten Rand, nicht die Fläche.', 'That is the height at the right edge, not the area.') }
      ])
    };
  }

  function powerIntegral(rng) {
    const n = rng.int(1, 3);
    const b = n === 3 ? rng.int(2, 3) : rng.int(2, 4);
    const k = n + 1;
    const top = Math.pow(b, k);
    const answer = top / k;
    return {
      prompt: L(T`<p>Berechne \(\int_0^{${b}} ${mono(1, n)}\,dx\).</p>`, T`<p>Compute \(\int_0^{${b}} ${mono(1, n)}\,dx\).</p>`),
      answer,
      percentHint: false,
      hints: [L(T`Eine Stammfunktion von \(x^n\) ist \(\tfrac{x^{n+1}}{n+1}\).`, T`An antiderivative of \(x^n\) is \(\tfrac{x^{n+1}}{n+1}\).`)],
      solution: T`\(\Big[\tfrac{x^{${k}}}{${k}}\Big]_0^{${b}} = \tfrac{${top}}{${k}} ${eqSign(answer, 4)} ${tex(answer, 4)}\).`,
      mistakes: keep(answer, [
        { value: top, message: L('Du hast vergessen, durch den neuen Exponenten zu teilen.', 'You forgot to divide by the new exponent.') },
        { value: Math.pow(b, n), message: L('Das ist die Höhe der Kurve am rechten Rand, nicht die Fläche.', 'That is the height of the curve at the right edge, not the area.') },
        { value: n * Math.pow(b, n - 1), message: L('Das ist die Ableitung am rechten Rand. Gesucht ist die Stammfunktion.', 'That is the derivative at the right edge. You need the antiderivative.') }
      ])
    };
  }

  function antiderivativeChoice(rng) {
    const kind = rng.pick(['power', 'exp', 'decay']);
    let f;
    let right;
    let check;
    let wrongs;
    if (kind === 'power') {
      const n = rng.int(2, 5);
      f = mono(1, n);
      right = T`\tfrac{x^{${n + 1}}}{${n + 1}}`;
      check = T`\(\left(${right}\right)' = \tfrac{${n + 1}x^{${n}}}{${n + 1}} = x^{${n}}\)`;
      wrongs = [
        [T`x^{${n + 1}}`, L(T`Ableiten ergibt \(${n + 1}x^{${n}}\) – ${n + 1}-mal zu viel.`, T`Differentiating gives \(${n + 1}x^{${n}}\) – ${n + 1} times too much.`)],
        [mono(n, n - 1), L(T`Das ist die Ableitung von \(x^{${n}}\), nicht die Stammfunktion.`, T`That is the derivative of \(x^{${n}}\), not the antiderivative.`)],
        [T`\tfrac{x^{${n + 1}}}{${n}}`, L(T`Teile durch den <em>neuen</em> Exponenten ${n + 1}.`, T`Divide by the <em>new</em> exponent ${n + 1}.`)]
      ];
    } else if (kind === 'exp') {
      const k = rng.int(2, 5);
      f = T`e^{${k}x}`;
      right = T`\tfrac{1}{${k}}e^{${k}x}`;
      check = T`\(\left(${right}\right)' = \tfrac{${k}}{${k}}e^{${k}x} = e^{${k}x}\)`;
      wrongs = [
        [T`${k}e^{${k}x}`, L(T`Das ist die Ableitung von \(e^{${k}x}\).`, T`That is the derivative of \(e^{${k}x}\).`)],
        [T`e^{${k}x}`, L(T`Ableiten ergibt \(${k}e^{${k}x}\) – ${k}-mal zu viel.`, T`Differentiating gives \(${k}e^{${k}x}\) – ${k} times too much.`)],
        [T`\tfrac{e^{${k}x+1}}{${k}x+1}`, L('Die Potenzregel gilt nicht für Exponentialfunktionen.', 'The power rule does not apply to exponential functions.')]
      ];
    } else {
      const lam = rng.pick([2, 3, 4]);
      f = T`${lam}e^{-${lam}x}`;
      right = T`-e^{-${lam}x}`;
      check = T`\(\left(-e^{-${lam}x}\right)' = ${lam}e^{-${lam}x}\)`;
      wrongs = [
        [T`e^{-${lam}x}`, L(T`Ableiten ergibt \(-${lam}e^{-${lam}x}\) – falsches Vorzeichen.`, T`Differentiating gives \(-${lam}e^{-${lam}x}\) – wrong sign.`)],
        [T`-${lam}e^{-${lam}x}`, L(T`Ableiten ergibt \(${lam * lam}e^{-${lam}x}\) – ein Faktor ${lam} zu viel.`, T`Differentiating gives \(${lam * lam}e^{-${lam}x}\) – one factor ${lam} too many.`)],
        [T`-\tfrac{1}{${lam}}e^{-${lam}x}`, L(T`Ableiten ergibt nur \(e^{-${lam}x}\) – der Faktor ${lam} fehlt.`, T`Differentiating gives only \(e^{-${lam}x}\) – the factor ${lam} is missing.`)]
      ];
    }
    const options = rng.shuffle([{ value: 'right', label: '\\(' + right + '\\)' }]
      .concat(wrongs.map(([label, why], i) => ({ value: 'w' + i, label: '\\(' + label + '\\)', why }))));
    return {
      type: 'choice',
      prompt: L(T`<p>Welche Funktion ist eine Stammfunktion von \(f(x) = ${f}\)?</p>`, T`<p>Which function is an antiderivative of \(f(x) = ${f}\)?</p>`),
      options,
      answer: 'right',
      hints: [L('Leite jeden Kandidaten ab und vergleiche mit f.', 'Differentiate each candidate and compare with f.')],
      solution: L('Probe durch Ableiten: ', 'Check by differentiating: ') + check + '.'
    };
  }

  function uniformProb(rng) {
    const len = rng.pick([4, 5, 8, 10, 20]);
    // At least two units wide: over one unit the probability would just be the height.
    const a = rng.int(0, len - 3);
    const b = rng.int(a + 2, a === 0 ? len - 1 : len);
    const p = (b - a) / len;
    return {
      prompt: L(T`<p>Eine Zufallszahl \(X\) landet gleichmäßig zwischen 0 und ${len}: Ihre Dichte ist die flache Linie der Höhe \(\tfrac{1}{${len}}\). Wie wahrscheinlich ist \(${a} \le X \le ${b}\)?</p>`,
        T`<p>A random number \(X\) lands evenly between 0 and ${len}: its density is the flat line of height \(\tfrac{1}{${len}}\). How likely is \(${a} \le X \le ${b}\)?</p>`),
      answer: p,
      hints: [L('Wahrscheinlichkeit = Fläche: Breite mal Höhe.', 'Probability = area: width times height.')],
      solution: T`\((${b} - ${a}) \cdot \tfrac{1}{${len}} = \tfrac{${b - a}}{${len}} ${eqSign(p, 4)} ${tex(p, 4)}\).`,
      mistakes: keep(p, [
        { value: b - a, message: L('Das ist nur die Breite. Multipliziere mit der Höhe.', 'That is only the width. Multiply by the height.') },
        { value: b / len, message: L('Die Fläche beginnt erst bei ' + a + ', nicht bei 0.', 'The area only starts at ' + a + ', not at 0.') }
      ])
    };
  }

  // Difficulty 2

  function ftcPoly(rng) {
    const n = rng.int(1, 2);
    const c = rng.pick([1, 2, 3, 6]);
    const d = rng.pick([0, 1, 2]);
    const a = rng.int(1, 2);
    const b = a + rng.int(1, 2);
    const k = n + 1;
    const F = (x) => (c * Math.pow(x, k)) / k + d * x;
    const f = (x) => c * Math.pow(x, n) + d;
    const answer = F(b) - F(a);
    const integrand = d ? '(' + mono(c, n) + ' + ' + d + ')' : mono(c, n);
    const anti = (c % k === 0 ? mono(c / k, k) : T`\tfrac{${c === 1 ? '' : c}x^{${k}}}{${k}}`) + (d ? ' + ' + mono(d, 1) : '');
    const exact = eqSign(F(b), 4) === '=' && eqSign(F(a), 4) === '=';
    return {
      prompt: L(T`<p>Berechne \(\int_{${a}}^{${b}} ${integrand}\,dx\).</p>`, T`<p>Compute \(\int_{${a}}^{${b}} ${integrand}\,dx\).</p>`),
      answer,
      percentHint: false,
      hints: [L(T`Stammfunktion: \(F(x) = ${anti}\).`, T`Antiderivative: \(F(x) = ${anti}\).`), L(T`Rechne \(F(${b}) - F(${a})\).`, T`Compute \(F(${b}) - F(${a})\).`)],
      solution: T`\(F(x) = ${anti}\), \(F(${b}) - F(${a}) ${exact ? '=' : '\\approx'} ${tex(F(b), 4)} - ${tex(F(a), 4)} ${eqSign(answer, 4)} ${tex(answer, 4)}\).`,
      mistakes: keep(answer, [
        { value: F(b), message: L('Das ist nur F(' + b + '). Die Fläche beginnt erst bei ' + a + ': Ziehe F(' + a + ') ab.', 'That is only F(' + b + '). The area only starts at ' + a + ': subtract F(' + a + ').') },
        { value: f(b) - f(a), message: L('Das ist der Höhenunterschied f(b) − f(a). Nimm die Stammfunktion.', 'That is the change in height f(b) − f(a). Use the antiderivative.') },
        { value: c * (Math.pow(b, k) - Math.pow(a, k)) + d * (b - a), message: L('Du hast vergessen, durch den neuen Exponenten zu teilen.', 'You forgot to divide by the new exponent.') }
      ])
    };
  }

  function expInterval(rng) {
    if (rng.bernoulli(0.5)) {
      const lam = rng.pick([0.5, 1, 2]);
      const a = rng.pick([0.5, 1]);
      const b = a + rng.pick([0.5, 1, 2]);
      const answer = Math.exp(-lam * a) - Math.exp(-lam * b);
      const l = lam === 1 ? '' : tex(lam);
      const integrand = (lam === 1 ? '' : l + '\\,') + 'e^{-' + l + 's}';
      return {
        prompt: L(T`<p>Berechne \(\int_{${tex(a)}}^{${tex(b)}} ${integrand}\,ds\).</p>`, T`<p>Compute \(\int_{${tex(a)}}^{${tex(b)}} ${integrand}\,ds\).</p>`),
        answer,
        percentHint: false,
        hints: [L(T`Eine Stammfunktion ist \(-e^{-${l}s}\).`, T`An antiderivative is \(-e^{-${l}s}\).`)],
        solution: T`\(\big[-e^{-${l}s}\big]_{${tex(a)}}^{${tex(b)}} = e^{-${tex(lam * a)}} - e^{-${tex(lam * b)}} \approx ${tex(answer, 4)}\).`,
        mistakes: keep(answer, [
          { value: 1 - Math.exp(-lam * b), message: L('Das ist die Fläche ab 0. Die Fläche beginnt erst bei der unteren Grenze.', 'That is the area from 0. The area only starts at the lower bound.') },
          { value: -answer, message: L('Vorzeichen: F(obere Grenze) − F(untere Grenze), nicht umgekehrt.', 'Sign: F(upper bound) − F(lower bound), not the other way round.') }
        ])
      };
    }
    const rate = rng.pick([2, 3, 4, 6]);
    const secs = rng.pick([10, 15, 20, 30]);
    const x = (rate * secs) / 60;
    const answer = 1 - Math.exp(-x);
    return {
      prompt: L(T`<p>Orders kommen mit der Rate \(\lambda = ${rate}\) pro <strong>Minute</strong>. Die Chance, dass die erste Order innerhalb der Zeit t kommt, ist \(\int_0^t \lambda e^{-\lambda s}\,ds = 1 - e^{-\lambda t}\). Wie groß ist sie für \(t = ${secs}\) <strong>Sekunden</strong>?</p>`,
        T`<p>Orders arrive at rate \(\lambda = ${rate}\) per <strong>minute</strong>. The chance that the first order arrives within time t is \(\int_0^t \lambda e^{-\lambda s}\,ds = 1 - e^{-\lambda t}\). What is it for \(t = ${secs}\) <strong>seconds</strong>?</p>`),
      answer,
      hints: [L(T`Rechne t in Minuten um: \(${secs}\) s \(= \tfrac{${secs}}{60}\) min.`, T`Convert t to minutes: \(${secs}\) s \(= \tfrac{${secs}}{60}\) min.`)],
      solution: T`\(\lambda t = ${rate} \cdot \tfrac{${secs}}{60} ${eqSign(x, 4)} ${tex(x, 4)}\), \(1 - e^{-${tex(x, 4)}} \approx ${tex(answer, 4)}\).`,
      mistakes: keep(answer, [
        { value: 1 - Math.exp(-rate * secs), message: L('Einheiten: λ ist pro Minute, also muss t auch in Minuten stehen.', 'Units: λ is per minute, so t must be in minutes too.') },
        { value: Math.exp(-x), message: L('Das ist die Chance, dass keine Order kommt.', 'That is the chance that no order arrives.') }
      ])
    };
  }

  function densityConstant(rng) {
    const [n, b] = rng.pick([[1, 2], [1, 3], [1, 4], [2, 1], [2, 2], [2, 3], [3, 1], [3, 2]]);
    const k = n + 1;
    const pw = Math.pow(b, k);
    const area = pw / k;
    const c = 1 / area;
    const cFrac = fracTex(k, pw);
    const cValue = Number.isInteger(c) ? '' : ' ' + eqSign(c, 4) + ' ' + tex(c, 4);
    return {
      prompt: L(T`<p>Bestimme c so, dass \(f(x) = c \cdot ${mono(1, n)}\) zwischen 0 und ${b} (und 0 sonst) eine Dichte ist.</p>`,
        T`<p>Find c so that \(f(x) = c \cdot ${mono(1, n)}\) between 0 and ${b} (and 0 elsewhere) is a density.</p>`),
      answer: c,
      percentHint: false,
      hints: [L(T`Berechne zuerst \(\int_0^{${b}} ${mono(1, n)}\,dx\). Mit dem Faktor c muss die Fläche 1 werden.`, T`First compute \(\int_0^{${b}} ${mono(1, n)}\,dx\). With the factor c the area must become 1.`)],
      solution: L(T`\(\int_0^{${b}} ${mono(1, n)}\,dx = ${fracTex(pw, k)}\), also \(c = ${cFrac}${cValue}\).`,
        T`\(\int_0^{${b}} ${mono(1, n)}\,dx = ${fracTex(pw, k)}\), so \(c = ${cFrac}${cValue}\).`),
      mistakes: keep(c, [
        { value: area, message: L('Das ist die Fläche unter der Kurve. c ist ihr Kehrwert.', 'That is the area under the curve. c is its reciprocal.') },
        { value: 1 / pw, message: L('Beim Integrieren fehlt das Teilen durch den neuen Exponenten.', 'When integrating, the division by the new exponent is missing.') },
        { value: 1 / b, message: L('So wäre es bei einer flachen Dichte. Hier brauchst du die Fläche unter der Kurve.', 'That would be right for a flat density. Here you need the area under the curve.') }
      ])
    };
  }

  const RIEMANN_FUNCS = [
    { tex: 'x^2', f: (x) => x * x, F: (x) => Math.pow(x, 3) / 3 },
    { tex: 'x^2 + 1', f: (x) => x * x + 1, F: (x) => Math.pow(x, 3) / 3 + x },
    { tex: '2x', f: (x) => 2 * x, F: (x) => x * x },
    { tex: 'x^3', f: (x) => Math.pow(x, 3), F: (x) => Math.pow(x, 4) / 4 }
  ];

  function riemannTask(rng) {
    const fn = rng.pick(RIEMANN_FUNCS);
    const b = rng.pick([2, 4]);
    const side = rng.pick(['right', 'left']);
    const w = b / 4;
    const xs = [0, 1, 2, 3].map((i) => (side === 'right' ? i + 1 : i) * w);
    const heights = xs.map(fn.f);
    const sumH = heights.reduce((s, v) => s + v, 0);
    const answer = w * sumH;
    const other = riemannSum(fn.f, 0, b, 4, side === 'right' ? 'left' : 'right');
    const edge = side === 'right' ? L('rechten', 'right') : L('linken', 'left');
    return {
      prompt: L(T`<p>Teile die Strecke von 0 bis ${b} in 4 gleich breite Streifen. Über jedem steht ein Rechteck, so hoch wie \(f(x) = ${fn.tex}\) am <strong>${edge}</strong> Rand des Streifens. Wie groß ist die Summe der Rechteckflächen?</p>`,
        T`<p>Split the stretch from 0 to ${b} into 4 strips of equal width. Over each stands a rectangle as high as \(f(x) = ${fn.tex}\) at the <strong>${edge}</strong> edge of the strip. What is the sum of the rectangle areas?</p>`),
      answer,
      percentHint: false,
      hints: [L(T`Breite \(${tex(w)}\); Höhen an den Stellen \(${xs.map((x) => tex(x)).join(';\\ ')}\).`, T`Width \(${tex(w)}\); heights at the points \(${xs.map((x) => tex(x)).join(',\\ ')}\).`)],
      solution: T`\(${tex(w)} \cdot (${heights.map((v) => tex(v, 4)).join(' + ')}) = ${tex(w)} \cdot ${tex(sumH, 4)} = ${tex(answer, 4)}\).`,
      mistakes: keep(answer, [
        { value: sumH, message: L('Du hast die Höhen addiert, aber nicht mit der Breite multipliziert.', 'You added the heights but did not multiply by the width.') },
        { value: fn.F(b) - fn.F(0), message: L('Das ist die exakte Fläche unter der Kurve. Gefragt ist die Summe der vier Rechtecke.', 'That is the exact area under the curve. The question asks for the sum of the four rectangles.') },
        { value: other, message: L('Achte darauf, an welchem Rand die Höhe gemessen wird.', 'Watch which edge the height is measured at.') }
      ])
    };
  }

  const TAIL_CASES = [];
  [0.5, 1, 2].forEach((lam) => [0.5, 1, 2, 3].forEach((t) => { if (lam * t >= 0.5 && lam * t <= 3) TAIL_CASES.push([lam, t]); }));

  function improperExp(rng) {
    if (rng.bernoulli(0.5)) {
      const k = rng.pick([0.25, 0.5, 2, 3, 4, 5]);
      const answer = 1 / k;
      const kt = tex(k);
      return {
        prompt: L(T`<p>Berechne \(\int_0^\infty e^{-${kt}t}\,dt\).</p>`, T`<p>Compute \(\int_0^\infty e^{-${kt}t}\,dt\).</p>`),
        answer,
        percentHint: false,
        hints: [L(T`Eine Stammfunktion ist \(-\tfrac{1}{${kt}}e^{-${kt}t}\), und \(e^{-${kt}T} \to 0\).`, T`An antiderivative is \(-\tfrac{1}{${kt}}e^{-${kt}t}\), and \(e^{-${kt}T} \to 0\).`)],
        solution: T`\(\lim_{T \to \infty} \tfrac{1}{${kt}}\left(1 - e^{-${kt}T}\right) = \tfrac{1}{${kt}} = ${tex(answer, 4)}\).`,
        mistakes: keep(answer, [
          { value: 1, message: L('1 wäre richtig mit demselben Faktor vor der e-Funktion. Hier fehlt er.', 'That would be right with the same factor in front of the exponential. Here it is missing.') },
          { value: k, message: L('Du hast mit dem Faktor multipliziert, statt durch ihn zu teilen.', 'You multiplied by the factor instead of dividing by it.') }
        ])
      };
    }
    const [lam, t0] = rng.pick(TAIL_CASES);
    const answer = Math.exp(-lam * t0);
    const l = lam === 1 ? '' : tex(lam);
    const integrand = (lam === 1 ? '' : l + '\\,') + 'e^{-' + l + 't}';
    return {
      prompt: L(T`<p>Berechne \(\int_{${tex(t0)}}^\infty ${integrand}\,dt\).</p>`, T`<p>Compute \(\int_{${tex(t0)}}^\infty ${integrand}\,dt\).</p>`),
      answer,
      hints: [L(T`Eine Stammfunktion ist \(-e^{-${l}t}\), und \(e^{-${l}T} \to 0\).`, T`An antiderivative is \(-e^{-${l}t}\), and \(e^{-${l}T} \to 0\).`)],
      solution: L(T`\(\lim_{T \to \infty} \big[-e^{-${l}t}\big]_{${tex(t0)}}^T = e^{-${tex(lam * t0)}} \approx ${tex(answer, 4)}\) – die Chance, dass bis \(t = ${tex(t0)}\) keine Ankunft kommt.`,
        T`\(\lim_{T \to \infty} \big[-e^{-${l}t}\big]_{${tex(t0)}}^T = e^{-${tex(lam * t0)}} \approx ${tex(answer, 4)}\) – the chance that no arrival comes before \(t = ${tex(t0)}\).`),
      mistakes: keep(answer, [
        { value: 1 - answer, message: L('Das ist die Fläche von 0 bis zur unteren Grenze. Gesucht ist die Fläche danach.', 'That is the area from 0 up to the lower bound. The area after it is wanted.') },
        { value: 1, message: L('1 ist die Fläche ab 0.', '1 is the area from 0.') }
      ])
    };
  }

  // Difficulty 3

  function densityProb(rng) {
    const n = rng.int(1, 2);
    const b = rng.int(2, 4);
    const a = rng.int(1, b - 1);
    const above = rng.bernoulli(0.5);
    const k = n + 1;
    const pw = Math.pow(b, k);
    const pa = Math.pow(a, k);
    const below = pa / pw;
    const answer = above ? 1 - below : below;
    const rel = above ? '\\ge' : '\\le';
    return {
      prompt: L(T`<p>Eine Zufallszahl \(X\) hat die Dichte \(f(x) = c \cdot ${mono(1, n)}\) zwischen 0 und ${b} (und 0 sonst). Bestimme zuerst c und dann \(P(X ${rel} ${a})\).</p>`,
        T`<p>A random number \(X\) has the density \(f(x) = c \cdot ${mono(1, n)}\) between 0 and ${b} (and 0 elsewhere). First find c, then \(P(X ${rel} ${a})\).</p>`),
      answer,
      hints: [
        L(T`\(\int_0^{${b}} ${mono(1, n)}\,dx = ${fracTex(pw, k)}\), also \(c = ${fracTex(k, pw)}\).`, T`\(\int_0^{${b}} ${mono(1, n)}\,dx = ${fracTex(pw, k)}\), so \(c = ${fracTex(k, pw)}\).`),
        T`\(P(X \le ${a}) = c \cdot \tfrac{${a}^{${k}}}{${k}}\).`
      ],
      solution: L(T`\(c = ${fracTex(k, pw)}\) und \(P(X \le ${a}) = ${fracTex(k, pw)} \cdot ${fracTex(pa, k)} = ${fracTex(pa, pw)} ${eqSign(below, 4)} ${tex(below, 4)}\)`,
        T`\(c = ${fracTex(k, pw)}\) and \(P(X \le ${a}) = ${fracTex(k, pw)} \cdot ${fracTex(pa, k)} = ${fracTex(pa, pw)} ${eqSign(below, 4)} ${tex(below, 4)}\)`) +
        (above ? L(T`, also \(P(X \ge ${a}) = 1 - ${tex(below, 4)} ${eqSign(answer, 4)} ${tex(answer, 4)}\).`, T`, so \(P(X \ge ${a}) = 1 - ${tex(below, 4)} ${eqSign(answer, 4)} ${tex(answer, 4)}\).`) : '.'),
      mistakes: keep(answer, [
        { value: above ? 1 - a / b : a / b, message: L('So wäre es bei einer flachen Dichte. Diese Dichte steigt – berechne die Fläche.', 'That would hold for a flat density. This density rises – compute the area.') },
        { value: 1 - answer, message: L('Das ist die Wahrscheinlichkeit für die andere Seite von ' + a + '.', 'That is the probability for the other side of ' + a + '.') },
        { value: pa / k, message: L('Du hast den Faktor c vergessen.', 'You forgot the factor c.') }
      ])
    };
  }

  function waitBackwards(rng) {
    const p = rng.pick([0.5, 0.75, 0.9, 0.95]);
    const q = 1 - p;
    if (rng.bernoulli(0.5)) {
      const lam = rng.pick([0.5, 1, 2, 4]);
      const t = -Math.log(q) / lam;
      return {
        prompt: L(T`<p>Orders kommen mit der Rate \(\lambda = ${tex(lam)}\) pro Sekunde. Die Chance, dass die erste Order innerhalb von t Sekunden kommt, ist \(1 - e^{-\lambda t}\). Nach wie vielen Sekunden liegt diese Chance bei ${pct(p, 0)}?</p>`,
          T`<p>Orders arrive at rate \(\lambda = ${tex(lam)}\) per second. The chance that the first order arrives within t seconds is \(1 - e^{-\lambda t}\). After how many seconds does this chance reach ${pct(p, 0)}?</p>`),
        answer: t,
        unit: 's',
        percentHint: false,
        hints: [
          L(T`Löse \(1 - e^{-${mono(lam, 1, 't')}} = ${tex(p)}\): zuerst \(e^{-${mono(lam, 1, 't')}} = ${tex(q)}\).`, T`Solve \(1 - e^{-${mono(lam, 1, 't')}} = ${tex(p)}\): first \(e^{-${mono(lam, 1, 't')}} = ${tex(q)}\).`),
          L(T`Logarithmieren: \(t = -\tfrac{\ln ${tex(q)}}{${tex(lam)}}\).`, T`Take logarithms: \(t = -\tfrac{\ln ${tex(q)}}{${tex(lam)}}\).`)
        ],
        solution: T`\(e^{-${mono(lam, 1, 't')}} = ${tex(q)} \;\Rightarrow\; t = -\tfrac{\ln ${tex(q)}}{${tex(lam)}} \approx ${tex(t, 4)}\) s.`,
        mistakes: keep(t, [
          { value: -Math.log(p) / lam, message: L(T`Achtung: \(e^{-\lambda t}\) ist die Chance für <em>keine</em> Order, also \(1 - p\), nicht p.`, T`Careful: \(e^{-\lambda t}\) is the chance of <em>no</em> order, so \(1 - p\), not p.`) },
          { value: p / lam, message: L('Die Chance wächst nicht linear – du brauchst den Logarithmus.', 'The chance does not grow linearly – you need the logarithm.') }
        ])
      };
    }
    const t = rng.pick([2, 5, 10]);
    const lam = -Math.log(q) / t;
    return {
      prompt: L(T`<p>In ${pct(p, 0)} der Fälle kommt die erste Order innerhalb von ${t} Sekunden. Es gilt also \(1 - e^{-\lambda \cdot ${t}} = ${tex(p)}\). Wie groß ist die Rate \(\lambda\) (pro Sekunde)?</p>`,
        T`<p>In ${pct(p, 0)} of cases the first order arrives within ${t} seconds. So \(1 - e^{-\lambda \cdot ${t}} = ${tex(p)}\). What is the rate \(\lambda\) (per second)?</p>`),
      answer: lam,
      percentHint: false,
      hints: [
        L(T`Zuerst \(e^{-${t}\lambda} = ${tex(q)}\).`, T`First \(e^{-${t}\lambda} = ${tex(q)}\).`),
        L(T`Logarithmieren: \(\lambda = -\tfrac{\ln ${tex(q)}}{${t}}\).`, T`Take logarithms: \(\lambda = -\tfrac{\ln ${tex(q)}}{${t}}\).`)
      ],
      solution: T`\(e^{-${t}\lambda} = ${tex(q)} \;\Rightarrow\; \lambda = -\tfrac{\ln ${tex(q)}}{${t}} \approx ${tex(lam, 4)}\).`,
      mistakes: keep(lam, [
        { value: -Math.log(p) / t, message: L(T`Achtung: \(e^{-\lambda t}\) ist die Chance für <em>keine</em> Order, also \(1 - p\), nicht p.`, T`Careful: \(e^{-\lambda t}\) is the chance of <em>no</em> order, so \(1 - p\), not p.`) },
        { value: p / t, message: L('Die Chance wächst nicht linear – du brauchst den Logarithmus.', 'The chance does not grow linearly – you need the logarithm.') }
      ])
    };
  }

  const FILL_CASES = [];
  [5, 10, 20, 30].forEach((m) => [5, 10, 15, 30, 60].forEach((t) => { if (t / m >= 0.25 && t / m <= 3) FILL_CASES.push([m, t]); }));

  function fillMean(rng) {
    const [m, t] = rng.pick(FILL_CASES);
    const answer = 1 - Math.exp(-t / m);
    return {
      prompt: L(T`<p>Die Wartezeit auf den nächsten Fill deiner Quote hat die Exponentialdichte \(\lambda e^{-\lambda t}\); im Mittel wartest du ${m} Sekunden. Wie wahrscheinlich ist mindestens ein Fill in den nächsten ${t} Sekunden?</p>`,
        T`<p>The waiting time for the next fill on your quote has the exponential density \(\lambda e^{-\lambda t}\); on average you wait ${m} seconds. How likely is at least one fill in the next ${t} seconds?</p>`),
      answer,
      hints: [
        L(T`Mittlere Wartezeit \(\tfrac1\lambda = ${m}\) s, also \(\lambda = \tfrac{1}{${m}}\) pro Sekunde.`, T`Average waiting time \(\tfrac1\lambda = ${m}\) s, so \(\lambda = \tfrac{1}{${m}}\) per second.`),
        L(T`Die Chance ist die Fläche \(\int_0^{${t}} \lambda e^{-\lambda s}\,ds = 1 - e^{-${t}\lambda}\).`, T`The chance is the area \(\int_0^{${t}} \lambda e^{-\lambda s}\,ds = 1 - e^{-${t}\lambda}\).`)
      ],
      solution: T`\(\lambda = \tfrac{1}{${m}}\), \(1 - e^{-${t}/${m}} \approx ${tex(answer, 4)}\).`,
      mistakes: keep(answer, [
        { value: t / m, message: L('Die Chance wächst nicht linear mit der Zeit – nimm die Fläche 1 − e^(−λt).', 'The chance does not grow linearly with time – use the area 1 − e^(−λt).') },
        { value: Math.exp(-t / m), message: L('Das ist die Chance, dass kein Fill kommt.', 'That is the chance that no fill arrives.') },
        { value: 1 - Math.exp(-t * m), message: L(T`Die Rate ist der Kehrwert der mittleren Wartezeit: \(\lambda = \tfrac{1}{${m}}\), nicht ${m}.`, T`The rate is the reciprocal of the average waiting time: \(\lambda = \tfrac{1}{${m}}\), not ${m}.`) }
      ])
    };
  }

  function rateAccumulate(rng) {
    const a = rng.int(1, 5);
    const s = rng.pick([0.5, 1, 2]);
    const t1 = rng.int(1, 3);
    const t2 = t1 + rng.int(2, 4);
    const F = (t) => a * t + (s * t * t) / 2;
    const rate = (t) => a + s * t;
    const answer = F(t2) - F(t1);
    const rateTex = a + ' + ' + mono(s, 1, 't');
    const antiTex = mono(a, 1, 't') + ' + ' + mono(s / 2, 2, 't');
    return {
      prompt: L(T`<p>Im Lauf des Vormittags steigt der Orderfluss: Die Rate ist \(\lambda(t) = ${rateTex}\) Orders pro Minute (t in Minuten). Wie viele Orders sind zwischen \(t = ${t1}\) und \(t = ${t2}\) zu erwarten?</p>`,
        T`<p>Over the morning order flow picks up: the rate is \(\lambda(t) = ${rateTex}\) orders per minute (t in minutes). How many orders are expected between \(t = ${t1}\) and \(t = ${t2}\)?</p>`),
      answer,
      percentHint: false,
      hints: [
        L('Erwartete Anzahl = Fläche unter der Rate.', 'Expected count = area under the rate.'),
        L(T`Stammfunktion: \(F(t) = ${antiTex}\).`, T`Antiderivative: \(F(t) = ${antiTex}\).`)
      ],
      solution: T`\(F(t) = ${antiTex}\), \(F(${t2}) - F(${t1}) = ${tex(F(t2), 4)} - ${tex(F(t1), 4)} = ${tex(answer, 4)}\)` + L(' Orders.', ' orders.'),
      mistakes: keep(answer, [
        { value: rate(t2) * (t2 - t1), message: L('Die Rate vom Ende gilt nicht die ganze Zeit – sie steigt erst dorthin.', 'The rate at the end does not hold the whole time – it only rises to it.') },
        { value: rate(t1) * (t2 - t1), message: L('Die Rate vom Anfang gilt nicht die ganze Zeit – sie steigt.', 'The rate at the start does not hold the whole time – it rises.') },
        { value: F(t2), message: L('Das ist die Fläche ab t = 0. Ziehe F(' + t1 + ') ab.', 'That is the area from t = 0. Subtract F(' + t1 + ').') }
      ])
    };
  }

  SL.registerPractice(AREA, 5, [
    { difficulty: 1, gen: areaShapes },
    { difficulty: 1, gen: powerIntegral },
    { difficulty: 1, gen: antiderivativeChoice },
    { difficulty: 1, gen: uniformProb },
    { difficulty: 2, gen: ftcPoly },
    { difficulty: 2, gen: expInterval },
    { difficulty: 2, gen: densityConstant },
    { difficulty: 2, gen: riemannTask },
    { difficulty: 2, gen: improperExp },
    { difficulty: 3, gen: densityProb },
    { difficulty: 3, gen: waitBackwards },
    { difficulty: 3, gen: fillMean },
    { difficulty: 3, gen: rateAccumulate }
  ]);

  // ---------- Market-making link ----------

  // Direct: a busy phase, then a quiet one – the expected count is the area of two rectangles.
  function mmTwoRates(rng) {
    const r1 = rng.pick([6, 8, 10]);
    const a = rng.pick([5, 10, 15]);
    const r2 = rng.pick([1, 2, 3]);
    const b = rng.pick([10, 20, 30]);
    const answer = r1 * a + r2 * b;
    return {
      prompt: L(T`<p>Nach der Eröffnung ist es lebhaft, danach ruhiger: Im vereinfachten Modell kommen ${a} Minuten lang im Mittel ${r1} Marktorders pro Minute, dann ${b} Minuten lang ${r2} pro Minute. Wie viele Orders erwartest du in diesen ${a + b} Minuten insgesamt?</p>`,
        T`<p>After the open it is busy, then quieter: in a simplified model, on average ${r1} market orders per minute arrive for ${a} minutes, then ${r2} per minute for ${b} minutes. How many orders do you expect in these ${a + b} minutes in total?</p>`),
      answer,
      tol: { abs: 0.01, rel: 0 },
      percentHint: false,
      hints: [L('Erwartete Anzahl = Fläche unter der Rate. Hier sind es zwei Rechtecke.', 'Expected count = area under the rate. Here it is two rectangles.')],
      solution: L(T`\(${r1} \cdot ${a} + ${r2} \cdot ${b} = ${r1 * a} + ${r2 * b} = ${answer}\) Orders: Rate mal Zeit für jede Phase, dann addieren.`,
        T`\(${r1} \cdot ${a} + ${r2} \cdot ${b} = ${r1 * a} + ${r2 * b} = ${answer}\) orders: rate times time for each phase, then add.`),
      mistakes: keep(answer, [
        { value: ((r1 + r2) / 2) * (a + b), message: L('Der Mittelwert der Raten passt nur, wenn beide Phasen gleich lang sind. Rechne jedes Rechteck einzeln.', 'The average of the rates only works if both phases are equally long. Work out each rectangle separately.') },
        { value: r1 * (a + b), message: L('Die hohe Rate gilt nur in der ersten Phase.', 'The high rate only holds in the first phase.') },
        { value: r1 + r2, message: L('Das sind nur die Raten. Multipliziere jede mit ihrer Dauer.', 'Those are only the rates. Multiply each by its duration.') }
      ])
    };
  }

  // The first order arrives between two times: the area under the exponential density.
  function mmFirstOrderWindow(rng) {
    const lam = rng.pick([0.2, 0.25, 0.5, 1]);
    const a = rng.pick([1, 2]);
    const b = a + rng.pick([1, 2, 3]);
    const answer = Math.exp(-lam * a) - Math.exp(-lam * b);
    const lt = tex(lam);
    const lTex = lam === 1 ? '' : lt;
    const dens = lam === 1 ? 'e^{-s}' : lt + T`\,e^{-${lt}s}`;
    return {
      prompt: L(T`<p>Du stellst eine neue Quote ins Buch. Im Modell hat die Wartezeit auf die erste Order die Dichte \(${dens}\) (\(s\) in Sekunden). Wie wahrscheinlich kommt die erste Order zwischen Sekunde ${a} und Sekunde ${b}?</p>`,
        T`<p>You place a new quote in the book. In the model, the waiting time for the first order has the density \(${dens}\) (\(s\) in seconds). How likely does the first order arrive between second ${a} and second ${b}?</p>`),
      answer,
      hints: [
        L(T`Wahrscheinlichkeit = Fläche unter der Dichte: \(\int_{${a}}^{${b}} ${dens}\,ds\).`, T`Probability = area under the density: \(\int_{${a}}^{${b}} ${dens}\,ds\).`),
        L(T`Eine Stammfunktion ist \(-e^{-${lTex}s}\).`, T`An antiderivative is \(-e^{-${lTex}s}\).`)
      ],
      solution: T`\(\big[-e^{-${lTex}s}\big]_{${a}}^{${b}} = e^{-${tex(lam * a)}} - e^{-${tex(lam * b)}} \approx ${tex(Math.exp(-lam * a), 4)} - ${tex(Math.exp(-lam * b), 4)} \approx ${tex(answer, 3)}\).`,
      mistakes: keep(answer, [
        { value: 1 - Math.exp(-lam * b), message: L(T`Das ist die Fläche ab \(s = 0\): ` + (a === 1 ? 'Die erste Sekunde gehört' : `Die ersten ${a} Sekunden gehören`) + ' nicht dazu.', T`That is the area from \(s = 0\): ` + (a === 1 ? 'the first second does' : `the first ${a} seconds do`) + ' not belong to it.') },
        { value: 1 - Math.exp(-lam * (b - a)), message: L('Die Fläche hängt nicht nur von der Länge des Fensters ab, sondern auch davon, wo es liegt: Die Dichte fällt.', 'The area depends not only on the length of the window but also on where it lies: the density falls.') },
        { value: Math.exp(-lam * b) - Math.exp(-lam * a), message: L(T`Obere Grenze minus untere Grenze: \(F(${b}) - F(${a})\) mit \(F(s) = -e^{-${lTex}s}\).`, T`Upper bound minus lower bound: \(F(${b}) - F(${a})\) with \(F(s) = -e^{-${lTex}s}\).`) }
      ])
    };
  }

  // Decision: how long to quote after the open to expect N orders, with λ(t) = c t.
  function mmHowLong(rng) {
    const c = rng.pick([1, 2, 4]);
    const T0 = c === 1 ? rng.pick([2, 4, 6]) : rng.pick([2, 3, 4, 5, 6]);
    const N = (c * T0 * T0) / 2;
    const answer = T0;
    const rateTex = c === 1 ? 't' : c + 't';
    const antiTex = c === 1 ? T`\tfrac12\,T^2` : c === 2 ? 'T^2' : (c / 2) + 'T^2';
    const steps = (c === 2 ? '' : T`${antiTex} = ${N} \;\Rightarrow\; `) + T`T^2 = ${T0 * T0}`;
    return {
      prompt: L(T`<p>Am Morgen nimmt der Orderflow zu: Im vereinfachten Modell ist die Rate \(\lambda(t) = ${rateTex}\) Orders pro Minute, \(t\) in Minuten ab Handelsbeginn. Du willst ab \(t = 0\) so lange quotieren, bis du im Mittel ${N} Orders erwartest. Wie viele Minuten \(T\) brauchst du?</p>`,
        T`<p>In the morning order flow picks up: in a simplified model the rate is \(\lambda(t) = ${rateTex}\) orders per minute, \(t\) in minutes from the start of trading. You want to quote from \(t = 0\) until you expect ${N} orders on average. How many minutes \(T\) do you need?</p>`),
      answer,
      unit: L('Minuten', 'minutes'),
      percentHint: false,
      hints: [
        L(T`Erwartete Anzahl bis \(T\): \(\int_0^T ${rateTex}\,dt = ${antiTex}\).`, T`Expected count up to \(T\): \(\int_0^T ${rateTex}\,dt = ${antiTex}\).`),
        L(T`Setze \(${antiTex} = ${N}\) und löse nach \(T\) auf.`, T`Set \(${antiTex} = ${N}\) and solve for \(T\).`)
      ],
      solution: L(T`\(${steps} \;\Rightarrow\; T = ${T0}\) Minuten. Weil die Rate steigt, kommt die zweite Hälfte der Orders schneller als die erste.`,
        T`\(${steps} \;\Rightarrow\; T = ${T0}\) minutes. Because the rate rises, the second half of the orders comes faster than the first.`),
      mistakes: keep(answer, [
        { value: N / c, message: L(T`Die Rate ist nicht konstant \(${c}\) – sie steigt mit \(t\). Integriere sie.`, T`The rate is not a constant \(${c}\) – it rises with \(t\). Integrate it.`) },
        { value: Math.sqrt(N / c), message: L(T`Die Stammfunktion von \(t\) ist \(\tfrac{t^2}{2}\) – der Faktor \(\tfrac12\) fehlt.`, T`The antiderivative of \(t\) is \(\tfrac{t^2}{2}\) – the factor \(\tfrac12\) is missing.`) },
        { value: T0 * T0, message: L(T`Das ist \(T^2\). Ziehe noch die Wurzel.`, T`That is \(T^2\). Take the square root as well.`) }
      ])
    };
  }

  SL.registerBridge(AREA, 5, {
    title: L('Wie viele Orders bringt der Morgen?', 'How many orders will the morning bring?'),
    summary: L('Ändert sich die Orderrate über den Tag, ist die erwartete Zahl der Orders die Fläche unter der Ratenkurve – und auch Wahrscheinlichkeiten sind Flächen.',
      'When the order rate changes during the day, the expected number of orders is the area under the rate curve – and probabilities are areas too.'),
    situation: L(T`<p>Der Orderflow ist über den Tag ungleichmäßig, und deine Planung hängt davon ab, wie viele Orders kommen. Am Morgen steigt die Rate im vereinfachten Modell wie \(\lambda(t) = 2t\) Orders pro Minute (\(t\) in Minuten). Mit wie vielen Orders rechnest du zwischen Minute 1 und Minute 4?</p>`,
      T`<p>Order flow is uneven over the day, and your planning depends on how many orders arrive. In the morning, in a simplified model, the rate rises like \(\lambda(t) = 2t\) orders per minute (\(t\) in minutes). How many orders should you expect between minute 1 and minute 4?</p>`),
    contributes: L(T`<p>Rate mal Zeit ergibt eine Anzahl – bei wechselnder Rate die Fläche unter ihrer Kurve: \[\int_1^4 2t\,dt = \big[t^2\big]_1^4 = 16 - 1 = 15 \text{ Orders}.\] Dieselbe Idee macht aus Dichten Wahrscheinlichkeiten: Die Fläche unter \(\lambda e^{-\lambda s}\) bis \(t\) ist die Chance \(1 - e^{-\lambda t}\), dass die erste Order schon da ist.</p>`,
      T`<p>Rate times time gives a count – for a changing rate, the area under its curve: \[\int_1^4 2t\,dt = \big[t^2\big]_1^4 = 16 - 1 = 15 \text{ orders}.\] The same idea turns densities into probabilities: the area under \(\lambda e^{-\lambda s}\) up to \(t\) is the chance \(1 - e^{-\lambda t}\) that the first order has already arrived.</p>`),
    later: L(T`<p>Wahrscheinlichkeit 6 baut darauf auf: Stetige Verteilungen wie die exponentielle Wartezeit sind Flächen unter Dichten. Prozesse 3 prüft, ob der Orderflow wirklich eine feste Rate hat oder ein Tagesmuster. Das Avellaneda–Stoikov-Modell in Prozesse 8 nimmt eine feste Rate an – eine Vereinfachung, die du im Blick behalten solltest.</p>`,
      T`<p>Probability 6 builds on this: continuous distributions such as the exponential waiting time are areas under densities. Processes 3 checks whether order flow really has a fixed rate or a pattern over the day. The Avellaneda–Stoikov model in Processes 8 assumes a fixed rate – a simplification worth keeping in mind.</p>`),
    tasks: [mmTwoRates, mmFirstOrderWindow, mmHowLong]
  });
})(window.SL = window.SL || {});
