/* Werkzeuge, Level 4: Ableitungen. Five card lessons and the level's practice tasks. */
(function (SL) {
  'use strict';

  const T = String.raw;
  const L = SL.L;
  const { h, clear } = SL.ui;
  const { tex, num, fixed } = SL.fmt;
  const AREA = 'werkzeuge';

  // ---------- Shared helpers for the level's figures ----------

  // Points of a function graph for SL.Chart.line; non-finite values are skipped.
  function curve(f, a, b, steps) {
    const n = steps || 160;
    const pts = [];
    for (let i = 0; i <= n; i += 1) {
      const x = a + ((b - a) * i) / n;
      const y = f(x);
      if (Number.isFinite(y)) pts.push([x, y]);
    }
    return pts;
  }

  // Straight line through (x0, y0) with slope m across [a, b]; the chart clips what leaves the plot.
  const lineThrough = (x0, y0, m, a, b) => [[a, y0 + m * (a - x0)], [b, y0 + m * (b - x0)]];

  // Slope measured numerically with a tiny symmetric step.
  const slopeAt = (f, x) => (f(x + 1e-6) - f(x - 1e-6)) / 2e-6;

  // A fresh box that is already attached, because SL.Chart measures its container.
  function chartBox(el) {
    const box = h('div', { class: 'chart-wrap' });
    el.appendChild(box);
    return box;
  }

  // Draws the most recent line of a chart dashed (used for tangents lying on top of curves).
  function dashLast(chart) {
    const paths = chart.svg.querySelectorAll('path.line');
    if (paths.length) paths[paths.length - 1].setAttribute('stroke-dasharray', '6 5');
  }

  /*
   * Slider for x; draws f, the point (x, f(x)) and its tangent and reads off height and slope.
   * o: { f, from?, x: [a, b], y: [c, d], min, max, step, value }
   */
  function tangentExplorer(el, o) {
    const box = h('div', { class: 'chart-wrap' });
    const out = h('p', { class: 'sim-stats' });
    const s = SL.ui.slider({ label: L('Stelle x', 'Point x'), min: o.min, max: o.max, step: o.step, value: o.value, format: (v) => num(v, 2), onInput: draw });
    el.append(s.el, box, out, SL.ui.legend([{ cls: 'c-emp', label: L('Graph', 'graph') }, { cls: 'c-theory', label: L('Tangente', 'tangent') }]));
    function draw(x) {
      const y = o.f(x);
      const m = slopeAt(o.f, x);
      clear(box);
      const c = SL.Chart(box, { x: o.x, y: o.y, height: 210, xLabel: 'x' });
      c.line(curve(o.f, o.from !== undefined ? o.from : o.x[0], o.x[1]), { cls: 'c-emp' });
      c.line(lineThrough(x, y, m, o.x[0], o.x[1]), { cls: 'c-theory' });
      dashLast(c);
      c.dots([[x, y]], { cls: 'c-theory', r: 5 });
      out.textContent = 'x = ' + num(x, 2) + '; ' + L('Höhe ', 'height ') + num(y, 2) + '; ' + L('Steigung der Tangente ', 'slope of the tangent ') + num(m, 2);
    }
    draw(o.value);
  }

  // TeX for terms c·x^n, e.g. [[2, 3], [-6, 1], [1, 0]] -> "2x^{3} - 6x + 1".
  function polyTex(terms, v) {
    const x = v || 'x';
    let out = '';
    terms.forEach(([c, n]) => {
      if (c === 0) return;
      const abs = Math.abs(c);
      const sign = c < 0 ? (out ? ' - ' : '-') : (out ? ' + ' : '');
      const coef = n === 0 || abs !== 1 ? tex(abs) : '';
      const pow = n === 0 ? '' : n === 1 ? x : x + '^{' + n + '}';
      out += sign + coef + pow;
    });
    return out || '0';
  }

  // TeX power of a number; negative bases get brackets and the exponent 1 is left out.
  function powNum(base, e) {
    const b = base < 0 ? '(' + tex(base) + ')' : tex(base);
    return e === 1 ? b : b + '^{' + e + '}';
  }

  // "=" for results with at most three decimals, otherwise "≈" (TeX).
  const eq = (x) => (Math.abs(x * 1000 - Math.round(x * 1000)) < 1e-9 ? '=' : '\\approx');

  // Keeps only diagnosed mistakes that differ clearly from the answer and from each other.
  function mistakesFor(answer, list) {
    const out = [];
    list.forEach((m) => {
      if (!Number.isFinite(m.value)) return;
      if (Math.abs(m.value - answer) <= 0.015 * Math.abs(answer) + 1e-9) return;
      if (out.some((o) => Math.abs(o.value - m.value) <= 1e-9)) return;
      out.push(m);
    });
    return out;
  }

  // ---------- Lesson 1: rate of change and slope ----------

  // A falling stone: distance in metres after t seconds (g ≈ 10 m/s²).
  const fall = (t) => 5 * t * t;
  const S31 = fall(3.1);
  const SLOPE_01 = (S31 - fall(3)) / 0.1;
  const SECANTS = [1, 0.5, 0.25, 0.125].map((dt) => num((fall(3 + dt) - fall(3)) / dt, 3)).join('; ');
  const TIME = L('Zeit t in s', 'time t in s');
  const DIST = L('Strecke in m', 'distance in m');

  function secantPicture(el) {
    const c = SL.Chart(chartBox(el), { x: [0, 4.2], y: [0, 90], height: 220, xLabel: TIME, yLabel: DIST });
    c.line(curve(fall, 0, 4.2), { cls: 'c-emp' });
    c.line(lineThrough(2, 20, 25, 0, 4.2), { cls: 'c-theory' });
    c.segments([{ x1: 2, x2: 3, y: 20, cls: 'c-alt' }]);
    c.marks([3], { cls: 'c-alt', lo: 20, hi: 45 });
    c.dots([[2, 20], [3, 45]], { cls: 'c-theory', r: 4.5 });
    c.text(2.5, 13, '1 s', { anchor: 'middle' });
    c.text(3.1, 32, '25 m');
    el.appendChild(SL.ui.legend([{ cls: 'c-emp', label: L('Strecke s(t) = 5t²', 'distance s(t) = 5t²') }, { cls: 'c-theory', label: L('Sekante', 'secant') }]));
  }

  // Halving h turns the secant through (3, s(3)) and (3 + h, s(3 + h)) into the tangent.
  function secantSim(el, api) {
    const t0 = 3;
    let step = 1;
    let rows = [];
    const chartEl = h('div', { class: 'chart-wrap' });
    const readout = h('p', { class: 'sim-stats' });
    const tableEl = h('div', { class: 'table-scroll' });
    const goal = h('p', { class: 'sim-goal' });
    el.append(
      h('div', { class: 'sim-buttons' },
        SL.ui.button(L('h halbieren', 'Halve h'), () => {
          if (step < 0.0005) {
            goal.textContent = L('Noch kleiner bringt nichts Neues: Die Sekante liegt längst auf der Tangente.', 'Going smaller shows nothing new: the secant already lies on the tangent.');
            return;
          }
          step /= 2;
          record();
        }, 'btn-primary'),
        SL.ui.button(L('Neu starten', 'Start again'), () => {
          step = 1;
          rows = [];
          record();
        })),
      chartEl, readout, tableEl, goal);

    function record() {
      const slope = (fall(t0 + step) - fall(t0)) / step;
      rows.push([num(step, 4), num(slope, 3)]);
      clear(chartEl);
      const c = SL.Chart(chartEl, { x: [0, 4.2], y: [0, 90], height: 210, xLabel: TIME, yLabel: DIST });
      c.line(curve(fall, 0, 4.2), { cls: 'c-emp' });
      c.line(lineThrough(t0, fall(t0), slope, 0, 4.2), { cls: 'c-theory' });
      c.dots([[t0, fall(t0)], [t0 + step, fall(t0 + step)]], { cls: 'c-theory', r: 4.5 });
      readout.textContent = 'h = ' + num(step, 4) + '; ' + L('Steigung der Sekante ', 'slope of the secant ') + num(slope, 3);
      clear(tableEl);
      tableEl.appendChild(SL.ui.statTable(['h', L('Steigung der Sekante', 'slope of the secant')], rows.slice(-9)));
      if (step < 0.01) {
        goal.textContent = L('Ziel erreicht: h ist kleiner als 0,01.', 'Goal reached: h is below 0.01.');
        api.done();
      } else {
        goal.textContent = L('Halbiere h, bis es kleiner als 0,01 ist.', 'Halve h until it is below 0.01.');
      }
    }
    record();
  }

  function tangentPicture(el) {
    const c = SL.Chart(chartBox(el), { x: [0, 4.2], y: [0, 90], height: 220, xLabel: TIME, yLabel: DIST });
    c.line(curve(fall, 0, 4.2), { cls: 'c-emp' });
    [1, 0.5].forEach((step) => c.line(lineThrough(3, 45, (fall(3 + step) - 45) / step, 0, 4.2), { cls: 'c-muted' }));
    c.line(lineThrough(3, 45, 30, 0, 4.2), { cls: 'c-theory' });
    dashLast(c);
    c.dots([[3, 45]], { cls: 'c-theory', r: 4.5 });
    el.appendChild(SL.ui.legend([
      { cls: 'c-muted', label: L('Sekanten für h = 1 und h = 0,5', 'secants for h = 1 and h = 0.5') },
      { cls: 'c-theory', label: L('Tangente bei t = 3', 'tangent at t = 3') }
    ]));
  }

  // Zooming into the graph around t = 3: the curve becomes indistinguishable from its tangent.
  function zoomWidget(el) {
    const t0 = 3;
    const box = h('div', { class: 'chart-wrap' });
    const out = h('p', { class: 'sim-stats' });
    const s = SL.ui.slider({ label: L('Zoom', 'Zoom'), min: 0, max: 6, step: 1, value: 0, format: (v) => '×' + Math.pow(2, v), onInput: draw });
    el.append(s.el, box, out, SL.ui.legend([{ cls: 'c-emp', label: L('Kurve s(t) = 5t²', 'curve s(t) = 5t²') }, { cls: 'c-theory', label: L('Tangente bei t = 3', 'tangent at t = 3') }]));
    function draw(k) {
      const w = 2 / Math.pow(2, k);
      const a = t0 - w;
      const b = t0 + w;
      const lo = fall(a);
      const hi = fall(b);
      const pad = (hi - lo) * 0.08;
      clear(box);
      const c = SL.Chart(box, { x: [a, b], y: [lo - pad, hi + pad], height: 220, xLabel: TIME });
      c.line(curve(fall, a, b), { cls: 'c-emp' });
      c.line(lineThrough(t0, fall(t0), 30, a, b), { cls: 'c-theory' });
      dashLast(c);
      c.dots([[t0, fall(t0)]], { cls: 'c-theory', r: 4.5 });
      const gap = fall(b) - (fall(t0) + 30 * w);
      out.textContent = L('Lücke zwischen Kurve und Tangente am Bildrand: ', 'Gap between curve and tangent at the edge of the picture: ') +
        SL.fmt.pct(gap / (hi - lo + 2 * pad), 1) + L(' der Bildhöhe', ' of the picture height');
    }
    draw(0);
  }

  SL.registerCardLesson({
    id: 'wz4-steigung',
    area: AREA,
    level: 4,
    order: 1,
    title: L('Änderungsrate und Steigung', 'Rate of change and slope'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L(T`<p>Ein Stein fällt von einer hohen Brücke. Nach \(t\) Sekunden ist er \(s(t) = 5t^2\) Meter gefallen: nach 1 s 5 m, nach 2 s 20 m, nach 3 s 45 m.</p><p>Wie schnell ist der Stein <strong>genau im Moment</strong> \(t = 3\)?</p>`,
          T`<p>A stone falls from a high bridge. After \(t\) seconds it has fallen \(s(t) = 5t^2\) metres: 5 m after 1 s, 20 m after 2 s, 45 m after 3 s.</p><p>How fast is the stone <strong>at exactly the moment</strong> \(t = 3\)?</p>`),
        options: [
          { value: '15', label: L('15 m/s – 45 m in 3 s', '15 m/s – 45 m in 3 s'), why: L('Das ist die Durchschnittsgeschwindigkeit der ersten 3 Sekunden. Der Stein wird aber immer schneller …', 'That is the average speed over the first 3 seconds. But the stone keeps speeding up …') },
          { value: '30', label: '30 m/s', why: L('Ein mutiger Tipp – am Ende der Lektion kannst du ihn begründen.', 'A bold guess – by the end of the lesson you’ll be able to justify it.') },
          { value: '45', label: '45 m/s', why: L('45 m ist die Strecke nach 3 s, keine Geschwindigkeit.', '45 m is the distance after 3 s, not a speed.') },
          { value: 'none', label: L('Unmöglich – in einem einzigen Moment legt er keine Strecke zurück', 'Impossible to say – in a single instant it covers no distance'), why: L('Ein Einwand, über den schon die alten Griechen gestritten haben. Diese Lektion zeigt, wie man ihn auflöst.', 'An objection the ancient Greeks already argued about. This lesson shows how to resolve it.') }
        ],
        explain: L('Wir tasten uns heran: zuerst mit Durchschnittsgeschwindigkeiten über immer kürzere Zeiträume.', 'We’ll close in on it: first with average speeds over shorter and shorter time spans.')
      },
      {
        type: 'number',
        body: L('<p>In den ersten 3 Sekunden fällt der Stein 45 m. Wie groß ist seine <strong>Durchschnittsgeschwindigkeit</strong> in dieser Zeit?</p>',
          '<p>In the first 3 seconds the stone falls 45 m. What is its <strong>average speed</strong> over this time?</p>'),
        answer: 15,
        unit: 'm/s',
        tol: { abs: 0.01 },
        percentHint: false,
        hint: L('Strecke geteilt durch Zeit.', 'Distance divided by time.'),
        mistakes: [
          { value: 45, message: L('45 m ist die Strecke. Teile sie noch durch die Zeit.', '45 m is the distance. Now divide it by the time.') },
          { value: 135, message: L('Strecke geteilt durch Zeit, nicht mal Zeit.', 'Distance divided by time, not multiplied by it.') }
        ],
        explain: L(T`<p>\(45 \text{ m} : 3 \text{ s} = 15\) m/s. Aber Vorsicht: Am Anfang ist der Stein langsam, am Ende schnell. 15 m/s ist nur ein Mittelwert.</p>`,
          T`<p>\(45 \text{ m} \div 3 \text{ s} = 15\) m/s. But careful: at first the stone is slow, at the end fast. 15 m/s is only an average.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Nur die letzte Sekunde: Nach 2 s ist der Stein 20 m gefallen, nach 3 s 45 m. Wie groß ist die Durchschnittsgeschwindigkeit <strong>zwischen</strong> \(t = 2\) und \(t = 3\)?</p>`,
          T`<p>Just the last second: after 2 s the stone has fallen 20 m, after 3 s 45 m. What is the average speed <strong>between</strong> \(t = 2\) and \(t = 3\)?</p>`),
        answer: 25,
        unit: 'm/s',
        tol: { abs: 0.01 },
        percentHint: false,
        hint: L('Wie viele Meter kommen in dieser einen Sekunde dazu?', 'How many metres are added in this one second?'),
        mistakes: [
          { value: 45, message: L('45 m ist die Strecke ab dem Start. In dieser Sekunde kommen nur s(3) − s(2) Meter dazu.', '45 m is the distance from the start. In this second only s(3) − s(2) metres are added.') },
          { value: 15, message: L('Das ist der Durchschnitt der ersten 3 Sekunden. Gefragt ist nur die letzte.', 'That is the average over the first 3 seconds. The question asks about the last one only.') }
        ],
        scaffold: {
          body: L(T`<p>Wie viele Meter fällt der Stein zwischen \(t = 2\) und \(t = 3\)?</p>`, T`<p>How many metres does the stone fall between \(t = 2\) and \(t = 3\)?</p>`),
          options: [{ value: 25, label: '25 m' }, { value: 45, label: '45 m' }, { value: 65, label: '65 m' }],
          answer: 25,
          explain: L('45 − 20 = 25 m in einer Sekunde.', '45 − 20 = 25 m in one second.')
        },
        explain: L(T`<p>\(\frac{45 - 20}{3 - 2} = 25\) m/s – schneller als die 15 m/s im Schnitt, weil der Stein beschleunigt.</p>`,
          T`<p>\(\frac{45 - 20}{3 - 2} = 25\) m/s – faster than the 15 m/s on average, because the stone accelerates.</p>`)
      },
      {
        type: 'info',
        title: L('Die Sekante', 'The secant'),
        body: L(T`<p>Im Graphen ist diese Durchschnittsgeschwindigkeit eine <strong>Steigung</strong>. Die Gerade durch die Punkte bei \(t = 2\) und \(t = 3\) heißt <strong>Sekante</strong>. Auf 1 s Breite steigt sie um 25 m:</p>\[\text{Steigung} = \frac{s(3) - s(2)}{3 - 2} = \frac{25}{1} = 25.\]<p>Änderung des Outputs geteilt durch Änderung des Inputs heißt <strong>mittlere Änderungsrate</strong>.</p>`,
          T`<p>On the graph this average speed is a <strong>slope</strong>. The line through the points at \(t = 2\) and \(t = 3\) is called a <strong>secant</strong>. Over a width of 1 s it rises by 25 m:</p>\[\text{slope} = \frac{s(3) - s(2)}{3 - 2} = \frac{25}{1} = 25.\]<p>Change in output divided by change in input is called the <strong>average rate of change</strong>.</p>`),
        widget: secantPicture
      },
      {
        type: 'number',
        given: L(T`Ein Stein ist nach \(t\) Sekunden \(s(t) = 5t^2\) Meter gefallen, nach 3 s also \(s(3) = 45\) m.`,
          T`After \(t\) seconds a stone has fallen \(s(t) = 5t^2\) metres, so after 3 s \(s(3) = 45\) m.`),
        body: L(T`<p>Jetzt ein kürzerer Zeitraum: von \(t = 3\) bis \(t = ${tex(3.1)}\). Den Abstand der beiden Zeitpunkte nennen wir \(h\), hier also \(h = ${tex(0.1)}\). Es gilt \(s(${tex(3.1)}) = ${tex(S31)}\). Wie steil ist die Sekante?</p>`,
          T`<p>Now a shorter time span: from \(t = 3\) to \(t = ${tex(3.1)}\). We call the gap between the two times \(h\), so here \(h = ${tex(0.1)}\). We have \(s(${tex(3.1)}) = ${tex(S31)}\). How steep is the secant?</p>`),
        answer: SLOPE_01,
        unit: 'm/s',
        percentHint: false,
        mistakes: [
          { value: S31 - 45, message: L('Das ist die Strecke in diesen 0,1 s. Teile noch durch h = 0,1.', 'That is the distance in these 0.1 s. Now divide by h = 0.1.') },
          { value: S31, message: L('Das ist s(3,1), die Strecke ab dem Start.', 'That is s(3.1), the distance from the start.') }
        ],
        scaffold: {
          body: L(T`<p>Wie viele Meter fällt der Stein zwischen \(t = 3\) und \(t = ${tex(3.1)}\)?</p>`, T`<p>How many metres does the stone fall between \(t = 3\) and \(t = ${tex(3.1)}\)?</p>`),
          options: [{ value: 'a', label: num(S31 - 45, 2) + ' m' }, { value: 'b', label: num(S31, 2) + ' m' }, { value: 'c', label: num(0.1, 1) + ' m' }],
          answer: 'a',
          explain: T`\(${tex(S31)} - 45 = ${tex(S31 - 45)}\) m.`
        },
        explain: L(T`<p>\(\frac{${tex(S31)} - 45}{${tex(0.1)}} = \frac{${tex(S31 - 45)}}{${tex(0.1)}} = ${tex(SLOPE_01)}\) m/s. Je kürzer der Zeitraum, desto genauer beschreibt er den Moment \(t = 3\).</p>`,
          T`<p>\(\frac{${tex(S31)} - 45}{${tex(0.1)}} = \frac{${tex(S31 - 45)}}{${tex(0.1)}} = ${tex(SLOPE_01)}\) m/s. The shorter the time span, the better it describes the moment \(t = 3\).</p>`)
      },
      {
        type: 'sim',
        body: L('<p>Mach den Zeitraum noch kürzer: Jeder Klick halbiert h. Beobachte, wie sich die Sekante dreht und welche Steigungen herauskommen.</p>',
          '<p>Make the time span even shorter: every click halves h. Watch how the secant turns and which slopes come out.</p>'),
        widget: secantSim,
        explain: L('Die Sekante dreht sich immer weniger, und ihre Steigungen kommen einem festen Wert immer näher.', 'The secant turns less and less, and its slopes come closer and closer to a fixed value.')
      },
      {
        type: 'choice',
        given: L(T`Ein Stein ist nach \(t\) Sekunden \(s(t) = 5t^2\) Meter gefallen; die Sekante verbindet die Punkte bei \(t = 3\) und \(t = 3 + h\). Ihre Steigung für \(h = 1\); ½; ¼; ⅛: ${SECANTS}.`,
          T`After \(t\) seconds a stone has fallen \(s(t) = 5t^2\) metres; the secant joins the points at \(t = 3\) and \(t = 3 + h\). Its slope for \(h = 1\); ½; ¼; ⅛: ${SECANTS}.`),
        body: L('<p>Welchem Wert nähern sich die Sekantensteigungen, wenn h immer kleiner wird?</p>', '<p>Which value do the slopes of the secants approach as h gets smaller and smaller?</p>'),
        options: [
          { value: 30, label: '30' },
          { value: 35, label: '35', why: L('35 war die Steigung für h = 1 – danach wurde sie kleiner.', '35 was the slope for h = 1 – after that it got smaller.') },
          { value: 15, label: '15', why: L('15 m/s war der Durchschnitt der ersten 3 Sekunden.', '15 m/s was the average over the first 3 seconds.') },
          { value: 0, label: '0', why: L('Die Steigungen sinken, aber nicht unter 30: 35; 32,5; 31,25; … – der Abstand zu 30 halbiert sich jedes Mal.', 'The slopes fall, but not below 30: 35, 32.5, 31.25, … – the distance to 30 halves every time.') }
        ],
        answer: 30,
        layout: 'grid',
        explain: L(T`<p>Hier ist die Sekantensteigung genau \(30 + 5h\). Je kleiner \(h\), desto näher an 30.</p>`,
          T`<p>Here the slope of the secant is exactly \(30 + 5h\). The smaller \(h\), the closer to 30.</p>`)
      },
      {
        type: 'info',
        title: L('Tangente und Ableitung', 'Tangent and derivative'),
        body: L(T`<p>Die Sekanten nähern sich einer Geraden, die die Kurve bei \(t = 3\) nur berührt: der <strong>Tangente</strong>. Ihre Steigung ist die <strong>momentane Änderungsrate</strong> – hier die Geschwindigkeit genau bei \(t = 3\): 30 m/s.</p><p>Sie heißt <strong>Ableitung</strong>, geschrieben \(s'(3) = 30\) (gelesen „s Strich von 3“):</p>\[s'(3) \approx \frac{s(3+h) - s(3)}{h}\]<p>für sehr kleine \(h\).</p>`,
          T`<p>The secants approach a line that just touches the curve at \(t = 3\): the <strong>tangent</strong>. Its slope is the <strong>instantaneous rate of change</strong> – here the speed at exactly \(t = 3\): 30 m/s.</p><p>It is called the <strong>derivative</strong>, written \(s'(3) = 30\) (read “s prime of 3”):</p>\[s'(3) \approx \frac{s(3+h) - s(3)}{h}\]<p>for very small \(h\).</p>`),
        widget: tangentPicture
      },
      {
        type: 'choice',
        given: L(T`Ein Stein ist nach \(t\) Sekunden \(s(t) = 5t^2\) Meter gefallen.`, T`After \(t\) seconds a stone has fallen \(s(t) = 5t^2\) metres.`),
        body: L(T`<p>Was bedeutet \(s'(3) = 30\) für den Stein?</p>`, T`<p>What does \(s'(3) = 30\) mean for the stone?</p>`),
        options: [
          { value: 'speed', label: L('Genau bei t = 3 fällt er mit 30 m/s', 'At exactly t = 3 it falls at 30 m/s') },
          { value: 'dist', label: L('Nach 3 s ist er 30 m gefallen', 'After 3 s it has fallen 30 m'), why: L('Die Strecke nach 3 s ist s(3) = 45 m. Die Ableitung misst, wie schnell sich s ändert – nicht, wie groß s ist.', 'The distance after 3 s is s(3) = 45 m. The derivative measures how fast s changes – not how large s is.') },
          { value: 'avg', label: L('In den ersten 3 s fällt er im Schnitt mit 30 m/s', 'Over the first 3 s it falls at 30 m/s on average'), why: L('Der Durchschnitt der ersten 3 s war 15 m/s. Die Ableitung ist eine Momentaufnahme.', 'The average over the first 3 s was 15 m/s. The derivative is a snapshot.') }
        ],
        answer: 'speed',
        explain: L(T`<p>Wert und Ableitung sind zwei verschiedene Dinge: \(s(3) = 45\) sagt, <em>wo</em> der Stein ist, \(s'(3) = 30\), wie <em>schnell</em> er gerade unterwegs ist.</p>`,
          T`<p>Value and derivative are two different things: \(s(3) = 45\) tells you <em>where</em> the stone is, \(s'(3) = 30\) how <em>fast</em> it is moving right now.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Noch ein Blick auf die Tangente: Zoome mit dem Regler in den Graphen hinein, immer um den Punkt bei t = 3. Was passiert?</p>',
          '<p>One more look at the tangent: use the slider to zoom into the graph, always around the point at t = 3. What happens?</p>'),
        widget: zoomWidget,
        options: [
          { value: 'straight', label: L('Die Kurve sieht immer mehr wie eine Gerade aus – wie die Tangente', 'The curve looks more and more like a straight line – like the tangent') },
          { value: 'curved', label: L('Die Kurve wird immer stärker gekrümmt', 'The curve becomes more and more curved'), why: L('Schieb den Regler ganz nach rechts: Die Lücke zwischen Kurve und Tangente schrumpft fast auf null.', 'Move the slider all the way to the right: the gap between curve and tangent shrinks almost to zero.') },
          { value: 'flat', label: L('Die Kurve wird waagrecht', 'The curve becomes horizontal'), why: L('Die Steigung bleibt beim Zoomen erhalten: rund 30 m pro Sekunde, egal wie nah du herangehst.', 'The slope survives the zoom: about 30 m per second, however close you get.') }
        ],
        answer: 'straight',
        explain: L(T`<p>Aus der Nähe ist eine glatte Kurve fast eine Gerade – und deren Steigung ist die Ableitung. Für kleine \(h\) gilt deshalb \(s(3 + h) \approx 45 + 30h\).</p>`,
          T`<p>Close up, a smooth curve is almost a straight line – and the slope of that line is the derivative. So for small \(h\) we have \(s(3 + h) \approx 45 + 30h\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(`<p>Der Mittelkurs einer Aktie steigt in 4 Sekunden von ${fixed(100.2, 2)} € auf ${fixed(100.32, 2)} €. Wie groß ist seine mittlere Änderungsrate in <strong>Cent pro Sekunde</strong>?</p>`,
          `<p>The mid-price of a share rises from €${fixed(100.2, 2)} to €${fixed(100.32, 2)} in 4 seconds. What is its average rate of change in <strong>cents per second</strong>?</p>`),
        answer: 3,
        unit: L('Cent/s', 'cents/s'),
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 0.03, message: L('Das wäre in Euro pro Sekunde. Gefragt ist Cent pro Sekunde.', 'That would be euros per second. The question asks for cents per second.') },
          { value: 12, message: L('Das ist die gesamte Änderung. Teile noch durch die 4 Sekunden.', 'That is the total change. Now divide by the 4 seconds.') }
        ],
        explain: L(T`<p>\(\frac{12 \text{ Cent}}{4 \text{ s}} = 3\) Cent pro Sekunde. Market Maker beobachten solche Änderungsraten, um zu merken, wann sich der Kurs schnell bewegt.</p>`,
          T`<p>\(\frac{12 \text{ cents}}{4 \text{ s}} = 3\) cents per second. Market makers watch such rates of change to notice when the price is moving fast.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Für \(f(x) = x^2\) gilt \(f(4) = 16\) und \(f(${tex(4.001, 3)}) = ${tex(16.008001, 6)}\). Wie groß ist die Ableitung \(f'(4)\) ungefähr?</p>`,
          T`<p>For \(f(x) = x^2\) we have \(f(4) = 16\) and \(f(${tex(4.001, 3)}) = ${tex(16.008001, 6)}\). Roughly how large is the derivative \(f'(4)\)?</p>`),
        answer: 8,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 0.008001, message: L('Das ist nur die Änderung von f. Teile noch durch h = 0,001.', 'That is only the change in f. Now divide by h = 0.001.') },
          { value: 16, message: L('16 ist der Wert f(4), nicht die Steigung.', '16 is the value f(4), not the slope.') }
        ],
        explain: L(T`<p>\(\frac{${tex(16.008001, 6)} - 16}{${tex(0.001, 3)}} = ${tex(8.001, 3)} \approx 8\). Mit noch kleinerem \(h\) kommt man 8 beliebig nahe: \(f'(4) = 8\).</p>`,
          T`<p>\(\frac{${tex(16.008001, 6)} - 16}{${tex(0.001, 3)}} = ${tex(8.001, 3)} \approx 8\). With an even smaller \(h\) you get as close to 8 as you like: \(f'(4) = 8\).</p>`)
      }
    ]
  });

  // ---------- Lesson 2: rules of differentiation ----------

  function parallelPicture(el) {
    const f = (x) => x * x;
    const g = (x) => x * x + 3;
    const c = SL.Chart(chartBox(el), { x: [-0.5, 3.2], y: [0, 13], height: 220, xLabel: 'x' });
    c.line(curve(f, -0.5, 3.2), { cls: 'c-emp' });
    c.line(curve(g, -0.5, 3.2), { cls: 'c-alt' });
    c.line(lineThrough(2, 4, 4, -0.5, 3.2), { cls: 'c-theory' });
    dashLast(c);
    c.line(lineThrough(2, 7, 4, -0.5, 3.2), { cls: 'c-theory' });
    dashLast(c);
    c.dots([[2, 4], [2, 7]], { cls: 'c-theory', r: 4.5 });
    el.appendChild(SL.ui.legend([
      { cls: 'c-emp', label: 'f(x) = x²' },
      { cls: 'c-alt', label: 'g(x) = x² + 3' },
      { cls: 'c-theory', label: L('Tangenten bei x = 2', 'tangents at x = 2') }
    ]));
  }

  SL.registerCardLesson({
    id: 'wz4-regeln',
    area: AREA,
    level: 4,
    order: 2,
    title: L('Ableitungsregeln', 'Rules of differentiation'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L(T`<p>In der letzten Lektion kam heraus: Für \(f(x) = x^2\) ist die Tangentensteigung bei \(x = 4\) gleich 8. Mit derselben Methode findet man bei \(x = 1\) die Steigung 2 und bei \(x = 3\) die Steigung 6.</p><p>Was vermutest du für \(x = 10\)?</p>`,
          T`<p>In the last lesson we found: for \(f(x) = x^2\) the slope of the tangent at \(x = 4\) is 8. The same method gives slope 2 at \(x = 1\) and slope 6 at \(x = 3\).</p><p>What do you guess for \(x = 10\)?</p>`),
        options: [
          { value: '20', label: '20', why: L('Gut beobachtet – die Steigung scheint immer das Doppelte von x zu sein.', 'Well spotted – the slope seems to be twice x every time.') },
          { value: '100', label: '100', why: L('100 ist der Wert f(10) = 10². Bei x = 4 war die Steigung aber 8, nicht 16.', '100 is the value f(10) = 10². But at x = 4 the slope was 8, not 16.') },
          { value: '10', label: '10', why: L('Bei x = 4 war die Steigung 8 – doppelt so viel wie x.', 'At x = 4 the slope was 8 – twice as much as x.') }
        ],
        explain: L('Wir prüfen gleich, ob „Steigung = 2x“ wirklich überall gilt – und finden Regeln, mit denen du Ableitungen ganz ohne Sekanten berechnest.',
          'We’ll check shortly whether “slope = 2x” really holds everywhere – and find rules that let you compute derivatives without any secants.')
      },
      {
        type: 'choice',
        body: L(T`<p>Fangen wir einfach an: \(g(x) = 3x + 1\) ist eine Gerade. Wie groß ist die Steigung ihrer Tangente bei \(x = 5\)?</p>`,
          T`<p>Let’s start simple: \(g(x) = 3x + 1\) is a straight line. What is the slope of its tangent at \(x = 5\)?</p>`),
        options: [
          { value: 3, label: '3' },
          { value: 16, label: '16', why: L('16 ist der Wert g(5) = 3 · 5 + 1. Gefragt ist die Steigung.', '16 is the value g(5) = 3 · 5 + 1. The question asks for the slope.') },
          { value: 15, label: '15', why: L('Die Steigung einer Geraden hängt nicht von der Stelle ab.', 'The slope of a straight line does not depend on the point.') }
        ],
        answer: 3,
        layout: 'grid',
        explain: L(T`<p>Die Tangente an eine Gerade ist die Gerade selbst. Ihre Steigung ist überall 3: \(g'(x) = 3\) für jedes \(x\). Die \(+1\) schiebt die Gerade nur nach oben.</p>`,
          T`<p>The tangent to a straight line is the line itself. Its slope is 3 everywhere: \(g'(x) = 3\) for every \(x\). The \(+1\) only shifts the line up.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Und eine waagrechte Gerade, \(k(x) = 7\)? Wie groß ist \(k'(x)\)?</p>`, T`<p>And a horizontal line, \(k(x) = 7\)? What is \(k'(x)\)?</p>`),
        answer: 0,
        tol: { abs: 0.01 },
        percentHint: false,
        hint: L('Wie steil ist eine waagrechte Gerade?', 'How steep is a horizontal line?'),
        mistakes: [
          { value: 7, message: L('7 ist die Höhe der Geraden. Wie stark steigt sie?', '7 is the height of the line. How steeply does it rise?') },
          { value: 1, message: L('Eine waagrechte Gerade steigt gar nicht.', 'A horizontal line does not rise at all.') }
        ],
        explain: L(T`<p>\(k'(x) = 0\): Eine Konstante ändert sich nicht, ihre Änderungsrate ist null.</p>`, T`<p>\(k'(x) = 0\): a constant does not change, so its rate of change is zero.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Zurück zu \(f(x) = x^2\). Bewege den Regler und lies die Tangentensteigung an mehreren Stellen ab – auch bei negativen \(x\). Welche Formel passt?</p>`,
          T`<p>Back to \(f(x) = x^2\). Move the slider and read off the slope of the tangent at several points – including negative \(x\). Which formula fits?</p>`),
        widget: (el) => tangentExplorer(el, { f: (x) => x * x, x: [-3.5, 3.5], y: [-2, 10], min: -3, max: 3, step: 0.5, value: 1 }),
        options: [
          { value: '2x', label: T`\(f'(x) = 2x\)` },
          { value: 'x2', label: T`\(f'(x) = x^2\)`, why: L('Bei x = 1 ist die Steigung 2, aber 1² = 1.', 'At x = 1 the slope is 2, but 1² = 1.') },
          { value: 'x+1', label: T`\(f'(x) = x + 1\)`, why: L('Bei x = 0 ist die Steigung 0, nicht 1.', 'At x = 0 the slope is 0, not 1.') }
        ],
        answer: '2x',
        explain: L(T`<p>Die Steigung ist überall doppelt so groß wie \(x\) – links vom Tiefpunkt negativ, rechts positiv: \(f'(x) = 2x\).</p>`,
          T`<p>The slope is twice \(x\) everywhere – negative to the left of the low point, positive to the right: \(f'(x) = 2x\).</p>`)
      },
      {
        type: 'info',
        title: L('Die Potenzregel', 'The power rule'),
        body: L(T`<p>Warum \(2x\)? Ein Quadrat mit Seite \(x\) hat die Fläche \(x^2\). Verlängerst du beide Seiten um ein kleines \(h\), kommen zwei Streifen \(x \cdot h\) und ein winziges Eckchen \(h^2\) dazu: Die Fläche wächst um etwa \(2x \cdot h\).</p><p>Beim Würfel \(x^3\) wachsen drei Seitenflächen \(x^2\): Ableitung \(3x^2\). Allgemein gilt die <strong>Potenzregel</strong>:</p>\[(x^n)' = n \cdot x^{n-1}.\]<p>Der Exponent wandert als Faktor nach vorn und wird um 1 kleiner.</p>`,
          T`<p>Why \(2x\)? A square with side \(x\) has area \(x^2\). If you lengthen both sides by a small \(h\), two strips \(x \cdot h\) and a tiny corner \(h^2\) are added: the area grows by about \(2x \cdot h\).</p><p>For the cube \(x^3\), three faces \(x^2\) grow: derivative \(3x^2\). In general the <strong>power rule</strong> holds:</p>\[(x^n)' = n \cdot x^{n-1}.\]<p>The exponent moves to the front as a factor and drops by 1.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Was ist \((x^5)'\)?</p>`, T`<p>What is \((x^5)'\)?</p>`),
        options: [
          { value: 'right', label: T`\(5x^4\)` },
          { value: 'swap', label: T`\(4x^5\)`, why: L('Umgekehrt: Der alte Exponent 5 kommt nach vorn, der neue Exponent ist 4.', 'The other way round: the old exponent 5 comes to the front, the new exponent is 4.') },
          { value: 'keep', label: T`\(5x^5\)`, why: L('Der Exponent muss um 1 kleiner werden.', 'The exponent has to drop by 1.') },
          { value: 'nofactor', label: T`\(x^4\)`, why: L('Der Faktor 5 fehlt: Der Exponent wandert als Faktor nach vorn.', 'The factor 5 is missing: the exponent moves to the front as a factor.') }
        ],
        answer: 'right',
        layout: 'grid',
        explain: T`<p>\((x^5)' = 5x^{4}\).</p>`
      },
      {
        type: 'number',
        body: L(T`<p>Ein konstanter Faktor bleibt beim Ableiten einfach stehen: \((c \cdot f)' = c \cdot f'\). Der Stein aus Lektion 1 hatte \(s(t) = 5t^2\). Berechne \(s'(3)\).</p>`,
          T`<p>A constant factor simply stays put when you differentiate: \((c \cdot f)' = c \cdot f'\). The stone from lesson 1 had \(s(t) = 5t^2\). Work out \(s'(3)\).</p>`),
        answer: 30,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 45, message: L('Das ist s(3), die Strecke. Gefragt ist die Ableitung.', 'That is s(3), the distance. The question asks for the derivative.') },
          { value: 6, message: L('Das ist die Ableitung von t² bei 3. Der Faktor 5 bleibt stehen.', 'That is the derivative of t² at 3. The factor 5 stays.') },
          { value: 15, message: L('Hast du t statt 2t genommen? (t²)′ = 2t.', 'Did you use t instead of 2t? (t²)′ = 2t.') }
        ],
        scaffold: {
          body: L(T`<p>Was ist \((t^2)'\)?</p>`, T`<p>What is \((t^2)'\)?</p>`),
          options: [{ value: '2t', label: T`\(2t\)` }, { value: 't', label: T`\(t\)` }, { value: '2t2', label: T`\(2t^2\)` }],
          answer: '2t',
          explain: L('Potenzregel mit n = 2.', 'Power rule with n = 2.')
        },
        explain: L(T`<p>\(s'(t) = 5 \cdot 2t = 10t\), also \(s'(3) = 30\) – genau die 30 m/s, die wir in Lektion 1 mühsam mit Sekanten gefunden haben.</p>`,
          T`<p>\(s'(t) = 5 \cdot 2t = 10t\), so \(s'(3) = 30\) – exactly the 30 m/s we found the hard way with secants in lesson 1.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Bei einer Summe leitest du jeden Summanden einzeln ab: \((u + v)' = u' + v'\). Berechne für \(f(x) = x^3 + 4x\) die Ableitung bei \(x = 1\).</p>`,
          T`<p>For a sum you differentiate each term separately: \((u + v)' = u' + v'\). For \(f(x) = x^3 + 4x\), work out the derivative at \(x = 1\).</p>`),
        answer: 7,
        tol: { abs: 0.01 },
        percentHint: false,
        hint: L(T`\((x^3)' = 3x^2\) und \((4x)' = 4\).`, T`\((x^3)' = 3x^2\) and \((4x)' = 4\).`),
        mistakes: [
          { value: 5, message: L('Das ist f(1) = 1 + 4. Gefragt ist die Ableitung.', 'That is f(1) = 1 + 4. The question asks for the derivative.') },
          { value: 3, message: L('Auch 4x hat eine Ableitung: 4.', '4x has a derivative too: 4.') }
        ],
        explain: L(T`<p>\(f'(x) = 3x^2 + 4\), also \(f'(1) = 3 + 4 = 7\).</p>`, T`<p>\(f'(x) = 3x^2 + 4\), so \(f'(1) = 3 + 4 = 7\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>\(f(x) = x^2\) und \(g(x) = x^2 + 3\). Welcher Graph hat bei \(x = 2\) die steilere Tangente?</p>`,
          T`<p>\(f(x) = x^2\) and \(g(x) = x^2 + 3\). Which graph has the steeper tangent at \(x = 2\)?</p>`),
        widget: parallelPicture,
        options: [
          { value: 'f', label: T`\(f\)`, why: L('Schau aufs Bild: Die beiden Tangenten sind parallel.', 'Look at the picture: the two tangents are parallel.') },
          { value: 'g', label: T`\(g\)`, why: L('g liegt höher, ist aber nicht steiler: Die +3 schiebt den Graphen nur nach oben.', 'g lies higher, but it is not steeper: the +3 only shifts the graph up.') },
          { value: 'same', label: L('Beide gleich steil', 'Both equally steep') }
        ],
        answer: 'same',
        explain: L(T`<p>\(g'(x) = 2x + 0\): Die Ableitung der Konstante 3 ist 0. Beide haben bei \(x = 2\) die Steigung 4.</p>`,
          T`<p>\(g'(x) = 2x + 0\): the derivative of the constant 3 is 0. Both have slope 4 at \(x = 2\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Die Potenzregel gilt auch für negative Exponenten. Schreib \(f(x) = \frac{1}{x}\) als Potenz von \(x\) und berechne \(f'(2)\).</p>`,
          T`<p>The power rule also works for negative exponents. Write \(f(x) = \frac{1}{x}\) as a power of \(x\) and work out \(f'(2)\).</p>`),
        answer: -0.25,
        percentHint: false,
        mistakes: [
          { value: 0.25, message: L('Fast – aber das Vorzeichen: Der Exponent −1 kommt als Faktor nach vorn.', 'Close – but mind the sign: the exponent −1 comes to the front as a factor.') },
          { value: -0.5, message: L('Der neue Exponent ist −1 − 1 = −2, also −1/x².', 'The new exponent is −1 − 1 = −2, so −1/x².') },
          { value: 0.5, message: L('Das ist f(2) = 1/2. Gefragt ist die Ableitung.', 'That is f(2) = 1/2. The question asks for the derivative.') }
        ],
        scaffold: {
          body: L(T`<p>Welche Potenz ist \(\frac{1}{x}\)?</p>`, T`<p>Which power is \(\frac{1}{x}\)?</p>`),
          options: [{ value: 'm1', label: T`\(x^{-1}\)` }, { value: 'p1', label: T`\(x^{1}\)` }, { value: 'neg', label: T`\(-x\)` }],
          answer: 'm1',
          explain: T`\(x^{-1} = \frac{1}{x}\).`
        },
        explain: L(T`<p>\(f(x) = x^{-1}\), also \(f'(x) = -1 \cdot x^{-2} = -\frac{1}{x^2}\) und \(f'(2) = -\frac14 = ${tex(-0.25)}\). Negativ, denn \(\frac1x\) fällt.</p>`,
          T`<p>\(f(x) = x^{-1}\), so \(f'(x) = -1 \cdot x^{-2} = -\frac{1}{x^2}\) and \(f'(2) = -\frac14 = ${tex(-0.25)}\). Negative, because \(\frac1x\) falls.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>\(f(x) = 2x^3 - 6x + 1\). Wie groß ist \(f'(2)\)?</p>`, T`<p>\(f(x) = 2x^3 - 6x + 1\). What is \(f'(2)\)?</p>`),
        answer: 18,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 5, message: L('Das ist f(2). Gefragt ist die Ableitung.', 'That is f(2). The question asks for the derivative.') },
          { value: 24, message: L('Auch −6x hat eine Ableitung: −6.', '−6x has a derivative too: −6.') },
          { value: 19, message: L('Die Konstante +1 fällt beim Ableiten weg.', 'The constant +1 disappears when you differentiate.') }
        ],
        explain: L(T`<p>\(f'(x) = 6x^2 - 6\), also \(f'(2) = 24 - 6 = 18\).</p>`, T`<p>\(f'(x) = 6x^2 - 6\), so \(f'(2) = 24 - 6 = 18\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Ein Market Maker hält \(q\) Aktien im Inventar und bewertet sein Risiko mit \(R(q) = ${tex(0.02)}\,q^2\) (in Euro). Um wie viel wächst das Risiko pro zusätzlicher Aktie bei \(q = 50\), also wie groß ist \(R'(50)\)?</p>`,
          T`<p>A market maker holds \(q\) shares in inventory and rates the risk as \(R(q) = ${tex(0.02)}\,q^2\) (in euros). By how much does the risk grow per extra share at \(q = 50\) – that is, what is \(R'(50)\)?</p>`),
        answer: 2,
        unit: L('€ pro Aktie', '€ per share'),
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 50, message: L('Das ist R(50) selbst, nicht die Änderungsrate.', 'That is R(50) itself, not the rate of change.') },
          { value: 1, message: L('Die 2 aus der Potenzregel fehlt: (q²)′ = 2q.', 'The 2 from the power rule is missing: (q²)′ = 2q.') }
        ],
        explain: L(T`<p>\(R'(q) = ${tex(0.04)}\,q\), also \(R'(50) = 2\). Jede weitere Aktie kostet rund 2 € zusätzliches Risiko – bei doppeltem Inventar doppelt so viel. Deshalb verschieben Market Maker ihre Quotes, wenn das Inventar wächst.</p>`,
          T`<p>\(R'(q) = ${tex(0.04)}\,q\), so \(R'(50) = 2\). Each extra share adds about €2 of risk – twice as much with twice the inventory. That is why market makers shift their quotes as inventory builds up.</p>`)
      }
    ]
  });

  // ---------- Lesson 3: derivatives of e^x and ln x ----------

  function expPicture(el) {
    const c = SL.Chart(chartBox(el), { x: [-2, 2], y: [0, 7.5], height: 200, xLabel: 'x' });
    c.line(curve(Math.exp, -2, 2), { cls: 'c-emp' });
    c.dots([[0, 1]], { cls: 'c-theory', r: 5 });
    c.text(0.12, 1.6, '(0, 1)');
  }

  // e^{-λt} with sliders for λ and t: the slope is always −λ times the height.
  function decayWidget(el) {
    let lam = 2;
    let t = 0;
    const box = h('div', { class: 'chart-wrap' });
    const out = h('p', { class: 'sim-stats' });
    const sl = SL.ui.slider({ label: 'λ', min: 0.5, max: 3, step: 0.5, value: lam, format: (v) => num(v, 1), onInput: (v) => { lam = v; draw(); } });
    const st = SL.ui.slider({ label: L('Zeitpunkt t', 'time t'), min: 0, max: 2, step: 0.25, value: t, format: (v) => num(v, 2), onInput: (v) => { t = v; draw(); } });
    el.append(sl.el, st.el, box, out);
    function draw() {
      const f = (s) => Math.exp(-lam * s);
      const y = f(t);
      const m = slopeAt(f, t);
      clear(box);
      const c = SL.Chart(box, { x: [0, 3], y: [0, 1.05], height: 200, xLabel: L('Zeit t', 'time t') });
      c.line(curve(f, 0, 3), { cls: 'c-emp' });
      c.line(lineThrough(t, y, m, 0, 3), { cls: 'c-theory' });
      dashLast(c);
      c.dots([[t, y]], { cls: 'c-theory', r: 5 });
      out.textContent = L('Höhe ', 'height ') + num(y, 3) + '; ' + L('Steigung ', 'slope ') + num(m, 3) + '; ' + L('Steigung ÷ Höhe = ', 'slope ÷ height = ') + num(m / y, 2);
    }
    draw();
  }

  const NUM_SLOPE = (Math.exp(-0.002) - 1) / 0.001;
  const D_HALF = -0.5 * Math.exp(-1);
  const D_FIVE = 5 * Math.E - 1;
  const D_ORDER = -4 * Math.exp(-2);

  SL.registerCardLesson({
    id: 'wz4-exp-ln',
    area: AREA,
    level: 4,
    order: 3,
    title: L('Ableitung von eˣ und ln x', 'Derivatives of eˣ and ln x'),
    minutes: 10,
    cards: [
      {
        type: 'estimate',
        body: L(T`<p>Hier ist der Graph von \(e^x\) aus Level 1. Wie steil ist er an der Stelle \(x = 0\)? Schätze die Steigung der Tangente.</p>`,
          T`<p>Here is the graph of \(e^x\) from level 1. How steep is it at the point \(x = 0\)? Estimate the slope of the tangent.</p>`),
        widget: expPicture,
        slider: { label: L('Steigung bei x = 0', 'Slope at x = 0'), min: 0, max: 3, step: 0.1, value: 1.5, format: (v) => num(v, 1) },
        feedback(v) {
          const close = Math.abs(v - 1) <= 0.15 ? L(' Sehr gut geschätzt!', ' Very well estimated!') : '';
          return L('Deine Schätzung: <strong>' + num(v, 1) + '</strong>. Die genaue Steigung ist <strong>1</strong> – und das ist kein Zufall, wie du gleich siehst.',
            'Your estimate: <strong>' + num(v, 1) + '</strong>. The exact slope is <strong>1</strong> – and that is no accident, as you’ll see shortly.') + close;
        }
      },
      {
        type: 'choice',
        body: L(T`<p>Bewege den Regler und vergleiche an jeder Stelle die <strong>Höhe</strong> \(e^x\) mit der <strong>Steigung</strong> der Tangente. Was fällt dir auf?</p>`,
          T`<p>Move the slider and compare the <strong>height</strong> \(e^x\) with the <strong>slope</strong> of the tangent at each point. What do you notice?</p>`),
        widget: (el) => tangentExplorer(el, { f: Math.exp, x: [-2.5, 2.5], y: [-0.5, 8], min: -2, max: 2, step: 0.25, value: -1 }),
        options: [
          { value: 'equal', label: L('Steigung und Höhe sind überall gleich', 'Slope and height are equal everywhere') },
          { value: 'one', label: L('Die Steigung ist überall 1', 'The slope is 1 everywhere'), why: L('Nur bei x = 0, wo auch die Höhe e⁰ = 1 ist. Schau bei x = 1 nach.', 'Only at x = 0, where the height e⁰ = 1 as well. Check at x = 1.') },
          { value: 'x', label: L('Die Steigung ist gleich x', 'The slope equals x'), why: L('Bei x = 0 ist die Steigung 1, nicht 0.', 'At x = 0 the slope is 1, not 0.') }
        ],
        answer: 'equal',
        explain: L(T`<p>Das ist die besondere Eigenschaft der Zahl \(e\):</p>\[(e^x)' = e^x.\]<p>Die Funktion ist ihre eigene Ableitung. Bei \(2^x\) wäre die Steigung nur etwa \(${tex(Math.LN2, 2)} \cdot 2^x\), bei \(3^x\) etwa \(${tex(Math.log(3), 2)} \cdot 3^x\). \(e\) liegt genau dazwischen, wo der Faktor 1 ist.</p>`,
          T`<p>This is the special property of the number \(e\):</p>\[(e^x)' = e^x.\]<p>The function is its own derivative. For \(2^x\) the slope would only be about \(${tex(Math.LN2, 2)} \cdot 2^x\), for \(3^x\) about \(${tex(Math.log(3), 2)} \cdot 3^x\). \(e\) sits right in between, where the factor is 1.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Ein zweiter Blick, mit der Reihe aus Level 3:</p>\[e^x = 1 + x + \frac{x^2}{2} + \frac{x^3}{6} + \frac{x^4}{24} + \dots\]<p>Leite Summand für Summand mit der Potenzregel ab. Was kommt heraus?</p>`,
          T`<p>A second look, using the series from level 3:</p>\[e^x = 1 + x + \frac{x^2}{2} + \frac{x^3}{6} + \frac{x^4}{24} + \dots\]<p>Differentiate term by term with the power rule. What comes out?</p>`),
        options: [
          { value: 'same', label: L(T`Wieder \(1 + x + \frac{x^2}{2} + \frac{x^3}{6} + \dots\)`, T`Again \(1 + x + \frac{x^2}{2} + \frac{x^3}{6} + \dots\)`) },
          { value: 'nodenom', label: T`\(1 + 2x + 3x^2 + 4x^3 + \dots\)`, why: L('Die Nenner 2, 6, 24 bleiben als konstante Faktoren stehen.', 'The denominators 2, 6, 24 stay as constant factors.') },
          { value: 'zero', label: T`\(0\)`, why: L('Nur der Summand 1 wird zu 0. Die anderen haben eine echte Ableitung.', 'Only the term 1 becomes 0. The others have a real derivative.') }
        ],
        answer: 'same',
        scaffold: {
          body: L(T`<p>Was ist \(\left(\frac{x^3}{6}\right)'\)?</p>`, T`<p>What is \(\left(\frac{x^3}{6}\right)'\)?</p>`),
          options: [{ value: 'a', label: T`\(\frac{x^2}{2}\)` }, { value: 'b', label: T`\(\frac{x^2}{6}\)` }, { value: 'c', label: T`\(3x^2\)` }],
          answer: 'a',
          explain: T`\(\frac{3x^2}{6} = \frac{x^2}{2}\).`
        },
        explain: L(T`<p>Jeder Summand wird zum vorherigen: \(1 \to 0\), \(x \to 1\), \(\tfrac{x^2}{2} \to x\), \(\tfrac{x^3}{6} \to \tfrac{x^2}{2}\), … Die Reihe reproduziert sich selbst – deshalb ist \(e^x\) seine eigene Ableitung.</p>`,
          T`<p>Each term turns into the one before it: \(1 \to 0\), \(x \to 1\), \(\tfrac{x^2}{2} \to x\), \(\tfrac{x^3}{6} \to \tfrac{x^2}{2}\), … The series reproduces itself – that is why \(e^x\) is its own derivative.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Kombiniere mit den Regeln aus Lektion 2: \(f(x) = e^x + x^2\). Wie groß ist \(f'(1)\)? Du kannst <code>e</code> direkt eintippen.</p>`,
          T`<p>Combine with the rules from lesson 2: \(f(x) = e^x + x^2\). What is \(f'(1)\)? You can type <code>e</code> directly.</p>`),
        answer: Math.E + 2,
        answerText: L('e + 2 ≈ 4,718', 'e + 2 ≈ 4.718'),
        percentHint: false,
        mistakes: [
          { value: Math.E + 1, message: L('Das ist f(1) = e + 1. Gefragt ist die Ableitung.', 'That is f(1) = e + 1. The question asks for the derivative.') },
          { value: 3, message: L('eˣ ist keine Potenz von x – die Potenzregel gilt hier nicht. Es bleibt (eˣ)′ = eˣ.', 'eˣ is not a power of x – the power rule does not apply. It stays (eˣ)′ = eˣ.') }
        ],
        scaffold: {
          body: L(T`<p>Was ist \((e^x)'\)?</p>`, T`<p>What is \((e^x)'\)?</p>`),
          options: [
            { value: 'ex', label: T`\(e^x\)` },
            { value: 'xe', label: T`\(x \cdot e^{x-1}\)`, why: L('Das wäre die Potenzregel – sie gilt nur, wenn x in der Basis steht, nicht im Exponenten.', 'That would be the power rule – it only applies when x is in the base, not in the exponent.') },
            { value: 'e', label: T`\(e\)` }
          ],
          answer: 'ex',
          explain: L('Die e-Funktion ist ihre eigene Ableitung.', 'The exponential function is its own derivative.')
        },
        explain: L(T`<p>\(f'(x) = e^x + 2x\), also \(f'(1) = e + 2 \approx ${tex(Math.E + 2, 3)}\).</p>`, T`<p>\(f'(x) = e^x + 2x\), so \(f'(1) = e + 2 \approx ${tex(Math.E + 2, 3)}\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Jetzt der natürliche Logarithmus \(\ln x\). Bewege den Regler und lies die Steigung bei \(x = 1\), \(x = 2\) und \(x = 4\) ab. Welche Regel passt?</p>`,
          T`<p>Now the natural logarithm \(\ln x\). Move the slider and read off the slope at \(x = 1\), \(x = 2\) and \(x = 4\). Which rule fits?</p>`),
        widget: (el) => tangentExplorer(el, { f: Math.log, from: 0.04, x: [0, 5.5], y: [-2.5, 2.2], min: 0.25, max: 5, step: 0.25, value: 0.5 }),
        options: [
          { value: 'inv', label: T`\((\ln x)' = \frac{1}{x}\)` },
          { value: 'ln', label: T`\((\ln x)' = \ln x\)`, why: L('Bei x = 1 ist ln 1 = 0, die Steigung aber 1.', 'At x = 1, ln 1 = 0, but the slope is 1.') },
          { value: 'x', label: T`\((\ln x)' = x\)`, why: L('Die Steigung wird nach rechts kleiner, nicht größer.', 'The slope gets smaller to the right, not larger.') }
        ],
        answer: 'inv',
        explain: L(T`<p>Bei 1, 2 und 4 liest du die Steigungen 1, \(\tfrac12\) und \(\tfrac14\) ab: \((\ln x)' = \tfrac{1}{x}\).</p><p>Anschaulich: \(\ln\) ist die Umkehrung von \(e^x\), der Graph ist an der Diagonale gespiegelt. Wo \(e^x\) steil ist, ist \(\ln x\) flach – die Steigungen sind Kehrwerte.</p>`,
          T`<p>At 1, 2 and 4 you read off the slopes 1, \(\tfrac12\) and \(\tfrac14\): \((\ln x)' = \tfrac{1}{x}\).</p><p>Intuitively: \(\ln\) is the inverse of \(e^x\), so its graph is mirrored in the diagonal. Where \(e^x\) is steep, \(\ln x\) is flat – the slopes are reciprocals.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Berechne für \(f(x) = 4 \ln x\) die Ableitung bei \(x = 2\).</p>`, T`<p>For \(f(x) = 4 \ln x\), work out the derivative at \(x = 2\).</p>`),
        answer: 2,
        tol: { abs: 0.01 },
        percentHint: false,
        hint: L(T`Der Faktor 4 bleibt stehen, und \((\ln x)' = \frac1x\).`, T`The factor 4 stays, and \((\ln x)' = \frac1x\).`),
        mistakes: [
          { value: 4 * Math.LN2, message: L('Das ist f(2) = 4 ln 2. Gefragt ist die Ableitung.', 'That is f(2) = 4 ln 2. The question asks for the derivative.') },
          { value: 0.5, message: L('Der Faktor 4 bleibt beim Ableiten stehen.', 'The factor 4 stays when you differentiate.') }
        ],
        explain: L(T`<p>\(f'(x) = 4 \cdot \frac{1}{x}\), also \(f'(2) = 2\).</p>`, T`<p>\(f'(x) = 4 \cdot \frac{1}{x}\), so \(f'(2) = 2\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Aus Level 1 kennst du \(e^{-\lambda t}\): die Wahrscheinlichkeit, dass bis zur Zeit \(t\) keine Order ankommt. Mit \(\lambda = 2\) ist \(e^{-2 \cdot ${tex(0.001, 3)}} \approx ${tex(0.998002, 6)}\). Wie groß ist die Sekantensteigung zwischen \(t = 0\) und \(t = ${tex(0.001, 3)}\)?</p>`,
          T`<p>From level 1 you know \(e^{-\lambda t}\): the probability that no order arrives by time \(t\). With \(\lambda = 2\), \(e^{-2 \cdot ${tex(0.001, 3)}} \approx ${tex(0.998002, 6)}\). What is the slope of the secant between \(t = 0\) and \(t = ${tex(0.001, 3)}\)?</p>`),
        answer: NUM_SLOPE,
        answerText: L('≈ −1,998', '≈ −1.998'),
        percentHint: false,
        hint: L(T`Wie in Lektion 1: \(\frac{\text{Wert bei } ${tex(0.001, 3)} - \text{Wert bei } 0}{${tex(0.001, 3)}}\). Bei \(t = 0\) ist der Wert \(e^0 = 1\).`,
          T`As in lesson 1: \(\frac{\text{value at } ${tex(0.001, 3)} - \text{value at } 0}{${tex(0.001, 3)}}\). At \(t = 0\) the value is \(e^0 = 1\).`),
        mistakes: [
          { value: NUM_SLOPE * 0.001, message: L('Das ist nur die Änderung. Teile noch durch h = 0,001.', 'That is only the change. Now divide by h = 0.001.') },
          { value: -NUM_SLOPE, message: L('Die Kurve fällt – die Steigung ist negativ.', 'The curve falls – the slope is negative.') }
        ],
        explain: L(T`<p>\(\frac{${tex(0.998002, 6)} - 1}{${tex(0.001, 3)}} \approx ${tex(NUM_SLOPE, 3)}\), also fast genau \(-2 = -\lambda\).</p>`,
          T`<p>\(\frac{${tex(0.998002, 6)} - 1}{${tex(0.001, 3)}} \approx ${tex(NUM_SLOPE, 3)}\), so almost exactly \(-2 = -\lambda\).</p>`)
      },
      {
        type: 'info',
        title: L(T`Die Ableitung von \(e^{-\lambda t}\)`, T`The derivative of \(e^{-\lambda t}\)`),
        body: L(T`<p>Bei \(t = 0\) ist die Steigung \(-\lambda\). Und sonst? Stell dir \(e^{-\lambda t}\) als \(e^x\) vor, bei dem die Zeit \(\lambda\)-mal so schnell und rückwärts läuft: Alle Steigungen werden mit \(-\lambda\) multipliziert.</p>\[(e^{-\lambda t})' = -\lambda\, e^{-\lambda t}.\]<p>Prüfe es mit den Reglern: Steigung geteilt durch Höhe ist immer \(-\lambda\).</p>`,
          T`<p>At \(t = 0\) the slope is \(-\lambda\). And elsewhere? Think of \(e^{-\lambda t}\) as \(e^x\) with time running \(\lambda\) times as fast and backwards: every slope gets multiplied by \(-\lambda\).</p>\[(e^{-\lambda t})' = -\lambda\, e^{-\lambda t}.\]<p>Check it with the sliders: slope divided by height is always \(-\lambda\).</p>`),
        widget: decayWidget
      },
      {
        type: 'choice',
        body: L(T`<p>Für \(f(t) = e^{-3t}\): Wie groß ist das Verhältnis \(\frac{f'(t)}{f(t)}\)?</p>`, T`<p>For \(f(t) = e^{-3t}\): what is the ratio \(\frac{f'(t)}{f(t)}\)?</p>`),
        options: [
          { value: 'm3', label: T`\(-3\)` },
          { value: 'p3', label: T`\(3\)`, why: L('Die Kurve fällt, also ist f′ negativ.', 'The curve falls, so f′ is negative.') },
          { value: 'm3t', label: T`\(-3t\)`, why: L(T`\(f'(t) = -3e^{-3t}\); geteilt durch \(e^{-3t}\) bleibt nur \(-3\) – ohne \(t\).`, T`\(f'(t) = -3e^{-3t}\); divided by \(e^{-3t}\) only \(-3\) remains – no \(t\).`) },
          { value: 'e3', label: T`\(e^{-3}\)`, why: L(T`Der Faktor \(e^{-3t}\) kürzt sich ganz heraus.`, T`The factor \(e^{-3t}\) cancels out completely.`) }
        ],
        answer: 'm3',
        layout: 'grid',
        explain: L(T`<p>\(\frac{-3e^{-3t}}{e^{-3t}} = -3\), für jedes \(t\). Die Wahrscheinlichkeit „noch keine Order“ schrumpft also in jedem Moment um denselben <em>Anteil</em> \(\lambda\) pro Zeiteinheit – egal, wie lange du schon wartest. Diese konstante Rate steckt später hinter der Gedächtnislosigkeit der Wartezeiten.</p>`,
          T`<p>\(\frac{-3e^{-3t}}{e^{-3t}} = -3\), for every \(t\). So the probability of “no order yet” shrinks at every moment by the same <em>share</em> \(\lambda\) per unit of time – no matter how long you have been waiting. This constant rate later lies behind the memorylessness of waiting times.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>\(f(t) = e^{-${tex(0.5)}t}\). Wie groß ist \(f'(2)\)?</p>`, T`<p>\(f(t) = e^{-${tex(0.5)}t}\). What is \(f'(2)\)?</p>`),
        answer: D_HALF,
        answerText: L('−0,5·e^(−1) ≈ −0,184', '−0.5·e^(−1) ≈ −0.184'),
        percentHint: false,
        mistakes: [
          { value: Math.exp(-1), message: L('Das ist f(2) = e^(−1). Gefragt ist die Ableitung.', 'That is f(2) = e^(−1). The question asks for the derivative.') },
          { value: -D_HALF, message: L('Vorzeichen: Die Kurve fällt.', 'Mind the sign: the curve falls.') },
          { value: -0.5, message: L('Der Faktor e^(−0,5·2) = e^(−1) fehlt.', 'The factor e^(−0.5·2) = e^(−1) is missing.') }
        ],
        scaffold: {
          body: L(T`<p>Welchen Exponenten hat \(e^{-${tex(0.5)}t}\) bei \(t = 2\)?</p>`, T`<p>What is the exponent of \(e^{-${tex(0.5)}t}\) at \(t = 2\)?</p>`),
          options: [{ value: -1, label: T`\(-1\)` }, { value: -0.5, label: T`\(${tex(-0.5)}\)` }, { value: -2, label: T`\(-2\)` }],
          answer: -1,
          explain: T`\(-${tex(0.5)} \cdot 2 = -1\).`
        },
        explain: L(T`<p>\(f'(t) = -${tex(0.5)}\, e^{-${tex(0.5)}t}\), also \(f'(2) = -${tex(0.5)}\, e^{-1} \approx ${tex(D_HALF, 3)}\). Eintippen kannst du das als <code>-0,5*exp(-1)</code>.</p>`,
          T`<p>\(f'(t) = -${tex(0.5)}\, e^{-${tex(0.5)}t}\), so \(f'(2) = -${tex(0.5)}\, e^{-1} \approx ${tex(D_HALF, 3)}\). You can type this as <code>-0.5*exp(-1)</code>.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>\(f(x) = 5e^x - \ln x\). Wie groß ist \(f'(1)\)?</p>`, T`<p>\(f(x) = 5e^x - \ln x\). What is \(f'(1)\)?</p>`),
        answer: D_FIVE,
        answerText: L('5e − 1 ≈ 12,59', '5e − 1 ≈ 12.59'),
        percentHint: false,
        mistakes: [
          { value: 5 * Math.E, message: L('Auch −ln x hat eine Ableitung: −1/x.', '−ln x has a derivative too: −1/x.') },
          { value: 5 * Math.E + 1, message: L('Vorzeichen: (−ln x)′ = −1/x.', 'Mind the sign: (−ln x)′ = −1/x.') }
        ],
        explain: L(T`<p>\(f'(x) = 5e^x - \frac{1}{x}\), also \(f'(1) = 5e - 1 \approx ${tex(D_FIVE, 2)}\).</p>`, T`<p>\(f'(x) = 5e^x - \frac{1}{x}\), so \(f'(1) = 5e - 1 \approx ${tex(D_FIVE, 2)}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Orders kommen mit der Rate \(\lambda = 4\) pro Sekunde. Die Wahrscheinlichkeit, dass bis zur Zeit \(t\) noch keine angekommen ist, ist \(e^{-4t}\). Wie schnell ändert sie sich bei \(t = ${tex(0.5)}\) s (pro Sekunde)?</p>`,
          T`<p>Orders arrive at rate \(\lambda = 4\) per second. The probability that none has arrived by time \(t\) is \(e^{-4t}\). How fast does it change at \(t = ${tex(0.5)}\) s (per second)?</p>`),
        answer: D_ORDER,
        answerText: L('−4·e^(−2) ≈ −0,541', '−4·e^(−2) ≈ −0.541'),
        percentHint: false,
        mistakes: [
          { value: Math.exp(-2), message: L('Das ist die Wahrscheinlichkeit selbst, nicht ihre Änderungsrate.', 'That is the probability itself, not its rate of change.') },
          { value: -D_ORDER, message: L('Vorzeichen: Die Wahrscheinlichkeit nimmt ab.', 'Mind the sign: the probability decreases.') },
          { value: -4, message: L('Das ist die Steigung bei t = 0.', 'That is the slope at t = 0.') }
        ],
        explain: L(T`<p>\(-4\,e^{-4 \cdot ${tex(0.5)}} = -4\,e^{-2} \approx ${tex(D_ORDER, 3)}\) pro Sekunde. Bei \(t = 0\) war es noch \(-4\): Die Kurve wird flacher, weil immer weniger Wahrscheinlichkeit übrig ist, die noch verschwinden kann.</p>`,
          T`<p>\(-4\,e^{-4 \cdot ${tex(0.5)}} = -4\,e^{-2} \approx ${tex(D_ORDER, 3)}\) per second. At \(t = 0\) it was still \(-4\): the curve flattens because less and less probability is left that can still disappear.</p>`)
      }
    ]
  });

  // ---------- Lesson 4: the chain rule ----------

  const chainG = (x) => x * x + 1;
  const chainF = (u) => u * u * u;
  const CHAIN_HEAD = ['h', 'Δu / h', 'Δy / Δu', 'Δy / h'];

  // Changes of u = x² + 1 and y = u³ when x moves from 1 to 1 + h.
  function chainRow(step) {
    const du = chainG(1 + step) - chainG(1);
    const dy = chainF(chainG(1 + step)) - chainF(chainG(1));
    return [num(step, 5), num(du / step, 3), num(dy / du, 3), num(dy / step, 3)];
  }

  function chainSim(el, api) {
    let clicks = 0;
    let rows = [chainRow(1)];
    const tableEl = h('div', { class: 'table-scroll' });
    const goal = h('p', { class: 'sim-goal' });
    el.append(
      h('p', { class: 'muted small' }, 'x → u = x² + 1 → y = u³'),
      h('div', { class: 'sim-buttons' },
        SL.ui.button(L('h durch 10 teilen', 'Divide h by 10'), () => {
          if (clicks >= 5) return;
          clicks += 1;
          rows.push(chainRow(Math.pow(10, -clicks)));
          draw();
        }, 'btn-primary'),
        SL.ui.button(L('Neu starten', 'Start again'), () => {
          clicks = 0;
          rows = [chainRow(1)];
          draw();
        })),
      tableEl, goal);
    function draw() {
      clear(tableEl);
      tableEl.appendChild(SL.ui.statTable(CHAIN_HEAD, rows));
      if (clicks >= 3) {
        goal.textContent = L('Ziel erreicht: h ist bei 0,001 angekommen.', 'Goal reached: h is down to 0.001.');
        api.done();
      } else {
        goal.textContent = L('Teile h, bis es 0,001 ist.', 'Divide h until it is 0.001.');
      }
    }
    draw();
  }

  const FILL = (d) => 0.8 * Math.exp(-0.5 * d);
  const D_FILL = -0.4 * Math.exp(-1);

  SL.registerCardLesson({
    id: 'wz4-kettenregel',
    area: AREA,
    level: 4,
    order: 4,
    title: L('Die Kettenregel', 'The chain rule'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L(T`<p>Zwei Maschinen hintereinander, wie in Level 1: Die erste macht aus \(x\) den Wert \(u = 3x\), die zweite macht aus \(u\) den Wert \(y = 2u\). Du drehst \(x\) um 1 hoch. Um wie viel steigt \(y\) am Ende?</p>`,
          T`<p>Two machines in a row, as in level 1: the first turns \(x\) into \(u = 3x\), the second turns \(u\) into \(y = 2u\). You turn \(x\) up by 1. By how much does \(y\) rise at the end?</p>`),
        options: [
          { value: '5', label: '5', why: L('Die Änderungen addieren sich nicht: Die zweite Maschine verdoppelt die ganze Änderung, die aus der ersten kommt.', 'The changes don’t add up: the second machine doubles the whole change coming out of the first.') },
          { value: '6', label: '6', why: L('Genau: u steigt um 3, und jede Einheit von u bringt 2 Einheiten y.', 'Exactly: u rises by 3, and each unit of u brings 2 units of y.') },
          { value: '2', label: '2', why: L('Die zweite Maschine bekommt nicht +1, sondern schon +3 von der ersten.', 'The second machine doesn’t receive +1 but already +3 from the first.') }
        ],
        explain: L('Änderungsraten entlang einer Kette <strong>multiplizieren</strong> sich: 3 · 2 = 6. Das gilt auch für gekrümmte Funktionen – im Kleinen.',
          'Rates of change along a chain <strong>multiply</strong>: 3 · 2 = 6. This also holds for curved functions – on a small scale.')
      },
      {
        type: 'number',
        body: L(T`<p>Jetzt gekrümmte Maschinen. Eine kleine Änderung schreiben wir mit \(\Delta\) (Delta): \(\Delta x\) heißt „Änderung von \(x\)“. An einer Stelle gilt: \(\Delta u \approx 4\,\Delta x\) und \(\Delta y \approx ${tex(0.5)}\,\Delta u\). Wie stark ändert sich \(y\) pro Änderung von \(x\)?</p>`,
          T`<p>Now curved machines. We write a small change with \(\Delta\) (delta): \(\Delta x\) means “change in \(x\)”. At some point \(\Delta u \approx 4\,\Delta x\) and \(\Delta y \approx ${tex(0.5)}\,\Delta u\). How strongly does \(y\) change per change in \(x\)?</p>`),
        answer: 2,
        tol: { abs: 0.01 },
        percentHint: false,
        hint: L('Setze die erste Beziehung in die zweite ein.', 'Substitute the first relation into the second.'),
        mistakes: [
          { value: 4.5, message: L('Raten addieren sich nicht – sie multiplizieren sich.', 'Rates don’t add – they multiply.') },
          { value: 8, message: L('Halb so stark heißt mal 0,5, nicht geteilt durch 0,5.', 'Half as strongly means times 0.5, not divided by 0.5.') }
        ],
        explain: T`<p>\(\Delta y \approx ${tex(0.5)} \cdot \Delta u \approx ${tex(0.5)} \cdot 4\,\Delta x = 2\,\Delta x\).</p>`
      },
      {
        type: 'sim',
        body: L(T`<p>Ein echtes Beispiel: erst \(u = x^2 + 1\), dann \(y = u^3\), zusammen \(y = (x^2+1)^3\). Wir starten bei \(x = 1\) (dort ist \(u = 2\)) und ändern \(x\) um \(h\). Teile \(h\) dreimal durch 10 und beobachte die drei Verhältnisse.</p>`,
          T`<p>A real example: first \(u = x^2 + 1\), then \(y = u^3\), together \(y = (x^2+1)^3\). We start at \(x = 1\) (where \(u = 2\)) and change \(x\) by \(h\). Divide \(h\) by 10 three times and watch the three ratios.</p>`),
        widget: chainSim,
        explain: L(T`<p>\(\frac{\Delta u}{h}\) nähert sich 2, \(\frac{\Delta y}{\Delta u}\) nähert sich 12 – und \(\frac{\Delta y}{h}\) nähert sich 24.</p>`,
          T`<p>\(\frac{\Delta u}{h}\) approaches 2, \(\frac{\Delta y}{\Delta u}\) approaches 12 – and \(\frac{\Delta y}{h}\) approaches 24.</p>`)
      },
      {
        type: 'choice',
        given: L(T`Kette \(u = x^2 + 1\), dann \(y = u^3\), zusammen \(y = (x^2+1)^3\); Start bei \(x = 1\), Schritt \(h\).`,
          T`Chain \(u = x^2 + 1\), then \(y = u^3\), together \(y = (x^2+1)^3\); start at \(x = 1\), step \(h\).`),
        body: L(T`<p>Die Steigung der ganzen Kette bei \(x = 1\) ist 24. Wie hängt sie mit den beiden anderen Grenzwerten 2 und 12 zusammen?</p>`,
          T`<p>The slope of the whole chain at \(x = 1\) is 24. How is it related to the other two limits, 2 and 12?</p>`),
        widget: (el) => el.appendChild(h('div', { class: 'table-scroll' }, SL.ui.statTable(CHAIN_HEAD, [1, 0.1, 0.01, 0.001].map(chainRow)))),
        options: [
          { value: 'product', label: L('24 = 2 · 12: das Produkt', '24 = 2 · 12: the product') },
          { value: 'sum', label: L('Die Summe der beiden', 'The sum of the two'), why: L('2 + 12 = 14, nicht 24.', '2 + 12 = 14, not 24.') },
          { value: 'chance', label: L('Zufall – kein fester Zusammenhang', 'Coincidence – no fixed relation'), why: L('Prüf eine Zeile nach: Die dritte Spalte mal die zweite ergibt jedes Mal die vierte (bis auf Rundung).', 'Check any row: the third column times the second gives the fourth every time (up to rounding).') }
        ],
        answer: 'product',
        explain: L(T`<p>In jeder Zeile gilt exakt \(\frac{\Delta y}{h} = \frac{\Delta y}{\Delta u} \cdot \frac{\Delta u}{h}\) – das \(\Delta u\) kürzt sich. Im Grenzfall: \(24 = 12 \cdot 2\).</p>`,
          T`<p>In every row \(\frac{\Delta y}{h} = \frac{\Delta y}{\Delta u} \cdot \frac{\Delta u}{h}\) holds exactly – the \(\Delta u\) cancels. In the limit: \(24 = 12 \cdot 2\).</p>`)
      },
      {
        type: 'info',
        title: L('Die Kettenregel', 'The chain rule'),
        body: L(T`<p>Bei \(f(g(x))\) heißt \(g\) die <strong>innere</strong> und \(f\) die <strong>äußere</strong> Funktion. Ihre Raten multiplizieren sich:</p>\[\big(f(g(x))\big)' = f'(g(x)) \cdot g'(x).\]<p>In Worten: äußere Ableitung, an der inneren Stelle ausgewertet, mal innere Ableitung.</p><p>Beispiel \((x^2+1)^3\): außen \(3u^2\), innen \(2x\), also \(3(x^2+1)^2 \cdot 2x\). Bei \(x = 1\): \(3 \cdot 4 \cdot 2 = 24\).</p>`,
          T`<p>In \(f(g(x))\), \(g\) is called the <strong>inner</strong> and \(f\) the <strong>outer</strong> function. Their rates multiply:</p>\[\big(f(g(x))\big)' = f'(g(x)) \cdot g'(x).\]<p>In words: outer derivative, evaluated at the inner value, times inner derivative.</p><p>Example \((x^2+1)^3\): outer \(3u^2\), inner \(2x\), so \(3(x^2+1)^2 \cdot 2x\). At \(x = 1\): \(3 \cdot 4 \cdot 2 = 24\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Was ist bei \(e^{x^2}\) die <strong>innere</strong> Funktion?</p>`, T`<p>What is the <strong>inner</strong> function of \(e^{x^2}\)?</p>`),
        options: [
          { value: 'x2', label: T`\(x^2\)` },
          { value: 'eu', label: T`\(e^u\)`, why: L('Das ist die äußere Funktion – sie wird zuletzt angewendet.', 'That is the outer function – it is applied last.') },
          { value: 'ex', label: T`\(e^x\)`, why: L('Zuerst wird x quadriert, erst dann kommt die e-Funktion.', 'First x is squared; only then comes the exponential.') }
        ],
        answer: 'x2',
        layout: 'grid',
        explain: L(T`<p>Innen \(g(x) = x^2\), außen \(f(u) = e^u\). Also \(\big(e^{x^2}\big)' = e^{x^2} \cdot 2x\). Diese Form begegnet dir bei der Normalverteilung wieder.</p>`,
          T`<p>Inner \(g(x) = x^2\), outer \(f(u) = e^u\). So \(\big(e^{x^2}\big)' = e^{x^2} \cdot 2x\). You’ll meet this shape again with the normal distribution.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Was ist \(\big(e^{-2t}\big)'\)?</p>`, T`<p>What is \(\big(e^{-2t}\big)'\)?</p>`),
        options: [
          { value: 'right', label: T`\(-2e^{-2t}\)` },
          { value: 'noinner', label: T`\(e^{-2t}\)`, why: L(T`Die innere Ableitung fehlt: \((-2t)' = -2\).`, T`The inner derivative is missing: \((-2t)' = -2\).`) },
          { value: 'power', label: T`\(-2t \cdot e^{-2t-1}\)`, why: L('Das ist die Potenzregel – sie gilt nicht, wenn die Variable im Exponenten steht.', 'That is the power rule – it does not apply when the variable is in the exponent.') },
          { value: 'const', label: T`\(-2e^{-2}\)`, why: L(T`Das \(t\) darf nicht verschwinden: Die äußere Ableitung \(e^u\) wird an der inneren Stelle \(u = -2t\) ausgewertet.`, T`The \(t\) must not disappear: the outer derivative \(e^u\) is evaluated at the inner value \(u = -2t\).`) }
        ],
        answer: 'right',
        layout: 'grid',
        explain: L(T`<p>Außen \(e^u\) mit Ableitung \(e^u\), innen \(-2t\) mit Ableitung \(-2\): \(e^{-2t} \cdot (-2)\). Das ist die Regel \((e^{-\lambda t})' = -\lambda e^{-\lambda t}\) aus Lektion 3 – jetzt mit Begründung. Allgemein: \((e^{kx})' = k\,e^{kx}\).</p>`,
          T`<p>Outer \(e^u\) with derivative \(e^u\), inner \(-2t\) with derivative \(-2\): \(e^{-2t} \cdot (-2)\). That is the rule \((e^{-\lambda t})' = -\lambda e^{-\lambda t}\) from lesson 3 – now with a reason. In general: \((e^{kx})' = k\,e^{kx}\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>\(f(x) = (3x - 1)^4\). Wie groß ist \(f'(1)\)?</p>`, T`<p>\(f(x) = (3x - 1)^4\). What is \(f'(1)\)?</p>`),
        answer: 96,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 32, message: L('Die innere Ableitung fehlt: (3x − 1)′ = 3.', 'The inner derivative is missing: (3x − 1)′ = 3.') },
          { value: 16, message: L('Das ist f(1) = 2⁴. Gefragt ist die Ableitung.', 'That is f(1) = 2⁴. The question asks for the derivative.') }
        ],
        scaffold: {
          body: L(T`<p>Wie lautet die innere Ableitung, also \((3x - 1)'\)?</p>`, T`<p>What is the inner derivative, \((3x - 1)'\)?</p>`),
          options: [{ value: '3', label: T`\(3\)` }, { value: '3x', label: T`\(3x\)` }, { value: '-1', label: T`\(-1\)` }],
          answer: '3',
          explain: L('Die −1 fällt weg, 3x wird zu 3.', 'The −1 disappears, 3x becomes 3.')
        },
        explain: L(T`<p>Außen \(4u^3\) an der Stelle \(u = 3 \cdot 1 - 1 = 2\): \(4 \cdot 8 = 32\). Mal innen \(3\): \(96\).</p>`,
          T`<p>Outer \(4u^3\) at the value \(u = 3 \cdot 1 - 1 = 2\): \(4 \cdot 8 = 32\). Times inner \(3\): \(96\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Eine Kette mit Logarithmus: \(f(x) = \ln(x^2 + 1)\). Wie groß ist \(f'(1)\)?</p>`, T`<p>A chain with a logarithm: \(f(x) = \ln(x^2 + 1)\). What is \(f'(1)\)?</p>`),
        answer: 1,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 0.5, message: L('Die innere Ableitung 2x fehlt.', 'The inner derivative 2x is missing.') },
          { value: Math.LN2, message: L('Das ist f(1) = ln 2. Gefragt ist die Ableitung.', 'That is f(1) = ln 2. The question asks for the derivative.') },
          { value: 2, message: L('Die äußere Ableitung 1/u an der Stelle u = 2 fehlt.', 'The outer derivative 1/u at the value u = 2 is missing.') }
        ],
        scaffold: {
          body: L(T`<p>Die äußere Funktion ist \(\ln u\). Was ist ihre Ableitung an der inneren Stelle \(u = 1^2 + 1 = 2\)?</p>`, T`<p>The outer function is \(\ln u\). What is its derivative at the inner value \(u = 1^2 + 1 = 2\)?</p>`),
          options: [{ value: 'half', label: T`\(\tfrac12\)` }, { value: 'ln2', label: T`\(\ln 2\)` }, { value: 'two', label: T`\(2\)` }],
          answer: 'half',
          explain: T`\((\ln u)' = \tfrac1u = \tfrac12\).`
        },
        explain: L(T`<p>\(f'(x) = \frac{1}{x^2+1} \cdot 2x = \frac{2x}{x^2+1}\), bei \(x = 1\): \(\frac{2}{2} = 1\). Merkregel: \((\ln g)' = \frac{g'}{g}\).</p>`,
          T`<p>\(f'(x) = \frac{1}{x^2+1} \cdot 2x = \frac{2x}{x^2+1}\), at \(x = 1\): \(\frac{2}{2} = 1\). Rule of thumb: \((\ln g)' = \frac{g'}{g}\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Lena rechnet: \(\big((2x+5)^3\big)' = 3(2x+5)^2\). Was ist falsch?</p>`, T`<p>Lena works out: \(\big((2x+5)^3\big)' = 3(2x+5)^2\). What is wrong?</p>`),
        options: [
          { value: 'inner', label: L('Die innere Ableitung fehlt: mal 2', 'The inner derivative is missing: times 2') },
          { value: 'none', label: L('Nichts – so ist es richtig', 'Nothing – that is correct'), why: L('Die Klammer ändert sich doppelt so schnell wie x – dieser Faktor 2 muss dazu.', 'The bracket changes twice as fast as x – that factor 2 has to be included.') },
          { value: 'exp', label: L('Der Exponent müsste 4 werden', 'The exponent should become 4'), why: L('Die Potenzregel senkt den Exponenten: 3 wird zu 2. Das stimmt schon.', 'The power rule lowers the exponent: 3 becomes 2. That part is right.') }
        ],
        answer: 'inner',
        explain: L(T`<p>Richtig ist \(3(2x+5)^2 \cdot 2 = 6(2x+5)^2\). Die innere Ableitung zu vergessen ist der häufigste Fehler bei der Kettenregel.</p>`,
          T`<p>Correct is \(3(2x+5)^2 \cdot 2 = 6(2x+5)^2\). Forgetting the inner derivative is the most common chain-rule mistake.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Ein Market Maker stellt seine Quote \(\delta\) Cent vom Mittelkurs entfernt. Die Wahrscheinlichkeit, in der nächsten Sekunde einen Fill zu bekommen, sei \(P(\delta) = ${tex(0.8)}\, e^{-${tex(0.5)}\delta}\). Wie groß ist ihre Änderungsrate \(P'(2)\)?</p>`,
          T`<p>A market maker places its quote \(\delta\) cents away from the mid-price. The probability of getting a fill in the next second is \(P(\delta) = ${tex(0.8)}\, e^{-${tex(0.5)}\delta}\). What is its rate of change \(P'(2)\)?</p>`),
        answer: D_FILL,
        answerText: L('−0,4·e^(−1) ≈ −0,147', '−0.4·e^(−1) ≈ −0.147'),
        percentHint: false,
        mistakes: [
          { value: FILL(2), message: L('Das ist P(2) selbst – gefragt ist die Änderungsrate.', 'That is P(2) itself – the question asks for the rate of change.') },
          { value: -D_FILL, message: L('Vorzeichen: Je weiter die Quote weg ist, desto seltener der Fill.', 'Mind the sign: the further away the quote, the rarer the fill.') },
          { value: -0.4, message: L('Bei δ = 2 gehört der Faktor e^(−1) noch dazu.', 'At δ = 2 the factor e^(−1) still belongs to it.') }
        ],
        explain: L(T`<p>\(P'(\delta) = ${tex(0.8)} \cdot (-${tex(0.5)})\, e^{-${tex(0.5)}\delta} = -${tex(0.4)}\, e^{-${tex(0.5)}\delta}\), bei \(\delta = 2\): \(-${tex(0.4)}\,e^{-1} \approx ${tex(D_FILL, 3)}\). Dort sinkt die Fill-Wahrscheinlichkeit mit einer Rate von rund 0,15 pro Cent Abstand – der Preis für einen breiteren Spread.</p>`,
          T`<p>\(P'(\delta) = ${tex(0.8)} \cdot (-${tex(0.5)})\, e^{-${tex(0.5)}\delta} = -${tex(0.4)}\, e^{-${tex(0.5)}\delta}\), at \(\delta = 2\): \(-${tex(0.4)}\,e^{-1} \approx ${tex(D_FILL, 3)}\). There, the fill probability falls at a rate of about 0.15 for each additional cent of quote distance – the price of a wider spread.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>In der Statistik taucht oft \(\ln(1 - p)\) auf. Wie groß ist seine Ableitung nach \(p\) an der Stelle \(p = ${tex(0.5)}\)?</p>`,
          T`<p>In statistics \(\ln(1 - p)\) turns up a lot. What is its derivative with respect to \(p\) at \(p = ${tex(0.5)}\)?</p>`),
        answer: -2,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 2, message: L('Die innere Ableitung von 1 − p ist −1.', 'The inner derivative of 1 − p is −1.') },
          { value: Math.log(0.5), message: L('Das ist der Wert ln(0,5), nicht die Ableitung.', 'That is the value ln(0.5), not the derivative.') }
        ],
        explain: L(T`<p>\(\big(\ln(1-p)\big)' = \frac{1}{1-p} \cdot (-1) = -\frac{1}{1-p}\), bei \(p = ${tex(0.5)}\): \(-2\).</p>`,
          T`<p>\(\big(\ln(1-p)\big)' = \frac{1}{1-p} \cdot (-1) = -\frac{1}{1-p}\), at \(p = ${tex(0.5)}\): \(-2\).</p>`)
      }
    ]
  });

  // ---------- Lesson 5: finding maxima and minima ----------

  const hill = (x) => 4 - (x - 2) * (x - 2);
  const area = (p) => p * (1 - p);
  const areaSlope = (p) => 1 - 2 * p;

  function hillPicture(el) {
    const c = SL.Chart(chartBox(el), { x: [0, 4.2], y: [0, 5], height: 200, xLabel: 'x', yTicks: [0, 2, 4] });
    c.line(curve(hill, 0, 4.2), { cls: 'c-emp' });
    [['A', 0.8], ['B', 2], ['C', 3.4]].forEach(([name, x]) => {
      c.dots([[x, hill(x)]], { cls: 'c-theory', r: 5 });
      c.text(x, hill(x) + 0.45, name, { anchor: 'middle' });
    });
  }

  // Hill climbing on A(p) = p(1 − p): every click moves p by 0.3 times the slope.
  function climbSim(el, api) {
    let p = 0.1;
    let steps = 0;
    let trail = [];
    const box = h('div', { class: 'chart-wrap' });
    const out = h('p', { class: 'sim-stats' });
    const goal = h('p', { class: 'sim-goal' });
    el.append(
      h('div', { class: 'sim-buttons' },
        SL.ui.button(L('Schritt bergauf', 'Step uphill'), () => {
          trail.push(p);
          p += 0.3 * areaSlope(p);
          steps += 1;
          draw();
        }, 'btn-primary'),
        SL.ui.button(L('Neu starten', 'Start again'), () => {
          p = 0.1;
          steps = 0;
          trail = [];
          draw();
        })),
      box, out, goal);
    function draw() {
      clear(box);
      const c = SL.Chart(box, { x: [0, 1], y: [0, 0.3], height: 200, xLabel: 'p', yLabel: L('Fläche', 'area') });
      c.line(curve(area, 0, 1), { cls: 'c-emp' });
      c.dots(trail.map((q) => [q, area(q)]), { cls: 'c-muted', r: 3 });
      c.line(lineThrough(p, area(p), areaSlope(p), 0, 1), { cls: 'c-theory' });
      dashLast(c);
      c.dots([[p, area(p)]], { cls: 'c-theory', r: 5 });
      out.textContent = L('Schritt ', 'Step ') + steps + '; p = ' + num(p, 3) + '; ' + L('Fläche ', 'area ') + num(area(p), 4) + '; ' + L('Steigung ', 'slope ') + num(areaSlope(p), 3);
      if (Math.abs(areaSlope(p)) < 0.01) {
        goal.textContent = L('Oben angekommen: Die Steigung ist fast 0.', 'Reached the top: the slope is almost 0.');
        api.done();
      } else {
        goal.textContent = L('Klettere, bis die Steigung fast 0 ist.', 'Climb until the slope is almost 0.');
      }
    }
    draw();
  }

  function likelihoodPicture(el) {
    const peak = Math.pow(3, 6) * Math.exp(-6);
    const like = (lam) => (Math.pow(lam, 6) * Math.exp(-2 * lam)) / peak;
    const c = SL.Chart(chartBox(el), { x: [0, 8], y: [0, 1.15], height: 200, integerX: true, yTicks: [0, 0.5, 1], xLabel: L('Rate λ (Orders pro Minute)', 'rate λ (orders per minute)'), yLabel: L('Plausibilität', 'plausibility') });
    c.line(curve(like, 0, 8), { cls: 'c-emp' });
  }

  SL.registerCardLesson({
    id: 'wz4-extrema',
    area: AREA,
    level: 4,
    order: 5,
    title: L('Maxima und Minima finden', 'Finding maxima and minima'),
    minutes: 12,
    cards: [
      {
        type: 'estimate',
        body: L(T`<p>Aus einer Schnur der Länge 2 legst du ein Rechteck mit den Seiten \(p\) und \(1 - p\). Seine Fläche ist \(A(p) = p\,(1 - p)\). Für welches \(p\) ist die Fläche am größten? Schätze.</p>`,
          T`<p>From a string of length 2 you lay out a rectangle with sides \(p\) and \(1 - p\). Its area is \(A(p) = p\,(1 - p)\). For which \(p\) is the area largest? Estimate.</p>`),
        slider: { label: L('Dein p', 'Your p'), min: 0, max: 1, step: 0.05, value: 0.2, format: (v) => num(v, 2) },
        feedback(v) {
          return L('Mit p = ' + num(v, 2) + ' ist die Fläche ' + num(area(v), 4) + '. Am größten ist sie bei <strong>p = ' + num(0.5) + '</strong> mit Fläche ' + num(0.25) + ' – einem Quadrat. Gleich siehst du, wie die Ableitung das ohne Probieren findet.',
            'With p = ' + num(v, 2) + ' the area is ' + num(area(v), 4) + '. It is largest at <strong>p = ' + num(0.5) + '</strong> with area ' + num(0.25) + ' – a square. Next you’ll see how the derivative finds this without trial and error.');
        }
      },
      {
        type: 'choice',
        body: L('<p>Hier ist ein Hügel. An welchem der drei Punkte ist die Tangente <strong>waagrecht</strong>?</p>', '<p>Here is a hill. At which of the three points is the tangent <strong>horizontal</strong>?</p>'),
        widget: hillPicture,
        options: [
          { value: 'A', label: 'A', why: L('Bei A geht es noch bergauf – die Tangente steigt.', 'At A the path still goes uphill – the tangent rises.') },
          { value: 'B', label: 'B' },
          { value: 'C', label: 'C', why: L('Bei C geht es bergab – die Tangente fällt.', 'At C the path goes downhill – the tangent falls.') }
        ],
        answer: 'B',
        layout: 'grid',
        explain: L('Auf dem Gipfel B geht es weder bergauf noch bergab: Die Steigung ist 0.', 'At the top, B, the path goes neither up nor down: the slope is 0.')
      },
      {
        type: 'choice',
        body: L(T`<p>Was gilt für die Steigung \(f'(x)\) links und rechts vom Gipfel?</p>`, T`<p>What holds for the slope \(f'(x)\) to the left and right of the top?</p>`),
        widget: hillPicture,
        options: [
          { value: 'pn', label: L('Links positiv, rechts negativ', 'Positive on the left, negative on the right') },
          { value: 'np', label: L('Links negativ, rechts positiv', 'Negative on the left, positive on the right'), why: L('Das wäre ein Tal: erst bergab, dann bergauf.', 'That would be a valley: first downhill, then uphill.') },
          { value: 'zero', label: L('Überall null', 'Zero everywhere'), why: L('Null ist sie nur genau auf dem Gipfel.', 'It is zero only exactly at the top.') }
        ],
        answer: 'pn',
        explain: L(T`<p>Am Gipfel wechselt \(f'\) das Vorzeichen von \(+\) nach \(-\) und ist genau dort 0. Bei einem Tal ist es umgekehrt.</p>`,
          T`<p>At the top \(f'\) changes sign from \(+\) to \(-\) and is exactly 0 there. For a valley it is the other way round.</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Zurück zum Rechteck \(A(p) = p\,(1-p)\). Ein Bergsteiger startet bei \(p = ${tex(0.1)}\) und geht bei jedem Schritt in die Richtung, in die es bergauf geht – je steiler, desto größer der Schritt. Klicke, bis er oben ist.</p>`,
          T`<p>Back to the rectangle \(A(p) = p\,(1-p)\). A climber starts at \(p = ${tex(0.1)}\) and with every step moves in the direction that goes uphill – the steeper, the bigger the step. Click until the climber is at the top.</p>`),
        widget: climbSim,
        explain: L('Je näher er dem Gipfel kommt, desto flacher wird es – und desto kleiner werden seine Schritte.', 'The closer the climber gets to the top, the flatter it becomes – and the smaller the steps get.')
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`Rechteck mit der Fläche \(A(p) = p\,(1-p)\); ein Bergsteiger startet bei \(p = ${tex(0.1)}\) und geht Schritt für Schritt bergauf, bis er oben ist – je steiler es ist, desto größer der Schritt. Die Steigung an seinen ersten Positionen: 0,8; 0,32; 0,13; …`,
          T`Rectangle with area \(A(p) = p\,(1-p)\); a climber starts at \(p = ${tex(0.1)}\) and moves uphill step by step until reaching the top – the steeper it is, the bigger the step. The slope at the first positions: 0.8; 0.32; 0.13; …`),
        body: L('<p>Was ist mit der Steigung passiert, als der Bergsteiger sich dem Gipfel näherte?</p>', '<p>What happened to the slope as the climber approached the top?</p>'),
        options: [
          { value: 'zero', label: L('Sie wurde immer kleiner, fast 0', 'It got smaller and smaller, almost 0') },
          { value: 'grow', label: L('Sie wurde immer größer', 'It got larger and larger'), why: L('Schau auf die Anzeige: 0,8; 0,32; 0,13; … Sie schrumpft.', 'Look at the readout: 0.8, 0.32, 0.13, … It shrinks.') },
          { value: 'const', label: L('Sie blieb gleich', 'It stayed the same'), why: L('Dann wären alle Schritte gleich groß gewesen – sie wurden aber immer kleiner.', 'Then all the steps would have been the same size – but they got smaller and smaller.') }
        ],
        answer: 'zero',
        explain: L(T`<p>Auf dem Gipfel ist die Steigung 0. Das ist der Schlüssel zum Finden von Maxima und Minima:</p>\[f'(x) = 0.\]<p>Statt zu klettern, lösen wir diese Gleichung direkt.</p>`,
          T`<p>At the top the slope is 0. That is the key to finding maxima and minima:</p>\[f'(x) = 0.\]<p>Instead of climbing, we solve this equation directly.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Ausmultipliziert ist \(A(p) = p - p^2\). Bestimme \(A'(p)\) und löse \(A'(p) = 0\). Bei welchem \(p\) liegt der Gipfel?</p>`,
          T`<p>Multiplied out, \(A(p) = p - p^2\). Find \(A'(p)\) and solve \(A'(p) = 0\). At which \(p\) is the top?</p>`),
        answer: 0.5,
        percentHint: false,
        mistakes: [
          { value: 0.25, message: L('Das ist die größte Fläche A(0,5), nicht die Stelle p.', 'That is the largest area A(0.5), not the point p.') },
          { value: 1, message: L('Bei p = 1 ist die Fläche 0 – das ist ein Rand, kein Gipfel.', 'At p = 1 the area is 0 – that is an edge, not a top.') }
        ],
        scaffold: {
          body: L(T`<p>Wie lautet \(A'(p)\) für \(A(p) = p - p^2\)?</p>`, T`<p>What is \(A'(p)\) for \(A(p) = p - p^2\)?</p>`),
          options: [{ value: 'a', label: T`\(1 - 2p\)` }, { value: 'b', label: T`\(1 - p\)` }, { value: 'c', label: T`\(-2p\)` }],
          answer: 'a',
          explain: L(T`\((p)' = 1\) und \((p^2)' = 2p\).`, T`\((p)' = 1\) and \((p^2)' = 2p\).`)
        },
        explain: L(T`<p>\(A'(p) = 1 - 2p = 0 \Rightarrow p = ${tex(0.5)}\). Das Quadrat gewinnt, mit Fläche \(${tex(0.25)}\). Den Ausdruck \(p(1-p)\) triffst du später als Varianz eines Münzwurfs mit Erfolgswahrscheinlichkeit \(p\) wieder.</p>`,
          T`<p>\(A'(p) = 1 - 2p = 0 \Rightarrow p = ${tex(0.5)}\). The square wins, with area \(${tex(0.25)}\). You’ll meet \(p(1-p)\) again later as the variance of a coin toss with success probability \(p\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Wo hat \(f(x) = x^2 - 6x + 10\) seinen Tiefpunkt? Gib die Stelle \(x\) an.</p>`, T`<p>Where does \(f(x) = x^2 - 6x + 10\) have its low point? Give the position \(x\).</p>`),
        answer: 3,
        tol: { abs: 0.01 },
        percentHint: false,
        hint: L(T`Setze \(f'(x) = 2x - 6\) gleich 0.`, T`Set \(f'(x) = 2x - 6\) equal to 0.`),
        mistakes: [
          { value: 1, message: L('Das ist der Funktionswert f(3) = 1. Gefragt ist die Stelle x.', 'That is the value f(3) = 1. The question asks for the position x.') },
          { value: 6, message: L('Löse 2x − 6 = 0: x = 6 : 2.', 'Solve 2x − 6 = 0: x = 6 ÷ 2.') },
          { value: -3, message: L('Vorzeichen: 2x − 6 = 0 ergibt x = +3.', 'Mind the sign: 2x − 6 = 0 gives x = +3.') }
        ],
        explain: L(T`<p>\(f'(x) = 2x - 6 = 0 \Rightarrow x = 3\). Der tiefste Wert ist \(f(3) = 9 - 18 + 10 = 1\).</p>`,
          T`<p>\(f'(x) = 2x - 6 = 0 \Rightarrow x = 3\). The lowest value is \(f(3) = 9 - 18 + 10 = 1\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>\(f'(x) = 0\) allein sagt nicht, ob Gipfel oder Tal. Für \(f(x) = x^2 - 6x + 10\) ist \(f'(2) = -2\) und \(f'(4) = 2\). Was liegt bei \(x = 3\)?</p>`,
          T`<p>\(f'(x) = 0\) alone doesn’t tell you whether it’s a top or a valley. For \(f(x) = x^2 - 6x + 10\), \(f'(2) = -2\) and \(f'(4) = 2\). What is at \(x = 3\)?</p>`),
        options: [
          { value: 'min', label: L('Ein Tiefpunkt (Minimum)', 'A low point (minimum)') },
          { value: 'max', label: L('Ein Hochpunkt (Maximum)', 'A high point (maximum)'), why: L('Links fällt f, rechts steigt f – erst bergab, dann bergauf.', 'f falls on the left and rises on the right – first downhill, then uphill.') },
          { value: 'neither', label: L('Weder noch', 'Neither'), why: L('Die Steigung wechselt das Vorzeichen – also ist es ein Hoch- oder Tiefpunkt.', 'The slope changes sign – so it is a high or a low point.') }
        ],
        answer: 'min',
        explain: L(T`<p>Vorzeichenwechsel von \(-\) nach \(+\): Tal, also Minimum. Von \(+\) nach \(-\): Gipfel. Ohne Vorzeichenwechsel – wie bei \(x^3\) an der Stelle 0 – ist es weder noch, obwohl dort \(f'(0) = 0\) gilt.</p>`,
          T`<p>Sign change from \(-\) to \(+\): a valley, so a minimum. From \(+\) to \(-\): a top. Without a sign change – as for \(x^3\) at 0 – it is neither, even though \(f'(0) = 0\) there.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Ein Ausblick: Du hast in \(T = 2\) Minuten \(n = 6\) Orders gezählt. Welche Rate \(\lambda\) erklärt das am besten? Später zeigen wir: Die Plausibilität von \(\lambda\) ist proportional zu \(\lambda^6 e^{-2\lambda}\). Wo liegt ihr Maximum?</p>`,
          T`<p>A look ahead: you counted \(n = 6\) orders in \(T = 2\) minutes. Which rate \(\lambda\) explains this best? Later we’ll show that the plausibility of \(\lambda\) is proportional to \(\lambda^6 e^{-2\lambda}\). Where is its maximum?</p>`),
        widget: likelihoodPicture,
        options: [
          { value: 2, label: '2', why: L('Lies am Bild ab: Bei λ = 2 steigt die Kurve noch.', 'Read it off the picture: at λ = 2 the curve is still rising.') },
          { value: 3, label: '3' },
          { value: 6, label: '6', why: L('6 ist die Anzahl der Orders – aber in 2 Minuten, nicht in einer.', '6 is the number of orders – but in 2 minutes, not in one.') }
        ],
        answer: 3,
        layout: 'grid',
        explain: L(T`<p>Bei \(\lambda = 3\) – genau \(\frac{6 \text{ Orders}}{2 \text{ Minuten}}\). Gleich bestätigen wir das mit der Ableitung.</p>`,
          T`<p>At \(\lambda = 3\) – exactly \(\frac{6 \text{ orders}}{2 \text{ minutes}}\). Next we confirm this with the derivative.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Ein Trick: \(\ln\) ist wachsend, also hat der Logarithmus der Plausibilität sein Maximum an derselben Stelle. Mit den Regeln aus Level 2 ist \(\ln(\lambda^6 e^{-2\lambda}) = 6\ln\lambda - 2\lambda\). Leite ab und setze gleich 0: Bei welchem \(\lambda\) liegt das Maximum?</p>`,
          T`<p>A trick: \(\ln\) is increasing, so the logarithm of the plausibility has its maximum at the same place. With the rules from level 2, \(\ln(\lambda^6 e^{-2\lambda}) = 6\ln\lambda - 2\lambda\). Differentiate and set it equal to 0: at which \(\lambda\) is the maximum?</p>`),
        answer: 3,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 1 / 3, message: L('Umgekehrt: Aus 6/λ = 2 folgt λ = 6/2.', 'The other way round: 6/λ = 2 gives λ = 6/2.') },
          { value: 12, message: L('Nicht n · T: Aus 6/λ = 2 folgt λ = 6/2.', 'Not n · T: 6/λ = 2 gives λ = 6/2.') }
        ],
        scaffold: {
          body: L(T`<p>Was ist die Ableitung von \(6 \ln\lambda - 2\lambda\) nach \(\lambda\)?</p>`, T`<p>What is the derivative of \(6 \ln\lambda - 2\lambda\) with respect to \(\lambda\)?</p>`),
          options: [{ value: 'a', label: T`\(\frac{6}{\lambda} - 2\)` }, { value: 'b', label: T`\(6\lambda - 2\)` }, { value: 'c', label: T`\(\frac{1}{\lambda} - 2\)` }],
          answer: 'a',
          explain: L(T`\((\ln\lambda)' = \frac1\lambda\), der Faktor 6 bleibt stehen.`, T`\((\ln\lambda)' = \frac1\lambda\), and the factor 6 stays.`)
        },
        explain: L(T`<p>\(\frac{6}{\lambda} - 2 = 0 \Rightarrow \lambda = 3\). Allgemein: \(\frac{n}{\lambda} - T = 0 \Rightarrow \lambda = \frac{n}{T}\). Diese Methode heißt <strong>Maximum-Likelihood</strong> – du triffst sie bei den Poisson-Prozessen wieder.</p>`,
          T`<p>\(\frac{6}{\lambda} - 2 = 0 \Rightarrow \lambda = 3\). In general: \(\frac{n}{\lambda} - T = 0 \Rightarrow \lambda = \frac{n}{T}\). This method is called <strong>maximum likelihood</strong> – you’ll meet it again with Poisson processes.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Diesmal zählst du \(n = 10\) Orders in \(T = 4\) Minuten. Welches \(\lambda\) maximiert \(\lambda^{10} e^{-4\lambda}\)?</p>`,
          T`<p>This time you count \(n = 10\) orders in \(T = 4\) minutes. Which \(\lambda\) maximises \(\lambda^{10} e^{-4\lambda}\)?</p>`),
        answer: 2.5,
        percentHint: false,
        mistakes: [
          { value: 0.4, message: L('Umgekehrt: λ = n/T, nicht T/n.', 'The other way round: λ = n/T, not T/n.') },
          { value: 40, message: L('Nicht n · T, sondern n / T.', 'Not n · T but n / T.') }
        ],
        explain: L(T`<p>Logarithmiert: \(10 \ln\lambda - 4\lambda\). Ableitung \(\frac{10}{\lambda} - 4 = 0 \Rightarrow \lambda = ${tex(2.5)}\) Orders pro Minute.</p>`,
          T`<p>Taking logs: \(10 \ln\lambda - 4\lambda\). Derivative \(\frac{10}{\lambda} - 4 = 0 \Rightarrow \lambda = ${tex(2.5)}\) orders per minute.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Ein Market Maker verdient pro Fill \(\delta\) Cent, wird aber seltener gefüllt, je größer \(\delta\) ist. Sein erwarteter Gewinn pro Sekunde sei \(G(\delta) = \delta \cdot e^{-${tex(0.5)}\delta}\). Für welches \(\delta\) ist \(G\) am größten? (Wie eben hilft es, zuerst zu logarithmieren.)</p>`,
          T`<p>A market maker earns \(\delta\) cents per fill but gets filled less often the larger \(\delta\) is. The expected profit per second is \(G(\delta) = \delta \cdot e^{-${tex(0.5)}\delta}\). For which \(\delta\) is \(G\) largest? (As before, taking logs first helps.)</p>`),
        answer: 2,
        unit: L('Cent', 'cents'),
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 0.5, message: L('Aus 1/δ − 0,5 = 0 folgt δ = 1/0,5.', 'From 1/δ − 0.5 = 0 it follows that δ = 1/0.5.') }
        ],
        explain: L(T`<p>\(\ln G = \ln\delta - ${tex(0.5)}\,\delta\), Ableitung \(\frac{1}{\delta} - ${tex(0.5)} = 0 \Rightarrow \delta = 2\) Cent. Ein zu enger Spread verschenkt Gewinn pro Fill, ein zu weiter verliert Fills – das Optimum liegt dazwischen.</p>`,
          T`<p>\(\ln G = \ln\delta - ${tex(0.5)}\,\delta\), derivative \(\frac{1}{\delta} - ${tex(0.5)} = 0 \Rightarrow \delta = 2\) cents. A spread that is too tight gives away profit per fill, one that is too wide loses fills – the optimum lies in between.</p>`)
      }
    ]
  });

  // ---------- Practice tasks (difficulty 1–3) ----------

  // Difficulty 1: average rate of change of a·x² between two points.
  function avgRate(rng) {
    const a = rng.pick([1, 2, 3, 5]);
    const x1 = rng.int(0, 3);
    const x2 = x1 + rng.int(2, 4);
    const f1 = a * x1 * x1;
    const f2 = a * x2 * x2;
    const answer = (f2 - f1) / (x2 - x1);
    return {
      prompt: L(T`<p>\(f(x) = ${polyTex([[a, 2]])}\). Wie groß ist die mittlere Änderungsrate von \(f\) zwischen \(x = ${x1}\) und \(x = ${x2}\)?</p>`,
        T`<p>\(f(x) = ${polyTex([[a, 2]])}\). What is the average rate of change of \(f\) between \(x = ${x1}\) and \(x = ${x2}\)?</p>`),
      answer,
      tol: { abs: 0.01 },
      percentHint: false,
      hints: [L(T`Steigung der Sekante: \(\frac{f(${x2}) - f(${x1})}{${x2} - ${x1}}\).`, T`Slope of the secant: \(\frac{f(${x2}) - f(${x1})}{${x2} - ${x1}}\).`)],
      solution: T`\(\frac{${f2} - ${f1}}{${x2} - ${x1}} = \frac{${f2 - f1}}{${x2 - x1}} = ${tex(answer)}\).`,
      mistakes: mistakesFor(answer, [{ value: f2 - f1, message: L('Das ist nur die Änderung von f. Teile noch durch die Änderung von x.', 'That is only the change in f. Now divide by the change in x.') }])
    };
  }

  // Difficulty 1: power rule with a constant factor, evaluated at a point.
  function powerValue(rng) {
    const c = rng.pick([1, 2, 3, 4, 5]);
    const n = rng.pick([2, 3, 4]);
    const x0 = rng.pick([-2, -1, 1, 2, 3]);
    const answer = c * n * Math.pow(x0, n - 1);
    return {
      prompt: L(T`<p>\(f(x) = ${polyTex([[c, n]])}\). Berechne \(f'(${x0})\).</p>`, T`<p>\(f(x) = ${polyTex([[c, n]])}\). Work out \(f'(${x0})\).</p>`),
      answer,
      tol: { abs: 0.01 },
      percentHint: false,
      hints: [L(T`Potenzregel \((x^n)' = n\,x^{n-1}\); ein konstanter Faktor bleibt stehen.`, T`Power rule \((x^n)' = n\,x^{n-1}\); a constant factor stays.`)],
      solution: L(T`\(f'(x) = ${polyTex([[c * n, n - 1]])}\), also \(f'(${x0}) = ${c * n} \cdot ${powNum(x0, n - 1)} = ${answer}\).`,
        T`\(f'(x) = ${polyTex([[c * n, n - 1]])}\), so \(f'(${x0}) = ${c * n} \cdot ${powNum(x0, n - 1)} = ${answer}\).`),
      mistakes: mistakesFor(answer, [
        { value: c * Math.pow(x0, n), message: L('Das ist der Funktionswert. Gefragt ist die Ableitung.', 'That is the value of the function. The question asks for the derivative.') },
        { value: c * Math.pow(x0, n - 1), message: L('Der Exponent muss als Faktor nach vorn.', 'The exponent has to come to the front as a factor.') }
      ])
    };
  }

  // Difficulty 1: pick the derivative of c·x^n among typical slips.
  function pickPowerDerivative(rng) {
    const c = rng.pick([1, 2, 3, 4]);
    const n = rng.pick([3, 4, 5, 6]);
    const options = rng.shuffle([
      { value: 'right', label: T`\(${polyTex([[c * n, n - 1]])}\)` },
      { value: 'keep', label: T`\(${polyTex([[c * n, n]])}\)`, why: L('Der Exponent muss um 1 kleiner werden.', 'The exponent has to drop by 1.') },
      { value: 'nofactor', label: T`\(${polyTex([[c, n - 1]])}\)`, why: L('Der alte Exponent kommt als Faktor nach vorn.', 'The old exponent comes to the front as a factor.') },
      { value: 'wrongfactor', label: T`\(${polyTex([[c * (n - 1), n - 1]])}\)`, why: L('Nach vorn kommt der alte Exponent, nicht der neue.', 'The old exponent comes to the front, not the new one.') }
    ]);
    return {
      type: 'choice',
      prompt: L(T`<p>Welche Funktion ist die Ableitung von \(f(x) = ${polyTex([[c, n]])}\)?</p>`, T`<p>Which function is the derivative of \(f(x) = ${polyTex([[c, n]])}\)?</p>`),
      options,
      answer: 'right',
      hints: [L(T`\((x^n)' = n\,x^{n-1}\), der Faktor ${c} bleibt stehen.`, T`\((x^n)' = n\,x^{n-1}\), the factor ${c} stays.`)],
      solution: T`\(f'(x) = ${c} \cdot ${n}\,x^{${n - 1}} = ${polyTex([[c * n, n - 1]])}\).`
    };
  }

  // Difficulty 1: derivatives of c·e^x and c·ln x at a point.
  function expLnValue(rng) {
    const c = rng.pick([1, 2, 3, 5]);
    const cs = c === 1 ? '' : String(c);
    if (rng.bernoulli(0.5)) {
      const x0 = rng.pick([-1, 0, 1, 2]);
      const answer = c * Math.exp(x0);
      return {
        prompt: L(T`<p>\(f(x) = ${cs}e^x\). Wie groß ist \(f'(${x0})\)? Du kannst <code>e</code> und <code>exp(…)</code> eintippen.</p>`,
          T`<p>\(f(x) = ${cs}e^x\). What is \(f'(${x0})\)? You can type <code>e</code> and <code>exp(…)</code>.</p>`),
        answer,
        percentHint: false,
        hints: [L(T`\((e^x)' = e^x\).`, T`\((e^x)' = e^x\).`)],
        solution: L(T`\(f'(x) = ${cs}e^x\), also \(f'(${x0}) = ${cs}e${x0 === 1 ? '' : '^{' + x0 + '}'} ${eq(answer)} ${tex(answer, 4)}\).`, T`\(f'(x) = ${cs}e^x\), so \(f'(${x0}) = ${cs}e${x0 === 1 ? '' : '^{' + x0 + '}'} ${eq(answer)} ${tex(answer, 4)}\).`),
        mistakes: x0 === 0 ? [] : mistakesFor(answer, [{ value: c * x0 * Math.exp(x0 - 1), message: L('Die Potenzregel gilt nicht für eˣ: Die Variable steht im Exponenten.', 'The power rule does not apply to eˣ: the variable is in the exponent.') }])
      };
    }
    const x0 = rng.pick([0.5, 2, 4, 5]);
    const answer = c / x0;
    return {
      prompt: L(T`<p>\(f(x) = ${cs}\ln x\). Wie groß ist \(f'(${tex(x0)})\)?</p>`, T`<p>\(f(x) = ${cs}\ln x\). What is \(f'(${tex(x0)})\)?</p>`),
      answer,
      percentHint: false,
      hints: [L(T`\((\ln x)' = \frac{1}{x}\).`, T`\((\ln x)' = \frac{1}{x}\).`)],
      solution: L(T`\(f'(x) = \frac{${c}}{x}\), also \(f'(${tex(x0)}) = ${tex(answer)}\).`, T`\(f'(x) = \frac{${c}}{x}\), so \(f'(${tex(x0)}) = ${tex(answer)}\).`),
      mistakes: mistakesFor(answer, [{ value: c * Math.log(x0), message: L('Das ist der Funktionswert. Gefragt ist die Ableitung.', 'That is the value of the function. The question asks for the derivative.') }])
    };
  }

  // Difficulty 2: derivative of a cubic polynomial at a point.
  function polyValue(rng) {
    const a = rng.pick([1, 2, -1]);
    const b = rng.int(-3, 3);
    let c = rng.int(-5, 5);
    const d = rng.int(1, 9);
    const x0 = rng.int(-2, 3);
    let answer = 3 * a * x0 * x0 + 2 * b * x0 + c;
    if (answer === 0) {
      c += 1;
      answer += 1;
    }
    const value = a * x0 ** 3 + b * x0 * x0 + c * x0 + d;
    return {
      prompt: L(T`<p>\(f(x) = ${polyTex([[a, 3], [b, 2], [c, 1], [d, 0]])}\). Wie groß ist \(f'(${x0})\)?</p>`, T`<p>\(f(x) = ${polyTex([[a, 3], [b, 2], [c, 1], [d, 0]])}\). What is \(f'(${x0})\)?</p>`),
      answer,
      tol: { abs: 0.01 },
      percentHint: false,
      hints: [L('Leite jeden Summanden mit der Potenzregel ab; die Konstante fällt weg.', 'Differentiate each term with the power rule; the constant disappears.')],
      solution: L(T`\(f'(x) = ${polyTex([[3 * a, 2], [2 * b, 1], [c, 0]])}\), also \(f'(${x0}) = ${answer}\).`, T`\(f'(x) = ${polyTex([[3 * a, 2], [2 * b, 1], [c, 0]])}\), so \(f'(${x0}) = ${answer}\).`),
      mistakes: mistakesFor(answer, [
        { value, message: L('Das ist f(x) selbst. Gefragt ist die Ableitung.', 'That is f(x) itself. The question asks for the derivative.') },
        { value: answer + d, message: L('Die Konstante fällt beim Ableiten weg.', 'The constant disappears when you differentiate.') }
      ])
    };
  }

  // Difficulty 2: slope of A·e^{-λt} at a time t0.
  function decayRate(rng) {
    const [lam, t0] = rng.pick([[0.5, 1], [0.5, 2], [1, 1], [1, 0.5], [2, 0.5], [2, 1], [3, 0.5], [0.2, 5]]);
    const A = rng.pick([1, 1, 2, 5]);
    const answer = -A * lam * Math.exp(-lam * t0);
    const As = A === 1 ? '' : String(A);
    return {
      prompt: L(T`<p>\(f(t) = ${As}e^{-${tex(lam)}t}\). Wie groß ist \(f'(${tex(t0)})\)?</p>`, T`<p>\(f(t) = ${As}e^{-${tex(lam)}t}\). What is \(f'(${tex(t0)})\)?</p>`),
      answer,
      percentHint: false,
      hints: [L(T`\((e^{-\lambda t})' = -\lambda\, e^{-\lambda t}\); ein konstanter Faktor bleibt stehen.`, T`\((e^{-\lambda t})' = -\lambda\, e^{-\lambda t}\); a constant factor stays.`)],
      solution: L(T`\(f'(t) = -${tex(A * lam)}\, e^{-${tex(lam)}t}\), also \(f'(${tex(t0)}) = -${tex(A * lam)}\, e^{-${tex(lam * t0)}} \approx ${tex(answer, 4)}\).`,
        T`\(f'(t) = -${tex(A * lam)}\, e^{-${tex(lam)}t}\), so \(f'(${tex(t0)}) = -${tex(A * lam)}\, e^{-${tex(lam * t0)}} \approx ${tex(answer, 4)}\).`),
      mistakes: mistakesFor(answer, [
        { value: A * Math.exp(-lam * t0), message: L('Das ist f(t) selbst. Gefragt ist die Ableitung.', 'That is f(t) itself. The question asks for the derivative.') },
        { value: -answer, message: L('Vorzeichen: Die Kurve fällt.', 'Mind the sign: the curve falls.') },
        { value: -A * lam, message: L('Der Faktor e^(−λt) gehört noch dazu.', 'The factor e^(−λt) still belongs to it.') }
      ])
    };
  }

  // Difficulty 2: chain rule for (a·x + b)^n.
  function chainPower(rng) {
    const a = rng.pick([2, 3, -1]);
    const b = rng.int(-2, 3);
    const n = rng.pick([2, 3, 4]);
    let x0 = rng.int(0, 2);
    let u0 = a * x0 + b;
    if (u0 === 0 || Math.abs(u0) > (n === 4 ? 2 : 4)) {
      x0 = 0;
      u0 = b === 0 ? 1 : b;
    }
    const bb = u0 - a * x0;
    const answer = n * Math.pow(u0, n - 1) * a;
    const inner = polyTex([[a, 1], [bb, 0]]);
    return {
      prompt: L(T`<p>\(f(x) = (${inner})^{${n}}\). Wie groß ist \(f'(${x0})\)?</p>`, T`<p>\(f(x) = (${inner})^{${n}}\). What is \(f'(${x0})\)?</p>`),
      answer,
      tol: { abs: 0.01 },
      percentHint: false,
      hints: [L('Kettenregel: äußere Ableitung an der inneren Stelle mal innere Ableitung.', 'Chain rule: outer derivative at the inner value times inner derivative.')],
      solution: L(T`\(f'(x) = ${n}${n - 1 === 1 ? '(' + inner + ')' : '(' + inner + ')^{' + (n - 1) + '}'} \cdot ${powNum(a, 1)}\). Bei \(x = ${x0}\) ist die innere Stelle \(${u0}\): \(${n} \cdot ${powNum(u0, n - 1)} \cdot ${powNum(a, 1)} = ${answer}\).`,
        T`\(f'(x) = ${n}${n - 1 === 1 ? '(' + inner + ')' : '(' + inner + ')^{' + (n - 1) + '}'} \cdot ${powNum(a, 1)}\). At \(x = ${x0}\) the inner value is \(${u0}\): \(${n} \cdot ${powNum(u0, n - 1)} \cdot ${powNum(a, 1)} = ${answer}\).`),
      mistakes: mistakesFor(answer, [
        { value: n * Math.pow(u0, n - 1), message: L('Die innere Ableitung fehlt.', 'The inner derivative is missing.') },
        { value: Math.pow(u0, n), message: L('Das ist der Funktionswert. Gefragt ist die Ableitung.', 'That is the value of the function. The question asks for the derivative.') }
      ])
    };
  }

  // Difficulty 2: derivative of ln(inner function) at a point.
  function lnChain(rng) {
    if (rng.bernoulli(0.5)) {
      const a = rng.pick([2, 3, 4]);
      const b = rng.int(1, 3);
      const x0 = rng.int(0, 2);
      const u0 = a * x0 + b;
      const answer = a / u0;
      const inner = polyTex([[a, 1], [b, 0]]);
      return {
        prompt: L(T`<p>\(f(x) = \ln(${inner})\). Wie groß ist \(f'(${x0})\)?</p>`, T`<p>\(f(x) = \ln(${inner})\). What is \(f'(${x0})\)?</p>`),
        answer,
        percentHint: false,
        hints: [L(T`\((\ln g)' = \frac{g'}{g}\).`, T`\((\ln g)' = \frac{g'}{g}\).`)],
        solution: L(T`\(f'(x) = \frac{${a}}{${inner}}\), also \(f'(${x0}) = \frac{${a}}{${u0}} ${eq(answer)} ${tex(answer, 4)}\).`, T`\(f'(x) = \frac{${a}}{${inner}}\), so \(f'(${x0}) = \frac{${a}}{${u0}} ${eq(answer)} ${tex(answer, 4)}\).`),
        mistakes: mistakesFor(answer, [
          { value: 1 / u0, message: L('Die innere Ableitung fehlt.', 'The inner derivative is missing.') },
          { value: Math.log(u0), message: L('Das ist der Funktionswert. Gefragt ist die Ableitung.', 'That is the value of the function. The question asks for the derivative.') }
        ])
      };
    }
    const c = rng.int(1, 4);
    const x0 = rng.int(1, 3);
    const u0 = x0 * x0 + c;
    const answer = (2 * x0) / u0;
    return {
      prompt: L(T`<p>\(f(x) = \ln(x^2 + ${c})\). Wie groß ist \(f'(${x0})\)?</p>`, T`<p>\(f(x) = \ln(x^2 + ${c})\). What is \(f'(${x0})\)?</p>`),
      answer,
      percentHint: false,
      hints: [L(T`\((\ln g)' = \frac{g'}{g}\) mit \(g(x) = x^2 + ${c}\).`, T`\((\ln g)' = \frac{g'}{g}\) with \(g(x) = x^2 + ${c}\).`)],
      solution: L(T`\(f'(x) = \frac{2x}{x^2 + ${c}}\), also \(f'(${x0}) = \frac{${2 * x0}}{${u0}} ${eq(answer)} ${tex(answer, 4)}\).`, T`\(f'(x) = \frac{2x}{x^2 + ${c}}\), so \(f'(${x0}) = \frac{${2 * x0}}{${u0}} ${eq(answer)} ${tex(answer, 4)}\).`),
      mistakes: mistakesFor(answer, [
        { value: 1 / u0, message: L('Die innere Ableitung 2x fehlt.', 'The inner derivative 2x is missing.') },
        { value: Math.log(u0), message: L('Das ist der Funktionswert. Gefragt ist die Ableitung.', 'That is the value of the function. The question asks for the derivative.') }
      ])
    };
  }

  // Difficulty 2: pick the derivative of e^{kx} among typical chain-rule slips.
  function pickChain(rng) {
    const k = rng.pick([-3, -2, -0.5, 2, 3, 4]);
    const kx = tex(k) + 'x';
    const options = rng.shuffle([
      { value: 'right', label: T`\(${tex(k)}\,e^{${kx}}\)` },
      { value: 'noinner', label: T`\(e^{${kx}}\)`, why: L('Die innere Ableitung fehlt.', 'The inner derivative is missing.') },
      { value: 'power', label: T`\(${kx} \cdot e^{${kx} - 1}\)`, why: L('Das ist die Potenzregel – sie gilt nicht, wenn die Variable im Exponenten steht.', 'That is the power rule – it does not apply when the variable is in the exponent.') },
      { value: 'const', label: T`\(${tex(k)}\,e^{${tex(k)}}\)`, why: L('Die äußere Ableitung wird an der inneren Stelle ausgewertet – das x darf nicht verschwinden.', 'The outer derivative is evaluated at the inner value – the x must not disappear.') }
    ]);
    return {
      type: 'choice',
      prompt: L(T`<p>Welche Funktion ist die Ableitung von \(f(x) = e^{${kx}}\)?</p>`, T`<p>Which function is the derivative of \(f(x) = e^{${kx}}\)?</p>`),
      options,
      answer: 'right',
      hints: [L(T`Kettenregel mit innen \(${kx}\) und außen \(e^u\).`, T`Chain rule with inner \(${kx}\) and outer \(e^u\).`)],
      solution: L(T`Außen \(e^u\), innen \(${kx}\) mit Ableitung \(${tex(k)}\): \(f'(x) = ${tex(k)}\,e^{${kx}}\).`, T`Outer \(e^u\), inner \(${kx}\) with derivative \(${tex(k)}\): \(f'(x) = ${tex(k)}\,e^{${kx}}\).`)
    };
  }

  // Difficulty 3: maximum-likelihood rate n/T, sometimes with seconds converted to minutes.
  function mleRate(rng) {
    const n = rng.int(6, 30);
    const seconds = rng.bernoulli(0.5);
    const Tsec = rng.pick([30, 45, 90, 120]);
    const T0 = seconds ? Tsec / 60 : rng.pick([2, 3, 4, 5, 8]);
    const answer = n / T0;
    const when = seconds ? L(Tsec + ' Sekunden', Tsec + ' seconds') : L(T0 + ' Minuten', T0 + ' minutes');
    const mistakes = [{ value: T0 / n, message: L('Umgekehrt: λ = n/T, nicht T/n.', 'The other way round: λ = n/T, not T/n.') }];
    if (seconds) mistakes.push({ value: n / Tsec, message: L('Das ist die Rate pro Sekunde. Gefragt ist pro Minute.', 'That is the rate per second. The question asks per minute.') });
    return {
      prompt: L(T`<p>Du zählst ${n} Orders in ${when}. Die Plausibilität einer Rate \(\lambda\) (Orders pro Minute) ist proportional zu \(\lambda^{${n}} e^{-\lambda T}\), wobei \(T\) die Beobachtungszeit in Minuten ist. Welches \(\lambda\) maximiert sie?</p>`,
        T`<p>You count ${n} orders in ${when}. The plausibility of a rate \(\lambda\) (orders per minute) is proportional to \(\lambda^{${n}} e^{-\lambda T}\), where \(T\) is the observation time in minutes. Which \(\lambda\) maximises it?</p>`),
      answer,
      percentHint: false,
      unit: L('pro Minute', 'per minute'),
      hints: [
        L(T`Logarithmiere: \(${n} \ln\lambda - \lambda T\). Ableitung gleich 0 setzen.`, T`Take logs: \(${n} \ln\lambda - \lambda T\). Set the derivative equal to 0.`),
        seconds ? L(T`${Tsec} Sekunden sind \(T = ${tex(T0)}\) Minuten.`, T`${Tsec} seconds are \(T = ${tex(T0)}\) minutes.`) : T`\(\frac{${n}}{\lambda} - ${T0} = 0\).`
      ],
      solution: L(T`\(\frac{${n}}{\lambda} - ${tex(T0)} = 0 \Rightarrow \lambda = \frac{${n}}{${tex(T0)}} ${eq(answer)} ${tex(answer, 3)}\) Orders pro Minute.`,
        T`\(\frac{${n}}{\lambda} - ${tex(T0)} = 0 \Rightarrow \lambda = \frac{${n}}{${tex(T0)}} ${eq(answer)} ${tex(answer, 3)}\) orders per minute.`),
      mistakes: mistakesFor(answer, mistakes)
    };
  }

  // Difficulty 3: optimal quote distance for G(δ) = A·δ·e^{-kδ}.
  function optimalQuote(rng) {
    const k = rng.pick([0.2, 0.25, 0.4, 0.5, 0.8]);
    let A;
    do { A = rng.pick([1, 2, 5]); } while (A !== 1 && A === 1 / k); // the factor must not repeat the answer (5δe^(−0.2δ) peaks at δ = 5)
    const answer = 1 / k;
    const As = A === 1 ? '' : A + ' \\cdot ';
    return {
      prompt: L(T`<p>Ein Market Maker quotet \(\delta\) Cent vom Mittelkurs entfernt. Sein erwarteter Gewinn pro Sekunde ist \(G(\delta) = ${As}\delta\, e^{-${tex(k)}\delta}\). Bei welchem \(\delta\) ist \(G\) am größten?</p>`,
        T`<p>A market maker quotes \(\delta\) cents away from the mid-price. The expected profit per second is \(G(\delta) = ${As}\delta\, e^{-${tex(k)}\delta}\). For which \(\delta\) is \(G\) largest?</p>`),
      answer,
      unit: L('Cent', 'cents'),
      percentHint: false,
      hints: [
        L(T`Logarithmiere: \(\ln G = ${A === 1 ? '' : T`\ln ${A} + `}\ln\delta - ${tex(k)}\,\delta\).`, T`Take logs: \(\ln G = ${A === 1 ? '' : T`\ln ${A} + `}\ln\delta - ${tex(k)}\,\delta\).`),
        L(T`Ableitung: \(\frac{1}{\delta} - ${tex(k)} = 0\).`, T`Derivative: \(\frac{1}{\delta} - ${tex(k)} = 0\).`)
      ],
      solution: L(T`\(\frac{1}{\delta} - ${tex(k)} = 0 \Rightarrow \delta = \frac{1}{${tex(k)}} = ${tex(answer)}\) Cent.` + (A === 1 ? '' : ' Der Faktor ' + A + ' verschiebt das Maximum nicht.'),
        T`\(\frac{1}{\delta} - ${tex(k)} = 0 \Rightarrow \delta = \frac{1}{${tex(k)}} = ${tex(answer)}\) cents.` + (A === 1 ? '' : ' The factor ' + A + ' does not move the maximum.')),
      mistakes: mistakesFor(answer, [
        { value: k, message: L('Aus 1/δ = k folgt δ = 1/k.', 'From 1/δ = k it follows that δ = 1/k.') },
        { value: A / k, message: L('Der konstante Faktor verschiebt das Maximum nicht.', 'The constant factor does not move the maximum.') }
      ])
    };
  }

  // Difficulty 3: maximum likelihood for a fill probability, p^k (1 − p)^(n − k).
  function fillMle(rng) {
    const n = rng.pick([10, 20, 25, 40, 50]);
    let k = rng.int(2, n - 2);
    if (2 * k === n) k += 1;
    const answer = k / n;
    return {
      prompt: L(T`<p>Von ${n} Quotes wurden ${k} gefüllt. Die Plausibilität einer Fill-Wahrscheinlichkeit \(p\) ist \(p^{${k}}(1-p)^{${n - k}}\). Welches \(p\) maximiert sie?</p>`,
        T`<p>Of ${n} quotes, ${k} were filled. The plausibility of a fill probability \(p\) is \(p^{${k}}(1-p)^{${n - k}}\). Which \(p\) maximises it?</p>`),
      answer,
      hints: [
        L(T`Logarithmiere: \(${k}\ln p + ${n - k}\ln(1-p)\).`, T`Take logs: \(${k}\ln p + ${n - k}\ln(1-p)\).`),
        L(T`Kettenregel: \(\big(\ln(1-p)\big)' = -\frac{1}{1-p}\).`, T`Chain rule: \(\big(\ln(1-p)\big)' = -\frac{1}{1-p}\).`)
      ],
      solution: L(T`\(\frac{${k}}{p} - \frac{${n - k}}{1-p} = 0 \Rightarrow ${k}(1-p) = ${n - k}\,p \Rightarrow p = \frac{${k}}{${n}} = ${tex(answer, 3)}\) – der beobachtete Anteil.`,
        T`\(\frac{${k}}{p} - \frac{${n - k}}{1-p} = 0 \Rightarrow ${k}(1-p) = ${n - k}\,p \Rightarrow p = \frac{${k}}{${n}} = ${tex(answer, 3)}\) – the observed share.`),
      mistakes: mistakesFor(answer, [{ value: (n - k) / n, message: L('Das ist der Anteil der Quotes ohne Fill.', 'That is the share of quotes without a fill.') }])
    };
  }

  // Difficulty 3: work backwards from a given slope to the point.
  function backwards(rng) {
    const kind = rng.pick(['cube', 'exp', 'quad']);
    if (kind === 'cube') {
      const x0 = rng.int(1, 4);
      const s = 3 * x0 * x0;
      return {
        prompt: L(T`<p>An welcher Stelle \(x > 0\) hat \(f(x) = x^3\) die Steigung ${s}?</p>`, T`<p>At which point \(x > 0\) does \(f(x) = x^3\) have slope ${s}?</p>`),
        answer: x0,
        tol: { abs: 0.01 },
        percentHint: false,
        hints: [L(T`Löse \(3x^2 = ${s}\).`, T`Solve \(3x^2 = ${s}\).`)],
        solution: T`\(3x^2 = ${s} \Rightarrow x^2 = ${s / 3} \Rightarrow x = ${x0}\).`,
        mistakes: mistakesFor(x0, [
          { value: s / 3, message: L('Das ist x². Zieh noch die Wurzel.', 'That is x². Now take the square root.') },
          { value: Math.cbrt(s), message: L('Gesucht ist die Stelle, an der die Ableitung 3x² den Wert hat – nicht die Funktion selbst.', 'You need the point where the derivative 3x² has this value – not the function itself.') }
        ])
      };
    }
    if (kind === 'exp') {
      const s = rng.pick([2, 5, 10, 20]);
      const answer = Math.log(s);
      return {
        prompt: L(T`<p>An welcher Stelle \(x\) hat \(f(x) = e^x\) die Steigung ${s}? Du kannst <code>ln(…)</code> eintippen.</p>`, T`<p>At which point \(x\) does \(f(x) = e^x\) have slope ${s}? You can type <code>ln(…)</code>.</p>`),
        answer,
        percentHint: false,
        hints: [L(T`\((e^x)' = e^x\). Löse \(e^x = ${s}\).`, T`\((e^x)' = e^x\). Solve \(e^x = ${s}\).`)],
        solution: T`\(e^x = ${s} \Rightarrow x = \ln ${s} \approx ${tex(answer, 4)}\).`,
        mistakes: mistakesFor(answer, [
          { value: s, message: L('Gesucht ist die Stelle x, nicht die Steigung.', 'The question asks for the point x, not the slope.') },
          { value: Math.log10(s), message: L('Die Umkehrung von eˣ ist ln, nicht lg.', 'The inverse of eˣ is ln, not log base 10.') }
        ])
      };
    }
    const x0 = rng.pick([1, 2, 3]);
    const a = rng.pick([0.5, 2, 3, 4]);
    const s = 2 * a * x0;
    return {
      prompt: L(T`<p>\(f(x) = a\,x^2\) hat bei \(x = ${x0}\) die Steigung \(${tex(s)}\). Wie groß ist \(a\)?</p>`, T`<p>\(f(x) = a\,x^2\) has slope \(${tex(s)}\) at \(x = ${x0}\). What is \(a\)?</p>`),
      answer: a,
      percentHint: false,
      hints: [L(T`\(f'(x) = 2a\,x\). Setze \(x = ${x0}\) ein.`, T`\(f'(x) = 2a\,x\). Substitute \(x = ${x0}\).`)],
      solution: L(T`\(2a \cdot ${x0} = ${tex(s)} \Rightarrow a = \frac{${tex(s)}}{${2 * x0}} = ${tex(a)}\).`, T`\(2a \cdot ${x0} = ${tex(s)} \Rightarrow a = \frac{${tex(s)}}{${2 * x0}} = ${tex(a)}\).`),
      mistakes: mistakesFor(a, [
        { value: s / x0, message: L('Die 2 aus (x²)′ = 2x fehlt.', 'The 2 from (x²)′ = 2x is missing.') },
        { value: s / (x0 * x0), message: L('Gegeben ist die Steigung, nicht der Funktionswert.', 'You are given the slope, not the value of the function.') }
      ])
    };
  }

  SL.registerPractice(AREA, 4, [
    { difficulty: 1, gen: avgRate },
    { difficulty: 1, gen: powerValue },
    { difficulty: 1, gen: pickPowerDerivative },
    { difficulty: 1, gen: expLnValue },
    { difficulty: 2, gen: polyValue },
    { difficulty: 2, gen: decayRate },
    { difficulty: 2, gen: chainPower },
    { difficulty: 2, gen: lnChain },
    { difficulty: 2, gen: pickChain },
    { difficulty: 3, gen: mleRate },
    { difficulty: 3, gen: optimalQuote },
    { difficulty: 3, gen: fillMle },
    { difficulty: 3, gen: backwards }
  ]);

  // ---------- Market-making link ----------

  // Direct: how fast the fill probability falls with the quote distance, P'(δ) for P(δ) = a e^(−kδ).
  function mmFillSlope(rng) {
    const a = rng.pick([0.6, 0.8, 1]);
    const k = rng.pick([0.4, 0.5, 1]);
    const d = rng.pick([1, 2, 3]);
    const value = a * Math.exp(-k * d);
    const answer = -k * value;
    const aTex = a === 1 ? '' : tex(a) + '\\,';
    const kTex = k === 1 ? '' : tex(k);
    const ak = a * k;
    return {
      prompt: L(T`<p>Im vereinfachten Modell wird deine Quote im Abstand \(\delta\) Cent vom Mittelkurs in der nächsten Sekunde mit Wahrscheinlichkeit \(P(\delta) = ${aTex}e^{-${kTex}\delta}\) gefüllt. Wie schnell ändert sich diese Wahrscheinlichkeit bei \(\delta = ${d}\) – was ist \(P'(${d})\) pro Cent?</p>`,
        T`<p>In a simplified model, your quote at distance \(\delta\) cents from the mid-price is filled within the next second with probability \(P(\delta) = ${aTex}e^{-${kTex}\delta}\). How fast does this probability change at \(\delta = ${d}\) – what is \(P'(${d})\) per cent?</p>`),
      answer,
      percentHint: false,
      hints: [
        L(T`Kettenregel: \(\left(e^{-k\delta}\right)' = -k\,e^{-k\delta}\). Der Faktor davor bleibt stehen.`, T`Chain rule: \(\left(e^{-k\delta}\right)' = -k\,e^{-k\delta}\). The factor in front stays.`),
        T`\(P'(\delta) = -${tex(ak)}\,e^{-${kTex}\delta}\)`
      ],
      solution: L(T`\(P'(\delta) = ${aTex}(-${tex(k)})\,e^{-${kTex}\delta} = -${tex(ak)}\,e^{-${kTex}\delta}\), bei \(\delta = ${d}\): \(-${tex(ak)}\,e^{-${tex(k * d)}} \approx ${tex(answer, 3)}\). Jeder weitere Cent Abstand kostet dort etwa ${num(-answer, 3)} Fill-Wahrscheinlichkeit.`,
        T`\(P'(\delta) = ${aTex}(-${tex(k)})\,e^{-${kTex}\delta} = -${tex(ak)}\,e^{-${kTex}\delta}\), at \(\delta = ${d}\): \(-${tex(ak)}\,e^{-${tex(k * d)}} \approx ${tex(answer, 3)}\). There, each extra cent of distance costs about ${num(-answer, 3)} of fill probability.`),
      mistakes: mistakesFor(answer, [
        { value, message: L(T`Das ist der Wert \(P(${d})\), nicht seine Änderungsrate.`, T`That is the value \(P(${d})\), not its rate of change.`) },
        { value: -value, message: L(T`Die innere Ableitung \(-${tex(k)}\) fehlt (Kettenregel).`, T`The inner derivative \(-${tex(k)}\) is missing (chain rule).`) },
        { value: -answer, message: L('Das Vorzeichen: Je weiter weg, desto seltener die Fills – die Rate ist negativ.', 'The sign: the further away, the rarer the fills – the rate is negative.') }
      ])
    };
  }

  // Inventory risk R(q) = c q²: the extra risk per extra share, R'(q) = 2cq.
  function mmRiskSlope(rng) {
    const c = rng.pick([0.01, 0.02, 0.03, 0.05]);
    const q = rng.pick([20, 30, 40, 50, 60, 80, 100]);
    const answer = 2 * c * q;
    return {
      prompt: L(T`<p>Du hältst \(q\) Aktien im Inventar und bewertest das Risiko im vereinfachten Modell mit \(R(q) = ${tex(c)}\,q^2\) Euro. Um wie viel wächst das Risiko pro zusätzlicher Aktie bei \(q = ${q}\) – was ist \(R'(${q})\)?</p>`,
        T`<p>You hold \(q\) shares in inventory and, in a simplified model, rate the risk as \(R(q) = ${tex(c)}\,q^2\) euros. By how much does the risk grow per extra share at \(q = ${q}\) – what is \(R'(${q})\)?</p>`),
      answer,
      unit: L('€ pro Aktie', 'euros per share'),
      percentHint: false,
      hints: [L(T`Potenzregel: \((q^2)' = 2q\); der Faktor \(${tex(c)}\) bleibt stehen.`, T`Power rule: \((q^2)' = 2q\); the factor \(${tex(c)}\) stays.`)],
      solution: L(T`\(R'(q) = ${tex(2 * c)}\,q\), also \(R'(${q}) = ${tex(answer)}\). Mit doppeltem Inventar wächst das Risiko pro Aktie doppelt so schnell – deshalb verschiebst du deine Quotes, wenn sich Inventar aufbaut.`,
        T`\(R'(q) = ${tex(2 * c)}\,q\), so \(R'(${q}) = ${tex(answer)}\). With twice the inventory, risk per share grows twice as fast – that is why you shift your quotes as inventory builds up.`),
      mistakes: mistakesFor(answer, [
        { value: c * q * q, message: L(T`Das ist das Risiko \(R(${q})\) selbst, nicht seine Änderung pro Aktie.`, T`That is the risk \(R(${q})\) itself, not its change per share.`) },
        { value: c * q, message: L(T`Die Hochzahl 2 kommt als Faktor nach vorn: \((q^2)' = 2q\).`, T`The exponent 2 moves to the front as a factor: \((q^2)' = 2q\).`) }
      ])
    };
  }

  // Decision: from the sign of the slope, move the quote closer, keep it, or move it further out.
  function mmQuoteDirection(rng) {
    const k = rng.pick([0.25, 0.4, 0.5, 1]);
    const d = rng.pick([1, 2, 3, 4, 5]);
    const best = 1 / k;
    const slope = 1 / d - k;
    const answer = Math.abs(slope) < 1e-9 ? 'keep' : slope > 0 ? 'wider' : 'tighter';
    const kTex = k === 1 ? '' : tex(k);
    const sign = answer === 'keep' ? '= 0' : slope > 0 ? T`\gt 0` : T`\lt 0`;
    const bestTex = (k === 1 ? '' : '1/' + tex(k) + ' = ') + tex(best);
    const kLin = k === 1 ? '' : tex(k) + '\\,';
    return {
      type: 'choice',
      prompt: L(T`<p>Im vereinfachten Modell ist dein erwarteter Gewinn pro Sekunde \(G(\delta) = \delta\, e^{-${kTex}\delta}\), wenn du \(\delta\) Cent vom Mittelkurs quotierst. Gerade quotierst du bei \(\delta = ${d}\) Cent. Was tust du?</p>`,
        T`<p>In a simplified model, your expected profit per second is \(G(\delta) = \delta\, e^{-${kTex}\delta}\) when you quote \(\delta\) cents from the mid-price. Right now you quote at \(\delta = ${d}\) cents. What do you do?</p>`),
      options: [
        { value: 'tighter', label: L('Näher an den Mittelkurs (kleineres δ)', 'Move closer to the mid-price (smaller δ)'), why: L(T`Bei \(\delta = ${d}\) ist \(\tfrac1\delta - ${tex(k)} ${sign}\). Das Maximum liegt bei \(\delta = ${tex(best)}\).`, T`At \(\delta = ${d}\), \(\tfrac1\delta - ${tex(k)} ${sign}\). The maximum lies at \(\delta = ${tex(best)}\).`) },
        { value: 'keep', label: L('Abstand beibehalten', 'Keep the distance'), why: L(T`Bei \(\delta = ${d}\) ist \(\tfrac1\delta - ${tex(k)} ${sign}\). Das Maximum liegt bei \(\delta = ${tex(best)}\).`, T`At \(\delta = ${d}\), \(\tfrac1\delta - ${tex(k)} ${sign}\). The maximum lies at \(\delta = ${tex(best)}\).`) },
        { value: 'wider', label: L('Weiter weg quotieren (größeres δ)', 'Quote further away (larger δ)'), why: L(T`Bei \(\delta = ${d}\) ist \(\tfrac1\delta - ${tex(k)} ${sign}\). Das Maximum liegt bei \(\delta = ${tex(best)}\).`, T`At \(\delta = ${d}\), \(\tfrac1\delta - ${tex(k)} ${sign}\). The maximum lies at \(\delta = ${tex(best)}\).`) }
      ],
      answer,
      hints: [
        L(T`Logarithmiere: \(\ln G = \ln\delta - ${kLin}\delta\). Da \(\ln\) wächst, steigt \(G\) genau dort, wo \(\ln G\) steigt.`, T`Take logs: \(\ln G = \ln\delta - ${kLin}\delta\). Since \(\ln\) is increasing, \(G\) rises exactly where \(\ln G\) rises.`),
        L(T`Ist die Ableitung \(\tfrac1\delta - ${tex(k)}\) bei \(\delta = ${d}\) positiv, negativ oder null?`, T`Is the derivative \(\tfrac1\delta - ${tex(k)}\) positive, negative or zero at \(\delta = ${d}\)?`)
      ],
      solution: L(T`\(\tfrac1{${d}} - ${tex(k)} ${sign}\): ` + (answer === 'wider' ? T`\(G\) steigt noch – weiter weg quotieren bringt mehr.` : answer === 'tighter' ? T`\(G\) fällt schon – so weit weg verlierst du zu viele Fills, also näher heran.` : 'Du stehst genau auf dem Gipfel.') + T` Das Maximum liegt bei \(\delta = ${bestTex}\) Cent.`,
        T`\(\tfrac1{${d}} - ${tex(k)} ${sign}\): ` + (answer === 'wider' ? T`\(G\) is still rising – quoting further away earns more.` : answer === 'tighter' ? T`\(G\) is already falling – this far away you lose too many fills, so move closer.` : 'you are right at the top.') + T` The maximum lies at \(\delta = ${bestTex}\) ${best === 1 ? 'cent' : 'cents'}.`)
    };
  }

  SL.registerBridge(AREA, 4, {
    title: L('Wie weit vom Mittelkurs quotieren?', 'How far from the mid-price to quote?'),
    summary: L('Weite Quotes bringen mehr pro Fill, werden aber seltener getroffen – wo die Ableitung null wird, liegt der beste Abstand.',
      'Wide quotes earn more per fill but are hit less often – the best distance lies where the derivative is zero.'),
    situation: L(T`<p>Du quotierst \(\delta\) Cent vom Mittelkurs entfernt und verdienst \(\delta\) Cent pro Fill. Doch je weiter weg, desto seltener die Fills. Im vereinfachten Modell dieses Levels ist dein erwarteter Gewinn pro Sekunde \(G(\delta) = \delta \cdot e^{-0{,}5\delta}\). Welcher Abstand ist der beste?</p>`,
      T`<p>You quote \(\delta\) cents away from the mid-price and earn \(\delta\) cents per fill. But the further away you are, the rarer the fills. In this level’s simplified model your expected profit per second is \(G(\delta) = \delta \cdot e^{-0.5\delta}\). Which distance is best?</p>`),
    contributes: L(T`<p>Oben auf dem Hügel ist die Steigung null. Mit Logarithmus: \(\ln G = \ln\delta - 0{,}5\,\delta\), also \[\frac{1}{\delta} - 0{,}5 = 0 \;\Rightarrow\; \delta = 2 \text{ Cent}\] mit \(G(2) = 2e^{-1} \approx ${tex(2 * Math.exp(-1), 2)}\) Cent pro Sekunde. Bei 1 Cent wären es nur \(e^{-0{,}5} \approx ${tex(Math.exp(-0.5), 2)}\), bei 4 Cent \(4e^{-2} \approx ${tex(4 * Math.exp(-2), 2)}\): Zu eng verschenkt Gewinn pro Fill, zu weit verliert Fills.</p>`,
      T`<p>At the top of the hill the slope is zero. Taking logs: \(\ln G = \ln\delta - 0.5\,\delta\), so \[\frac{1}{\delta} - 0.5 = 0 \;\Rightarrow\; \delta = 2 \text{ cents},\] with \(G(2) = 2e^{-1} \approx ${tex(2 * Math.exp(-1), 2)}\) cents per second. At 1 cent you would get only \(e^{-0.5} \approx ${tex(Math.exp(-0.5), 2)}\), at 4 cents \(4e^{-2} \approx ${tex(4 * Math.exp(-2), 2)}\): too tight gives away profit per fill, too wide loses fills.</p>`),
    later: L(T`<p>In Prozesse 8 maximierst du genauso \(\delta \cdot A e^{-\kappa\delta}\): Der beste Abstand ist \(\delta = 1/\kappa\), hier \(1/0{,}5 = 2\). Das Avellaneda–Stoikov-Modell fügt dann das Inventarrisiko hinzu – wie bei \(R'(q)\) in diesem Level wächst die Verschiebung deiner Quotes mit dem Inventar \(q\).</p>`,
      T`<p>In Processes 8 you maximise \(\delta \cdot A e^{-\kappa\delta}\) in the same way: the best distance is \(\delta = 1/\kappa\), here \(1/0.5 = 2\). The Avellaneda–Stoikov model then adds inventory risk – as with \(R'(q)\) in this level, the shift of your quotes grows with the inventory \(q\).</p>`),
    tasks: [mmFillSlope, mmRiskSlope, mmQuoteDirection]
  });
})(window.SL = window.SL || {});
