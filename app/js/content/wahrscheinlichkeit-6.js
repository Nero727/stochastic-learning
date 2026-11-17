/* Wahrscheinlichkeit, Level 6: Stetige Verteilungen. Six card lessons and the level's practice tasks. */
(function (SL) {
  'use strict';

  const T = String.raw;
  const L = SL.L;
  const { h, clear } = SL.ui;
  const { tex, num, pct } = SL.fmt;
  const AREA = 'wahrscheinlichkeit';
  const NS = 'http://www.w3.org/2000/svg';

  // ---------- Small helpers ----------

  // "=" if tex(x, d) shows x exactly, "\approx" otherwise.
  const eqSign = (x, d) => (Math.abs(x - Number(x.toFixed(d))) < 1e-9 ? '=' : '\\approx');
  // Typical mistakes that differ clearly from the answer (relative gap `gap`, default 2 %).
  const keep = (answer, list, gap) => list.filter((m) => Number.isFinite(m.value) && Math.abs(m.value - answer) > (gap || 0.02) * Math.abs(answer) + 1e-9);
  // A small table for a card's `given` box; the first cell of each row is the row label.
  const givenTable = (head, rows) => '<div class="table-scroll"><table class="stat-table"><thead><tr>'
    + head.map((c) => '<th>' + c + '</th>').join('') + '</tr></thead><tbody>'
    + rows.map((r) => '<tr><th>' + r[0] + '</th>' + r.slice(1).map((c) => '<td>' + c + '</td>').join('') + '</tr>').join('')
    + '</tbody></table></div>';

  // Standard normal distribution function at a few points, given to learners instead of a table.
  const PHI = { 0.5: 0.6915, 1: 0.8413, 1.5: 0.9332, 2: 0.9772 };
  const RULE = [0.68, 0.95, 0.997];

  const normalPdf = (x, mu, s) => Math.exp(-0.5 * ((x - mu) / s) * ((x - mu) / s)) / (s * Math.sqrt(2 * Math.PI));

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

  function chartBox(el) {
    const box = h('div', { class: 'chart-wrap' });
    el.appendChild(box);
    return box;
  }

  /*
   * A density (or distribution function) in a fresh box. o: { f, x, y, domain, height, xLabel, yLabel, xTicks, yTicks,
   *   yAxis, xFormat, shade: [a, b], shades: [[a, b, cls]], shadeCls, lineCls, rules: [{ x | y, cls, label }] }
   */
  function densityChart(el, o) {
    const chart = SL.Chart(chartBox(el), {
      x: o.x, y: o.y, height: o.height || 180, xLabel: o.xLabel, yLabel: o.yLabel,
      xTicks: o.xTicks, yTicks: o.yTicks, yAxis: o.yAxis, xFormat: o.xFormat
    });
    const dom = o.domain || o.x;
    const shades = o.shades || (o.shade ? [o.shade] : []);
    shades.forEach((s) => shadeUnder(chart, o.f, Math.max(s[0], dom[0]), Math.min(s[1], dom[1]), s[2] || o.shadeCls));
    chart.line(curve(o.f, dom[0], dom[1], 240), { cls: o.lineCls || 'c-theory' });
    (o.rules || []).forEach((r) => (r.x !== undefined ? chart.vline(r.x, r) : chart.hline(r.y, r)));
    return chart;
  }

  // Lets the learner drag along the x axis of the chart in `box` (redrawn charts keep working).
  function dragX(box, getChart, domain, onX) {
    let active = false;
    box.style.touchAction = 'pan-y';
    const valueAt = (e) => {
      const chart = getChart();
      if (!chart) return null;
      const rect = chart.svg.getBoundingClientRect();
      const viewWidth = parseFloat((chart.svg.getAttribute('viewBox') || '').split(' ')[2]);
      if (!rect.width || !viewWidth) return null;
      const vx = (e.clientX - rect.left) * (viewWidth / rect.width);
      const left = chart.px(domain[0]);
      const right = chart.px(domain[1]);
      const v = domain[0] + ((vx - left) / (right - left)) * (domain[1] - domain[0]);
      return Math.min(domain[1], Math.max(domain[0], v));
    };
    const move = (e) => {
      if (!active) return;
      const v = valueAt(e);
      if (v !== null) onX(v);
    };
    box.addEventListener('pointerdown', (e) => {
      active = true;
      try { box.setPointerCapture(e.pointerId); } catch (err) { /* capture is optional */ }
      move(e);
    });
    box.addEventListener('pointermove', move);
    box.addEventListener('pointerup', () => { active = false; });
    box.addEventListener('pointercancel', () => { active = false; });
  }

  // ---------- Lesson 1: densities instead of probabilities ----------

  // Time (s) until a limit order is completely filled: density t·e^(−t).
  const fillDensity = (t) => (t < 0 ? 0 : t * Math.exp(-t));
  const fillCdf = (t) => (t <= 0 ? 0 : 1 - (1 + t) * Math.exp(-t));
  const T_MAX = 8;
  const WIDTHS = [2, 1, 0.5, 0.25, 0.125, 0.0625];
  // The bin of width w that contains 1 s, and its theoretical share.
  const binStart = (w) => Math.floor(1 / w) * w;
  const binShare = (w) => fillCdf(binStart(w) + w) - fillCdf(binStart(w));
  const F1 = fillDensity(1);

  // The uniform waiting time of cards 1–4 and the binning simulation, restated for later cards.
  const TEN_MIN_GIVEN = L('Eine Order wird irgendwann in den nächsten 10 Minuten ausgeführt, jeder Zeitpunkt gleich wahrscheinlich.',
    'An order is filled at some point in the next 10 minutes, every moment equally likely.');
  const BINS_GIVEN = L('20 000 gemessene Zeiten bis zur vollständigen Ausführung einer Limit-Order, in Klassen der Breite w eingeteilt; die Breite wurde mehrmals halbiert, von 2 s über 1 s und 0,5 s bis 0,25 s.',
    '20,000 measured times until a limit order was completely filled, sorted into bins of width w; the width was halved several times, from 2 s via 1 s and 0.5 s to 0.25 s.');

  const MINUTES = L('Wartezeit (Minuten)', 'waiting time (minutes)');
  const slotChart = (w) => (el) => densityChart(el, {
    f: () => 0.1, domain: [0, 10], x: [0, 10.5], y: [0, 0.14], height: 150, xLabel: MINUTES,
    xTicks: [0, 2, 3, 4, 6, 8, 10], yTicks: [0, 0.05, 0.1], shade: [3, 3 + w]
  });

  // 20 000 simulated fill times; the learner halves the bins and switches between share and share ÷ width.
  function binsWidget(el, api) {
    const N = 20000;
    const data = [];
    for (let i = 0; i < N; i += 1) data.push(api.rng.gamma(2, 1));
    let level = 0;
    let mode = 'share';
    const seen = new Set([0]);
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('div', { class: 'sim-stats' });
    const tableBox = h('div', { class: 'table-scroll' });
    const halve = SL.ui.button(L('Klassen halbieren', 'Halve the bins'), () => {
      level = Math.min(WIDTHS.length - 1, level + 1);
      seen.add(level);
      draw();
    }, 'btn-primary');
    const reset = SL.ui.button(L('Zurück auf Breite 2', 'Back to width 2'), () => { level = 0; draw(); });
    const seg = SL.ui.segmented({
      label: L('Höhe der Balken', 'Height of the bars'),
      options: [{ value: 'share', label: L('Anteil', 'share') }, { value: 'density', label: L('Anteil ÷ Breite', 'share ÷ width') }],
      value: mode,
      onChange: (v) => { mode = v; draw(); }
    });
    el.append(h('div', { class: 'sim-buttons' }, halve, reset), seg.el, box,
      SL.ui.legend([
        { cls: 'c-alt', label: L('Klasse, in der 1 s liegt', 'bin that contains 1 s') },
        { cls: 'c-theory is-line', label: L('glatte Kurve (bei Anteil ÷ Breite)', 'smooth curve (with share ÷ width)') }
      ]),
      stats, tableBox);

    function shareAt(lv) {
      const w = WIDTHS[lv];
      const lo = binStart(w);
      let n = 0;
      for (let i = 0; i < N; i += 1) if (data[i] >= lo && data[i] < lo + w) n += 1;
      return n / N;
    }

    function draw() {
      const w = WIDTHS[level];
      const hist = SL.stats.histogram(data, 0, T_MAX, Math.round(T_MAX / w));
      const k = Math.floor(1 / w);
      const heights = hist.counts.map((c) => (mode === 'share' ? c / N : c / (N * w)));
      clear(box);
      const chart = SL.Chart(box, {
        x: [0, T_MAX], y: [0, mode === 'share' ? 0.65 : 0.5], height: 200,
        xLabel: L('Zeit bis zur vollständigen Ausführung (s)', 'time until completely filled (s)'),
        yFormat: mode === 'share' ? (v) => pct(v, 0) : undefined
      });
      chart.hist(hist.edges, heights.map((v, i) => (i === k ? 0 : v)), { cls: 'c-emp' });
      chart.hist([hist.edges[k], hist.edges[k + 1]], [heights[k]], { cls: 'c-alt' });
      if (mode === 'density') chart.line(curve(fillDensity, 0, T_MAX, 240), { cls: 'c-theory' });
      const share = hist.counts[k] / N;
      stats.textContent = L('Klassenbreite ' + num(w, 4) + ' s; Klasse mit 1 s: Anteil ' + pct(share, 1) + '; Anteil ÷ Breite ≈ ' + num(share / w, 3),
        'Bin width ' + num(w, 4) + ' s; bin with 1 s: share ' + pct(share, 1) + '; share ÷ width ≈ ' + num(share / w, 3));
      clear(tableBox);
      const rows = Array.from(seen).sort((a, b) => a - b).map((lv) => {
        const s = shareAt(lv);
        return [num(WIDTHS[lv], 4) + ' s', pct(s, 1), num(s / WIDTHS[lv], 3)];
      });
      tableBox.appendChild(SL.ui.statTable([L('Breite', 'Width'), L('Anteil der Klasse mit 1 s', 'Share of the bin with 1 s'), L('Anteil ÷ Breite', 'Share ÷ width')], rows));
      if (level >= 3) api.done();
    }
    draw();
  }

  // A step density: 0.2 on [0, 2], 0.15 on [2, 6]; the part between 1 and 4 is shaded.
  function stepDensityChart(el) {
    const chart = SL.Chart(chartBox(el), {
      x: [0, 6.5], y: [0, 0.25], height: 170, xLabel: MINUTES,
      xTicks: [0, 1, 2, 3, 4, 5, 6], yTicks: [0, 0.05, 0.1, 0.15, 0.2]
    });
    chart.hist([0, 1], [0.2], { cls: 'c-muted' });
    chart.hist([4, 6], [0.15], { cls: 'c-muted' });
    chart.hist([1, 2, 4], [0.2, 0.15], { cls: 'c-emp' });
  }

  SL.registerCardLesson({
    id: 'w6-dichte',
    area: AREA,
    level: 6,
    order: 1,
    title: L('Dichten statt Wahrscheinlichkeiten', 'Densities instead of probabilities'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L('<p>Eine Order wird irgendwann in den nächsten 10 Minuten ausgeführt, jeder Zeitpunkt gleich wahrscheinlich. Die Wartezeit wird <strong>beliebig genau</strong> gemessen. Wie wahrscheinlich ist es, dass sie <strong>genau</strong> 3 Minuten beträgt – also 3,000… mit unendlich vielen Nullen?</p>',
          '<p>An order is filled at some point in the next 10 minutes, every moment equally likely. The waiting time is measured <strong>as precisely as you like</strong>. How likely is it that it is <strong>exactly</strong> 3 minutes – that is, 3.000… with endlessly many zeros?</p>'),
        options: [
          { value: 'tenth', label: L('Etwa 1/10 – es gibt ja 10 Minuten', 'About 1/10 – there are 10 minutes, after all'), why: L('Ein naheliegender Gedanke. Aber 1/10 gehört zu einer ganzen Minute, nicht zu einem einzelnen Zeitpunkt.', 'A natural thought. But 1/10 belongs to a whole minute, not to a single moment.') },
          { value: 'small', label: L('Winzig, aber größer als 0', 'Tiny, but greater than 0'), why: L('Spannend – wir prüfen gleich, wie winzig.', 'Interesting – we’ll check shortly just how tiny.') },
          { value: 'zero', label: L('Genau 0', 'Exactly 0'), why: L('Ein mutiger Tipp. Die nächsten Karten begründen ihn.', 'A bold guess. The next cards will justify it.') }
        ],
        explain: L('<p>Wir messen erst grob und dann immer feiner.</p>', '<p>We’ll measure coarsely first, then ever more finely.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Erst grob: Wir runden auf ganze Minuten. Die Wartezeit fällt dann in eine von 10 gleich wahrscheinlichen Minuten: 0–1, 1–2, …, 9–10. Wie wahrscheinlich ist die Minute <strong>3–4</strong>?</p>',
          '<p>Coarse first: we round to whole minutes. The waiting time then falls into one of 10 equally likely minutes: 0–1, 1–2, …, 9–10. How likely is the minute <strong>3–4</strong>?</p>'),
        widget: slotChart(1),
        options: [
          { value: 'tenth', label: T`\(\tfrac{1}{10}\)` },
          { value: 'three', label: T`\(\tfrac{3}{10}\)`, why: L('Das wäre die Chance für eine Wartezeit unter 3 Minuten – drei Minuten zusammen.', 'That would be the chance of a wait below 3 minutes – three minutes together.') },
          { value: 'half', label: T`\(\tfrac12\)`, why: L('„In dieser Minute oder nicht“ sind keine zwei gleich wahrscheinlichen Fälle.', '“In this minute or not” are not two equally likely cases.') }
        ],
        answer: 'tenth',
        layout: 'grid',
        explain: L(T`<p>Zehn gleich wahrscheinliche Minuten: \(\tfrac{1}{10}\).</p>`, T`<p>Ten equally likely minutes: \(\tfrac{1}{10}\).</p>`)
      },
      {
        type: 'number',
        given: TEN_MIN_GIVEN,
        body: L('<p>Jetzt messen wir auf Zehntelminuten genau, in Stücken wie 3,0–3,1. Wie wahrscheinlich ist das Stück <strong>3,0–3,1</strong>?</p>',
          '<p>Now we measure to a tenth of a minute, in pieces such as 3.0–3.1. How likely is the piece <strong>3.0–3.1</strong>?</p>'),
        widget: slotChart(0.1),
        answer: 1 / 100,
        answerText: L('1/100 = 0,01', '1/100 = 0.01'),
        mistakes: [{ value: 0.1, message: L('Das ist die Wahrscheinlichkeit der ganzen Minute 3–4. Das Stück ist zehnmal kürzer.', 'That is the probability of the whole minute 3–4. The piece is ten times shorter.') }],
        scaffold: {
          body: L('<p>Wie viele solche Zehntelstücke passen zwischen 0 und 10?</p>', '<p>How many such tenth-of-a-minute pieces fit between 0 and 10?</p>'),
          options: [
            { value: 10, label: '10', why: L('10 Stücke gab es bei ganzen Minuten. Jede Minute hat aber 10 Zehntel.', 'There were 10 pieces for whole minutes. But each minute has 10 tenths.') },
            { value: 100, label: '100' },
            { value: 1000, label: '1000', why: L('1000 Stücke gäbe es bei Hundertstelminuten.', '1000 pieces would be for hundredths of a minute.') }
          ],
          answer: 100,
          explain: L('Zehn pro Minute, also 100 gleich wahrscheinliche Stücke.', 'Ten per minute, so 100 equally likely pieces.')
        },
        explain: L(T`<p>100 gleich wahrscheinliche Stücke: \(\tfrac{1}{100}\). Zehnmal genauer messen – zehnmal kleinere Wahrscheinlichkeit.</p>`,
          T`<p>100 equally likely pieces: \(\tfrac{1}{100}\). Measure ten times more precisely – get a ten times smaller probability.</p>`)
      },
      {
        type: 'choice',
        given: TEN_MIN_GIVEN + ' ' + L('Auf Zehntelminuten genau gibt es 100 gleich wahrscheinliche Stücke; das Stück 3,0–3,1 hat also die Wahrscheinlichkeit 1/100.',
          'To a tenth of a minute there are 100 equally likely pieces; so the piece 3.0–3.1 has probability 1/100.'),
        body: L('<p>Auf Tausendstel genau sind es 10 000 Stücke, auf Millionstel 10 000 000. Was passiert mit der Wahrscheinlichkeit des Stücks bei 3, wenn du immer genauer misst?</p>',
          '<p>To a thousandth there are 10,000 pieces, to a millionth 10,000,000. What happens to the probability of the piece at 3 as you measure ever more precisely?</p>'),
        options: [
          { value: 'zero', label: L('Sie wird beliebig klein – für den genauen Wert 3 bleibt 0', 'It gets arbitrarily small – the exact value 3 is left with 0') },
          { value: 'stays', label: L('Sie bleibt bei 1/100', 'It stays at 1/100'), why: L('Mit jeder weiteren Stelle zerfällt das Stück in 10 kürzere – die Wahrscheinlichkeit verteilt sich mit.', 'With every further digit the piece splits into 10 shorter ones – and the probability is split with it.') },
          { value: 'floor', label: L('Sie wird klein, bleibt aber über einer festen Grenze', 'It gets small but stays above some fixed bound'), why: L('Jede feste Grenze wird irgendwann unterschritten: 1/10 000, 1/10 000 000, …', 'Every fixed bound is eventually undercut: 1/10,000, 1/10,000,000, …') }
        ],
        answer: 'zero',
        explain: L(T`<p>Ein einzelner Wert hat die Wahrscheinlichkeit 0: \(P(W = 3) = 0\). Gilt das wie hier für jeden einzelnen Wert, heißt die Zufallsvariable <strong>stetig</strong>. Positiv sind bei ihr nur die Wahrscheinlichkeiten von Intervallen, etwa \(P(3 \le W \le 4) = \tfrac{1}{10}\).</p>`,
          T`<p>A single value has probability 0: \(P(W = 3) = 0\). If, as here, this holds for every single value, the random variable is called <strong>continuous</strong>. Only intervals get positive probabilities, such as \(P(3 \le W \le 4) = \tfrac{1}{10}\).</p>`)
      },
      {
        type: 'sim',
        body: L('<p>Wie beschreibt man dann eine stetige Zufallsvariable? Hier sind 20 000 gemessene Zeiten (in Sekunden), bis eine Limit-Order vollständig ausgeführt war. Jeder Balken gehört zu einer <strong>Klasse</strong>, einem Zeitstück der Breite w. Halbiere die Breite mindestens dreimal und wechsle zwischen den beiden Balkenhöhen.</p>',
          '<p>So how do you describe a continuous random variable? Here are 20,000 measured times (in seconds) until a limit order was completely filled. Each bar belongs to a <strong>bin</strong>, a stretch of time of width w. Halve the width at least three times and switch between the two bar heights.</p>'),
        widget: binsWidget,
        explain: L('Schau dir die Tabelle unter dem Bild an – gleich fragen wir danach.', 'Look at the table below the picture – we’ll ask about it next.')
      },
      {
        type: 'choice',
        replay: true,
        given: BINS_GIVEN,
        body: L('<p>Was passierte mit dem <strong>Anteil</strong> der Klasse, in der 1 s liegt, jedes Mal, wenn du die Breite halbiert hast?</p>',
          '<p>What happened to the <strong>share</strong> of the bin that contains 1 s each time you halved the width?</p>'),
        options: [
          { value: 'half', label: L('Er hat sich ungefähr halbiert', 'It roughly halved') },
          { value: 'same', label: L('Er blieb ungefähr gleich', 'It stayed roughly the same'), why: L('Schau in die Tabelle: etwa ' + pct(binShare(1), 0) + ', ' + pct(binShare(0.5), 0) + ', ' + pct(binShare(0.25), 0) + ' … Die halbe Klasse fängt nur etwa halb so viele Zeiten ein.', 'Look at the table: about ' + pct(binShare(1), 0) + ', ' + pct(binShare(0.5), 0) + ', ' + pct(binShare(0.25), 0) + ' … The half-width bin catches only about half as many times.') },
          { value: 'double', label: L('Er hat sich verdoppelt', 'It doubled'), why: L('Eine schmalere Klasse kann nicht mehr Zeiten enthalten als die breitere, aus der sie stammt.', 'A narrower bin cannot hold more times than the wider bin it came from.') }
        ],
        answer: 'half',
        explain: L('<p>Feiner messen heißt: kleinere Anteile. Sie schrumpfen gegen 0 – wie die Wahrscheinlichkeit eines einzelnen Werts.</p>',
          '<p>Finer measurement means smaller shares. They shrink towards 0 – like the probability of a single value.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: BINS_GIVEN,
        body: L('<p>Und was passierte mit <strong>Anteil ÷ Breite</strong>?</p>', '<p>And what happened to <strong>share ÷ width</strong>?</p>'),
        options: [
          { value: 'settles', label: L('Es näherte sich einem festen Wert, etwa ' + num(F1, 2), 'It approached a fixed value, about ' + num(F1, 2)) },
          { value: 'shrinks', label: L('Es halbierte sich ebenfalls', 'It halved as well'), why: L('Anteil und Breite halbieren sich beide – ihr Quotient bleibt dabei ungefähr gleich.', 'Share and width both halve – so their quotient stays about the same.') },
          { value: 'grows', label: L('Es wuchs immer weiter', 'It kept growing'), why: L('In der Tabelle wächst es kaum noch: etwa ' + num(binShare(1), 2) + ', ' + num(binShare(0.5) / 0.5, 2) + ', ' + num(binShare(0.25) / 0.25, 2) + ' …', 'In the table it hardly grows any more: about ' + num(binShare(1), 2) + ', ' + num(binShare(0.5) / 0.5, 2) + ', ' + num(binShare(0.25) / 0.25, 2) + ' …') }
        ],
        answer: 'settles',
        explain: L(T`<p>Anteil ÷ Breite nähert sich einer glatten Kurve: der <strong>Dichte</strong> \(f\) aus Werkzeuge 5. Hier ist \(f(1) \approx ${tex(F1, 2)}\). Für eine kleine Breite \(\Delta\) gilt also</p>\[P(x \le X \le x + \Delta) \approx f(x) \cdot \Delta.\]`,
          T`<p>Share ÷ width approaches a smooth curve: the <strong>density</strong> \(f\) from Toolkit 5. Here \(f(1) \approx ${tex(F1, 2)}\). So for a small width \(\Delta\),</p>\[P(x \le X \le x + \Delta) \approx f(x) \cdot \Delta.\]`)
      },
      {
        type: 'number',
        body: L(T`<p>Die Dichte der Ausführungszeit ist bei 2 s etwa \(f(2) = 0{,}27\). Wie wahrscheinlich ist ungefähr eine Zeit zwischen 2 und 2,01 s?</p>`,
          T`<p>The density of the fill time at 2 s is about \(f(2) = 0.27\). Roughly how likely is a time between 2 and 2.01 s?</p>`),
        answer: 0.27 * 0.01,
        answerText: L('0,27 · 0,01 = 0,0027', '0.27 · 0.01 = 0.0027'),
        mistakes: [
          { value: 0.27, message: L('Die Dichte allein ist keine Wahrscheinlichkeit – multipliziere mit der Breite.', 'The density alone is not a probability – multiply by the width.') },
          { value: 0.027, message: L('Die Breite ist 0,01, nicht 0,1.', 'The width is 0.01, not 0.1.') }
        ],
        scaffold: {
          body: L('<p>Wie breit ist das Stück von 2 bis 2,01?</p>', '<p>How wide is the piece from 2 to 2.01?</p>'),
          options: [
            { value: 'a', label: L('0,01', '0.01') },
            { value: 'b', label: L('0,1', '0.1'), why: L('0,1 wäre das Stück von 2 bis 2,1.', '0.1 would be the piece from 2 to 2.1.') },
            { value: 'c', label: L('2,01', '2.01'), why: L('2,01 ist das rechte Ende, nicht die Breite.', '2.01 is the right end, not the width.') }
          ],
          answer: 'a',
          explain: L(T`\(\Delta = 2{,}01 - 2 = 0{,}01\).`, T`\(\Delta = 2.01 - 2 = 0.01\).`)
        },
        explain: L(T`<p>\(f(2) \cdot \Delta = 0{,}27 \cdot 0{,}01 = 0{,}0027\).</p>`, T`<p>\(f(2) \cdot \Delta = 0.27 \cdot 0.01 = 0.0027\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Ein Kollege liest ab: „\(f(2) = 0{,}27\), also dauert die Ausführung mit 27 % genau 2 Sekunden.“ Was stimmt?</p>`,
          T`<p>A colleague reads off: “\(f(2) = 0.27\), so with 27% the fill takes exactly 2 seconds.” What is right?</p>`),
        options: [
          { value: 'zero', label: L(T`\(P(X = 2) = 0\) – die Dichte ist keine Wahrscheinlichkeit`, T`\(P(X = 2) = 0\) – the density is not a probability`) },
          { value: 'right', label: L(T`Er hat recht: \(P(X = 2) = 0{,}27\)`, T`He is right: \(P(X = 2) = 0.27\)`), why: L('Dann hätten auch 2,001 s, 2,002 s, … je 27 % – zusammen weit über 100 %.', 'Then 2.001 s, 2.002 s, … would each have 27% too – far over 100% in total.') },
          { value: 'approx', label: L(T`\(P(X = 2) \approx 0{,}0027\)`, T`\(P(X = 2) \approx 0.0027\)`), why: L('Das gilt für das Stück von 2 bis 2,01. Ein einzelner Wert hat die Breite 0.', 'That holds for the piece from 2 to 2.01. A single value has width 0.') }
        ],
        answer: 'zero',
        explain: L('<p>Die Dichte misst, wie dicht die Wahrscheinlichkeit um 2 liegt – Wahrscheinlichkeit pro Sekunde. Erst mal einer Breite ergibt sie eine Wahrscheinlichkeit.</p>',
          '<p>The density measures how densely probability is packed around 2 – probability per second. Only times a width does it give a probability.</p>')
      },
      {
        type: 'number',
        body: L('<p>Ein Modell für die Wartezeit auf einen Fill hat diese Stufendichte: 0,2 zwischen 0 und 2 Minuten, 0,15 zwischen 2 und 6 Minuten. Wie wahrscheinlich ist eine Wartezeit zwischen 1 und 4 Minuten?</p>',
          '<p>A model for the waiting time for a fill has this step density: 0.2 between 0 and 2 minutes, 0.15 between 2 and 6 minutes. How likely is a wait between 1 and 4 minutes?</p>'),
        widget: stepDensityChart,
        answer: 0.2 * 1 + 0.15 * 2,
        answerText: L('1 · 0,2 + 2 · 0,15 = 0,5', '1 · 0.2 + 2 · 0.15 = 0.5'),
        mistakes: [
          { value: 0.35, message: L('Höhen sind keine Wahrscheinlichkeiten. Berechne Flächen: Breite mal Höhe.', 'Heights are not probabilities. Compute areas: width times height.') },
          { value: 0.45, message: L('Die Höhe wechselt bei 2: Zwischen 1 und 2 ist sie 0,2.', 'The height changes at 2: between 1 and 2 it is 0.2.') },
          { value: 0.6, message: L('Die Höhe wechselt bei 2: Zwischen 2 und 4 ist sie nur 0,15.', 'The height changes at 2: between 2 and 4 it is only 0.15.') }
        ],
        scaffold: {
          body: L('<p>Wie groß ist die blaue Fläche zwischen 1 und 2?</p>', '<p>How large is the blue area between 1 and 2?</p>'),
          options: [
            { value: 'a', label: L('0,2', '0.2') },
            { value: 'b', label: L('0,1', '0.1'), why: L('Das Stück ist 1 breit und 0,2 hoch: 1 · 0,2.', 'The piece is 1 wide and 0.2 high: 1 · 0.2.') },
            { value: 'c', label: L('0,15', '0.15'), why: L('Zwischen 1 und 2 ist die Höhe 0,2, nicht 0,15.', 'Between 1 and 2 the height is 0.2, not 0.15.') }
          ],
          answer: 'a',
          explain: L(T`Breite 1 mal Höhe 0,2. Dazu kommt das Stück von 2 bis 4.`, T`Width 1 times height 0.2. Then add the piece from 2 to 4.`)
        },
        explain: L(T`<p>\(1 \cdot 0{,}2 + 2 \cdot 0{,}15 = 0{,}5\). Zur Kontrolle: Die Gesamtfläche ist \(2 \cdot 0{,}2 + 4 \cdot 0{,}15 = 1\).</p>`,
          T`<p>\(1 \cdot 0.2 + 2 \cdot 0.15 = 0.5\). As a check: the total area is \(2 \cdot 0.2 + 4 \cdot 0.15 = 1\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>X hat die Dichte \(f(x) = 2x\) zwischen 0 und 1 (sonst 0). Wie wahrscheinlich ist \(X > 0{,}5\)?</p>`,
          T`<p>X has the density \(f(x) = 2x\) between 0 and 1 (0 elsewhere). How likely is \(X > 0.5\)?</p>`),
        answer: 1 - 0.25,
        answerText: L('1 − 0,25 = 0,75', '1 − 0.25 = 0.75'),
        mistakes: [
          { value: 0.25, message: L(T`Das ist \(P(X \le 0{,}5)\). Gesucht ist die Fläche rechts von 0,5.`, T`That is \(P(X \le 0.5)\). The area to the right of 0.5 is wanted.`) },
          { value: 0.5, message: L('0,5 ist die Mitte – aber rechts ist die Dichte höher. Berechne die Fläche.', '0.5 is the midpoint – but the density is higher on the right. Compute the area.') },
          { value: 1, message: L(T`\(f(0{,}5) = 1\) ist eine Dichte, keine Wahrscheinlichkeit.`, T`\(f(0.5) = 1\) is a density, not a probability.`) }
        ],
        explain: L(T`<p>\(\int_{0{,}5}^1 2x\,dx = \big[x^2\big]_{0{,}5}^1 = 1 - 0{,}25 = 0{,}75\).</p>`,
          T`<p>\(\int_{0.5}^1 2x\,dx = \big[x^2\big]_{0.5}^1 = 1 - 0.25 = 0.75\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Die Preisänderung X (in Cent) in der nächsten Sekunde hat bei 0 die Dichte \(f(0) = 0{,}4\) pro Cent, und die Dichte ändert sich in der Nähe von 0 kaum. Wie wahrscheinlich liegt X ungefähr zwischen −0,05 und 0,05 Cent?</p>`,
          T`<p>The price change X (in cents) over the next second has density \(f(0) = 0.4\) per cent at 0, and the density hardly changes near 0. Roughly how likely does X lie between −0.05 and 0.05 cents?</p>`),
        answer: 0.4 * 0.1,
        answerText: L('0,4 · 0,1 = 0,04', '0.4 · 0.1 = 0.04'),
        mistakes: [
          { value: 0.4, message: L('Die Dichte ist keine Wahrscheinlichkeit – multipliziere mit der Breite.', 'The density is not a probability – multiply by the width.') },
          { value: 0.02, message: L('Das Stück von −0,05 bis 0,05 ist 0,1 breit, nicht 0,05.', 'The piece from −0.05 to 0.05 is 0.1 wide, not 0.05.') },
          { value: 0, message: L('0 gilt für den einzelnen Wert X = 0. Das Stück hat aber eine Breite.', '0 holds for the single value X = 0. But the piece has a width.') }
        ],
        explain: L(T`<p>\(f(0) \cdot \Delta = 0{,}4 \cdot 0{,}1 = 0{,}04\). Weil sich die Dichte auf diesem kurzen Stück kaum ändert, ist die Näherung gut.</p>`,
          T`<p>\(f(0) \cdot \Delta = 0.4 \cdot 0.1 = 0.04\). Because the density hardly changes over this short piece, the approximation is good.</p>`)
      }
    ]
  });

  // ---------- Lesson 2: the distribution function ----------

  // Triangle density on [0, 2] with peak 1 at x = 1, and its distribution function.
  const tri = (x) => (x <= 0 || x >= 2 ? 0 : x <= 1 ? x : 2 - x);
  const triF = (x) => (x <= 0 ? 0 : x <= 1 ? (x * x) / 2 : x < 2 ? 1 - ((2 - x) * (2 - x)) / 2 : 1);
  const TRI = { f: tri, x: [0, 2], y: [0, 1.15], height: 170, xLabel: 'x', xTicks: [0, 0.5, 1, 1.5, 2], yTicks: [0, 0.5, 1] };
  const triChart = (shade) => (el) => densityChart(el, Object.assign({}, TRI, { shade }));
  // The triangle density restated for later cards (without the final full stop).
  const TRI_GIVEN = L(T`\(X\) hat eine Dreiecksdichte zwischen 0 und 2: Sie steigt von 0 bei \(x = 0\) geradlinig auf 1 bei \(x = 1\) und fällt bis \(x = 2\) wieder auf 0`,
    T`\(X\) has a triangle density between 0 and 2: it rises in a straight line from 0 at \(x = 0\) to 1 at \(x = 1\) and falls back to 0 at \(x = 2\)`);
  // Spread in cents with F(x) = x²/16 on [0, 4].
  const spreadF = (x) => (x * x) / 16;
  const SPREAD_MEDIAN = Math.sqrt(8);
  // F at the edges of three equally wide windows (start, peak, end), for the card that asks where F rose most steeply.
  const TRI_WINDOWS = [[0, 0.1], [0.95, 1.05], [1.9, 2]];
  const TRI_STEEP_GIVEN = L(T`Für die Dreiecksdichte auf \([0;2]\) ergeben sich diese Werte von \(F\) an den Grenzen gleich breiter Ausschnitte:`,
    T`For the triangle density on \([0, 2]\), these are the values of \(F\) at the edges of equally wide windows:`)
    + givenTable([L('Ausschnitt', 'Window'), L(T`\(F\) am linken Rand`, T`\(F\) at the left edge`), L(T`\(F\) am rechten Rand`, T`\(F\) at the right edge`)],
      TRI_WINDOWS.map(([a, b]) => [num(a, 2) + L(' bis ', ' to ') + num(b, 2), num(triF(a), 5), num(triF(b), 5)]));

  // Density with the area left of x shaded, and the distribution function with a dot at (x, F(x)).
  function cdfExplorer(el, api) {
    let x = 0.25;
    let reached = x;
    let topChart = null;
    let botChart = null;
    const topBox = h('div', { class: 'chart-wrap' });
    const botBox = h('div', { class: 'chart-wrap' });
    const stats = h('div', { class: 'sim-stats', 'aria-live': 'polite' });
    const slider = SL.ui.slider({
      label: 'x', min: 0, max: 2, step: 0.05, value: x,
      format: (v) => num(v, 2),
      onInput: (v) => setX(v, true)
    });
    const step = SL.ui.button(L('x + 0,25', 'x + 0.25'), () => setX(x >= 2 ? 0 : Math.min(2, x + 0.25)), 'btn-primary');
    el.append(h('div', { class: 'sim-buttons' }, step), slider.el,
      h('div', { class: 'chart-title' }, L('Dichte f – blau: Fläche links von x', 'density f – blue: area to the left of x')), topBox,
      h('div', { class: 'chart-title' }, L('Verteilungsfunktion F(x) = P(X ≤ x)', 'distribution function F(x) = P(X ≤ x)')), botBox,
      stats);
    dragX(topBox, () => topChart, [0, 2], (v) => setX(v));
    dragX(botBox, () => botChart, [0, 2], (v) => setX(v));

    function setX(v, fromSlider) {
      x = Math.round(Math.min(2, Math.max(0, v)) * 100) / 100;
      if (!fromSlider) slider.set(x);
      reached = Math.max(reached, x);
      draw();
      if (reached >= 1.75) api.done();
    }

    function draw() {
      const Fx = triF(x);
      clear(topBox);
      topChart = SL.Chart(topBox, { x: [0, 2], y: [0, 1.15], height: 160, xTicks: TRI.xTicks, yTicks: TRI.yTicks });
      shadeUnder(topChart, tri, 0, x, 'c-emp');
      topChart.line(curve(tri, 0, 2, 200), { cls: 'c-theory' });
      topChart.vline(x, { cls: 'c-muted', label: 'x' });
      clear(botBox);
      botChart = SL.Chart(botBox, { x: [0, 2], y: [0, 1.05], height: 150, xLabel: 'x', xTicks: TRI.xTicks, yTicks: [0, 0.25, 0.5, 0.75, 1] });
      botChart.line(curve(triF, 0, 2, 200), { cls: 'c-theory' });
      botChart.segments([{ x1: 0, x2: x, y: Fx, cls: 'c-muted' }]);
      botChart.marks([x], { cls: 'c-muted', lo: 0, hi: Fx });
      botChart.dots([[x, Fx]], { cls: 'c-emp', r: 5 });
      stats.textContent = 'x = ' + num(x, 2) + '; F(x) = P(X ≤ x) = ' + num(Fx, 3);
    }
    draw();
  }

  SL.registerCardLesson({
    id: 'w6-verteilungsfunktion',
    area: AREA,
    level: 6,
    order: 2,
    title: L('Die Verteilungsfunktion', 'The distribution function'),
    minutes: 10,
    cards: [
      {
        type: 'estimate',
        body: L(T`<p>Eine Zufallsvariable X hat diese Dreiecksdichte zwischen 0 und 2. Wie wahrscheinlich ist \(X \le 0{,}5\) – wie groß ist also die blaue Fläche? Schätze.</p>`,
          T`<p>A random variable X has this triangle density between 0 and 2. How likely is \(X \le 0.5\) – that is, how large is the blue area? Estimate.</p>`),
        widget: triChart([0, 0.5]),
        slider: { label: L('Deine Schätzung', 'Your estimate'), min: 0, max: 50, step: 1, value: 25, format: (v) => v + L(' %', '%') },
        feedback(v) {
          return L('Deine Schätzung: <strong>' + v + ' %</strong>. Auf der übernächsten Karte rechnest du die Fläche genau aus.',
            'Your estimate: <strong>' + v + '%</strong>. Two cards from now you’ll work out the area exactly.');
        }
      },
      {
        type: 'choice',
        body: L('<p>Schiebe die Grenze x in Gedanken nach rechts. Was passiert mit der Fläche links von x?</p>',
          '<p>In your mind, slide the boundary x to the right. What happens to the area to the left of x?</p>'),
        widget: triChart([0, 0.5]),
        options: [
          { value: 'grows', label: L('Sie wächst oder bleibt gleich – sie schrumpft nie', 'It grows or stays the same – it never shrinks') },
          { value: 'shrinks', label: L('Sie schrumpft', 'It shrinks'), why: L('Links von x kommt mit jedem Schritt Fläche hinzu – weggenommen wird nichts.', 'With every step, area is added to the left of x – nothing is taken away.') },
          { value: 'both', label: L('Sie wächst und schrumpft im Wechsel', 'It grows and shrinks by turns'), why: L('Eine Dichte ist nie negativ. Es kommt also nie negative Fläche hinzu.', 'A density is never negative. So no negative area is ever added.') }
        ],
        answer: 'grows',
        explain: L('<p>Die Fläche wächst – schnell, wo die Dichte hoch ist, langsam, wo sie niedrig ist. Ganz rechts erreicht sie 1.</p>',
          '<p>The area grows – fast where the density is high, slowly where it is low. At the far right it reaches 1.</p>')
      },
      {
        type: 'number',
        given: TRI_GIVEN + '.',
        body: L(T`<p>Rechne nach: Die blaue Fläche ist ein Dreieck. Wie groß ist sie, also \(P(X \le 0{,}5)\)?</p>`,
          T`<p>Work it out: the blue area is a triangle. How large is it, that is, \(P(X \le 0.5)\)?</p>`),
        widget: triChart([0, 0.5]),
        answer: triF(0.5),
        answerText: L('0,5 · 0,5 / 2 = 0,125', '0.5 · 0.5 / 2 = 0.125'),
        mistakes: [
          { value: 0.25, message: L('0,5 ist ein Viertel der Breite – aber links ist die Dichte niedrig. Dreiecksfläche: Breite mal Höhe durch 2.', '0.5 is a quarter of the width – but the density is low on the left. Triangle area: width times height divided by 2.') },
          { value: 0.5, message: L('0,5 ist die Höhe der Dichte bei 0,5 – keine Fläche.', '0.5 is the height of the density at 0.5 – not an area.') }
        ],
        scaffold: {
          body: L('<p>Wie hoch ist die Dichte bei x = 0,5?</p>', '<p>How high is the density at x = 0.5?</p>'),
          options: [
            { value: 'a', label: L('0,5', '0.5') },
            { value: 'b', label: '1', why: L('Die Höhe 1 erreicht die Dichte erst bei x = 1.', 'The density only reaches height 1 at x = 1.') },
            { value: 'c', label: L('0,25', '0.25'), why: L('Die Dichte steigt gerade an: f(x) = x für x ≤ 1.', 'The density rises in a straight line: f(x) = x for x ≤ 1.') }
          ],
          answer: 'a',
          explain: L('Die Dichte steigt von 0 bei x = 0 auf 1 bei x = 1, bei 0,5 ist sie also 0,5.', 'The density rises from 0 at x = 0 to 1 at x = 1, so at 0.5 it is 0.5.')
        },
        explain: L(T`<p>\(\tfrac12 \cdot 0{,}5 \cdot 0{,}5 = 0{,}125\) – nur ein Achtel, obwohl 0,5 ein Viertel der Strecke ist. Vergleiche mit deiner Schätzung.</p>`,
          T`<p>\(\tfrac12 \cdot 0.5 \cdot 0.5 = 0.125\) – only an eighth, although 0.5 is a quarter of the stretch. Compare with your estimate.</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Die Fläche links von x hat einen Namen: die <strong>Verteilungsfunktion</strong> \(F(x) = P(X \le x)\). Unten siehst du sie als Kurve. Bewege x mit dem Regler, der Taste oder direkt im Bild bis fast 2.</p>`,
          T`<p>The area to the left of x has a name: the <strong>distribution function</strong> (CDF) \(F(x) = P(X \le x)\). Below you see it as a curve. Move x with the slider, the button or directly in the picture until almost 2.</p>`),
        widget: cdfExplorer,
        explain: L('Die untere Kurve hält für jedes x die Fläche links davon fest. Sie läuft von 0 bis 1.', 'The lower curve records, for every x, the area to its left. It runs from 0 to 1.')
      },
      {
        type: 'choice',
        given: TRI_STEEP_GIVEN,
        body: L('<p>Wo stieg F am steilsten?</p>', '<p>Where did F rise most steeply?</p>'),
        options: [
          { value: 'peak', label: L('Bei x = 1, wo die Dichte am höchsten ist', 'At x = 1, where the density is highest') },
          { value: 'start', label: L('Bei x = 0', 'At x = 0'), why: L('Bei 0 ist die Dichte 0 – dort kommt kaum Fläche hinzu, F ist flach.', 'At 0 the density is 0 – hardly any area is added there, so F is flat.') },
          { value: 'end', label: L('Bei x = 2, wo F fast 1 ist', 'At x = 2, where F is almost 1'), why: L('Bei 2 ist die Dichte wieder 0. F wird dort flach und erreicht die 1.', 'At 2 the density is 0 again. F flattens out there and reaches 1.') }
        ],
        answer: 'peak',
        explain: L(T`<p>Die Steigung von F ist die Dichte: \(F'(x) = f(x)\). Das kennst du aus Werkzeuge 5 – die Flächenfunktion ist eine Stammfunktion von f.</p>`,
          T`<p>The slope of F is the density: \(F'(x) = f(x)\). You know this from Toolkit 5 – the area function is an antiderivative of f.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Welche Aussage über eine Verteilungsfunktion F ist <strong>unmöglich</strong>?</p>', '<p>Which statement about a distribution function F is <strong>impossible</strong>?</p>'),
        options: [
          { value: 'dec', label: L(T`\(F(1) = 0{,}3\) und \(F(2) = 0{,}2\)`, T`\(F(1) = 0.3\) and \(F(2) = 0.2\)`) },
          { value: 'flat', label: L(T`\(F(1) = F(2) = 0{,}4\)`, T`\(F(1) = F(2) = 0.4\)`), why: L('Möglich: Dann landet X nie zwischen 1 und 2 – die Dichte ist dort 0.', 'Possible: then X never lands between 1 and 2 – the density is 0 there.') },
          { value: 'one', label: T`\(F(3) = 1\)`, why: L('Möglich: Dann ist X sicher höchstens 3.', 'Possible: then X is certainly at most 3.') }
        ],
        answer: 'dec',
        explain: L('<p>F kann nie fallen – beim Weiterschieben kommt Fläche nur hinzu. Außerdem liegt F immer zwischen 0 und 1.</p>',
          '<p>F can never fall – sliding on only ever adds area. Also, F always lies between 0 and 1.</p>')
      },
      {
        type: 'number',
        body: L(T`<p>Für die Dreiecksdichte ist \(F(0{,}5) = 0{,}125\) und \(F(1{,}5) = 0{,}875\). Wie wahrscheinlich ist \(0{,}5 < X \le 1{,}5\)?</p>`,
          T`<p>For the triangle density, \(F(0.5) = 0.125\) and \(F(1.5) = 0.875\). How likely is \(0.5 < X \le 1.5\)?</p>`),
        widget: triChart([0.5, 1.5]),
        answer: triF(1.5) - triF(0.5),
        answerText: L('0,875 − 0,125 = 0,75', '0.875 − 0.125 = 0.75'),
        mistakes: [
          { value: 0.875, message: L('Das ist die ganze Fläche links von 1,5. Das Stück links von 0,5 gehört nicht dazu.', 'That is the whole area to the left of 1.5. The piece to the left of 0.5 does not belong to it.') },
          { value: 1, message: L('Addieren ergibt zu viel – die Fläche links von 0,5 muss weg.', 'Adding gives too much – the area to the left of 0.5 has to go.') }
        ],
        scaffold: {
          body: L(T`<p>Die Fläche links von 1,5 besteht aus zwei Teilen. Welchen musst du entfernen?</p>`, T`<p>The area to the left of 1.5 consists of two parts. Which one do you have to remove?</p>`),
          options: [
            { value: 'left', label: L('Die Fläche links von 0,5', 'The area to the left of 0.5') },
            { value: 'right', label: L('Die Fläche rechts von 1,5', 'The area to the right of 1.5'), why: L('Die gehört gar nicht zu F(1,5).', 'That isn’t part of F(1.5) at all.') },
            { value: 'none', label: L('Keinen', 'Neither'), why: L('Dann zählst du das Stück von 0 bis 0,5 mit.', 'Then you include the piece from 0 to 0.5.') }
          ],
          answer: 'left',
          explain: L(T`Also \(F(1{,}5) - F(0{,}5)\).`, T`So \(F(1.5) - F(0.5)\).`)
        },
        explain: L(T`<p>\(F(1{,}5) - F(0{,}5) = 0{,}875 - 0{,}125 = 0{,}75\). Allgemein gilt</p>\[P(a < X \le b) = F(b) - F(a).\]`,
          T`<p>\(F(1.5) - F(0.5) = 0.875 - 0.125 = 0.75\). In general,</p>\[P(a < X \le b) = F(b) - F(a).\]`)
      },
      {
        type: 'choice',
        given: TRI_GIVEN + '.',
        body: L(T`<p>Ist \(P(X < 1{,}5)\) – mit „echt kleiner“ – kleiner als \(F(1{,}5) = P(X \le 1{,}5)\)?</p>`,
          T`<p>Is \(P(X < 1.5)\) – with “strictly less” – smaller than \(F(1.5) = P(X \le 1.5)\)?</p>`),
        options: [
          { value: 'same', label: L(T`Nein, beide sind \(0{,}875\)`, T`No, both are \(0.875\)`) },
          { value: 'point', label: L(T`Ja, um \(P(X = 1{,}5)\)`, T`Yes, by \(P(X = 1.5)\)`), why: L(T`Der Unterschied ist genau \(P(X = 1{,}5)\) – und das ist bei stetigen Zufallsvariablen 0.`, T`The difference is exactly \(P(X = 1.5)\) – and for continuous random variables that is 0.`) },
          { value: 'density', label: L(T`Ja, um \(f(1{,}5) = 0{,}5\)`, T`Yes, by \(f(1.5) = 0.5\)`), why: L('Die Dichte ist keine Wahrscheinlichkeit. Ein einzelner Punkt hat die Fläche 0.', 'The density is not a probability. A single point has area 0.') }
        ],
        answer: 'same',
        explain: L(T`<p>Bei stetigen Zufallsvariablen ist es egal, ob \(<\) oder \(\le\): Einzelne Punkte haben die Wahrscheinlichkeit 0. Bei einem Würfel ist das anders: \(P(X < 6) \ne P(X \le 6)\).</p>`,
          T`<p>For continuous random variables it makes no difference whether \(<\) or \(\le\): single points have probability 0. With a die it is different: \(P(X < 6) \ne P(X \le 6)\).</p>`)
      },
      {
        type: 'number',
        given: L(T`Zuvor berechnet: \(F(1{,}5) = P(X \le 1{,}5) = ${tex(triF(1.5))}\).`, T`Calculated earlier: \(F(1.5) = P(X \le 1.5) = ${tex(triF(1.5))}\).`),
        body: L(T`<p>Wie wahrscheinlich ist \(X > 1{,}5\)?</p>`, T`<p>How likely is \(X > 1.5\)?</p>`),
        widget: triChart([1.5, 2]),
        answer: 1 - triF(1.5),
        answerText: L('1 − 0,875 = 0,125', '1 − 0.875 = 0.125'),
        hint: L('Gegenereignis: Die ganze Fläche ist 1.', 'Complement: the whole area is 1.'),
        mistakes: [{ value: 0.875, message: L(T`Das ist \(F(1{,}5) = P(X \le 1{,}5)\). Gesucht ist der Rest.`, T`That is \(F(1.5) = P(X \le 1.5)\). The rest is wanted.`) }],
        explain: L(T`<p>\(P(X > b) = 1 - F(b) = 1 - 0{,}875 = 0{,}125\) – das kleine Dreieck rechts, genauso groß wie das links von 0,5.</p>`,
          T`<p>\(P(X > b) = 1 - F(b) = 1 - 0.875 = 0.125\) – the small triangle on the right, just as large as the one to the left of 0.5.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Der Spread X eines Markts (in Cent) hat die Verteilungsfunktion \(F(x) = \tfrac{x^2}{16}\) für \(0 \le x \le 4\). Wie wahrscheinlich ist ein Spread von höchstens 3 Cent?</p>`,
          T`<p>The spread X of a market (in cents) has the distribution function \(F(x) = \tfrac{x^2}{16}\) for \(0 \le x \le 4\). How likely is a spread of at most 3 cents?</p>`),
        widget: (el) => densityChart(el, {
          f: spreadF, domain: [0, 4], x: [0, 4], y: [0, 1.05], height: 160, xLabel: L('Spread x (Cent)', 'spread x (cents)'),
          xTicks: [0, 1, 2, 3, 4], yTicks: [0, 0.25, 0.5, 0.75, 1], rules: [{ x: 3, cls: 'c-muted', label: 'x = 3' }]
        }),
        answer: spreadF(3),
        answerText: L('9/16 = 0,5625', '9/16 = 0.5625'),
        mistakes: [{ value: 0.75, message: L('3/4 wäre richtig, wenn F eine Gerade wäre. Setze 3 in F ein.', '3/4 would be right if F were a straight line. Put 3 into F.') }],
        explain: L(T`<p>\(F(3) = \tfrac{9}{16} \approx ${tex(spreadF(3), 3)}\). Die Verteilungsfunktion liefert die Wahrscheinlichkeit direkt – ganz ohne Integral.</p>`,
          T`<p>\(F(3) = \tfrac{9}{16} \approx ${tex(spreadF(3), 3)}\). The distribution function gives the probability directly – no integral needed.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Gleicher Spread mit \(F(x) = \tfrac{x^2}{16}\). Wie wahrscheinlich ist ein Spread über 1 und höchstens 3 Cent?</p>`,
          T`<p>Same spread with \(F(x) = \tfrac{x^2}{16}\). How likely is a spread above 1 and at most 3 cents?</p>`),
        answer: spreadF(3) - spreadF(1),
        answerText: L('9/16 − 1/16 = 0,5', '9/16 − 1/16 = 0.5'),
        mistakes: [
          { value: spreadF(3), message: L('Das ist F(3). Ziehe noch F(1) ab.', 'That is F(3). You still have to subtract F(1).') },
          { value: spreadF(3) + spreadF(1), message: L('F(1) muss abgezogen, nicht addiert werden.', 'F(1) has to be subtracted, not added.') }
        ],
        explain: L(T`<p>\(F(3) - F(1) = \tfrac{9}{16} - \tfrac{1}{16} = \tfrac{8}{16} = 0{,}5\).</p>`, T`<p>\(F(3) - F(1) = \tfrac{9}{16} - \tfrac{1}{16} = \tfrac{8}{16} = 0.5\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Unter welchem Spread m liegt genau die Hälfte aller Spreads? Löse \(F(m) = \tfrac{m^2}{16} = 0{,}5\).</p>`,
          T`<p>Below which spread m do exactly half of all spreads lie? Solve \(F(m) = \tfrac{m^2}{16} = 0.5\).</p>`),
        answer: SPREAD_MEDIAN,
        answerText: L('√8 ≈ ', '√8 ≈ ') + num(SPREAD_MEDIAN, 3),
        unit: L('Cent', 'cents'),
        percentHint: false,
        mistakes: [
          { value: 2, message: L('2 ist die Mitte der Strecke, aber F(2) = 4/16 = 0,25.', '2 is the middle of the stretch, but F(2) = 4/16 = 0.25.') },
          { value: 8, message: L(T`\(m^2 = 8\) – jetzt noch die Wurzel ziehen.`, T`\(m^2 = 8\) – now take the square root.`) }
        ],
        explain: L(T`<p>\(m^2 = 8\), also \(m = \sqrt8 \approx ${tex(SPREAD_MEDIAN, 2)}\) Cent. Dieser Wert heißt <strong>Median</strong>: Die Hälfte der Spreads ist kleiner, die Hälfte größer.</p>`,
          T`<p>\(m^2 = 8\), so \(m = \sqrt8 \approx ${tex(SPREAD_MEDIAN, 2)}\) cents. This value is called the <strong>median</strong>: half of the spreads are smaller, half are larger.</p>`)
      }
    ]
  });

  // ---------- Lesson 3: the uniform distribution ----------

  const AUCTION = 60;
  const SECONDS = L('Wartezeit W (Sekunden)', 'waiting time W (seconds)');
  const auctionChart = (o) => (el) => {
    const chart = densityChart(el, {
      f: () => 1 / AUCTION, domain: [0, AUCTION], x: [0, 64], y: [0, 0.025], height: 160, xLabel: SECONDS,
      xTicks: [0, 15, 30, 45, 60], yTicks: [0, 0.01, 0.02], yAxis: o.unknown ? false : undefined, shade: o.shade
    });
    if (o.unknown) chart.text(30, 0.021, L('Höhe c = ?', 'height c = ?'), { anchor: 'middle' });
  };

  // Density and distribution function of U(a, b) with the ends labelled a and b.
  function uniformInfo(el) {
    const ends = (v) => (v === 0 ? 'a' : 'b');
    el.appendChild(h('div', { class: 'chart-title' }, L('Dichte', 'density')));
    const dens = SL.Chart(chartBox(el), { x: [-1, 6], y: [0, 0.32], height: 120, xTicks: [0, 5], xFormat: ends, yAxis: false });
    dens.line([[0, 0.2], [5, 0.2]], { cls: 'c-theory' });
    dens.text(2.5, 0.27, '1/(b − a)', { anchor: 'middle' });
    el.appendChild(h('div', { class: 'chart-title' }, L('Verteilungsfunktion', 'distribution function')));
    const cdf = SL.Chart(chartBox(el), { x: [-1, 6], y: [0, 1.1], height: 120, xTicks: [0, 5], xFormat: ends, yTicks: [0, 1] });
    cdf.line([[-1, 0], [0, 0], [5, 1], [6, 1]], { cls: 'c-theory' });
  }

  const priceUniform = (el) => densityChart(el, {
    f: () => 1 / 8, domain: [-4, 4], x: [-5, 5], y: [0, 0.18], height: 150,
    xLabel: L('Abweichung vom Mittelkurs (Cent)', 'deviation from the mid-price (cents)'), xTicks: [-4, -2, 0, 2, 4], yAxis: false, shade: [2, 4]
  });

  // Waiting times W = 60·U from uniform random numbers U; histogram, density 1/60 and running mean.
  function uniformSampler(el, api) {
    const BINS = 12;
    const W = AUCTION / BINS;
    const counts = new Array(BINS).fill(0);
    let total = 0;
    let sum = 0;
    let last = null;
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('div', { class: 'sim-stats', 'aria-live': 'polite' });

    function add(m) {
      for (let i = 0; i < m; i += 1) {
        const u = api.rng.uniform();
        const w = AUCTION * u;
        counts[Math.min(BINS - 1, Math.floor(w / W))] += 1;
        total += 1;
        sum += w;
        last = { u, w };
      }
      draw();
      if (total >= 3000) api.done();
    }

    el.append(h('div', { class: 'sim-buttons' },
      SL.ui.button(L('10 Zahlen', '10 numbers'), () => add(10)),
      SL.ui.button(L('1000 Zahlen', '1000 numbers'), () => add(1000), 'btn-primary')),
    box,
    SL.ui.legend([
      { cls: 'c-emp', label: L('Anteil ÷ Breite', 'share ÷ width') },
      { cls: 'c-theory is-line', label: L('Dichte 1/60', 'density 1/60') },
      { cls: 'c-alt is-line', label: L('Mittelwert', 'mean') }
    ]),
    stats);

    function draw() {
      const heights = counts.map((c) => (total ? c / (total * W) : 0));
      const top = Math.max(0.03, Math.max(...heights) * 1.1);
      clear(box);
      const chart = SL.Chart(box, { x: [0, AUCTION], y: [0, top], height: 190, xLabel: SECONDS, xTicks: [0, 15, 30, 45, 60] });
      chart.hist(counts.map((_, i) => i * W).concat([AUCTION]), heights, { cls: 'c-emp' });
      chart.hline(1 / AUCTION, { cls: 'c-theory' });
      if (total) chart.vline(sum / total, { cls: 'c-alt' });
      stats.textContent = total
        ? L('Letzte Zahl: U = ' + num(last.u, 3) + ' → W = 60 · U = ' + num(last.w, 1) + ' s; ' + num(total, 0) + ' Wartezeiten; Mittelwert ' + num(sum / total, 1) + ' s',
          'Last number: U = ' + num(last.u, 3) + ' → W = 60 · U = ' + num(last.w, 1) + ' s; ' + num(total, 0) + ' waiting times; mean ' + num(sum / total, 1) + ' s')
        : L('Noch keine Zahl gezogen.', 'No numbers drawn yet.');
    }
    draw();
  }

  SL.registerCardLesson({
    id: 'w6-gleich',
    area: AREA,
    level: 6,
    order: 3,
    title: L('Die Gleichverteilung', 'The uniform distribution'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L('<p>Manche Börsen handeln nicht laufend, sondern in kurzen Auktionen – sagen wir, genau einmal pro Minute. Deine Order kommt zu einem rein zufälligen Zeitpunkt an. Wie lange wartet sie im Mittel auf die nächste Auktion?</p>',
          '<p>Some exchanges don’t trade continuously but in short auctions – say, exactly once a minute. Your order arrives at a purely random moment. How long does it wait for the next auction on average?</p>'),
        options: [
          { value: 'half', label: L('Etwa 30 Sekunden', 'About 30 seconds'), why: L('Gute Intuition – wir prüfen sie gleich.', 'Good intuition – we’ll check it shortly.') },
          { value: 'full', label: L('Etwa 60 Sekunden', 'About 60 seconds'), why: L('60 s ist die längste mögliche Wartezeit. Oft kommt die Auktion viel früher.', '60 s is the longest possible wait. Often the auction comes much sooner.') },
          { value: 'none', label: L('Das lässt sich nicht sagen – es ist ja Zufall', 'Impossible to say – it’s random'), why: L('Jede einzelne Wartezeit ist zufällig – ihr Mittel über viele Orders aber nicht.', 'Each single wait is random – but their average over many orders is not.') }
        ],
        explain: L('<p>Die Wartezeit W liegt irgendwo zwischen 0 und 60 Sekunden, kein Zeitpunkt ist bevorzugt. Damit rechnen wir jetzt.</p>',
          '<p>The waiting time W lies somewhere between 0 and 60 seconds, with no moment preferred. Let’s calculate with that.</p>')
      },
      {
        type: 'choice',
        given: L('Eine Börse hält genau einmal pro Minute eine Auktion ab; deine Order kommt zu einem rein zufälligen Zeitpunkt an, und W ist ihre Wartezeit bis zur nächsten Auktion (zwischen 0 und 60 Sekunden).',
          'An exchange holds an auction exactly once a minute; your order arrives at a purely random moment, and W is its waiting time until the next auction (between 0 and 60 seconds).'),
        body: L('<p>Was ist wahrscheinlicher: W zwischen 0 und 10 Sekunden oder W zwischen 40 und 50 Sekunden?</p>',
          '<p>Which is more likely: W between 0 and 10 seconds, or W between 40 and 50 seconds?</p>'),
        options: [
          { value: 'same', label: L('Beides gleich wahrscheinlich', 'Both equally likely') },
          { value: 'early', label: L('0 bis 10 Sekunden', '0 to 10 seconds'), why: L('Die Order kommt zu einem rein zufälligen Zeitpunkt – kein Teil der Minute ist bevorzugt.', 'The order arrives at a purely random moment – no part of the minute is preferred.') },
          { value: 'late', label: L('40 bis 50 Sekunden', '40 to 50 seconds'), why: L('Auch spätere Teile der Minute sind nicht bevorzugt: Gleich lange Stücke sind gleich wahrscheinlich.', 'Later parts of the minute aren’t preferred either: pieces of equal length are equally likely.') }
        ],
        answer: 'same',
        explain: L('<p>Gleich lange Stücke, gleiche Wahrscheinlichkeit: Das ist eine <strong>Gleichverteilung</strong>.</p>',
          '<p>Pieces of equal length, equal probability: that is a <strong>uniform distribution</strong>.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Die Dichte von W ist also eine flache Linie über 0 bis 60 Sekunden. Wie hoch muss sie sein?</p>',
          '<p>So the density of W is a flat line over 0 to 60 seconds. How high must it be?</p>'),
        widget: auctionChart({ unknown: true }),
        options: [
          { value: 'inv', label: T`\(\tfrac{1}{60}\)` },
          { value: 'one', label: '1', why: L(T`Dann wäre die Fläche \(60 \cdot 1 = 60\) statt 1.`, T`Then the area would be \(60 \cdot 1 = 60\) instead of 1.`) },
          { value: 'sixty', label: '60', why: L(T`Höhe mal Breite 60 muss 1 ergeben. Mit Höhe 60 wären es \(3600\).`, T`Height times the width 60 must give 1. With height 60 it would be \(3600\).`) }
        ],
        answer: 'inv',
        layout: 'grid',
        explain: L(T`<p>\(60 \cdot c = 1\), also \(c = \tfrac{1}{60}\).</p>`, T`<p>\(60 \cdot c = 1\), so \(c = \tfrac{1}{60}\).</p>`)
      },
      {
        type: 'number',
        given: L(T`Genau einmal pro Minute findet eine Auktion statt, und deine Order kommt zu einem rein zufälligen Zeitpunkt an; ihre Wartezeit W bis zur nächsten Auktion liegt zwischen 0 und 60 Sekunden, mit der flachen Dichte \(\tfrac{1}{60}\).`,
          T`An auction takes place exactly once a minute, and your order arrives at a purely random moment; its waiting time W until the next auction lies between 0 and 60 seconds, with the flat density \(\tfrac{1}{60}\).`),
        body: L('<p>Wie wahrscheinlich wartet deine Order <strong>höchstens 15 Sekunden</strong>?</p>', '<p>How likely is it that your order waits <strong>at most 15 seconds</strong>?</p>'),
        widget: auctionChart({ shade: [0, 15] }),
        answer: 15 / AUCTION,
        answerText: L('15/60 = 0,25', '15/60 = 0.25'),
        mistakes: [
          { value: 15, message: L('Das ist nur die Breite. Multipliziere mit der Höhe 1/60.', 'That is only the width. Multiply by the height 1/60.') },
          { value: 1 / AUCTION, message: L('Das ist nur die Höhe. Multipliziere mit der Breite 15.', 'That is only the height. Multiply by the width 15.') }
        ],
        explain: L(T`<p>\(15 \cdot \tfrac{1}{60} = \tfrac{15}{60} = 0{,}25\).</p>`, T`<p>\(15 \cdot \tfrac{1}{60} = \tfrac{15}{60} = 0.25\).</p>`)
      },
      {
        type: 'info',
        title: L('Die Gleichverteilung', 'The uniform distribution'),
        body: L(T`<p>X heißt <strong>gleichverteilt</strong> zwischen a und b, kurz \(X \sim U(a, b)\), wenn die Dichte dort konstant \(\tfrac{1}{b - a}\) ist und sonst 0. Die Wahrscheinlichkeit eines Teilstücks ist dann sein Anteil an der Länge:</p>\[P(c \le X \le d) = \frac{d - c}{b - a}.\]<p>Die Verteilungsfunktion steigt zwischen a und b als Gerade von 0 auf 1.</p>`,
          T`<p>X is called <strong>uniformly distributed</strong> between a and b, written \(X \sim U(a, b)\), if its density is constant \(\tfrac{1}{b - a}\) there and 0 elsewhere. The probability of a sub-piece is then its share of the length:</p>\[P(c \le X \le d) = \frac{d - c}{b - a}.\]<p>Between a and b, the distribution function rises as a straight line from 0 to 1.</p>`),
        widget: uniformInfo
      },
      {
        type: 'number',
        body: L('<p>Die Abweichung deines Ausführungspreises vom Mittelkurs (in Cent) ist gleichverteilt zwischen −4 und 4. Wie wahrscheinlich liegt sie <strong>über 2 Cent</strong>?</p>',
          '<p>The deviation of your execution price from the mid-price (in cents) is uniform between −4 and 4. How likely is it to be <strong>above 2 cents</strong>?</p>'),
        widget: priceUniform,
        answer: (4 - 2) / (4 - -4),
        answerText: L('2/8 = 0,25', '2/8 = 0.25'),
        mistakes: [
          { value: 0.5, message: L('Die Strecke ist 4 − (−4) = 8 lang, nicht 4.', 'The stretch is 4 − (−4) = 8 long, not 4.') },
          { value: 0.75, message: L('Das ist P(X ≤ 2). Gesucht ist das Stück rechts von 2.', 'That is P(X ≤ 2). The piece to the right of 2 is wanted.') }
        ],
        scaffold: {
          body: L('<p>Wie lang ist die Strecke von −4 bis 4?</p>', '<p>How long is the stretch from −4 to 4?</p>'),
          options: [
            { value: 8, label: '8' },
            { value: 4, label: '4', why: L('Schon von −4 bis 0 sind es 4.', 'From −4 to 0 alone it is already 4.') },
            { value: 0, label: '0', why: L('−4 + 4 addiert die Grenzen. Die Länge ist b − a.', '−4 + 4 adds the bounds. The length is b − a.') }
          ],
          answer: 8,
          explain: L('4 − (−4) = 8. Das Stück von 2 bis 4 ist 2 lang.', '4 − (−4) = 8. The piece from 2 to 4 is 2 long.')
        },
        explain: L(T`<p>\(\tfrac{4 - 2}{4 - (-4)} = \tfrac28 = 0{,}25\).</p>`, T`<p>\(\tfrac{4 - 2}{4 - (-4)} = \tfrac28 = 0.25\).</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Jetzt mit Zufallszahlen: Der Rechner liefert Zahlen \(U\), gleichverteilt zwischen 0 und 1. Daraus wird die Wartezeit \(W = 60 \cdot U\). Ziehe mindestens 3000 Wartezeiten und beobachte das Histogramm und den Mittelwert (grüne Linie).</p>`,
          T`<p>Now with random numbers: the computer produces numbers \(U\), uniform between 0 and 1. They become waiting times \(W = 60 \cdot U\). Draw at least 3000 waiting times and watch the histogram and the mean (green line).</p>`),
        widget: uniformSampler,
        explain: L('Das Histogramm wird flach, und der Mittelwert pendelt sich ein.', 'The histogram flattens out, and the mean settles down.')
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`Simuliert wurden mindestens 3000 Wartezeiten \(W = 60 \cdot U\) auf die nächste Auktion, wobei \(U\) gleichverteilt zwischen 0 und 1 ist.`,
          T`At least 3000 waiting times \(W = 60 \cdot U\) for the next auction were simulated, where \(U\) is uniform between 0 and 1.`),
        body: L('<p>Wo pendelte sich der Mittelwert der Wartezeiten ein?</p>', '<p>Where did the mean of the waiting times settle?</p>'),
        options: [
          { value: 30, label: L('Bei etwa 30 s', 'At about 30 s') },
          { value: 60, label: L('Bei etwa 60 s', 'At about 60 s'), why: L('60 s ist die längste Wartezeit. Die grüne Linie lag weiter links.', '60 s is the longest wait. The green line was further to the left.') },
          { value: 0, label: L('Er schwankte bis zum Schluss stark', 'It kept swinging widely until the end'), why: L('Mit tausenden Zahlen ändert er sich kaum noch – schau auf die Zeile unter dem Bild.', 'With thousands of numbers it hardly changes any more – look at the line below the picture.') }
        ],
        answer: 30,
        explain: L(T`<p>Bei 30 s, in der Mitte: Die flache Dichte balanciert genau dort – der Schwerpunkt aus Level 4. Allgemein gilt für \(X \sim U(a, b)\):</p>\[E[X] = \frac{a + b}{2}.\]`,
          T`<p>At 30 s, in the middle: the flat density balances exactly there – the centre of mass from level 4. In general, for \(X \sim U(a, b)\):</p>\[E[X] = \frac{a + b}{2}.\]`)
      },
      {
        type: 'number',
        body: L('<p>Ein Modell für die Preisverbesserung deiner Fills (in Cent): gleichverteilt zwischen −1 und 5. Wie groß ist sie im Mittel?</p>',
          '<p>A model for the price improvement of your fills (in cents): uniform between −1 and 5. How large is it on average?</p>'),
        answer: (-1 + 5) / 2,
        tol: { abs: 0.01, rel: 0 },
        percentHint: false,
        unit: L('Cent', 'cents'),
        mistakes: [
          { value: 3, message: L('3 ist die halbe Länge. Die Mitte liegt eine halbe Länge rechts von −1.', '3 is half the length. The middle lies half a length to the right of −1.') },
          { value: 2.5, message: L('5/2 übersieht die linke Grenze −1.', '5/2 overlooks the left bound −1.') }
        ],
        scaffold: {
          body: L('<p>Wie lang ist die Strecke von −1 bis 5?</p>', '<p>How long is the stretch from −1 to 5?</p>'),
          options: [
            { value: 6, label: '6' },
            { value: 4, label: '4', why: L('5 − 1 vergisst das Minus: 5 − (−1) = 6.', '5 − 1 forgets the minus: 5 − (−1) = 6.') },
            { value: 5, label: '5', why: L('Die Strecke beginnt bei −1, nicht bei 0.', 'The stretch starts at −1, not at 0.') }
          ],
          answer: 6,
          explain: L('Die Mitte liegt eine halbe Länge, also 3, rechts von −1.', 'The middle lies half a length, that is 3, to the right of −1.')
        },
        explain: L(T`<p>\(\tfrac{-1 + 5}{2} = 2\) Cent.</p>`, T`<p>\(\tfrac{-1 + 5}{2} = 2\) cents.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Der Rechner liefert \(U\), gleichverteilt zwischen 0 und 1. Welche Formel ergibt eine gleichverteilte Zahl zwischen 2 und 5?</p>`,
          T`<p>The computer produces \(U\), uniform between 0 and 1. Which formula gives a uniform number between 2 and 5?</p>`),
        options: [
          { value: 'ok', label: T`\(2 + 3U\)` },
          { value: 'scale', label: T`\(5U\)`, why: L(T`\(5U\) landet zwischen 0 und 5 – auch unter 2.`, T`\(5U\) lands between 0 and 5 – also below 2.`) },
          { value: 'wide', label: T`\(2 + 5U\)`, why: L(T`\(2 + 5U\) landet zwischen 2 und 7.`, T`\(2 + 5U\) lands between 2 and 7.`) }
        ],
        answer: 'ok',
        layout: 'grid',
        explain: L(T`<p>\(a + (b - a)\,U\) streckt die Strecke von 0 bis 1 auf die Länge \(b - a\) und schiebt sie nach a. Die Wartezeit \(60 \cdot U\) war der Fall \(a = 0\), \(b = 60\). In Lektion 6 formen wir U in ganz andere Verteilungen um.</p>`,
          T`<p>\(a + (b - a)\,U\) stretches the stretch from 0 to 1 to length \(b - a\) and moves it to a. The waiting time \(60 \cdot U\) was the case \(a = 0\), \(b = 60\). In lesson 6 we turn U into quite different distributions.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Ein anderer Markt hält alle 90 Sekunden eine Auktion ab. Deine Order kommt zu einem zufälligen Zeitpunkt. Wie wahrscheinlich wartet sie <strong>länger als 30 Sekunden</strong>?</p>',
          '<p>Another market holds an auction every 90 seconds. Your order arrives at a random moment. How likely is it to wait <strong>longer than 30 seconds</strong>?</p>'),
        answer: (90 - 30) / 90,
        answerText: L('60/90 = 2/3 ≈ 0,667', '60/90 = 2/3 ≈ 0.667'),
        mistakes: [{ value: 30 / 90, message: L('Das ist die Chance für höchstens 30 Sekunden.', 'That is the chance of at most 30 seconds.') }],
        explain: L(T`<p>\(\tfrac{90 - 30}{90} = \tfrac23 \approx 0{,}667\).</p>`, T`<p>\(\tfrac{90 - 30}{90} = \tfrac23 \approx 0.667\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>X ist gleichverteilt zwischen 3 und einer unbekannten Grenze b und hat den Mittelwert 7. Wie groß ist b?</p>',
          '<p>X is uniform between 3 and an unknown bound b and has mean 7. What is b?</p>'),
        answer: 2 * 7 - 3,
        tol: { abs: 0.01, rel: 0 },
        percentHint: false,
        mistakes: [
          { value: 14, message: L(T`\(\tfrac{3 + b}{2} = 7\) heißt \(3 + b = 14\) – ziehe noch 3 ab.`, T`\(\tfrac{3 + b}{2} = 7\) means \(3 + b = 14\) – now subtract 3.`) },
          { value: 10, message: L('3 + 7 nimmt den Mittelwert als Länge. Die Mitte liegt eine halbe Länge rechts von 3.', '3 + 7 takes the mean as the length. The middle lies half a length to the right of 3.') }
        ],
        explain: L(T`<p>\(\tfrac{3 + b}{2} = 7\), also \(3 + b = 14\) und \(b = 11\). Probe: Die Mitte von 3 und 11 ist 7.</p>`,
          T`<p>\(\tfrac{3 + b}{2} = 7\), so \(3 + b = 14\) and \(b = 11\). Check: the middle of 3 and 11 is 7.</p>`)
      }
    ]
  });

  // ---------- Lesson 4: the exponential distribution ----------

  const expDensity = (lam) => (t) => (t < 0 ? 0 : lam * Math.exp(-lam * t));
  const E1 = Math.exp(-1);
  const P63 = 1 - E1;
  const Q90 = Math.log(10) / 2;
  const MEDIAN_MIN = Math.LN2 / 4;
  const MEDIAN_S = 60 * MEDIAN_MIN;
  const WAIT_MIN = L('Wartezeit t (Minuten)', 'waiting time t (minutes)');

  // Simulated exponential waiting times for a chosen rate against the density λe^(−λt).
  function expSampler(el, api) {
    const TMAX = 3;
    const BINS = 30;
    let lam = 2;
    let samples = [];
    let total = 0;
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('div', { class: 'sim-stats', 'aria-live': 'polite' });
    const seg = SL.ui.segmented({
      label: L('Rate λ (Fills pro Minute)', 'rate λ (fills per minute)'),
      options: [1, 2, 4].map((r) => ({ value: r, label: String(r) })),
      value: lam,
      onChange: (v) => { lam = v; samples = []; draw(); }
    });

    function add(m) {
      for (let i = 0; i < m; i += 1) samples.push(api.rng.exponential(lam));
      total += m;
      draw();
      if (total >= 2000) api.done();
    }

    el.append(h('div', { class: 'sim-buttons' },
      SL.ui.button(L('10 Wartezeiten', '10 waiting times'), () => add(10)),
      SL.ui.button(L('1000 Wartezeiten', '1000 waiting times'), () => add(1000), 'btn-primary')),
    seg.el, box,
    SL.ui.legend([
      { cls: 'c-emp', label: L('Anteil ÷ Breite', 'share ÷ width') },
      { cls: 'c-theory is-line', label: 'λe^(−λt)' },
      { cls: 'c-alt is-line', label: L('Mittelwert 1/λ', 'mean 1/λ') }
    ]),
    stats);

    function draw() {
      const n = samples.length;
      const hist = SL.stats.histogram(samples, 0, TMAX, BINS);
      const heights = hist.counts.map((c) => (n ? c / (n * hist.width) : 0));
      clear(box);
      const chart = SL.Chart(box, { x: [0, TMAX], y: [0, lam * 1.25], height: 200, xLabel: WAIT_MIN });
      chart.hist(hist.edges, heights, { cls: 'c-emp' });
      chart.line(curve(expDensity(lam), 0, TMAX, 240), { cls: 'c-theory' });
      chart.vline(1 / lam, { cls: 'c-alt' });
      if (!n) {
        stats.textContent = L('Noch keine Wartezeit simuliert.', 'No waiting times simulated yet.');
        return;
      }
      const short = samples.filter((t) => t <= 1 / lam).length / n;
      stats.textContent = L(num(n, 0) + ' Wartezeiten; Mittelwert ' + num(SL.stats.mean(samples), 3) + ' min (1/λ = ' + num(1 / lam, 3) + '); kürzer als 1/λ: ' + pct(short, 1),
        num(n, 0) + ' waiting times; mean ' + num(SL.stats.mean(samples), 3) + ' min (1/λ = ' + num(1 / lam, 3) + '); shorter than 1/λ: ' + pct(short, 1));
    }
    draw();
  }

  const expChart = (el) => densityChart(el, {
    f: expDensity(2), domain: [0, 3], x: [0, 3], y: [0, 2.2], height: 160, xLabel: WAIT_MIN,
    shade: [0, 0.5], rules: [{ x: 0.5, cls: 'c-muted', label: 't' }]
  });

  SL.registerCardLesson({
    id: 'w6-exponential',
    area: AREA,
    level: 6,
    order: 4,
    title: L('Die Exponentialverteilung', 'The exponential distribution'),
    minutes: 11,
    cards: [
      {
        type: 'estimate',
        body: L('<p>Fills auf deine Quote kommen im Mittel zweimal pro Minute – also im Schnitt alle 30 Sekunden. Gerade kam einer. Wie wahrscheinlich kommt der nächste <strong>innerhalb von 30 Sekunden</strong>? Schätze.</p>',
          '<p>Fills on your quote arrive twice a minute on average – so every 30 seconds on average. One has just come in. How likely is it that the next one arrives <strong>within 30 seconds</strong>? Estimate.</p>'),
        slider: { label: L('Deine Schätzung', 'Your estimate'), min: 0, max: 100, step: 1, value: 50, format: (v) => v + L(' %', '%') },
        feedback(v) {
          const tip = Math.abs(v - 50) <= 2
            ? L(' Falls du 50 % gewählt hast, weil 30 s der Mittelwert ist: Wir prüfen, ob das stimmt.', ' If you chose 50% because 30 s is the mean: we’ll check whether that holds.')
            : '';
          return L('Deine Schätzung: <strong>' + v + ' %</strong>. In dieser Lektion rechnest du es genau aus.',
            'Your estimate: <strong>' + v + '%</strong>. In this lesson you’ll work it out exactly.') + tip;
        }
      },
      {
        type: 'choice',
        body: L('<p>Bei 2 Fills pro Minute: Wie lange wartest du im Mittel auf den nächsten?</p>', '<p>With 2 fills per minute: how long do you wait for the next one on average?</p>'),
        options: [
          { value: 30, label: L('30 Sekunden', '30 seconds') },
          { value: 120, label: L('2 Minuten', '2 minutes'), why: L('Hohe Rate heißt kurze Wartezeit: 2 pro Minute kommen öfter als einer alle 2 Minuten.', 'A high rate means a short wait: 2 per minute come more often than one every 2 minutes.') },
          { value: 60, label: L('1 Minute', '1 minute'), why: L('Zwei pro Minute heißt: im Schnitt einer pro halbe Minute.', 'Two per minute means: one per half minute on average.') }
        ],
        answer: 30,
        layout: 'grid',
        explain: L(T`<p>Mit der Rate \(\lambda = 2\) pro Minute ist die mittlere Wartezeit \(\tfrac1\lambda = \tfrac12\) Minute \(= 30\) s – das Ergebnis aus Werkzeuge 5.</p>`,
          T`<p>With rate \(\lambda = 2\) per minute the mean waiting time is \(\tfrac1\lambda = \tfrac12\) minute \(= 30\) s – the result from Toolkit 5.</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Wie verteilen sich die Wartezeiten um diesen Mittelwert? Die Simulation nimmt an, dass Fills unabhängig voneinander mit fester Rate kommen. Simuliere mindestens 2000 Wartezeiten. Die Balken zeigen wieder Anteil ÷ Breite. Probiere auch andere Raten \(\lambda\).</p>`,
          T`<p>How do the waiting times spread around this mean? The simulation assumes that fills arrive independently of each other at a fixed rate. Simulate at least 2000 waiting times. The bars show share ÷ width again. Try other rates \(\lambda\) too.</p>`),
        widget: expSampler,
        explain: L('Achte darauf, wo die Balken am höchsten sind.', 'Notice where the bars are highest.')
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`Simuliert wurden mindestens 2000 Wartezeiten zwischen Fills, die unabhängig voneinander mit fester Rate \(\lambda\) kommen (1, 2 oder 4 pro Minute).`,
          T`At least 2000 waiting times between fills were simulated, with fills arriving independently of each other at a fixed rate \(\lambda\) (1, 2 or 4 per minute).`),
        body: L('<p>Welche Wartezeiten kamen am häufigsten vor?</p>', '<p>Which waiting times came up most often?</p>'),
        options: [
          { value: 'short', label: L('Die ganz kurzen, nahe 0', 'The very short ones, near 0') },
          { value: 'mean', label: L('Die um den Mittelwert 1/λ', 'Those around the mean 1/λ'), why: L('Das Histogramm ist bei 0 am höchsten und fällt dann – beim Mittelwert gibt es keinen Buckel.', 'The histogram is highest at 0 and then falls – there is no bump at the mean.') },
          { value: 'even', label: L('Alle etwa gleich häufig', 'All about equally often'), why: L('Das wäre eine Gleichverteilung. Hier fallen die Balken nach rechts ab.', 'That would be a uniform distribution. Here the bars fall off to the right.') }
        ],
        answer: 'short',
        explain: L(T`<p>Die Balken folgen der Kurve \(\lambda e^{-\lambda t}\): Kurze Wartezeiten sind am häufigsten, lange werden immer seltener – kommen aber vor.</p>`,
          T`<p>The bars follow the curve \(\lambda e^{-\lambda t}\): short waits are the most common, long ones get rarer and rarer – but they do happen.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Die Kurve ist die Dichte \(f(t) = \lambda e^{-\lambda t}\) für \(t \ge 0\). Aus Werkzeuge 5 kennst du die Fläche von 0 bis t. Was ist also \(F(t) = P(T \le t)\)?</p>`,
          T`<p>The curve is the density \(f(t) = \lambda e^{-\lambda t}\) for \(t \ge 0\). From Toolkit 5 you know the area from 0 to t. So what is \(F(t) = P(T \le t)\)?</p>`),
        widget: expChart,
        options: [
          { value: 'F', label: T`\(1 - e^{-\lambda t}\)` },
          { value: 'S', label: T`\(e^{-\lambda t}\)`, why: L(T`\(e^{-\lambda t}\) fällt von 1 auf 0, eine Verteilungsfunktion muss aber steigen. Es ist die Fläche rechts von t.`, T`\(e^{-\lambda t}\) falls from 1 to 0, but a distribution function has to rise. It is the area to the right of t.`) },
          { value: 'f', label: T`\(\lambda e^{-\lambda t}\)`, why: L('Das ist die Dichte selbst, nicht die Fläche darunter.', 'That is the density itself, not the area under it.') }
        ],
        answer: 'F',
        explain: L(T`<p>Eine Zufallsvariable T mit dieser Dichte heißt <strong>exponentialverteilt</strong>, kurz \(T \sim \text{Exp}(\lambda)\):</p>\[\begin{aligned} P(T \le t) &= 1 - e^{-\lambda t}, \\ P(T > t) &= e^{-\lambda t}. \end{aligned}\]<p>Das zweite ist die Chance „kein Fill bis t“ aus Werkzeuge 1.</p>`,
          T`<p>A random variable T with this density is called <strong>exponentially distributed</strong>, written \(T \sim \text{Exp}(\lambda)\):</p>\[\begin{aligned} P(T \le t) &= 1 - e^{-\lambda t}, \\ P(T > t) &= e^{-\lambda t}. \end{aligned}\]<p>The second is the chance of “no fill by time t” from Toolkit 1.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Zurück zur Frage vom Anfang, angenommen, die Wartezeit ist exponentialverteilt: \(\lambda = 2\) pro Minute und \(t = 0{,}5\) Minuten. Wie wahrscheinlich kommt der nächste Fill innerhalb von 30 Sekunden?</p>`,
          T`<p>Back to the question from the start, assuming the waiting time is exponentially distributed: \(\lambda = 2\) per minute and \(t = 0.5\) minutes. How likely is it that the next fill arrives within 30 seconds?</p>`),
        widget: expChart,
        answer: P63,
        answerText: L('1 − e^(−1) ≈ ', '1 − e^(−1) ≈ ') + num(P63, 3),
        mistakes: [
          { value: 0.5, message: L('Die Hälfte trifft hier nicht zu – setze in 1 − e^(−λt) ein.', 'Half is not right here – put the numbers into 1 − e^(−λt).') },
          { value: E1, message: L('Das ist P(T > 0,5): kein Fill in 30 Sekunden.', 'That is P(T > 0.5): no fill in 30 seconds.') },
          { value: 1, message: L('λt = 1 ist keine Wahrscheinlichkeit – setze es in 1 − e^(−λt) ein.', 'λt = 1 is not a probability – put it into 1 − e^(−λt).') }
        ],
        scaffold: {
          body: L(T`<p>Wie groß ist \(\lambda t\)?</p>`, T`<p>What is \(\lambda t\)?</p>`),
          options: [
            { value: 1, label: '1' },
            { value: 0.25, label: L('0,25', '0.25'), why: L('Das ist t/λ. Gesucht ist das Produkt λ · t.', 'That is t/λ. The product λ · t is wanted.') },
            { value: 60, label: '60', why: L('Rechne t in Minuten, wie λ: 0,5 Minuten, nicht 30 Sekunden.', 'Measure t in minutes, like λ: 0.5 minutes, not 30 seconds.') }
          ],
          answer: 1,
          explain: L(T`\(\lambda t = 2 \cdot 0{,}5 = 1\).`, T`\(\lambda t = 2 \cdot 0.5 = 1\).`)
        },
        explain: L(T`<p>\(1 - e^{-2 \cdot 0{,}5} = 1 - e^{-1} \approx ${tex(P63, 3)}\). Fast zwei Drittel der Fills kommen schneller als im Mittel – vergleiche mit deiner Schätzung.</p>`,
          T`<p>\(1 - e^{-2 \cdot 0.5} = 1 - e^{-1} \approx ${tex(P63, 3)}\). Almost two thirds of the fills come sooner than the mean – compare with your estimate.</p>`)
      },
      {
        type: 'number',
        given: L('Die Wartezeit bis zum nächsten Fill ist exponentialverteilt: Fills kommen unabhängig voneinander mit fester Rate.',
          'The waiting time until the next fill is exponentially distributed: fills arrive independently of each other at a fixed rate.'),
        body: L(T`<p>Jetzt ist die Rate \(\lambda = 3\) pro Minute. Wie wahrscheinlich kommt in den nächsten <strong>20 Sekunden kein</strong> Fill?</p>`,
          T`<p>Now the rate is \(\lambda = 3\) per minute. How likely is it that <strong>no</strong> fill arrives in the next <strong>20 seconds</strong>?</p>`),
        answer: E1,
        answerText: L('e^(−1) ≈ ', 'e^(−1) ≈ ') + num(E1, 3),
        mistakes: [
          { value: Math.exp(-60), message: L('λ ist pro Minute, t in Sekunden. Rechne zuerst 20 s in Minuten um.', 'λ is per minute, t is in seconds. Convert 20 s to minutes first.') },
          { value: P63, message: L('Das ist die Chance für mindestens einen Fill.', 'That is the chance of at least one fill.') }
        ],
        scaffold: {
          body: L('<p>Wie viele Minuten sind 20 Sekunden?</p>', '<p>How many minutes are 20 seconds?</p>'),
          options: [
            { value: 'third', label: T`\(\tfrac13\)` },
            { value: 'twenty', label: '20', why: L('20 ist die Zahl der Sekunden.', '20 is the number of seconds.') },
            { value: 'fifth', label: L('0,2', '0.2'), why: L('Eine Minute hat 60 Sekunden, nicht 100.', 'A minute has 60 seconds, not 100.') }
          ],
          answer: 'third',
          explain: L(T`\(\tfrac{20}{60} = \tfrac13\), also \(\lambda t = 3 \cdot \tfrac13 = 1\).`, T`\(\tfrac{20}{60} = \tfrac13\), so \(\lambda t = 3 \cdot \tfrac13 = 1\).`)
        },
        explain: L(T`<p>\(t = \tfrac{20}{60} = \tfrac13\) Minute, also \(\lambda t = 1\) und \(P(T > t) = e^{-1} \approx ${tex(E1, 3)}\).</p>`,
          T`<p>\(t = \tfrac{20}{60} = \tfrac13\) minute, so \(\lambda t = 1\) and \(P(T > t) = e^{-1} \approx ${tex(E1, 3)}\).</p>`)
      },
      {
        type: 'choice',
        given: L(T`Die Wartezeiten \(T\) zwischen Fills sind exponentialverteilt mit Rate \(\lambda\).`,
          T`The waiting times \(T\) between fills are exponentially distributed with rate \(\lambda\).`),
        body: L(T`<p>Welcher Anteil aller Wartezeiten ist kürzer als der Mittelwert \(\tfrac1\lambda\)?</p>`,
          T`<p>What share of all waiting times is shorter than the mean \(\tfrac1\lambda\)?</p>`),
        options: [
          { value: 63, label: L('Etwa ' + pct(P63, 0), 'About ' + pct(P63, 0)) },
          { value: 50, label: L('Genau die Hälfte', 'Exactly half'), why: L('Das gilt für symmetrische Verteilungen. Hier liegen die vielen kurzen Wartezeiten links, und die seltenen langen ziehen den Mittelwert nach rechts.', 'That holds for symmetric distributions. Here the many short waits lie on the left, and the rare long ones pull the mean to the right.') },
          { value: 37, label: L('Etwa ' + pct(E1, 0), 'About ' + pct(E1, 0)), why: L('Das ist der Anteil der Wartezeiten, die länger sind als der Mittelwert.', 'That is the share of waits that are longer than the mean.') }
        ],
        answer: 63,
        explain: L(T`<p>\(P(T \le \tfrac1\lambda) = 1 - e^{-1} \approx 63\,\%\) – für jede Rate. Erwartet heißt nicht typisch (Level 4): Der <strong>Median</strong>, den die Hälfte der Wartezeiten unterschreitet, ist \(\tfrac{\ln 2}{\lambda}\) – die Halbwertszeit aus Werkzeuge 2.</p>`,
          T`<p>\(P(T \le \tfrac1\lambda) = 1 - e^{-1} \approx 63\%\) – for every rate. Expected does not mean typical (level 4): the <strong>median</strong>, which half of the waits fall below, is \(\tfrac{\ln 2}{\lambda}\) – the half-life from Toolkit 2.</p>`)
      },
      {
        type: 'choice',
        given: L(T`Die Wartezeit \(T\) bis zum nächsten Fill ist exponentialverteilt (Fills kommen unabhängig mit fester Rate); direkt nach einem Fill kommt der nächste mit Wahrscheinlichkeit \(1 - e^{-1}\), also etwa ${pct(P63, 0)}, innerhalb von 30 Sekunden.`,
          T`The waiting time \(T\) until the next fill is exponentially distributed (fills arrive independently at a fixed rate); right after a fill, the next one arrives within 30 seconds with probability \(1 - e^{-1}\), about ${pct(P63, 0)}.`),
        body: L(T`<p>Du wartest schon 1 Minute ohne Fill, bei \(\lambda = 2\) pro Minute. Wie wahrscheinlich kommt jetzt einer in den nächsten 30 Sekunden?</p>`,
          T`<p>You have already waited 1 minute without a fill, at \(\lambda = 2\) per minute. How likely is it that one arrives in the next 30 seconds?</p>`),
        options: [
          { value: 'same', label: L('Wieder etwa ' + pct(P63, 0) + ' – wie am Anfang', 'About ' + pct(P63, 0) + ' again – as at the start') },
          { value: 'more', label: L('Mehr – ein Fill ist jetzt überfällig', 'More – a fill is overdue by now'), why: L('Das ist der Spielerfehlschluss aus Level 1. Rechne nach: P(T > 1,5 | T > 1).', 'That is the gambler’s fallacy from level 1. Work out P(T > 1.5 | T > 1).') },
          { value: 'less', label: L('Weniger – der Markt ist offenbar gerade ruhig', 'Less – the market is evidently quiet right now'), why: L('In echten Märkten kann das stimmen, weil sich die Rate ändert. Im Modell mit fester Rate λ aber nicht.', 'In real markets that can be true, because the rate changes. But not in the model with a fixed rate λ.') }
        ],
        answer: 'same',
        scaffold: {
          body: L(T`<p>Mit Level 2: \(P(T > 1{,}5 \mid T > 1) = \dfrac{P(T > 1{,}5)}{P(T > 1)} = \dfrac{e^{-3}}{e^{-2}}\). Was ergibt das?</p>`,
            T`<p>With level 2: \(P(T > 1.5 \mid T > 1) = \dfrac{P(T > 1.5)}{P(T > 1)} = \dfrac{e^{-3}}{e^{-2}}\). What does that give?</p>`),
          options: [
            { value: 'a', label: T`\(e^{-1}\)` },
            { value: 'b', label: T`\(e^{-5}\)`, why: L('Beim Teilen werden Exponenten subtrahiert, nicht addiert.', 'When dividing, exponents are subtracted, not added.') },
            { value: 'c', label: L(T`\(e^{-1{,}5}\)`, T`\(e^{-1.5}\)`), why: L('Exponenten: −3 − (−2) = −1.', 'Exponents: −3 − (−2) = −1.') }
          ],
          answer: 'a',
          explain: L(T`Die Chance auf keinen Fill in den nächsten 30 s bleibt also \(e^{-1}\) – wie am Anfang.`, T`So the chance of no fill in the next 30 s stays \(e^{-1}\) – as at the start.`)
        },
        explain: L(T`<p>\(P(T > 1{,}5 \mid T > 1) = e^{-1} = P(T > 0{,}5)\): Die schon gewartete Minute spielt keine Rolle. Diese <strong>Gedächtnislosigkeit</strong> gilt allgemein:</p>\[P(T > s + t \mid T > s) = e^{-\lambda t}.\]<p>Wie bei der geometrischen Verteilung aus Level 5.</p>`,
          T`<p>\(P(T > 1.5 \mid T > 1) = e^{-1} = P(T > 0.5)\): the minute already waited plays no role. This <strong>memorylessness</strong> holds in general:</p>\[P(T > s + t \mid T > s) = e^{-\lambda t}.\]<p>Just like the geometric distribution from level 5.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Bei \(\lambda = 2\) pro Minute: Nach wie vielen Minuten hast du mit 90 % Wahrscheinlichkeit mindestens einen Fill? Löse \(1 - e^{-2t} = 0{,}9\).</p>`,
          T`<p>At \(\lambda = 2\) per minute: after how many minutes do you have at least one fill with 90% probability? Solve \(1 - e^{-2t} = 0.9\).</p>`),
        answer: Q90,
        answerText: L('ln(10)/2 ≈ ', 'ln(10)/2 ≈ ') + num(Q90, 3),
        unit: 'min',
        percentHint: false,
        mistakes: [
          { value: -Math.log(0.9) / 2, message: L('Du hast e^(−2t) = 0,9 gelöst. Richtig ist e^(−2t) = 1 − 0,9 = 0,1.', 'You solved e^(−2t) = 0.9. Correct is e^(−2t) = 1 − 0.9 = 0.1.') },
          { value: Math.log(10), message: L('Teile noch durch λ = 2.', 'Now divide by λ = 2.') },
          { value: 0.45, message: L('0,9/2 behandelt die Kurve wie eine Gerade. Du brauchst den Logarithmus.', '0.9/2 treats the curve like a straight line. You need the logarithm.') }
        ],
        scaffold: {
          body: L(T`<p>Was ist \(e^{-2t}\), wenn \(1 - e^{-2t} = 0{,}9\)?</p>`, T`<p>What is \(e^{-2t}\) if \(1 - e^{-2t} = 0.9\)?</p>`),
          options: [
            { value: 'a', label: L('0,1', '0.1') },
            { value: 'b', label: L('0,9', '0.9'), why: L('0,9 ist 1 − e^(−2t), nicht e^(−2t).', '0.9 is 1 − e^(−2t), not e^(−2t).') },
            { value: 'c', label: L('1,9', '1.9'), why: L(T`\(e^{-2t}\) ist nie größer als 1 – ziehe ab statt zu addieren.`, T`\(e^{-2t}\) is never larger than 1 – subtract instead of adding.`) }
          ],
          answer: 'a',
          explain: L(T`\(e^{-2t} = 0{,}1\). Jetzt den Logarithmus nehmen.`, T`\(e^{-2t} = 0.1\). Now take the logarithm.`)
        },
        explain: L(T`<p>\(e^{-2t} = 0{,}1\), also \(t = \tfrac{-\ln 0{,}1}{2} = \tfrac{\ln 10}{2} \approx ${tex(Q90, 2)}\) Minuten – wie in Werkzeuge 2: \(t = -\ln p / \lambda\).</p>`,
          T`<p>\(e^{-2t} = 0.1\), so \(t = \tfrac{-\ln 0.1}{2} = \tfrac{\ln 10}{2} \approx ${tex(Q90, 2)}\) minutes – as in Toolkit 2: \(t = -\ln p / \lambda\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Fills kommen mit Rate 4 pro Minute. Nach wie vielen <strong>Sekunden</strong> ist die Hälfte aller Wartezeiten vorbei? Gesucht ist t mit \(P(T \le t) = 0{,}5\).</p>`,
          T`<p>Fills arrive at rate 4 per minute. After how many <strong>seconds</strong> is half of all waiting times over? Find t with \(P(T \le t) = 0.5\).</p>`),
        answer: MEDIAN_S,
        answerText: L('60 · ln(2)/4 ≈ ', '60 · ln(2)/4 ≈ ') + num(MEDIAN_S, 2),
        unit: 's',
        percentHint: false,
        mistakes: [
          { value: 15, message: L('15 s ist der Mittelwert 1/λ. Die Hälfte der Wartezeiten ist schon früher vorbei.', '15 s is the mean 1/λ. Half of the waits are over sooner than that.') },
          { value: MEDIAN_MIN, message: L('Das sind Minuten. Gefragt sind Sekunden.', 'That is in minutes. Seconds are wanted.') }
        ],
        explain: L(T`<p>\(e^{-4t} = 0{,}5\), also \(t = \tfrac{\ln 2}{4} \approx ${tex(MEDIAN_MIN, 4)}\) Minuten \(\approx ${tex(MEDIAN_S, 1)}\) s – kürzer als der Mittelwert von 15 s.</p>`,
          T`<p>\(e^{-4t} = 0.5\), so \(t = \tfrac{\ln 2}{4} \approx ${tex(MEDIAN_MIN, 4)}\) minutes \(\approx ${tex(MEDIAN_S, 1)}\) s – shorter than the mean of 15 s.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Fills kommen mit Rate \(\lambda = 0{,}5\) pro Minute. Du wartest schon 3 Minuten. Wie wahrscheinlich kommt auch in den <strong>nächsten 2 Minuten</strong> kein Fill?</p>`,
          T`<p>Fills arrive at rate \(\lambda = 0.5\) per minute. You have already waited 3 minutes. How likely is it that no fill arrives in the <strong>next 2 minutes</strong> either?</p>`),
        answer: Math.exp(-0.5 * 2),
        answerText: L('e^(−1) ≈ ', 'e^(−1) ≈ ') + num(E1, 3),
        mistakes: [
          { value: Math.exp(-0.5 * 5), message: L('Die schon gewarteten 3 Minuten zählen nicht – die Wartezeit ist gedächtnislos.', 'The 3 minutes already waited don’t count – the waiting time is memoryless.') },
          { value: P63, message: L('Das ist die Chance für mindestens einen Fill.', 'That is the chance of at least one fill.') }
        ],
        explain: L(T`<p>Gedächtnislos: \(P(T > 5 \mid T > 3) = e^{-0{,}5 \cdot 2} = e^{-1} \approx ${tex(E1, 3)}\) – als finge das Warten gerade erst an.</p>`,
          T`<p>Memoryless: \(P(T > 5 \mid T > 3) = e^{-0.5 \cdot 2} = e^{-1} \approx ${tex(E1, 3)}\) – as if the wait were only just starting.</p>`)
      }
    ]
  });

  // ---------- Lesson 5: the normal distribution ----------

  const PRICE_SD = 2;
  const PRICE = L('Preisänderung (Cent)', 'price change (cents)');
  const priceNormal = (shades) => (el) => densityChart(el, {
    f: (x) => normalPdf(x, 0, PRICE_SD), x: [-7, 7], y: [0, 0.23], height: 160, xLabel: PRICE,
    xTicks: [-6, -4, -2, 0, 2, 4, 6], yAxis: false, shades
  });
  const LOSS_DAYS = Math.round(1 / (1 - PHI[2]));

  // The price change of a minute as the sum of 12 small moves, each uniform between −1 and 1 cent.
  function sumSampler(el, api) {
    const MOVES = 12;
    const LO = -8;
    const HI = 8;
    const BINS = 32;
    const sums = [];
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('div', { class: 'sim-stats', 'aria-live': 'polite' });

    function add(m) {
      for (let i = 0; i < m; i += 1) {
        let s = 0;
        for (let k = 0; k < MOVES; k += 1) s += api.rng.between(-1, 1);
        sums.push(s);
      }
      draw();
      if (sums.length >= 3000) api.done();
    }

    el.append(h('div', { class: 'sim-buttons' },
      SL.ui.button(L('1 Minute', '1 minute'), () => add(1)),
      SL.ui.button(L('1000 Minuten', '1000 minutes'), () => add(1000), 'btn-primary')),
    box,
    SL.ui.legend([{ cls: 'c-emp', label: L('Anteil ÷ Breite', 'share ÷ width') }, { cls: 'c-theory is-line', label: L('Glockenkurve', 'bell curve') }]),
    stats);

    function draw() {
      const n = sums.length;
      const hist = SL.stats.histogram(sums, LO, HI, BINS);
      const heights = hist.counts.map((c) => (n ? c / (n * hist.width) : 0));
      const top = Math.max(0.26, Math.min(2.1, Math.max(...heights) * 1.05));
      clear(box);
      const chart = SL.Chart(box, { x: [LO, HI], y: [0, top], height: 200, xLabel: PRICE, xTicks: [-6, -4, -2, 0, 2, 4, 6] });
      chart.hist(hist.edges, heights, { cls: 'c-emp' });
      chart.line(curve((x) => normalPdf(x, 0, PRICE_SD), LO, HI, 240), { cls: 'c-theory' });
      chart.vline(-2, { cls: 'c-muted' });
      chart.vline(2, { cls: 'c-muted' });
      if (!n) {
        stats.textContent = L('Noch keine Minute simuliert.', 'No minutes simulated yet.');
        return;
      }
      const in2 = sums.filter((s) => Math.abs(s) <= 2).length / n;
      const in4 = sums.filter((s) => Math.abs(s) <= 4).length / n;
      stats.textContent = L(num(n, 0) + ' Minuten; letzte Änderung ' + num(sums[n - 1], 2) + ' Cent; zwischen −2 und 2: ' + pct(in2, 1) + '; zwischen −4 und 4: ' + pct(in4, 1),
        num(n, 0) + ' minutes; last change ' + num(sums[n - 1], 2) + ' cents; between −2 and 2: ' + pct(in2, 1) + '; between −4 and 4: ' + pct(in4, 1));
    }
    draw();
  }

  // A bell curve with sliders for μ and σ; the start curve stays in grey.
  function normalExplorer(el) {
    let mu = 0;
    let sigma = PRICE_SD;
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('div', { class: 'sim-stats' });
    const muSlider = SL.ui.slider({ label: 'μ', min: -4, max: 4, step: 0.5, value: mu, format: (v) => num(v, 1), onInput: (v) => { mu = v; draw(); } });
    const sdSlider = SL.ui.slider({ label: 'σ', min: 0.5, max: 3, step: 0.25, value: sigma, format: (v) => num(v, 2), onInput: (v) => { sigma = v; draw(); } });
    el.append(muSlider.el, sdSlider.el, box,
      SL.ui.legend([
        { cls: 'c-theory is-line', label: L('deine Glocke', 'your bell') },
        { cls: 'c-muted is-line', label: L('Start: μ = 0, σ = 2', 'start: μ = 0, σ = 2') },
        { cls: 'c-emp', label: L('Fläche von μ − σ bis μ + σ', 'area from μ − σ to μ + σ') }
      ]),
      stats);

    function draw() {
      const f = (x) => normalPdf(x, mu, sigma);
      clear(box);
      const chart = SL.Chart(box, { x: [-10, 10], y: [0, 0.85], height: 190, xTicks: [-8, -4, 0, 4, 8] });
      shadeUnder(chart, f, mu - sigma, mu + sigma, 'c-emp');
      chart.line(curve((x) => normalPdf(x, 0, PRICE_SD), -10, 10, 240), { cls: 'c-muted' });
      chart.line(curve(f, -10, 10, 400), { cls: 'c-theory' });
      stats.textContent = 'μ = ' + num(mu, 1) + '; σ = ' + num(sigma, 2) + L('; Höhe der Spitze ', '; height of the peak ') + num(normalPdf(mu, mu, sigma), 3) + L('; Gesamtfläche 1', '; total area 1');
    }
    draw();
  }

  // N(0, 1) with the bands μ ± σ, μ ± 2σ and μ ± 3σ.
  function ruleChart(el) {
    const label = (v) => (v === 0 ? 'μ' : (v > 0 ? 'μ+' : 'μ−') + (Math.abs(v) === 1 ? '' : Math.abs(v)) + 'σ');
    const f = (x) => normalPdf(x, 0, 1);
    const chart = SL.Chart(chartBox(el), { x: [-3.6, 3.6], y: [0, 0.45], height: 170, xTicks: [-3, -2, -1, 0, 1, 2, 3], xFormat: label, yAxis: false });
    shadeUnder(chart, f, -1, 1, 'c-emp');
    shadeUnder(chart, f, -2, 2, 'c-alt');
    shadeUnder(chart, f, -3, 3, 'c-alt2');
    chart.line(curve(f, -3.6, 3.6, 240), { cls: 'c-theory' });
    el.appendChild(SL.ui.legend([
      { cls: 'c-emp', label: L('68 %: μ ± σ', '68%: μ ± σ') },
      { cls: 'c-alt', label: L('95 %: μ ± 2σ', '95%: μ ± 2σ') },
      { cls: 'c-alt2', label: L('99,7 %: μ ± 3σ', '99.7%: μ ± 3σ') }
    ]));
  }

  SL.registerCardLesson({
    id: 'w6-normal',
    area: AREA,
    level: 6,
    order: 5,
    title: L('Die Normalverteilung', 'The normal distribution'),
    minutes: 11,
    cards: [
      {
        type: 'predict',
        body: L('<p>In einer Minute macht der Mittelkurs 12 kleine, unabhängige Bewegungen, jede gleichverteilt zwischen −1 und +1 Cent. Die Preisänderung der Minute ist ihre Summe. Welche Form hat das Histogramm vieler solcher Minuten?</p>',
          '<p>In one minute the mid-price makes 12 small, independent moves, each uniform between −1 and +1 cent. The price change of the minute is their sum. What shape does the histogram of many such minutes have?</p>'),
        options: [
          { value: 'flat', label: L('Flach, wie jede einzelne Bewegung', 'Flat, like each single move'), why: L('Dann wären ±12 Cent so häufig wie 0 – dafür müssten alle 12 Bewegungen in dieselbe Richtung gehen.', 'Then ±12 cents would be as common as 0 – but for that all 12 moves would have to go the same way.') },
          { value: 'bell', label: L('Eine Glocke: in der Mitte hoch, zu den Seiten flach auslaufend', 'A bell: high in the middle, tailing off to the sides'), why: L('Ein starker Tipp – gleich siehst du es.', 'A strong guess – you’ll see it in a moment.') },
          { value: 'spike', label: L('Fast alles genau bei 0, weil sich die Bewegungen aufheben', 'Almost everything exactly at 0, because the moves cancel out'), why: L('Sie heben sich oft teilweise auf – aber selten ganz.', 'They often partly cancel – but rarely completely.') }
        ],
        explain: L('<p>Probiere es aus.</p>', '<p>Try it out.</p>')
      },
      {
        type: 'sim',
        body: L('<p>Simuliere mindestens 3000 Minuten. Die blauen Balken zeigen wieder Anteil ÷ Breite, die orange Linie ist eine Glockenkurve. Die Zeile unter dem Bild zählt mit, wie viele Minuten zwischen −2 und 2 Cent lagen.</p>',
          '<p>Simulate at least 3000 minutes. The blue bars show share ÷ width again, the orange line is a bell curve. The line below the picture counts how many minutes landed between −2 and 2 cents.</p>'),
        widget: sumSampler,
        explain: L('Eine Glocke – obwohl jede einzelne Bewegung flach verteilt ist.', 'A bell – even though each single move is spread out flat.')
      },
      {
        type: 'choice',
        replay: true,
        given: L('Simuliert wurden mindestens 3000 Minuten; die Preisänderung einer Minute ist die Summe von 12 kleinen, unabhängigen Bewegungen, jede gleichverteilt zwischen −1 und +1 Cent.',
          'At least 3000 minutes were simulated; the price change of a minute is the sum of 12 small, independent moves, each uniform between −1 and +1 cent.'),
        body: L('<p>Ungefähr welcher Anteil der Minuten lag zwischen −2 und 2 Cent?</p>', '<p>Roughly what share of the minutes landed between −2 and 2 cents?</p>'),
        options: [
          { value: 'two3', label: L('Etwa zwei Drittel (68 %)', 'About two thirds (68%)') },
          { value: 'half', label: L('Etwa die Hälfte', 'About half'), why: L('Schau in die Zeile unter dem Bild – es ist mehr.', 'Look at the line below the picture – it is more.') },
          { value: 'most', label: L('Fast alle (95 %)', 'Almost all (95%)'), why: L('Das ist ungefähr der Anteil zwischen −4 und 4 Cent.', 'That is roughly the share between −4 and 4 cents.') }
        ],
        answer: 'two3',
        explain: L('<p>Etwa 68 %, und zwischen −4 und 4 Cent etwa 95 %. Diese Zahlen begegnen dir gleich wieder.</p>', '<p>About 68%, and between −4 and 4 cents about 95%. You’ll meet these numbers again shortly.</p>')
      },
      {
        type: 'choice',
        body: L(T`<p>Die Glockenkurve heißt <strong>Normalverteilung</strong> \(N(\mu, \sigma^2)\). Sie hat zwei Regler: die Mitte \(\mu\) und die Standardabweichung \(\sigma\) aus Level 5 (\(\sigma^2\) ist die Varianz). Probiere beide aus. Was bewirkt ein größeres \(\sigma\)?</p>`,
          T`<p>The bell curve is called the <strong>normal distribution</strong> \(N(\mu, \sigma^2)\). It has two dials: the centre \(\mu\) and the standard deviation \(\sigma\) from level 5 (\(\sigma^2\) is the variance). Try both. What does a larger \(\sigma\) do?</p>`),
        widget: normalExplorer,
        options: [
          { value: 'wide', label: L('Die Glocke wird breiter und flacher', 'The bell gets wider and flatter') },
          { value: 'shift', label: L('Die Glocke wandert nach rechts', 'The bell moves to the right'), why: L('Das macht μ: Es verschiebt die Mitte.', 'That is what μ does: it shifts the centre.') },
          { value: 'tall', label: L('Die Glocke wird breiter und höher', 'The bell gets wider and taller'), why: L('Die Fläche bleibt immer 1. Wird die Glocke breiter, muss sie flacher werden.', 'The area always stays 1. If the bell gets wider, it has to get flatter.') }
        ],
        answer: 'wide',
        explain: L(T`<p>\(\mu\) verschiebt, \(\sigma\) streckt, die Fläche bleibt 1. Die Preisänderungen eben waren ungefähr \(N(0, 2^2)\): Mitte 0, Standardabweichung 2 Cent.</p>`,
          T`<p>\(\mu\) shifts, \(\sigma\) stretches, the area stays 1. The price changes just now were roughly \(N(0, 2^2)\): centre 0, standard deviation 2 cents.</p>`)
      },
      {
        type: 'info',
        title: L('Die 68–95–99,7-Regel', 'The 68–95–99.7 rule'),
        body: L(T`<p>Für <em>jede</em> Normalverteilung liegen etwa</p><ul><li>68 % der Werte zwischen \(\mu - \sigma\) und \(\mu + \sigma\),</li><li>95 % zwischen \(\mu - 2\sigma\) und \(\mu + 2\sigma\),</li><li>99,7 % zwischen \(\mu - 3\sigma\) und \(\mu + 3\sigma\).</li></ul><p>Das passt zur Simulation: Mit \(\sigma = 2\) lagen etwa 68 % zwischen −2 und 2 Cent.</p>`,
          T`<p>For <em>every</em> normal distribution, about</p><ul><li>68% of the values lie between \(\mu - \sigma\) and \(\mu + \sigma\),</li><li>95% between \(\mu - 2\sigma\) and \(\mu + 2\sigma\),</li><li>99.7% between \(\mu - 3\sigma\) and \(\mu + 3\sigma\).</li></ul><p>This matches the simulation: with \(\sigma = 2\), about 68% lay between −2 and 2 cents.</p>`),
        widget: ruleChart
      },
      {
        type: 'number',
        body: L(T`<p>Preisänderungen pro Minute sind \(N(0, 2^2)\) Cent. Wie wahrscheinlich liegt eine Änderung zwischen −4 und 4 Cent?</p>`,
          T`<p>Price changes per minute are \(N(0, 2^2)\) cents. How likely is a change between −4 and 4 cents?</p>`),
        widget: priceNormal([[-4, 4]]),
        answer: RULE[1],
        answerText: L('etwa 0,95 (±2σ)', 'about 0.95 (±2σ)'),
        mistakes: [
          { value: RULE[0], message: L('±4 Cent sind ±2σ, nicht ±σ.', '±4 cents is ±2σ, not ±σ.') },
          { value: RULE[2], message: L('±4 Cent sind ±2σ, nicht ±3σ.', '±4 cents is ±2σ, not ±3σ.') }
        ],
        scaffold: {
          body: L('<p>Wie viele Standardabweichungen sind 4 Cent?</p>', '<p>How many standard deviations are 4 cents?</p>'),
          options: [
            { value: 2, label: '2' },
            { value: 4, label: '4', why: L('4 ist der Betrag in Cent. Teile durch σ = 2.', '4 is the amount in cents. Divide by σ = 2.') },
            { value: 1, label: '1', why: L('Eine Standardabweichung sind hier 2 Cent.', 'One standard deviation is 2 cents here.') }
          ],
          answer: 2,
          explain: L('4 Cent = 2σ. Jetzt die Regel anwenden.', '4 cents = 2σ. Now apply the rule.')
        },
        explain: L(T`<p>\(\pm 4\) Cent \(= \pm 2\sigma\), also etwa 95 %.</p>`, T`<p>\(\pm 4\) cents \(= \pm 2\sigma\), so about 95%.</p>`)
      },
      {
        type: 'number',
        given: L(T`Preisänderungen pro Minute sind \(N(0, 2^2)\) Cent: Mitte 0, Standardabweichung 2 Cent.`,
          T`Price changes per minute are \(N(0, 2^2)\) cents: centre 0, standard deviation 2 cents.`),
        body: L('<p>Wie wahrscheinlich steigt der Preis in einer Minute um <strong>mehr als 2 Cent</strong>?</p>', '<p>How likely is it that the price rises by <strong>more than 2 cents</strong> in a minute?</p>'),
        widget: priceNormal([[2, 7]]),
        answer: (1 - RULE[0]) / 2,
        answerText: L('(1 − 0,68)/2 = 0,16', '(1 − 0.68)/2 = 0.16'),
        mistakes: [
          { value: 1 - RULE[0], message: L('Das sind beide Ränder zusammen. Gefragt ist nur der obere.', 'That is both tails together. Only the upper one is wanted.') },
          { value: RULE[0], message: L('Das ist der Anteil innerhalb von ±2 Cent.', 'That is the share within ±2 cents.') },
          { value: RULE[0] / 2, message: L('Das ist das Stück zwischen 0 und 2 Cent.', 'That is the piece between 0 and 2 cents.') }
        ],
        scaffold: {
          body: L('<p>Wie viel liegt außerhalb von −2 bis 2 Cent – auf beiden Seiten zusammen?</p>', '<p>How much lies outside −2 to 2 cents – on both sides together?</p>'),
          options: [
            { value: 32, label: L('32 %', '32%') },
            { value: 68, label: L('68 %', '68%'), why: L('68 % liegen innerhalb.', '68% lie inside.') },
            { value: 16, label: L('16 %', '16%'), why: L('Das ist nur eine Seite.', 'That is only one side.') }
          ],
          answer: 32,
          explain: L('Und die Glocke ist symmetrisch: Auf jeder Seite liegt die Hälfte davon.', 'And the bell is symmetric: half of it lies on each side.')
        },
        explain: L('<p>Außerhalb von ±σ liegen 32 %, wegen der Symmetrie die Hälfte auf jeder Seite: 16 %.</p>', '<p>Outside ±σ lie 32%, and by symmetry half of that on each side: 16%.</p>')
      },
      {
        type: 'choice',
        body: L(T`<p>Ein Kurs ist \(N(100, 5^2)\)-verteilt: Mitte 100 €, Standardabweichung 5 €. Wie viele Standardabweichungen liegt ein Kurs von 110 € über der Mitte?</p>`,
          T`<p>A price is \(N(100, 5^2)\) distributed: centre €100, standard deviation €5. How many standard deviations above the centre is a price of €110?</p>`),
        options: [
          { value: 2, label: '2' },
          { value: 10, label: '10', why: L('10 € ist der Abstand in Euro. Gefragt ist er in Vielfachen von σ = 5 €.', '€10 is the distance in euros. It is wanted in multiples of σ = €5.') },
          { value: 22, label: '22', why: L('110/5 = 22 – zuerst muss die Mitte 100 abgezogen werden.', '110/5 = 22 – the centre 100 has to be subtracted first.') }
        ],
        answer: 2,
        layout: 'grid',
        explain: L(T`<p>\(z = \dfrac{x - \mu}{\sigma} = \dfrac{110 - 100}{5} = 2\). Dieses Umrechnen heißt <strong>Standardisieren</strong>. Standardisiert ist \(Z = \tfrac{X - \mu}{\sigma}\) wieder normalverteilt, mit Mitte 0 und \(\sigma = 1\): die <strong>Standardnormalverteilung</strong> \(N(0, 1)\).</p>`,
          T`<p>\(z = \dfrac{x - \mu}{\sigma} = \dfrac{110 - 100}{5} = 2\). This conversion is called <strong>standardising</strong>. Standardised, \(Z = \tfrac{X - \mu}{\sigma}\) is again normal, with centre 0 and \(\sigma = 1\): the <strong>standard normal distribution</strong> \(N(0, 1)\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Die Verteilungsfunktion von \(Z \sim N(0, 1)\) heißt \(\Phi\) (Phi). Es ist \(\Phi(1) \approx ${tex(PHI[1])}\). Wie wahrscheinlich ist bei \(X \sim N(100, 5^2)\) ein Kurs von höchstens 105 €?</p>`,
          T`<p>The distribution function of \(Z \sim N(0, 1)\) is called \(\Phi\) (phi). We have \(\Phi(1) \approx ${tex(PHI[1])}\). For \(X \sim N(100, 5^2)\), how likely is a price of at most €105?</p>`),
        answer: PHI[1],
        answerText: L('Φ(1) ≈ ', 'Φ(1) ≈ ') + num(PHI[1], 4),
        mistakes: [
          { value: RULE[0], message: L('Das ist der Anteil zwischen 95 und 105 €. Gefragt ist alles unterhalb von 105 €.', 'That is the share between €95 and €105. Everything below €105 is wanted.') },
          { value: 1 - PHI[1], message: L('Das ist P(X > 105).', 'That is P(X > 105).') }
        ],
        scaffold: {
          body: L('<p>Welcher z-Wert gehört zu 105 €?</p>', '<p>Which z-value belongs to €105?</p>'),
          options: [
            { value: 1, label: '1' },
            { value: 5, label: '5', why: L('5 € ist der Abstand in Euro. Teile durch σ = 5.', '€5 is the distance in euros. Divide by σ = 5.') },
            { value: 21, label: '21', why: L('105/5 = 21 – zuerst die Mitte 100 abziehen.', '105/5 = 21 – subtract the centre 100 first.') }
          ],
          answer: 1,
          explain: L(T`\(z = \tfrac{105 - 100}{5} = 1\), also ist \(P(X \le 105) = P(Z \le 1)\).`, T`\(z = \tfrac{105 - 100}{5} = 1\), so \(P(X \le 105) = P(Z \le 1)\).`)
        },
        explain: L(T`<p>\(z = 1\), also \(P(X \le 105) = \Phi(1) \approx ${tex(PHI[1])}\). Das passt zur Regel: 50 % links der Mitte plus 34 % zwischen \(\mu\) und \(\mu + \sigma\).</p>`,
          T`<p>\(z = 1\), so \(P(X \le 105) = \Phi(1) \approx ${tex(PHI[1])}\). This fits the rule: 50% to the left of the centre plus 34% between \(\mu\) and \(\mu + \sigma\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Mit \(\Phi(1{,}5) \approx ${tex(PHI[1.5])}\): Wie wahrscheinlich ist bei \(X \sim N(100, 5^2)\) ein Kurs von höchstens 92,50 €?</p>`,
          T`<p>With \(\Phi(1.5) \approx ${tex(PHI[1.5])}\): for \(X \sim N(100, 5^2)\), how likely is a price of at most €92.50?</p>`),
        answer: 1 - PHI[1.5],
        answerText: L('1 − 0,9332 = 0,0668', '1 − 0.9332 = 0.0668'),
        mistakes: [
          { value: PHI[1.5], message: L('Das ist P(Z ≤ +1,5). 92,50 € liegt unter der Mitte: z = −1,5.', 'That is P(Z ≤ +1.5). €92.50 lies below the centre: z = −1.5.') },
          { value: 2 * (1 - PHI[1.5]), message: L('Das sind beide Ränder. Gefragt ist nur der untere.', 'That is both tails. Only the lower one is wanted.') }
        ],
        scaffold: {
          body: L(T`<p>Es ist \(z = -1{,}5\). Die Glocke ist symmetrisch. Welche Fläche ist genauso groß wie \(P(Z \le -1{,}5)\)?</p>`,
            T`<p>Here \(z = -1.5\). The bell is symmetric. Which area is exactly as large as \(P(Z \le -1.5)\)?</p>`),
          options: [
            { value: 'upper', label: L(T`\(P(Z \ge 1{,}5)\)`, T`\(P(Z \ge 1.5)\)`) },
            { value: 'lower', label: L(T`\(P(Z \le 1{,}5)\)`, T`\(P(Z \le 1.5)\)`), why: L('Das ist fast die ganze Fläche – links von −1,5 liegt nur ein kleiner Rand.', 'That is almost the whole area – only a small tail lies to the left of −1.5.') },
            { value: 'mid', label: L(T`\(P(-1{,}5 \le Z \le 1{,}5)\)`, T`\(P(-1.5 \le Z \le 1.5)\)`), why: L('Das ist die Mitte, nicht der Rand.', 'That is the middle, not the tail.') }
          ],
          answer: 'upper',
          explain: L(T`Also \(P(Z \le -1{,}5) = 1 - \Phi(1{,}5)\).`, T`So \(P(Z \le -1.5) = 1 - \Phi(1.5)\).`)
        },
        explain: L(T`<p>\(z = \tfrac{92{,}5 - 100}{5} = -1{,}5\). Wegen der Symmetrie gilt \(\Phi(-z) = 1 - \Phi(z)\), also \(1 - ${tex(PHI[1.5])} = ${tex(1 - PHI[1.5])}\).</p>`,
          T`<p>\(z = \tfrac{92.5 - 100}{5} = -1.5\). By symmetry, \(\Phi(-z) = 1 - \Phi(z)\), so \(1 - ${tex(PHI[1.5])} = ${tex(1 - PHI[1.5])}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Der Tages-PnL eines Market Makers ist ungefähr \(N(1000, 500^2)\) Euro. Mit \(\Phi(2) \approx ${tex(PHI[2])}\): Wie wahrscheinlich ist ein Verlusttag, also ein PnL unter 0?</p>`,
          T`<p>A market maker’s daily PnL is roughly \(N(1000, 500^2)\) euros. With \(\Phi(2) \approx ${tex(PHI[2])}\): how likely is a losing day, that is, a PnL below 0?</p>`),
        answer: 1 - PHI[2],
        tol: { abs: 0.0025, rel: 0 },
        answerText: L('1 − 0,9772 = 0,0228', '1 − 0.9772 = 0.0228'),
        mistakes: [
          { value: PHI[2], message: L('Das ist die Chance für einen PnL unter 2000 €. 0 liegt unter der Mitte.', 'That is the chance of a PnL below €2000. 0 lies below the centre.') },
          { value: 2 * (1 - PHI[2]), message: L('Das sind beide Ränder. Ein Verlust ist nur der untere.', 'That is both tails. A loss is only the lower one.') }
        ],
        explain: L(T`<p>\(z = \tfrac{0 - 1000}{500} = -2\), also \(P = 1 - \Phi(2) \approx ${tex(1 - PHI[2])}\) – etwa ein Verlusttag in ${LOSS_DAYS} Handelstagen. Vorsicht: Echte PnL-Verteilungen haben oft dickere Ränder als die Glocke, Verlusttage sind dann häufiger.</p>`,
          T`<p>\(z = \tfrac{0 - 1000}{500} = -2\), so \(P = 1 - \Phi(2) \approx ${tex(1 - PHI[2])}\) – about one losing day in ${LOSS_DAYS} trading days. Careful: real PnL distributions often have fatter tails than the bell, so losing days are more frequent.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Minütliche Preisänderungen sind \(N(0, 3^2)\) Cent. Deine Quotes sollen so weit vom Mittelkurs liegen, dass die Änderung in 95 % der Minuten innerhalb von ±w bleibt. Wie groß ist w?</p>`,
          T`<p>Price changes per minute are \(N(0, 3^2)\) cents. Your quotes should be far enough from the mid-price that in 95% of the minutes the change stays within ±w. What is w?</p>`),
        answer: 2 * 3,
        tol: { abs: 0.13, rel: 0 },
        percentHint: false,
        unit: L('Cent', 'cents'),
        mistakes: [
          { value: 3, message: L('±3 Cent ist ±σ – das deckt nur 68 % ab.', '±3 cents is ±σ – that covers only 68%.') },
          { value: 9, message: L('±9 Cent ist ±3σ – das deckt 99,7 % ab.', '±9 cents is ±3σ – that covers 99.7%.') },
          { value: 12, message: L('12 Cent ist die ganze Breite von −6 bis 6. Gefragt ist w in ±w.', '12 cents is the whole width from −6 to 6. The w in ±w is wanted.') }
        ],
        explain: L(T`<p>95 % liegen innerhalb \(\pm 2\sigma = \pm 6\) Cent (genauer \(\pm 1{,}96\,\sigma \approx \pm ${tex(1.96 * 3, 2)}\) Cent).</p>`,
          T`<p>95% lie within \(\pm 2\sigma = \pm 6\) cents (more precisely \(\pm 1.96\,\sigma \approx \pm ${tex(1.96 * 3, 2)}\) cents).</p>`)
      }
    ]
  });

  // ---------- Lesson 6: simulating with random numbers ----------

  // [0, 1] cut into three pieces for small, medium and large orders, with U = 0.86 marked.
  function piecesChart(el) {
    const chart = SL.Chart(chartBox(el), { x: [0, 1], y: [0, 1], height: 100, xTicks: [0, 0.5, 0.8, 1], yAxis: false, grid: false, margin: { left: 16, right: 16 } });
    chart.hist([0, 0.5], [1], { cls: 'c-emp' });
    chart.hist([0.5, 0.8], [1], { cls: 'c-alt' });
    chart.hist([0.8, 1], [1], { cls: 'c-alt2' });
    chart.text(0.25, 0.5, L('klein', 'small'), { anchor: 'middle' });
    chart.text(0.65, 0.5, L('mittel', 'medium'), { anchor: 'middle' });
    chart.text(0.9, 0.5, L('groß', 'large'), { anchor: 'middle' });
    chart.vline(0.86, { cls: 'c-theory', label: 'U' });
  }

  // Inversion: U on the height, across to F(t) = 1 − e^(−t), down to t; the t values build the density.
  function inversionWidget(el, api) {
    const LAM = 1;
    const TMAX = 4;
    const BINS = 20;
    const W = TMAX / BINS;
    const F = (t) => 1 - Math.exp(-LAM * t);
    const counts = new Array(BINS).fill(0);
    const recent = [];
    let total = 0;
    const topBox = h('div', { class: 'chart-wrap' });
    const histBox = h('div', { class: 'chart-wrap' });
    const stats = h('div', { class: 'sim-stats', 'aria-live': 'polite' });

    function add(m) {
      for (let i = 0; i < m; i += 1) {
        const u = api.rng.uniform();
        const t = -Math.log(1 - u) / LAM;
        recent.push({ u, t });
        if (recent.length > 30) recent.shift();
        if (t < TMAX) counts[Math.floor(t / W)] += 1;
        total += 1;
      }
      draw();
      if (total >= 2000) api.done();
    }

    el.append(h('div', { class: 'sim-buttons' },
      SL.ui.button(L('1 Zahl', '1 number'), () => add(1)),
      SL.ui.button(L('1000 Zahlen', '1000 numbers'), () => add(1000), 'btn-primary')),
    h('div', { class: 'chart-title' }, L('U auf der Höhe → waagerecht zu F → senkrecht hinunter zu t', 'U on the height → across to F → straight down to t')), topBox,
    h('div', { class: 'chart-title' }, L('Histogramm der t-Werte und Dichte e^(−t)', 'histogram of the t values and density e^(−t)')), histBox,
    stats);

    function draw() {
      const last = recent[recent.length - 1];
      clear(topBox);
      const top = SL.Chart(topBox, { x: [0, TMAX], y: [0, 1], height: 190, xLabel: 't', yTicks: [0, 0.25, 0.5, 0.75, 1] });
      top.line(curve(F, 0, TMAX, 200), { cls: 'c-theory' });
      top.dots(recent.map((p) => [0.04, p.u]), { cls: 'c-emp', r: 2.5 });
      top.marks(recent.map((p) => p.t).filter((t) => t <= TMAX), { cls: 'c-emp', lo: 0, hi: 0.05 });
      if (last) {
        const end = Math.min(last.t, TMAX);
        top.segments([{ x1: 0, x2: end, y: last.u, cls: 'c-alt' }]);
        if (last.t <= TMAX) top.marks([last.t], { cls: 'c-alt', lo: 0, hi: last.u });
        top.dots([[end, last.u]], { cls: 'c-alt', r: 4.5 });
      }
      clear(histBox);
      const heights = counts.map((c) => (total ? c / (total * W) : 0));
      const yTop = Math.max(1.1, Math.min(6, Math.max(...heights) * 1.05));
      const hist = SL.Chart(histBox, { x: [0, TMAX], y: [0, yTop], height: 160, xLabel: 't' });
      hist.hist(counts.map((_, i) => i * W).concat([TMAX]), heights, { cls: 'c-emp' });
      hist.line(curve((t) => LAM * Math.exp(-LAM * t), 0, TMAX, 200), { cls: 'c-theory' });
      stats.textContent = last
        ? L('Letzte Zahl: U = ' + num(last.u, 3) + ' → t = −ln(1 − U) = ' + num(last.t, 3) + '; ' + num(total, 0) + ' Zahlen',
          'Last number: U = ' + num(last.u, 3) + ' → t = −ln(1 − U) = ' + num(last.t, 3) + '; ' + num(total, 0) + ' numbers')
        : L('Noch keine Zahl gezogen.', 'No numbers drawn yet.');
    }
    draw();
  }

  const HALF_T = Math.LN2 / 2;
  const SIM_T = -Math.log(0.2) / 0.5;
  // The random numbers U of card 1, restated for later cards (without the final full stop).
  const U_GIVEN = L(T`Der Rechner erzeugt Zufallszahlen \(U\), gleichverteilt zwischen 0 und 1`,
    T`The computer produces random numbers \(U\), uniform between 0 and 1`);

  SL.registerCardLesson({
    id: 'w6-simulieren',
    area: AREA,
    level: 6,
    order: 6,
    title: L('Simulieren mit Zufallszahlen', 'Simulating with random numbers'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L('<p>Ein Rechner kann im Kern nur eines: gleichverteilte Zufallszahlen U zwischen 0 und 1 erzeugen. Market-Making-Simulationen brauchen aber exponentielle Wartezeiten und normalverteilte Preise. Was vermutest du – wie kommt man von U zu einer Wartezeit?</p>',
          '<p>At its core a computer can do only one thing: produce uniform random numbers U between 0 and 1. Market-making simulations, however, need exponential waiting times and normal prices. What do you think – how do you get from U to a waiting time?</p>'),
        options: [
          { value: 'formula', label: L('Man setzt U in eine passende Formel ein', 'You put U into a suitable formula'), why: L('Genau darum geht es in dieser Lektion.', 'That is exactly what this lesson is about.') },
          { value: 'other', label: L('Man braucht einen ganz anderen Zufallsgenerator', 'You need a completely different random generator'), why: L('Nicht nötig – eine Formel genügt, wie du gleich siehst.', 'Not necessary – a formula is enough, as you’ll see shortly.') },
          { value: 'reject', label: L('Man zieht so lange, bis zufällig eine passende Zahl kommt', 'You keep drawing until a suitable number turns up'), why: L('Solche Verfahren gibt es tatsächlich (Verwerfungsmethode). Für Wartezeiten geht es aber direkter.', 'Such methods really exist (rejection sampling). For waiting times there is a more direct way, though.') }
        ],
        explain: L('<p>Wir beginnen mit einer einfacheren Aufgabe: einer Order, die mit 30 % ein Kauf ist.</p>', '<p>We start with a simpler task: an order that is a buy with 30%.</p>')
      },
      {
        type: 'choice',
        given: U_GIVEN + '.',
        body: L('<p>Du willst eine Order simulieren, die mit 30 % ein Kauf und mit 70 % ein Verkauf ist. Welche Regel passt?</p>',
          '<p>You want to simulate an order that is a buy with 30% and a sell with 70%. Which rule fits?</p>'),
        options: [
          { value: 'lt3', label: L('Kauf, wenn U < 0,3', 'Buy if U < 0.3') },
          { value: 'lt7', label: L('Kauf, wenn U < 0,7', 'Buy if U < 0.7'), why: L('U < 0,7 passiert in 70 % der Fälle – das wäre die Regel für den Verkauf.', 'U < 0.7 happens in 70% of cases – that would be the rule for the sell.') },
          { value: 'eq3', label: L('Kauf, wenn U = 0,3', 'Buy if U = 0.3'), why: L('Ein einzelner Wert hat die Wahrscheinlichkeit 0 (Lektion 1) – es gäbe nie einen Kauf.', 'A single value has probability 0 (lesson 1) – there would never be a buy.') }
        ],
        answer: 'lt3',
        explain: L(T`<p>\(P(U < 0{,}3) = 0{,}3\): Die Länge des Stücks ist seine Wahrscheinlichkeit (Lektion 3).</p>`, T`<p>\(P(U < 0.3) = 0.3\): the length of the piece is its probability (lesson 3).</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Drei Ordergrößen: klein mit 50 %, mittel mit 30 %, groß mit 20 %. Wir teilen die Strecke von 0 bis 1: klein bis 0,5, mittel bis 0,8, groß bis 1. Welche Größe erzeugt U = 0,86?</p>',
          '<p>Three order sizes: small with 50%, medium with 30%, large with 20%. We cut the stretch from 0 to 1: small up to 0.5, medium up to 0.8, large up to 1. Which size does U = 0.86 produce?</p>'),
        widget: piecesChart,
        options: [
          { value: 'large', label: L('groß', 'large') },
          { value: 'medium', label: L('mittel', 'medium'), why: L('Mittel reicht von 0,5 bis 0,8 – 0,86 liegt darüber.', 'Medium runs from 0.5 to 0.8 – 0.86 lies above it.') },
          { value: 'small', label: L('klein', 'small'), why: L('Klein gehört zu U unter 0,5.', 'Small belongs to U below 0.5.') }
        ],
        answer: 'large',
        layout: 'grid',
        explain: L('<p>Groß. Die Schnittstellen sind die aufgesammelten Wahrscheinlichkeiten 0,5 und 0,5 + 0,3 = 0,8 – also die Werte der Verteilungsfunktion F. Die Regel: Wähle den Wert, bei dem F die Höhe U erreicht.</p>',
          '<p>Large. The cut points are the accumulated probabilities 0.5 and 0.5 + 0.3 = 0.8 – that is, the values of the distribution function F. The rule: choose the value at which F reaches the height U.</p>')
      },
      {
        type: 'sim',
        body: L(T`<p>Dieselbe Regel für Wartezeiten mit \(\lambda = 1\): Ziehe U, gehe auf der Höhe U waagerecht zur Kurve \(F(t) = 1 - e^{-t}\) und dann senkrecht hinunter. Dort liegt die Wartezeit t. Probiere einzelne Zahlen und ziehe dann mindestens 2000.</p>`,
          T`<p>The same rule for waiting times with \(\lambda = 1\): draw U, go across at height U to the curve \(F(t) = 1 - e^{-t}\) and then straight down. That is where the waiting time t lies. Try single numbers, then draw at least 2000.</p>`),
        widget: inversionWidget,
        explain: L('Die U-Punkte links verteilen sich gleichmäßig über die Höhe. Und die t-Werte?', 'The U dots on the left spread evenly over the height. And the t values?')
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`Simuliert wurden mindestens 2000 Wartezeiten mit \(\lambda = 1\): eine Zufallszahl \(U\), gleichverteilt zwischen 0 und 1, auf der Höhe \(U\) waagerecht zur Kurve \(F(t) = 1 - e^{-t}\), dann senkrecht hinunter zur Wartezeit \(t\).`,
          T`At least 2000 waiting times with \(\lambda = 1\) were simulated: a random number \(U\), uniform between 0 and 1, across at height \(U\) to the curve \(F(t) = 1 - e^{-t}\), then straight down to the waiting time \(t\).`),
        body: L('<p>Wo landeten die meisten t-Werte?</p>', '<p>Where did most of the t values land?</p>'),
        options: [
          { value: 'near0', label: L('Nahe 0, wo F steil ist', 'Near 0, where F is steep') },
          { value: 'even', label: L('Gleichmäßig verteilt, wie die U-Werte', 'Spread evenly, like the U values'), why: L('Schau aufs untere Bild: Die Balken fallen nach rechts ab.', 'Look at the lower picture: the bars fall off to the right.') },
          { value: 'far', label: L('Weit rechts, wo F flach ist', 'Far to the right, where F is flat'), why: L('Wo F flach ist, verteilt sich ein kleines Stück Höhe auf eine lange t-Strecke – dort landen wenige Werte pro Stück.', 'Where F is flat, a small piece of height spreads over a long stretch of t – few values land per piece there.') }
        ],
        answer: 'near0',
        explain: L(T`<p>Wo F steil ist, fängt ein kurzes t-Stück viel Höhe ein – also viele U-Werte. Deshalb folgt das Histogramm der Steigung von F, und die ist die Dichte \(e^{-t}\).</p>`,
          T`<p>Where F is steep, a short piece of t catches a lot of height – so many U values. That is why the histogram follows the slope of F, which is the density \(e^{-t}\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Jetzt von Hand, mit \(\lambda = 2\) und U = 0,5: Löse \(1 - e^{-2t} = 0{,}5\) nach t auf.</p>`,
          T`<p>Now by hand, with \(\lambda = 2\) and U = 0.5: solve \(1 - e^{-2t} = 0.5\) for t.</p>`),
        answer: HALF_T,
        answerText: L('ln(2)/2 ≈ ', 'ln(2)/2 ≈ ') + num(HALF_T, 3),
        percentHint: false,
        mistakes: [
          { value: Math.LN2, message: L('Teile noch durch λ = 2.', 'Now divide by λ = 2.') },
          { value: 0.25, message: L('0,5/2 behandelt F wie eine Gerade. Du brauchst den Logarithmus.', '0.5/2 treats F like a straight line. You need the logarithm.') },
          { value: 2 * Math.LN2, message: L('Durch λ teilen, nicht mit λ multiplizieren.', 'Divide by λ, don’t multiply by it.') }
        ],
        scaffold: {
          body: L(T`<p>Was ist \(e^{-2t}\), wenn \(1 - e^{-2t} = 0{,}5\)?</p>`, T`<p>What is \(e^{-2t}\) if \(1 - e^{-2t} = 0.5\)?</p>`),
          options: [
            { value: 'a', label: L('0,5', '0.5') },
            { value: 'b', label: L('1,5', '1.5'), why: L(T`\(e^{-2t}\) ist nie größer als 1 – ziehe ab statt zu addieren.`, T`\(e^{-2t}\) is never larger than 1 – subtract instead of adding.`) },
            { value: 'c', label: '2', why: L('2 ist λ, nicht der Wert von e^(−2t).', '2 is λ, not the value of e^(−2t).') }
          ],
          answer: 'a',
          explain: L(T`\(e^{-2t} = 0{,}5\), also \(-2t = \ln 0{,}5\).`, T`\(e^{-2t} = 0.5\), so \(-2t = \ln 0.5\).`)
        },
        explain: L(T`<p>\(e^{-2t} = 0{,}5\), also \(t = \tfrac{\ln 2}{2} \approx ${tex(HALF_T, 3)}\) – der Median aus Lektion 4.</p>`,
          T`<p>\(e^{-2t} = 0.5\), so \(t = \tfrac{\ln 2}{2} \approx ${tex(HALF_T, 3)}\) – the median from lesson 4.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Allgemein: Welche Formel löst \(1 - e^{-\lambda t} = u\) nach t auf?</p>`, T`<p>In general: which formula solves \(1 - e^{-\lambda t} = u\) for t?</p>`),
        options: [
          { value: 'inv', label: T`\(t = -\dfrac{\ln(1 - u)}{\lambda}\)` },
          { value: 'times', label: T`\(t = -\lambda \ln(1 - u)\)`, why: L(T`Mit \(\lambda = 2\) und \(u = 0{,}5\) ergäbe das \(2 \ln 2 \approx ${tex(2 * Math.LN2, 2)}\) statt \(${tex(HALF_T, 3)}\).`, T`With \(\lambda = 2\) and \(u = 0.5\) that would give \(2 \ln 2 \approx ${tex(2 * Math.LN2, 2)}\) instead of \(${tex(HALF_T, 3)}\).`) },
          { value: 'fwd', label: T`\(t = 1 - e^{-\lambda u}\)`, why: L('Das setzt u in F ein. Gesucht ist der umgekehrte Weg: von der Höhe zurück zu t.', 'That puts u into F. The reverse way is wanted: from the height back to t.') }
        ],
        answer: 'inv',
        explain: L(T`<p>Das ist die <strong>Umkehrfunktion</strong> \(F^{-1}\) von F. Das Verfahren \(T = F^{-1}(U)\) heißt <strong>Inversionsmethode</strong>.</p>`,
          T`<p>That is the <strong>inverse function</strong> \(F^{-1}\) of F. The method \(T = F^{-1}(U)\) is called <strong>inversion sampling</strong>.</p>`)
      },
      {
        type: 'choice',
        given: U_GIVEN + L(T`; die Inversionsmethode macht daraus die exponentielle Wartezeit \(T = -\ln(1 - U)/\lambda\).`,
          T`; inversion sampling turns them into the exponential waiting time \(T = -\ln(1 - U)/\lambda\).`),
        body: L(T`<p>Oft nimmt man gleich \(U\) statt \(1 - U\): \(T = -\ln(U) / \lambda\). Warum ist das erlaubt?</p>`,
          T`<p>Often U is used directly instead of \(1 - U\): \(T = -\ln(U) / \lambda\). Why is that allowed?</p>`),
        options: [
          { value: 'sym', label: L(T`Weil \(1 - U\) ebenfalls gleichverteilt zwischen 0 und 1 ist`, T`Because \(1 - U\) is uniform between 0 and 1 as well`) },
          { value: 'ln', label: L(T`Weil \(\ln(1 - u) = \ln u\) gilt`, T`Because \(\ln(1 - u) = \ln u\)`), why: L(T`Stimmt nicht: \(\ln 0{,}9 \approx ${tex(Math.log(0.9), 3)}\), aber \(\ln 0{,}1 \approx ${tex(Math.log(0.1), 2)}\).`, T`Not true: \(\ln 0.9 \approx ${tex(Math.log(0.9), 3)}\), but \(\ln 0.1 \approx ${tex(Math.log(0.1), 2)}\).`) },
          { value: 'not', label: L('Es ist nicht erlaubt – die Wartezeiten wären falsch verteilt', 'It is not allowed – the waiting times would have the wrong distribution'), why: L('Jede einzelne Wartezeit ändert sich, ihre Verteilung aber nicht: 1 − U ist genauso gleichverteilt wie U.', 'Each single waiting time changes, but their distribution does not: 1 − U is just as uniform as U.') }
        ],
        answer: 'sym',
        explain: L('<p>Spiegelt man die Strecke von 0 bis 1 an der Mitte, bleibt die Gleichverteilung dieselbe. Also haben beide Formeln dieselbe Verteilung.</p>',
          '<p>Mirroring the stretch from 0 to 1 at its middle leaves the uniform distribution unchanged. So both formulas have the same distribution.</p>')
      },
      {
        type: 'number',
        given: U_GIVEN + '.',
        body: L(T`<p>Warum ist \(T = -\ln U\) (mit \(\lambda = 1\)) exponentialverteilt? Es ist \(T \le 1\) genau dann, wenn \(U \ge e^{-1} \approx ${tex(E1, 3)}\). Wie wahrscheinlich ist das?</p>`,
          T`<p>Why is \(T = -\ln U\) (with \(\lambda = 1\)) exponentially distributed? \(T \le 1\) holds exactly when \(U \ge e^{-1} \approx ${tex(E1, 3)}\). How likely is that?</p>`),
        answer: P63,
        answerText: L('1 − e^(−1) ≈ ', '1 − e^(−1) ≈ ') + num(P63, 3),
        mistakes: [{ value: E1, message: L(T`Das ist \(P(U \le ${tex(E1, 3)})\). Gefragt ist \(U \ge ${tex(E1, 3)}\).`, T`That is \(P(U \le ${tex(E1, 3)})\). The question is about \(U \ge ${tex(E1, 3)}\).`) }],
        scaffold: {
          body: L(T`<p>U ist gleichverteilt. Wie lang ist das Stück von \(${tex(E1, 3)}\) bis 1?</p>`, T`<p>U is uniform. How long is the piece from \(${tex(E1, 3)}\) to 1?</p>`),
          options: [
            { value: 'a', label: T`\(${tex(P63, 3)}\)` },
            { value: 'b', label: T`\(${tex(E1, 3)}\)`, why: L('Das ist das Stück von 0 bis zur Grenze.', 'That is the piece from 0 up to the bound.') },
            { value: 'c', label: '1', why: L('Das ist die ganze Strecke.', 'That is the whole stretch.') }
          ],
          answer: 'a',
          explain: L('Bei der Gleichverteilung ist die Länge die Wahrscheinlichkeit.', 'For the uniform distribution, the length is the probability.')
        },
        explain: L(T`<p>\(P(T \le 1) = 1 - e^{-1}\) – genau \(F(1)\) der Exponentialverteilung. Allgemein ist \(P(-\ln U / \lambda \le t) = P(U \ge e^{-\lambda t}) = 1 - e^{-\lambda t}\). Deshalb funktioniert die Methode.</p>`,
          T`<p>\(P(T \le 1) = 1 - e^{-1}\) – exactly \(F(1)\) of the exponential distribution. In general \(P(-\ln U / \lambda \le t) = P(U \ge e^{-\lambda t}) = 1 - e^{-\lambda t}\). That is why the method works.</p>`)
      },
      {
        type: 'choice',
        given: U_GIVEN + '.',
        body: L(T`<p>Für die Normalverteilung gibt es keine einfache Formel für \(\Phi^{-1}\). Welche Idee aus Lektion 5 liefert trotzdem ungefähr \(N(0, 1)\)-verteilte Zahlen aus U?</p>`,
          T`<p>For the normal distribution there is no simple formula for \(\Phi^{-1}\). Which idea from lesson 5 still turns U into roughly \(N(0, 1)\) numbers?</p>`),
        options: [
          { value: 'sum', label: L('Zwölf Zahlen U addieren und 6 abziehen', 'Add twelve numbers U and subtract 6') },
          { value: 'scale', label: L('Eine Zahl U mit 12 multiplizieren', 'Multiply one number U by 12'), why: L(T`\(12U\) ist gleichverteilt zwischen 0 und 12 – flach, keine Glocke.`, T`\(12U\) is uniform between 0 and 12 – flat, not a bell.`) },
          { value: 'log', label: T`\(-\ln U\)`, why: L('Das ergibt eine Exponentialverteilung – schief, nicht symmetrisch.', 'That gives an exponential distribution – skewed, not symmetric.') }
        ],
        answer: 'sum',
        explain: L('<p>Wie in Lektion 5: Eine Summe vieler gleichverteilter Zahlen ist fast normalverteilt. Mit genau 12 Zahlen und −6 kommen Mittelwert 0 und Standardabweichung 1 heraus. Heutige Programme invertieren Φ meist numerisch.</p>',
          '<p>As in lesson 5: a sum of many uniform numbers is almost normal. With exactly 12 numbers and −6 you get mean 0 and standard deviation 1. Today’s software mostly inverts Φ numerically.</p>')
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Fills auf eine Quote kommen mit Rate 0,5 pro Sekunde. Deine Simulation zieht U = 0,2. Welche Wartezeit in Sekunden ergibt \(t = -\ln(U) / \lambda\)?</p>`,
          T`<p>Fills on a quote arrive at rate 0.5 per second. Your simulation draws U = 0.2. Which waiting time in seconds does \(t = -\ln(U) / \lambda\) give?</p>`),
        answer: SIM_T,
        answerText: L('−ln(0,2)/0,5 ≈ ', '−ln(0.2)/0.5 ≈ ') + num(SIM_T, 3),
        unit: 's',
        percentHint: false,
        mistakes: [
          { value: -Math.log(0.2) * 0.5, message: L('Durch λ teilen, nicht mit λ multiplizieren.', 'Divide by λ, don’t multiply by it.') },
          { value: -Math.log(0.2), message: L('Teile noch durch λ = 0,5.', 'Now divide by λ = 0.5.') },
          { value: -Math.log(0.8) / 0.5, message: L('Das ist −ln(1 − U)/λ – auch eine gültige Wartezeit, aber gefragt war die Formel mit ln U.', 'That is −ln(1 − U)/λ – also a valid waiting time, but the formula with ln U was asked for.') }
        ],
        explain: L(T`<p>\(t = -\tfrac{\ln 0{,}2}{0{,}5} \approx \tfrac{${tex(-Math.log(0.2), 3)}}{0{,}5} \approx ${tex(SIM_T, 2)}\) s.</p>`,
          T`<p>\(t = -\tfrac{\ln 0.2}{0.5} \approx \tfrac{${tex(-Math.log(0.2), 3)}}{0.5} \approx ${tex(SIM_T, 2)}\) s.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Der Spread aus Lektion 2 hat \(F(x) = \tfrac{x^2}{16}\) für \(0 \le x \le 4\) Cent. Mit der Inversionsmethode: Welcher Spread gehört zu U = 0,25? Löse \(F(x) = 0{,}25\).</p>`,
          T`<p>The spread from lesson 2 has \(F(x) = \tfrac{x^2}{16}\) for \(0 \le x \le 4\) cents. With inversion sampling: which spread belongs to U = 0.25? Solve \(F(x) = 0.25\).</p>`),
        answer: Math.sqrt(16 * 0.25),
        tol: { abs: 0.01, rel: 0 },
        percentHint: false,
        unit: L('Cent', 'cents'),
        mistakes: [
          { value: 16 * 0.25, message: L(T`\(x^2 = 4\) – jetzt noch die Wurzel ziehen.`, T`\(x^2 = 4\) – now take the square root.`) },
          { value: 4 * 0.25, message: L('F ist keine Gerade. Löse x²/16 = 0,25.', 'F is not a straight line. Solve x²/16 = 0.25.') },
          { value: spreadF(0.25), message: L('Das ist F(0,25). Gesucht ist der umgekehrte Weg.', 'That is F(0.25). The reverse way is wanted.') }
        ],
        explain: L(T`<p>\(x^2 = 16 \cdot 0{,}25 = 4\), also \(x = 2\) Cent. Allgemein ist \(X = 4\sqrt{U}\) – so simuliert man diesen Spread.</p>`,
          T`<p>\(x^2 = 16 \cdot 0.25 = 4\), so \(x = 2\) cents. In general \(X = 4\sqrt{U}\) – that is how you simulate this spread.</p>`)
      }
    ]
  });

  // ---------- Practice tasks (difficulty 1–3) ----------

  // A number in TeX, negative values in parentheses (for "a − (−b)").
  const paren = (x) => (x < 0 ? '(' + tex(x) + ')' : tex(x));
  // A signed whole number in running text with a proper minus sign.
  const signed = (x) => (x < 0 ? '−' + num(-x) : num(x));
  // "1 Minute" / "2 Minuten" in running text.
  const minutes = (m) => num(m) + ' ' + (m === 1 ? L('Minute', 'minute') : L('Minuten', 'minutes'));
  // k·σ in TeX without the factor 1.
  const kSigma = (k) => (k === 1 ? '' : k) + '\\sigma';

  function uniformInterval(rng) {
    if (rng.bernoulli(0.5)) {
      const period = rng.pick([30, 60, 90, 120]);
      const step = period / 6;
      const i = rng.int(0, 3);
      const j = rng.int(i + 1, Math.min(6, i + 4));
      const c = i * step;
      const d = j * step;
      const p = (d - c) / period;
      return {
        prompt: L(T`<p>Ein Markt hält alle ${period} Sekunden eine Auktion ab. Deine Order kommt zu einem rein zufälligen Zeitpunkt; ihre Wartezeit W ist gleichverteilt zwischen 0 und ${period} s. Wie wahrscheinlich ist \(${c} \le W \le ${d}\)?</p>`,
          T`<p>A market holds an auction every ${period} seconds. Your order arrives at a purely random moment; its waiting time W is uniform between 0 and ${period} s. How likely is \(${c} \le W \le ${d}\)?</p>`),
        answer: p,
        hints: [L('Wahrscheinlichkeit = Länge des Stücks geteilt durch die Gesamtlänge.', 'Probability = length of the piece divided by the total length.')],
        solution: T`\(\tfrac{${d} - ${c}}{${period}} = \tfrac{${d - c}}{${period}} ${eqSign(p, 4)} ${tex(p, 4)}\).`,
        mistakes: keep(p, [
          { value: d - c, message: L('Das ist nur die Länge des Stücks. Teile durch ' + period + '.', 'That is only the length of the piece. Divide by ' + period + '.') },
          { value: d / period, message: L('Das Stück beginnt erst bei ' + c + ' s, nicht bei 0.', 'The piece only starts at ' + c + ' s, not at 0.') }
        ])
      };
    }
    const k = rng.int(2, 5);
    const c = rng.int(-k + 1, k - 1);
    const p = (k - c) / (2 * k);
    return {
      prompt: L(T`<p>Die Abweichung X eines Ausführungspreises vom Mittelkurs (in Cent) ist gleichverteilt zwischen \(-${k}\) und \(${k}\). Wie wahrscheinlich ist \(X > ${tex(c)}\)?</p>`,
        T`<p>The deviation X of an execution price from the mid-price (in cents) is uniform between \(-${k}\) and \(${k}\). How likely is \(X > ${tex(c)}\)?</p>`),
      answer: p,
      hints: [L('Die ganze Strecke ist b − a lang. Welcher Teil davon liegt rechts der Grenze?', 'The whole stretch is b − a long. Which part of it lies to the right of the bound?')],
      solution: T`\(\tfrac{${k} - ${paren(c)}}{${k} - (-${k})} = \tfrac{${k - c}}{${2 * k}} ${eqSign(p, 4)} ${tex(p, 4)}\).`,
      mistakes: keep(p, [
        { value: (k - c) / k, message: L('Die Strecke von −' + k + ' bis ' + k + ' ist ' + 2 * k + ' lang, nicht ' + k + '.', 'The stretch from −' + k + ' to ' + k + ' is ' + 2 * k + ' long, not ' + k + '.') },
        { value: (c + k) / (2 * k), message: L('Das ist P(X ≤ ' + signed(c) + '). Gesucht ist das Stück rechts davon.', 'That is P(X ≤ ' + signed(c) + '). The piece to the right is wanted.') }
      ])
    };
  }

  function uniformMeanTask(rng) {
    const a = rng.int(-4, 4);
    const b = a + rng.int(2, 9);
    const m = (a + b) / 2;
    return {
      prompt: L(T`<p>X ist gleichverteilt zwischen \(${a}\) und \(${b}\). Wie groß ist der Erwartungswert \(E[X]\)?</p>`,
        T`<p>X is uniform between \(${a}\) and \(${b}\). What is the expected value \(E[X]\)?</p>`),
      answer: m,
      tol: { abs: 0.01, rel: 0 },
      percentHint: false,
      hints: [L('Die flache Dichte balanciert genau in der Mitte.', 'The flat density balances exactly in the middle.')],
      solution: T`\(E[X] = \tfrac{${a} + ${paren(b)}}{2} = ${tex(m)}\).`,
      mistakes: keep(m, [
        { value: (b - a) / 2, message: L('Das ist die halbe Länge. Die Mitte liegt eine halbe Länge rechts von a.', 'That is half the length. The middle lies half a length to the right of a.') },
        { value: b / 2, message: L('b/2 übersieht die linke Grenze a.', 'b/2 overlooks the left bound a.') }
      ])
    };
  }

  function expWithin(rng) {
    const combos = [];
    for (const lam of [1, 2, 3, 4]) {
      for (const t of [0.25, 0.5, 1, 1.5]) if (lam * t >= 0.25 && lam * t <= 3) combos.push([lam, t]);
    }
    const [lam, t] = rng.pick(combos);
    const x = lam * t;
    const p = 1 - Math.exp(-x);
    return {
      prompt: L(T`<p>Fills kommen mit Rate \(\lambda = ${lam}\) pro Minute; die Wartezeit T ist exponentialverteilt. Wie wahrscheinlich kommt innerhalb von ${minutes(t)} mindestens ein Fill, also \(P(T \le ${tex(t)})\)?</p>`,
        T`<p>Fills arrive at rate \(\lambda = ${lam}\) per minute; the waiting time T is exponential. How likely is at least one fill within ${minutes(t)}, that is, \(P(T \le ${tex(t)})\)?</p>`),
      answer: p,
      hints: [T`\(P(T \le t) = 1 - e^{-\lambda t}\)`],
      solution: T`\(1 - e^{-${lam} \cdot ${tex(t)}} = 1 - e^{-${tex(x)}} \approx ${tex(p, 4)}\).`,
      mistakes: keep(p, [
        { value: Math.exp(-x), message: L('Das ist P(T > t): kein Fill.', 'That is P(T > t): no fill.') },
        { value: x, message: L('λt ist keine Wahrscheinlichkeit – setze es in 1 − e^(−λt) ein.', 'λt is not a probability – put it into 1 − e^(−λt).') }
      ])
    };
  }

  function densityStrip(rng) {
    const fill = rng.bernoulli(0.5);
    const x0 = fill ? rng.pick([1, 2, 3]) : 0;
    const f = rng.pick([0.25, 0.3, 0.4, 0.8, 1.5]);
    const d = rng.pick([0.02, 0.05, 0.1]);
    const centred = !fill;
    const a = centred ? x0 - d / 2 : x0;
    const b = centred ? x0 + d / 2 : x0 + d;
    const p = f * d;
    const what = fill
      ? L('Die Ausführungszeit X einer Order (in Sekunden)', 'The fill time X of an order (in seconds)')
      : L('Die Preisänderung X der nächsten Sekunde (in Cent)', 'The price change X over the next second (in cents)');
    const per = fill ? L('pro Sekunde', 'per second') : L('pro Cent', 'per cent');
    return {
      prompt: L(T`<p>${what} hat bei ${x0} die Dichte \(f(${x0}) = ${tex(f)}\) ${per}, und die Dichte ändert sich in der Nähe kaum. Wie wahrscheinlich liegt X ungefähr zwischen \(${tex(a, 3)}\) und \(${tex(b, 3)}\)?</p>`,
        T`<p>${what} has density \(f(${x0}) = ${tex(f)}\) ${per} at ${x0}, and the density hardly changes nearby. Roughly how likely does X lie between \(${tex(a, 3)}\) and \(${tex(b, 3)}\)?</p>`),
      answer: p,
      hints: [L(T`Für kurze Stücke, auf denen sich die Dichte kaum ändert, gilt \(P \approx f(x) \cdot \Delta\).`, T`For short pieces on which the density hardly changes, \(P \approx f(x) \cdot \Delta\).`)],
      solution: T`\(f(${x0}) \cdot \Delta = ${tex(f)} \cdot ${tex(d)} = ${tex(p, 4)}\).`,
      mistakes: keep(p, [
        { value: f, message: L('Die Dichte allein ist keine Wahrscheinlichkeit – multipliziere mit der Breite.', 'The density alone is not a probability – multiply by the width.') },
        { value: (f * d) / 2, message: L('Die Breite des Stücks ist ' + num(d) + ', nicht die Hälfte davon.', 'The width of the piece is ' + num(d) + ', not half of it.') }
      ])
    };
  }

  function ruleOfThumb(rng) {
    const price = rng.bernoulli(0.5);
    const mu = price ? rng.pick([50, 100]) : 0;
    const sd = price ? rng.pick([2, 5]) : rng.pick([1.5, 2, 3]);
    const k = rng.int(1, 3);
    const lo = mu - k * sd;
    const hi = mu + k * sd;
    const p = RULE[k - 1];
    const what = price ? L('Ein Kurs X (in Euro)', 'A price X (in euros)') : L('Die Preisänderung X einer Minute (in Cent)', 'The price change X over a minute (in cents)');
    return {
      prompt: L(T`<p>${what} ist normalverteilt mit \(\mu = ${tex(mu)}\) und \(\sigma = ${tex(sd)}\). Wie wahrscheinlich ist \(${tex(lo)} \le X \le ${tex(hi)}\)? Nutze die 68–95–99,7-Regel.</p>`,
        T`<p>${what} is normal with \(\mu = ${tex(mu)}\) and \(\sigma = ${tex(sd)}\). How likely is \(${tex(lo)} \le X \le ${tex(hi)}\)? Use the 68–95–99.7 rule.</p>`),
      answer: p,
      hints: [L('Wie viele Standardabweichungen liegen die Grenzen von μ entfernt?', 'How many standard deviations from μ are the bounds?')],
      solution: L(T`Die Grenzen sind \(${tex(mu)} \pm ${k} \cdot ${tex(sd)}\), also \(\mu \pm ${kSigma(k)}\): etwa ${pct(p, k === 3 ? 1 : 0)}.`,
        T`The bounds are \(${tex(mu)} \pm ${k} \cdot ${tex(sd)}\), that is \(\mu \pm ${kSigma(k)}\): about ${pct(p, k === 3 ? 1 : 0)}.`),
      mistakes: RULE.filter((_, i) => i !== k - 1).map((v) => ({ value: v, message: L('Zähle, wie viele σ die Grenzen von μ entfernt sind.', 'Count how many σ the bounds are away from μ.') }))
    };
  }

  function expNoFillUnits(rng) {
    const combos = [];
    for (const lam of [2, 3, 4, 6]) {
      for (const s of [10, 15, 20, 30, 45]) if ((lam * s) / 60 >= 0.25 && (lam * s) / 60 <= 3) combos.push([lam, s]);
    }
    const [lam, s] = rng.pick(combos);
    const x = (lam * s) / 60;
    const p = Math.exp(-x);
    return {
      prompt: L(T`<p>Fills kommen mit Rate \(\lambda = ${lam}\) pro Minute. Wie wahrscheinlich kommt in den nächsten <strong>${s} Sekunden</strong> kein Fill?</p>`,
        T`<p>Fills arrive at rate \(\lambda = ${lam}\) per minute. How likely is it that no fill arrives in the next <strong>${s} seconds</strong>?</p>`),
      answer: p,
      hints: [L('Rechne die Zeit in Minuten um, wie λ.', 'Convert the time to minutes, like λ.'), T`\(P(T > t) = e^{-\lambda t}\)`],
      solution: L(T`\(t = \tfrac{${s}}{60}\) Minuten, also \(\lambda t ${eqSign(x, 4)} ${tex(x, 4)}\) und \(e^{-\lambda t} \approx ${tex(p, 4)}\).`,
        T`\(t = \tfrac{${s}}{60}\) minutes, so \(\lambda t ${eqSign(x, 4)} ${tex(x, 4)}\) and \(e^{-\lambda t} \approx ${tex(p, 4)}\).`),
      mistakes: keep(p, [
        { value: Math.exp(-lam * s), message: L('λ ist pro Minute, die Zeit in Sekunden. Rechne zuerst um.', 'λ is per minute, the time is in seconds. Convert first.') },
        { value: 1 - p, message: L('Das ist die Chance für mindestens einen Fill.', 'That is the chance of at least one fill.') }
      ])
    };
  }

  function cdfFormula(rng) {
    let c, a, b, F, p;
    do { // drawn again when the probability happens to repeat a bound (0.5 for 0.5 < X ≤ 1.5 on [0, 2])
      c = rng.pick([2, 4, 5, 10]);
      const i = rng.int(0, 3);
      let j = rng.int(i + 1, 4);
      if (i === 0 && j === 4) j = 3;
      a = (i * c) / 4;
      b = (j * c) / 4;
      F = (x) => (x * x) / (c * c);
      p = F(b) - F(a);
    } while ([a, b].some((x) => SL.ui.isCorrect(x, { answer: p })));
    const what = rng.bernoulli(0.5) ? L('Der Spread X (in Cent)', 'The spread X (in cents)') : L('Die Wartezeit X (in Minuten)', 'The waiting time X (in minutes)');
    return {
      prompt: L(T`<p>${what} hat die Verteilungsfunktion \(F(x) = \tfrac{x^2}{${c * c}}\) für \(0 \le x \le ${c}\). Wie wahrscheinlich ist \(${tex(a)} < X \le ${tex(b)}\)?</p>`,
        T`<p>${what} has the distribution function \(F(x) = \tfrac{x^2}{${c * c}}\) for \(0 \le x \le ${c}\). How likely is \(${tex(a)} < X \le ${tex(b)}\)?</p>`),
      answer: p,
      hints: [T`\(P(a < X \le b) = F(b) - F(a)\)`],
      solution: T`\(F(${tex(b)}) - F(${tex(a)}) = \tfrac{${tex(b * b)}}{${c * c}} - \tfrac{${tex(a * a)}}{${c * c}} ${eqSign(p, 4)} ${tex(p, 4)}\).`,
      mistakes: keep(p, [
        { value: F(b), message: L('Das ist F(b). Ziehe noch F(a) ab.', 'That is F(b). You still have to subtract F(a).') },
        { value: (b - a) / c, message: L('Das gälte, wenn F eine Gerade wäre. Setze die Grenzen in F ein.', 'That would hold if F were a straight line. Put the bounds into F.') },
        { value: F(b) + F(a), message: L('F(a) wird abgezogen, nicht addiert.', 'F(a) is subtracted, not added.') }
      ])
    };
  }

  function normalUpper(rng) {
    const z = rng.pick([0.5, 1, 1.5, 2]);
    const phi = PHI[z];
    const price = rng.bernoulli(0.5);
    const mu = price ? rng.pick([50, 100, 200]) : 0;
    const sd = price ? rng.pick([2, 4, 5]) : rng.pick([1, 2, 4]);
    const x = mu + z * sd;
    const p = 1 - phi;
    const what = price ? L('Ein Kurs X (in Euro)', 'A price X (in euros)') : L('Die Preisänderung X einer Minute (in Cent)', 'The price change X over a minute (in cents)');
    return {
      prompt: L(T`<p>${what} ist \(N(${mu}, ${sd}^2)\)-verteilt. Mit \(\Phi(${tex(z)}) \approx ${tex(phi)}\): Wie wahrscheinlich ist \(X > ${tex(x)}\)?</p>`,
        T`<p>${what} is \(N(${mu}, ${sd}^2)\) distributed. With \(\Phi(${tex(z)}) \approx ${tex(phi)}\): how likely is \(X > ${tex(x)}\)?</p>`),
      answer: p,
      hints: [L(T`Standardisiere: \(z = \tfrac{x - \mu}{\sigma}\).`, T`Standardise: \(z = \tfrac{x - \mu}{\sigma}\).`), L(T`\(P(X > x) = 1 - \Phi(z)\)`, T`\(P(X > x) = 1 - \Phi(z)\)`)],
      solution: L(T`\(z = \tfrac{${tex(x)} - ${mu}}{${sd}} = ${tex(z)}\), also \(P(X > ${tex(x)}) = 1 - \Phi(${tex(z)}) \approx 1 - ${tex(phi)} = ${tex(p)}\).`,
        T`\(z = \tfrac{${tex(x)} - ${mu}}{${sd}} = ${tex(z)}\), so \(P(X > ${tex(x)}) = 1 - \Phi(${tex(z)}) \approx 1 - ${tex(phi)} = ${tex(p)}\).`),
      mistakes: keep(p, [
        { value: phi, message: L('Das ist P(X ≤ x). Gesucht ist der Rest.', 'That is P(X ≤ x). The rest is wanted.') },
        { value: 2 * p, message: L('Das sind beide Ränder. Gefragt ist nur der obere.', 'That is both tails. Only the upper one is wanted.') }
      ])
    };
  }

  function memorylessTask(rng) {
    const lam = rng.pick([0.5, 1, 2]);
    const s = rng.pick([1, 2, 3, 5]);
    const t = rng.pick([0.5, 1, 2].filter((v) => lam * v >= 0.25 && lam * v <= 2));
    const x = lam * t;
    const none = rng.bernoulli(0.5);
    const p = none ? Math.exp(-x) : 1 - Math.exp(-x);
    const both = none ? Math.exp(-lam * (s + t)) : 1 - Math.exp(-lam * (s + t));
    const waited = minutes(s);
    const next = t === 1 ? L('in der nächsten Minute', 'in the next minute') : L(T`in den nächsten \(${tex(t)}\) Minuten`, T`in the next \(${tex(t)}\) minutes`);
    const formula = (none ? T`e^{-${tex(x)}}` : T`1 - e^{-${tex(x)}}`) + T` \approx ${tex(p, 4)}`;
    return {
      prompt: L(T`<p>Fills kommen mit Rate \(\lambda = ${tex(lam)}\) pro Minute. Du wartest schon ${waited} ohne Fill. Wie wahrscheinlich kommt ${next} ${none ? '<strong>kein</strong> Fill' : '<strong>mindestens ein</strong> Fill'}?</p>`,
        T`<p>Fills arrive at rate \(\lambda = ${tex(lam)}\) per minute. You have already waited ${waited} without a fill. How likely is ${none ? '<strong>no</strong> fill' : '<strong>at least one</strong> fill'} ${next}?</p>`),
      answer: p,
      hints: [L('Die Exponentialverteilung ist gedächtnislos: Nur die kommende Zeit zählt.', 'The exponential distribution is memoryless: only the time to come counts.')],
      solution: L(T`Gedächtnislos: Es zählt nur die kommende Zeit \(t = ${tex(t)}\), also \(\lambda t = ${tex(x)}\) und \(${formula}\).`,
        T`Memoryless: only the time to come, \(t = ${tex(t)}\), counts, so \(\lambda t = ${tex(x)}\) and \(${formula}\).`),
      mistakes: keep(p, [
        { value: both, message: L('Die schon gewartete Zeit (' + waited + ') zählt nicht – die Wartezeit ist gedächtnislos.', 'The time already waited (' + waited + ') does not count – the waiting time is memoryless.') },
        { value: 1 - p, message: L('Das ist das Gegenereignis.', 'That is the complement.') }
      ])
    };
  }

  function whichDistribution(rng) {
    const cases = [
      ['uniform', L('Der Zeitpunkt, zu dem deine Order innerhalb einer Minute ankommt, wenn jeder Moment gleich wahrscheinlich ist', 'The moment within a minute at which your order arrives, if every moment is equally likely')],
      ['uniform', L('Die Wartezeit bis zur nächsten Auktion, wenn genau alle 30 Sekunden eine stattfindet und du zu einem zufälligen Zeitpunkt kommst', 'The wait until the next auction, if one takes place exactly every 30 seconds and you arrive at a random moment')],
      ['exp', L('Die Wartezeit bis zum nächsten Fill, wenn Fills unabhängig voneinander mit fester Rate kommen', 'The wait until the next fill, if fills arrive independently at a fixed rate')],
      ['exp', L('Die Zeit bis zur nächsten Marktorder in einem Modell, in dem schon gewartete Zeit nichts über die restliche Wartezeit verrät', 'The time until the next market order in a model where time already waited reveals nothing about the remaining wait')],
      ['normal', L('Die Preisänderung über einen Tag als Summe sehr vieler kleiner, unabhängiger Bewegungen', 'The price change over a day as the sum of very many small, independent moves')],
      ['normal', L('Der Messfehler einer Uhr, der aus vielen kleinen, unabhängigen Störungen entsteht', 'The measurement error of a clock that arises from many small, independent disturbances')]
    ];
    const [answer, text] = rng.pick(cases);
    const options = [
      { value: 'uniform', label: L('Gleichverteilung', 'uniform distribution'), why: L('Gleichverteilt hieße: feste Grenzen, und kein Wert ist bevorzugt.', 'Uniform would mean: fixed bounds, and no value is preferred.') },
      { value: 'exp', label: L('Exponentialverteilung', 'exponential distribution'), why: L('Exponentiell passt zu Wartezeiten bei fester Rate: kurze Werte am häufigsten, gedächtnislos.', 'Exponential fits waiting times at a fixed rate: short values most common, memoryless.') },
      { value: 'normal', label: L('Normalverteilung', 'normal distribution'), why: L('Normal passt zu Summen vieler kleiner, unabhängiger Einflüsse: eine symmetrische Glocke.', 'Normal fits sums of many small, independent influences: a symmetric bell.') }
    ];
    const solution = {
      uniform: L('Gleichverteilung: Der Wert liegt zwischen festen Grenzen, kein Teilstück ist bevorzugt.', 'Uniform distribution: the value lies between fixed bounds, and no sub-piece is preferred.'),
      exp: L('Exponentialverteilung: Wartezeit bei fester Rate, gedächtnislos.', 'Exponential distribution: a waiting time at a fixed rate, memoryless.'),
      normal: L('Normalverteilung: Summe vieler kleiner, unabhängiger Einflüsse.', 'Normal distribution: a sum of many small, independent influences.')
    }[answer];
    return {
      type: 'choice',
      prompt: L('<p>Welche Verteilung passt am besten?</p><p><strong>' + text + '</strong></p>', '<p>Which distribution fits best?</p><p><strong>' + text + '</strong></p>'),
      options,
      answer,
      hints: [L('Feste Grenzen? Warten bei fester Rate? Summe vieler kleiner Teile?', 'Fixed bounds? Waiting at a fixed rate? A sum of many small parts?')],
      solution
    };
  }

  function expQuantile(rng) {
    const lam = rng.pick([2, 3, 4, 6]);
    const p = rng.pick([0.5, 0.75, 0.9, 0.95]);
    const q = 1 - p;
    const tMin = -Math.log(q) / lam;
    const tSec = 60 * tMin;
    return {
      prompt: L(T`<p>Fills kommen mit Rate \(\lambda = ${lam}\) pro Minute. Nach wie vielen <strong>Sekunden</strong> hast du mit ${pct(p, 0)} Wahrscheinlichkeit mindestens einen Fill?</p>`,
        T`<p>Fills arrive at rate \(\lambda = ${lam}\) per minute. After how many <strong>seconds</strong> do you have at least one fill with ${pct(p, 0)} probability?</p>`),
      answer: tSec,
      unit: 's',
      percentHint: false,
      hints: [L(T`Löse \(1 - e^{-\lambda t} = ${tex(p)}\) nach t auf.`, T`Solve \(1 - e^{-\lambda t} = ${tex(p)}\) for t.`), L('λ ist pro Minute – rechne am Ende in Sekunden um.', 'λ is per minute – convert to seconds at the end.')],
      solution: L(T`\(e^{-${lam} t} = ${tex(q)}\), also \(t = \tfrac{-\ln ${tex(q)}}{${lam}} \approx ${tex(tMin, 4)}\) Minuten \(\approx ${tex(tSec, 2)}\) s.`,
        T`\(e^{-${lam} t} = ${tex(q)}\), so \(t = \tfrac{-\ln ${tex(q)}}{${lam}} \approx ${tex(tMin, 4)}\) minutes \(\approx ${tex(tSec, 2)}\) s.`),
      mistakes: keep(tSec, [
        { value: tMin, message: L('Das sind Minuten. Gefragt sind Sekunden.', 'That is in minutes. Seconds are wanted.') },
        { value: (-60 * Math.log(p)) / lam, message: L(T`Du hast \(e^{-\lambda t} = ${tex(p)}\) gelöst. Richtig ist \(e^{-\lambda t} = ${tex(q)}\).`, T`You solved \(e^{-\lambda t} = ${tex(p)}\). Correct is \(e^{-\lambda t} = ${tex(q)}\).`) },
        { value: 60 / lam, message: L('Das ist die mittlere Wartezeit 1/λ.', 'That is the mean waiting time 1/λ.') }
      ])
    };
  }

  function normalBelow(rng) {
    const z = rng.pick([0.5, 1, 1.5, 2]);
    const sd = rng.pick([200, 400, 500, 1000]);
    const mu = z * sd;
    const p = 1 - PHI[z];
    return {
      prompt: L(T`<p>Der Tages-PnL X eines Market Makers ist ungefähr \(N(${mu}, ${sd}^2)\) Euro. Mit \(\Phi(${tex(z)}) \approx ${tex(PHI[z])}\): Wie wahrscheinlich ist ein Verlusttag, also \(X < 0\)?</p>`,
        T`<p>A market maker’s daily PnL X is roughly \(N(${mu}, ${sd}^2)\) euros. With \(\Phi(${tex(z)}) \approx ${tex(PHI[z])}\): how likely is a losing day, that is, \(X < 0\)?</p>`),
      answer: p,
      hints: [L(T`Standardisiere 0: \(z = \tfrac{0 - \mu}{\sigma}\).`, T`Standardise 0: \(z = \tfrac{0 - \mu}{\sigma}\).`), L(T`Symmetrie: \(\Phi(-z) = 1 - \Phi(z)\).`, T`Symmetry: \(\Phi(-z) = 1 - \Phi(z)\).`)],
      solution: L(T`\(z = \tfrac{0 - ${mu}}{${sd}} = -${tex(z)}\), also \(P(X < 0) = \Phi(-${tex(z)}) = 1 - \Phi(${tex(z)}) \approx ${tex(p)}\).`,
        T`\(z = \tfrac{0 - ${mu}}{${sd}} = -${tex(z)}\), so \(P(X < 0) = \Phi(-${tex(z)}) = 1 - \Phi(${tex(z)}) \approx ${tex(p)}\).`),
      mistakes: keep(p, [
        { value: PHI[z], message: L('Φ(z) ist die Fläche links von +z. Die 0 liegt unter der Mitte, ihr z-Wert ist negativ.', 'Φ(z) is the area to the left of +z. 0 lies below the centre, so its z-value is negative.') },
        { value: 0.5, message: L('Die Mitte der Glocke ist μ, nicht 0.', 'The centre of the bell is μ, not 0.') },
        { value: 2 * p, message: L('Das sind beide Ränder. Ein Verlust ist nur der untere.', 'That is both tails. A loss is only the lower one.') }
      ])
    };
  }

  function inversionTask(rng) {
    const lam = rng.pick([0.5, 1, 2, 4]);
    if (rng.bernoulli(0.5)) {
      let u;
      let t;
      do { // not when the waiting time happens to repeat U (−ln 0.3 / 4 ≈ 0.30)
        u = rng.pick([0.1, 0.2, 0.3, 0.6, 0.8]);
        t = -Math.log(u) / lam;
      } while (SL.ui.isCorrect(u, { answer: t }));
      return {
        prompt: L(T`<p>Eine Simulation erzeugt Fill-Wartezeiten mit \(t = -\ln(U) / \lambda\), Rate \(\lambda = ${tex(lam)}\) pro Sekunde. Gezogen wird \(U = ${tex(u)}\). Welche Wartezeit in Sekunden ergibt sich?</p>`,
          T`<p>A simulation produces fill waiting times with \(t = -\ln(U) / \lambda\), rate \(\lambda = ${tex(lam)}\) per second. It draws \(U = ${tex(u)}\). Which waiting time in seconds results?</p>`),
        answer: t,
        unit: 's',
        percentHint: false,
        hints: [L('Setze U ein und teile durch λ.', 'Put in U and divide by λ.')],
        solution: T`\(t = -\tfrac{\ln ${tex(u)}}{${tex(lam)}} \approx \tfrac{${tex(-Math.log(u), 4)}}{${tex(lam)}} \approx ${tex(t, 4)}\) s.`,
        mistakes: keep(t, [
          { value: -Math.log(u) * lam, message: L('Durch λ teilen, nicht mit λ multiplizieren.', 'Divide by λ, don’t multiply by it.') },
          { value: -Math.log(1 - u) / lam, message: L('Das ist −ln(1 − U)/λ – auch gültig, aber gefragt war die Formel mit ln U.', 'That is −ln(1 − U)/λ – also valid, but the formula with ln U was asked for.') },
          { value: -Math.log(u), message: L('Teile noch durch λ.', 'Now divide by λ.') }
        ])
      };
    }
    const t = rng.pick([0.5, 1, 2, 3].filter((v) => lam * v >= 0.25 && lam * v <= 3));
    const x = lam * t;
    const u = Math.exp(-x);
    return {
      prompt: L(T`<p>Eine Simulation erzeugt Wartezeiten mit \(t = -\ln(U) / \lambda\), Rate \(\lambda = ${tex(lam)}\) pro Sekunde. Welches U liefert genau die Wartezeit \(t = ${tex(t)}\) s?</p>`,
        T`<p>A simulation produces waiting times with \(t = -\ln(U) / \lambda\), rate \(\lambda = ${tex(lam)}\) per second. Which U gives exactly the waiting time \(t = ${tex(t)}\) s?</p>`),
      answer: u,
      percentHint: false,
      hints: [L(T`Aus \(t = -\ln(U)/\lambda\) folgt \(-\ln U = \lambda t\).`, T`From \(t = -\ln(U)/\lambda\) it follows that \(-\ln U = \lambda t\).`)],
      solution: L(T`\(-\ln U = \lambda t = ${tex(x)}\), also \(U = e^{-${tex(x)}} \approx ${tex(u, 4)}\).`, T`\(-\ln U = \lambda t = ${tex(x)}\), so \(U = e^{-${tex(x)}} \approx ${tex(u, 4)}\).`),
      mistakes: keep(u, [
        { value: 1 - u, message: L('Das gälte für −ln(1 − U)/λ. Hier ist −ln U = λt.', 'That would hold for −ln(1 − U)/λ. Here −ln U = λt.') },
        { value: Math.exp(-t / lam), message: L('Im Exponenten steht λ · t, nicht t/λ.', 'The exponent is λ · t, not t/λ.') }
      ])
    };
  }

  function quoteWidth(rng) {
    const sd = rng.pick([1.5, 2, 2.5, 3, 4]);
    const k = rng.int(2, 3); // for 68% the answer would just be the given σ
    const w = k * sd;
    const share = pct(RULE[k - 1], k === 3 ? 1 : 0);
    const raw = [{ value: (k + 1) * sd, message: L('Das ist ±' + (k + 1) + 'σ – das deckt mehr ab als ' + share + '.', 'That is ±' + (k + 1) + 'σ – it covers more than ' + share + '.') }];
    const lower = k - 1 === 1 ? '' : String(k - 1);
    if (k > 1) raw.push({ value: (k - 1) * sd, message: L('Das ist ±' + lower + 'σ – das deckt weniger ab als ' + share + '.', 'That is ±' + lower + 'σ – it covers less than ' + share + '.') });
    if (2 * w !== (k + 1) * sd) raw.push({ value: 2 * w, message: L('Das ist die ganze Breite von −w bis w. Gefragt ist w.', 'That is the whole width from −w to w. The w itself is wanted.') });
    return {
      prompt: L(T`<p>Minütliche Preisänderungen sind \(N(0, ${tex(sd)}^2)\) Cent. Du willst Quotes bei ±w um den Mittelkurs so setzen, dass die Änderung in etwa ${share} der Minuten innerhalb von ±w bleibt. Wie groß ist w?</p>`,
        T`<p>Price changes per minute are \(N(0, ${tex(sd)}^2)\) cents. You want to place quotes at ±w around the mid-price so that in about ${share} of the minutes the change stays within ±w. What is w?</p>`),
      answer: w,
      tol: { rel: 0.025, abs: 0.001 },
      percentHint: false,
      unit: L('Cent', 'cents'),
      hints: [L('68–95–99,7-Regel: Welches Vielfache von σ gehört zu diesem Anteil?', '68–95–99.7 rule: which multiple of σ belongs to this share?')],
      solution: L(T`${share} liegen innerhalb \(\pm ${kSigma(k)}\), also \(w = ${k} \cdot ${tex(sd)} = ${tex(w)}\) Cent.`, T`${share} lie within \(\pm ${kSigma(k)}\), so \(w = ${k} \cdot ${tex(sd)} = ${tex(w)}\) cents.`),
      mistakes: keep(w, raw, 0.03)
    };
  }

  SL.registerPractice(AREA, 6, [
    { difficulty: 1, gen: uniformInterval },
    { difficulty: 1, gen: uniformMeanTask },
    { difficulty: 1, gen: expWithin },
    { difficulty: 1, gen: densityStrip },
    { difficulty: 1, gen: ruleOfThumb },
    { difficulty: 2, gen: expNoFillUnits },
    { difficulty: 2, gen: cdfFormula },
    { difficulty: 2, gen: normalUpper },
    { difficulty: 2, gen: memorylessTask },
    { difficulty: 2, gen: whichDistribution },
    { difficulty: 3, gen: expQuantile },
    { difficulty: 3, gen: normalBelow },
    { difficulty: 3, gen: inversionTask },
    { difficulty: 3, gen: quoteWidth }
  ]);

  // ---------- Market-making link ----------

  // Task 1: the next fill within t seconds (exponential waiting time).
  function bridgeExpFill(rng) {
    let lam;
    let t;
    let x;
    do {
      lam = rng.pick([1, 1.5, 2, 3, 4, 6]);
      t = rng.pick([10, 15, 20, 30, 45, 60]);
      x = (lam * t) / 60;
    } while (x < 0.15 || x > 2.5);
    const answer = 1 - Math.exp(-x);
    return {
      prompt: L(T`<p>Im Modell kommen Fills unabhängig mit fester Rate \(\lambda = ${tex(lam)}\) pro Minute; die Wartezeit \(T\) bis zum nächsten Fill ist exponentialverteilt. Gerade kam ein Fill. Wie wahrscheinlich kommt der nächste <strong>innerhalb von ${t} Sekunden</strong>?</p>`,
        T`<p>In the model, fills arrive independently at a fixed rate \(\lambda = ${tex(lam)}\) per minute; the waiting time \(T\) until the next fill is exponential. A fill has just come in. How likely is the next one to come <strong>within ${t} seconds</strong>?</p>`),
      answer,
      hints: [
        L(T`Rechne die Zeit in Minuten um: \(t = \tfrac{${t}}{60}\).`, T`Convert the time into minutes: \(t = \tfrac{${t}}{60}\).`),
        L(T`\(P(T \le t) = 1 - e^{-\lambda t}\).`, T`\(P(T \le t) = 1 - e^{-\lambda t}\).`)
      ],
      solution: L(T`\(\lambda t = ${tex(lam)} \cdot \tfrac{${t}}{60} ${eqSign(x, 4)} ${tex(x, 4)}\), also \(P(T \le t) = 1 - e^{-${tex(x, 4)}} \approx ${tex(answer, 3)}\).`,
        T`\(\lambda t = ${tex(lam)} \cdot \tfrac{${t}}{60} ${eqSign(x, 4)} ${tex(x, 4)}\), so \(P(T \le t) = 1 - e^{-${tex(x, 4)}} \approx ${tex(answer, 3)}\).`),
      mistakes: keep(answer, [
        { value: Math.exp(-x), message: L('Das ist die Wahrscheinlichkeit für „kein Fill“ in dieser Zeit.', 'That is the probability of “no fill” in this time.') },
        { value: 1 - Math.exp(-lam * t), message: L('Die Rate gilt pro Minute – rechne die Sekunden erst in Minuten um.', 'The rate is per minute – convert the seconds into minutes first.') },
        { value: x, message: L(T`\(\lambda t\) ist die erwartete Anzahl, keine Wahrscheinlichkeit. Nimm \(1 - e^{-\lambda t}\).`, T`\(\lambda t\) is the expected number, not a probability. Use \(1 - e^{-\lambda t}\).`) }
      ].filter((m) => m.value < 1), 0.015)
    };
  }

  // Task 2: probability that the price falls by more than w cents in a minute (normal, with Φ given).
  function bridgeNormalDrop(rng) {
    const sd = rng.pick([1, 1.5, 2, 3, 4]);
    const z = rng.pick([0.5, 1, 1.5, 2]);
    const w = z * sd;
    const phi = PHI[z];
    const answer = 1 - phi;
    return {
      prompt: L(T`<p>Du bist long: Dein Inventar ist +1 Lot. Im Modell ist die Änderung des Mittelkurses in der nächsten Minute \(N(0, ${tex(sd)}^2)\) Cent. Wie wahrscheinlich <strong>fällt</strong> der Kurs um mehr als ${num(w)} Cent? Es ist \(\Phi(${tex(z)}) \approx ${tex(phi)}\).</p>`,
        T`<p>You are long: your inventory is +1 lot. In the model, the change of the mid-price in the next minute is \(N(0, ${tex(sd)}^2)\) cents. How likely is the price to <strong>fall</strong> by more than ${num(w)} ${w === 1 ? 'cent' : 'cents'}? You have \(\Phi(${tex(z)}) \approx ${tex(phi)}\).</p>`),
      answer,
      hints: [
        L(T`Standardisieren: \(z = \tfrac{-${tex(w)} - 0}{${tex(sd)}}\).`, T`Standardise: \(z = \tfrac{-${tex(w)} - 0}{${tex(sd)}}\).`),
        L(T`Symmetrie: \(\Phi(-z) = 1 - \Phi(z)\).`, T`Symmetry: \(\Phi(-z) = 1 - \Phi(z)\).`)
      ],
      solution: L(T`\(z = \tfrac{-${tex(w)}}{${tex(sd)}} = -${tex(z)}\), also \(P = \Phi(-${tex(z)}) = 1 - ${tex(phi)} = ${tex(answer)}\).`,
        T`\(z = \tfrac{-${tex(w)}}{${tex(sd)}} = -${tex(z)}\), so \(P = \Phi(-${tex(z)}) = 1 - ${tex(phi)} = ${tex(answer)}\).`),
      mistakes: keep(answer, [
        { value: phi, message: L(T`\(\Phi(${tex(z)})\) ist die Wahrscheinlichkeit, dass die Änderung <em>unter</em> \(+${tex(w)}\) bleibt.`, T`\(\Phi(${tex(z)})\) is the probability that the change stays <em>below</em> \(+${tex(w)}\).`) },
        { value: 2 * answer, message: L('Das zählt beide Richtungen. Dir schadet nur ein Fall des Kurses.', 'That counts both directions. Only a fall of the price hurts you.') }
      ], 0.015)
    };
  }

  // Task 3 (decision): the largest daily standard deviation that keeps loss days rare enough.
  function bridgeLossLimit(rng) {
    const mu = rng.pick([500, 800, 1000, 1200, 1500]);
    const [alpha, z, phi] = rng.pick([[0.05, 1.645, 0.95], [0.025, 1.96, 0.975], [0.01, 2.326, 0.99]]);
    const answer = mu / z;
    return {
      prompt: L(T`<p>Dein Tages-PnL ist im Modell normalverteilt mit Mittelwert ${num(mu)} €. Deine Risikoregel: Ein Verlusttag (PnL unter 0) darf höchstens mit Wahrscheinlichkeit ${pct(alpha, 1)} vorkommen. Es ist \(\Phi(${tex(z)}) \approx ${tex(phi)}\). Wie groß darf die <strong>Standardabweichung</strong> deines Tages-PnL höchstens sein?</p>`,
        T`<p>In the model, your daily PnL is normal with mean €${num(mu)}. Your risk rule: a loss day (PnL below 0) may occur with probability at most ${pct(alpha, 1)}. You have \(\Phi(${tex(z)}) \approx ${tex(phi)}\). What is the largest <strong>standard deviation</strong> of your daily PnL that you can allow?</p>`),
      answer,
      unit: '€',
      percentHint: false,
      hints: [
        L(T`\(P(\text{PnL} < 0) = \Phi\!\left(\tfrac{0 - ${mu}}{\sigma}\right) = 1 - \Phi\!\left(\tfrac{${mu}}{\sigma}\right)\).`, T`\(P(\text{PnL} < 0) = \Phi\!\left(\tfrac{0 - ${mu}}{\sigma}\right) = 1 - \Phi\!\left(\tfrac{${mu}}{\sigma}\right)\).`),
        L(T`Das ist höchstens ${pct(alpha, 1)}, wenn \(\tfrac{${mu}}{\sigma} \ge ${tex(z)}\).`, T`This is at most ${pct(alpha, 1)} if \(\tfrac{${mu}}{\sigma} \ge ${tex(z)}\).`)
      ],
      solution: L(T`\(\tfrac{${mu}}{\sigma} \ge ${tex(z)}\) heißt \(\sigma \le \tfrac{${mu}}{${tex(z)}} \approx ${tex(answer, 1)}\) €. Streut dein PnL stärker, musst du Positionen oder Quotes verkleinern.`,
        T`\(\tfrac{${mu}}{\sigma} \ge ${tex(z)}\) means \(\sigma \le \tfrac{${mu}}{${tex(z)}} \approx ${tex(answer, 1)}\) euros. If your PnL varies more, you have to cut positions or quote sizes.`),
      mistakes: keep(answer, [
        { value: mu * z, message: L('Umgekehrt: σ steht im Nenner, also teilen.', 'The other way round: σ is in the denominator, so divide.') },
        { value: mu / 2, message: L(T`Die Faustregel \(2\sigma\) ist hier zu grob – nimm den angegebenen Wert \(${tex(z)}\).`, T`The \(2\sigma\) rule of thumb is too rough here – use the given value \(${tex(z)}\).`) },
        { value: mu, message: L(T`Das ist \(z = 1\): Dann wäre etwa jeder sechste Tag ein Verlusttag.`, T`That is \(z = 1\): then about one day in six would be a loss day.`) }
      ], 0.015)
    };
  }

  SL.registerBridge(AREA, 6, {
    title: L('Wie lange bis zum nächsten Fill?', 'How long until the next fill?'),
    summary: L('Stetige Verteilungen beschreiben Wartezeiten und Kursänderungen: Die Exponentialverteilung sagt, wann der nächste Fill kommt, die Normalverteilung, wie weit der Kurs in einer festen Minute läuft.',
      'Continuous distributions describe waiting times and price changes: the exponential tells you when the next fill comes, the normal how far the price runs in a fixed minute.'),
    situation: L(T`<p>Gerade kam ein Fill. Fills kommen im Mittel zweimal pro Minute, also im Schnitt alle 30 Sekunden. Solange du wartest, bewegt sich der Mittelkurs: Seine Änderung pro Minute ist ungefähr \(N(0, 3^2)\) Cent. Wann kommt der nächste Fill? Und wie weit kann der Kurs in einer Minute laufen?</p>`,
      T`<p>A fill has just come in. Fills arrive twice a minute on average, so every 30 seconds on average. While you wait, the mid-price moves: its change per minute is roughly \(N(0, 3^2)\) cents. When will the next fill come? And how far can the price run in one minute?</p>`),
    contributes: L(T`<p>Kommen Fills unabhängig mit fester Rate \(\lambda = 2\) pro Minute (im Modell), ist die Wartezeit \(T\) exponentialverteilt:</p>\[P(T \le 0{,}5) = 1 - e^{-2 \cdot 0{,}5} \approx 0{,}632.\]<p>Fast zwei Drittel der Fills kommen also schneller als der Mittelwert von 30 s. Für den Kurs liefert die Normalverteilung eine Risikogrenze: In 95 % der Minuten bleibt die Änderung innerhalb von \(\pm 1{,}96 \cdot 3 \approx \pm 5{,}9\) Cent.</p>`,
      T`<p>If fills arrive independently at a fixed rate \(\lambda = 2\) per minute (in the model), the waiting time \(T\) is exponential:</p>\[P(T \le 0.5) = 1 - e^{-2 \cdot 0.5} \approx 0.632.\]<p>So almost two thirds of fills come sooner than the mean of 30 s. For the price, the normal distribution gives a risk limit: in 95% of minutes the change stays within \(\pm 1.96 \cdot 3 \approx \pm 5.9\) cents.</p>`),
    later: L('<p>In Prozesse 2 werden die exponentiellen Wartezeiten mit ihrer Gedächtnislosigkeit zum Kern des Poisson-Prozesses. In Prozesse 7 wird aus normalverteilten Kursänderungen die Brownsche Bewegung – das Kursmodell von Avellaneda–Stoikov in Prozesse 8.</p>',
      '<p>In Processes 2, exponential waiting times and their memorylessness become the heart of the Poisson process. In Processes 7, normal price changes grow into Brownian motion – the price model of Avellaneda–Stoikov in Processes 8.</p>'),
    tasks: [bridgeExpFill, bridgeNormalDrop, bridgeLossLimit]
  });
})(window.SL = window.SL || {});
