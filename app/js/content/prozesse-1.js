/* Stochastische Prozesse, Level 1: Poisson – Ankünfte zählen. Five card lessons and the level's practice tasks. */
(function (SL) {
  'use strict';

  const T = String.raw;
  const L = SL.L;
  const { h, clear } = SL.ui;
  const { tex, num, pct } = SL.fmt;
  const S = SL.stats;
  const AREA = 'prozesse';
  const exp = Math.exp;
  const pois = S.poissonPmf;
  const cdf = S.poissonCdf;
  const NS = 'http://www.w3.org/2000/svg';

  // Counts are exact: no relative tolerance.
  const INT = { abs: 0.01, rel: 0 };

  // ---------- Helpers ----------

  // A power for TeX; decimal bases get brackets, e.g. (1{,}5)^{2}.
  const pw = (x, k) => (Number.isInteger(x) ? tex(x) : '(' + tex(x) + ')') + '^{' + k + '}';

  // "=" if x is shown exactly with d decimals, otherwise "≈" (as TeX).
  const eq = (x, d) => (Math.abs(x - Number(x.toFixed(d))) < 1e-9 ? '=' : '\\approx');

  // A typical slip is only worth a message if it clearly differs from the answer.
  function addMistake(list, value, answer, message) {
    if (Number.isFinite(value) && Math.abs(value - answer) > 0.02 * Math.abs(answer) + 1e-9) list.push({ value, message });
    return list;
  }

  function sample(f, a, b, n) {
    const pts = [];
    for (let i = 0; i <= n; i += 1) {
      const x = a + ((b - a) * i) / n;
      pts.push([x, f(x)]);
    }
    return pts;
  }

  function intTicks(max, step) {
    const out = [];
    for (let v = 0; v <= max + 1e-9; v += step) out.push(v);
    return out;
  }

  function chartBox(el) {
    const box = h('div', { class: 'chart-wrap' });
    el.appendChild(box);
    return box;
  }

  // "0,8 s, 1,6 s und 3,1 s" / "0.8 s, 1.6 s and 3.1 s"
  function secList(xs) {
    const parts = xs.map((x) => num(x, 1) + ' s');
    return parts.slice(0, -1).join(', ') + L(' und ', ' and ') + parts[parts.length - 1];
  }

  // A small table for a card's `given` box; the first cell of each row is the row label.
  const givenTable = (head, rows) => '<div class="table-scroll"><table class="stat-table"><thead><tr>'
    + head.map((c) => '<th>' + c + '</th>').join('') + '</tr></thead><tbody>'
    + rows.map((r) => '<tr><th>' + r[0] + '</th>' + r.slice(1).map((c) => '<td>' + c + '</td>').join('') + '</tr>').join('')
    + '</tbody></table></div>';

  // ---------- Widgets ----------

  // A light band behind the plot between x = a and x = b (data heights y0 … y1).
  function shade(chart, a, b, y0, y1, cls) {
    const r = document.createElementNS(NS, 'rect');
    r.setAttribute('class', 'bar ' + (cls || 'c-theory'));
    r.setAttribute('style', 'fill-opacity:0.14');
    r.setAttribute('x', chart.px(a));
    r.setAttribute('width', Math.max(0, chart.px(b) - chart.px(a)));
    r.setAttribute('y', chart.py(y1));
    r.setAttribute('height', Math.max(0, chart.py(y0) - chart.py(y1)));
    // After <defs>, before the axes, so the marks stay on top.
    chart.svg.insertBefore(r, chart.svg.childNodes[1]);
  }

  /*
   * Arrivals as tick marks on [0, horizon].
   * o: { window: [a, b], inCls, outCls, rules: [x], xLabel, xTicks, height }
   * With a window, arrivals in (a, b] are coloured and the band is shaded.
   */
  function arrivalAxis(el, times, horizon, o) {
    const opt = o || {};
    const c = SL.Chart(chartBox(el), {
      x: [0, horizon],
      y: [0, 1],
      height: opt.height || 96,
      xLabel: opt.xLabel || L('Zeit in Sekunden', 'Time in seconds'),
      xTicks: opt.xTicks || intTicks(horizon, horizon > 10 ? 5 : 1),
      xFormat: (v) => num(v, 0),
      yAxis: false,
      grid: false,
      margin: { left: 14, right: 14 }
    });
    const win = opt.window;
    if (win) shade(c, win[0], win[1], 0, 1, opt.inCls);
    const inside = (t) => !!win && t > win[0] && t <= win[1];
    c.marks(times.filter((t) => !inside(t)), { cls: win ? (opt.outCls || 'c-muted') : 'c-emp', lo: 0.12, hi: 0.88 });
    if (win) c.marks(times.filter(inside), { cls: opt.inCls || 'c-theory', lo: 0.12, hi: 0.88 });
    (opt.rules || []).forEach((x) => c.vline(x, { cls: 'c-muted' }));
    return c;
  }

  // The counting process N(t) as a staircase.
  function stairs(el, times, horizon, o) {
    const opt = o || {};
    const top = Math.max(opt.yMax || 0, times.length + 1);
    const step = top > 24 ? 5 : top > 10 ? 2 : 1;
    const c = SL.Chart(chartBox(el), {
      x: [0, horizon],
      y: [0, top],
      height: opt.height || 180,
      xLabel: opt.xLabel || L('Zeit t in Sekunden', 'Time t in seconds'),
      yLabel: 'N(t)',
      xTicks: intTicks(horizon, horizon > 10 ? 5 : 1),
      xFormat: (v) => num(v, 0),
      yTicks: intTicks(top, step),
      yFormat: (v) => num(v, 0)
    });
    c.step([[0, 0]].concat(times.map((t, i) => [t, i + 1])), { cls: 'c-emp', until: horizon });
    return c;
  }

  // Lesson 1: a hand-made even row against a clumpy one.
  const HOOK_A = [0.6, 1.8, 3.0, 4.2, 5.4, 6.6, 7.8, 9.0];
  const HOOK_B = [0.4, 0.8, 2.9, 3.3, 3.6, 6.9, 7.3, 9.6];

  function hookRows(el) {
    SL.timeline(chartBox(el), [
      { times: HOOK_A, label: 'A', cls: 'c-emp' },
      { times: HOOK_B, label: 'B', cls: 'c-emp' }
    ], 10, { xLabel: L('Zeit in Sekunden', 'Time in seconds'), labelWidth: 30, rowHeight: 36 });
  }

  // Lesson 1: random arrivals (one per second on average) over 20 seconds, with the staircase and the gaps.
  function randomStairs(el, api) {
    const H = 20;
    const TARGET = 3;
    let runs = 0;
    let times = [];
    const axisBox = h('div');
    const stairBox = h('div');
    const stats = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const goal = h('p', { class: 'sim-goal' });
    el.append(h('div', { class: 'sim-buttons' }, SL.ui.button(L('Neue 20 Sekunden', 'New 20 seconds'), run, 'btn-primary')),
      axisBox, stairBox, stats, goal);

    function run() {
      times = SL.random.poissonArrivals(api.rng, 1, H);
      runs += 1;
      draw();
      if (runs >= TARGET) api.done();
    }

    function draw() {
      clear(axisBox);
      clear(stairBox);
      arrivalAxis(axisBox, times, H, {});
      stairs(stairBox, times, H, { yMax: 30, height: 170 });
      const g = S.gaps(times);
      if (!runs) {
        stats.textContent = L('Noch keine Ankünfte erzeugt.', 'No arrivals generated yet.');
      } else if (g.length) {
        const lo = Math.min(...g);
        const hi = Math.max(...g);
        stats.textContent = L(times.length + ' Ankünfte; kürzester Abstand ' + num(lo, 2) + ' s; längster Abstand ' + num(hi, 1) + ' s',
          times.length + ' arrivals; shortest gap ' + num(lo, 2) + ' s; longest gap ' + num(hi, 1) + ' s');
      } else {
        stats.textContent = times.length + L(' Ankünfte', ' arrivals');
      }
      const left = TARGET - runs;
      goal.textContent = left > 0
        ? L('Noch ' + left + '-mal neue 20 Sekunden erzeugen.', 'Generate new 20 seconds ' + left + ' more ' + (left === 1 ? 'time.' : 'times.'))
        : L('Ziel erreicht – erzeuge ruhig noch weitere.', 'Goal reached – feel free to generate more.');
    }
    draw();
  }

  // Lesson 2: many one-minute windows with λ = 3 per minute; counts against Poisson(3).
  function windowSim(el, api) {
    const RATE = 3;
    const TARGET = 300;
    const MAXK = 10;
    const counts = [];
    let last = null;
    const lineBox = h('div');
    const histBox = h('div');
    const stats = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const goal = h('p', { class: 'sim-goal' });
    el.append(
      h('div', { class: 'sim-buttons' },
        SL.ui.button(L('1 Fenster', '1 window'), () => run(1)),
        SL.ui.button(L('+100 Fenster', '+100 windows'), () => run(100), 'btn-primary')),
      h('div', { class: 'chart-title' }, L('Letztes Fenster (1 Minute)', 'Last window (1 minute)')), lineBox,
      h('div', { class: 'chart-title' }, L('Wie oft enthielt ein Fenster k Orders?', 'How often did a window contain k orders?')), histBox,
      SL.ui.legend([{ cls: 'c-emp', label: L('Simulation', 'Simulation') }, { cls: 'c-theory', label: 'Poisson(3)' }]),
      stats, goal);

    function run(m) {
      for (let i = 0; i < m; i += 1) {
        last = SL.random.poissonArrivals(api.rng, RATE, 1);
        counts.push(last.length);
      }
      draw();
      if (counts.length >= TARGET) api.done();
    }

    function draw() {
      clear(lineBox);
      arrivalAxis(lineBox, (last || []).map((t) => 60 * t), 60, { xTicks: [0, 15, 30, 45, 60], height: 90 });
      const n = counts.length;
      const tallied = S.tally(counts, MAXK);
      const emp = tallied.counts.map((c, k) => ({ x: k, y: n ? c / n : 0 }));
      const theory = tallied.counts.map((_, k) => [k, pois(k, RATE)]);
      const yMax = Math.max(0.3, ...emp.map((e) => e.y)) * 1.1;
      clear(histBox);
      SL.Chart(chartBox(histBox), {
        x: [-0.7, MAXK + 0.7], y: [0, yMax], height: 200, integerX: true,
        xLabel: L('Anzahl k im Fenster', 'Number k in the window'), yFormat: (v) => pct(v, 0)
      }).bars(emp, { cls: 'c-emp', width: 0.7 }).dots(theory, { cls: 'c-theory', r: 4 });
      stats.textContent = n
        ? L(n + ' Fenster; Mittelwert ' + num(S.mean(counts), 2) + '; leere Fenster ' + pct(tallied.counts[0] / n, 1),
          n + ' windows; mean ' + num(S.mean(counts), 2) + '; empty windows ' + pct(tallied.counts[0] / n, 1))
        : L('Noch keine Fenster simuliert.', 'No windows simulated yet.');
      goal.textContent = n < TARGET
        ? L('Noch ' + (TARGET - n) + ' Fenster bis zum Ziel von ' + TARGET + '.', (TARGET - n) + ' more windows to reach the goal of ' + TARGET + '.')
        : L('Ziel erreicht.', 'Goal reached.');
    }
    draw();
  }

  // Lesson 2: Poisson(λt) with sliders for the rate and the window length (fixed scale, so spreading is visible).
  function pmfExplorer(el) {
    let lam = 2;
    let t = 1;
    const box = h('div', { class: 'chart-wrap' });
    const readout = h('p', { class: 'sim-stats' });
    const sl = SL.ui.slider({ label: L('Rate λ pro Minute', 'Rate λ per minute'), min: 0.5, max: 4, step: 0.5, value: lam, format: (v) => num(v, 1), onInput: (v) => { lam = v; draw(); } });
    const st = SL.ui.slider({ label: L('Fensterlänge t in Minuten', 'Window length t in minutes'), min: 0.5, max: 3, step: 0.5, value: t, format: (v) => num(v, 1), onInput: (v) => { t = v; draw(); } });
    el.append(h('div', { class: 'controls' }, sl.el, st.el), box, readout);

    function draw() {
      clear(box);
      const mu = lam * t;
      const K = 20;
      const items = [];
      for (let k = 0; k <= K; k += 1) items.push({ x: k, y: pois(k, mu) });
      SL.Chart(box, {
        x: [-0.7, K + 0.7], y: [0, 0.8], height: 200, integerX: true,
        xLabel: L('Anzahl k im Fenster', 'Number k in the window'), yTicks: [0, 0.2, 0.4, 0.6, 0.8], yFormat: (v) => pct(v, 0)
      }).bars(items, { cls: 'c-emp', width: 0.7 }).vline(mu, { cls: 'c-theory', label: 'λt' });
      readout.textContent = 'λt = ' + num(lam, 1) + ' · ' + num(t, 1) + ' = ' + num(mu, 2) +
        L('; Mittelwert = Varianz = ', '; mean = variance = ') + num(mu, 2) +
        L('; Standardabweichung ≈ ', '; standard deviation ≈ ') + num(Math.sqrt(mu), 2);
    }
    draw();
  }

  // Lesson 3: P(at least one order) against the window length for λ = 3 per minute.
  function atLeastOneCurve(el) {
    const LAM = 3 / 60;
    const box = h('div', { class: 'chart-wrap' });
    const readout = h('p', { class: 'sim-stats' });
    const s = SL.ui.slider({ label: L('Fensterlänge t in Sekunden', 'Window length t in seconds'), min: 0, max: 60, step: 1, value: 5, format: (v) => num(v, 0) + ' s', onInput: draw });
    el.append(h('div', { class: 'controls' }, s.el), box, readout);

    function draw(sec) {
      clear(box);
      const p = 1 - exp(-LAM * sec);
      const c = SL.Chart(box, {
        x: [0, 60], y: [0, 1], height: 210, xTicks: [0, 10, 20, 30, 40, 50, 60], xFormat: (v) => num(v, 0),
        xLabel: L('Fensterlänge t in Sekunden', 'Window length t in seconds'), yTicks: [0, 0.25, 0.5, 0.75, 1], yFormat: (v) => pct(v, 0)
      });
      c.hline(0.5, { cls: 'c-muted' });
      c.line(sample((x) => 1 - exp(-LAM * x), 0, 60, 120), { cls: 'c-emp' });
      c.marks([sec], { cls: 'c-muted', lo: 0, hi: p });
      c.dots([[sec, p]], { cls: 'c-theory', r: 5 });
      readout.textContent = 't = ' + num(sec, 0) + ' s: ' + L('P(mindestens eine Order) = ', 'P(at least one order) = ') + pct(p, 1) +
        '; ' + L('P(keine) = ', 'P(none) = ') + pct(1 - p, 1);
    }
    draw(5);
  }

  // Lesson 4: 3-minute paths with λ = 1, grouped by N(1); mean increment N(3) − N(1) against mean N(3).
  function incrementSim(el, api) {
    const RATE = 1;
    const H = 3;
    const TARGET = 600;
    const groups = [0, 1, 2, 3].map(() => ({ n: 0, inc: 0, total: 0 }));
    let paths = 0;
    let last = null;
    const lineBox = h('div');
    const barBox = h('div');
    const tableBox = h('div', { class: 'table-scroll' });
    const goal = h('p', { class: 'sim-goal' });
    el.append(
      h('div', { class: 'sim-buttons' },
        SL.ui.button(L('1 Pfad', '1 path'), () => run(1)),
        SL.ui.button(L('+200 Pfade', '+200 paths'), () => run(200), 'btn-primary')),
      h('div', { class: 'chart-title' }, L('Letzter Pfad: grau Minute 0–1, blau Minute 1–3', 'Last path: grey minute 0–1, blue minute 1–3')), lineBox,
      barBox,
      SL.ui.legend([{ cls: 'c-emp', label: L('Mittel von N(3) − N(1)', 'Mean of N(3) − N(1)') }, { cls: 'c-theory', label: L('Mittel von N(3)', 'Mean of N(3)') }]),
      tableBox, goal);

    function run(m) {
      for (let i = 0; i < m; i += 1) {
        const times = SL.random.poissonArrivals(api.rng, RATE, H);
        const n1 = times.filter((t) => t <= 1).length;
        const g = groups[Math.min(n1, 3)];
        g.n += 1;
        g.inc += times.length - n1;
        g.total += times.length;
        last = times;
        paths += 1;
      }
      draw();
      if (paths >= TARGET) api.done();
    }

    function draw() {
      clear(lineBox);
      arrivalAxis(lineBox, last || [], H, { xLabel: L('Zeit in Minuten', 'Time in minutes'), window: [1, 3], inCls: 'c-emp', outCls: 'c-muted', rules: [1], height: 90 });
      clear(barBox);
      const c = SL.Chart(chartBox(barBox), {
        x: [-0.6, 3.6], y: [0, 7], height: 200, xTicks: [0, 1, 2, 3], xFormat: (v) => (v === 3 ? '≥ 3' : num(v, 0)),
        xLabel: L('N(1): Orders in der ersten Minute', 'N(1): orders in the first minute'), yTicks: [0, 1, 2, 3, 4, 5, 6, 7], yFormat: (v) => num(v, 0)
      });
      const blue = [];
      const orange = [];
      groups.forEach((g, i) => {
        if (!g.n) return;
        blue.push({ x: i - 0.18, y: g.inc / g.n });
        orange.push({ x: i + 0.18, y: g.total / g.n });
      });
      c.bars(blue, { cls: 'c-emp', width: 0.34 }).bars(orange, { cls: 'c-theory', width: 0.34 });
      clear(tableBox);
      tableBox.appendChild(SL.ui.statTable(
        ['N(1)', L('Pfade', 'Paths'), L('Mittel N(3) − N(1)', 'Mean N(3) − N(1)'), L('Mittel N(3)', 'Mean N(3)')],
        groups.map((g, i) => [i === 3 ? '≥ 3' : String(i), String(g.n), g.n ? num(g.inc / g.n, 2) : '–', g.n ? num(g.total / g.n, 2) : '–'])));
      goal.textContent = paths < TARGET
        ? L('Noch ' + (TARGET - paths) + ' Pfade bis zum Ziel von ' + TARGET + '.', (TARGET - paths) + ' more paths to reach the goal of ' + TARGET + '.')
        : L('Ziel erreicht – ' + paths + ' Pfade.', 'Goal reached – ' + paths + ' paths.');
    }
    draw();
  }

  // Lesson 5: a minute in n slots with p = 3/n each; Binomial(n, 3/n) against Poisson(3).
  function binomialSlots(el, api) {
    const MU = 3;
    const DONE_AT = 80;
    const MAX = 400;
    let n = 5;
    const slotBox = h('div');
    const box = h('div', { class: 'chart-wrap' });
    const readout = h('p', { class: 'sim-stats' });
    const goal = h('p', { class: 'sim-goal' });
    const s = SL.ui.slider({ label: L('Anzahl Slots n', 'Number of slots n'), min: 4, max: MAX, step: 1, value: n, format: (v) => num(v, 0), onInput: (v) => { n = v; draw(); } });
    el.append(
      h('div', { class: 'sim-buttons' }, SL.ui.button(L('Slots verdoppeln', 'Double the slots'), () => {
        n = Math.min(MAX, n * 2);
        s.set(n);
        draw();
      }, 'btn-primary')),
      h('div', { class: 'controls' }, s.el),
      h('div', { class: 'chart-title' }, L('Eine zufällige Minute: Slots mit einer Order', 'One random minute: slots with an order')), slotBox,
      box,
      SL.ui.legend([{ cls: 'c-emp', label: 'Binomial(n, 3/n)' }, { cls: 'c-theory', label: 'Poisson(3)' }]),
      readout, goal);

    function draw() {
      const p = MU / n;
      clear(slotBox);
      const hits = [];
      for (let i = 0; i < n; i += 1) if (api.rng.bernoulli(p)) hits.push(((i + 0.5) * 60) / n);
      const axis = arrivalAxis(slotBox, hits, 60, { xTicks: [0, 15, 30, 45, 60], height: 90 });
      if (n <= 60) axis.marks(Array.from({ length: n + 1 }, (_, i) => (i * 60) / n), { cls: 'c-muted', lo: 0, hi: 0.1 });
      clear(box);
      const ks = Array.from({ length: 11 }, (_, k) => k);
      SL.Chart(box, {
        x: [-0.7, 10.7], y: [0, 0.45], height: 200, integerX: true,
        xLabel: L('Anzahl k pro Minute', 'Number k per minute'), yFormat: (v) => pct(v, 0)
      })
        .bars(ks.map((k) => ({ x: k, y: S.binomialPmf(k, n, p) })), { cls: 'c-emp', width: 0.7 })
        .dots(ks.map((k) => [k, pois(k, MU)]), { cls: 'c-theory', r: 4 });
      readout.textContent = 'n = ' + num(n, 0) + ', p = 3/n = ' + num(p, 4) +
        L('; P(keine Order) = (1 − p)^n = ', '; P(no order) = (1 − p)^n = ') + num(Math.pow(1 - p, n), 4) +
        '; Poisson: e^(−3) = ' + num(exp(-MU), 4);
      goal.textContent = n < DONE_AT
        ? L('Verdopple weiter, bis n mindestens ' + DONE_AT + ' ist.', 'Keep doubling until n is at least ' + DONE_AT + '.')
        : L('Ziel erreicht – schieb den Regler ruhig noch weiter.', 'Goal reached – feel free to push the slider further.');
      if (n >= DONE_AT) api.done();
    }
    draw();
  }

  // ---------- Lesson 1: Counting processes ----------

  const TIMES = [0.8, 1.6, 3.1, 3.6, 4.5, 6.2, 7.5, 9.1];
  const upTo = (t) => TIMES.filter((x) => x <= t).length;

  SL.registerCardLesson({
    id: 'sp1-zaehlprozess',
    area: AREA,
    level: 1,
    order: 1,
    title: L('Zählprozesse', 'Counting processes'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L('<p>Zwei Aufzeichnungen von je 10 Sekunden. Jeder Strich ist eine Marktorder, die an der Börse ankommt. Eine Zeile zeigt echte zufällige Ankünfte – viele Händler, die unabhängig voneinander handeln. Die andere hat jemand von Hand gezeichnet.</p><p>Welche Zeile sieht nach echtem Zufall aus?</p>',
          '<p>Two recordings of 10 seconds each. Every tick is a market order arriving at the exchange. One row shows genuinely random arrivals – many traders acting independently of each other. Someone drew the other one by hand.</p><p>Which row looks like genuine chance?</p>'),
        widget: hookRows,
        options: [
          { value: 'A', label: L('A – schön gleichmäßig', 'A – nicely even'), why: L('So tippen die meisten: Zufall stellen wir uns gleichmäßig vor. Am Ende der Lektion prüfst du das mit einer Simulation.', 'Most people pick A: we tend to imagine chance as even. At the end of the lesson you’ll check this with a simulation.') },
          { value: 'B', label: L('B – mit Häufungen und Lücken', 'B – with clusters and gaps'), why: L('Ein mutiger Tipp! Am Ende der Lektion prüfst du ihn mit einer Simulation.', 'A bold guess! At the end of the lesson you’ll test it with a simulation.') },
          { value: 'same', label: L('Kann man nicht unterscheiden', 'Impossible to tell'), why: L('Ehrlich – eine einzelne Aufzeichnung beweist nichts. Aber eine der beiden ist typisch für Zufall, die andere nicht.', 'Fair – a single recording proves nothing. But one of the two is typical of chance and the other is not.') }
        ],
        explain: L('<p>Bevor wir das auflösen, lernst du, solche Zeitachsen zu lesen und auf ihnen zu zählen.</p>',
          '<p>Before we resolve this, you’ll learn to read such timelines and to count on them.</p>')
      },
      {
        type: 'number',
        body: L('<p>Hier eine neue Aufzeichnung. Wie viele Orders kamen in den <strong>ersten 4 Sekunden</strong> an?</p>',
          '<p>Here is a new recording. How many orders arrived in the <strong>first 4 seconds</strong>?</p>'),
        widget: (el) => arrivalAxis(el, TIMES, 10, { window: [0, 4] }),
        answer: upTo(4),
        tol: INT,
        percentHint: false,
        hint: L('Zähle die orangen Striche im hellen Band.', 'Count the orange ticks in the light band.'),
        mistakes: [{ value: TIMES.length, message: L('Das sind alle Orders der 10 Sekunden. Gefragt sind nur die ersten 4.', 'Those are all the orders of the 10 seconds. Only the first 4 are asked for.') }],
        explain: L('<p>Vier Orders: bei ' + secList(TIMES.slice(0, upTo(4))) + '.</p>', '<p>Four orders: at ' + secList(TIMES.slice(0, upTo(4))) + '.</p>')
      },
      {
        type: 'number',
        body: L(T`<p>Wir führen einen Zähler mit: \(N(t)\) ist die Anzahl der Ankünfte bis zur Zeit \(t\). Eben hast du \(N(4) = 4\) bestimmt.</p><p>Wie groß ist \(N(7)\)?</p>`,
          T`<p>Let’s keep a running count: \(N(t)\) is the number of arrivals up to time \(t\). You have just found \(N(4) = 4\).</p><p>What is \(N(7)\)?</p>`),
        widget: (el) => arrivalAxis(el, TIMES, 10, { window: [0, 7] }),
        answer: upTo(7),
        tol: INT,
        percentHint: false,
        hint: L('Zähle alle Striche vom Start bis zur 7.', 'Count all ticks from the start up to 7.'),
        mistakes: [{ value: upTo(7) - upTo(4), message: L(T`Das sind nur die Ankünfte zwischen 4 und 7. \(N(7)\) zählt alle seit dem Start.`, T`Those are only the arrivals between 4 and 7. \(N(7)\) counts all of them since the start.`) }],
        explain: L(T`<p>\(N(7) = ${upTo(7)}\). \(N(t)\) zählt immer vom Start bis zur Zeit \(t\).</p>`, T`<p>\(N(7) = ${upTo(7)}\). \(N(t)\) always counts from the start up to time \(t\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Trägst du \(N(t)\) für jede Zeit \(t\) auf, entsteht eine Treppe. Welche Aussage über sie stimmt?</p>`,
          T`<p>Plot \(N(t)\) for every time \(t\) and you get a staircase. Which statement about it is true?</p>`),
        widget: (el) => {
          arrivalAxis(el, TIMES, 10, { height: 80 });
          stairs(el, TIMES, 10, { height: 170 });
        },
        options: [
          { value: 'jump', label: L('Bei jeder Ankunft springt sie um 1 nach oben, sonst bleibt sie flach.', 'At every arrival it jumps up by 1; otherwise it stays flat.') },
          { value: 'down', label: L('Sie fällt wieder, sobald eine Order ausgeführt ist.', 'It drops again as soon as an order has been executed.'), why: L(T`\(N(t)\) zählt Ankünfte und vergisst keine. Was steigt und fällt, ist zum Beispiel dein Inventar – nicht der Zähler.`, T`\(N(t)\) counts arrivals and forgets none. What goes up and down is, for example, your inventory – not the counter.`) },
          { value: 'slope', label: L('Zwischen zwei Ankünften steigt sie langsam an.', 'Between two arrivals it rises slowly.'), why: L('Zwischen zwei Ankünften kommt nichts dazu – die Treppe bleibt flach.', 'Nothing is added between two arrivals – the staircase stays flat.') }
        ],
        answer: 'jump',
        explain: L(T`<p>Ein solcher Zähler heißt <strong>Zählprozess</strong>: Er startet bei \(N(0) = 0\), nimmt nur ganze Zahlen an und wächst in Sprüngen der Höhe 1.</p>`,
          T`<p>Such a counter is called a <strong>counting process</strong>: it starts at \(N(0) = 0\), takes only whole numbers and grows in jumps of height 1.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Wie viele Orders kamen <strong>zwischen Sekunde 3 und Sekunde 7</strong> an?</p>', '<p>How many orders arrived <strong>between second 3 and second 7</strong>?</p>'),
        widget: (el) => arrivalAxis(el, TIMES, 10, { window: [3, 7] }),
        answer: upTo(7) - upTo(3),
        tol: INT,
        percentHint: false,
        mistakes: [{ value: upTo(7), message: L(T`Das ist \(N(7)\) – darin stecken auch die Orders vor Sekunde 3.`, T`That is \(N(7)\) – it also contains the orders before second 3.`) }],
        scaffold: {
          body: L('<p>Wie viele der Orders bis Sekunde 7 kamen schon <em>vor</em> Sekunde 3?</p>', '<p>How many of the orders up to second 7 had already arrived <em>before</em> second 3?</p>'),
          options: [{ value: 1, label: '1' }, { value: 2, label: '2' }, { value: 3, label: '3' }],
          answer: upTo(3),
          explain: L('Zwei: bei ' + secList(TIMES.slice(0, upTo(3))) + '.', 'Two: at ' + secList(TIMES.slice(0, upTo(3))) + '.')
        },
        explain: L(T`<p>Vier Orders. Mit dem Zähler: \(N(7) - N(3) = ${upTo(7)} - ${upTo(3)} = ${upTo(7) - upTo(3)}\). Die Differenz zweier Zählerstände ist die Anzahl im Fenster dazwischen.</p>`,
          T`<p>Four orders. With the counter: \(N(7) - N(3) = ${upTo(7)} - ${upTo(3)} = ${upTo(7) - upTo(3)}\). The difference of two counter readings is the number in the window between them.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>So eine Differenz heißt <strong>Zuwachs</strong> des Zählprozesses. Was bedeutet \(N(5) - N(2)\)?</p>`,
          T`<p>Such a difference is called an <strong>increment</strong> of the counting process. What does \(N(5) - N(2)\) mean?</p>`),
        options: [
          { value: 'window', label: L('Die Anzahl der Ankünfte zwischen Zeit 2 und Zeit 5', 'The number of arrivals between time 2 and time 5') },
          { value: 'first3', label: L('Die Anzahl der Ankünfte in den ersten 3 Sekunden', 'The number of arrivals in the first 3 seconds'), why: L('Dieses Fenster ist zwar auch 3 Sekunden lang, liegt aber woanders: von 0 bis 3 statt von 2 bis 5.', 'That window is also 3 seconds long, but it sits elsewhere: from 0 to 3 instead of from 2 to 5.') },
          { value: 'time', label: L('Die Zeit zwischen der 2. und der 5. Ankunft', 'The time between the 2nd and the 5th arrival'), why: L('N zählt Ankünfte: In die Klammer kommt eine Zeit, heraus kommt eine Anzahl.', 'N counts arrivals: a time goes into the brackets and a number comes out.') }
        ],
        answer: 'window',
        explain: L(T`<p>Allgemein zählt der Zuwachs \(N(t) - N(s)\) die Ankünfte im Fenster von \(s\) bis \(t\).</p>`,
          T`<p>In general, the increment \(N(t) - N(s)\) counts the arrivals in the window from \(s\) to \(t\).</p>`)
      },
      {
        type: 'number',
        body: L('<p>Dein Handelssystem zählt alle Fills deiner Quotes seit Handelsbeginn. Um 10:00 Uhr zeigt der Zähler 37, um 10:05 Uhr zeigt er 52.</p><p>Wie viele Fills gab es in diesen fünf Minuten?</p>',
          '<p>Your trading system counts all fills of your quotes since the open. At 10:00 the counter shows 37; at 10:05 it shows 52.</p><p>How many fills were there in these five minutes?</p>'),
        answer: 52 - 37,
        tol: INT,
        percentHint: false,
        mistakes: [
          { value: 52, message: L('52 ist der Zählerstand – er enthält auch alle Fills vor 10:00 Uhr.', '52 is the counter reading – it also contains all fills before 10:00.') },
          { value: 89, message: L('Zählerstände werden nicht addiert: Die 52 enthält die 37 schon.', 'Counter readings are not added: the 52 already contains the 37.') }
        ],
        scaffold: {
          body: L('<p>Welche Fills stecken im Zählerstand 52?</p>', '<p>Which fills are contained in the reading 52?</p>'),
          options: [
            { value: 'all', label: L('alle seit Handelsbeginn', 'all since the open') },
            { value: 'after', label: L('nur die nach 10:00 Uhr', 'only those after 10:00'), why: L('Der Zähler wurde um 10:00 Uhr nicht zurückgesetzt.', 'The counter was not reset at 10:00.') },
            { value: 'before', label: L('nur die vor 10:00 Uhr', 'only those before 10:00'), why: L('Um 10:05 Uhr sind auch die neuen Fills mitgezählt.', 'At 10:05 the new fills are counted as well.') }
          ],
          answer: 'all',
          explain: L('Genau – also auch die 37 von vorher.', 'Exactly – so the 37 from before as well.')
        },
        explain: L(T`<p>\(52 - 37 = 15\) – ein Zuwachs des Zählprozesses deiner Fills.</p>`, T`<p>\(52 - 37 = 15\) – an increment of the counting process of your fills.</p>`)
      },
      {
        type: 'sim',
        body: L('<p>Jetzt echter Zufall: Der Computer erzeugt Ankünfte, die völlig unabhängig voneinander kommen – im Mittel eine pro Sekunde. Erzeuge mindestens dreimal neue 20 Sekunden und achte auf die Abstände.</p>',
          '<p>Now for genuine chance: the computer generates arrivals that are completely independent of each other – one per second on average. Generate new 20 seconds at least three times and watch the gaps.</p>'),
        widget: randomStairs,
        explain: L('<p>Schau auf die Zeile unter den Bildern: kürzester und längster Abstand.</p>', '<p>Look at the line below the pictures: shortest and longest gap.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L('Simulation: Ankünfte, die völlig unabhängig voneinander kommen, im Mittel eine pro Sekunde, jeweils 20 Sekunden lang.',
          'Simulation: arrivals that come completely independently of each other, one per second on average, 20 seconds at a time.'),
        body: L('<p>Wie lagen die Ankünfte in deinen Simulationen?</p>', '<p>How were the arrivals spread in your simulations?</p>'),
        options: [
          { value: 'clumps', label: L('Mit Häufungen und langen Lücken', 'With clusters and long gaps') },
          { value: 'even', label: L('Fast gleichmäßig, etwa eine pro Sekunde', 'Almost evenly, about one per second'), why: L('Schau auf die Abstände: Der kürzeste lag meist weit unter einer Sekunde, der längste bei mehreren Sekunden.', 'Look at the gaps: the shortest was usually far below one second, the longest several seconds.') },
          { value: 'twenty', label: L('Jedes Mal genau 20 Ankünfte', 'Exactly 20 arrivals every time'), why: L('Im Mittel sind es 20, aber die Anzahl schwankt von Lauf zu Lauf.', 'On average there are 20, but the number varies from run to run.') }
        ],
        answer: 'clumps',
        explain: L('<p>Unabhängige Ankünfte häufen sich ganz von selbst – niemand sorgt für Abstand. Zeile B vom Anfang ist typisch für Zufall, die gleichmäßige Zeile A dagegen verdächtig ordentlich.</p><p>Auch die Anzahl selbst ist zufällig. Wie sie verteilt ist, klärt die nächste Lektion.</p>',
          '<p>Independent arrivals cluster all by themselves – nobody keeps them apart. Row B from the start is typical of chance, whereas the even row A is suspiciously tidy.</p><p>The number itself is random too. How it is distributed is the subject of the next lesson.</p>')
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Ein Zählprozess \(N(t)\) zählt Anrufe bei einer Hotline, \(t\) in Minuten. Bekannt ist: \(N(3) = 4\), \(N(8) = 11\) und \(N(10) = 13\).</p><p>Wie viele Anrufe kamen zwischen Minute 3 und Minute 10?</p>`,
          T`<p>A counting process \(N(t)\) counts calls to a hotline, \(t\) in minutes. You know: \(N(3) = 4\), \(N(8) = 11\) and \(N(10) = 13\).</p><p>How many calls came in between minute 3 and minute 10?</p>`),
        answer: 13 - 4,
        tol: INT,
        percentHint: false,
        mistakes: [
          { value: 13, message: L(T`\(N(10)\) zählt auch die Anrufe vor Minute 3.`, T`\(N(10)\) also counts the calls before minute 3.`) },
          { value: 7, message: L(T`Das ist \(N(8) - N(3)\) – das Fenster reicht aber bis Minute 10.`, T`That is \(N(8) - N(3)\) – but the window reaches up to minute 10.`) },
          { value: 2, message: L(T`Das ist nur \(N(10) - N(8)\).`, T`That is only \(N(10) - N(8)\).`) }
        ],
        explain: L(T`<p>\(N(10) - N(3) = 13 - 4 = 9\). Den Stand \(N(8)\) brauchst du dafür gar nicht.</p>`, T`<p>\(N(10) - N(3) = 13 - 4 = 9\). You don’t even need the reading \(N(8)\).</p>`)
      },
      {
        type: 'choice',
        noHelp: true,
        body: L(T`<p>Für einen Zählprozess gilt \(N(2) = 5\). Welcher Wert ist für \(N(3)\) <strong>unmöglich</strong>?</p>`,
          T`<p>A counting process has \(N(2) = 5\). Which value is <strong>impossible</strong> for \(N(3)\)?</p>`),
        options: [
          { value: 4, label: '4' },
          { value: 5, label: '5', why: L('Möglich: Zwischen Zeit 2 und 3 kam einfach nichts an.', 'Possible: nothing at all arrived between time 2 and 3.') },
          { value: 9, label: '9', why: L('Möglich: Zwischen Zeit 2 und 3 kamen vier Ankünfte.', 'Possible: four arrivals came between time 2 and 3.') }
        ],
        answer: 4,
        layout: 'grid',
        explain: L(T`<p>Ein Zählprozess fällt nie: \(N(3) - N(2)\) ist eine Anzahl und damit mindestens 0, also \(N(3) \ge N(2) = 5\).</p>`,
          T`<p>A counting process never falls: \(N(3) - N(2)\) is a count and hence at least 0, so \(N(3) \ge N(2) = 5\).</p>`)
      }
    ]
  });

  // ---------- Lesson 2: Arrivals in a window ----------

  const P3OF3 = pois(3, 3);
  const P1OF15 = pois(1, 1.5);
  const P2OF2 = pois(2, 2);

  SL.registerCardLesson({
    id: 'sp1-fenster',
    area: AREA,
    level: 1,
    order: 2,
    title: L('Ankünfte in einem Fenster', 'Arrivals in a window'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L('<p>Marktorders treffen deine Quote im Mittel <strong>3-mal pro Minute</strong>, zufällig und unabhängig voneinander.</p><p>In wie vielen Minuten kommen dann <strong>genau 3</strong> Orders?</p>',
          '<p>Market orders hit your quote <strong>3 times per minute</strong> on average, randomly and independently of each other.</p><p>In how many minutes do <strong>exactly 3</strong> orders arrive?</p>'),
        options: [
          { value: 'most', label: L('In fast allen Minuten', 'In almost every minute'), why: L('3 ist nur der Durchschnitt – in der letzten Lektion hast du gesehen, wie stark zufällige Ankünfte schwanken.', '3 is only the average – in the last lesson you saw how much random arrivals fluctuate.') },
          { value: 'half', label: L('In etwa jeder zweiten Minute', 'In about every second minute'), why: L('Ein häufiger Tipp. Am Ende der Lektion rechnest du es genau aus.', 'A common guess. By the end of the lesson you’ll work it out exactly.') },
          { value: 'fifth', label: L('In etwa jeder fünften Minute', 'In about one minute in five'), why: L('Ein mutiger Tipp – im Lauf der Lektion prüfst du ihn.', 'A bold guess – you’ll check it during this lesson.') }
        ],
        explain: L('<p>Um das zu beantworten, brauchst du die Verteilung der Anzahl in einem Zeitfenster. Schritt für Schritt.</p>',
          '<p>To answer this, you need the distribution of the count in a time window. Step by step.</p>')
      },
      {
        type: 'number',
        body: L('<p>Bleiben wir bei im Mittel 3 Orders pro Minute. Wie viele Orders erwartest du im Mittel in <strong>2 Minuten</strong>?</p>',
          '<p>Let’s stay with 3 orders per minute on average. How many orders do you expect on average in <strong>2 minutes</strong>?</p>'),
        answer: 6,
        tol: INT,
        percentHint: false,
        mistakes: [
          { value: 1.5, message: L('Ein längeres Fenster enthält mehr Orders: multiplizieren statt teilen.', 'A longer window contains more orders: multiply instead of dividing.') },
          { value: 5, message: L('3 + 2 addiert Rate und Zeit. Die 3 gilt pro Minute – also mal 2.', '3 + 2 adds rate and time. The 3 holds per minute – so times 2.') }
        ],
        explain: L(T`<p>\(3 \cdot 2 = 6\). Die mittlere Anzahl pro Zeiteinheit heißt <strong>Rate</strong> \(\lambda\) (lambda). In einem Fenster der Länge \(t\) erwartest du \(\lambda t\) Ankünfte.</p>`,
          T`<p>\(3 \cdot 2 = 6\). The average number per unit of time is called the <strong>rate</strong> \(\lambda\) (lambda). In a window of length \(t\) you expect \(\lambda t\) arrivals.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>\(\lambda = 3\) pro Minute. Wie viele Orders erwartest du in <strong>20 Sekunden</strong>?</p>`,
          T`<p>\(\lambda = 3\) per minute. How many orders do you expect in <strong>20 seconds</strong>?</p>`),
        answer: 1,
        tol: INT,
        percentHint: false,
        mistakes: [
          { value: 60, message: L('λ gilt pro Minute, die Zeit ist in Sekunden angegeben: erst umrechnen.', 'λ is per minute but the time is given in seconds: convert first.') },
          { value: 0.15, message: L('3 : 20 teilt durch die Sekunden. Rechne die 20 Sekunden in Minuten um und multipliziere.', '3 ÷ 20 divides by the seconds. Convert the 20 seconds into minutes and multiply.') }
        ],
        scaffold: {
          body: L('<p>Wie viele Minuten sind 20 Sekunden?</p>', '<p>How many minutes are 20 seconds?</p>'),
          options: [{ value: 'third', label: T`\(\tfrac13\)` }, { value: 'twenty', label: '20' }, { value: 'twentieth', label: T`\(\tfrac{1}{20}\)` }],
          answer: 'third',
          explain: L('Genau: 20 von 60 Sekunden.', 'Exactly: 20 of 60 seconds.')
        },
        explain: L(T`<p>\(t = \tfrac{20}{60} = \tfrac13\) Minute, also \(\lambda t = 3 \cdot \tfrac13 = 1\). Rate und Zeit brauchen dieselbe Zeiteinheit. Genauso gut: \(\lambda = 0{,}05\) pro Sekunde, mal 20 Sekunden.</p>`,
          T`<p>\(t = \tfrac{20}{60} = \tfrac13\) minute, so \(\lambda t = 3 \cdot \tfrac13 = 1\). Rate and time need the same unit of time. Equally good: \(\lambda = 0.05\) per second, times 20 seconds.</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Jetzt zählen wir zufällige Ankünfte mit \(\lambda = 3\) pro Minute in vielen einminütigen Fenstern. Die Balken zeigen, wie oft ein Fenster \(k\) Orders enthielt. Simuliere mindestens 300 Fenster.</p>`,
          T`<p>Now we count random arrivals with \(\lambda = 3\) per minute in many one-minute windows. The bars show how often a window contained \(k\) orders. Simulate at least 300 windows.</p>`),
        widget: windowSim,
        explain: L('<p>Die Anzahl schwankt deutlich: Leere Fenster kommen vor, ebenso Fenster mit 6 oder mehr Orders.</p>',
          '<p>The count varies a lot: empty windows happen, and so do windows with 6 or more orders.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`Simulation: zufällige Ankünfte mit \(\lambda = 3\) pro Minute, gezählt in vielen einminütigen Fenstern; die Balken zeigen, wie oft ein Fenster \(k\) Orders enthielt.`,
          T`Simulation: random arrivals at \(\lambda = 3\) per minute, counted in many one-minute windows; the bars show how often a window contained \(k\) orders.`),
        body: L('<p>Die orangen Punkte zeigten die Poisson-Verteilung mit Parameter 3 (aus Level 5 im Bereich Wahrscheinlichkeit). Wie passten sie zu deinen Balken?</p>',
          '<p>The orange dots showed the Poisson distribution with parameter 3 (from level 5 of the Probability area). How did they match your bars?</p>'),
        options: [
          { value: 'fit', label: L('Sie lagen fast genau auf den Balken', 'They sat almost exactly on the bars') },
          { value: 'wider', label: L('Die Balken waren viel breiter gestreut', 'The bars were spread much more widely'), why: L('Schau noch einmal hin: Bei 300 Fenstern weichen Balken und Punkte nur um wenige Prozentpunkte ab.', 'Look again: with 300 windows, bars and dots differ by only a few percentage points.') },
          { value: 'peak', label: L('Die Punkte lagen alle bei k = 3', 'The dots were all at k = 3'), why: L('Die Punkte bilden eine ganze Verteilung über k = 0, 1, 2, …', 'The dots form a whole distribution over k = 0, 1, 2, …') }
        ],
        answer: 'fit',
        explain: L('<p>Die Anzahl der Ankünfte in einem Fenster ist Poisson-verteilt. Der Parameter ist hier 3 – die erwartete Anzahl im Fenster.</p>',
          '<p>The number of arrivals in a window is Poisson distributed. Here the parameter is 3 – the expected number in the window.</p>')
      },
      {
        type: 'choice',
        body: L(T`<p>Das gilt allgemein: Die Anzahl \(N(t)\) in einem Fenster der Länge \(t\) ist Poisson-verteilt. Welcher Parameter gehört dazu?</p>`,
          T`<p>This holds in general: the count \(N(t)\) in a window of length \(t\) is Poisson distributed. Which parameter goes with it?</p>`),
        options: [
          { value: 'lam', label: T`\(\lambda\)`, why: L('Das passt nur für ein Fenster der Länge 1. Ein längeres Fenster enthält im Mittel mehr Ankünfte.', 'That only fits a window of length 1. A longer window contains more arrivals on average.') },
          { value: 't', label: T`\(t\)`, why: L('Die Länge allein reicht nicht – bei höherer Rate kommen im selben Fenster mehr Ankünfte.', 'Length alone isn’t enough – at a higher rate, more arrivals come in the same window.') },
          { value: 'lt', label: T`\(\lambda t\)` },
          { value: 'ratio', label: T`\(\lambda / t\)`, why: L('Dann enthielte ein längeres Fenster weniger Ankünfte – das passt nicht.', 'Then a longer window would contain fewer arrivals – that doesn’t fit.') }
        ],
        answer: 'lt',
        layout: 'grid',
        explain: L(T`<p>Der Parameter ist die erwartete Anzahl \(\lambda t\):</p>\[P(N(t) = k) = e^{-\lambda t}\,\frac{(\lambda t)^k}{k!}, \qquad k = 0, 1, 2, \dots\]<p>Kurz: \(N(t) \sim \text{Poisson}(\lambda t)\). In Level 5 ging es immer um eine Minute, darum hieß der Parameter dort einfach \(\lambda\).</p>`,
          T`<p>The parameter is the expected number \(\lambda t\):</p>\[P(N(t) = k) = e^{-\lambda t}\,\frac{(\lambda t)^k}{k!}, \qquad k = 0, 1, 2, \dots\]<p>In short: \(N(t) \sim \text{Poisson}(\lambda t)\). Level 5 always looked at one minute, which is why the parameter there was simply \(\lambda\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Zurück zur Frage vom Anfang: \(\lambda = 3\) pro Minute. Wie wahrscheinlich kommen in einer Minute <strong>genau 3</strong> Orders?</p>`,
          T`<p>Back to the question from the start: \(\lambda = 3\) per minute. How likely is it that <strong>exactly 3</strong> orders arrive in one minute?</p>`),
        answer: P3OF3,
        answerText: T`\(e^{-3} \cdot \tfrac{3^3}{3!} \approx ${tex(P3OF3, 3)}\)`,
        hint: L(T`Setze \(\lambda t = 3\) und \(k = 3\) in die Formel ein. Im Antwortfeld darfst du <code>exp(-3)</code> schreiben.`,
          T`Put \(\lambda t = 3\) and \(k = 3\) into the formula. In the answer box you may type <code>exp(-3)</code>.`),
        mistakes: [
          { value: 27 * exp(-3), message: L(T`Das ist größer als 1 – im Nenner fehlt \(3! = 6\).`, T`That is greater than 1 – the \(3! = 6\) in the denominator is missing.`) },
          { value: 9 * exp(-3), message: L(T`\(3! = 3 \cdot 2 \cdot 1 = 6\), nicht 3.`, T`\(3! = 3 \cdot 2 \cdot 1 = 6\), not 3.`) }
        ],
        scaffold: {
          body: L(T`<p>Wie groß ist \(\tfrac{3^3}{3!}\)?</p>`, T`<p>What is \(\tfrac{3^3}{3!}\)?</p>`),
          options: [{ value: 4.5, label: T`\(${tex(4.5)}\)` }, { value: 9, label: '9' }, { value: 27, label: '27' }],
          answer: 4.5,
          explain: L(T`\(\tfrac{27}{6} = 4{,}5\).`, T`\(\tfrac{27}{6} = 4.5\).`)
        },
        explain: L(T`<p>\(e^{-3} \cdot \tfrac{27}{6} \approx ${tex(exp(-3), 4)} \cdot 4{,}5 \approx ${tex(P3OF3, 3)}\). Genau 3 Orders kommen also nur in gut jeder fünften Minute – obwohl 3 (zusammen mit 2) die wahrscheinlichste Anzahl ist.</p>`,
          T`<p>\(e^{-3} \cdot \tfrac{27}{6} \approx ${tex(exp(-3), 4)} \cdot 4.5 \approx ${tex(P3OF3, 3)}\). So exactly 3 orders arrive in only a little over one minute in five – even though 3 (together with 2) is the most likely count.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Weiter mit \(\lambda = 3\) pro Minute. Wie wahrscheinlich kommt in <strong>30 Sekunden genau eine</strong> Order?</p>`,
          T`<p>Still \(\lambda = 3\) per minute. How likely is it that <strong>exactly one</strong> order arrives in <strong>30 seconds</strong>?</p>`),
        answer: P1OF15,
        answerText: T`\(${tex(1.5)}\,e^{-${tex(1.5)}} \approx ${tex(P1OF15, 3)}\)`,
        mistakes: [
          { value: pois(1, 3), message: L(T`Das gilt für eine ganze Minute. Für 30 Sekunden ist \(\lambda t\) kleiner.`, T`That holds for a whole minute. For 30 seconds, \(\lambda t\) is smaller.`) }
        ],
        scaffold: {
          body: L(T`<p>Welchen Parameter \(\lambda t\) hat die Anzahl in 30 Sekunden?</p>`, T`<p>Which parameter \(\lambda t\) does the count in 30 seconds have?</p>`),
          options: [{ value: 1.5, label: T`\(${tex(1.5)}\)` }, { value: 3, label: '3' }, { value: 90, label: '90' }],
          answer: 1.5,
          explain: L(T`\(3 \cdot \tfrac12 = 1{,}5\).`, T`\(3 \cdot \tfrac12 = 1.5\).`)
        },
        explain: L(T`<p>\(\lambda t = 3 \cdot \tfrac12 = 1{,}5\), also \(P(N = 1) = e^{-1{,}5} \cdot \tfrac{1{,}5^1}{1!} \approx ${tex(P1OF15, 3)}\).</p>`,
          T`<p>\(\lambda t = 3 \cdot \tfrac12 = 1.5\), so \(P(N = 1) = e^{-1.5} \cdot \tfrac{1.5^1}{1!} \approx ${tex(P1OF15, 3)}\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>An Quote A kommen Orders mit \(\lambda = 6\) pro Minute; du zählst 30 Sekunden lang. An Quote B kommen \(\lambda = 3\) pro Minute; du zählst eine Minute lang. Welche Anzahl schwankt stärker?</p>`,
          T`<p>Orders reach quote A at \(\lambda = 6\) per minute; you count for 30 seconds. Orders reach quote B at \(\lambda = 3\) per minute; you count for one minute. Which count fluctuates more?</p>`),
        options: [
          { value: 'A', label: L('Die von A – die Rate ist höher', 'A’s – the rate is higher'), why: L(T`Die Rate ist doppelt so hoch, das Fenster aber halb so lang: \(\lambda t = 6 \cdot \tfrac12 = 3\).`, T`The rate is twice as high, but the window is half as long: \(\lambda t = 6 \cdot \tfrac12 = 3\).`) },
          { value: 'B', label: L('Die von B – das Fenster ist länger', 'B’s – the window is longer'), why: L(T`Das längere Fenster wird durch die halbe Rate ausgeglichen: \(\lambda t = 3 \cdot 1 = 3\).`, T`The longer window is balanced by the halved rate: \(\lambda t = 3 \cdot 1 = 3\).`) },
          { value: 'same', label: L('Keine – beide sind gleich verteilt', 'Neither – both have the same distribution') }
        ],
        answer: 'same',
        explain: L(T`<p>Beide Anzahlen sind \(\text{Poisson}(3)\)-verteilt. Die Verteilung hängt nur vom Produkt \(\lambda t\) ab, nicht von \(\lambda\) und \(t\) einzeln.</p>`,
          T`<p>Both counts are \(\text{Poisson}(3)\) distributed. The distribution depends only on the product \(\lambda t\), not on \(\lambda\) and \(t\) separately.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Probiere es aus: Verändere die Fensterlänge \(t\). Was passiert mit der Verteilung von \(N(t)\), wenn \(t\) wächst?</p>`,
          T`<p>Try it out: change the window length \(t\). What happens to the distribution of \(N(t)\) as \(t\) grows?</p>`),
        widget: pmfExplorer,
        options: [
          { value: 'wider', label: L('Sie wandert nach rechts und wird breiter und flacher', 'It moves to the right and becomes wider and flatter') },
          { value: 'shift', label: L('Sie wandert nach rechts, bleibt aber gleich breit', 'It moves to the right but stays just as wide'), why: L(T`Vergleiche \(t = 1\) und \(t = 3\): Bei längeren Fenstern verteilen sich die Balken auf viel mehr Werte.`, T`Compare \(t = 1\) with \(t = 3\): for longer windows the bars spread over many more values.`) },
          { value: 'narrow', label: L('Sie wird schmaler und höher', 'It becomes narrower and taller'), why: L('Umgekehrt: Kurze Fenster haben fast alles bei 0 und 1, lange Fenster verteilen sich breiter.', 'The other way round: short windows have almost everything at 0 and 1, long windows spread out more.') }
        ],
        answer: 'wider',
        explain: L(T`<p>Mittelwert und Varianz von \(\text{Poisson}(\lambda t)\) sind beide \(\lambda t\). Mit wachsendem \(t\) rückt die Verteilung also nach rechts, und ihre Standardabweichung \(\sqrt{\lambda t}\) wächst mit.</p>`,
          T`<p>The mean and the variance of \(\text{Poisson}(\lambda t)\) are both \(\lambda t\). As \(t\) grows, the distribution therefore moves to the right, and its standard deviation \(\sqrt{\lambda t}\) grows too.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Fills an deiner Bid-Quote kommen mit \(\lambda = 0{,}5\) pro Sekunde. Wie wahrscheinlich sind es in 4 Sekunden <strong>genau 2</strong> Fills?</p>`,
          T`<p>Fills at your bid quote arrive at \(\lambda = 0.5\) per second. How likely are <strong>exactly 2</strong> fills in 4 seconds?</p>`),
        answer: P2OF2,
        answerText: T`\(2e^{-2} \approx ${tex(P2OF2, 3)}\)`,
        mistakes: [
          { value: pois(2, 0.5), message: L(T`Der Parameter ist \(\lambda t = 2\), nicht \(\lambda\).`, T`The parameter is \(\lambda t = 2\), not \(\lambda\).`) },
          { value: 4 * exp(-2), message: L(T`Im Nenner fehlt \(2! = 2\).`, T`The \(2! = 2\) in the denominator is missing.`) }
        ],
        explain: L(T`<p>\(\lambda t = 0{,}5 \cdot 4 = 2\), also \(P(N = 2) = e^{-2} \cdot \tfrac{2^2}{2!} = 2e^{-2} \approx ${tex(P2OF2, 3)}\).</p>`,
          T`<p>\(\lambda t = 0.5 \cdot 4 = 2\), so \(P(N = 2) = e^{-2} \cdot \tfrac{2^2}{2!} = 2e^{-2} \approx ${tex(P2OF2, 3)}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Bei einer Hotline gehen im Mittel 12 Anrufe pro Stunde ein. Wie viele Anrufe erwartest du in <strong>25 Minuten</strong>?</p>',
          '<p>A hotline receives 12 calls per hour on average. How many calls do you expect in <strong>25 minutes</strong>?</p>'),
        answer: 5,
        tol: INT,
        percentHint: false,
        mistakes: [
          { value: 300, message: L('Erst die Einheiten angleichen: 25 Minuten sind 25/60 Stunden.', 'Match the units first: 25 minutes are 25/60 hours.') },
          { value: 0.48, message: L('12 : 25 passt nicht – rechne Rate mal Zeit in derselben Einheit.', '12 ÷ 25 doesn’t fit – work out rate times time in the same unit.') }
        ],
        explain: L(T`<p>\(\lambda = 12\) pro Stunde \(= 0{,}2\) pro Minute, also \(\lambda t = 0{,}2 \cdot 25 = 5\).</p>`,
          T`<p>\(\lambda = 12\) per hour \(= 0.2\) per minute, so \(\lambda t = 0.2 \cdot 25 = 5\).</p>`)
      }
    ]
  });

  // ---------- Lesson 3: At least one arrival ----------

  const E3 = exp(-3);
  const AT_MOST_1 = cdf(1, 3);
  const AT_MOST_2 = cdf(2, 3);
  const FILL_MU = 0.4 * 2;
  const HALF_SEC = (60 * Math.LN2) / 3;

  SL.registerCardLesson({
    id: 'sp1-mindestens',
    area: AREA,
    level: 1,
    order: 3,
    title: L('Mindestens eine Ankunft', 'At least one arrival'),
    minutes: 10,
    cards: [
      {
        type: 'estimate',
        body: L('<p>Marktorders treffen deine Quote im Mittel 3-mal pro Minute. Wie wahrscheinlich ist eine Minute <strong>ganz ohne</strong> Order? Schätze.</p>',
          '<p>Market orders hit your quote 3 times per minute on average. How likely is a minute <strong>without any</strong> order? Estimate.</p>'),
        slider: { label: L('Deine Schätzung', 'Your estimate'), min: 0, max: 50, step: 1, value: 20, format: (v) => v + L(' %', '%') },
        feedback(v) {
          return L('Deine Schätzung: <strong>' + v + ' %</strong>. Merk sie dir – zwei Karten weiter rechnest du den genauen Wert aus.',
            'Your estimate: <strong>' + v + '%</strong>. Remember it – two cards from now you’ll work out the exact value.');
        }
      },
      {
        type: 'choice',
        body: L('<p>Oft interessiert dich das Gegenteil von „keine Order“: „<strong>mindestens eine</strong> Order“. Was ist das Gegenereignis von „mindestens eine Order in der Minute“?</p>',
          '<p>Often you care about the opposite of “no order”: “<strong>at least one</strong> order”. What is the complement of “at least one order in the minute”?</p>'),
        options: [
          { value: 'none', label: L('Keine Order', 'No order') },
          { value: 'one', label: L('Genau eine Order', 'Exactly one order'), why: L('Genau eine Order gehört selbst zu „mindestens eine“ – sie kann nicht im Gegenteil liegen.', 'Exactly one order itself belongs to “at least one” – it can’t be part of the opposite.') },
          { value: 'atmost', label: L('Höchstens eine Order', 'At most one order'), why: L('„Höchstens eine“ enthält den Fall „genau eine“, und der gehört auch zu „mindestens eine“.', '“At most one” includes the case “exactly one”, which also belongs to “at least one”.') }
        ],
        answer: 'none',
        explain: L(T`<p>Jede Minute hat entweder keine oder mindestens eine Order. Also gilt \(P(N \ge 1) = 1 - P(N = 0)\).</p>`,
          T`<p>Every minute has either no order or at least one. So \(P(N \ge 1) = 1 - P(N = 0)\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Setze \(k = 0\) in die Poisson-Formel ein: Wie wahrscheinlich ist bei \(\lambda = 3\) pro Minute eine Minute <strong>ohne</strong> Order?</p>`,
          T`<p>Put \(k = 0\) into the Poisson formula: with \(\lambda = 3\) per minute, how likely is a minute <strong>without</strong> an order?</p>`),
        answer: E3,
        answerText: T`\(e^{-3} \approx ${tex(E3, 4)}\)`,
        hint: L(T`\(P(N = 0) = e^{-\lambda t}\,\frac{(\lambda t)^0}{0!}\), und \(0! = 1\).`, T`\(P(N = 0) = e^{-\lambda t}\,\frac{(\lambda t)^0}{0!}\), and \(0! = 1\).`),
        mistakes: [
          { value: 3 * E3, message: L(T`Das ist \(P(N = 1)\). Für \(k = 0\) ist \((\lambda t)^0 = 1\).`, T`That is \(P(N = 1)\). For \(k = 0\), \((\lambda t)^0 = 1\).`) },
          { value: 0, message: L('Unwahrscheinlich heißt nicht unmöglich: Auch bei 3 Orders pro Minute bleibt manche Minute leer.', 'Unlikely does not mean impossible: even at 3 orders per minute, some minutes stay empty.') }
        ],
        scaffold: {
          body: L(T`<p>Wie groß ist \(\tfrac{3^0}{0!}\)?</p>`, T`<p>What is \(\tfrac{3^0}{0!}\)?</p>`),
          options: [{ value: 1, label: '1' }, { value: 0, label: '0' }, { value: 3, label: '3' }],
          answer: 1,
          explain: L(T`Jede Zahl hoch 0 ist 1, und \(0! = 1\).`, T`Any number to the power 0 is 1, and \(0! = 1\).`)
        },
        explain: L(T`<p>\(P(N = 0) = e^{-3} \approx ${tex(E3, 4)}\) – etwa jede 20. Minute bleibt leer. Vergleiche mit deiner Schätzung.</p><p>Allgemein ist \(P(N(t) = 0) = e^{-\lambda t}\): die Zerfallskurve aus Werkzeuge 1.</p>`,
          T`<p>\(P(N = 0) = e^{-3} \approx ${tex(E3, 4)}\) – about one minute in 20 stays empty. Compare with your estimate.</p><p>In general \(P(N(t) = 0) = e^{-\lambda t}\): the decay curve from Toolkit level 1.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Wie wahrscheinlich kommt bei \(\lambda = 3\) pro Minute in einer Minute <strong>mindestens eine</strong> Order?</p>`,
          T`<p>With \(\lambda = 3\) per minute, how likely is <strong>at least one</strong> order in a minute?</p>`),
        answer: 1 - E3,
        answerText: T`\(1 - e^{-3} \approx ${tex(1 - E3, 3)}\)`,
        mistakes: [{ value: E3, message: L('Das ist P(keine Order) – gefragt ist das Gegenereignis.', 'That is P(no order) – the question asks for the complement.') }],
        explain: L(T`<p>\(1 - e^{-3} \approx ${tex(1 - E3, 3)}\). Allgemein:</p>\[P(N(t) \ge 1) = 1 - e^{-\lambda t}.\]`,
          T`<p>\(1 - e^{-3} \approx ${tex(1 - E3, 3)}\). In general:</p>\[P(N(t) \ge 1) = 1 - e^{-\lambda t}.\]`)
      },
      {
        type: 'choice',
        body: L(T`<p>Ab welcher Fensterlänge ist „mindestens eine Order“ wahrscheinlicher als „keine“? (\(\lambda = 3\) pro Minute – verschiebe den Regler.)</p>`,
          T`<p>From which window length on is “at least one order” more likely than “none”? (\(\lambda = 3\) per minute – move the slider.)</p>`),
        widget: atLeastOneCurve,
        options: [
          { value: 5, label: L('etwa 5 Sekunden', 'about 5 seconds'), why: L('Bei 5 Sekunden sind es erst ' + pct(1 - exp(-0.25), 0) + '.', 'At 5 seconds it is only ' + pct(1 - exp(-0.25), 0) + '.') },
          { value: 14, label: L('etwa 14 Sekunden', 'about 14 seconds') },
          { value: 30, label: L('etwa 30 Sekunden', 'about 30 seconds'), why: L('Bei 30 Sekunden sind es schon ' + pct(1 - exp(-1.5), 0) + ' – die Grenze liegt früher.', 'At 30 seconds it is already ' + pct(1 - exp(-1.5), 0) + ' – the threshold comes earlier.') },
          { value: 60, label: L('etwa 60 Sekunden', 'about 60 seconds'), why: L('Bei 60 Sekunden sind es ' + pct(1 - E3, 0) + ' – die 50 % sind längst überschritten.', 'At 60 seconds it is ' + pct(1 - E3, 0) + ' – 50% was passed long before.') }
        ],
        answer: 14,
        layout: 'grid',
        explain: L(T`<p>Die Kurve kreuzt 50 % bei \(e^{-\lambda t} = \tfrac12\), also bei \(t = \tfrac{\ln 2}{\lambda} = \tfrac{${tex(Math.LN2, 3)}}{3} \approx ${tex(Math.LN2 / 3, 3)}\) Minuten \(\approx ${tex(HALF_SEC, 1)}\) Sekunden – die Halbwertszeit aus Werkzeuge 2.</p>`,
          T`<p>The curve crosses 50% where \(e^{-\lambda t} = \tfrac12\), that is at \(t = \tfrac{\ln 2}{\lambda} = \tfrac{${tex(Math.LN2, 3)}}{3} \approx ${tex(Math.LN2 / 3, 3)}\) minutes \(\approx ${tex(HALF_SEC, 1)}\) seconds – the half-life from Toolkit level 2.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Jetzt „<strong>höchstens eine</strong>“ Order in einer Minute, wieder bei \(\lambda = 3\). Wie wahrscheinlich ist das?</p>`,
          T`<p>Now “<strong>at most one</strong>” order in a minute, again with \(\lambda = 3\). How likely is that?</p>`),
        answer: AT_MOST_1,
        answerText: T`\(4e^{-3} \approx ${tex(AT_MOST_1, 3)}\)`,
        hint: L('„Höchstens eine“ heißt: 0 oder 1 Order. Addiere beide Wahrscheinlichkeiten.', '“At most one” means 0 or 1 order. Add both probabilities.'),
        mistakes: [
          { value: 3 * E3, message: L('Das ist nur P(N = 1). Auch 0 Orders sind „höchstens eine“.', 'That is only P(N = 1). Zero orders also count as “at most one”.') },
          { value: E3, message: L('Das ist nur P(N = 0). Auch genau eine Order gehört dazu.', 'That is only P(N = 0). Exactly one order belongs to it too.') },
          { value: 1 - AT_MOST_1, message: L('Das ist das Gegenereignis „mindestens zwei“.', 'That is the complement “at least two”.') }
        ],
        scaffold: {
          body: L('<p>Welche Anzahlen gehören zu „höchstens eine“?</p>', '<p>Which counts belong to “at most one”?</p>'),
          options: [
            { value: 'both', label: L('0 und 1', '0 and 1') },
            { value: 'one', label: L('nur 1', 'only 1'), why: L('Auch 0 ist höchstens 1.', '0 is at most 1 as well.') },
            { value: 'many', label: '1, 2, 3, …', why: L('Das wäre „mindestens eine“.', 'That would be “at least one”.') }
          ],
          answer: 'both',
          explain: L('Genau – höchstens eine heißt keine oder eine.', 'Exactly – at most one means none or one.')
        },
        explain: L(T`<p>\(P(N \le 1) = P(N = 0) + P(N = 1) = e^{-3}(1 + 3) = 4e^{-3} \approx ${tex(AT_MOST_1, 3)}\).</p>`,
          T`<p>\(P(N \le 1) = P(N = 0) + P(N = 1) = e^{-3}(1 + 3) = 4e^{-3} \approx ${tex(AT_MOST_1, 3)}\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Und „<strong>höchstens zwei</strong>“ Orders in einer Minute, bei \(\lambda = 3\)?</p>`, T`<p>And “<strong>at most two</strong>” orders in a minute, with \(\lambda = 3\)?</p>`),
        answer: AT_MOST_2,
        answerText: T`\(${tex(8.5)}\,e^{-3} \approx ${tex(AT_MOST_2, 3)}\)`,
        hint: L(T`\(P(N = 2) = e^{-3} \cdot \tfrac{3^2}{2!}\). Addiere das zu \(P(N \le 1) = 4e^{-3}\).`, T`\(P(N = 2) = e^{-3} \cdot \tfrac{3^2}{2!}\). Add this to \(P(N \le 1) = 4e^{-3}\).`),
        mistakes: [
          { value: AT_MOST_1, message: L('Der Summand für k = 2 fehlt.', 'The term for k = 2 is missing.') },
          { value: pois(2, 3), message: L('Das ist nur P(N = 2).', 'That is only P(N = 2).') }
        ],
        explain: L(T`<p>\(e^{-3}\left(1 + 3 + \tfrac{9}{2}\right) = 8{,}5\,e^{-3} \approx ${tex(AT_MOST_2, 3)}\).</p>`,
          T`<p>\(e^{-3}\left(1 + 3 + \tfrac{9}{2}\right) = 8.5\,e^{-3} \approx ${tex(AT_MOST_2, 3)}\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Wie wahrscheinlich sind es <strong>mindestens drei</strong> Orders in einer Minute (\(\lambda = 3\))?</p>`,
          T`<p>How likely are <strong>at least three</strong> orders in a minute (\(\lambda = 3\))?</p>`),
        answer: 1 - AT_MOST_2,
        answerText: T`\(1 - ${tex(8.5)}\,e^{-3} \approx ${tex(1 - AT_MOST_2, 3)}\)`,
        mistakes: [
          { value: AT_MOST_2, message: L('Das ist P(höchstens 2) – das Gegenereignis.', 'That is P(at most 2) – the complement.') },
          { value: 1 - cdf(3, 3), message: L('„Mindestens 3“ schließt die 3 ein. Das Gegenereignis ist „höchstens 2“, nicht „höchstens 3“.', '“At least 3” includes 3. The complement is “at most 2”, not “at most 3”.') }
        ],
        scaffold: {
          body: L('<p>Was ist das Gegenereignis von „mindestens drei“?</p>', '<p>What is the complement of “at least three”?</p>'),
          options: [
            { value: 'le2', label: L('höchstens zwei', 'at most two') },
            { value: 'le3', label: L('höchstens drei', 'at most three'), why: L('Dann läge die 3 in beiden Ereignissen.', 'Then 3 would lie in both events.') },
            { value: 'lt2', label: L('weniger als zwei', 'fewer than two'), why: L('Dann fehlte die 2 in beiden Ereignissen.', 'Then 2 would be missing from both events.') }
          ],
          answer: 'le2',
          explain: L('Genau: 0, 1 oder 2.', 'Exactly: 0, 1 or 2.')
        },
        explain: L(T`<p>\(1 - P(N \le 2) = 1 - 8{,}5\,e^{-3} \approx ${tex(1 - AT_MOST_2, 3)}\).</p>`, T`<p>\(1 - P(N \le 2) = 1 - 8.5\,e^{-3} \approx ${tex(1 - AT_MOST_2, 3)}\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Du aktualisierst deine Quote alle 2 Sekunden. Fills an deiner Bid-Quote kommen mit \(\lambda = 0{,}4\) pro Sekunde. Wie wahrscheinlich bekommst du zwischen zwei Updates <strong>mindestens einen</strong> Fill?</p>`,
          T`<p>You update your quote every 2 seconds. Fills at your bid quote arrive at \(\lambda = 0.4\) per second. How likely are you to get <strong>at least one</strong> fill between two updates?</p>`),
        answer: 1 - exp(-FILL_MU),
        answerText: T`\(1 - e^{-${tex(FILL_MU)}} \approx ${tex(1 - exp(-FILL_MU), 3)}\)`,
        mistakes: [
          { value: FILL_MU, message: L(T`\(\lambda t = ${tex(FILL_MU)}\) ist die erwartete Anzahl der Fills, keine Wahrscheinlichkeit.`, T`\(\lambda t = ${tex(FILL_MU)}\) is the expected number of fills, not a probability.`) },
          { value: exp(-FILL_MU), message: L('Das ist P(kein Fill).', 'That is P(no fill).') }
        ],
        explain: L(T`<p>\(\lambda t = 0{,}4 \cdot 2 = ${tex(FILL_MU)}\), also \(1 - e^{-${tex(FILL_MU)}} \approx ${tex(1 - exp(-FILL_MU), 3)}\). In gut der Hälfte der Intervalle hat sich dein Inventar schon verändert, bevor du die Quote anpasst.</p>`,
          T`<p>\(\lambda t = 0.4 \cdot 2 = ${tex(FILL_MU)}\), so \(1 - e^{-${tex(FILL_MU)}} \approx ${tex(1 - exp(-FILL_MU), 3)}\). In just over half of the intervals your inventory has already changed before you adjust the quote.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Für kurze Fenster ist \(1 - e^{-\lambda t} \approx \lambda t\). Bei \(\lambda = 3\) pro Minute: In welchem Fenster liefert die Näherung \(\lambda t\) sogar eine <strong>unmögliche</strong> Wahrscheinlichkeit?</p>`,
          T`<p>For short windows, \(1 - e^{-\lambda t} \approx \lambda t\). With \(\lambda = 3\) per minute: in which window does the approximation \(\lambda t\) even give an <strong>impossible</strong> probability?</p>`),
        options: [
          { value: '1s', label: L('1 Sekunde', '1 second'), why: L(T`Hier ist \(\lambda t = ${tex(0.05)}\) und \(1 - e^{-${tex(0.05)}} \approx ${tex(1 - exp(-0.05), 3)}\) – fast gleich.`, T`Here \(\lambda t = ${tex(0.05)}\) and \(1 - e^{-${tex(0.05)}} \approx ${tex(1 - exp(-0.05), 3)}\) – almost the same.`) },
          { value: '10s', label: L('10 Sekunden', '10 seconds'), why: L(T`Hier ist \(\lambda t = ${tex(0.5)}\), genau wäre \(${tex(1 - exp(-0.5), 3)}\) – ungenau, aber noch eine mögliche Wahrscheinlichkeit.`, T`Here \(\lambda t = ${tex(0.5)}\) and the exact value is \(${tex(1 - exp(-0.5), 3)}\) – inaccurate, but still a possible probability.`) },
          { value: '1min', label: L('1 Minute', '1 minute') }
        ],
        answer: '1min',
        explain: L(T`<p>Bei einer Minute wäre \(\lambda t = 3\) – mehr als 1. \(\lambda t\) ist die erwartete <em>Anzahl</em>. Nur in sehr kurzen Fenstern, in denen fast nie zwei Ankünfte vorkommen, ist sie ungefähr die Wahrscheinlichkeit für mindestens eine. Diese Idee nutzt die letzte Lektion dieses Levels.</p>`,
          T`<p>For one minute, \(\lambda t = 3\) – more than 1. \(\lambda t\) is the expected <em>number</em>. Only in very short windows, where two arrivals almost never occur, is it roughly the probability of at least one. The last lesson of this level builds on this idea.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Ein Server erhält im Mittel 6 Anfragen pro Minute (Poisson-Prozess). Wie wahrscheinlich kommt in <strong>20 Sekunden höchstens eine</strong> Anfrage?</p>`,
          T`<p>A server receives 6 requests per minute on average (Poisson process). How likely is <strong>at most one</strong> request in <strong>20 seconds</strong>?</p>`),
        answer: cdf(1, 2),
        answerText: T`\(3e^{-2} \approx ${tex(cdf(1, 2), 3)}\)`,
        mistakes: [
          { value: pois(1, 2), message: L('Das ist nur P(N = 1). Auch 0 Anfragen sind „höchstens eine“.', 'That is only P(N = 1). Zero requests also count as “at most one”.') },
          { value: 1 - cdf(1, 2), message: L('Das ist das Gegenereignis „mindestens zwei“.', 'That is the complement “at least two”.') },
          { value: cdf(1, 6), message: L(T`Für 20 Sekunden ist \(\lambda t = 2\), nicht 6.`, T`For 20 seconds, \(\lambda t = 2\), not 6.`) }
        ],
        explain: L(T`<p>\(\lambda t = 6 \cdot \tfrac13 = 2\), also \(P(N \le 1) = e^{-2}(1 + 2) = 3e^{-2} \approx ${tex(cdf(1, 2), 3)}\).</p>`,
          T`<p>\(\lambda t = 6 \cdot \tfrac13 = 2\), so \(P(N \le 1) = e^{-2}(1 + 2) = 3e^{-2} \approx ${tex(cdf(1, 2), 3)}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Wieder Fills mit \(\lambda = 0{,}4\) pro Sekunde und Quote-Updates alle 2 Sekunden. Jeder Fill an deiner Bid-Quote erhöht dein Inventar um eine Einheit. Wie wahrscheinlich steigt es zwischen zwei Updates um <strong>mindestens zwei</strong> Einheiten?</p>`,
          T`<p>Again fills at \(\lambda = 0.4\) per second and quote updates every 2 seconds. Every fill at your bid quote raises your inventory by one unit. How likely does it rise by <strong>at least two</strong> units between two updates?</p>`),
        answer: 1 - cdf(1, FILL_MU),
        answerText: T`\(1 - ${tex(1 + FILL_MU)}\,e^{-${tex(FILL_MU)}} \approx ${tex(1 - cdf(1, FILL_MU), 3)}\)`,
        mistakes: [
          { value: 1 - exp(-FILL_MU), message: L('Das ist „mindestens ein Fill“.', 'That is “at least one fill”.') },
          { value: cdf(1, FILL_MU), message: L('Das ist P(höchstens ein Fill), das Gegenereignis.', 'That is P(at most one fill), the complement.') },
          { value: 1 - cdf(2, FILL_MU), message: L('„Mindestens zwei“ schließt die 2 ein. Das Gegenereignis ist „höchstens eins“.', '“At least two” includes 2. The complement is “at most one”.') }
        ],
        explain: L(T`<p>\(1 - P(N \le 1) = 1 - e^{-${tex(FILL_MU)}}(1 + ${tex(FILL_MU)}) \approx ${tex(1 - cdf(1, FILL_MU), 3)}\). In knapp jedem fünften Intervall läuft dein Inventar also um zwei oder mehr Einheiten weg, bevor du reagierst.</p>`,
          T`<p>\(1 - P(N \le 1) = 1 - e^{-${tex(FILL_MU)}}(1 + ${tex(FILL_MU)}) \approx ${tex(1 - cdf(1, FILL_MU), 3)}\). So in almost one interval in five your inventory drifts by two or more units before you react.</p>`)
      }
    ]
  });

  // ---------- Lesson 4: Independent increments ----------

  const JOINT = pois(1, 1) * pois(2, 2);

  SL.registerCardLesson({
    id: 'sp1-zuwaechse',
    area: AREA,
    level: 1,
    order: 4,
    title: L('Unabhängige Zuwächse', 'Independent increments'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L('<p>Deine Quote bekommt im Mittel 3 Fills pro Minute – zufällig und unabhängig, also nach dem Poisson-Modell. In der letzten Minute waren es ungewöhnlich viele: 9.</p><p>Was erwartest du für die nächste Minute?</p>',
          '<p>Your quote gets 3 fills per minute on average – randomly and independently, so following the Poisson model. In the last minute there were unusually many: 9.</p><p>What do you expect for the next minute?</p>'),
        options: [
          { value: 'less', label: L('Weniger als 3 – das gleicht sich aus', 'Fewer than 3 – it evens out'), why: L('Das wäre der Spielerfehlschluss: Die Ankünfte wissen nichts von der letzten Minute.', 'That would be the gambler’s fallacy: the arrivals know nothing about the last minute.') },
          { value: 'more', label: L('Mehr als 3 – gerade ist viel los', 'More than 3 – things are busy right now'), why: L('An echten Märkten oft richtig – Orders häufen sich. Im Poisson-Modell aber nicht. Dazu mehr in Level 3 dieses Bereichs.', 'Often true in real markets – orders cluster. But not in the Poisson model. More on that in level 3 of this area.') },
          { value: 'same', label: L('Im Mittel wieder 3', 'On average 3 again'), why: L('Genau das sagt das Poisson-Modell. In dieser Lektion siehst du, warum.', 'That is exactly what the Poisson model says. In this lesson you’ll see why.') }
        ],
        explain: L('<p>Der Schlüssel: Was in einem Zeitfenster passiert, verrät nichts über ein anderes, getrenntes Fenster.</p>',
          '<p>The key: what happens in one time window reveals nothing about another, separate window.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Zwei Zeitfenster heißen <strong>disjunkt</strong>, wenn sie sich nicht überlappen. Welches Paar ist disjunkt? (Zeit in Minuten)</p>',
          '<p>Two time windows are called <strong>disjoint</strong> if they do not overlap. Which pair is disjoint? (Time in minutes)</p>'),
        options: [
          { value: 'a', label: L('Minute 0 bis 1 und Minute 1 bis 3', 'minute 0 to 1 and minute 1 to 3') },
          { value: 'b', label: L('Minute 0 bis 2 und Minute 1 bis 3', 'minute 0 to 2 and minute 1 to 3'), why: L('Beide enthalten die Zeit von Minute 1 bis 2.', 'Both contain the time from minute 1 to 2.') },
          { value: 'c', label: L('Minute 0 bis 1 und Minute 0 bis 3', 'minute 0 to 1 and minute 0 to 3'), why: L('Das zweite Fenster enthält das erste vollständig.', 'The second window contains the first one completely.') }
        ],
        answer: 'a',
        explain: L('<p>Die beiden Fenster stoßen bei Minute 1 nur aneinander. Jede Ankunft liegt in höchstens einem von ihnen.</p>',
          '<p>The two windows only touch at minute 1. Every arrival lies in at most one of them.</p>')
      },
      {
        type: 'choice',
        body: L(T`<p>Bis Minute 1 kamen 4 Orders: \(N(1) = 4\). Kann dann \(N(3) = 2\) sein?</p>`, T`<p>Up to minute 1, 4 orders arrived: \(N(1) = 4\). Can \(N(3) = 2\) then?</p>`),
        options: [
          { value: 'no', label: L(T`Nein – \(N(3)\) ist mindestens 4`, T`No – \(N(3)\) is at least 4`) },
          { value: 'quiet', label: L('Ja, wenn danach wenig los ist', 'Yes, if things are quiet afterwards'), why: L(T`\(N(3)\) zählt alle Orders bis Minute 3 – die 4 aus der ersten Minute sind schon dabei.`, T`\(N(3)\) counts all orders up to minute 3 – the 4 from the first minute are already included.`) },
          { value: 'indep', label: L('Ja, Poisson-Anzahlen sind ja unabhängig', 'Yes, Poisson counts are independent, after all'), why: L('Unabhängig sind nur Anzahlen in disjunkten Fenstern. Die Fenster 0–1 und 0–3 überlappen.', 'Only counts in disjoint windows are independent. The windows 0–1 and 0–3 overlap.') }
        ],
        answer: 'no',
        explain: L(T`<p>\(N(1)\) und \(N(3)\) überlappen, deshalb hängen sie zusammen. Der Zuwachs \(N(3) - N(1)\) zählt dagegen nur Minute 1 bis 3 – ein Fenster, das zur ersten Minute disjunkt ist.</p>`,
          T`<p>\(N(1)\) and \(N(3)\) overlap, so they are linked. The increment \(N(3) - N(1)\), however, counts only minute 1 to 3 – a window that is disjoint from the first minute.</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Simuliere viele 3-Minuten-Pfade mit \(\lambda = 1\) pro Minute. Sie werden nach \(N(1)\) sortiert, der Anzahl in der ersten Minute. Blau: mittlerer Zuwachs \(N(3) - N(1)\). Orange: mittleres \(N(3)\). Simuliere mindestens 600 Pfade.</p>`,
          T`<p>Simulate many 3-minute paths with \(\lambda = 1\) per minute. They are sorted by \(N(1)\), the number in the first minute. Blue: mean increment \(N(3) - N(1)\). Orange: mean \(N(3)\). Simulate at least 600 paths.</p>`),
        widget: incrementSim,
        explain: L('<p>Vergleiche die Höhe der blauen Balken über die Gruppen hinweg – und die der orangen.</p>',
          '<p>Compare the height of the blue bars across the groups – and that of the orange ones.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`Simulation: viele 3-Minuten-Pfade eines Poisson-Prozesses mit \(\lambda = 1\) pro Minute, gruppiert nach \(N(1)\), der Anzahl in der ersten Minute; orange Balken: mittleres \(N(3)\).`,
          T`Simulation: many 3-minute paths of a Poisson process with \(\lambda = 1\) per minute, grouped by \(N(1)\), the number in the first minute; orange bars: mean \(N(3)\).`),
        body: L('<p>Was zeigten die blauen Balken – die Anzahl zwischen Minute 1 und 3?</p>', '<p>What did the blue bars – the number between minute 1 and 3 – show?</p>'),
        options: [
          { value: 'flat', label: L('Sie waren alle etwa 2 – egal, wie viele Orders in der ersten Minute kamen', 'They were all about 2 – no matter how many orders came in the first minute') },
          { value: 'fall', label: L('Sie fielen: Nach einer vollen ersten Minute kam danach weniger', 'They fell: after a busy first minute, fewer came afterwards'), why: L('Nein – auch nach 3 oder mehr Orders in der ersten Minute kamen danach im Mittel etwa 2. Ein „Ausgleichen“ wäre der Spielerfehlschluss.', 'No – even after 3 or more orders in the first minute, about 2 came afterwards on average. “Evening out” would be the gambler’s fallacy.') },
          { value: 'rise', label: L('Sie stiegen wie die orangen Balken', 'They rose like the orange bars'), why: L(T`Die orangen Balken steigen, weil \(N(3)\) die erste Minute mitzählt. Der Zuwachs zählt sie nicht mit.`, T`The orange bars rise because \(N(3)\) includes the first minute. The increment does not.`) }
        ],
        answer: 'flat',
        explain: L(T`<p>Der Zuwachs ist im Mittel \(\lambda \cdot 2 = 2\), ganz gleich, was in der ersten Minute geschah. Das ist die Eigenschaft der <strong>unabhängigen Zuwächse</strong>: Anzahlen in disjunkten Fenstern sind unabhängig.</p>`,
          T`<p>The increment is \(\lambda \cdot 2 = 2\) on average, whatever happened in the first minute. This is the property of <strong>independent increments</strong>: counts in disjoint windows are independent.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>\(\lambda = 1\) pro Minute. Wie wahrscheinlich kommt in Minute 0–1 <strong>keine</strong> Order und in Minute 1–2 <strong>auch keine</strong>?</p>`,
          T`<p>\(\lambda = 1\) per minute. How likely is it that <strong>no</strong> order arrives in minute 0–1 and <strong>none</strong> in minute 1–2 either?</p>`),
        answer: exp(-2),
        answerText: T`\(e^{-1} \cdot e^{-1} = e^{-2} \approx ${tex(exp(-2), 3)}\)`,
        hint: L('Die Fenster sind disjunkt – also darfst du die Wahrscheinlichkeiten multiplizieren.', 'The windows are disjoint – so you may multiply the probabilities.'),
        mistakes: [
          { value: exp(-1), message: L('Das ist nur eine der beiden Minuten.', 'That is only one of the two minutes.') },
          { value: 2 * exp(-1), message: L('Für „und“ bei unabhängigen Ereignissen wird multipliziert, nicht addiert.', 'For “and” with independent events you multiply, not add.') }
        ],
        scaffold: {
          body: L(T`<p>Wie wahrscheinlich ist <em>eine</em> Minute ohne Order bei \(\lambda = 1\)?</p>`, T`<p>How likely is <em>one</em> minute without an order at \(\lambda = 1\)?</p>`),
          options: [{ value: 'e1', label: T`\(e^{-1}\)` }, { value: 'half', label: T`\(\tfrac12\)` }, { value: 'e2', label: T`\(e^{-2}\)` }],
          answer: 'e1',
          explain: L(T`Genau: \(e^{-\lambda t}\) mit \(\lambda t = 1\).`, T`Exactly: \(e^{-\lambda t}\) with \(\lambda t = 1\).`)
        },
        explain: L(T`<p>\(e^{-1} \cdot e^{-1} = e^{-2} \approx ${tex(exp(-2), 3)}\). Zur Kontrolle: Das ist genau \(P(N(2) = 0) = e^{-2}\) – zwei leere Minuten sind ein leeres Zwei-Minuten-Fenster.</p>`,
          T`<p>\(e^{-1} \cdot e^{-1} = e^{-2} \approx ${tex(exp(-2), 3)}\). As a check: that is exactly \(P(N(2) = 0) = e^{-2}\) – two empty minutes are one empty two-minute window.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>\(\lambda = 3\) pro Minute. Welche Verteilung hat \(N(7) - N(5)\), die Anzahl der Orders zwischen Minute 5 und Minute 7?</p>`,
          T`<p>\(\lambda = 3\) per minute. Which distribution does \(N(7) - N(5)\), the number of orders between minute 5 and minute 7, have?</p>`),
        options: [
          { value: 'p6', label: T`\(\text{Poisson}(6)\)` },
          { value: 'p21', label: T`\(\text{Poisson}(21)\)`, why: L(T`\(3 \cdot 7\) gehört zum Fenster von 0 bis 7. Hier zählt nur die Länge 2.`, T`\(3 \cdot 7\) belongs to the window from 0 to 7. Here only the length 2 counts.`) },
          { value: 'p15', label: T`\(\text{Poisson}(15)\)`, why: L('Wo das Fenster beginnt, spielt keine Rolle – nur seine Länge von 2 Minuten.', 'Where the window starts does not matter – only its length of 2 minutes.') }
        ],
        answer: 'p6',
        layout: 'grid',
        explain: L(T`<p>Nur die Länge des Fensters zählt: \(\lambda \cdot 2 = 6\). Diese Eigenschaft heißt <strong>stationäre Zuwächse</strong>: \(N(s + t) - N(s) \sim \text{Poisson}(\lambda t)\), egal, wo das Fenster liegt.</p>`,
          T`<p>Only the length of the window counts: \(\lambda \cdot 2 = 6\). This property is called <strong>stationary increments</strong>: \(N(s + t) - N(s) \sim \text{Poisson}(\lambda t)\), wherever the window lies.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Angenommen, \(N(1) = 1\) und \(N(3) = 3\). Wie viele Orders kamen zwischen Minute 1 und Minute 3?</p>`,
          T`<p>Suppose \(N(1) = 1\) and \(N(3) = 3\). How many orders arrived between minute 1 and minute 3?</p>`),
        answer: 2,
        tol: INT,
        percentHint: false,
        mistakes: [
          { value: 3, message: L(T`\(N(3)\) zählt auch die Order aus der ersten Minute mit.`, T`\(N(3)\) also counts the order from the first minute.`) },
          { value: 4, message: L('Zählerstände werden voneinander abgezogen, nicht addiert.', 'Counter readings are subtracted from each other, not added.') }
        ],
        explain: L(T`<p>\(N(3) - N(1) = 3 - 1 = 2\). Das Ereignis „\(N(1) = 1\) und \(N(3) = 3\)“ heißt also: eine Order in Minute 0–1 und zwei in Minute 1–3.</p>`,
          T`<p>\(N(3) - N(1) = 3 - 1 = 2\). So the event “\(N(1) = 1\) and \(N(3) = 3\)” means: one order in minute 0–1 and two in minute 1–3.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Wie wahrscheinlich ist genau das bei \(\lambda = 1\) pro Minute: \(N(1) = 1\) <strong>und</strong> \(N(3) = 3\)?</p>`,
          T`<p>How likely is exactly that at \(\lambda = 1\) per minute: \(N(1) = 1\) <strong>and</strong> \(N(3) = 3\)?</p>`),
        answer: JOINT,
        answerText: T`\(e^{-1} \cdot 2e^{-2} = 2e^{-3} \approx ${tex(JOINT, 4)}\)`,
        hint: L('Zerlege in die disjunkten Fenster 0–1 und 1–3 und multipliziere.', 'Split into the disjoint windows 0–1 and 1–3 and multiply.'),
        mistakes: [
          { value: pois(1, 1) * pois(3, 3), message: L(T`\(N(1)\) und \(N(3)\) überlappen. Multipliziere die Anzahlen in den disjunkten Fenstern: eine in 0–1, zwei in 1–3.`, T`\(N(1)\) and \(N(3)\) overlap. Multiply the counts in the disjoint windows: one in 0–1, two in 1–3.`) },
          { value: pois(2, 2), message: L('Das ist nur das zweite Fenster. Die erste Minute muss auch passen.', 'That is only the second window. The first minute has to fit as well.') }
        ],
        scaffold: {
          body: L('<p>Welche Verteilung hat die Anzahl zwischen Minute 1 und 3?</p>', '<p>Which distribution does the number between minute 1 and 3 have?</p>'),
          options: [{ value: 2, label: T`\(\text{Poisson}(2)\)` }, { value: 3, label: T`\(\text{Poisson}(3)\)` }, { value: 1, label: T`\(\text{Poisson}(1)\)` }],
          answer: 2,
          explain: L(T`Fensterlänge 2, also \(\lambda \cdot 2 = 2\).`, T`Window length 2, so \(\lambda \cdot 2 = 2\).`)
        },
        explain: L(T`\[P(N(1) = 1) \cdot P(N(3) - N(1) = 2) = e^{-1} \cdot e^{-2}\,\frac{2^2}{2!} = 2e^{-3} \approx ${tex(JOINT, 4)}.\]`,
          T`\[P(N(1) = 1) \cdot P(N(3) - N(1) = 2) = e^{-1} \cdot e^{-2}\,\frac{2^2}{2!} = 2e^{-3} \approx ${tex(JOINT, 4)}.\]`)
      },
      {
        type: 'number',
        body: L(T`<p>Fills an deiner Ask-Quote kommen mit \(\lambda = 2\) pro Minute. In der ersten Minute kam <strong>kein</strong> Fill. Wie wahrscheinlich kommt in der zweiten Minute mindestens einer?</p>`,
          T`<p>Fills at your ask quote arrive at \(\lambda = 2\) per minute. In the first minute there was <strong>no</strong> fill. How likely is at least one in the second minute?</p>`),
        answer: 1 - exp(-2),
        answerText: T`\(1 - e^{-2} \approx ${tex(1 - exp(-2), 3)}\)`,
        mistakes: [
          { value: 1 - exp(-4), message: L('Die erste Minute ist vorbei. Für die zweite zählt nur ein Fenster von einer Minute – ein Fill ist nicht „überfällig“.', 'The first minute is over. For the second, only a one-minute window counts – a fill is not “overdue”.') },
          { value: exp(-2), message: L('Das ist P(kein Fill in der zweiten Minute).', 'That is P(no fill in the second minute).') }
        ],
        explain: L(T`<p>Unabhängige Zuwächse: Die leere erste Minute ändert nichts. \(1 - e^{-2} \approx ${tex(1 - exp(-2), 3)}\) – genau wie für jede andere Minute.</p>`,
          T`<p>Independent increments: the empty first minute changes nothing. \(1 - e^{-2} \approx ${tex(1 - exp(-2), 3)}\) – exactly as for any other minute.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>\(\lambda = 2\) pro Minute. Wie wahrscheinlich ist \(N(1) = 0\) <strong>und</strong> \(N(2) = 2\)?</p>`, T`<p>\(\lambda = 2\) per minute. How likely is \(N(1) = 0\) <strong>and</strong> \(N(2) = 2\)?</p>`),
        answer: exp(-2) * pois(2, 2),
        answerText: T`\(e^{-2} \cdot 2e^{-2} = 2e^{-4} \approx ${tex(exp(-2) * pois(2, 2), 4)}\)`,
        mistakes: [
          { value: exp(-2) * pois(2, 4), message: L(T`\(N(1)\) und \(N(2)\) überlappen: Nimm die Anzahl in Minute 1–2, nicht \(N(2)\).`, T`\(N(1)\) and \(N(2)\) overlap: use the number in minute 1–2, not \(N(2)\).`) },
          { value: pois(2, 2), message: L('Die erste Minute muss leer bleiben – auch das gehört dazu.', 'The first minute has to stay empty – that belongs to it as well.') }
        ],
        explain: L(T`<p>Keine Order in Minute 0–1, zwei in Minute 1–2: \(e^{-2} \cdot e^{-2}\,\tfrac{2^2}{2!} = 2e^{-4} \approx ${tex(exp(-2) * pois(2, 2), 4)}\).</p>`,
          T`<p>No order in minute 0–1, two in minute 1–2: \(e^{-2} \cdot e^{-2}\,\tfrac{2^2}{2!} = 2e^{-4} \approx ${tex(exp(-2) * pois(2, 2), 4)}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Kunden betreten einen Laden nach einem Poisson-Prozess mit \(\lambda = 2\) pro Minute. Du weißt schon: \(N(1) = 2\). Wie wahrscheinlich ist dann \(N(2) = 2\)?</p>`,
          T`<p>Customers enter a shop following a Poisson process with \(\lambda = 2\) per minute. You already know: \(N(1) = 2\). How likely is \(N(2) = 2\) then?</p>`),
        answer: exp(-2),
        answerText: T`\(e^{-2} \approx ${tex(exp(-2), 3)}\)`,
        mistakes: [
          { value: pois(2, 4), message: L(T`Das ist \(P(N(2) = 2)\) ohne das Wissen über die erste Minute.`, T`That is \(P(N(2) = 2)\) without the knowledge about the first minute.`) },
          { value: pois(2, 2), message: L('Bei N(1) = 2 dürfen in Minute 1–2 keine weiteren Kunden kommen, nicht zwei.', 'With N(1) = 2, no further customers may come in minute 1–2, not two.') }
        ],
        explain: L(T`<p>Bei \(N(1) = 2\) heißt \(N(2) = 2\): kein Kunde zwischen Minute 1 und 2. Das ist unabhängig von der ersten Minute: \(e^{-2} \approx ${tex(exp(-2), 3)}\).</p>`,
          T`<p>Given \(N(1) = 2\), \(N(2) = 2\) means: no customer between minute 1 and 2. That is independent of the first minute: \(e^{-2} \approx ${tex(exp(-2), 3)}\).</p>`)
      }
    ]
  });

  // ---------- Lesson 5: From coin tosses to the Poisson process ----------

  const EMPTY60 = Math.pow(0.95, 60);
  const RARE_EXACT = S.binomialPmf(2, 500, 0.004);
  const SLOT_MU = 1200 * 0.002;
  // Binomial(n, 3/n) for some slot counts of the doubling widget against Poisson(3), at three points k.
  const LIMIT_NS = [5, 20, 80];
  const LIMIT_KS = [0, 3, 6];
  const p4 = (x) => (x === 0 ? '0' : SL.fmt.fixed(x, 4)); // four decimals in every cell; an impossible value stays a plain 0
  const LIMIT_GIVEN = L(T`Balken: \(\text{Binomial}(n, \tfrac3n)\); orange Punkte: \(\text{Poisson}(3)\). Berechnete Wahrscheinlichkeiten an drei Vergleichsstellen, gerundet:`,
    T`Bars: \(\text{Binomial}(n, \tfrac3n)\); orange dots: \(\text{Poisson}(3)\). Calculated probabilities at three points of comparison, rounded:`)
    + givenTable([L('Darstellung', 'Series')].concat(LIMIT_KS.map((k) => T`\(k = ${k}\)`)),
      LIMIT_NS.map((n) => [L(T`Balken, \(n = ${n}\)`, T`Bars, \(n = ${n}\)`)].concat(LIMIT_KS.map((k) => p4(S.binomialPmf(k, n, 3 / n)))))
        .concat([[L('Orange Punkte', 'Orange dots')].concat(LIMIT_KS.map((k) => p4(pois(k, 3))))]));

  SL.registerCardLesson({
    id: 'sp1-grenzwert',
    area: AREA,
    level: 1,
    order: 5,
    title: L('Vom Münzwurf zum Poisson-Prozess', 'From coin tosses to the Poisson process'),
    minutes: 11,
    cards: [
      {
        type: 'predict',
        body: L(T`<p>Teile eine Minute in 60 Slots zu je einer Sekunde. In jedem Slot kommt mit Wahrscheinlichkeit \(0{,}05\) eine Order – ein unfairer Münzwurf pro Slot. Nun teilst du feiner: 600 Slots mit je \(0{,}005\).</p><p>Was passiert mit der Verteilung der Anzahl pro Minute?</p>`,
          T`<p>Split a minute into 60 slots of one second each. In each slot an order arrives with probability \(0.05\) – one biased coin toss per slot. Now split more finely: 600 slots with \(0.005\) each.</p><p>What happens to the distribution of the count per minute?</p>`),
        options: [
          { value: 'same', label: L('Sie bleibt fast gleich', 'It stays almost the same'), why: L('Ein guter Tipp – gleich prüfst du ihn mit einem Regler.', 'A good guess – you’ll test it with a slider shortly.') },
          { value: 'wider', label: L('Sie wird breiter – mehr Slots, mehr Möglichkeiten', 'It gets wider – more slots, more possibilities'), why: L('Möglich wären jetzt bis zu 600 Orders. Ob das die Verteilung breiter macht, siehst du gleich.', 'Up to 600 orders would now be possible. Whether that makes the distribution wider, you’ll see shortly.') },
          { value: 'narrower', label: L('Sie wird schmaler – jeder Slot ist seltener belegt', 'It gets narrower – each slot is filled more rarely'), why: L('Seltener pro Slot, dafür mehr Slots. Was überwiegt? Gleich siehst du es.', 'Rarer per slot, but more slots. Which wins? You’ll see shortly.') }
        ],
        explain: L('<p>Beide Varianten haben denselben Erwartungswert. Rechnen wir nach.</p>', '<p>Both versions have the same expected value. Let’s check.</p>')
      },
      {
        type: 'number',
        body: L(T`<p>60 Slots, in jedem mit Wahrscheinlichkeit \(0{,}05\) eine Order. Wie viele Orders erwartest du pro Minute?</p>`,
          T`<p>60 slots, each with an order with probability \(0.05\). How many orders do you expect per minute?</p>`),
        answer: 3,
        tol: INT,
        percentHint: false,
        mistakes: [
          { value: 0.05, message: L('Das ist die Wahrscheinlichkeit für einen einzelnen Slot.', 'That is the probability for a single slot.') },
          { value: 1200, message: L('60 Slots mal 0,05 – hier wird multipliziert, nicht geteilt.', '60 slots times 0.05 – multiply here, don’t divide.') }
        ],
        explain: L(T`<p>\(60 \cdot 0{,}05 = 3\). Bei 600 Slots: \(600 \cdot 0{,}005 = 3\) – derselbe Erwartungswert.</p>`,
          T`<p>\(60 \cdot 0.05 = 3\). With 600 slots: \(600 \cdot 0.005 = 3\) – the same expected value.</p>`)
      },
      {
        type: 'choice',
        given: L(T`Eine Minute, geteilt in Slots zu je einer Sekunde; in jedem Slot kommt mit Wahrscheinlichkeit \(0{,}05\) eine Order – ein unfairer Münzwurf pro Slot.`,
          T`A minute split into slots of one second each; in each slot an order arrives with probability \(0.05\) – one biased coin toss per slot.`),
        body: L('<p>Welche Verteilung hat die Anzahl der Orders in den 60 Slots? Die Slots sind unabhängig voneinander.</p>',
          '<p>Which distribution does the number of orders in the 60 slots have? The slots are independent of each other.</p>'),
        options: [
          { value: 'bin', label: L(T`Binomial mit \(n = 60\) und \(p = 0{,}05\)`, T`Binomial with \(n = 60\) and \(p = 0.05\)`) },
          { value: 'geo', label: L('Geometrisch', 'Geometric'), why: L('Die geometrische Verteilung beschreibt die Wartezeit bis zum ersten Erfolg, nicht die Anzahl der Erfolge.', 'The geometric distribution describes the waiting time until the first success, not the number of successes.') },
          { value: 'uni', label: L('Gleichverteilt auf 0 bis 60', 'Uniform on 0 to 60'), why: L('Dann wären 60 Orders so wahrscheinlich wie 3 – bei 0,05 pro Slot ganz unplausibel.', 'Then 60 orders would be as likely as 3 – quite implausible at 0.05 per slot.') }
        ],
        answer: 'bin',
        explain: L(T`<p>\(n\) unabhängige Versuche mit Erfolgswahrscheinlichkeit \(p\): Das ist die Binomialverteilung aus Level 5, mit Erwartungswert \(np = 3\).</p>`,
          T`<p>\(n\) independent trials with success probability \(p\): that is the binomial distribution from level 5, with expected value \(np = 3\).</p>`)
      },
      {
        type: 'number',
        given: L(T`Eine Minute, geteilt in Slots zu je einer Sekunde; in jedem Slot kommt unabhängig von den anderen mit Wahrscheinlichkeit \(0{,}05\) eine Order.`,
          T`A minute split into slots of one second each; in each slot an order arrives with probability \(0.05\), independently of the other slots.`),
        body: L('<p>Wie wahrscheinlich bleiben <strong>alle 60 Slots leer</strong>?</p>', '<p>How likely is it that <strong>all 60 slots stay empty</strong>?</p>'),
        answer: EMPTY60,
        answerText: T`\(${tex(0.95)}^{60} \approx ${tex(EMPTY60, 4)}\)`,
        hint: L('Alle 60 Slots müssen leer bleiben – und die Slots sind unabhängig.', 'All 60 slots have to stay empty – and the slots are independent.'),
        mistakes: [
          { value: 1 - EMPTY60, message: L('Das ist „mindestens eine Order“.', 'That is “at least one order”.') },
          { value: exp(-3), message: L(T`Fast! Das ist der Grenzwert für unendlich feine Slots – gleich mehr dazu. Mit 60 Slots ist es \(${tex(0.95)}^{60}\).`, T`Close! That is the limit for infinitely fine slots – more on that shortly. With 60 slots it is \(${tex(0.95)}^{60}\).`) }
        ],
        scaffold: {
          body: L('<p>Wie wahrscheinlich ist ein <em>einzelner</em> Slot leer?</p>', '<p>How likely is a <em>single</em> slot to be empty?</p>'),
          options: [{ value: 0.95, label: T`\(${tex(0.95)}\)` }, { value: 0.05, label: T`\(${tex(0.05)}\)` }, { value: 0.5, label: T`\(${tex(0.5)}\)` }],
          answer: 0.95,
          explain: L(T`Genau: \(1 - 0{,}05\). Und alle 60 unabhängig leer heißt: 60-mal multiplizieren.`, T`Exactly: \(1 - 0.05\). And all 60 empty independently means multiplying 60 times.`)
        },
        explain: L(T`<p>\(0{,}95^{60} \approx ${tex(EMPTY60, 4)}\). Im Poisson-Modell war \(P(N = 0) = e^{-3} \approx ${tex(exp(-3), 4)}\) – schon recht nah.</p>`,
          T`<p>\(0.95^{60} \approx ${tex(EMPTY60, 4)}\). In the Poisson model, \(P(N = 0) = e^{-3} \approx ${tex(exp(-3), 4)}\) – already quite close.</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Teile die Minute immer feiner: \(n\) Slots mit je \(p = \tfrac3n\), sodass im Mittel immer 3 Orders kommen. Blau: \(\text{Binomial}(n, \tfrac3n)\). Orange: \(\text{Poisson}(3)\). Verdopple die Slots, bis \(n\) mindestens 80 ist.</p>`,
          T`<p>Split the minute ever more finely: \(n\) slots with \(p = \tfrac3n\) each, so that 3 orders arrive on average. Blue: \(\text{Binomial}(n, \tfrac3n)\). Orange: \(\text{Poisson}(3)\). Double the slots until \(n\) is at least 80.</p>`),
        widget: binomialSlots,
        explain: L('<p>Achte auf den Abstand zwischen Balken und Punkten – und auf P(keine Order) unter dem Bild.</p>',
          '<p>Watch the gap between the bars and the dots – and P(no order) below the picture.</p>')
      },
      {
        type: 'choice',
        given: LIMIT_GIVEN,
        body: L(T`<p>Was passierte, als \(n\) wuchs?</p>`, T`<p>What happened as \(n\) grew?</p>`),
        options: [
          { value: 'conv', label: L('Die Balken näherten sich den orangen Punkten', 'The bars approached the orange dots') },
          { value: 'wider', label: L('Die Balken wurden immer breiter', 'The bars kept getting wider'), why: L('Bei kleinem n sind sie schmaler; ab etwa n = 40 ändern sie sich kaum noch – sie legen sich auf die Punkte.', 'For small n they are narrower; from about n = 40 on they hardly change – they settle onto the dots.') },
          { value: 'none', label: L('Nichts – die Balken sahen immer gleich aus', 'Nothing – the bars always looked the same'), why: L('Bei n = 5 sind höchstens 5 Orders möglich, und die Balken weichen deutlich von den Punkten ab. Vergleiche n = 5 und n = 80.', 'With n = 5 at most 5 orders are possible, and the bars differ clearly from the dots. Compare n = 5 with n = 80.') }
        ],
        answer: 'conv',
        explain: L('<p>Je feiner die Slots, desto näher liegt die Binomialverteilung an der Poisson-Verteilung. Das beantwortet die Frage vom Anfang: Ab einer gewissen Feinheit ändert weiteres Teilen kaum noch etwas.</p>',
          '<p>The finer the slots, the closer the binomial distribution gets to the Poisson distribution. That answers the question from the start: beyond a certain fineness, splitting further hardly changes anything.</p>')
      },
      {
        type: 'choice',
        body: L(T`<p>Mit \(n\) Slots ist \(P(\text{keine Order}) = \left(1 - \tfrac3n\right)^n\). Welchem Wert nähert sich das für sehr großes \(n\)?</p>`,
          T`<p>With \(n\) slots, \(P(\text{no order}) = \left(1 - \tfrac3n\right)^n\). Which value does this approach for very large \(n\)?</p>`),
        options: [
          { value: 'e3', label: T`\(e^{-3}\)` },
          { value: 'zero', label: T`\(0\)`, why: L('Es gibt zwar sehr viele Slots, aber jeder ist fast sicher leer. Beides gleicht sich aus.', 'There are very many slots, but each is almost surely empty. The two balance out.') },
          { value: 'one', label: T`\(1\)`, why: L('Jeder einzelne Slot ist fast sicher leer – aber es müssen alle n leer bleiben.', 'Each single slot is almost surely empty – but all n have to stay empty.') }
        ],
        answer: 'e3',
        layout: 'grid',
        explain: L(T`<p>So wie \(\left(1 - \tfrac1n\right)^n \to e^{-1}\) (Werkzeuge 1), gilt \(\left(1 - \tfrac3n\right)^n \to e^{-3}\). Genauso nähert sich jede Binomial-Wahrscheinlichkeit dem Poisson-Wert:</p>\[\binom{n}{k}\left(\tfrac{\lambda t}{n}\right)^{k}\left(1 - \tfrac{\lambda t}{n}\right)^{n-k} \;\to\; e^{-\lambda t}\,\frac{(\lambda t)^k}{k!}.\]`,
          T`<p>Just as \(\left(1 - \tfrac1n\right)^n \to e^{-1}\) (Toolkit level 1), \(\left(1 - \tfrac3n\right)^n \to e^{-3}\). In the same way every binomial probability approaches the Poisson value:</p>\[\binom{n}{k}\left(\tfrac{\lambda t}{n}\right)^{k}\left(1 - \tfrac{\lambda t}{n}\right)^{n-k} \;\to\; e^{-\lambda t}\,\frac{(\lambda t)^k}{k!}.\]`)
      },
      {
        type: 'choice',
        title: L('Der Poisson-Prozess', 'The Poisson process'),
        body: L(T`<p>Im Grenzfall unendlich feiner Slots entsteht der <strong>Poisson-Prozess mit Rate \(\lambda\)</strong>: ein Zählprozess \(N(t)\) mit</p><ol><li>\(N(0) = 0\),</li><li>unabhängigen Zuwächsen: Anzahlen in disjunkten Fenstern sind unabhängig,</li><li>stationären Zuwächsen: \(N(s + t) - N(s) \sim \text{Poisson}(\lambda t)\).</li></ol><p>Was folgt daraus <strong>nicht</strong>?</p>`,
          T`<p>In the limit of infinitely fine slots we get the <strong>Poisson process with rate \(\lambda\)</strong>: a counting process \(N(t)\) with</p><ol><li>\(N(0) = 0\),</li><li>independent increments: counts in disjoint windows are independent,</li><li>stationary increments: \(N(s + t) - N(s) \sim \text{Poisson}(\lambda t)\).</li></ol><p>What does <strong>not</strong> follow from this?</p>`),
        options: [
          { value: 'mean', label: T`\(E[N(t)] = \lambda t\)`, why: L(T`Das folgt aus 3: Der Erwartungswert von \(\text{Poisson}(\lambda t)\) ist \(\lambda t\).`, T`That follows from 3: the expected value of \(\text{Poisson}(\lambda t)\) is \(\lambda t\).`) },
          { value: 'indep', label: L('Die Anzahlen in Minute 0–1 und Minute 1–2 sind unabhängig', 'The counts in minute 0–1 and minute 1–2 are independent'), why: L('Das ist Eigenschaft 2 – die beiden Minuten sind disjunkt.', 'That is property 2 – the two minutes are disjoint.') },
          { value: 'regular', label: L(T`Die Ankünfte kommen in festen Abständen \(1/\lambda\)`, T`The arrivals come at fixed intervals \(1/\lambda\)`) }
        ],
        answer: 'regular',
        explain: L(T`<p>Die Abstände sind zufällig – genau das hast du in der ersten Lektion gesehen: Häufungen und Lücken. Im Mittel sind sie \(1/\lambda\) lang; wie sie verteilt sind, zeigt Level 2.</p>`,
          T`<p>The gaps are random – exactly what you saw in the first lesson: clusters and gaps. On average they are \(1/\lambda\) long; how they are distributed is shown in level 2.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Warum beschreibt das Poisson-Modell die Orders an einer liquiden Aktie oft gut – zumindest in ruhigen Phasen?</p>',
          '<p>Why does the Poisson model often describe the orders in a liquid stock well – at least in calm periods?</p>'),
        options: [
          { value: 'rare', label: L('Es gibt viele Händler, von denen jeder nur selten und unabhängig von den anderen eine Order schickt', 'There are many traders, each of whom sends an order only rarely and independently of the others') },
          { value: 'even', label: L('Orders kommen in gleichmäßigen Abständen', 'Orders come at even intervals'), why: L('Gerade nicht: Poisson-Ankünfte häufen sich zufällig.', 'Quite the opposite: Poisson arrivals cluster at random.') },
          { value: 'one', label: L('Jeder Händler schickt genau eine Order pro Minute', 'Every trader sends exactly one order per minute'), why: L('Dann wäre die Anzahl fest – gleich der Zahl der Händler – und gar nicht zufällig.', 'Then the count would be fixed – equal to the number of traders – and not random at all.') }
        ],
        answer: 'rare',
        explain: L('<p>Jeder Händler ist wie ein seltener Slot: viele unabhängige Versuche mit kleiner Wahrscheinlichkeit. Deshalb tauchen Poisson-Anzahlen so oft auf. In hektischen Phasen, in denen Händler aufeinander reagieren, bricht die Unabhängigkeit – das untersucht Level 3.</p>',
          '<p>Each trader is like a rare slot: many independent trials with a small probability. That is why Poisson counts turn up so often. In hectic periods, when traders react to each other, independence breaks down – level 3 looks into that.</p>')
      },
      {
        type: 'number',
        body: L(T`<p>500 Händler schicken in einer bestimmten Minute jeweils mit Wahrscheinlichkeit \(0{,}004\) eine Order, unabhängig voneinander. Wie wahrscheinlich kommen genau 2 Orders? Nutze die Poisson-Näherung.</p>`,
          T`<p>500 traders each send an order in a given minute with probability \(0.004\), independently of each other. How likely are exactly 2 orders? Use the Poisson approximation.</p>`),
        answer: pois(2, 2),
        answerText: T`\(2e^{-2} \approx ${tex(pois(2, 2), 3)}\)`,
        mistakes: [
          { value: exp(-2), message: L('Das ist P(N = 0).', 'That is P(N = 0).') },
          { value: 4 * exp(-2), message: L(T`Im Nenner fehlt \(2! = 2\).`, T`The \(2! = 2\) in the denominator is missing.`) }
        ],
        scaffold: {
          body: L('<p>Welcher Parameter gehört zur Poisson-Näherung?</p>', '<p>Which parameter belongs to the Poisson approximation?</p>'),
          options: [{ value: 2, label: '2' }, { value: 500, label: '500' }, { value: 0.004, label: T`\(${tex(0.004)}\)` }],
          answer: 2,
          explain: L(T`Der Erwartungswert \(np = 500 \cdot 0{,}004 = 2\).`, T`The expected value \(np = 500 \cdot 0.004 = 2\).`)
        },
        explain: L(T`<p>\(\lambda = np = 500 \cdot 0{,}004 = 2\), also \(P(N = 2) \approx e^{-2}\,\tfrac{2^2}{2!} = 2e^{-2} \approx ${tex(pois(2, 2), 3)}\). Die exakte Binomialrechnung ergibt \(${tex(RARE_EXACT, 3)}\) – fast dasselbe.</p>`,
          T`<p>\(\lambda = np = 500 \cdot 0.004 = 2\), so \(P(N = 2) \approx e^{-2}\,\tfrac{2^2}{2!} = 2e^{-2} \approx ${tex(pois(2, 2), 3)}\). The exact binomial calculation gives \(${tex(RARE_EXACT, 3)}\) – almost the same.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Eine Minute wird in 1200 Slots zu je 50 Millisekunden geteilt. In jedem Slot kommt mit Wahrscheinlichkeit \(0{,}002\) eine Order. Wie wahrscheinlich ist (Poisson-Näherung) <strong>höchstens eine</strong> Order in dieser Minute?</p>`,
          T`<p>A minute is split into 1200 slots of 50 milliseconds each. In each slot an order arrives with probability \(0.002\). How likely is (Poisson approximation) <strong>at most one</strong> order in this minute?</p>`),
        answer: cdf(1, SLOT_MU),
        answerText: T`\(${tex(1 + SLOT_MU)}\,e^{-${tex(SLOT_MU)}} \approx ${tex(cdf(1, SLOT_MU), 3)}\)`,
        mistakes: [
          { value: pois(1, SLOT_MU), message: L('Das ist nur P(N = 1). Auch 0 Orders sind „höchstens eine“.', 'That is only P(N = 1). Zero orders also count as “at most one”.') },
          { value: exp(-SLOT_MU), message: L('Das ist nur P(N = 0).', 'That is only P(N = 0).') },
          { value: 1 - cdf(1, SLOT_MU), message: L('Das ist das Gegenereignis „mindestens zwei“.', 'That is the complement “at least two”.') }
        ],
        explain: L(T`<p>\(\lambda = 1200 \cdot 0{,}002 = ${tex(SLOT_MU)}\), also \(P(N \le 1) \approx e^{-${tex(SLOT_MU)}}(1 + ${tex(SLOT_MU)}) \approx ${tex(cdf(1, SLOT_MU), 3)}\).</p>`,
          T`<p>\(\lambda = 1200 \cdot 0.002 = ${tex(SLOT_MU)}\), so \(P(N \le 1) \approx e^{-${tex(SLOT_MU)}}(1 + ${tex(SLOT_MU)}) \approx ${tex(cdf(1, SLOT_MU), 3)}\).</p>`)
      },
      {
        type: 'choice',
        noHelp: true,
        body: L('<p>Welche Situation ist <strong>kein</strong> Poisson-Prozess?</p>', '<p>Which situation is <strong>not</strong> a Poisson process?</p>'),
        options: [
          { value: 'bus', label: L('Busse, die exakt alle 10 Minuten abfahren', 'Buses that leave exactly every 10 minutes') },
          { value: 'calls', label: L('Anrufe vieler Kunden, die unabhängig voneinander eine Hotline anrufen', 'Calls from many customers who ring a hotline independently of each other'), why: L('Viele unabhängige, seltene Anrufe – das klassische Poisson-Beispiel.', 'Many independent, rare calls – the classic Poisson example.') },
          { value: 'orders', label: L('Marktorders vieler kleiner, unabhängiger Händler in einer ruhigen Viertelstunde', 'Market orders from many small, independent traders in a calm quarter of an hour'), why: L('Genau die Situation der letzten Karten: viele seltene, unabhängige Orders.', 'Exactly the situation of the last cards: many rare, independent orders.') }
        ],
        answer: 'bus',
        explain: L('<p>Feste Abstände sind nicht zufällig: Nach einem Bus weißt du genau, dass in den nächsten 10 Minuten keiner kommt. In jedem 10-Minuten-Fenster liegt genau ein Bus – keine Poisson-Verteilung, und disjunkte Fenster hängen eng zusammen.</p>',
          '<p>Fixed intervals are not random: after a bus you know for sure that none will come in the next 10 minutes. Every 10-minute window contains exactly one bus – not a Poisson distribution, and disjoint windows are tightly linked.</p>')
      }
    ]
  });

  // ---------- Practice tasks (difficulty 1–3) ----------

  // [subject of the sentence, plural noun]
  const SUBJECTS = [
    [L('Marktorders an deiner Quote', 'Market orders at your quote'), L('Orders', 'orders')],
    [L('Fills an deiner Bid-Quote', 'Fills at your bid quote'), L('Fills', 'fills')],
    [L('Anrufe bei einer Hotline', 'Calls to a hotline'), L('Anrufe', 'calls')],
    [L('Anfragen an einen Server', 'Requests to a server'), L('Anfragen', 'requests')]
  ];
  const SO = L('also', 'so');
  const FORMULA = T`\(P(N(t) = k) = e^{-\lambda t}\,\frac{(\lambda t)^k}{k!}\)`;

  function expectedCount(rng) {
    const [subj, plural] = rng.pick(SUBJECTS);
    const lam = rng.pick([2, 3, 4, 5, 6, 8]);
    const t = rng.pick([2, 3, 4, 5, 10]);
    const answer = lam * t;
    const mistakes = addMistake([], lam + t, answer, L('Rate und Fensterlänge werden multipliziert, nicht addiert.', 'Rate and window length are multiplied, not added.'));
    addMistake(mistakes, lam / t, answer, L('Ein längeres Fenster enthält mehr Ankünfte: multiplizieren statt teilen.', 'A longer window contains more arrivals: multiply instead of dividing.'));
    return {
      prompt: L(T`<p>${subj} kommen im Mittel mit der Rate \(\lambda = ${lam}\) pro Minute an. Wie viele ${plural} erwartest du in ${t} Minuten?</p>`,
        T`<p>${subj} arrive at the rate \(\lambda = ${lam}\) per minute on average. How many ${plural} do you expect in ${t} minutes?</p>`),
      answer,
      tol: INT,
      percentHint: false,
      hints: [L(T`Erwartete Anzahl im Fenster der Länge \(t\): \(\lambda t\).`, T`Expected number in a window of length \(t\): \(\lambda t\).`)],
      solution: T`\(\lambda t = ${lam} \cdot ${t} = ${answer}\).`,
      mistakes
    };
  }

  function incrementCount(rng) {
    const plural = rng.pick(SUBJECTS)[1];
    const s = rng.int(1, 4);
    const t = s + rng.int(2, 5);
    const a = rng.int(2, 15);
    const b = a + rng.int(1, 12);
    return {
      prompt: L(T`<p>Ein Zählprozess \(N(t)\) zählt ${plural}, die Zeit \(t\) in Minuten. Abgelesen: \(N(${s}) = ${a}\) und \(N(${t}) = ${b}\). Wie viele ${plural} kamen zwischen Minute ${s} und Minute ${t}?</p>`,
        T`<p>A counting process \(N(t)\) counts ${plural}, with time \(t\) in minutes. You read off \(N(${s}) = ${a}\) and \(N(${t}) = ${b}\). How many ${plural} arrived between minute ${s} and minute ${t}?</p>`),
      answer: b - a,
      tol: INT,
      percentHint: false,
      hints: [L(T`Der Zuwachs \(N(${t}) - N(${s})\) zählt genau dieses Fenster.`, T`The increment \(N(${t}) - N(${s})\) counts exactly this window.`)],
      solution: T`\(N(${t}) - N(${s}) = ${b} - ${a} = ${b - a}\).`,
      mistakes: [
        { value: b, message: L(T`\(N(${t})\) zählt auch alles vor Minute ${s}.`, T`\(N(${t})\) also counts everything before minute ${s}.`) },
        { value: a + b, message: L('Zählerstände werden voneinander abgezogen, nicht addiert.', 'Counter readings are subtracted from each other, not added.') }
      ]
    };
  }

  function noArrival(rng) {
    let lam;
    let t;
    let mu;
    do {
      lam = rng.pick([0.5, 1, 1.5, 2, 2.5, 3, 4]);
      t = rng.pick([0.5, 1, 2]);
      mu = lam * t;
    } while (mu < 0.5 || mu > 3);
    const [subj, plural] = rng.pick(SUBJECTS);
    const answer = exp(-mu);
    const mistakes = addMistake([], 1 - answer, answer, L('Das ist die Wahrscheinlichkeit für mindestens eine Ankunft.', 'That is the probability of at least one arrival.'));
    addMistake(mistakes, mu * answer, answer, L(T`Das ist \(P(N = 1)\). Für \(k = 0\) ist \((\lambda t)^0 = 1\).`, T`That is \(P(N = 1)\). For \(k = 0\), \((\lambda t)^0 = 1\).`));
    if (t !== 1) addMistake(mistakes, exp(-lam), answer, L(T`Der Parameter ist \(\lambda t\), nicht \(\lambda\).`, T`The parameter is \(\lambda t\), not \(\lambda\).`));
    return {
      prompt: L(T`<p>${subj} kommen nach einem Poisson-Prozess mit \(\lambda = ${tex(lam)}\) pro Minute an. Wie wahrscheinlich kommen in \(${tex(t)}\) ${t === 1 ? 'Minute' : 'Minuten'} gar keine ${plural}?</p>`,
        T`<p>${subj} arrive following a Poisson process with \(\lambda = ${tex(lam)}\) per minute. How likely is it that no ${plural} at all arrive in \(${tex(t)}\) ${t === 1 ? 'minute' : 'minutes'}?</p>`),
      answer,
      hints: [T`\(P(N(t) = 0) = e^{-\lambda t}\)`],
      solution: T`\(\lambda t = ${tex(lam)} \cdot ${tex(t)} = ${tex(mu)}\), ${SO} \(P(N = 0) = e^{-${tex(mu)}} \approx ${tex(answer, 4)}\).`,
      mistakes
    };
  }

  function exactCount(rng) {
    let lam;
    let k;
    let answer;
    do {
      lam = rng.pick([1, 1.5, 2, 2.5, 3, 4]);
      k = rng.int(1, 4);
      answer = pois(k, lam);
    } while (answer < 0.03);
    const subj = rng.pick(SUBJECTS)[0];
    const mistakes = [];
    if (k >= 2) addMistake(mistakes, exp(-lam) * Math.pow(lam, k), answer, L(T`Im Nenner fehlt \(${k}!\).`, T`The \(${k}!\) in the denominator is missing.`));
    addMistake(mistakes, cdf(k, lam), answer, L(T`Das ist \(P(N \le ${k})\) – gefragt ist genau ${k}.`, T`That is \(P(N \le ${k})\) – the question asks for exactly ${k}.`));
    return {
      prompt: L(T`<p>${subj} kommen nach einem Poisson-Prozess mit \(\lambda = ${tex(lam)}\) pro Minute an. Wie groß ist \(P(N(1) = ${k})\), die Wahrscheinlichkeit für genau ${k} in der ersten Minute?</p>`,
        T`<p>${subj} arrive following a Poisson process with \(\lambda = ${tex(lam)}\) per minute. What is \(P(N(1) = ${k})\), the probability of exactly ${k} in the first minute?</p>`),
      answer,
      hints: [FORMULA],
      solution: T`\(\lambda t = ${tex(lam)}\): \(P(N(1) = ${k}) = e^{-${tex(lam)}}\,\frac{${pw(lam, k)}}{${k}!} \approx ${tex(answer, 4)}\).`,
      mistakes
    };
  }

  function parameterChoice(rng) {
    let lam;
    let t;
    do {
      lam = rng.pick([2, 3, 4, 6]);
      t = rng.pick([2, 3, 5]);
    } while (new Set([lam * t, lam, t, lam + t]).size < 4);
    const subj = rng.pick(SUBJECTS)[0];
    const options = [
      { value: 'prod', label: T`\(\text{Poisson}(${lam * t})\)` },
      { value: 'rate', label: T`\(\text{Poisson}(${lam})\)`, why: L('Das wäre die Verteilung für ein Fenster von einer Minute.', 'That would be the distribution for a window of one minute.') },
      { value: 'time', label: T`\(\text{Poisson}(${t})\)`, why: L('Die Fensterlänge allein reicht nicht – die Rate gehört dazu.', 'The window length alone is not enough – the rate belongs in it too.') },
      { value: 'sum', label: T`\(\text{Poisson}(${lam + t})\)`, why: L('Rate und Länge werden multipliziert, nicht addiert.', 'Rate and length are multiplied, not added.') }
    ];
    return {
      type: 'choice',
      prompt: L(T`<p>${subj} kommen nach einem Poisson-Prozess mit \(\lambda = ${lam}\) pro Minute an. Welche Verteilung hat die Anzahl \(N(${t})\) in den ersten ${t} Minuten?</p>`,
        T`<p>${subj} arrive following a Poisson process with \(\lambda = ${lam}\) per minute. Which distribution does the count \(N(${t})\) in the first ${t} minutes have?</p>`),
      options: rng.shuffle(options),
      answer: 'prod',
      hints: [L('Der Parameter ist die erwartete Anzahl im Fenster.', 'The parameter is the expected number in the window.')],
      solution: T`\(\lambda t = ${lam} \cdot ${t} = ${lam * t}\), ${SO} \(N(${t}) \sim \text{Poisson}(${lam * t})\).`
    };
  }

  function atLeastOneUnits(rng) {
    let lam;
    let sec;
    let mu;
    do {
      lam = rng.pick([3, 6, 9, 12, 30]);
      sec = rng.pick([5, 10, 15, 20, 30]);
      mu = (lam * sec) / 60;
    } while (mu < 0.25 || mu > 3);
    const answer = 1 - exp(-mu);
    const mistakes = addMistake([], exp(-mu), answer, L('Das ist P(keine Order) – gefragt ist das Gegenereignis.', 'That is P(no order) – the question asks for the complement.'));
    addMistake(mistakes, 1 - exp(-lam * sec), answer, L('λ gilt pro Minute, die Zeit ist in Sekunden angegeben: erst umrechnen.', 'λ is per minute but the time is given in seconds: convert first.'));
    addMistake(mistakes, mu, answer, L(T`\(\lambda t = ${tex(mu)}\) ist die erwartete Anzahl, keine Wahrscheinlichkeit.`, T`\(\lambda t = ${tex(mu)}\) is the expected number, not a probability.`));
    return {
      prompt: L(T`<p>Marktorders treffen deine Quote mit \(\lambda = ${lam}\) pro <strong>Minute</strong> (Poisson-Prozess). Wie wahrscheinlich kommt in den nächsten <strong>${sec} Sekunden</strong> mindestens eine?</p>`,
        T`<p>Market orders hit your quote at \(\lambda = ${lam}\) per <strong>minute</strong> (Poisson process). How likely is at least one in the next <strong>${sec} seconds</strong>?</p>`),
      answer,
      hints: [
        L(T`${sec} Sekunden sind \(\tfrac{${sec}}{60}\) Minuten.`, T`${sec} seconds are \(\tfrac{${sec}}{60}\) minutes.`),
        T`\(P(N(t) \ge 1) = 1 - e^{-\lambda t}\)`
      ],
      solution: L(T`\(t = \tfrac{${sec}}{60}\) Minuten, \(\lambda t = ${tex(mu)}\), also \(1 - e^{-${tex(mu)}} \approx ${tex(answer, 4)}\).`,
        T`\(t = \tfrac{${sec}}{60}\) minutes, \(\lambda t = ${tex(mu)}\), so \(1 - e^{-${tex(mu)}} \approx ${tex(answer, 4)}\).`),
      mistakes
    };
  }

  function atMostK(rng) {
    let lam;
    let t;
    let mu;
    do {
      lam = rng.pick([1, 1.5, 2, 2.5, 3, 4]);
      t = rng.pick([1, 2]);
      mu = lam * t;
    } while (mu > 5);
    const k = rng.int(1, 2);
    const answer = cdf(k, mu);
    const subj = rng.pick(SUBJECTS)[0];
    const terms = k === 1 ? T`1 + ${tex(mu)}` : T`1 + ${tex(mu)} + \tfrac{${pw(mu, 2)}}{2}`;
    const mistakes = addMistake([], pois(k, mu), answer, L(T`Das ist nur \(P(N = ${k})\). „Höchstens“ umfasst auch die kleineren Anzahlen.`, T`That is only \(P(N = ${k})\). “At most” also includes the smaller counts.`));
    addMistake(mistakes, cdf(k - 1, mu), answer, L(T`Der Summand für \(k = ${k}\) fehlt.`, T`The term for \(k = ${k}\) is missing.`));
    addMistake(mistakes, 1 - answer, answer, L('Das ist das Gegenereignis.', 'That is the complement.'));
    return {
      prompt: L(T`<p>${subj} kommen nach einem Poisson-Prozess mit \(\lambda = ${tex(lam)}\) pro Minute an. Wie groß ist \(P(N(${t}) \le ${k})\), also höchstens ${k} in ${t === 1 ? 'einer Minute' : t + ' Minuten'}?</p>`,
        T`<p>${subj} arrive following a Poisson process with \(\lambda = ${tex(lam)}\) per minute. What is \(P(N(${t}) \le ${k})\), i.e. at most ${k} in ${t === 1 ? 'one minute' : t + ' minutes'}?</p>`),
      answer,
      hints: [
        L(T`„Höchstens ${k}“ heißt \(N \in \{0, \dots, ${k}\}\): Addiere die Einzelwahrscheinlichkeiten.`, T`“At most ${k}” means \(N \in \{0, \dots, ${k}\}\): add up the single probabilities.`),
        L(T`Klammere \(e^{-\lambda t}\) aus.`, T`Factor out \(e^{-\lambda t}\).`)
      ],
      solution: T`\(\lambda t = ${tex(mu)}\): \(P(N \le ${k}) = e^{-${tex(mu)}}\left(${terms}\right) \approx ${tex(answer, 4)}\).`,
      mistakes
    };
  }

  function stationaryWindow(rng) {
    let lam;
    let a;
    let d;
    let k;
    let mu;
    let answer;
    do {
      lam = rng.pick([0.5, 1, 1.5, 2, 3]);
      a = rng.int(2, 6);
      d = rng.pick([1, 2]);
      k = rng.int(0, 3);
      mu = lam * d;
      answer = pois(k, mu);
    } while (mu > 4 || answer < 0.03);
    const b = a + d;
    const mistakes = addMistake([], pois(k, lam * b), answer, L(T`\(${tex(lam)} \cdot ${b}\) gehört zum Fenster von 0 bis ${b}. Es zählt nur die Länge des Fensters.`, T`\(${tex(lam)} \cdot ${b}\) belongs to the window from 0 to ${b}. Only the length of the window counts.`));
    if (d === 2) addMistake(mistakes, pois(k, lam), answer, L('Das Fenster ist 2 Minuten lang: Der Parameter ist λ · 2.', 'The window is 2 minutes long: the parameter is λ · 2.'));
    return {
      prompt: L(T`<p>Orders kommen nach einem Poisson-Prozess mit \(\lambda = ${tex(lam)}\) pro Minute. Wie groß ist \(P(N(${b}) - N(${a}) = ${k})\), die Wahrscheinlichkeit, dass zwischen Minute ${a} und Minute ${b} genau ${k} ${k === 1 ? 'Order kommt' : 'Orders kommen'}?</p>`,
        T`<p>Orders arrive following a Poisson process with \(\lambda = ${tex(lam)}\) per minute. What is \(P(N(${b}) - N(${a}) = ${k})\), the probability that exactly ${k} ${k === 1 ? 'order arrives' : 'orders arrive'} between minute ${a} and minute ${b}?</p>`),
      answer,
      hints: [L('Stationäre Zuwächse: Nur die Länge des Fensters zählt, nicht seine Lage.', 'Stationary increments: only the length of the window counts, not where it lies.'), FORMULA],
      solution: L(T`Fensterlänge ${d}, also \(\lambda \cdot ${d} = ${tex(mu)}\): \(e^{-${tex(mu)}}\,\frac{${pw(mu, k)}}{${k}!} \approx ${tex(answer, 4)}\).`,
        T`Window length ${d}, so \(\lambda \cdot ${d} = ${tex(mu)}\): \(e^{-${tex(mu)}}\,\frac{${pw(mu, k)}}{${k}!} \approx ${tex(answer, 4)}\).`),
      mistakes
    };
  }

  function exactUnits(rng) {
    let rate;
    let min;
    let mu;
    let k;
    let answer;
    do {
      rate = rng.pick([30, 45, 60, 90, 120]);
      min = rng.pick([1, 2, 3, 4, 5]);
      mu = (rate * min) / 60;
      k = rng.int(0, 3);
      answer = pois(k, mu);
    } while (mu < 0.5 || mu > 4 || answer < 0.03);
    const mistakes = addMistake([], pois(k, rate * min), answer, L('Die Rate gilt pro Stunde, das Fenster ist in Minuten angegeben: erst umrechnen.', 'The rate is per hour but the window is given in minutes: convert first.'));
    if (min !== 1) addMistake(mistakes, pois(k, rate / 60), answer, L('Das gilt für eine einzige Minute. Multipliziere die Rate pro Minute mit der Fensterlänge.', 'That holds for a single minute. Multiply the rate per minute by the window length.'));
    return {
      prompt: L(T`<p>Große Blockorders kommen im Mittel ${rate}-mal pro Stunde, nach einem Poisson-Prozess. Wie wahrscheinlich ${k === 1 ? 'kommt' : 'kommen'} in ${min === 1 ? 'einer Minute' : min + ' Minuten'} genau ${k} ${k === 1 ? 'Blockorder' : 'Blockorders'}?</p>`,
        T`<p>Large block orders arrive ${rate} times per hour on average, following a Poisson process. How likely ${k === 1 ? 'is exactly 1 block order' : 'are exactly ' + k + ' block orders'} in ${min === 1 ? 'one minute' : min + ' minutes'}?</p>`),
      answer,
      hints: [L(T`Rechne die Rate zuerst in „pro Minute“ um: \(\tfrac{${rate}}{60}\).`, T`First convert the rate to “per minute”: \(\tfrac{${rate}}{60}\).`), FORMULA],
      solution: L(T`\(\lambda = ${rate}\) pro Stunde \(= ${tex(rate / 60)}\) pro Minute, \(\lambda t = ${tex(mu)}\): \(e^{-${tex(mu)}}\,\frac{${pw(mu, k)}}{${k}!} \approx ${tex(answer, 4)}\).`,
        T`\(\lambda = ${rate}\) per hour \(= ${tex(rate / 60)}\) per minute, \(\lambda t = ${tex(mu)}\): \(e^{-${tex(mu)}}\,\frac{${pw(mu, k)}}{${k}!} \approx ${tex(answer, 4)}\).`),
      mistakes
    };
  }

  function jointIncrements(rng) {
    let lam;
    let t;
    let a;
    let b;
    let answer;
    do {
      lam = rng.pick([0.5, 1, 1.5, 2]);
      t = rng.pick([2, 3]);
      a = rng.int(0, 3);
      b = rng.int(0, 3);
      answer = pois(a, lam) * pois(b, lam * (t - 1));
    } while (answer < 0.01);
    const mu2 = lam * (t - 1);
    const p1 = pois(a, lam);
    const p2 = pois(b, mu2);
    const mistakes = addMistake([], p1 * pois(a + b, lam * t), answer, L(T`\(N(1)\) und \(N(${t})\) überlappen. Multipliziere die Anzahlen in den disjunkten Fenstern 0–1 und 1–${t}.`, T`\(N(1)\) and \(N(${t})\) overlap. Multiply the counts in the disjoint windows 0–1 and 1–${t}.`));
    addMistake(mistakes, pois(a + b, lam * t), answer, L('Das ist nur P(N(' + t + ') = ' + (a + b) + '). Die erste Minute muss auch passen.', 'That is only P(N(' + t + ') = ' + (a + b) + '). The first minute has to fit as well.'));
    return {
      prompt: L(T`<p>Orders kommen nach einem Poisson-Prozess mit \(\lambda = ${tex(lam)}\) pro Minute. Wie groß ist \(P\big(N(1) = ${a},\ N(${t}) = ${a + b}\big)\)?</p>`,
        T`<p>Orders arrive following a Poisson process with \(\lambda = ${tex(lam)}\) per minute. What is \(P\big(N(1) = ${a},\ N(${t}) = ${a + b}\big)\)?</p>`),
      answer,
      hints: [
        L(T`Zerlege in die disjunkten Fenster: \(N(1) = ${a}\) und \(N(${t}) - N(1) = ${b}\).`, T`Split into the disjoint windows: \(N(1) = ${a}\) and \(N(${t}) - N(1) = ${b}\).`),
        L(T`Die Zuwächse sind unabhängig, und \(N(${t}) - N(1) \sim \text{Poisson}(${tex(mu2)})\).`, T`The increments are independent, and \(N(${t}) - N(1) \sim \text{Poisson}(${tex(mu2)})\).`)
      ],
      solution: T`\(P(N(1) = ${a}) \cdot P(N(${t}) - N(1) = ${b}) = e^{-${tex(lam)}}\frac{${pw(lam, a)}}{${a}!} \cdot e^{-${tex(mu2)}}\frac{${pw(mu2, b)}}{${b}!} \approx ${tex(p1, 4)} \cdot ${tex(p2, 4)} \approx ${tex(answer, 4)}\).`,
      mistakes
    };
  }

  function fillsBetweenUpdates(rng) {
    let lam;
    let dt;
    let mu;
    let m;
    let answer;
    do {
      lam = rng.pick([0.2, 0.25, 0.4, 0.5, 0.8, 1]);
      dt = rng.pick([2, 3, 4, 5]);
      mu = lam * dt;
      m = rng.pick([2, 3]);
      answer = 1 - cdf(m - 1, mu);
    } while (mu < 0.5 || mu > 4 || answer < 0.02);
    const terms = m === 2 ? T`1 + ${tex(mu)}` : T`1 + ${tex(mu)} + \tfrac{${pw(mu, 2)}}{2}`;
    const mistakes = addMistake([], 1 - cdf(m, mu), answer, L('„Mindestens ' + m + '“ schließt die ' + m + ' ein. Das Gegenereignis ist „höchstens ' + (m - 1) + '“.', '“At least ' + m + '” includes ' + m + '. The complement is “at most ' + (m - 1) + '”.'));
    addMistake(mistakes, cdf(m - 1, mu), answer, L('Das ist das Gegenereignis.', 'That is the complement.'));
    addMistake(mistakes, 1 - exp(-mu), answer, L('Das ist „mindestens ein Fill“.', 'That is “at least one fill”.'));
    return {
      prompt: L(T`<p>Fills an deiner Bid-Quote kommen mit \(\lambda = ${tex(lam)}\) pro Sekunde; jeder Fill erhöht dein Inventar um eine Einheit. Du aktualisierst deine Quotes alle ${dt} Sekunden. Wie wahrscheinlich steigt dein Inventar zwischen zwei Updates um <strong>mindestens ${m}</strong> Einheiten?</p>`,
        T`<p>Fills at your bid quote arrive at \(\lambda = ${tex(lam)}\) per second; each fill raises your inventory by one unit. You update your quotes every ${dt} seconds. How likely does your inventory rise by <strong>at least ${m}</strong> units between two updates?</p>`),
      answer,
      hints: [
        L(T`Erwartete Fills pro Intervall: \(\lambda t = ${tex(lam)} \cdot ${dt}\).`, T`Expected fills per interval: \(\lambda t = ${tex(lam)} \cdot ${dt}\).`),
        L(T`Rechne über das Gegenereignis „höchstens ${m - 1}“.`, T`Work via the complement “at most ${m - 1}”.`)
      ],
      solution: T`\(\lambda t = ${tex(lam)} \cdot ${dt} = ${tex(mu)}\). \(P(N \ge ${m}) = 1 - P(N \le ${m - 1}) = 1 - e^{-${tex(mu)}}\left(${terms}\right) \approx ${tex(answer, 4)}\).`,
      mistakes
    };
  }

  function updateInterval(rng) {
    const lam = rng.pick([0.2, 0.25, 0.5, 1, 2]);
    const q = rng.pick([0.5, 0.75, 0.9, 0.95]);
    const answer = -Math.log(1 - q) / lam;
    const mistakes = addMistake([], -Math.log(q) / lam, answer, L(T`Das löst \(e^{-\lambda t} = ${tex(q)}\), also P(kein Fill) = ${pct(q, 0)}. Gesucht ist P(mindestens ein Fill) = ${pct(q, 0)}.`, T`That solves \(e^{-\lambda t} = ${tex(q)}\), i.e. P(no fill) = ${pct(q, 0)}. We want P(at least one fill) = ${pct(q, 0)}.`));
    addMistake(mistakes, q / lam, answer, L('Die Wahrscheinlichkeit wächst nicht linear mit der Zeit – löse 1 − e^(−λt) = q mit dem Logarithmus.', 'The probability does not grow linearly with time – solve 1 − e^(−λt) = q with the logarithm.'));
    return {
      prompt: L(T`<p>Fills an deiner Quote kommen mit \(\lambda = ${tex(lam)}\) pro Sekunde (Poisson-Prozess). Wie lang muss das Intervall zwischen zwei Quote-Updates sein, damit darin mit Wahrscheinlichkeit ${pct(q, 0)} mindestens ein Fill liegt?</p>`,
        T`<p>Fills at your quote arrive at \(\lambda = ${tex(lam)}\) per second (Poisson process). How long must the interval between two quote updates be for it to contain at least one fill with probability ${pct(q, 0)}?</p>`),
      answer,
      unit: L('Sekunden', 'seconds'),
      percentHint: false,
      hints: [
        L(T`Setze \(1 - e^{-\lambda t} = ${tex(q)}\) und löse nach \(t\) auf.`, T`Set \(1 - e^{-\lambda t} = ${tex(q)}\) and solve for \(t\).`),
        T`\(e^{-\lambda t} = ${tex(1 - q)} \;\Rightarrow\; t = -\ln(${tex(1 - q)})/\lambda\)`
      ],
      solution: L(T`\(1 - e^{-${tex(lam)}\,t} = ${tex(q)} \Rightarrow e^{-${tex(lam)}\,t} = ${tex(1 - q)} \Rightarrow t = \frac{-\ln ${tex(1 - q)}}{${tex(lam)}} \approx ${tex(answer, 3)}\) Sekunden.`,
        T`\(1 - e^{-${tex(lam)}\,t} = ${tex(q)} \Rightarrow e^{-${tex(lam)}\,t} = ${tex(1 - q)} \Rightarrow t = \frac{-\ln ${tex(1 - q)}}{${tex(lam)}} \approx ${tex(answer, 3)}\) seconds.`),
      mistakes
    };
  }

  function conditionalIncrement(rng) {
    let lam;
    let s;
    let d;
    let a;
    let b;
    let answer;
    do {
      lam = rng.pick([1, 1.5, 2, 3]);
      s = rng.pick([1, 2]);
      d = rng.pick([1, 2]);
      a = rng.int(1, 4);
      b = rng.int(0, 2);
      answer = pois(b, lam * d);
    } while (answer < 0.02 || lam * d > 4);
    const t = s + d;
    const mu = lam * d;
    const mistakes = addMistake([], pois(a + b, lam * t), answer, L(T`Das ist \(P(N(${t}) = ${a + b})\) ohne das, was du über \(N(${s})\) schon weißt.`, T`That is \(P(N(${t}) = ${a + b})\) without what you already know about \(N(${s})\).`));
    addMistake(mistakes, pois(b, lam * t), answer, L(T`Das Fenster reicht nur von Minute ${s} bis ${t}, nicht von 0 bis ${t}.`, T`The window only runs from minute ${s} to ${t}, not from 0 to ${t}.`));
    return {
      prompt: L(T`<p>Kunden betreten einen Laden nach einem Poisson-Prozess mit \(\lambda = ${tex(lam)}\) pro Minute. Du weißt schon: \(N(${s}) = ${a}\). Wie wahrscheinlich ist dann \(N(${t}) = ${a + b}\)?</p>`,
        T`<p>Customers enter a shop following a Poisson process with \(\lambda = ${tex(lam)}\) per minute. You already know: \(N(${s}) = ${a}\). How likely is \(N(${t}) = ${a + b}\) then?</p>`),
      answer,
      hints: [
        L(T`Bei \(N(${s}) = ${a}\) heißt \(N(${t}) = ${a + b}\): genau ${b} Ankünfte zwischen Minute ${s} und ${t}.`, T`Given \(N(${s}) = ${a}\), \(N(${t}) = ${a + b}\) means exactly ${b} arrivals between minute ${s} and ${t}.`),
        L('Dieser Zuwachs ist unabhängig von allem, was vorher geschah.', 'This increment is independent of everything that happened before.')
      ],
      solution: T`\(P(N(${t}) - N(${s}) = ${b}) = e^{-${tex(mu)}}\frac{${pw(mu, b)}}{${b}!} \approx ${tex(answer, 4)}\).`,
      mistakes
    };
  }

  const RARE = [[200, 0.01], [400, 0.005], [500, 0.006], [1000, 0.0015], [250, 0.01], [800, 0.005], [300, 0.005], [1000, 0.001], [600, 0.005]];

  function rareEvents(rng) {
    let n;
    let p;
    let lam;
    let k;
    let answer;
    do {
      [n, p] = rng.pick(RARE);
      lam = Math.round(n * p * 100) / 100;
      k = rng.int(0, 4);
      answer = pois(k, lam);
    } while (answer < 0.03);
    const exact = S.binomialPmf(k, n, p);
    const mistakes = [];
    if (k >= 2) addMistake(mistakes, exp(-lam) * Math.pow(lam, k), answer, L(T`Im Nenner fehlt \(${k}!\).`, T`The \(${k}!\) in the denominator is missing.`));
    if (k >= 1) addMistake(mistakes, exp(-lam), answer, L(T`Das ist \(P(N = 0)\).`, T`That is \(P(N = 0)\).`));
    return {
      prompt: L(T`<p>${n} Händler schicken in der nächsten Minute jeweils mit Wahrscheinlichkeit \(${tex(p)}\) eine Order, unabhängig voneinander. Wie wahrscheinlich ist es, dass genau ${k} ${k === 1 ? 'Order kommt' : 'Orders kommen'}? Nutze die Poisson-Näherung.</p>`,
        T`<p>${n} traders each send an order in the next minute with probability \(${tex(p)}\), independently of each other. How likely is it that exactly ${k} ${k === 1 ? 'order arrives' : 'orders arrive'}? Use the Poisson approximation.</p>`),
      answer,
      hints: [L(T`Der Poisson-Parameter ist der Erwartungswert \(np\).`, T`The Poisson parameter is the expected value \(np\).`), FORMULA],
      solution: L(T`\(\lambda = np = ${n} \cdot ${tex(p)} = ${tex(lam)}\), also \(P(N = ${k}) \approx e^{-${tex(lam)}}\frac{${pw(lam, k)}}{${k}!} \approx ${tex(answer, 4)}\). Exakt (binomial): \(${tex(exact, 4)}\).`,
        T`\(\lambda = np = ${n} \cdot ${tex(p)} = ${tex(lam)}\), so \(P(N = ${k}) \approx e^{-${tex(lam)}}\frac{${pw(lam, k)}}{${k}!} \approx ${tex(answer, 4)}\). Exact (binomial): \(${tex(exact, 4)}\).`),
      mistakes
    };
  }

  SL.registerPractice(AREA, 1, [
    { difficulty: 1, gen: expectedCount },
    { difficulty: 1, gen: incrementCount },
    { difficulty: 1, gen: noArrival },
    { difficulty: 1, gen: exactCount },
    { difficulty: 1, gen: parameterChoice },
    { difficulty: 2, gen: atLeastOneUnits },
    { difficulty: 2, gen: atMostK },
    { difficulty: 2, gen: stationaryWindow },
    { difficulty: 2, gen: exactUnits },
    { difficulty: 3, gen: jointIncrements },
    { difficulty: 3, gen: fillsBetweenUpdates },
    { difficulty: 3, gen: updateInterval },
    { difficulty: 3, gen: conditionalIncrement },
    { difficulty: 3, gen: rareEvents }
  ]);

  // ---------- Market-making link: what this level is for ----------
  {
    // Typical wrong results; near misses (within 2 %) and repeats are left out, so that a rounded answer still counts.
    const distinct = (answer, list) => list.filter((m, i) => Number.isFinite(m.value) && Math.abs(m.value - answer) > 0.02 * Math.abs(answer)
      && list.findIndex((o) => Math.abs(o.value - m.value) < 1e-9) === i);
    // P(N >= k) for N ~ Poisson(m).
    const atLeast = (m, k) => {
      let below = 0;
      let term = Math.exp(-m);
      for (let j = 0; j < k; j += 1) { below += term; term *= m / (j + 1); }
      return 1 - below;
    };
    const secs = (d) => (d === 1 ? L('1 Sekunde', '1 second') : L(d + ' Sekunden', d + ' seconds'));
    const every = (d) => (d === 1 ? L('jede Sekunde', 'every second') : L('alle ' + d + ' Sekunden', 'every ' + d + ' seconds'));

    // Direct application: at least one fill between two quote updates.
    const mmOneFill = (rng) => {
      const lam = rng.pick([0.2, 0.3, 0.4, 0.5, 0.6]);
      const dt = rng.pick([1, 2, 3]);
      const m = lam * dt;
      const answer = 1 - Math.exp(-m);
      return {
        prompt: L(T`<p>Fills an deiner Bid-Quote kommen im Poisson-Modell mit \(\lambda = ${tex(lam)}\) pro Sekunde. Du passt deine Quotes ${every(dt)} an. Wie wahrscheinlich bekommst du zwischen zwei Updates mindestens einen Fill?</p>`,
          T`<p>In the Poisson model, fills at your bid quote arrive at \(\lambda = ${tex(lam)}\) per second. You adjust your quotes ${every(dt)}. How likely are you to get at least one fill between two updates?</p>`),
        answer,
        hints: [
          L(T`Die Zahl der Fills im Fenster ist Poisson-verteilt mit Mittelwert \(\lambda t\).`, T`The number of fills in the window is Poisson with mean \(\lambda t\).`),
          L(T`Gegenereignis: \(P(N = 0) = e^{-\lambda t}\).`, T`Complement: \(P(N = 0) = e^{-\lambda t}\).`)
        ],
        solution: L(T`\(\lambda t = ${tex(lam)} \cdot ${dt} = ${tex(m)}\), also \(P(N \ge 1) = 1 - e^{-${tex(m)}} \approx ${tex(answer, 3)}\).`,
          T`\(\lambda t = ${tex(lam)} \cdot ${dt} = ${tex(m)}\), so \(P(N \ge 1) = 1 - e^{-${tex(m)}} \approx ${tex(answer, 3)}\).`),
        mistakes: distinct(answer, [
          { value: Math.exp(-m), message: L('Das ist P(kein Fill). Gesucht ist das Gegenereignis.', 'That is P(no fill). You want the complement.') },
          { value: m, message: L('Das ist der Erwartungswert λt, keine Wahrscheinlichkeit. Rechne über das Gegenereignis „kein Fill“.', 'That is the expected value λt, not a probability. Work via the complement “no fill”.') },
          { value: m * Math.exp(-m), message: L('Das ist P(genau ein Fill). „Mindestens einer“ schließt zwei und mehr ein.', 'That is P(exactly one fill). “At least one” includes two or more.') }
        ])
      };
    };

    // Two steps: the inventory jumps by two or more before you can react.
    const mmTwoFills = (rng) => {
      const lam = rng.pick([0.3, 0.4, 0.5, 0.6, 0.8]);
      const dt = rng.pick([1, 2, 3]);
      const m = lam * dt;
      const answer = atLeast(m, 2);
      return {
        prompt: L(T`<p>Du quotest nur einen Bid, deine Ask-Seite ist aus. Jeder Fill an deiner Bid-Quote erhöht dein Inventar um ein Stück. Fills kommen im Poisson-Modell mit \(\lambda = ${tex(lam)}\) pro Sekunde, deine Quotes passt du ${every(dt)} an. Wie wahrscheinlich steigt dein Inventar zwischen zwei Updates um mindestens zwei Stück?</p>`,
          T`<p>You quote only a bid; your ask side is off. Each fill at your bid quote raises your inventory by one share. In the Poisson model, fills arrive at \(\lambda = ${tex(lam)}\) per second, and you adjust your quotes ${every(dt)}. How likely is your inventory to rise by at least two shares between two updates?</p>`),
        answer,
        hints: [
          L(T`Mittelwert im Fenster: \(\lambda t = ${tex(m)}\).`, T`Mean in the window: \(\lambda t = ${tex(m)}\).`),
          L(T`„Mindestens zwei“ ist das Gegenereignis von „null oder ein Fill“: \(1 - e^{-\lambda t}(1 + \lambda t)\).`, T`“At least two” is the complement of “zero or one fill”: \(1 - e^{-\lambda t}(1 + \lambda t)\).`)
        ],
        solution: L(T`\(1 - P(N \le 1) = 1 - e^{-${tex(m)}}\,(1 + ${tex(m)}) \approx ${tex(answer, 3)}\). So oft hat sich dein Inventar um zwei Stück oder mehr bewegt, bevor du reagieren kannst.`,
          T`\(1 - P(N \le 1) = 1 - e^{-${tex(m)}}\,(1 + ${tex(m)}) \approx ${tex(answer, 3)}\). That is how often your inventory has moved by two shares or more before you can react.`),
        mistakes: distinct(answer, [
          { value: 1 - Math.exp(-m), message: L('Das ist P(mindestens ein Fill). Ziehe auch P(genau ein Fill) ab.', 'That is P(at least one fill). Also subtract P(exactly one fill).') },
          { value: m * m / 2 * Math.exp(-m), message: L('Das ist P(genau zwei Fills). „Mindestens zwei“ schließt drei und mehr ein.', 'That is P(exactly two fills). “At least two” includes three or more.') },
          { value: atLeast(m, 3), message: L('Das ist P(mindestens drei Fills). Zwei Fills zählen schon mit.', 'That is P(at least three fills). Two fills already count.') }
        ])
      };
    };

    // Small decision: the longest update interval that keeps a risk limit.
    const mmUpdateChoice = (rng) => {
      const lam = rng.pick([0.1, 0.15, 0.2, 0.25, 0.3, 0.4]);
      const choices = [1, 2, 3, 5].map((dt) => ({ dt, p: atLeast(lam * dt, 2) }));
      const answer = String(Math.max(...choices.filter((c) => c.p <= 0.1).map((c) => c.dt)));
      return {
        type: 'choice',
        prompt: L(T`<p>Du quotest nur einen Bid, deine Ask-Seite ist aus. Dein Risikolimit: Zwischen zwei Quote-Updates soll dein Inventar höchstens mit 10 % um zwei Stück oder mehr steigen. Fills an deiner Bid-Quote kommen im Poisson-Modell mit \(\lambda = ${tex(lam)}\) pro Sekunde. Welches Update-Intervall wählst du – so lang wie möglich, aber innerhalb des Limits?</p>`,
          T`<p>You quote only a bid; your ask side is off. Your risk limit: between two quote updates, your inventory may rise by two shares or more with probability at most 10%. In the Poisson model, fills at your bid quote arrive at \(\lambda = ${tex(lam)}\) per second. Which update interval do you choose – as long as possible, but within the limit?</p>`),
        options: choices.map((c) => ({
          value: String(c.dt),
          label: secs(c.dt),
          why: String(c.dt) === answer
            ? L('Das längste Intervall, das das Limit einhält.', 'The longest interval that keeps the limit.')
            : c.p > 0.1
            ? L(T`\(P(N \ge 2) \approx ${tex(c.p, 3)}\) – über dem Limit von 10 %.`, T`\(P(N \ge 2) \approx ${tex(c.p, 3)}\) – above the 10% limit.`)
            : L(T`\(P(N \ge 2) \approx ${tex(c.p, 3)}\) hält das Limit ein, aber ein längeres Intervall geht auch.`, T`\(P(N \ge 2) \approx ${tex(c.p, 3)}\) keeps the limit, but a longer interval works too.`)
        })),
        answer,
        hints: [
          L(T`Für jedes Intervall \(t\): \(P(N \ge 2) = 1 - e^{-\lambda t}(1 + \lambda t)\).`, T`For each interval \(t\): \(P(N \ge 2) = 1 - e^{-\lambda t}(1 + \lambda t)\).`),
          L('Die Wahrscheinlichkeit wächst mit dem Intervall. Suche das längste, bei dem sie noch höchstens 0,1 ist.', 'The probability grows with the interval. Look for the longest one where it is still at most 0.1.')
        ],
        solution: L(choices.map((c) => T`\(${c.dt}\text{ s}: ${tex(c.p, 3)}\)`).join(', ') + '. ' + T`Das längste Intervall mit höchstens 0,1 ist ${secs(Number(answer))}.`,
          choices.map((c) => T`\(${c.dt}\text{ s}: ${tex(c.p, 3)}\)`).join(', ') + '. ' + T`The longest interval with at most 0.1 is ${secs(Number(answer))}.`)
      };
    };

    SL.registerBridge(AREA, 1, {
      title: L('Was passiert zwischen zwei Quote-Updates?', 'What happens between two quote updates?'),
      summary: L('Der Poisson-Prozess sagt dir, wie viele Fills in ein Zeitfenster fallen – und wie oft sich dein Inventar ändert, bevor du reagieren kannst.',
        'The Poisson process tells you how many fills fall into a time window – and how often your inventory changes before you can react.'),
      situation: L(T`<p>Du quotest gerade nur einen Bid – deine Ask-Seite ist aus – und passt ihn alle 2 Sekunden an. Marktorders treffen deinen Bid im Mittel 0,4-mal pro Sekunde, und jeder Fill erhöht dein Inventar um ein Stück. Wie oft hat es sich schon verändert, bevor du reagieren kannst?</p>`,
        T`<p>Right now you quote only a bid – your ask side is off – and adjust it every 2 seconds. Market orders hit your bid 0.4 times per second on average, and each fill raises your inventory by one share. How often has it already changed before you can react?</p>`),
      contributes: L(T`<p>Im Poisson-Modell ist die Zahl der Fills in einem Fenster der Länge \(t\) Poisson-verteilt mit Mittelwert \(\lambda t = 0{,}4 \cdot 2 = 0{,}8\). Über das Gegenereignis „kein Fill“: \[P(N \ge 1) = 1 - e^{-0{,}8} \approx ${tex(atLeast(0.8, 1), 3)}.\] In mehr als der Hälfte der Intervalle hat sich dein Inventar also schon bewegt, in fast jedem fünften sogar um zwei Stück oder mehr (\(${tex(atLeast(0.8, 2), 3)}\)). Das Modell nimmt eine konstante Rate und unabhängige Orders an.</p>`,
        T`<p>In the Poisson model, the number of fills in a window of length \(t\) is Poisson with mean \(\lambda t = 0.4 \cdot 2 = 0.8\). Via the complement “no fill”: \[P(N \ge 1) = 1 - e^{-0.8} \approx ${tex(atLeast(0.8, 1), 3)}.\] So in more than half of the intervals your inventory has already moved, and in almost one in five by two shares or more (\(${tex(atLeast(0.8, 2), 3)}\)). The model assumes a constant rate and independent orders.</p>`),
      later: L(T`<p>Prozesse 2 und 3 fragen, wie lange du auf den nächsten Fill wartest und welche Orders deine Quote erreichen. Im Avellaneda–Stoikov-Modell (Prozesse 8) sind die Fills genau so ein Poisson-Strom – mit einer Rate, die sinkt, je weiter deine Quote vom Mittelkurs entfernt ist.</p>`,
        T`<p>Processes 2 and 3 ask how long you wait for the next fill and which orders reach your quote. In the Avellaneda–Stoikov model (Processes 8), fills are exactly such a Poisson stream – with a rate that falls the further your quote is from the mid-price.</p>`),
      tasks: [mmOneFill, mmTwoFills, mmUpdateChoice]
    });
  }
})(window.SL = window.SL || {});
