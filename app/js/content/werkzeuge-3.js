/* Werkzeuge, Level 3: Summen und Reihen. Five card lessons and the level's practice tasks. */
(function (SL) {
  'use strict';

  const T = String.raw;
  const L = SL.L;
  const { h, clear, typeset } = SL.ui;
  const { tex, num } = SL.fmt;
  const AREA = 'werkzeuge';
  const NS = 'http://www.w3.org/2000/svg';

  // ---------- Small helpers ----------

  const range = (a, b) => Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i);
  const fact = (k) => range(2, k).reduce((p, i) => p * i, 1);
  const total = (xs) => xs.reduce((s, x) => s + x, 0);
  const expPartial = (x, n) => total(range(0, n - 1).map((k) => Math.pow(x, k) / fact(k)));
  // Whole-number answers are exact.
  const intTol = () => ({ abs: 0.01, rel: 0 });
  // Inside TeX: "=" when the shown digits are exact, "≈" otherwise.
  const rel = (x, digits) => (Math.abs(Number(x.toFixed(digits)) - x) < 1e-9 ? '=' : T`\approx`);
  const eqTex = (x, digits) => rel(x, digits) + ' ' + tex(x, digits);

  // A filled rectangle in data coordinates, drawn on top of an SL.Chart.
  function block(chart, x0, x1, y0, y1, cls, gap) {
    const g = gap === undefined ? 1 : gap;
    const r = document.createElementNS(NS, 'rect');
    r.setAttribute('x', Math.min(chart.px(x0), chart.px(x1)) + g);
    r.setAttribute('y', Math.min(chart.py(y0), chart.py(y1)) + g);
    r.setAttribute('width', Math.max(0, Math.abs(chart.px(x1) - chart.px(x0)) - 2 * g));
    r.setAttribute('height', Math.max(0, Math.abs(chart.py(y1) - chart.py(y0)) - 2 * g));
    r.setAttribute('rx', 2);
    r.setAttribute('class', 'bar ' + cls);
    chart.svg.appendChild(r);
  }

  // Widget readouts: values that would round to zero are shown as "≈ 0" rather than a misleading "0".
  const readout = (v, digits) => (v !== 0 && Math.abs(v) < 0.5 * Math.pow(10, -digits) ? '≈ 0' : num(v, digits));
  const ADD_TERM = () => L('Nächsten Summanden addieren', 'Add the next term');
  const RESTART = () => L('Von vorn', 'Start again');

  // ---------- Widgets ----------

  const MACHINE_TERMS = {
    k: { tex: 'k', label: 'k', f: (k) => k },
    dbl: { tex: '2k', label: '2k', f: (k) => 2 * k },
    sq: { tex: 'k^2', label: 'k²', f: (k) => k * k }
  };

  // Sum machine: choose the term and the bounds, see which terms are added and the total.
  function sumMachine(el) {
    let term = 'sq';
    let lo = 1;
    let hi = 4;
    const formula = h('p', { class: 'sum-formula' });
    const chartBox = h('div', { class: 'chart-wrap' });
    const loSlider = SL.ui.slider({
      label: L('Untere Grenze', 'Lower bound'), min: 0, max: 8, step: 1, value: lo, format: (v) => String(v),
      onInput: (v) => {
        lo = v;
        if (hi < lo) {
          hi = lo;
          hiSlider.set(hi);
        }
        draw();
      }
    });
    const hiSlider = SL.ui.slider({
      label: L('Obere Grenze', 'Upper bound'), min: 0, max: 8, step: 1, value: hi, format: (v) => String(v),
      onInput: (v) => {
        hi = v;
        if (lo > hi) {
          lo = hi;
          loSlider.set(lo);
        }
        draw();
      }
    });
    const termSwitch = SL.ui.segmented({
      label: L('Summand', 'Term'),
      options: Object.keys(MACHINE_TERMS).map((key) => ({ value: key, label: MACHINE_TERMS[key].label })),
      value: term,
      onChange: (v) => {
        term = v;
        draw();
      }
    });
    el.append(h('div', { class: 'controls' }, termSwitch.el, loSlider.el, hiSlider.el), formula, chartBox,
      SL.ui.legend([{ cls: 'c-emp', label: L('wird addiert', 'added') }, { cls: 'c-muted', label: L('nicht in der Summe', 'not in the sum') }]));

    function draw() {
      const t = MACHINE_TERMS[term];
      const values = range(lo, hi).map(t.f);
      const expanded = values.length > 1 ? values.join(' + ') + ' = ' : '';
      formula.innerHTML = T`\(\displaystyle\sum_{k=${lo}}^{${hi}} ${t.tex} = ${expanded}${total(values)}\)`;
      typeset(formula);
      clear(chartBox);
      const bars = range(0, 8).map((k) => ({ x: k, y: t.f(k) }));
      const chart = SL.Chart(chartBox, { x: [-0.6, 8.6], y: [0, Math.max(...bars.map((b) => b.y)) * 1.1], height: 170, integerX: true, xLabel: L('Laufvariable k', 'index k') });
      chart.bars(bars.filter((b) => b.x < lo || b.x > hi), { cls: 'c-muted', width: 0.6 });
      chart.bars(bars.filter((b) => b.x >= lo && b.x <= hi), { cls: 'c-emp', width: 0.6 });
    }
    draw();
  }

  // 1 + 2 + … + n as a staircase; the same staircase upside down completes an n × (n + 1) rectangle.
  function staircase(el) {
    let n = 5;
    const chartBox = h('div', { class: 'chart-wrap' });
    const note = h('p', { class: 'sim-stats' });
    const s = SL.ui.slider({
      label: 'n', min: 1, max: 10, step: 1, value: n, format: (v) => String(v),
      onInput: (v) => {
        n = v;
        draw();
      }
    });
    el.append(h('div', { class: 'controls' }, s.el), chartBox,
      SL.ui.legend([{ cls: 'c-emp', label: L('Treppe 1 + 2 + … + n', 'staircase 1 + 2 + … + n') }, { cls: 'c-theory', label: L('dieselbe Treppe, umgedreht', 'the same staircase, upside down') }]),
      note);

    function draw() {
      clear(chartBox);
      const chart = SL.Chart(chartBox, {
        x: [0, n],
        y: [0, n + 1],
        height: 220,
        yAxis: false,
        grid: false,
        xTicks: range(1, n).map((k) => k - 0.5),
        xFormat: (v) => String(Math.round(v + 0.5)),
        xLabel: L('Spalte k', 'column k'),
        margin: { left: 12, right: 12 }
      });
      for (let k = 1; k <= n; k += 1) {
        for (let j = 0; j <= n; j += 1) block(chart, k - 1, k, j, j + 1, j < k ? 'c-emp' : 'c-theory', 1.5);
      }
      note.textContent = L('Blaue Kästchen: ', 'Blue blocks: ') + (n * (n + 1)) / 2;
    }
    draw();
  }

  // S and 3S written with an offset: the middle terms line up and cancel.
  function shiftTable(el) {
    const row = (label, cells) => h('tr', null, h('th', { html: label }),
      cells.map((c) => h('td', { class: c.hl ? 'is-hl' : null }, c.v)));
    el.appendChild(h('div', { class: 'table-scroll' }, h('table', { class: 'two-way' }, h('tbody', null,
      row(T`\(S\)`, [{ v: '1' }, { v: '3', hl: true }, { v: '9', hl: true }, { v: '27', hl: true }, { v: '' }]),
      row(T`\(3S\)`, [{ v: '' }, { v: '3', hl: true }, { v: '9', hl: true }, { v: '27', hl: true }, { v: '81' }])))));
  }

  // The terms of 1 + q + … + q^(n−1) as bars, with the sum added directly and by the formula.
  function geoExplorer(el) {
    let q = 2;
    let n = 5;
    const chartBox = h('div', { class: 'chart-wrap' });
    const note = h('p', { class: 'sim-stats' });
    const qSwitch = SL.ui.segmented({
      label: L('Faktor q', 'Ratio q'),
      options: [{ value: 0.5, label: 'q = 1/2' }, { value: 2, label: 'q = 2' }, { value: 3, label: 'q = 3' }],
      value: q,
      onChange: (v) => {
        q = v;
        draw();
      }
    });
    const nSlider = SL.ui.slider({
      label: L('Anzahl Summanden n', 'Number of terms n'), min: 1, max: 10, step: 1, value: n, format: (v) => String(v),
      onInput: (v) => {
        n = v;
        draw();
      }
    });
    el.append(h('div', { class: 'controls' }, qSwitch.el, nSlider.el), chartBox, note);

    function draw() {
      const terms = range(0, n - 1).map((k) => Math.pow(q, k));
      const formula = q > 1 ? (Math.pow(q, n) - 1) / (q - 1) : (1 - Math.pow(q, n)) / (1 - q);
      const qt = tex(q);
      const ft = q > 1 ? T`\dfrac{${qt}^{${n}} - 1}{${qt} - 1}` : T`\dfrac{1 - ${qt}^{${n}}}{1 - ${qt}}`;
      clear(chartBox);
      SL.Chart(chartBox, { x: [-0.6, 9.6], y: [0, Math.max(...terms) * 1.1], height: 170, integerX: true, xLabel: L('Exponent k', 'exponent k') })
        .bars(terms.map((y, k) => ({ x: k, y })), { cls: 'c-emp', width: 0.6 });
      note.innerHTML = L('Direkt addiert: ', 'Added directly: ') + '<strong>' + num(total(terms), 4) + '</strong>; ' +
        L('mit der Formel ', 'by the formula ') + T`\(${ft}\)` + ' = <strong>' + num(formula, 4) + '</strong>';
      typeset(note);
    }
    draw();
  }

  // A walk of 1 m, then 1/2 m, then 1/4 m, … towards a wall 2 m away.
  function halvingBar(el, steps) {
    const box = h('div', { class: 'chart-wrap' });
    el.appendChild(box);
    const ends = [0];
    for (let i = 0; i < steps; i += 1) ends.push(ends[i] + Math.pow(0.5, i));
    const chart = SL.Chart(box, {
      x: [0, 2], y: [0, 1], height: 70, yAxis: false, grid: false,
      xTicks: ends.concat([2]), xFormat: (v) => num(v, 3),
      margin: { left: 16, right: 16, top: 6 }
    });
    const colours = ['c-emp', 'c-alt', 'c-alt2', 'c-theory'];
    for (let i = 0; i < steps; i += 1) block(chart, ends[i], ends[i + 1], 0.15, 0.85, colours[i % colours.length], 1);
    chart.vline(2, { cls: 'c-bad' });
  }

  // Partial sums of the geometric series for an adjustable ratio q; done after ten terms.
  function geoPartialSums(el, api) {
    const NMAX = 20;
    let q = 0.5;
    let n = 1;
    const partial = (m) => total(range(0, m - 1).map((k) => Math.pow(q, k)));
    const chartBox = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats' });
    const qSlider = SL.ui.slider({
      label: L('Faktor q', 'Ratio q'), min: -0.9, max: 0.9, step: 0.1, value: q, format: (v) => num(v, 1),
      onInput: (v) => {
        q = Math.round(v * 10) / 10;
        draw();
      }
    });
    const add = SL.ui.button(ADD_TERM(), () => {
      if (n < NMAX) n += 1;
      draw();
      if (n >= 10) api.done();
    }, 'btn-primary');
    const restart = SL.ui.button(RESTART(), () => {
      n = 1;
      draw();
    });
    el.append(h('div', { class: 'controls' }, qSlider.el), h('div', { class: 'sim-buttons' }, add, restart), chartBox,
      SL.ui.legend([{ cls: 'c-emp', label: L('Teilsummen', 'partial sums') }, { cls: 'c-theory', label: L('Grenzwert 1/(1 − q)', 'limit 1/(1 − q)') }]),
      stats);

    function draw() {
      const limit = 1 / (1 - q);
      const top = Math.max(...range(1, NMAX).map(partial), limit) * 1.12;
      const pts = range(1, n).map((m) => [m, partial(m)]);
      clear(chartBox);
      SL.Chart(chartBox, { x: [0.5, NMAX + 0.5], y: [0, top], height: 200, integerX: true, xLabel: L('Anzahl Summanden n', 'number of terms n') })
        .hline(limit, { cls: 'c-theory', label: '1/(1 − q) = ' + num(limit, 3) })
        .line(pts, { cls: 'c-emp' })
        .dots(pts, { cls: 'c-emp', r: 3 });
      const last = pts[pts.length - 1][1];
      stats.textContent = L('Summanden: ', 'Terms: ') + n + '; Sₙ = ' + num(last, 5) + '; ' +
        L('Abstand zum Grenzwert: ', 'gap to the limit: ') + readout(Math.abs(limit - last), 5);
    }
    draw();
  }

  // 3^k against k!, the larger value in bold.
  function factorialTable(el) {
    const cell = (v, win) => (win ? '<strong>' + num(v, 0) + '</strong>' : num(v, 0));
    const rows = range(1, 10).map((k) => {
      const a = Math.pow(3, k);
      const b = fact(k);
      return [String(k), cell(a, a > b), cell(b, b > a)];
    });
    el.appendChild(h('div', { class: 'table-scroll' }, SL.ui.statTable(['k', T`\(3^k\)`, T`\(k!\)`], rows)));
  }

  // Partial sums of the series for e^x for an adjustable x; done after eight terms.
  function expPartialSums(el, api) {
    const NMAX = 16;
    let x = 1;
    let n = 1;
    const chartBox = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats' });
    const xSlider = SL.ui.slider({
      label: 'x', min: -2, max: 5, step: 0.5, value: x, format: (v) => num(v, 1),
      onInput: (v) => {
        x = v;
        draw();
      }
    });
    const add = SL.ui.button(ADD_TERM(), () => {
      if (n < NMAX) n += 1;
      draw();
      if (n >= 8) api.done();
    }, 'btn-primary');
    const restart = SL.ui.button(RESTART(), () => {
      n = 1;
      draw();
    });
    el.append(h('div', { class: 'controls' }, xSlider.el), h('div', { class: 'sim-buttons' }, add, restart), chartBox,
      SL.ui.legend([{ cls: 'c-emp', label: L('Teilsummen', 'partial sums') }, { cls: 'c-theory', label: L('Zielwert eˣ', 'target eˣ') }]),
      stats);

    function draw() {
      const target = Math.exp(x);
      const all = range(1, NMAX).map((m) => expPartial(x, m));
      const lo = Math.min(0, ...all);
      const hi = Math.max(...all, target);
      const pad = (hi - lo) * 0.1;
      const pts = range(1, n).map((m) => [m, expPartial(x, m)]);
      clear(chartBox);
      SL.Chart(chartBox, { x: [0.5, NMAX + 0.5], y: [lo < 0 ? lo - pad : 0, hi + pad], height: 210, integerX: true, xLabel: L('Anzahl Summanden', 'number of terms') })
        .hline(target, { cls: 'c-theory', label: 'eˣ ≈ ' + num(target, 3) })
        .line(pts, { cls: 'c-emp' })
        .dots(pts, { cls: 'c-emp', r: 3 });
      const lastTerm = Math.pow(x, n - 1) / fact(n - 1);
      stats.textContent = L('Summanden: ', 'Terms: ') + n + '; ' + L('letzter Summand ', 'last term ') + readout(lastTerm, 4) + '; ' +
        L('Teilsumme ', 'partial sum ') + num(pts[pts.length - 1][1], 4) + '; eˣ ≈ ' + num(target, 4);
    }
    draw();
  }

  // Poisson probabilities e^(−λ) λ^k / k! as bars, with their sum.
  function poissonBars(el) {
    const KMAX = 15;
    let lam = 2;
    const chartBox = h('div', { class: 'chart-wrap' });
    const note = h('p', { class: 'sim-stats' });
    const s = SL.ui.slider({
      label: 'λ', min: 0.5, max: 5, step: 0.5, value: lam, format: (v) => num(v, 1),
      onInput: (v) => {
        lam = v;
        draw();
      }
    });
    el.append(h('div', { class: 'controls' }, s.el), chartBox, note);

    function draw() {
      const ps = range(0, KMAX).map((k) => Math.exp(-lam) * Math.pow(lam, k) / fact(k));
      clear(chartBox);
      SL.Chart(chartBox, { x: [-0.6, KMAX + 0.6], y: [0, Math.max(...ps) * 1.15], height: 170, integerX: true, xLabel: L('Anzahl Orders k', 'number of orders k') })
        .bars(ps.map((y, k) => ({ x: k, y })), { cls: 'c-emp', width: 0.7 });
      note.textContent = L('Summe der Balken von k = 0 bis ' + KMAX + ': ', 'Sum of the bars from k = 0 to ' + KMAX + ': ') + num(total(ps), 6) +
        L(' (der Rest ab k = 16 ist winzig)', ' (the rest from k = 16 on is tiny)');
    }
    draw();
  }

  // ---------- Lesson 1 ----------

  SL.registerCardLesson({
    id: 'wz3-summenzeichen',
    area: AREA,
    level: 3,
    order: 1,
    title: L('Das Summenzeichen lesen', 'Reading the summation sign'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L(T`<p>Lange Summen schreibt man in der Mathematik mit einem einzigen griechischen Buchstaben ab. Was könnte das hier bedeuten?</p>\[\sum_{k=1}^{4} k\]`,
          T`<p>In mathematics, long sums are written in short form with a single Greek letter. What might this mean?</p>\[\sum_{k=1}^{4} k\]`),
        options: [
          { value: 'sum', label: T`\(1 + 2 + 3 + 4\)`, why: L('Genau das ist gemeint.', 'That is exactly what it means.') },
          { value: 'last', label: T`\(4\)`, why: L('Die 4 oben ist nur die Stelle, an der das Zählen aufhört.', 'The 4 at the top is only where the counting stops.') },
          { value: 'prod', label: T`\(1 \cdot 2 \cdot 3 \cdot 4\)`, why: L('Fürs Multiplizieren gibt es ein eigenes Zeichen. Das Sigma steht für Summe.', 'Multiplication has its own sign. Sigma stands for sum.') }
        ],
        explain: L(T`<p>\(\Sigma\) ist ein großes griechisches S (Sigma) – S wie Summe. Gelesen: „Summe über k von 1 bis 4“. Man lässt k nacheinander die Werte 1, 2, 3, 4 annehmen und addiert.</p>`,
          T`<p>\(\Sigma\) is a capital Greek S (sigma) – S for sum. Read: “the sum over k from 1 to 4”. You let k take the values 1, 2, 3, 4 one after another and add them up.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Wie viel ist also \(\displaystyle\sum_{k=1}^{4} k\)?</p>`, T`<p>So what is \(\displaystyle\sum_{k=1}^{4} k\)?</p>`),
        answer: 10,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 4, message: L('Das ist nur der letzte Summand. Addiere alle Werte von k.', 'That is only the last term. Add all the values of k.') },
          { value: 24, message: L('Das ist das Produkt 1 · 2 · 3 · 4. Das Summenzeichen addiert.', 'That is the product 1 · 2 · 3 · 4. The summation sign adds.') }
        ],
        explain: T`<p>\(1 + 2 + 3 + 4 = 10\).</p>`
      },
      {
        type: 'info',
        title: L('Die Teile des Summenzeichens', 'The parts of the summation sign'),
        body: L(T`\[\sum_{k=1}^{4} k^2\]<ul><li>Unten: die <strong>Laufvariable</strong> \(k\) und ihr Startwert 1.</li><li>Oben: der Endwert 4.</li><li>Rechts: der <strong>Summand</strong> – was für jedes k addiert wird.</li></ul><p>Probiere es aus: Ändere die Grenzen und den Summanden.</p>`,
          T`\[\sum_{k=1}^{4} k^2\]<ul><li>Below: the <strong>index</strong> \(k\) and its starting value 1.</li><li>Above: the final value 4.</li><li>On the right: the <strong>term</strong> – what is added for each k.</li></ul><p>Try it: change the bounds and the term.</p>`),
        widget: sumMachine
      },
      {
        type: 'choice',
        body: L(T`<p>Welche Zahlen addiert \(\displaystyle\sum_{k=1}^{4} k^2\)?</p>`, T`<p>Which numbers does \(\displaystyle\sum_{k=1}^{4} k^2\) add?</p>`),
        options: [
          { value: 'sq', label: T`\(1 + 4 + 9 + 16\)` },
          { value: 'lin', label: T`\(1 + 2 + 3 + 4\)`, why: L(T`Der Summand ist \(k^2\): Jeder Wert von k wird erst quadriert.`, T`The term is \(k^2\): each value of k is squared first.`) },
          { value: 'dbl', label: T`\(2 + 4 + 6 + 8\)`, why: L(T`Das wäre der Summand \(2k\). Hier steht \(k^2 = k \cdot k\).`, T`That would be the term \(2k\). Here it is \(k^2 = k \cdot k\).`) },
          { value: 'one', label: T`\(4^2 = 16\)`, why: L('Das Summenzeichen nimmt jeden Wert von k zwischen 1 und 4, nicht nur den letzten.', 'The summation sign takes every value of k from 1 to 4, not only the last one.') }
        ],
        answer: 'sq',
        layout: 'grid',
        explain: T`<p>\(1^2 + 2^2 + 3^2 + 4^2 = 1 + 4 + 9 + 16 = 30\).</p>`
      },
      {
        type: 'number',
        body: L(T`<p>Die Laufvariable muss nicht bei 1 starten. Berechne</p>\[\sum_{k=3}^{5} 2k.\]`, T`<p>The index does not have to start at 1. Compute</p>\[\sum_{k=3}^{5} 2k.\]`),
        answer: 24,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 30, message: L('Du hast bei k = 1 angefangen. Die untere Grenze ist 3.', 'You started at k = 1. The lower bound is 3.') },
          { value: 12, message: L(T`Du hast nur \(3 + 4 + 5\) addiert. Der Summand ist \(2k\).`, T`You only added \(3 + 4 + 5\). The term is \(2k\).`) },
          { value: 16, message: L('Auch k = 4 gehört dazu: Die Laufvariable nimmt jede ganze Zahl von 3 bis 5 an.', 'k = 4 counts as well: the index takes every whole number from 3 to 5.') }
        ],
        scaffold: {
          body: L('<p>Welche Werte nimmt k an?</p>', '<p>Which values does k take?</p>'),
          options: [{ value: 'a', label: '3, 4, 5' }, { value: 'b', label: '1, 2, 3, 4, 5' }, { value: 'c', label: L('3 und 5', '3 and 5') }],
          answer: 'a',
          explain: L('Genau: k = 3, 4, 5. Für jeden dieser Werte wird 2k addiert.', 'Exactly: k = 3, 4, 5. For each of these values, 2k is added.')
        },
        explain: T`<p>\(2 \cdot 3 + 2 \cdot 4 + 2 \cdot 5 = 6 + 8 + 10 = 24\).</p>`
      },
      {
        type: 'number',
        body: L(T`<p>Wie viele Summanden hat \(\displaystyle\sum_{k=3}^{10} k^2\)?</p>`, T`<p>How many terms does \(\displaystyle\sum_{k=3}^{10} k^2\) have?</p>`),
        answer: 8,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 7, message: L('10 − 3 = 7 vergisst einen: Beide Grenzen zählen mit. Zähle 3, 4, …, 10 nach.', '10 − 3 = 7 misses one: both bounds count. Count 3, 4, …, 10.') },
          { value: 10, message: L('Die Summe beginnt erst bei k = 3.', 'The sum only starts at k = 3.') }
        ],
        scaffold: {
          body: L(T`<p>Etwas kleiner: Wie viele Summanden hat \(\sum_{k=3}^{5}\)? Das sind k = 3, 4, 5.</p>`, T`<p>A bit smaller: how many terms does \(\sum_{k=3}^{5}\) have? That is k = 3, 4, 5.</p>`),
          options: [{ value: 2, label: '2' }, { value: 3, label: '3' }, { value: 5, label: '5' }],
          answer: 3,
          explain: L('Drei – eins mehr als 5 − 3.', 'Three – one more than 5 − 3.')
        },
        explain: L(T`<p>k = 3, 4, …, 10 sind \(10 - 3 + 1 = 8\) Werte. Allgemein: Von \(a\) bis \(b\) gibt es \(b - a + 1\) Summanden.</p>`,
          T`<p>k = 3, 4, …, 10 are \(10 - 3 + 1 = 8\) values. In general: from \(a\) to \(b\) there are \(b - a + 1\) terms.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Der Summand muss k gar nicht enthalten. Was ergibt</p>\[\sum_{k=1}^{5} 3\;?\]`, T`<p>The term does not even have to contain k. What is</p>\[\sum_{k=1}^{5} 3\;?\]`),
        answer: 15,
        tol: { abs: 0.01 },
        percentHint: false,
        hint: L('Schreib die Summe aus: Für jedes k = 1, 2, 3, 4, 5 wird der Summand addiert.', 'Write the sum out: for each k = 1, 2, 3, 4, 5 the term is added.'),
        mistakes: [{ value: 3, message: L('Die 3 wird für jeden Wert von k einmal addiert – also fünfmal.', 'The 3 is added once for every value of k – so five times.') }],
        explain: L(T`<p>\(3 + 3 + 3 + 3 + 3 = 5 \cdot 3 = 15\). Ein fester Summand wird so oft addiert, wie es Werte von k gibt.</p>`,
          T`<p>\(3 + 3 + 3 + 3 + 3 = 5 \cdot 3 = 15\). A fixed term is added as many times as there are values of k.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Jetzt umgekehrt: Wie schreibt man \(2 + 4 + 6 + \dots + 20\) mit dem Summenzeichen?</p>`, T`<p>Now the other way round: how do you write \(2 + 4 + 6 + \dots + 20\) with the summation sign?</p>`),
        options: [
          { value: 'right', label: T`\(\displaystyle\sum_{k=1}^{10} 2k\)` },
          { value: 'all', label: T`\(\displaystyle\sum_{k=2}^{20} k\)`, why: L('Das addiert alle Zahlen von 2 bis 20, also auch 3, 5, 7, …', 'That adds all numbers from 2 to 20, including 3, 5, 7, …') },
          { value: 'far', label: T`\(\displaystyle\sum_{k=1}^{20} 2k\)`, why: L('Das läuft bis 2 · 20 = 40. Der letzte Summand soll 20 sein.', 'That runs up to 2 · 20 = 40. The last term should be 20.') },
          { value: 'sq', label: T`\(\displaystyle\sum_{k=1}^{10} k^2\)`, why: L('Das sind die Quadratzahlen 1, 4, 9, …', 'Those are the squares 1, 4, 9, …') }
        ],
        answer: 'right',
        layout: 'grid',
        scaffold: {
          body: L('<p>Welcher Summand liefert für k = 1, 2, 3 die Zahlen 2, 4, 6?</p>', '<p>Which term gives 2, 4, 6 for k = 1, 2, 3?</p>'),
          options: [{ value: '2k', label: T`\(2k\)` }, { value: 'k1', label: T`\(k + 1\)` }, { value: 'kk', label: T`\(k^2\)` }],
          answer: '2k',
          explain: L(T`\(2k\) liefert 2, 4, 6, … Und bei welchem k ist \(2k = 20\)?`, T`\(2k\) gives 2, 4, 6, … And for which k is \(2k = 20\)?`)
        },
        explain: L(T`<p>Der Summand ist \(2k\), und \(2k = 20\) bei \(k = 10\). Also \(\sum_{k=1}^{10} 2k\).</p>`, T`<p>The term is \(2k\), and \(2k = 20\) at \(k = 10\). So \(\sum_{k=1}^{10} 2k\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Du weißt: \(\sum_{k=1}^{10} k = 55\). Wie viel ist dann \(\displaystyle\sum_{k=1}^{10} 3k\)?</p>`, T`<p>You know: \(\sum_{k=1}^{10} k = 55\). So what is \(\displaystyle\sum_{k=1}^{10} 3k\)?</p>`),
        answer: 165,
        tol: { abs: 0.01 },
        percentHint: false,
        hint: T`\(3 \cdot 1 + 3 \cdot 2 + \dots + 3 \cdot 10 = 3 \cdot (1 + 2 + \dots + 10)\)`,
        mistakes: [
          { value: 58, message: L('Die 3 wird nicht einmal dazuaddiert – sie multipliziert jeden Summanden: 3 · 1 + 3 · 2 + …', 'The 3 is not added once – it multiplies every term: 3 · 1 + 3 · 2 + …') },
          { value: 30, message: L(T`Das wäre \(\sum_{k=1}^{10} 3\). Der Summand ist aber \(3k\).`, T`That would be \(\sum_{k=1}^{10} 3\). But the term is \(3k\).`) }
        ],
        explain: L(T`<p>\(3 \cdot 55 = 165\). Ein fester Faktor lässt sich vor die Summe ziehen:</p>\[\sum_{k=1}^{10} 3k = 3 \cdot \sum_{k=1}^{10} k.\]`,
          T`<p>\(3 \cdot 55 = 165\). A constant factor can be pulled in front of the sum:</p>\[\sum_{k=1}^{10} 3k = 3 \cdot \sum_{k=1}^{10} k.\]`)
      },
      {
        type: 'number',
        body: L(T`<p>Ein Market Maker notiert nach jedem Fill die Änderung seines Inventars: \(x_1 = +2\), \(x_2 = -1\), \(x_3 = +3\), \(x_4 = 0\), \(x_5 = -2\). Die Laufvariable steht hier klein unten am x. Wie groß ist</p>\[\sum_{i=1}^{5} x_i\;?\]`,
          T`<p>After each fill, a market maker notes the change in inventory: \(x_1 = +2\), \(x_2 = -1\), \(x_3 = +3\), \(x_4 = 0\), \(x_5 = -2\). Here the index sits as a small subscript on the x. What is</p>\[\sum_{i=1}^{5} x_i\;?\]`),
        answer: 2,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 8, message: L('Das ist das gehandelte Volumen ohne Vorzeichen. Verkäufe senken das Inventar und zählen negativ.', 'That is the traded volume without signs. Sells reduce the inventory and count as negative.') },
          { value: 15, message: L(T`Addiert werden die Werte \(x_i\), nicht die Indizes 1 bis 5.`, T`You add the values \(x_i\), not the indices 1 to 5.`) }
        ],
        explain: L(T`<p>\(2 - 1 + 3 + 0 - 2 = 2\): Am Ende hält er 2 Lots mehr als am Anfang. Das Summenzeichen funktioniert mit jeder Liste von Zahlen – nicht nur mit Formeln in k.</p>`,
          T`<p>\(2 - 1 + 3 + 0 - 2 = 2\): at the end the market maker holds 2 lots more than at the start. The summation sign works with any list of numbers – not only with formulas in k.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Berechne \(\displaystyle\sum_{k=0}^{3} 2^k\).</p>`, T`<p>Compute \(\displaystyle\sum_{k=0}^{3} 2^k\).</p>`),
        answer: 15,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 14, message: L(T`Die Summe startet bei k = 0, und \(2^0 = 1\).`, T`The sum starts at k = 0, and \(2^0 = 1\).`) },
          { value: 7, message: L(T`k läuft bis 3 – auch \(2^3 = 8\) gehört dazu.`, T`k runs up to 3 – so \(2^3 = 8\) belongs to the sum too.`) }
        ],
        explain: T`<p>\(2^0 + 2^1 + 2^2 + 2^3 = 1 + 2 + 4 + 8 = 15\).</p>`
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Ein fairer Würfel zeigt jede Augenzahl k = 1, …, 6 mit Wahrscheinlichkeit \(\tfrac16\). Berechne</p>\[\sum_{k=1}^{6} k \cdot \tfrac16.\]`,
          T`<p>A fair die shows each number k = 1, …, 6 with probability \(\tfrac16\). Compute</p>\[\sum_{k=1}^{6} k \cdot \tfrac16.\]`),
        answer: 3.5,
        answerText: L('21/6 = 3,5', '21/6 = 3.5'),
        percentHint: false,
        mistakes: [
          { value: 21, message: L(T`Der Faktor \(\tfrac16\) fehlt – er steckt in jedem Summanden.`, T`The factor \(\tfrac16\) is missing – it is part of every term.`) },
          { value: 1, message: L(T`Das wäre \(\sum_{k=1}^{6} \tfrac16\). Der Summand ist \(k \cdot \tfrac16\).`, T`That would be \(\sum_{k=1}^{6} \tfrac16\). The term is \(k \cdot \tfrac16\).`) }
        ],
        explain: L(T`<p>\(\tfrac16 \cdot (1 + 2 + \dots + 6) = \tfrac{21}{6} = 3{,}5\). Das ist die mittlere Augenzahl – ein erster Blick auf den Erwartungswert, dem du in Wahrscheinlichkeit Level 4 wieder begegnest.</p>`,
          T`<p>\(\tfrac16 \cdot (1 + 2 + \dots + 6) = \tfrac{21}{6} = 3.5\). That is the average roll – a first glimpse of the expected value, which you will meet again in Probability level 4.</p>`)
      }
    ]
  });

  // ---------- Lesson 2 ----------

  SL.registerCardLesson({
    id: 'wz3-arithmetisch',
    area: AREA,
    level: 3,
    order: 2,
    title: L('Arithmetische Summen', 'Arithmetic sums'),
    minutes: 10,
    cards: [
      {
        type: 'estimate',
        body: L(T`<p>Der Legende nach sollte der junge Carl Friedrich Gauß in der Schule alle Zahlen von 1 bis 100 addieren – und war nach wenigen Minuten fertig. Schätze: Wie groß ist \(1 + 2 + \dots + 100\)?</p>`,
          T`<p>Legend has it that the young Carl Friedrich Gauss was told at school to add up all numbers from 1 to 100 – and was done a few minutes later. Estimate: how big is \(1 + 2 + \dots + 100\)?</p>`),
        slider: { label: L('Deine Schätzung', 'Your estimate'), min: 1000, max: 10000, step: 100, value: 3000, format: (v) => num(v, 0) },
        feedback(v) {
          return L('Deine Schätzung: <strong>' + num(v, 0) + '</strong>. Drei Karten weiter rechnest du das Ergebnis aus – im Kopf.',
            'Your estimate: <strong>' + num(v, 0) + '</strong>. Three cards from now you will work out the result – in your head.');
        }
      },
      {
        type: 'number',
        body: L('<p>Gauß’ Trick: Er bildete Paare von außen nach innen – 1 mit 100, 2 mit 99, 3 mit 98, … Welche Summe hat jedes Paar?</p>',
          '<p>Gauss’s trick: he paired the numbers from the outside in – 1 with 100, 2 with 99, 3 with 98, … What does each pair add up to?</p>'),
        answer: 101,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [{ value: 100, message: L('Rechne nach: 1 + 100 = 101.', 'Check: 1 + 100 = 101.') }],
        explain: L('<p>Jedes Paar ergibt 101: Geht die eine Zahl um 1 hoch, geht die andere um 1 runter.</p>', '<p>Every pair gives 101: when one number goes up by 1, the other goes down by 1.</p>')
      },
      {
        type: 'number',
        given: L('Gauß’ Trick: Die Zahlen 1 bis 100 werden von außen nach innen zu Paaren zusammengefasst – 1 mit 100, 2 mit 99, 3 mit 98, …',
          'Gauss’s trick: the numbers 1 to 100 are paired from the outside in – 1 with 100, 2 with 99, 3 with 98, …'),
        body: L('<p>Wie viele solcher Paare gibt es bei den Zahlen 1 bis 100?</p>', '<p>How many such pairs are there among the numbers 1 to 100?</p>'),
        answer: 50,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 100, message: L('Jedes Paar besteht aus zwei Zahlen – 100 Zahlen ergeben also halb so viele Paare.', 'Each pair uses two numbers – so 100 numbers make half as many pairs.') },
          { value: 99, message: L('Jedes Paar besteht aus zwei Zahlen – 100 Zahlen ergeben also halb so viele Paare.', 'Each pair uses two numbers – so 100 numbers make half as many pairs.') }
        ],
        scaffold: {
          body: L('<p>Etwas kleiner: Die Zahlen 1 bis 10 als Paare (1, 10), (2, 9), …, (5, 6). Wie viele Paare sind das?</p>', '<p>A bit smaller: the numbers 1 to 10 as pairs (1, 10), (2, 9), …, (5, 6). How many pairs is that?</p>'),
          options: [{ value: 5, label: '5' }, { value: 9, label: '9' }, { value: 10, label: '10' }],
          answer: 5,
          explain: L('Fünf – die Hälfte von 10.', 'Five – half of 10.')
        },
        explain: L('<p>50 Paare – die Hälfte von 100. Das innerste Paar ist (50, 51).</p>', '<p>50 pairs – half of 100. The innermost pair is (50, 51).</p>')
      },
      {
        type: 'number',
        given: L('Gauß’ Trick: Die Zahlen 1 bis 100 werden von außen nach innen zu Paaren zusammengefasst (1 mit 100, 2 mit 99, …); jedes Paar ergibt 101, und es gibt 50 solche Paare.',
          'Gauss’s trick: the numbers 1 to 100 are paired from the outside in (1 with 100, 2 with 99, …); each pair adds up to 101, and there are 50 such pairs.'),
        body: L(T`<p>Wie groß ist damit \(1 + 2 + \dots + 100\)?</p>`, T`<p>So what is \(1 + 2 + \dots + 100\)?</p>`),
        answer: 5050,
        tol: intTol(5050),
        percentHint: false,
        mistakes: [
          { value: 10100, message: L('101 · 100 zählt jede Zahl doppelt. Es sind nur 50 Paare.', '101 · 100 counts every number twice. There are only 50 pairs.') },
          { value: 5000, message: L('Fast: Jedes Paar ergibt 101, nicht 100.', 'Close: each pair gives 101, not 100.') }
        ],
        explain: L(T`<p>\(50 \cdot 101 = 5050\). Vergleiche mit deiner Schätzung.</p>`, T`<p>\(50 \cdot 101 = 5050\). Compare with your estimate.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Ein Bild dazu: \(1 + 2 + \dots + n\) als Treppe aus Kästchen (blau). Eine zweite, umgedrehte Treppe (orange) ergänzt sie zu einem Rechteck. Wie viele Kästchen hat das Rechteck?</p>`,
          T`<p>A picture of it: \(1 + 2 + \dots + n\) as a staircase of blocks (blue). A second staircase, upside down (orange), completes it to a rectangle. How many blocks does the rectangle have?</p>`),
        widget: staircase,
        options: [
          { value: 'nn1', label: T`\(n \cdot (n+1)\)` },
          { value: 'nn', label: T`\(n \cdot n\)`, why: L('Zähle die Zeilen: Das Rechteck ist eine Zeile höher als breit.', 'Count the rows: the rectangle is one row taller than it is wide.') },
          { value: '2n', label: T`\(2n\)`, why: L('Das Rechteck hat n Spalten mit je n + 1 Kästchen – das ist viel mehr als 2n.', 'The rectangle has n columns of n + 1 blocks each – far more than 2n.') }
        ],
        answer: 'nn1',
        layout: 'grid',
        explain: L(T`<p>\(n\) Spalten mal \(n + 1\) Zeilen. Die blaue Treppe ist genau die Hälfte davon:</p>\[\sum_{k=1}^{n} k = \frac{n(n+1)}{2}.\]<p>Für \(n = 100\): \(\tfrac{100 \cdot 101}{2} = 5050\).</p>`,
          T`<p>\(n\) columns times \(n + 1\) rows. The blue staircase is exactly half of it:</p>\[\sum_{k=1}^{n} k = \frac{n(n+1)}{2}.\]<p>For \(n = 100\): \(\tfrac{100 \cdot 101}{2} = 5050\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Berechne mit der Formel \(1 + 2 + \dots + 20\).</p>`, T`<p>Use the formula to compute \(1 + 2 + \dots + 20\).</p>`),
        answer: 210,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 420, message: L('Das ist das ganze Rechteck. Die Summe ist die Hälfte davon.', 'That is the whole rectangle. The sum is half of it.') },
          { value: 200, message: L(T`\(\tfrac{n^2}{2}\) ist etwas zu klein: Das Rechteck hat \(n \cdot (n+1)\) Kästchen.`, T`\(\tfrac{n^2}{2}\) is a little too small: the rectangle has \(n \cdot (n+1)\) blocks.`) },
          { value: 190, message: L(T`Achte auf \(n + 1\), nicht \(n - 1\).`, T`Careful: it is \(n + 1\), not \(n - 1\).`) }
        ],
        explain: T`<p>\(\tfrac{20 \cdot 21}{2} = 210\).</p>`
      },
      {
        type: 'number',
        given: L(T`Gauß’ Ergebnis: \(1 + 2 + \dots + 100 = 5050\).`, T`Gauss’s result: \(1 + 2 + \dots + 100 = 5050\).`),
        body: L('<p>Noch ein Blick auf 1 + 2 + … + 100: Was ist der <strong>Durchschnitt</strong> der 100 Zahlen 1, 2, …, 100?</p>',
          '<p>One more look at 1 + 2 + … + 100: what is the <strong>average</strong> of the 100 numbers 1, 2, …, 100?</p>'),
        answer: 50.5,
        tol: { abs: 0.01, rel: 0 },
        percentHint: false,
        hint: L('Durchschnitt = Summe geteilt durch Anzahl. Die Summe kennst du schon.', 'Average = sum divided by count. You already know the sum.'),
        mistakes: [{ value: 50, message: L('Fast: Die Mitte zwischen 1 und 100 liegt bei 50,5.', 'Close: halfway between 1 and 100 is 50.5.') }],
        explain: L(T`<p>\(\tfrac{5050}{100} = 50{,}5\) – genau die Mitte zwischen erstem und letztem Summanden, \(\tfrac{1 + 100}{2}\). Wachsen die Zahlen in gleichen Schritten (eine <strong>arithmetische</strong> Summe), gilt deshalb:</p>\[\text{Summe} = \text{Anzahl} \cdot \frac{\text{erster} + \text{letzter}}{2}.\]`,
          T`<p>\(\tfrac{5050}{100} = 50.5\) – exactly halfway between the first and the last term, \(\tfrac{1 + 100}{2}\). So when the numbers grow in equal steps (an <strong>arithmetic</strong> sum):</p>\[\text{sum} = \text{count} \cdot \frac{\text{first} + \text{last}}{2}.\]`)
      },
      {
        type: 'number',
        body: L(T`<p>Die Regel funktioniert auch, wenn die Summe nicht bei 1 beginnt. Berechne \(11 + 12 + \dots + 30\).</p>`,
          T`<p>The rule also works when the sum does not start at 1. Compute \(11 + 12 + \dots + 30\).</p>`),
        answer: 410,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 465, message: L('Das ist 1 + … + 30. Die Zahlen 1 bis 10 gehören nicht dazu.', 'That is 1 + … + 30. The numbers 1 to 10 are not included.') },
          { value: 389.5, message: L('Es sind 20 Summanden, nicht 19: Beide Grenzen zählen mit.', 'There are 20 terms, not 19: both ends count.') }
        ],
        scaffold: {
          body: L(T`<p>Wie viele Summanden hat \(11 + 12 + \dots + 30\)?</p>`, T`<p>How many terms does \(11 + 12 + \dots + 30\) have?</p>`),
          options: [{ value: 19, label: '19' }, { value: 20, label: '20' }, { value: 30, label: '30' }],
          answer: 20,
          explain: L('30 − 11 + 1 = 20, wie beim Summenzeichen.', '30 − 11 + 1 = 20, just as with the summation sign.')
        },
        explain: L(T`<p>\(20 \cdot \tfrac{11 + 30}{2} = 20 \cdot 20{,}5 = 410\). Probe: \((1 + \dots + 30) - (1 + \dots + 10) = 465 - 55 = 410\).</p>`,
          T`<p>\(20 \cdot \tfrac{11 + 30}{2} = 20 \cdot 20.5 = 410\). Check: \((1 + \dots + 30) - (1 + \dots + 10) = 465 - 55 = 410\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Auch größere Schritte sind erlaubt. Berechne die Summe der ungeraden Zahlen \(1 + 3 + 5 + \dots + 19\).</p>`,
          T`<p>Larger steps are allowed too. Compute the sum of the odd numbers \(1 + 3 + 5 + \dots + 19\).</p>`),
        answer: 100,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 190, message: L('Zähle nur die ungeraden Zahlen: 1, 3, …, 19 sind 10 Stück, nicht 19.', 'Count only the odd numbers: 1, 3, …, 19 are 10 numbers, not 19.') },
          { value: 200, message: L('Es sind 10 Summanden, nicht 20.', 'There are 10 terms, not 20.') }
        ],
        scaffold: {
          body: L('<p>Wie viele ungerade Zahlen gibt es von 1 bis 19?</p>', '<p>How many odd numbers are there from 1 to 19?</p>'),
          options: [{ value: 9, label: '9' }, { value: 10, label: '10' }, { value: 19, label: '19' }],
          answer: 10,
          explain: L('Zehn: 1, 3, 5, 7, 9, 11, 13, 15, 17, 19.', 'Ten: 1, 3, 5, 7, 9, 11, 13, 15, 17, 19.')
        },
        explain: L(T`<p>\(10 \cdot \tfrac{1 + 19}{2} = 100 = 10^2\). Die ersten \(n\) ungeraden Zahlen ergeben immer \(n^2\) – probier es mit \(1 + 3 + 5\) aus.</p>`,
          T`<p>\(10 \cdot \tfrac{1 + 19}{2} = 100 = 10^2\). The first \(n\) odd numbers always add up to \(n^2\) – try it with \(1 + 3 + 5\).</p>`)
      },
      {
        type: 'number',
        body: L('<p>Ein Market Maker stellt Kauf-Quotes auf zehn Preisstufen ins Orderbuch: 2 Lots auf der besten Stufe, 4 auf der nächsten, 6 auf der dritten, … und 20 auf der zehnten. Wie viele Lots bietet er insgesamt?</p>',
          '<p>A market maker places buy quotes on ten price levels of the order book: 2 lots at the best level, 4 at the next, 6 at the third, … and 20 at the tenth. How many lots does the market maker bid in total?</p>'),
        answer: 110,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 55, message: L('Das ist 1 + … + 10. Auf jeder Stufe liegen doppelt so viele Lots.', 'That is 1 + … + 10. Each level holds twice as many lots.') },
          { value: 220, message: L('Das Halbieren fehlt: 10 Summanden, Durchschnitt (2 + 20)/2 = 11.', 'You still need to halve: 10 terms, average (2 + 20)/2 = 11.') }
        ],
        explain: L(T`<p>\(\sum_{k=1}^{10} 2k = 2 \cdot 55 = 110\) – oder \(10 \cdot \tfrac{2 + 20}{2} = 110\). Solche Leitern aus Quotes, die vom Mittelkurs weg größer werden, sind im Market Making üblich.</p>`,
          T`<p>\(\sum_{k=1}^{10} 2k = 2 \cdot 55 = 110\) – or \(10 \cdot \tfrac{2 + 20}{2} = 110\). Such ladders of quotes that grow away from the mid-price are common in market making.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Berechne \(1 + 2 + \dots + 50\).</p>`, T`<p>Compute \(1 + 2 + \dots + 50\).</p>`),
        answer: 1275,
        tol: intTol(1275),
        percentHint: false,
        mistakes: [
          { value: 2550, message: L(T`Das ist \(n(n + 1)\) – die Hälfte fehlt.`, T`That is \(n(n + 1)\) – you still need to halve it.`) },
          { value: 1250, message: L(T`\(\tfrac{50^2}{2}\) ist zu klein: Es heißt \(\tfrac{n(n+1)}{2}\).`, T`\(\tfrac{50^2}{2}\) is too small: it is \(\tfrac{n(n+1)}{2}\).`) }
        ],
        explain: T`<p>\(\tfrac{50 \cdot 51}{2} = 1275\).</p>`
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Ein Trader kauft an 20 aufeinanderfolgenden Tagen: am ersten Tag 21 Aktien, am zweiten 22, … am letzten 40. Wie viele Aktien hat er insgesamt gekauft?</p>',
          '<p>A trader buys on 20 consecutive days: 21 shares on the first day, 22 on the second, … 40 on the last. How many shares has the trader bought in total?</p>'),
        answer: 610,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 820, message: L('Das ist 1 + … + 40. Gekauft wurde erst ab 21.', 'That is 1 + … + 40. The purchases start at 21.') },
          { value: 579.5, message: L('Es sind 20 Summanden, nicht 19.', 'There are 20 terms, not 19.') }
        ],
        explain: L(T`<p>\(20 \cdot \tfrac{21 + 40}{2} = 20 \cdot 30{,}5 = 610\).</p>`, T`<p>\(20 \cdot \tfrac{21 + 40}{2} = 20 \cdot 30.5 = 610\).</p>`)
      }
    ]
  });

  // ---------- Lesson 3 ----------

  const G9 = (1 - Math.pow(0.9, 10)) / 0.1;

  SL.registerCardLesson({
    id: 'wz3-geometrisch',
    area: AREA,
    level: 3,
    order: 3,
    title: L('Geometrische Summen', 'Geometric sums'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L('<p>Ein Spieler setzt beim Roulette auf Rot: erst 1 €, nach jedem Verlust das Doppelte – 2 €, 4 €, 8 €, … Er verliert zehnmal hintereinander. Wie viel hat er insgesamt verloren?</p>',
          '<p>A gambler bets on red at roulette: first €1, and after every loss double the stake – €2, €4, €8, … The gambler loses ten times in a row. How much has been lost in total?</p>'),
        options: [
          { value: 'a', label: L('etwa 100 €', 'about €100'), why: L('Das reicht nicht weit – schon der zehnte Einsatz allein ist 512 €.', 'That does not go far – the tenth stake alone is €512.') },
          { value: 'b', label: L('etwa 500 €', 'about €500'), why: L('Der zehnte Einsatz allein ist schon 512 €. Was kommt davor noch dazu?', 'The tenth stake alone is already €512. What comes on top of that?') },
          { value: 'c', label: L('etwa 1000 €', 'about €1000'), why: L('Gutes Gespür – wir prüfen es gleich.', 'Good instinct – we will check it shortly.') },
          { value: 'd', label: L('etwa 5000 €', 'about €5000'), why: L('Die Einsätze wachsen schnell, aber so viel ist es nicht.', 'The stakes grow fast, but not that fast.') }
        ],
        explain: L('Rechnen wir es aus – zuerst mit wenigen Runden.', 'Let’s work it out – first with only a few rounds.')
      },
      {
        type: 'number',
        body: L(T`<p>Nach vier Verlusten: Wie viel ist \(1 + 2 + 4 + 8\)?</p>`, T`<p>After four losses: what is \(1 + 2 + 4 + 8\)?</p>`),
        answer: 15,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [{ value: 16, message: L('Das ist der nächste Einsatz. Addiere nur die vier verlorenen.', 'That is the next stake. Add only the four that were lost.') }],
        explain: L('<p>15 – genau einen Euro weniger als der nächste Einsatz von 16 €.</p>', '<p>15 – exactly one euro less than the next stake of €16.</p>')
      },
      {
        type: 'choice',
        body: L(T`<p>Fällt dir ein Muster auf?</p><p>\(1 = 2 - 1\)<br>\(1 + 2 = 4 - 1\)<br>\(1 + 2 + 4 = 8 - 1\)<br>\(1 + 2 + 4 + 8 = 16 - 1\)</p><p>Wie viel ist dann \(1 + 2 + 4 + \dots + 512\) (zehn Summanden)?</p>`,
          T`<p>Do you see a pattern?</p><p>\(1 = 2 - 1\)<br>\(1 + 2 = 4 - 1\)<br>\(1 + 2 + 4 = 8 - 1\)<br>\(1 + 2 + 4 + 8 = 16 - 1\)</p><p>So what is \(1 + 2 + 4 + \dots + 512\) (ten terms)?</p>`),
        options: [
          { value: 1023, label: '1023' },
          { value: 511, label: '511', why: L('511 = 512 − 1 ist die Summe bis 256. Der letzte Summand 512 kommt noch dazu.', '511 = 512 − 1 is the sum up to 256. The last term 512 still has to be added.') },
          { value: 1024, label: '1024', why: L('Fast – das Muster sagt: eins weniger als der nächste Einsatz.', 'Close – the pattern says: one less than the next stake.') },
          { value: 5120, label: '5120', why: L('Das wäre zehnmal 512. Die früheren Einsätze sind viel kleiner.', 'That would be ten times 512. The earlier stakes are much smaller.') }
        ],
        answer: 1023,
        layout: 'grid',
        explain: L('<p>1023 € = 1024 − 1. Der Spieler hat 1023 € riskiert, um am Ende 1 € zu gewinnen – die Verdopplungsstrategie ist viel teurer, als sie aussieht. Dasselbe gilt im Handel, wenn man eine Verlustposition immer wieder verdoppelt.</p>',
          '<p>€1023 = 1024 − 1. The gambler has risked €1023 to win €1 in the end – the doubling strategy is far more expensive than it looks. The same holds in trading when you keep doubling a losing position.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Bei 1, 2, 4, 8, … entsteht jeder Summand aus dem vorigen durch Multiplizieren mit demselben Faktor (hier 2). Solche Summen heißen <strong>geometrisch</strong>. Welche Summe ist geometrisch?</p>',
          '<p>In 1, 2, 4, 8, … each term arises from the previous one by multiplying with the same factor (here 2). Such sums are called <strong>geometric</strong>. Which sum is geometric?</p>'),
        options: [
          { value: 'g', label: T`\(3 + 6 + 12 + 24\)` },
          { value: 'a', label: T`\(3 + 6 + 9 + 12\)`, why: L('Hier wird jedes Mal 3 addiert – das ist eine arithmetische Summe.', 'Here 3 is added each time – that is an arithmetic sum.') },
          { value: 'sq', label: T`\(1 + 4 + 9 + 16\)`, why: L('Quadratzahlen: 4/1 = 4, aber 9/4 = 2,25 – der Faktor ändert sich.', 'Squares: 4/1 = 4, but 9/4 = 2.25 – the factor changes.') }
        ],
        answer: 'g',
        explain: L(T`<p>\(3 \to 6 \to 12 \to 24\): immer mal 2. Den festen Faktor nennen wir \(q\) (wie Quotient). Hier ist \(q = 2\).</p>`,
          T`<p>\(3 \to 6 \to 12 \to 24\): always times 2. We call the fixed factor the <strong>ratio</strong> \(q\). Here \(q = 2\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Ein Trick, der für jedes \(q\) funktioniert. Nimm \(S = 1 + 3 + 9 + 27\) (also \(q = 3\)) und multipliziere mit 3. Die Tabelle schreibt beide Summen versetzt untereinander. Wie viel ist \(3S - S\)?</p>`,
          T`<p>A trick that works for any \(q\). Take \(S = 1 + 3 + 9 + 27\) (so \(q = 3\)) and multiply by 3. The table writes both sums one below the other, shifted. What is \(3S - S\)?</p>`),
        widget: shiftTable,
        answer: 80,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 82, message: L('Achte auf das Vorzeichen: 81 − 1, nicht 81 + 1.', 'Watch the sign: 81 − 1, not 81 + 1.') },
          { value: 120, message: L('Das ist 3S selbst. Ziehe S noch ab.', 'That is 3S itself. You still have to subtract S.') }
        ],
        scaffold: {
          body: L(T`<p>Welche Summanden kommen in \(S\) <em>und</em> in \(3S\) vor?</p>`, T`<p>Which terms appear in \(S\) <em>and</em> in \(3S\)?</p>`),
          options: [{ value: 'mid', label: L('3, 9 und 27', '3, 9 and 27') }, { value: 'ends', label: L('1 und 81', '1 and 81') }, { value: 'none', label: L('keine', 'none') }],
          answer: 'mid',
          explain: L('Genau – die heben sich bei 3S − S weg. Übrig bleiben 81 und 1.', 'Exactly – they cancel in 3S − S. What remains are 81 and 1.')
        },
        explain: L(T`<p>Die mittleren Summanden heben sich weg: \(3S - S = 81 - 1 = 80\).</p>`, T`<p>The middle terms cancel: \(3S - S = 81 - 1 = 80\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Aus \(3S - S = 80\) folgt \(2S = 80\). Wie groß ist \(S\)?</p>`, T`<p>From \(3S - S = 80\) it follows that \(2S = 80\). What is \(S\)?</p>`),
        answer: 40,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [{ value: 80, message: L('80 ist 2S. Teile noch durch 2.', '80 is 2S. Divide by 2.') }],
        explain: L(T`<p>\(S = 40\). Probe: \(1 + 3 + 9 + 27 = 40\).</p>`, T`<p>\(S = 40\). Check: \(1 + 3 + 9 + 27 = 40\).</p>`)
      },
      {
        type: 'info',
        title: L('Die Formel für geometrische Summen', 'The formula for geometric sums'),
        body: L(T`<p>Derselbe Trick allgemein: Für \(S = 1 + q + q^2 + \dots + q^{n-1}\) (das sind \(n\) Summanden) bleibt bei \(qS - S\) nur \(q^n - 1\) übrig. Also gilt für \(q \ne 1\):</p>\[1 + q + \dots + q^{n-1} = \frac{q^n - 1}{q - 1} = \frac{1 - q^n}{1 - q}.\]<p>Prüfe die Formel im Rechner.</p>`,
          T`<p>The same trick in general: for \(S = 1 + q + q^2 + \dots + q^{n-1}\) (that is \(n\) terms), only \(q^n - 1\) is left in \(qS - S\). So for \(q \ne 1\):</p>\[1 + q + \dots + q^{n-1} = \frac{q^n - 1}{q - 1} = \frac{1 - q^n}{1 - q}.\]<p>Check the formula in the calculator.</p>`),
        widget: geoExplorer
      },
      {
        type: 'number',
        body: L(T`<p>Berechne mit der Formel \(1 + 3 + 9 + \dots + 3^5\).</p>`, T`<p>Use the formula to compute \(1 + 3 + 9 + \dots + 3^5\).</p>`),
        answer: 364,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 121, message: L(T`Zähle die Summanden: \(3^0\) bis \(3^5\) sind 6 Stück, also gehört \(3^6\) in die Formel.`, T`Count the terms: \(3^0\) to \(3^5\) are 6 of them, so \(3^6\) goes into the formula.`) },
          { value: 728, message: L(T`Teile noch durch \(q - 1 = 2\).`, T`You still have to divide by \(q - 1 = 2\).`) }
        ],
        scaffold: {
          body: L(T`<p>Wie viele Summanden hat \(1 + 3 + 9 + \dots + 3^5\)?</p>`, T`<p>How many terms does \(1 + 3 + 9 + \dots + 3^5\) have?</p>`),
          options: [{ value: 5, label: '5' }, { value: 6, label: '6' }, { value: 243, label: '243' }],
          answer: 6,
          explain: L(T`Sechs: \(3^0, 3^1, \dots, 3^5\). Also ist \(n = 6\).`, T`Six: \(3^0, 3^1, \dots, 3^5\). So \(n = 6\).`)
        },
        explain: T`<p>\(n = 6\): \(\tfrac{3^6 - 1}{3 - 1} = \tfrac{729 - 1}{2} = 364\).</p>`
      },
      {
        type: 'number',
        body: L(T`<p>Jetzt ein Faktor kleiner als 1: \(q = \tfrac12\). Berechne</p>\[1 + \tfrac12 + \tfrac14 + \tfrac18 + \tfrac1{16}.\]`,
          T`<p>Now a ratio below 1: \(q = \tfrac12\). Compute</p>\[1 + \tfrac12 + \tfrac14 + \tfrac18 + \tfrac1{16}.\]`),
        answer: 31 / 16,
        answerText: L('31/16 = 1,9375', '31/16 = 1.9375'),
        percentHint: false,
        hint: L(T`Formel mit \(q = \tfrac12\) und \(n = 5\): \(\tfrac{1 - q^5}{1 - q}\).`, T`Formula with \(q = \tfrac12\) and \(n = 5\): \(\tfrac{1 - q^5}{1 - q}\).`),
        mistakes: [{ value: 2, message: L('Knapp daneben – fünf Summanden erreichen die 2 noch nicht. Es fehlt genau so viel wie der letzte Summand, 1/16.', 'Close – five terms do not reach 2 yet. Exactly as much as the last term, 1/16, is missing.') }],
        explain: L(T`<p>\(\tfrac{1 - (1/2)^5}{1 - 1/2} = 2 \cdot \left(1 - \tfrac1{32}\right) = \tfrac{31}{16} = 1{,}9375\). Für \(q < 1\) ist die Form \(\tfrac{1 - q^n}{1 - q}\) bequemer: Zähler und Nenner sind positiv. Wie nah das an 2 liegt, untersuchst du in der nächsten Lektion.</p>`,
          T`<p>\(\tfrac{1 - (1/2)^5}{1 - 1/2} = 2 \cdot \left(1 - \tfrac1{32}\right) = \tfrac{31}{16} = 1.9375\). For \(q < 1\) the form \(\tfrac{1 - q^n}{1 - q}\) is handier: numerator and denominator are positive. How close this gets to 2 is the topic of the next lesson.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Was ergibt \(1 + q + q^2 + \dots + q^{9}\) für \(q = 1\)?</p>`, T`<p>What is \(1 + q + q^2 + \dots + q^{9}\) for \(q = 1\)?</p>`),
        answer: 10,
        tol: { abs: 0.01 },
        percentHint: false,
        hint: L(T`Was ist \(1^k\)?`, T`What is \(1^k\)?`),
        mistakes: [
          { value: 0, message: L('Für q = 1 liefert die Formel 0/0 – sie gilt dort nicht. Schreib die Summanden direkt hin.', 'For q = 1 the formula gives 0/0 – it does not apply there. Write the terms out directly.') },
          { value: 1, message: L('Jeder der Summanden ist 1 – wie viele sind es?', 'Each of the terms is 1 – how many are there?') },
          { value: 9, message: L(T`Von \(q^0\) bis \(q^9\) sind es zehn Summanden.`, T`From \(q^0\) to \(q^9\) there are ten terms.`) }
        ],
        explain: L(T`<p>Jeder Summand ist \(1^k = 1\), also ergibt sich 10. Die Formel hätte \(\tfrac{0}{0}\) geliefert – deshalb die Bedingung \(q \ne 1\).</p>`,
          T`<p>Every term is \(1^k = 1\), so the sum is 10. The formula would have given \(\tfrac{0}{0}\) – hence the condition \(q \ne 1\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Berechne \(1 + 0{,}9 + 0{,}9^2 + \dots + 0{,}9^{9}\).</p>`, T`<p>Compute \(1 + 0.9 + 0.9^2 + \dots + 0.9^{9}\).</p>`),
        answer: G9,
        answerText: L('(1 − 0,9^10)/0,1 ≈ ' + num(G9, 3), '(1 − 0.9^10)/0.1 ≈ ' + num(G9, 3)),
        percentHint: false,
        mistakes: [
          { value: (1 - Math.pow(0.9, 9)) / 0.1, message: L(T`Es sind zehn Summanden (Exponenten 0 bis 9) – in die Formel gehört \(0{,}9^{10}\).`, T`There are ten terms (exponents 0 to 9) – the formula needs \(0.9^{10}\).`) },
          { value: 10, message: L('Die Summanden sind kleiner als 1 – die Summe bleibt unter 10.', 'The terms are smaller than 1 – the sum stays below 10.') }
        ],
        explain: L(T`<p>\(n = 10\): \(\tfrac{1 - 0{,}9^{10}}{1 - 0{,}9} \approx \tfrac{1 - ${tex(Math.pow(0.9, 10), 4)}}{0{,}1} \approx ${tex(G9, 3)}\).</p>`,
          T`<p>\(n = 10\): \(\tfrac{1 - 0.9^{10}}{1 - 0.9} \approx \tfrac{1 - ${tex(Math.pow(0.9, 10), 4)}}{0.1} \approx ${tex(G9, 3)}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Berechne \(3 + 6 + 12 + \dots + 384\).</p>`, T`<p>Compute \(3 + 6 + 12 + \dots + 384\).</p>`),
        answer: 765,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 381, message: L(T`Zähle die Summanden: \(3 \cdot 2^0\) bis \(3 \cdot 2^7\) sind acht.`, T`Count the terms: \(3 \cdot 2^0\) to \(3 \cdot 2^7\) are eight.`) },
          { value: 255, message: L('Der Faktor 3 vor jedem Summanden fehlt.', 'The factor 3 in front of every term is missing.') },
          { value: 768, message: L(T`Fast: \(3 \cdot (2^8 - 1)\), nicht \(3 \cdot 2^8\).`, T`Close: \(3 \cdot (2^8 - 1)\), not \(3 \cdot 2^8\).`) }
        ],
        explain: L(T`<p>Klammere 3 aus: \(3 \cdot (1 + 2 + 4 + \dots + 128) = 3 \cdot (2^8 - 1) = 3 \cdot 255 = 765\).</p>`,
          T`<p>Factor out the 3: \(3 \cdot (1 + 2 + 4 + \dots + 128) = 3 \cdot (2^8 - 1) = 3 \cdot 255 = 765\).</p>`)
      }
    ]
  });

  // ---------- Lesson 4 ----------

  SL.registerCardLesson({
    id: 'wz3-unendlich',
    area: AREA,
    level: 3,
    order: 4,
    title: L('Die unendliche geometrische Reihe', 'The infinite geometric series'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L('<p>Du gehst auf eine Wand zu, die 2 m entfernt ist: erst 1 m, dann die Hälfte davon (½ m), dann wieder die Hälfte (¼ m) und so weiter – unendlich viele Schritte. Wie weit gehst du insgesamt?</p>',
          '<p>You walk towards a wall 2 m away: first 1 m, then half of that (½ m), then half again (¼ m), and so on – infinitely many steps. How far do you walk in total?</p>'),
        options: [
          { value: 'inf', label: L('Unendlich weit – es sind ja unendlich viele Schritte', 'Infinitely far – there are infinitely many steps, after all'), why: L('Ein verbreitetes Gefühl. Aber die Schritte werden sehr schnell sehr klein …', 'A common feeling. But the steps get very small very fast …') },
          { value: 'two', label: L('Genau bis zur Wand: 2 m', 'Exactly up to the wall: 2 m'), why: L('Mal sehen, ob das stimmt.', 'Let’s see whether that holds.') },
          { value: 'less', label: L('Ein Stück vor der Wand, etwa 1,8 m', 'Somewhat short of the wall, about 1.8 m'), why: L('Nach jeder endlichen Zahl von Schritten stimmt das – aber nach unendlich vielen?', 'After any finite number of steps that is true – but after infinitely many?') }
        ],
        explain: L('Unendlich viele Summanden, aber vielleicht eine endliche Summe? Das klären wir jetzt.', 'Infinitely many terms, but perhaps a finite sum? Let’s find out.')
      },
      {
        type: 'number',
        given: L('Die Wand ist 2 m vom Startpunkt entfernt.', 'The wall is 2 m from the starting point.'),
        body: L(T`<p>Nach drei Schritten bist du bei \(1 + \tfrac12 + \tfrac14 = 1{,}75\) m. Wie viele Meter fehlen noch bis zur Wand?</p>`,
          T`<p>After three steps you are at \(1 + \tfrac12 + \tfrac14 = 1.75\) m. How many metres are still missing to the wall?</p>`),
        widget: (el) => halvingBar(el, 3),
        answer: 0.25,
        percentHint: false,
        unit: 'm',
        mistakes: [{ value: 0.5, message: L('Das war die Lücke vor dem dritten Schritt. Der Schritt von ¼ m hat die Hälfte davon geschlossen.', 'That was the gap before the third step. The ¼ m step closed half of it.') }],
        explain: L(T`<p>\(2 - 1{,}75 = 0{,}25\) m. Jeder Schritt halbiert die Lücke: 1 m, ½ m, ¼ m, …</p>`, T`<p>\(2 - 1.75 = 0.25\) m. Each step halves the gap: 1 m, ½ m, ¼ m, …</p>`)
      },
      {
        type: 'number',
        given: L('Die Wand ist 2 m vom Startpunkt entfernt.', 'The wall is 2 m from the starting point.'),
        body: L('<p>Jeder Schritt halbiert die verbleibende Lücke. Wie groß ist die Lücke nach <strong>zehn</strong> Schritten?</p>', '<p>Each step halves the remaining gap. How big is the gap after <strong>ten</strong> steps?</p>'),
        answer: 1 / 512,
        answerText: L('1/512 ≈ 0,00195 m', '1/512 ≈ 0.00195 m'),
        percentHint: false,
        unit: 'm',
        mistakes: [{ value: 1 / 1024, message: L('Nach einem Schritt ist die Lücke 1 m, nach zwei ½ m … nach zehn Schritten wurde also neunmal halbiert.', 'After one step the gap is 1 m, after two ½ m … so after ten steps it has been halved nine times.') }],
        scaffold: {
          body: L('<p>Nach 1 Schritt: Lücke 1 m. Nach 2 Schritten: ½ m. Nach 3 Schritten?</p>', '<p>After 1 step: gap 1 m. After 2 steps: ½ m. After 3 steps?</p>'),
          options: [{ value: 'q', label: '¼ m' }, { value: 't', label: '⅓ m' }, { value: 'e', label: '⅛ m' }],
          answer: 'q',
          explain: L(T`Nach \(n\) Schritten ist die Lücke \(\left(\tfrac12\right)^{n-1}\) m.`, T`After \(n\) steps the gap is \(\left(\tfrac12\right)^{n-1}\) m.`)
        },
        explain: L(T`<p>\(\left(\tfrac12\right)^{9} = \tfrac{1}{512} \approx 0{,}002\) m – rund 2 mm. Die Lücke wird nie null, aber beliebig klein.</p>`,
          T`<p>\(\left(\tfrac12\right)^{9} = \tfrac{1}{512} \approx 0.002\) m – about 2 mm. The gap never becomes zero, but it gets as small as you like.</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Die Summe der ersten \(n\) Summanden heißt <strong>Teilsumme</strong> \(S_n\). Addiere Summand für Summand für \(q = 0{,}5\) und beobachte die Teilsummen. Probiere danach andere \(q\) aus, auch negative.</p>`,
          T`<p>The sum of the first \(n\) terms is called the <strong>partial sum</strong> \(S_n\). Add term after term for \(q = 0.5\) and watch the partial sums. Afterwards try other values of \(q\), negative ones too.</p>`),
        widget: geoPartialSums,
        explain: L('Für positive q steigen die Teilsummen, aber immer langsamer – sie kriechen an die gestrichelte Linie heran. Für negative q springen sie abwechselnd darüber und darunter und kommen ihr trotzdem immer näher.',
          'For positive q the partial sums rise, but ever more slowly – they creep up to the dashed line. For negative q they jump above and below it in turn, yet still get ever closer.')
      },
      {
        type: 'choice',
        given: L(T`Teilsumme \(S_n = 1 + q + q^2 + \dots + q^{n-1}\) (die ersten \(n\) Summanden); für \(q = 0{,}5\): \(S_2 = 1{,}5\); \(S_4 = 1{,}875\); \(S_8 \approx 1{,}992\); \(S_{16} \approx 1{,}99997\).`,
          T`Partial sum \(S_n = 1 + q + q^2 + \dots + q^{n-1}\) (the first \(n\) terms); for \(q = 0.5\): \(S_2 = 1.5\); \(S_4 = 1.875\); \(S_8 \approx 1.992\); \(S_{16} \approx 1.99997\).`),
        body: L(T`<p>Wohin streben die Teilsummen für \(q = 0{,}5\), wenn du immer weiter addierst?</p>`, T`<p>Where do the partial sums for \(q = 0.5\) head if you keep adding?</p>`),
        options: [
          { value: 'two', label: L('gegen 2', 'towards 2') },
          { value: 'inf', label: L('Sie wachsen über jede Grenze', 'They grow without limit'), why: L('Jeder neue Summand schließt nur die Hälfte der Lücke bis 2 – über 2 kommst du nie.', 'Each new term closes only half of the gap to 2 – you never get past 2.') },
          { value: 'oneFive', label: L('gegen 1,5', 'towards 1.5'), why: L('Schon nach drei Summanden bist du bei 1,75.', 'After three terms you are already at 1.75.') }
        ],
        answer: 'two',
        explain: L(T`<p>Die Teilsummen kommen der 2 beliebig nahe – du gehst also genau 2 m. Diese Zahl nennt man die Summe der <strong>unendlichen Reihe</strong>:</p>\[\sum_{k=0}^{\infty} \left(\tfrac12\right)^k = 2.\]<p>Das \(\infty\) oben heißt: Die Summe hört nie auf. Gemeint ist der Wert, dem die Teilsummen immer näher kommen.</p>`,
          T`<p>The partial sums get as close to 2 as you like – so you walk exactly 2 m. This number is called the sum of the <strong>infinite series</strong>:</p>\[\sum_{k=0}^{\infty} \left(\tfrac12\right)^k = 2.\]<p>The \(\infty\) on top means the sum never stops. What is meant is the value the partial sums get ever closer to.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Warum gerade 2? Aus der letzten Lektion: \(S_n = \dfrac{1 - q^n}{1 - q}\). Was passiert mit \(q^n = 0{,}5^n\), wenn n immer größer wird?</p>`,
          T`<p>Why exactly 2? From the last lesson: \(S_n = \dfrac{1 - q^n}{1 - q}\). What happens to \(q^n = 0.5^n\) as n grows larger and larger?</p>`),
        options: [
          { value: 'zero', label: L(T`\(q^n\) wird beliebig klein (geht gegen 0)`, T`\(q^n\) gets as small as you like (tends to 0)`) },
          { value: 'one', label: L(T`\(q^n\) geht gegen 1`, T`\(q^n\) tends to 1`), why: L(T`\(0{,}5^n\) halbiert sich mit jedem Schritt: 0,5; 0,25; 0,125; …`, T`\(0.5^n\) halves with every step: 0.5, 0.25, 0.125, …`) },
          { value: 'grow', label: L(T`\(q^n\) wächst`, T`\(q^n\) grows`), why: L('Multiplizieren mit 0,5 macht eine Zahl kleiner, nicht größer.', 'Multiplying by 0.5 makes a number smaller, not larger.') }
        ],
        answer: 'zero',
        scaffold: {
          body: L(T`<p>Wie groß ist ungefähr \(0{,}5^{10}\)?</p>`, T`<p>Roughly how big is \(0.5^{10}\)?</p>`),
          options: [{ value: 'a', label: L('etwa 0,001', 'about 0.001') }, { value: 'b', label: L('etwa 0,05', 'about 0.05') }, { value: 'c', label: '5' }],
          answer: 'a',
          explain: L(T`\(0{,}5^{10} = \tfrac{1}{1024} \approx 0{,}001\).`, T`\(0.5^{10} = \tfrac{1}{1024} \approx 0.001\).`)
        },
        explain: L(T`<p>Liegt \(q\) zwischen −1 und 1 (kurz \(|q| < 1\)), geht \(q^n \to 0\). Dann bleibt</p>\[\sum_{k=0}^{\infty} q^k = \frac{1}{1 - q} \qquad \text{für } |q| < 1.\]<p>Für \(q = 0{,}5\): \(\tfrac{1}{0{,}5} = 2\).</p>`,
          T`<p>If \(q\) lies between −1 and 1 (for short \(|q| < 1\)), then \(q^n \to 0\). What remains is</p>\[\sum_{k=0}^{\infty} q^k = \frac{1}{1 - q} \qquad \text{for } |q| < 1.\]<p>For \(q = 0.5\): \(\tfrac{1}{0.5} = 2\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Berechne \(\displaystyle\sum_{k=0}^{\infty} \left(\tfrac13\right)^k = 1 + \tfrac13 + \tfrac19 + \dots\)</p>`, T`<p>Compute \(\displaystyle\sum_{k=0}^{\infty} \left(\tfrac13\right)^k = 1 + \tfrac13 + \tfrac19 + \dots\)</p>`),
        answer: 1.5,
        answerText: L('3/2 = 1,5', '3/2 = 1.5'),
        percentHint: false,
        mistakes: [
          { value: 3, message: L(T`Das ist \(\tfrac1q\). Die Formel lautet \(\tfrac{1}{1 - q}\).`, T`That is \(\tfrac1q\). The formula is \(\tfrac{1}{1 - q}\).`) },
          { value: 0.75, message: L(T`Achte auf das Vorzeichen: \(1 - q\), nicht \(1 + q\).`, T`Watch the sign: \(1 - q\), not \(1 + q\).`) }
        ],
        scaffold: {
          body: L(T`<p>Wie groß ist \(1 - q\) für \(q = \tfrac13\)?</p>`, T`<p>What is \(1 - q\) for \(q = \tfrac13\)?</p>`),
          options: [{ value: 'a', label: T`\(\tfrac23\)` }, { value: 'b', label: T`\(\tfrac43\)` }, { value: 'c', label: T`\(\tfrac13\)` }],
          answer: 'a',
          explain: L(T`Also ist \(\tfrac{1}{1 - q} = \tfrac{1}{2/3}\).`, T`So \(\tfrac{1}{1 - q} = \tfrac{1}{2/3}\).`)
        },
        explain: L(T`<p>\(\tfrac{1}{1 - 1/3} = \tfrac{1}{2/3} = \tfrac32 = 1{,}5\).</p>`, T`<p>\(\tfrac{1}{1 - 1/3} = \tfrac{1}{2/3} = \tfrac32 = 1.5\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Eine Mitschülerin rechnet: \(1 + 2 + 4 + 8 + \dots = \tfrac{1}{1 - 2} = -1\). Stimmt das?</p>`, T`<p>A classmate calculates: \(1 + 2 + 4 + 8 + \dots = \tfrac{1}{1 - 2} = -1\). Is that right?</p>`),
        options: [
          { value: 'no', label: L(T`Nein – für \(q = 2\) wachsen die Teilsummen über jede Grenze`, T`No – for \(q = 2\) the partial sums grow without limit`) },
          { value: 'yes', label: L('Ja, die Formel gilt immer', 'Yes, the formula always applies'), why: L(T`Eine Summe positiver Zahlen kann nicht negativ sein. Die Formel braucht \(|q| < 1\), damit \(q^n\) verschwindet.`, T`A sum of positive numbers cannot be negative. The formula needs \(|q| < 1\) so that \(q^n\) vanishes.`) },
          { value: 'plus', label: L('Fast – das Ergebnis ist +1', 'Almost – the result is +1'), why: L('Die Teilsummen 1, 3, 7, 15, … wachsen immer weiter. Es gibt keine endliche Summe.', 'The partial sums 1, 3, 7, 15, … keep growing. There is no finite sum.') }
        ],
        answer: 'no',
        explain: L(T`<p>Für \(q = 2\) wird \(q^n\) immer größer statt kleiner; die Teilsummen \(2^n - 1\) wachsen unbegrenzt. Man sagt: Die Reihe <strong>divergiert</strong>. Die Formel \(\tfrac{1}{1-q}\) gilt nur für \(|q| < 1\).</p>`,
          T`<p>For \(q = 2\), \(q^n\) gets larger instead of smaller; the partial sums \(2^n - 1\) grow without bound. We say the series <strong>diverges</strong>. The formula \(\tfrac{1}{1-q}\) only holds for \(|q| < 1\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Mit negativem Faktor wechseln die Vorzeichen. Berechne</p>\[1 - \tfrac12 + \tfrac14 - \tfrac18 + \dots = \sum_{k=0}^{\infty} \left(-\tfrac12\right)^k.\]`,
          T`<p>With a negative ratio the signs alternate. Compute</p>\[1 - \tfrac12 + \tfrac14 - \tfrac18 + \dots = \sum_{k=0}^{\infty} \left(-\tfrac12\right)^k.\]`),
        answer: 2 / 3,
        answerText: L('2/3 ≈ 0,667', '2/3 ≈ 0.667'),
        percentHint: false,
        hint: L(T`Formel mit \(q = -\tfrac12\): \(1 - q = 1 + \tfrac12\).`, T`Formula with \(q = -\tfrac12\): \(1 - q = 1 + \tfrac12\).`),
        mistakes: [
          { value: 2, message: L('Die Vorzeichen wechseln – jeder zweite Summand wird abgezogen. Setze q = −½ ein.', 'The signs alternate – every second term is subtracted. Use q = −½.') },
          { value: 0, message: L('Die Summanden heben sich nicht ganz auf: Die 1 am Anfang ist größer als alles, was danach abgezogen wird.', 'The terms do not cancel completely: the 1 at the start is larger than everything subtracted later.') }
        ],
        explain: L(T`<p>\(\tfrac{1}{1 - (-1/2)} = \tfrac{1}{3/2} = \tfrac23\). Im Simulator (\(q = -0{,}5\)) springen die Teilsummen um \(\tfrac23\) hin und her und pendeln sich dabei ein.</p>`,
          T`<p>\(\tfrac{1}{1 - (-1/2)} = \tfrac{1}{3/2} = \tfrac23\). In the simulator (\(q = -0.5\)) the partial sums jump back and forth around \(\tfrac23\) and settle down.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Oft beginnt die Reihe erst bei \(k = 1\). Berechne</p>\[\sum_{k=1}^{\infty} \left(\tfrac12\right)^k = \tfrac12 + \tfrac14 + \tfrac18 + \dots\]`,
          T`<p>Often the series only starts at \(k = 1\). Compute</p>\[\sum_{k=1}^{\infty} \left(\tfrac12\right)^k = \tfrac12 + \tfrac14 + \tfrac18 + \dots\]`),
        answer: 1,
        percentHint: false,
        mistakes: [{ value: 2, message: L('Das ist die Reihe ab k = 0. Hier fehlt der Summand 1.', 'That is the series from k = 0. Here the term 1 is missing.') }],
        scaffold: {
          body: L(T`<p>Was unterscheidet \(\sum_{k=1}^{\infty}\) von \(\sum_{k=0}^{\infty}\)?</p>`, T`<p>What distinguishes \(\sum_{k=1}^{\infty}\) from \(\sum_{k=0}^{\infty}\)?</p>`),
          options: [
            { value: 'first', label: L(T`Es fehlt der Summand für \(k = 0\), also \(q^0 = 1\)`, T`The term for \(k = 0\), i.e. \(q^0 = 1\), is missing`) },
            { value: 'last', label: L('Es fehlt der letzte Summand', 'The last term is missing') },
            { value: 'none', label: L('Nichts', 'Nothing') }
          ],
          answer: 'first',
          explain: L('Also: 2 − 1.', 'So: 2 − 1.')
        },
        explain: L(T`<p>\(2 - 1 = 1\). Allgemein ist \(\sum_{k=1}^{\infty} q^k = \tfrac{1}{1-q} - 1 = \tfrac{q}{1-q}\). Vorschau: Wirft man eine Münze, bis zum ersten Mal Kopf fällt, passiert das beim k-ten Wurf mit Wahrscheinlichkeit \(\left(\tfrac12\right)^k\). Dass diese Wahrscheinlichkeiten zusammen genau 1 ergeben, sagt diese Reihe.</p>`,
          T`<p>\(2 - 1 = 1\). In general \(\sum_{k=1}^{\infty} q^k = \tfrac{1}{1-q} - 1 = \tfrac{q}{1-q}\). Preview: if you toss a coin until heads comes up for the first time, this happens at toss k with probability \(\left(\tfrac12\right)^k\). That these probabilities add up to exactly 1 is what this series says.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Ein Modell für Orderflow: Jede Order löst im Mittel 0,6 Folge-Orders aus, jede davon wieder 0,6 und so weiter. Wie viele Orders umfasst eine solche Kaskade im Mittel, die erste mitgezählt?</p>\[1 + 0{,}6 + 0{,}6^2 + \dots\]`,
          T`<p>A model of order flow: each order triggers 0.6 follow-up orders on average, each of those again 0.6, and so on. How many orders does such a cascade contain on average, counting the first?</p>\[1 + 0.6 + 0.6^2 + \dots\]`),
        answer: 2.5,
        percentHint: false,
        mistakes: [
          { value: 1.6, message: L('Das zählt nur die erste Generation von Folge-Orders. Die Folge-Orders lösen selbst wieder welche aus.', 'That counts only the first generation of follow-ups. The follow-ups trigger more orders themselves.') },
          { value: 1.5, message: L('Das sind nur die Folge-Orders. Die erste Order zählt mit.', 'Those are only the follow-up orders. The first order counts too.') }
        ],
        explain: L(T`<p>\(\tfrac{1}{1 - 0{,}6} = \tfrac{1}{0{,}4} = 2{,}5\). Solche selbstanregenden Kaskaden beschreibt der Hawkes-Prozess. Die Reihe zeigt, warum der Faktor (die Verzweigungsrate) unter 1 bleiben muss – sonst explodiert die Aktivität.</p>`,
          T`<p>\(\tfrac{1}{1 - 0.6} = \tfrac{1}{0.4} = 2.5\). Such self-exciting cascades are described by the Hawkes process. The series shows why the factor (the branching ratio) must stay below 1 – otherwise activity explodes.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Berechne \(4 + 2 + 1 + \tfrac12 + \tfrac14 + \dots\) (jeder Summand ist halb so groß wie der vorige).</p>`,
          T`<p>Compute \(4 + 2 + 1 + \tfrac12 + \tfrac14 + \dots\) (each term is half the previous one).</p>`),
        answer: 8,
        percentHint: false,
        mistakes: [
          { value: 2, message: L(T`Das ist \(\sum_k \left(\tfrac12\right)^k\) ohne den Startwert 4. Klammere 4 aus.`, T`That is \(\sum_k \left(\tfrac12\right)^k\) without the starting value 4. Factor out the 4.`) },
          { value: 4, message: L('4 ist nur der erste Summand.', '4 is only the first term.') }
        ],
        explain: L(T`<p>\(4 \cdot \left(1 + \tfrac12 + \tfrac14 + \dots\right) = 4 \cdot 2 = 8\).</p>`, T`<p>\(4 \cdot \left(1 + \tfrac12 + \tfrac14 + \dots\right) = 4 \cdot 2 = 8\).</p>`)
      }
    ]
  });

  // ---------- Lesson 5 ----------

  SL.registerCardLesson({
    id: 'wz3-exp-reihe',
    area: AREA,
    level: 3,
    order: 5,
    title: L('Die Reihe für eˣ', 'The series for eˣ'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L(T`<p>Eine merkwürdige Summe: Die Nenner sind 1, 1, 2, 6, 24, 120, … – jeder ist der vorige mal die nächste Zahl.</p>\[1 + 1 + \tfrac12 + \tfrac16 + \tfrac1{24} + \tfrac1{120} + \dots\]<p>Wohin strebt sie?</p>`,
          T`<p>A curious sum: the denominators are 1, 1, 2, 6, 24, 120, … – each one is the previous one times the next number.</p>\[1 + 1 + \tfrac12 + \tfrac16 + \tfrac1{24} + \tfrac1{120} + \dots\]<p>Where is it heading?</p>`),
        options: [
          { value: 'two', label: L('gegen 2', 'towards 2'), why: L('Schon die ersten drei Summanden ergeben 2,5.', 'The first three terms already give 2.5.') },
          { value: 'e', label: L(T`gegen \(e \approx 2{,}718\)`, T`towards \(e \approx 2.718\)`), why: L('Ein kühner Tipp – gleich rechnest du nach.', 'A bold guess – you will check it shortly.') },
          { value: 'three', label: L('gegen 3', 'towards 3'), why: L('Nah dran – aber wird die 3 erreicht?', 'Close – but is 3 reached?') },
          { value: 'inf', label: L('Sie wächst ohne Grenze', 'It grows without limit'), why: L('Die Summanden schrumpfen sehr schnell – schneller als ½, ¼, ⅛, …', 'The terms shrink very fast – faster than ½, ¼, ⅛, …') }
        ],
        explain: L('Um diese Nenner bequem zu schreiben, brauchen wir eine neue Abkürzung.', 'To write these denominators conveniently, we need a new shorthand.')
      },
      {
        type: 'number',
        body: L(T`<p>Das Produkt \(1 \cdot 2 \cdot 3 \cdot 4\) schreibt man kurz \(4!\), gelesen „4 Fakultät“. Wie viel ist \(4!\)?</p>`,
          T`<p>The product \(1 \cdot 2 \cdot 3 \cdot 4\) is written \(4!\) for short, read “4 factorial”. What is \(4!\)?</p>`),
        answer: 24,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 10, message: L('Das ist 1 + 2 + 3 + 4. Bei der Fakultät wird multipliziert.', 'That is 1 + 2 + 3 + 4. A factorial multiplies.') },
          { value: 16, message: L(T`Das ist \(4^2\). Gemeint ist \(1 \cdot 2 \cdot 3 \cdot 4\).`, T`That is \(4^2\). What is meant is \(1 \cdot 2 \cdot 3 \cdot 4\).`) }
        ],
        explain: T`<p>\(1 \cdot 2 \cdot 3 \cdot 4 = 24\).</p>`
      },
      {
        type: 'number',
        given: T`\(4! = 1 \cdot 2 \cdot 3 \cdot 4 = 24\).`,
        body: L(T`<p>Jede Fakultät ist die vorige mal die nächste Zahl: \(5! = 5 \cdot 4!\). Wie viel ist \(5!\)?</p>`,
          T`<p>Each factorial is the previous one times the next number: \(5! = 5 \cdot 4!\). What is \(5!\)?</p>`),
        answer: 120,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 20, message: L('5 · 4 = 20 – aber 4! ist 24, nicht 4.', '5 · 4 = 20 – but 4! is 24, not 4.') },
          { value: 29, message: L('5 + 24 – hier wird multipliziert.', '5 + 24 – this is a multiplication.') }
        ],
        explain: L(T`<p>\(5 \cdot 24 = 120\). Außerdem vereinbart man \(1! = 1\) und \(0! = 1\). Die Nenner vom Anfang sind also \(0!, 1!, 2!, 3!, 4!, 5!, \dots\)</p>`,
          T`<p>\(5 \cdot 24 = 120\). By convention, \(1! = 1\) and \(0! = 1\). So the denominators from the start are \(0!, 1!, 2!, 3!, 4!, 5!, \dots\)</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Was wächst auf Dauer schneller: \(3^k\) oder \(k!\)? Die größere Zahl ist jeweils fett.</p>`, T`<p>Which grows faster in the long run: \(3^k\) or \(k!\)? The larger number is in bold.</p>`),
        widget: factorialTable,
        options: [
          { value: 'fact', label: T`\(k!\)` },
          { value: 'pow', label: T`\(3^k\)`, why: L('Am Anfang ja – aber ab k = 7 liegt k! vorn. Danach wird k! bei jedem Schritt mit mehr als 3 multipliziert.', 'At first, yes – but from k = 7 on, k! is ahead. After that, k! is multiplied by more than 3 at every step.') },
          { value: 'same', label: L('gleich schnell', 'equally fast'), why: L('Schau in die Tabelle: Das Verhältnis ändert sich ständig.', 'Look at the table: the ratio keeps changing.') }
        ],
        answer: 'fact',
        layout: 'grid',
        explain: L(T`<p>\(3^k\) wird bei jedem Schritt mit 3 multipliziert, \(k!\) mit \(k\) – und \(k\) wird irgendwann größer als 3. Das gilt für jede Zahl \(x\) statt 3: Am Ende gewinnt \(k!\), und \(\tfrac{x^k}{k!}\) wird winzig.</p>`,
          T`<p>\(3^k\) is multiplied by 3 at every step, \(k!\) by \(k\) – and \(k\) eventually exceeds 3. The same holds for any number \(x\) instead of 3: in the end \(k!\) wins, and \(\tfrac{x^k}{k!}\) becomes tiny.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Zurück zur Summe vom Anfang: \(\tfrac{1}{0!} + \tfrac{1}{1!} + \tfrac{1}{2!} + \dots\) Addiere die ersten fünf Summanden: \(1 + 1 + \tfrac12 + \tfrac16 + \tfrac1{24}\).</p>`,
          T`<p>Back to the sum from the start: \(\tfrac{1}{0!} + \tfrac{1}{1!} + \tfrac{1}{2!} + \dots\) Add the first five terms: \(1 + 1 + \tfrac12 + \tfrac16 + \tfrac1{24}\).</p>`),
        answer: 65 / 24,
        tol: { abs: 0.002, rel: 0 },
        answerText: L('65/24 ≈ 2,708', '65/24 ≈ 2.708'),
        percentHint: false,
        mistakes: [
          { value: Math.E, message: L('Das ist e selbst. Addiere nur die fünf Summanden.', 'That is e itself. Add only the five terms.') },
          { value: 2.5, message: L('Das sind erst drei Summanden.', 'Those are only three terms.') }
        ],
        scaffold: {
          body: L(T`<p>Alles in Vierundzwanzigsteln: \(1 = \tfrac{24}{24}\), \(\tfrac12 = \tfrac{12}{24}\), \(\tfrac16 = \tfrac{4}{24}\). Wie viele Vierundzwanzigstel sind es zusammen?</p>`,
            T`<p>Everything in twenty-fourths: \(1 = \tfrac{24}{24}\), \(\tfrac12 = \tfrac{12}{24}\), \(\tfrac16 = \tfrac{4}{24}\). How many twenty-fourths is that altogether?</p>`),
          options: [{ value: 41, label: '41' }, { value: 53, label: '53' }, { value: 65, label: '65' }],
          answer: 65,
          explain: '24 + 24 + 12 + 4 + 1 = 65.'
        },
        explain: L(T`<p>\(\tfrac{65}{24} \approx 2{,}7083\) – schon nah an \(e \approx 2{,}7183\). Mit mehr Summanden kommt man \(e\) beliebig nahe. Allgemein gilt für jede Zahl \(x\):</p>\[e^x = \sum_{k=0}^{\infty} \frac{x^k}{k!} = 1 + x + \frac{x^2}{2!} + \frac{x^3}{3!} + \dots\]`,
          T`<p>\(\tfrac{65}{24} \approx 2.7083\) – already close to \(e \approx 2.7183\). With more terms you get as close to \(e\) as you like. In general, for every number \(x\):</p>\[e^x = \sum_{k=0}^{\infty} \frac{x^k}{k!} = 1 + x + \frac{x^2}{2!} + \frac{x^3}{3!} + \dots\]`)
      },
      {
        type: 'sim',
        body: L(T`<p>Teste die Reihe: Addiere Summand für Summand und vergleiche die Teilsumme mit \(e^x\) (gestrichelt). Probiere auch \(x = 3\) und ein negatives \(x\).</p>`,
          T`<p>Test the series: add term after term and compare the partial sum with \(e^x\) (dashed). Also try \(x = 3\) and a negative \(x\).</p>`),
        widget: expPartialSums,
        explain: L(T`Die Teilsummen nähern sich \(e^x\) – bei großem x braucht es nur ein paar Summanden mehr.`, T`The partial sums approach \(e^x\) – for large x it just takes a few more terms.`)
      },
      {
        type: 'choice',
        body: L(T`<p>Für \(x = 3\) lauten die ersten Summanden \(1;\ 3;\ 4{,}5;\ 4{,}5;\ 3{,}375;\ 2{,}025; \dots\) Was beobachtest du?</p>`,
          T`<p>For \(x = 3\) the first terms are \(1,\ 3,\ 4.5,\ 4.5,\ 3.375,\ 2.025, \dots\) What do you observe?</p>`),
        options: [
          { value: 'ok', label: L(T`Die Summanden wachsen erst, schrumpfen dann immer schneller – die Teilsummen nähern sich \(e^3 \approx 20{,}1\)`, T`The terms grow at first, then shrink faster and faster – the partial sums approach \(e^3 \approx 20.1\)`) },
          { value: 'div', label: L('Weil die Summanden zuerst wachsen, gibt es keine endliche Summe', 'Because the terms grow at first, there is no finite sum'), why: L('Entscheidend ist, was auf Dauer passiert: Sobald k größer als x ist, entsteht jeder Summand aus dem vorigen durch Multiplizieren mit x/k < 1.', 'What matters is the long run: once k is larger than x, each term arises from the previous one by multiplying with x/k < 1.') },
          { value: 'geo', label: L(T`Die Summe ist \(\tfrac{1}{1 - 3}\)`, T`The sum is \(\tfrac{1}{1 - 3}\)`), why: L('Das ist keine geometrische Reihe: Der Faktor von Summand zu Summand ist x/k und ändert sich.', 'This is not a geometric series: the factor from term to term is x/k, and it changes.') }
        ],
        answer: 'ok',
        explain: L(T`<p>Der Summand \(\tfrac{x^k}{k!}\) entsteht aus dem vorigen durch Multiplizieren mit \(\tfrac{x}{k}\). Sobald \(k > x\), schrumpfen die Summanden – und bald schneller als bei jeder geometrischen Reihe. Deshalb kommt die Reihe für <em>jedes</em> \(x\) bei \(e^x\) an.</p>`,
          T`<p>The term \(\tfrac{x^k}{k!}\) arises from the previous one by multiplying with \(\tfrac{x}{k}\). Once \(k > x\), the terms shrink – and soon faster than in any geometric series. That is why the series reaches \(e^x\) for <em>every</em> \(x\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Für kleine \(x\) reichen schon zwei Summanden: \(e^x \approx 1 + x\). Die Wahrscheinlichkeit, dass in einem kurzen Zeitfenster keine Order ankommt, ist \(e^{-\lambda t}\). Schätze sie für \(\lambda t = 0{,}02\) mit \(1 + x\).</p>`,
          T`<p>For small \(x\), two terms are enough: \(e^x \approx 1 + x\). The chance that no order arrives within a short time window is \(e^{-\lambda t}\). Estimate it for \(\lambda t = 0.02\) using \(1 + x\).</p>`),
        answer: 0.98,
        tol: { abs: 0.001 },
        mistakes: [
          { value: 1.02, message: L(T`Achte auf das Vorzeichen: \(x = -0{,}02\).`, T`Watch the sign: \(x = -0.02\).`) },
          { value: 0.02, message: L(T`Das ist nur \(\lambda t\). Gesucht ist \(1 + x\) mit \(x = -0{,}02\).`, T`That is just \(\lambda t\). You need \(1 + x\) with \(x = -0.02\).`) }
        ],
        scaffold: {
          body: L(T`<p>Welches \(x\) steckt in \(e^{-\lambda t}\) bei \(\lambda t = 0{,}02\)?</p>`, T`<p>Which \(x\) is hidden in \(e^{-\lambda t}\) when \(\lambda t = 0.02\)?</p>`),
          options: [{ value: 'neg', label: T`\(x = -${tex(0.02)}\)` }, { value: 'pos', label: T`\(x = ${tex(0.02)}\)` }, { value: 'big', label: T`\(x = ${tex(0.98)}\)` }],
          answer: 'neg',
          explain: L(T`Genau: \(e^{-\lambda t} = e^x\) mit \(x = -\lambda t\).`, T`Exactly: \(e^{-\lambda t} = e^x\) with \(x = -\lambda t\).`)
        },
        explain: L(T`<p>\(1 - 0{,}02 = 0{,}98\); genau wäre \(e^{-0{,}02} \approx ${tex(Math.exp(-0.02), 4)}\). Der nächste Summand \(\tfrac{x^2}{2} = 0{,}0002\) ist winzig. Deshalb ist in kurzen Zeitfenstern \(P(\text{mindestens eine Order}) \approx \lambda t\) – eine Näherung, die dir bei Poisson-Prozessen ständig begegnet.</p>`,
          T`<p>\(1 - 0.02 = 0.98\); exactly, \(e^{-0.02} \approx ${tex(Math.exp(-0.02), 4)}\). The next term \(\tfrac{x^2}{2} = 0.0002\) is tiny. That is why in short time windows \(P(\text{at least one order}) \approx \lambda t\) – an approximation you will meet all the time with Poisson processes.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Vorschau: Die Zahlen \(p_k = e^{-\lambda} \dfrac{\lambda^k}{k!}\) für \(k = 0, 1, 2, \dots\) geben an, wie wahrscheinlich genau k Orders in einem Zeitfenster sind (Poisson-Verteilung). Die Balken zeigen sie, darunter ihre Summe. Warum ist die Gesamtsumme genau 1?</p>`,
          T`<p>A preview: the numbers \(p_k = e^{-\lambda} \dfrac{\lambda^k}{k!}\) for \(k = 0, 1, 2, \dots\) give the chance of exactly k orders in a time window (the Poisson distribution). The bars show them, their sum is below. Why is the total exactly 1?</p>`),
        widget: poissonBars,
        options: [
          { value: 'series', label: L(T`Weil \(\sum_k \tfrac{\lambda^k}{k!} = e^{\lambda}\) und \(e^{-\lambda} \cdot e^{\lambda} = 1\)`, T`Because \(\sum_k \tfrac{\lambda^k}{k!} = e^{\lambda}\) and \(e^{-\lambda} \cdot e^{\lambda} = 1\)`) },
          { value: 'small', label: L('Weil jeder Balken kleiner als 1 ist', 'Because every bar is smaller than 1'), why: L('Mehrere Zahlen unter 1 können zusammen mehr als 1 ergeben – etwa 0,6 + 0,6.', 'Several numbers below 1 can add up to more than 1 – for example 0.6 + 0.6.') },
          { value: 'lam', label: L(T`Nur zufällig, weil \(\lambda = 2\) ist`, T`Only by chance, because \(\lambda = 2\)`), why: L('Verschiebe den Regler: Für jedes λ ist die Summe 1.', 'Move the slider: for every λ the sum is 1.') }
        ],
        answer: 'series',
        explain: L(T`<p>Klammere \(e^{-\lambda}\) aus:</p>\[\sum_{k=0}^{\infty} e^{-\lambda}\frac{\lambda^k}{k!} = e^{-\lambda} \cdot e^{\lambda} = 1.\]<p>Die Reihe für \(e^x\) ist genau der Grund, warum die Poisson-Wahrscheinlichkeiten zusammen 1 ergeben.</p>`,
          T`<p>Factor out \(e^{-\lambda}\):</p>\[\sum_{k=0}^{\infty} e^{-\lambda}\frac{\lambda^k}{k!} = e^{-\lambda} \cdot e^{\lambda} = 1.\]<p>The series for \(e^x\) is exactly the reason why the Poisson probabilities add up to 1.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Für \(\lambda = 2\): Berechne \(p_2 = e^{-2} \cdot \dfrac{2^2}{2!}\).</p>`, T`<p>For \(\lambda = 2\): compute \(p_2 = e^{-2} \cdot \dfrac{2^2}{2!}\).</p>`),
        answer: 2 * Math.exp(-2),
        answerText: L('2·e^(−2) ≈ ' + num(2 * Math.exp(-2), 4), '2·e^(−2) ≈ ' + num(2 * Math.exp(-2), 4)),
        hint: L('Du kannst auch einen Ausdruck wie 2*exp(-2) eingeben.', 'You can also enter an expression such as 2*exp(-2).'),
        mistakes: [
          { value: 4 * Math.exp(-2), message: L('Teile noch durch 2! = 2.', 'Divide by 2! = 2 as well.') },
          { value: Math.exp(-2), message: L(T`Das ist \(p_0 = e^{-2}\). Der Faktor \(\tfrac{2^2}{2!} = 2\) fehlt.`, T`That is \(p_0 = e^{-2}\). The factor \(\tfrac{2^2}{2!} = 2\) is missing.`) }
        ],
        scaffold: {
          body: L(T`<p>Wie viel ist \(\dfrac{2^2}{2!}\)?</p>`, T`<p>What is \(\dfrac{2^2}{2!}\)?</p>`),
          options: [{ value: 1, label: '1' }, { value: 2, label: '2' }, { value: 4, label: '4' }],
          answer: 2,
          explain: L(T`\(\tfrac42 = 2\). Also ist \(p_2 = 2e^{-2}\).`, T`\(\tfrac42 = 2\). So \(p_2 = 2e^{-2}\).`)
        },
        explain: L(T`<p>\(2 e^{-2} \approx ${tex(2 * Math.exp(-2), 4)}\) – gut 27 % Chance auf genau zwei Orders.</p>`, T`<p>\(2 e^{-2} \approx ${tex(2 * Math.exp(-2), 4)}\) – a chance of roughly 27% of exactly two orders.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Die ersten vier Summanden der Reihe für \(e^2\): Berechne \(1 + 2 + \dfrac{2^2}{2!} + \dfrac{2^3}{3!}\).</p>`,
          T`<p>The first four terms of the series for \(e^2\): compute \(1 + 2 + \dfrac{2^2}{2!} + \dfrac{2^3}{3!}\).</p>`),
        answer: 19 / 3,
        answerText: L('19/3 ≈ 6,333', '19/3 ≈ 6.333'),
        percentHint: false,
        mistakes: [
          { value: 15, message: L('Die Fakultäten in den Nennern fehlen.', 'The factorials in the denominators are missing.') },
          { value: Math.exp(2), message: L(T`Das ist \(e^2\) selbst – vier Summanden reichen dafür noch nicht.`, T`That is \(e^2\) itself – four terms are not enough for that yet.`) }
        ],
        explain: L(T`<p>\(1 + 2 + 2 + \tfrac43 = \tfrac{19}{3} \approx 6{,}33\). Zum Vergleich: \(e^2 \approx ${tex(Math.exp(2), 2)}\) – es fehlen noch die Summanden ab \(k = 4\).</p>`,
          T`<p>\(1 + 2 + 2 + \tfrac43 = \tfrac{19}{3} \approx 6.33\). For comparison: \(e^2 \approx ${tex(Math.exp(2), 2)}\) – the terms from \(k = 4\) on are still missing.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Welchen Wert hat die unendliche Reihe</p>\[\sum_{k=0}^{\infty} \frac{(-1)^k}{k!} = 1 - 1 + \frac{1}{2!} - \frac{1}{3!} + \dots\;?\]`,
          T`<p>What is the value of the infinite series</p>\[\sum_{k=0}^{\infty} \frac{(-1)^k}{k!} = 1 - 1 + \frac{1}{2!} - \frac{1}{3!} + \dots\;?\]`),
        answer: Math.exp(-1),
        answerText: L('e^(−1) ≈ ' + num(Math.exp(-1), 4), 'e^(−1) ≈ ' + num(Math.exp(-1), 4)),
        percentHint: false,
        mistakes: [
          { value: Math.E, message: L('Achte auf die Vorzeichen: Das ist die Reihe für x = −1.', 'Watch the signs: this is the series for x = −1.') },
          { value: 0, message: L('Die ersten beiden Summanden heben sich auf, der Rest aber nicht.', 'The first two terms cancel, but the rest does not.') },
          { value: 0.5, message: L('Das sind erst drei Summanden – die Reihe geht weiter.', 'Those are only three terms – the series goes on.') }
        ],
        explain: L(T`<p>Das ist \(\sum_k \tfrac{x^k}{k!}\) mit \(x = -1\), also \(e^{-1} \approx ${tex(Math.exp(-1), 4)}\).</p>`,
          T`<p>This is \(\sum_k \tfrac{x^k}{k!}\) with \(x = -1\), so \(e^{-1} \approx ${tex(Math.exp(-1), 4)}\).</p>`)
      }
    ]
  });

  // ---------- Practice tasks (difficulty 1–3) ----------

  const SUM_TERMS = [
    { tex: 'k', f: (k) => k },
    { tex: '2k', f: (k) => 2 * k },
    { tex: 'k^2', f: (k) => k * k },
    { tex: '(k + 3)', f: (k) => k + 3 },
    { tex: '4', f: () => 4 }
  ];

  function evalSum(rng) {
    const t = rng.pick(SUM_TERMS);
    const a = rng.int(0, 3);
    const b = a + rng.int(2, 4);
    const ks = range(a, b);
    const values = ks.map(t.f);
    const sum = total(values);
    const mistakes = [{ value: sum - t.f(b), message: L(`Die obere Grenze zählt mit: Auch k = ${b} gehört dazu.`, `The upper bound counts: k = ${b} belongs to the sum too.`) }];
    if (t.tex === '4') mistakes.push({ value: 4, message: L('Die 4 wird für jeden Wert von k einmal addiert.', 'The 4 is added once for every value of k.') });
    return {
      prompt: L(T`<p>Berechne \(\displaystyle\sum_{k=${a}}^{${b}} ${t.tex}\).</p>`, T`<p>Compute \(\displaystyle\sum_{k=${a}}^{${b}} ${t.tex}\).</p>`),
      answer: sum,
      tol: { abs: 0.01 },
      percentHint: false,
      hints: [L(`Setze nacheinander k = ${ks.join(', ')} in den Summanden ein und addiere.`, `Substitute k = ${ks.join(', ')} into the term one after another and add.`)],
      solution: T`\(${values.join(' + ')} = ${sum}\).`,
      mistakes
    };
  }

  function gaussSum(rng) {
    const n = rng.int(10, 150);
    const s = (n * (n + 1)) / 2;
    return {
      prompt: L(T`<p>Berechne \(1 + 2 + 3 + \dots + ${n}\).</p>`, T`<p>Compute \(1 + 2 + 3 + \dots + ${n}\).</p>`),
      answer: s,
      tol: intTol(s),
      percentHint: false,
      hints: [L(T`Gauß-Formel: \(\tfrac{n(n+1)}{2}\).`, T`Gauss’s formula: \(\tfrac{n(n+1)}{2}\).`)],
      solution: T`\(\tfrac{${n} \cdot ${n + 1}}{2} = ${s}\).`,
      mistakes: [
        { value: n * (n + 1), message: L('Das ist das ganze Rechteck – die Summe ist die Hälfte davon.', 'That is the whole rectangle – the sum is half of it.') },
        { value: (n * (n - 1)) / 2, message: L(T`Es heißt \(n + 1\), nicht \(n - 1\).`, T`It is \(n + 1\), not \(n - 1\).`) }
      ]
    };
  }

  function termCount(rng) {
    const a = rng.int(0, 12);
    const b = a + rng.int(4, 40);
    const term = rng.pick(['k^2', '2^k', 'x_k']);
    return {
      prompt: L(T`<p>Wie viele Summanden hat \(\displaystyle\sum_{k=${a}}^{${b}} ${term}\)?</p>`, T`<p>How many terms does \(\displaystyle\sum_{k=${a}}^{${b}} ${term}\) have?</p>`),
      answer: b - a + 1,
      tol: { abs: 0.01 },
      percentHint: false,
      hints: [L('Obere minus untere Grenze – und beide Grenzen zählen mit.', 'Upper minus lower bound – and both bounds count.')],
      solution: T`\(${b} - ${a} + 1 = ${b - a + 1}\).`,
      mistakes: [{ value: b - a, message: L(T`\(${b} - ${a}\) vergisst einen Summanden: Beide Grenzen zählen mit.`, T`\(${b} - ${a}\) misses one term: both bounds count.`) }]
    };
  }

  function powersOfTwo(rng) {
    const m = rng.int(4, 8);
    const last = Math.pow(2, m);
    const ans = 2 * last - 1;
    return {
      prompt: L(T`<p>Berechne \(1 + 2 + 4 + \dots + ${last}\).</p>`, T`<p>Compute \(1 + 2 + 4 + \dots + ${last}\).</p>`),
      answer: ans,
      tol: { abs: 0.01 },
      percentHint: false,
      hints: [L(T`Muster: \(1 + 2 + 4 = 8 - 1\). Die Summe ist eins weniger als die nächste Zweierpotenz.`, T`Pattern: \(1 + 2 + 4 = 8 - 1\). The sum is one less than the next power of two.`)],
      solution: L(T`\(${m + 1}\) Summanden \(2^0, \dots, 2^{${m}}\): \(2^{${m + 1}} - 1 = ${ans}\).`, T`\(${m + 1}\) terms \(2^0, \dots, 2^{${m}}\): \(2^{${m + 1}} - 1 = ${ans}\).`),
      mistakes: [
        { value: 2 * last, message: L('Fast: eins weniger als die nächste Zweierpotenz.', 'Close: one less than the next power of two.') },
        { value: last - 1, message: L(`Das ist die Summe bis ${last / 2}. Der Summand ${last} fehlt noch.`, `That is the sum up to ${last / 2}. The term ${last} is still missing.`) }
      ]
    };
  }

  function arithmeticRange(rng) {
    if (rng.bernoulli(0.5)) {
      const a = rng.int(5, 40);
      const b = a + rng.int(10, 60);
      const n = b - a + 1;
      const s = (n * (a + b)) / 2;
      const avg = tex((a + b) / 2);
      return {
        prompt: L(T`<p>Berechne die Summe aller ganzen Zahlen von ${a} bis ${b}: \(${a} + ${a + 1} + \dots + ${b}\).</p>`,
          T`<p>Compute the sum of all whole numbers from ${a} to ${b}: \(${a} + ${a + 1} + \dots + ${b}\).</p>`),
        answer: s,
        tol: intTol(s),
        percentHint: false,
        hints: [L('Anzahl der Summanden: obere minus untere Grenze plus 1.', 'Number of terms: upper minus lower bound plus 1.'),
          L('Summe = Anzahl · (erster + letzter) / 2.', 'Sum = count · (first + last) / 2.')],
        solution: L(T`\(${n}\) Summanden, Durchschnitt \(\tfrac{${a} + ${b}}{2} = ${avg}\): \(${n} \cdot ${avg} = ${s}\).`,
          T`\(${n}\) terms, average \(\tfrac{${a} + ${b}}{2} = ${avg}\): \(${n} \cdot ${avg} = ${s}\).`),
        mistakes: [
          { value: ((n - 1) * (a + b)) / 2, message: L('Du hast einen Summanden zu wenig gezählt: Beide Grenzen gehören dazu.', 'You counted one term too few: both ends belong to the sum.') },
          { value: (b * (b + 1)) / 2, message: L(`Das ist 1 + … + ${b}. Die Zahlen unter ${a} gehören nicht dazu.`, `That is 1 + … + ${b}. The numbers below ${a} are not included.`) }
        ]
      };
    }
    const a = rng.int(2, 15);
    const d = rng.int(2, 5);
    const n = rng.int(8, 25);
    const last = a + (n - 1) * d;
    const s = (n * (a + last)) / 2;
    const avg = tex((a + last) / 2);
    return {
      prompt: L(T`<p>Jeder Summand ist um ${d} größer als der vorige. Berechne \(${a} + ${a + d} + ${a + 2 * d} + \dots + ${last}\).</p>`,
        T`<p>Each term is ${d} more than the previous one. Compute \(${a} + ${a + d} + ${a + 2 * d} + \dots + ${last}\).</p>`),
      answer: s,
      tol: intTol(s),
      percentHint: false,
      hints: [L(T`Anzahl der Summanden: \(\tfrac{${last} - ${a}}{${d}} + 1\).`, T`Number of terms: \(\tfrac{${last} - ${a}}{${d}} + 1\).`),
        L('Summe = Anzahl · (erster + letzter) / 2.', 'Sum = count · (first + last) / 2.')],
      solution: L(T`\(\tfrac{${last} - ${a}}{${d}} + 1 = ${n}\) Summanden, Durchschnitt \(\tfrac{${a} + ${last}}{2} = ${avg}\): \(${n} \cdot ${avg} = ${s}\).`,
        T`\(\tfrac{${last} - ${a}}{${d}} + 1 = ${n}\) terms, average \(\tfrac{${a} + ${last}}{2} = ${avg}\): \(${n} \cdot ${avg} = ${s}\).`),
      mistakes: [
        { value: ((n - 1) * (a + last)) / 2, message: L('Du hast einen Summanden zu wenig gezählt: Erster und letzter gehören beide dazu.', 'You counted one term too few: the first and the last both belong to the sum.') },
        { value: ((last - a + 1) * (a + last)) / 2, message: L(`Das zählt alle ganzen Zahlen von ${a} bis ${last}. Hier wird aber in ${d}er-Schritten gezählt.`, `That counts all whole numbers from ${a} to ${last}. Here the steps are ${d} wide.`) }
      ]
    };
  }

  function geometricFinite(rng) {
    if (rng.bernoulli(0.6)) {
      const q = rng.pick([2, 3]);
      const c = rng.pick([1, 2, 3, 5]);
      const n = q === 2 ? rng.int(5, 9) : rng.int(5, 7);
      const s = (c * (Math.pow(q, n) - 1)) / (q - 1);
      const shown = [c, c * q, c * q * q].join(' + ') + T` + \dots + ` + c * Math.pow(q, n - 1);
      const mistakes = [{ value: (c * (Math.pow(q, n - 1) - 1)) / (q - 1), message: L(T`Zähle die Summanden: Es sind ${n}, also gehört \(${q}^{${n}}\) in die Formel.`, T`Count the terms: there are ${n}, so \(${q}^{${n}}\) goes into the formula.`) }];
      if (q === 3) mistakes.push({ value: c * (Math.pow(q, n) - 1), message: L(T`Teile noch durch \(q - 1 = 2\).`, T`Divide by \(q - 1 = 2\) as well.`) });
      if (c !== 1) mistakes.push({ value: (Math.pow(q, n) - 1) / (q - 1), message: L(`Der Faktor ${c} vor jedem Summanden fehlt.`, `The factor ${c} in front of every term is missing.`) });
      return {
        prompt: L(T`<p>Berechne \(${shown}\).</p>`, T`<p>Compute \(${shown}\).</p>`),
        answer: s,
        tol: intTol(s),
        percentHint: false,
        hints: [L(T`Geometrisch mit \(q = ${q}\). Wie viele Summanden sind es?`, T`Geometric with \(q = ${q}\). How many terms are there?`),
          L(T`\(${c} \cdot \tfrac{q^n - 1}{q - 1}\)`, T`\(${c} \cdot \tfrac{q^n - 1}{q - 1}\)`)],
        solution: L(T`\(n = ${n}\) Summanden: \(${c} \cdot \tfrac{${q}^{${n}} - 1}{${q} - 1} = ${s}\).`, T`\(n = ${n}\) terms: \(${c} \cdot \tfrac{${q}^{${n}} - 1}{${q} - 1} = ${s}\).`),
        mistakes
      };
    }
    const [q, n] = rng.pick([[0.5, rng.int(5, 6)], [0.8, rng.int(5, 10)], [0.9, rng.int(6, 12)]]);
    const s = (1 - Math.pow(q, n)) / (1 - q);
    const qt = tex(q);
    return {
      prompt: L(T`<p>Berechne \(1 + ${qt} + ${qt}^2 + \dots + ${qt}^{${n - 1}}\).</p>`, T`<p>Compute \(1 + ${qt} + ${qt}^2 + \dots + ${qt}^{${n - 1}}\).</p>`),
      answer: s,
      tol: { rel: 0.005 },
      percentHint: false,
      hints: [L(T`Exponenten 0 bis ${n - 1}: Das sind \(n = ${n}\) Summanden.`, T`Exponents 0 to ${n - 1}: that is \(n = ${n}\) terms.`),
        L(T`\(\tfrac{1 - q^n}{1 - q}\)`, T`\(\tfrac{1 - q^n}{1 - q}\)`)],
      solution: T`\(\tfrac{1 - ${qt}^{${n}}}{1 - ${qt}} ${rel(Math.pow(q, n), 4)} \tfrac{1 - ${tex(Math.pow(q, n), 4)}}{${tex(1 - q)}} \approx ${tex(s, 4)}\).`,
      mistakes: [
        { value: (1 - Math.pow(q, n - 1)) / (1 - q), message: L(T`Es sind ${n} Summanden, also gehört \(q^{${n}}\) in die Formel.`, T`There are ${n} terms, so \(q^{${n}}\) goes into the formula.`) },
        { value: 1 / (1 - q), message: L('Das wäre die unendliche Reihe. Hier hört die Summe nach endlich vielen Summanden auf.', 'That would be the infinite series. Here the sum stops after finitely many terms.') }
      ]
    };
  }

  function infiniteGeometric(rng) {
    const c = rng.pick([1, 2, 3, 5, 10]);
    const q = rng.pick([0.2, 0.25, 0.4, 0.5, 0.6, 0.75, 0.8, -0.2, -0.25, -0.5]);
    const start = rng.pick([0, 0, 1]);
    const ans = start === 0 ? c / (1 - q) : (c * q) / (1 - q);
    const qT = q < 0 ? T`\left(${tex(q)}\right)` : tex(q);
    const qP = q < 0 ? '(' + tex(q) + ')' : tex(q);
    const cT = c === 1 ? '' : c + T` \cdot `;
    const mistakes = [];
    let solution;
    if (start === 0) {
      mistakes.push({ value: c / (1 + q), message: L(T`Achte auf das Vorzeichen: \(1 - q\) mit \(q = ${tex(q)}\).`, T`Watch the sign: \(1 - q\) with \(q = ${tex(q)}\).`) });
      if (c !== 1) mistakes.push({ value: 1 / (1 - q), message: L(`Der Faktor ${c} fehlt.`, `The factor ${c} is missing.`) });
      solution = T`\(${cT}\tfrac{1}{1 - ${qP}} = \tfrac{${c}}{${tex(1 - q)}} ${eqTex(ans, 4)}\).`;
    } else {
      mistakes.push({ value: c / (1 - q), message: L(T`Das ist die Reihe ab \(k = 0\). Hier fehlt der Summand für \(k = 0\).`, T`That is the series from \(k = 0\). Here the term for \(k = 0\) is missing.`) });
      solution = T`\(${cT}\left(\tfrac{1}{1 - ${qP}} - 1\right) = ${cT}\tfrac{${tex(q)}}{${tex(1 - q)}} ${eqTex(ans, 4)}\).`;
    }
    return {
      prompt: L(T`<p>Berechne \(\displaystyle\sum_{k=${start}}^{\infty} ${cT}${qT}^k\).</p>`, T`<p>Compute \(\displaystyle\sum_{k=${start}}^{\infty} ${cT}${qT}^k\).</p>`),
      answer: ans,
      percentHint: false,
      hints: [L(T`Für \(|q| < 1\) gilt \(\sum_{k=0}^{\infty} q^k = \tfrac{1}{1 - q}\).`, T`For \(|q| < 1\): \(\sum_{k=0}^{\infty} q^k = \tfrac{1}{1 - q}\).`)].concat(
        start === 1 ? [L(T`Ab \(k = 1\) fehlt gegenüber der Reihe ab \(k = 0\) der Summand \(${c}\).`, T`Starting at \(k = 1\), the term \(${c}\) is missing compared with the series from \(k = 0\).`)]
          : c !== 1 ? [L(`Ziehe den Faktor ${c} vor die Summe.`, `Pull the factor ${c} in front of the sum.`)] : []),
      solution,
      mistakes
    };
  }

  const EXP_CASES = [];
  [1, 1.5, 2, 3].forEach((x) => {
    for (let n = 3; n <= 5; n += 1) {
      if (Math.abs(expPartial(x, n) - Math.exp(x)) / Math.exp(x) > 0.02) EXP_CASES.push([x, n]);
    }
  });

  function expTerms(rng) {
    const [x, n] = rng.pick(EXP_CASES);
    const xt = tex(x);
    const shown = range(0, n - 1).map((k) => (k === 0 ? '1' : k === 1 ? xt : T`\frac{${xt}^{${k}}}{${k}!}`)).join(' + ');
    const values = range(0, n - 1).map((k) => Math.pow(x, k) / fact(k));
    const ans = total(values);
    return {
      prompt: L(T`<p>Die Reihe für \(e^{${xt}}\) beginnt mit \(${shown} + \dots\) Berechne die Summe dieser ${n} Summanden.</p>`,
        T`<p>The series for \(e^{${xt}}\) starts with \(${shown} + \dots\) Compute the sum of these ${n} terms.</p>`),
      answer: ans,
      percentHint: false,
      hints: [L('Rechne jeden Bruch einzeln aus: 2! = 2, 3! = 6, 4! = 24.', 'Work out each fraction separately: 2! = 2, 3! = 6, 4! = 24.')],
      solution: T`\(${values.map((v) => tex(v, 4)).join(' + ')} \approx ${tex(ans, 4)}\)` +
        L(T` (zum Vergleich: \(e^{${xt}} \approx ${tex(Math.exp(x), 4)}\)).`, T` (for comparison: \(e^{${xt}} \approx ${tex(Math.exp(x), 4)}\)).`),
      mistakes: [
        { value: Math.exp(x), message: L(T`Das ist \(e^{${xt}}\) selbst. Gefragt ist nur die Summe der ${n} Summanden.`, T`That is \(e^{${xt}}\) itself. Only the sum of the ${n} terms is asked for.`) },
        { value: total(range(0, n - 1).map((k) => Math.pow(x, k))), message: L('Die Fakultäten in den Nennern fehlen.', 'The factorials in the denominators are missing.') }
      ]
    };
  }

  function gaussBackwards(rng) {
    const n = rng.int(8, 40);
    const s = (n * (n + 1)) / 2;
    const check = (m) => (m * (m + 1)) / 2;
    return {
      prompt: L(`<p>Ein Händler kauft in der ersten Minute 1 Lot, in der zweiten 2 Lots, in der dritten 3 Lots und so weiter. Nach wie vielen Minuten hat er insgesamt genau ${s} Lots gekauft?</p>`,
        `<p>A trader buys 1 lot in the first minute, 2 lots in the second, 3 lots in the third, and so on. After how many minutes has the trader bought exactly ${s} lots in total?</p>`),
      answer: n,
      tol: { abs: 0.01 },
      percentHint: false,
      unit: L('Minuten', 'minutes'),
      hints: [L(T`Gesucht ist \(n\) mit \(\tfrac{n(n+1)}{2} = ${s}\), also \(n(n+1) = ${2 * s}\).`, T`You need \(n\) with \(\tfrac{n(n+1)}{2} = ${s}\), that is \(n(n+1) = ${2 * s}\).`),
        L(T`\(n\) ist die ganze Zahl knapp unter \(\sqrt{${2 * s}} \approx ${tex(Math.sqrt(2 * s), 2)}\).`, T`\(n\) is the whole number just below \(\sqrt{${2 * s}} \approx ${tex(Math.sqrt(2 * s), 2)}\).`)],
      solution: L(T`\(n(n+1) = ${2 * s} = ${n} \cdot ${n + 1}\), also \(n = ${n}\).`, T`\(n(n+1) = ${2 * s} = ${n} \cdot ${n + 1}\), so \(n = ${n}\).`),
      mistakes: [
        { value: n + 1, message: L(`Probe: 1 + … + ${n + 1} = ${check(n + 1)} – das ist zu viel.`, `Check: 1 + … + ${n + 1} = ${check(n + 1)} – that is too much.`) },
        { value: n - 1, message: L(`Probe: 1 + … + ${n - 1} = ${check(n - 1)} – das ist zu wenig.`, `Check: 1 + … + ${n - 1} = ${check(n - 1)} – that is too little.`) }
      ]
    };
  }

  function cascade(rng) {
    const kind = rng.pick(['total', 'follow', 'back']);
    const model = L(T`<p>In einem Modell für Orderflow löst jede Order im Mittel \(b\) Folge-Orders aus, jede davon wieder \(b\) und so weiter.`,
      T`<p>In a model of order flow, each order triggers \(b\) follow-up orders on average, each of those again \(b\), and so on.`);
    if (kind === 'back') {
      const m = rng.pick([1.25, 2.5, 4, 5]);
      const b = 1 - 1 / m;
      return {
        prompt: model + L(` Gemessen wird: Eine Kaskade umfasst im Mittel ${num(m, 2)} Orders, die erste mitgezählt. Wie groß ist \\(b\\)?</p>`,
          ` Measurements show: a cascade contains ${num(m, 2)} orders on average, counting the first. What is \\(b\\)?</p>`),
        answer: b,
        percentHint: false,
        hints: [L(T`Kaskadengröße: \(1 + b + b^2 + \dots = \tfrac{1}{1 - b}\).`, T`Cascade size: \(1 + b + b^2 + \dots = \tfrac{1}{1 - b}\).`),
          L(T`Löse \(\tfrac{1}{1 - b} = ${tex(m)}\) nach \(b\) auf.`, T`Solve \(\tfrac{1}{1 - b} = ${tex(m)}\) for \(b\).`)],
        solution: L(T`\(1 - b = \tfrac{1}{${tex(m)}} = ${tex(1 / m)}\), also \(b = ${tex(b)}\).`, T`\(1 - b = \tfrac{1}{${tex(m)}} = ${tex(1 / m)}\), so \(b = ${tex(b)}\).`),
        mistakes: [
          { value: 1 / m, message: L(T`Das ist \(1 - b\).`, T`That is \(1 - b\).`) },
          { value: m - 1, message: L('Das ist die mittlere Zahl aller Folge-Orders, nicht der Faktor b.', 'That is the mean number of all follow-up orders, not the factor b.') }
        ]
      };
    }
    const b = rng.pick([0.2, 0.25, 0.4, 0.5, 0.6, 0.75, 0.8]);
    const bt = tex(b);
    if (kind === 'total') {
      const ans = 1 / (1 - b);
      return {
        prompt: model + L(T` Für \(b = ${bt}\): Wie viele Orders umfasst eine Kaskade im Mittel, die erste mitgezählt?</p>`, T` For \(b = ${bt}\): how many orders does a cascade contain on average, counting the first?</p>`),
        answer: ans,
        percentHint: false,
        hints: [L(T`\(1 + b + b^2 + \dots\)`, T`\(1 + b + b^2 + \dots\)`)],
        solution: T`\(1 + ${bt} + ${bt}^2 + \dots = \tfrac{1}{1 - ${bt}} ${eqTex(ans, 4)}\).`,
        mistakes: [
          { value: 1 + b, message: L('Das zählt nur die erste Generation. Folge-Orders lösen selbst wieder Orders aus.', 'That counts only the first generation. Follow-up orders trigger orders themselves.') },
          { value: b / (1 - b), message: L('Das sind nur die Folge-Orders. Die erste Order zählt mit.', 'Those are only the follow-up orders. The first order counts too.') }
        ]
      };
    }
    const ans = b / (1 - b);
    return {
      prompt: model + L(T` Für \(b = ${bt}\): Wie viele Folge-Orders löst eine einzelne Order im Mittel insgesamt aus – über alle Generationen, ohne sie selbst?</p>`,
        T` For \(b = ${bt}\): how many follow-up orders does a single order trigger on average in total – over all generations, not counting itself?</p>`),
      answer: ans,
      percentHint: false,
      hints: [L(T`\(b + b^2 + b^3 + \dots\) – die Reihe beginnt bei \(k = 1\).`, T`\(b + b^2 + b^3 + \dots\) – the series starts at \(k = 1\).`)],
      solution: T`\(${bt} + ${bt}^2 + \dots = \tfrac{${bt}}{1 - ${bt}} ${eqTex(ans, 4)}\).`,
      mistakes: [
        { value: 1 / (1 - b), message: L('Das zählt die auslösende Order mit.', 'That includes the triggering order itself.') },
        { value: b, message: L('Das ist nur die erste Generation.', 'That is only the first generation.') }
      ].filter((mk) => Math.abs(mk.value - ans) > 1e-9)
    };
  }

  function poissonTail(rng) {
    const lam = rng.pick([1, 1.5, 2, 2.5, 3]);
    const tail = rng.bernoulli(0.5);
    const lt = tex(lam);
    const head = Math.exp(-lam) * (1 + lam + (lam * lam) / 2);
    const ans = tail ? 1 - head : head;
    const ask = tail ? L(T`\(p_3 + p_4 + p_5 + \dots\), also alle Summanden ab \(k = 3\)`, T`\(p_3 + p_4 + p_5 + \dots\), that is, all terms from \(k = 3\) on`) : T`\(p_0 + p_1 + p_2\)`;
    const headTex = T`\(p_0 + p_1 + p_2 = e^{-${lt}}\left(1 + ${lt} + \tfrac{${tex(lam * lam)}}{2}\right) \approx ${tex(head, 4)}\)`;
    return {
      prompt: L(T`<p>Die Zahlen \(p_k = e^{-\lambda} \tfrac{\lambda^k}{k!}\) für \(k = 0, 1, 2, \dots\) ergeben zusammen 1 – dank der Reihe für \(e^{\lambda}\). Sei \(\lambda = ${lt}\). Berechne ${ask}.</p>`,
        T`<p>The numbers \(p_k = e^{-\lambda} \tfrac{\lambda^k}{k!}\) for \(k = 0, 1, 2, \dots\) add up to 1 – thanks to the series for \(e^{\lambda}\). Let \(\lambda = ${lt}\). Compute ${ask}.</p>`),
      answer: ans,
      hints: tail
        ? [L('Alle Summanden zusammen ergeben 1. Ziehe die ersten drei ab.', 'All terms together give 1. Subtract the first three.'),
          L(T`\(p_0 + p_1 + p_2 = e^{-\lambda}\left(1 + \lambda + \tfrac{\lambda^2}{2}\right)\)`, T`\(p_0 + p_1 + p_2 = e^{-\lambda}\left(1 + \lambda + \tfrac{\lambda^2}{2}\right)\)`)]
        : [L(T`Klammere aus: \(e^{-\lambda}\left(1 + \lambda + \tfrac{\lambda^2}{2!}\right)\).`, T`Factor out: \(e^{-\lambda}\left(1 + \lambda + \tfrac{\lambda^2}{2!}\right)\).`)],
      solution: tail ? headTex + L(T`, also \(1 - ${tex(head, 4)} \approx ${tex(ans, 4)}\).`, T`, so \(1 - ${tex(head, 4)} \approx ${tex(ans, 4)}\).`) : headTex + '.',
      mistakes: tail
        ? [
          { value: head, message: L(T`Das ist \(p_0 + p_1 + p_2\). Gefragt ist der Rest ab \(k = 3\).`, T`That is \(p_0 + p_1 + p_2\). The question asks for the rest from \(k = 3\) on.`) },
          { value: 1 - Math.exp(-lam) * (1 + lam), message: L(T`Auch \(p_2\) muss abgezogen werden.`, T`\(p_2\) has to be subtracted as well.`) }
        ]
        : [
          { value: 1 + lam + (lam * lam) / 2, message: L(T`Der Faktor \(e^{-\lambda}\) fehlt.`, T`The factor \(e^{-\lambda}\) is missing.`) },
          { value: 1 - head, message: L(T`Das ist der Rest ab \(k = 3\).`, T`That is the rest from \(k = 3\) on.`) }
        ]
    };
  }

  function doublingDown(rng) {
    const s = rng.pick([2, 5, 10]);
    const steps = [s, 2 * s, 4 * s].join(', ');
    if (rng.bernoulli(0.5)) {
      const n = rng.int(4, 7);
      const pos = s * (Math.pow(2, n) - 1);
      return {
        prompt: L(`<p>Ein Händler baut eine Position auf und verdoppelt jedes Mal den vorigen Kauf: ${steps}, … Lots. Wie viele Lots hält er nach ${n} Käufen?</p>`,
          `<p>A trader builds a position and doubles the previous purchase each time: ${steps}, … lots. How many lots does the trader hold after ${n} purchases?</p>`),
        answer: pos,
        tol: { abs: 0.01 },
        percentHint: false,
        hints: [L(T`Klammere ${s} aus: \(${s} \cdot (1 + 2 + 4 + \dots + 2^{${n - 1}})\).`, T`Factor out ${s}: \(${s} \cdot (1 + 2 + 4 + \dots + 2^{${n - 1}})\).`)],
        solution: T`\(${s} \cdot (2^{${n}} - 1) = ${s} \cdot ${Math.pow(2, n) - 1} = ${pos}\).`,
        mistakes: [
          { value: s * Math.pow(2, n), message: L(`Das wäre der nächste Kauf. Alle bisherigen Käufe zusammen sind um ${s} kleiner.`, `That would be the next purchase. All purchases so far add up to ${s} less.`) },
          { value: s * Math.pow(2, n - 1), message: L('Das ist nur der letzte Kauf.', 'That is only the last purchase.') }
        ]
      };
    }
    const n0 = rng.int(4, 7);
    const lo = s * (Math.pow(2, n0) - 1);
    const hi = s * (Math.pow(2, n0 + 1) - 1);
    const limit = lo + Math.floor((hi - lo) * rng.between(0.1, 0.9));
    return {
      prompt: L(`<p>Ein Market Maker darf höchstens ${limit} Lots Inventar halten. Er kauft nach und nach ${steps}, … Lots und verdoppelt dabei jedes Mal den vorigen Kauf. Wie viele Käufe kann er vollständig ausführen, ohne das Limit zu überschreiten?</p>`,
        `<p>A market maker may hold at most ${limit} lots of inventory. The market maker buys ${steps}, … lots, doubling the previous purchase each time. How many purchases can be completed in full without breaking the limit?</p>`),
      answer: n0,
      tol: { abs: 0.01 },
      percentHint: false,
      hints: [L(T`Nach \(n\) Käufen hält er \(${s} \cdot (2^n - 1)\) Lots.`, T`After \(n\) purchases the position is \(${s} \cdot (2^n - 1)\) lots.`)],
      solution: L(T`\(${s} \cdot (2^{${n0}} - 1) = ${lo} \le ${limit}\), aber \(${s} \cdot (2^{${n0 + 1}} - 1) = ${hi} > ${limit}\). Also ${n0} Käufe.`,
        T`\(${s} \cdot (2^{${n0}} - 1) = ${lo} \le ${limit}\), but \(${s} \cdot (2^{${n0 + 1}} - 1) = ${hi} > ${limit}\). So ${n0} purchases.`),
      mistakes: [{ value: n0 + 1, message: L(`Nach ${n0 + 1} Käufen wären es ${hi} Lots – über dem Limit.`, `After ${n0 + 1} purchases the position would be ${hi} lots – above the limit.`) }]
    };
  }

  SL.registerPractice(AREA, 3, [
    { difficulty: 1, gen: evalSum },
    { difficulty: 1, gen: gaussSum },
    { difficulty: 1, gen: termCount },
    { difficulty: 1, gen: powersOfTwo },
    { difficulty: 2, gen: arithmeticRange },
    { difficulty: 2, gen: geometricFinite },
    { difficulty: 2, gen: infiniteGeometric },
    { difficulty: 2, gen: expTerms },
    { difficulty: 3, gen: gaussBackwards },
    { difficulty: 3, gen: cascade },
    { difficulty: 3, gen: poissonTail },
    { difficulty: 3, gen: doublingDown }
  ]);

  // ---------- Market-making link ----------

  // Keeps only diagnosed mistakes that differ clearly from the answer and from each other.
  function mmMistakes(answer, list) {
    const out = [];
    list.forEach((m) => {
      if (!Number.isFinite(m.value) || Math.abs(m.value - answer) <= 0.02 * Math.abs(answer) + 1e-9) return;
      if (out.some((o) => Math.abs(o.value - m.value) <= 1e-9)) return;
      out.push(m);
    });
    return out;
  }

  const pct = SL.fmt.pct;
  const signed = (v) => (v > 0 ? '+' + v : String(v));
  const poissonP = (lam, k) => Math.exp(-lam) * Math.pow(lam, k) / fact(k);

  // Direct: the change in inventory over a day is the sum of the changes after each fill.
  // A single fill always moves the inventory, so a change of 0 is never drawn.
  function mmInventorySum(rng) {
    const n = rng.pick([5, 6, 7]);
    let xs;
    do {
      xs = range(1, n).map(() => rng.pick([-3, -2, -1, 1, 2, 3]));
    } while (!xs.some((x) => x < 0) || !xs.some((x) => x > 0));
    const answer = total(xs);
    const list = xs.map((x, i) => T`x_{${i + 1}} = ${signed(x)}`).join(',\\ ');
    const sumTex = xs.map((x, i) => (i === 0 ? String(x) : x < 0 ? '- ' + -x : '+ ' + x)).join(' ');
    return {
      prompt: L(T`<p>Nach jedem Fill notierst du die Änderung deines Inventars in Lots: \(${list}\). Um wie viele Lots hat sich dein Inventar insgesamt verändert, also was ist \(\sum_{i=1}^{${n}} x_i\)?</p>`,
        T`<p>After each fill you note the change in your inventory in lots: \(${list}\). By how many lots has your inventory changed in total – that is, what is \(\sum_{i=1}^{${n}} x_i\)?</p>`),
      answer,
      tol: intTol(),
      percentHint: false,
      hints: [L('Addiere alle Änderungen mit ihrem Vorzeichen: Verkäufe zählen negativ.', 'Add all changes with their signs: sales count as negative.')],
      solution: T`\(${sumTex} = ${answer}\): ` + (answer === 0
        ? L('Am Ende hältst du so viel wie am Anfang.', 'at the end you hold as much as at the start.')
        : L(`Am Ende hältst du ${Math.abs(answer)} ${Math.abs(answer) === 1 ? 'Lot' : 'Lots'} ${answer > 0 ? 'mehr' : 'weniger'} als am Anfang.`,
          `at the end you hold ${Math.abs(answer)} ${Math.abs(answer) === 1 ? 'lot' : 'lots'} ${answer > 0 ? 'more' : 'fewer'} than at the start.`)),
      mistakes: mmMistakes(answer, [
        { value: total(xs.map(Math.abs)), message: L('Das ist das gehandelte Volumen. Verkäufe verringern das Inventar – sie zählen negativ.', 'That is the traded volume. Sales reduce the inventory – they count as negative.') },
        { value: total(xs.filter((x) => x > 0)), message: L('Das sind nur die Käufe. Die Verkäufe gehören mit negativem Vorzeichen dazu.', 'Those are only the purchases. The sales belong in the sum with a negative sign.') }
      ])
    };
  }

  // The chance of exactly k orders in a minute, p_k = e^(−λ) λ^k / k!.
  function mmOrderCount(rng) {
    const lam = rng.pick([1, 1.5, 2, 2.5, 3]);
    const k = rng.pick([0, 1, 2, 3]);
    const answer = poissonP(lam, k);
    const lt = tex(lam);
    return {
      prompt: L(T`<p>Im Modell erreichen im Mittel \(\lambda = ${lt}\) Marktorders pro Minute das Orderbuch. Die Chance auf genau \(k\) Orders in einer Minute ist \(p_k = e^{-\lambda} \tfrac{\lambda^k}{k!}\). Wie wahrscheinlich ${k === 1 ? 'ist genau 1 Order' : 'sind genau ' + k + ' Orders'} in der nächsten Minute?</p>`,
        T`<p>In the model, on average \(\lambda = ${lt}\) market orders per minute reach the order book. The chance of exactly \(k\) orders in a minute is \(p_k = e^{-\lambda} \tfrac{\lambda^k}{k!}\). How likely ${k === 1 ? 'is exactly 1 order' : 'are exactly ' + k + ' orders'} in the next minute?</p>`),
      answer,
      hints: [L(T`Setze \(\lambda = ${lt}\) und \(k = ${k}\) ein; \(${k}! = ${fact(k)}\).`, T`Substitute \(\lambda = ${lt}\) and \(k = ${k}\); \(${k}! = ${fact(k)}\).`)],
      solution: L(T`\(p_{${k}} = e^{-${lt}} \cdot \tfrac{${lt}^{${k}}}{${k}!} ${eqTex(answer, 4)}\). Alle \(p_k\) zusammen ergeben \(e^{-\lambda} e^{\lambda} = 1\).`,
        T`\(p_{${k}} = e^{-${lt}} \cdot \tfrac{${lt}^{${k}}}{${k}!} ${eqTex(answer, 4)}\). All \(p_k\) together give \(e^{-\lambda} e^{\lambda} = 1\).`),
      mistakes: mmMistakes(answer, [
        { value: Math.pow(lam, k) / fact(k), message: L(T`Der Faktor \(e^{-\lambda}\) fehlt.`, T`The factor \(e^{-\lambda}\) is missing.`) },
        { value: Math.exp(-lam) * Math.pow(lam, k), message: L(T`Es fehlt die Division durch \(k!\).`, T`The division by \(k!\) is missing.`) }
      ])
    };
  }

  // Decision: the smallest ladder that runs dry in fewer than a given share of minutes.
  function mmLadderSize(rng) {
    const c = rng.pick([{ lam: 1, thr: 0.1 }, { lam: 1, thr: 0.05 }, { lam: 1.5, thr: 0.1 }, { lam: 1.5, thr: 0.05 }, { lam: 2, thr: 0.1 }]);
    const lam = c.lam;
    const lt = tex(lam);
    const over = (m) => 1 - range(0, m).reduce((s, k) => s + poissonP(lam, k), 0);
    let m = 0;
    while (over(m) >= c.thr) m += 1;
    const terms = range(0, m).map((k) => (k === 0 ? '1' : k === 1 ? lt : T`\tfrac{${lt}^{${k}}}{${k}!}`)).join(' + ');
    return {
      prompt: L(T`<p>Deine Kauf-Quotes im Buch umfassen \(m\) Lots, und jede Verkaufsorder nimmt im vereinfachten Modell genau ein Lot. Verkaufsorders kommen im Mittel \(\lambda = ${lt}\) pro Minute, genau \(k\) davon mit Wahrscheinlichkeit \(p_k = e^{-\lambda} \tfrac{\lambda^k}{k!}\). Kommen in einer Minute mehr als \(m\), reichen deine Quotes nicht. Das soll in weniger als ${pct(c.thr, 0)} der Minuten passieren. Wie viele Lots \(m\) brauchst du mindestens?</p>`,
        T`<p>Your buy quotes in the book add up to \(m\) lots, and in a simplified model each sell order takes exactly one lot. Sell orders arrive at \(\lambda = ${lt}\) per minute on average, exactly \(k\) of them with probability \(p_k = e^{-\lambda} \tfrac{\lambda^k}{k!}\). If more than \(m\) arrive in a minute, your quotes are not enough. That should happen in fewer than ${pct(c.thr, 0)} of minutes. How many lots \(m\) do you need at least?</p>`),
      answer: m,
      tol: intTol(),
      percentHint: false,
      hints: [
        L(T`\(P(\text{mehr als } m) = 1 - (p_0 + p_1 + \dots + p_m)\).`, T`\(P(\text{more than } m) = 1 - (p_0 + p_1 + \dots + p_m)\).`),
        L(T`Klammere aus: \(p_0 + \dots + p_m = e^{-${lt}}\left(1 + ${lt} + \tfrac{${lt}^2}{2!} + \dots\right)\). Erhöhe \(m\), bis der Rest unter ${pct(c.thr, 0)} liegt.`, T`Factor out: \(p_0 + \dots + p_m = e^{-${lt}}\left(1 + ${lt} + \tfrac{${lt}^2}{2!} + \dots\right)\). Increase \(m\) until the rest is below ${pct(c.thr, 0)}.`)
      ],
      solution: L(T`Mit \(m = ${m - 1}\) bleibt \(P(\text{mehr als } ${m - 1}) \approx ${tex(over(m - 1), 3)}\) – zu viel. Mit \(m = ${m}\): \(1 - e^{-${lt}}\left(${terms}\right) \approx ${tex(over(m), 3)}\), unter ${pct(c.thr, 0)}. Du brauchst also ${m} Lots.`,
        T`With \(m = ${m - 1}\), \(P(\text{more than } ${m - 1}) \approx ${tex(over(m - 1), 3)}\) – too much. With \(m = ${m}\): \(1 - e^{-${lt}}\left(${terms}\right) \approx ${tex(over(m), 3)}\), below ${pct(c.thr, 0)}. So you need ${m} lots.`),
      mistakes: [
        { value: m - 1, message: L(T`Damit bleibt die Chance auf mehr Orders bei etwa ${pct(over(m - 1), 1)} – zu viel.`, T`That leaves a chance of about ${pct(over(m - 1), 1)} of more orders – too much.`) },
        { value: m + 1, message: L(T`Das reicht auch, aber schon ${m} Lots bringen die Chance unter ${pct(c.thr, 0)}.`, T`That works too, but ${m} lots already bring the chance below ${pct(c.thr, 0)}.`) }
      ]
    };
  }

  SL.registerBridge(AREA, 3, {
    title: L('Ein Tag aus Hunderten kleiner Trades', 'A day made of hundreds of small trades'),
    summary: L(T`Dein Tag ist eine Summe vieler kleiner Trades, und die Reihe für \(e^x\) ist der Grund, warum die Poisson-Wahrscheinlichkeiten für Orderzahlen genau 1 ergeben.`,
      T`Your day is a sum of many small trades, and the series for \(e^x\) is why the Poisson probabilities for order counts add up to exactly 1.`),
    situation: L(T`<p>Nach jedem Fill notierst du die Änderung deines Inventars: \(+2, -1, +3, +1, -2\) Lots, zusammen \(\sum_{i=1}^{5} x_i = 3\). Ein ganzer Handelstag hat Hunderte solcher Summanden, und dein Gewinn ist genauso eine Summe. Vorher fragst du dich: Wie viele Orders erreichen in der nächsten Minute das Buch?</p>`,
      T`<p>After each fill you note the change in your inventory: \(+2, -1, +3, +1, -2\) lots, together \(\sum_{i=1}^{5} x_i = 3\). A whole trading day has hundreds of such terms, and your profit is a sum just like it. Beforehand you ask: how many orders will reach the book in the next minute?</p>`),
    contributes: L(T`<p>Das Summenzeichen hält Hunderte Summanden in einer Zeile. Für die Orderzahlen sorgt die Reihe für \(e^x\): Kommen Orders im Modell mit \(\lambda = 2\) pro Minute, ist die Chance auf genau \(k\) Orders \(p_k = e^{-\lambda}\lambda^k/k!\), etwa \[p_2 = e^{-2} \cdot \frac{2^2}{2!} \approx ${tex(poissonP(2, 2), 3)}.\] Alle \(p_k\) zusammen ergeben \(e^{-\lambda} \cdot e^{\lambda} = 1\) – die Reihe garantiert, dass keine Wahrscheinlichkeit verloren geht.</p>`,
      T`<p>The summation sign keeps hundreds of terms on one line. For the order counts, the series for \(e^x\) does the work: if orders arrive at \(\lambda = 2\) per minute in the model, the chance of exactly \(k\) orders is \(p_k = e^{-\lambda}\lambda^k/k!\), for example \[p_2 = e^{-2} \cdot \frac{2^2}{2!} \approx ${tex(poissonP(2, 2), 3)}.\] All \(p_k\) together give \(e^{-\lambda} \cdot e^{\lambda} = 1\) – the series guarantees that no probability goes missing.</p>`),
    later: L(T`<p>In Wahrscheinlichkeit 4 werden gewichtete Summen wie \(\sum_{k=1}^{6} k \cdot \tfrac16 = 3{,}5\) zum Erwartungswert – dem Werkzeug für deinen durchschnittlichen Gewinn pro Trade. Prozesse 1 baut den Poisson-Prozess auf diesen \(p_k\) auf, und in Prozesse 8 sind Inventar und Gewinn wieder Summen vieler zufälliger Fills.</p>`,
      T`<p>In Probability 4, weighted sums such as \(\sum_{k=1}^{6} k \cdot \tfrac16 = 3.5\) become the expected value – the tool for your average profit per trade. Processes 1 builds the Poisson process on these \(p_k\), and in Processes 8 inventory and profit are again sums of many random fills.</p>`),
    tasks: [mmInventorySum, mmOrderCount, mmLadderSize]
  });
})(window.SL = window.SL || {});
